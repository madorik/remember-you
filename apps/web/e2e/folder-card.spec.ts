import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { signIn } from "./helpers";

// 폴더 화면(/people/folder/[id]): 위 줄 밑에서 바닥까지 하얀 카드 한 장.
// - 빈 폴더: 얼굴 점선 셋 · 이름 · 0명 → '누구부터 넣어 볼까요?' 칩(가족·친구들·회사만, 같은 이름이 있으면 빼고 직접 추가는 늘 끝에)
//   칩을 누르면 사람 추가하기가 그 이름·폴더(?first=…&folder=…)로 열리고, 만들면 이 폴더로 돌아온다
// - '적어 둔 사람'(이 폴더에 안 든 내 사람): 누르면 바로 들어가 든 사람 줄이 되고(되돌리기 토스트), 많으면 7명 + 더 보기, 든 폴더엔 새로 적기
// SHOTS=폴더 를 주면 390×844(2배) 사진을 남긴다(empty-family · filled · filled-bottom)

const SHOTS = process.env.SHOTS;
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";

test.use({ userAgent: ANDROID_UA, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** 빈 계정으로 들어가 온보딩을 건너뛰고, 폴더 없는 사람들을 만든다 */
async function start(page: Page, names: string[]) {
  await page.goto("/login");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page).toHaveURL(/\/home$/);
  for (const name of names) {
    await page.goto("/people/new");
    await page.getByLabel("이름이나 부르는 말").fill(name);
    await page.getByRole("button", { name: "만들기", exact: true }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
}

/** 사람들 화면에서 폴더를 열고 그 주소의 폴더 id를 돌려준다 */
async function openFolder(page: Page, name: string): Promise<string> {
  await page.goto("/people");
  await page.locator('a[href^="/people/folder/"]').filter({ hasText: name }).first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return /\/people\/folder\/([0-9a-f-]{36})/.exec(page.url())![1]!;
}

const tile = (page: Page, name: string) => page.getByRole("button", { name: `${name} 폴더에 넣기` });
const row = (page: Page, name: string) => page.getByRole("link", { name: new RegExp(`^${name}`) });

test("빈 폴더: 폴더 종류에 맞는 칩(같은 이름은 빼고 직접 추가는 끝에), 칩을 누르면 이름·폴더가 채워진 사람 추가하기, 만들면 이 폴더로 돌아온다", async ({ page }) => {
  test.setTimeout(150_000);
  await start(page, ["엄마", "지수", "민준", "유나", "태호", "서연", "박 팀장님"]);

  // 가족: 엄마는 이미 있어 칩에서 빠진다. 나머지 넷 + 직접 추가
  const id = await openFolder(page, "가족");
  await expect(page.getByText("0명", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "누구부터 넣어 볼까요?" })).toBeVisible();
  const chip = (name: string) => page.getByRole("link", { name, exact: true });
  await expect(chip("엄마")).toHaveCount(0);
  for (const [name, key] of [["아빠", "dad"], ["형제자매", "sibling"], ["할머니", "grandma"], ["할아버지", "grandpa"]] as const) {
    await expect(chip(name)).toHaveAttribute("href", `/people/new?first=${key}&folder=${id}`);
  }
  await expect(chip("직접 추가")).toHaveAttribute("href", `/people/new?folder=${id}`);
  await shot(page, "empty-family");
  // 칩 글자는 잘리지 않는다(형제자매·할아버지 같은 네 글자도)
  const clipped = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("a[href^='/people/new?'] span.truncate")].filter((s) => s.scrollWidth > s.clientWidth).map((s) => s.textContent));
  expect(clipped).toEqual([]);
  // 적어 둔 사람: 이 폴더에 안 든 내 사람 모두(엄마 포함 7)
  await expect(page.getByRole("heading", { name: /^적어 둔 사람/ })).toContainText("7");
  await expect(tile(page, "엄마")).toBeVisible();

  // 친구들·회사: 칩이 다르고, 가족 칩은 없다
  await openFolder(page, "친구들");
  await expect(chip("친구")).toBeVisible();
  await expect(chip("엄마")).toHaveCount(0);
  await openFolder(page, "회사");
  await expect(chip("팀장님")).toBeVisible();
  await expect(chip("동료")).toBeVisible();
  await expect(chip("친구")).toHaveCount(0);

  // 가족 할머니 칩 → 사람 추가하기가 이름·폴더·얼굴이 채워져 열리고, 닫기는 이 폴더로, 만들면 이 폴더에 든 채 돌아온다
  await openFolder(page, "가족");
  await chip("할머니").click();
  await expect(page).toHaveURL(new RegExp(`/people/new\\?first=grandma&folder=${id}$`));
  await expect(page.getByLabel("이름이나 부르는 말")).toHaveValue("할머니");
  await expect(page.locator("select[name=folderId]")).toHaveValue(id);
  await expect(page.getByRole("link", { name: "닫기" })).toHaveAttribute("href", `/people/folder/${id}`);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/people/folder/${id}$`));
  await expect(row(page, "할머니")).toBeVisible();
  await expect(page.getByText("1명", { exact: true })).toBeVisible();
  // 든 폴더가 되어 칩이 사라지고 '새로 적기'가 있다
  await expect(page.getByRole("heading", { name: "누구부터 넣어 볼까요?" })).toHaveCount(0);

  // 새로 적기 → 사람 추가하기(이 폴더가 골라진 채) → 만들면 또 이 폴더
  await page.getByRole("link", { name: "새로 적기" }).click();
  await expect(page).toHaveURL(new RegExp(`/people/new\\?folder=${id}$`));
  await expect(page.locator("select[name=folderId]")).toHaveValue(id);
  await page.getByLabel("이름이나 부르는 말").fill("이모");
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/people/folder/${id}$`));
  await expect(row(page, "이모")).toBeVisible();
  await expect(page.getByText("2명", { exact: true })).toBeVisible();

  // 다른 폴더를 골라 만들면 그 사람 화면으로(예전 그대로)
  await page.getByRole("link", { name: "새로 적기" }).click();
  await page.getByLabel("이름이나 부르는 말").fill("고모");
  await page.locator("select[name=folderId]").selectOption({ label: "폴더 없음" });
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}$/);
});

test("직접 만든 폴더: 칩은 직접 추가뿐이고, 사람이 없으면 적어 둔 사람 칸도 없다", async ({ page }) => {
  test.setTimeout(90_000);
  await start(page, []);
  await page.goto("/people");
  await page.getByRole("button", { name: "새 폴더" }).click();
  await page.getByRole("dialog").getByLabel("이름").fill("동창");
  await page.getByRole("dialog").getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page).toHaveURL(/\/people\/folder\/[0-9a-f-]{36}\?add=1$/);
  await page.getByRole("dialog").getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("heading", { name: "누구부터 넣어 볼까요?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "직접 추가", exact: true })).toBeVisible();
  await expect(page.locator("a[href^='/people/new?first=']")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /^적어 둔 사람/ })).toHaveCount(0);
});

test("적어 둔 사람을 누르면 바로 폴더에 들어가고(되돌리기로 도로 빼고), 뺀 사람은 적어 둔 사람으로 돌아온다. 많으면 7명 + 더 보기", async ({ page }) => {
  test.setTimeout(180_000);
  await start(page, ["지수", "민준", "유나", "태호", "서연", "하윤", "도윤", "서준", "예린"]);
  const id = await openFolder(page, "가족");
  const heading = page.getByRole("heading", { name: /^적어 둔 사람/ });
  await expect(heading).toContainText("9");

  // 아홉 명이면 일곱 명 + 더 보기(+2). 더 보기는 사람 넣기 시트를 연다
  await expect(page.locator("button[aria-label$='폴더에 넣기']")).toHaveCount(7);
  const more = page.getByRole("link", { name: "더 보기" });
  await expect(more).toHaveAttribute("href", `/people/folder/${id}?add=1`);
  await more.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // 빈 폴더에서 한 명을 누르면: 칸에서 빠지고 든 사람 줄이 생겨 카드가 든 모습으로 바뀐다. 토스트 + 되돌리기
  await tile(page, "지수").click();
  await expect(row(page, "지수")).toBeVisible();
  await expect(page.getByText("1명", { exact: true })).toBeVisible();
  await expect(tile(page, "지수")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "누구부터 넣어 볼까요?" })).toHaveCount(0);
  await expect(heading).toContainText("8");
  // 여덟 명이 되면 더 보기 없이 모두 보인다
  await expect(page.locator("button[aria-label$='폴더에 넣기']")).toHaveCount(8);
  await expect(page.getByRole("link", { name: "더 보기" })).toHaveCount(0);
  await expect(page.getByRole("status").getByText("가족에 넣었어요")).toBeVisible();
  await page.getByRole("status").getByRole("button", { name: "되돌리기" }).click();
  await expect(row(page, "지수")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "누구부터 넣어 볼까요?" })).toBeVisible();
  await expect(heading).toContainText("9");
  await expect(tile(page, "지수")).toBeVisible();

  // 세 명을 넣는다(서버에도 들어가 새로 고쳐도 그대로, 든 사람은 정렬 토글이 생긴다)
  for (const name of ["지수", "민준", "유나"]) {
    await tile(page, name).click();
    await expect(row(page, name)).toBeVisible();
  }
  await expect(page.getByText("3명", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "이름순" })).toBeVisible();
  // 서버에 차례로 보내는 중이니 다 끝난 뒤에 새로 고친다
  await page.waitForLoadState("networkidle");
  await page.reload();
  for (const name of ["지수", "민준", "유나"]) await expect(row(page, name)).toBeVisible();
  await expect(page.getByText("3명", { exact: true })).toBeVisible();
  await expect(heading).toContainText("6");
  await expect(page.getByRole("link", { name: "새로 적기" })).toHaveAttribute("href", `/people/new?folder=${id}`);
  await shot(page, "filled");

  // 정렬 토글: 이름순
  await page.getByRole("link", { name: "이름순" }).click();
  await expect(page).toHaveURL(/sort=name$/);
  await expect(page.getByRole("link", { name: "이름순" })).toHaveAttribute("aria-current", "true");

  // 빼기(−): 줄이 빠지고 적어 둔 사람 칸에 돌아온다. 되돌리기로 도로 든다
  await page.getByRole("button", { name: "민준 폴더에서 빼기" }).click();
  await expect(row(page, "민준")).toHaveCount(0);
  await expect(tile(page, "민준")).toBeVisible();
  await expect(page.getByRole("status").getByText("폴더에서 뺐어요")).toBeVisible();
  await page.getByRole("status").getByRole("button", { name: "되돌리기" }).click();
  await expect(row(page, "민준")).toBeVisible();
  await expect(tile(page, "민준")).toHaveCount(0);

  // 홈 막대 34px을 흉내 내고 맨 아래까지 내려도 마지막 내용이 아래 메뉴에 가려지지 않는다
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  const gap = await page.evaluate(() => {
    const last = document.querySelector<HTMLElement>("a[href*='/people/new?folder=']")!.getBoundingClientRect();
    const navTop = Math.min(...[...document.querySelectorAll("nav")].map((n) => n.getBoundingClientRect()).filter((r) => r.height > 0 && r.top > innerHeight / 2).map((r) => r.top));
    return navTop - last.bottom;
  });
  expect(gap).toBeGreaterThan(0);
  await shot(page, "filled-bottom");
});
