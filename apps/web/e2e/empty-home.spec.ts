import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { fakeOrganize, signIn } from "./helpers";

// 처음 가입해 아무것도 없는 홈(components/HomeStart.tsx · components/pages/HomeView.tsx):
// - 아무도 없으면 '다가오는 날이 없어요' 빈 상자 자리를 사람 칩 카드(엄마·아빠·연인·친구·형제자매·직접 추가)가 채운다. 칩을 누르면 사람 추가하기가 그 이름·폴더(·얼굴)로 열린다
// - 메모가 하나도 없으면 '최근 메모' 자리를 첫 메모 카드가 채운다(사람이 딱 한 명이면 그 사람을 붙여 메모 쓰기를 연다)
// - 단계를 마치면 초대가 알아서 홈에서 빠지고 평소 홈이 나온다. 사람도 메모도 있는 계정(데모)은 처음부터 평소 홈이다
// SHOTS=폴더 를 주면 홈 화면을 그 폴더에 저장한다

const WHO = "누구부터 챙겨 볼까요?";
const FIRST_MEMO = "첫 메모 써 볼까요?";

async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

/** 빈 계정으로 들어가 온보딩(첫 메모)을 건너뛰고 홈까지 */
async function emptyHome(page: Page) {
  await page.goto("/login");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page).toHaveURL(/\/home$/);
}

test("아무도 없는 홈: 사람 칩과 첫 메모 카드가 보이고 빈 상자 대신이다", async ({ page }) => {
  await emptyHome(page);
  await expect(page.getByRole("heading", { name: WHO })).toBeVisible();
  for (const name of ["엄마", "아빠", "연인", "친구", "형제자매", "직접 추가"]) await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: FIRST_MEMO })).toBeVisible();
  await expect(page.getByRole("link", { name: "첫 메모 쓰기", exact: true })).toHaveAttribute("href", "/voice");
  // 빈 상자('다가오는 날이 없어요') 자리가 칩 카드다. 다가오는 날 머리와 달력으로 가는 길은 그대로
  await expect(page.getByText("다가오는 날이 없어요")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "다가오는 날" })).toBeVisible();
  await expect(page.getByRole("link", { name: "달력 보기" })).toBeVisible();
  await shot(page, "empty-home");

  // 홈 막대 34px을 흉내 내고 맨 아래까지 내려도 끝 카드가 아래 메뉴에 가려지지 않는다
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const gap = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>("a[href='/voice']")!.getBoundingClientRect();
    const navTop = Math.min(...[...document.querySelectorAll("nav")].map((n) => n.getBoundingClientRect()).filter((r) => r.height > 0 && r.top > innerHeight / 2).map((r) => r.top));
    return navTop - card.bottom;
  });
  expect(gap).toBeGreaterThan(0);
});

test("칩을 누르면 사람 추가하기가 그 이름·폴더로 열리고, 사람을 만들면 칩이 빠지고, 첫 메모를 쓰면 카드도 빠진다", async ({ page }) => {
  await fakeOrganize(page);
  await emptyHome(page);

  // 엄마 칩: 이름 '엄마' · 폴더 '가족'이 채워진 사람 추가하기
  await page.getByRole("link", { name: "엄마", exact: true }).click();
  await expect(page).toHaveURL(/\/people\/new\?first=mom$/);
  await expect(page.getByLabel("이름이나 부르는 말")).toHaveValue("엄마");
  await expect(page.getByLabel("폴더")).toHaveValue(/[0-9a-f-]{36}/);
  await expect(page.locator("select[name=folderId] option:checked")).toHaveText("가족");
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByRole("heading", { name: "엄마" })).toBeVisible();
  const contactId = new URL(page.url()).pathname.split("/people/")[1]!.split("/")[0]!;

  // 사람이 생기면 사람 칩은 홈에서 빠지고 평소 빈 상자가 돌아온다(날짜가 없는 사람이라). 첫 메모 카드는 그 한 사람을 붙여 연다
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: "다가오는 날" })).toBeVisible();
  await expect(page.getByText("다가오는 날이 없어요")).toBeVisible();
  await expect(page.getByRole("heading", { name: WHO })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "직접 추가", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: FIRST_MEMO })).toBeVisible();
  await shot(page, "one-person-home");
  await page.getByRole("link", { name: "첫 메모 쓰기", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/voice\\?to=${contactId}$`));
  await expect(page.getByRole("button", { name: "엄마 빼기" })).toBeVisible();

  // 첫 메모를 저장하면 카드가 빠지고 그 자리에 최근 메모가 나온다
  await page.getByRole("textbox", { name: /기억해 둘 것/ }).fill("장미꽃을 좋아해");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "엄마 메모장에 저장했어요" })).toBeVisible();
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: FIRST_MEMO })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "첫 메모 쓰기", exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "최근 메모" })).toBeVisible();
  await expect(page.getByText("장미꽃을 좋아해")).toBeVisible();
  await shot(page, "memo-home");
});

test("연인 칩은 폴더 없이, 직접 추가는 빈 이름으로 사람 추가하기를 연다", async ({ page }) => {
  await emptyHome(page);
  await page.getByRole("link", { name: "연인", exact: true }).click();
  await expect(page).toHaveURL(/\/people\/new\?first=partner$/);
  await expect(page.getByLabel("이름이나 부르는 말")).toHaveValue("연인");
  await expect(page.locator("select[name=folderId] option:checked")).toHaveText("폴더 없음");

  await page.goto("/home");
  await page.getByRole("link", { name: "직접 추가", exact: true }).click();
  await expect(page).toHaveURL(/\/people\/new$/);
  await expect(page.getByLabel("이름이나 부르는 말")).toHaveValue("");
});

test("사람도 메모도 있는 계정(데모)의 홈에는 초대가 없다", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "다가오는 날" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "최근 메모" })).toBeVisible();
  await expect(page.getByRole("heading", { name: WHO })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: FIRST_MEMO })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "첫 메모 쓰기", exact: true })).toHaveCount(0);
  await shot(page, "demo-home");
});
