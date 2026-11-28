import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

// 앱(Capacitor 웹뷰, UA에 ReadmeApp)을 처음 켤 때만 서버가 첫 HTML에 움직이는 로딩 덮개(로고 + 우주 캐릭터 + 한 줄 소개)를 그린다(components/LaunchOverlay.tsx).
// 웹 브라우저에는 없고, 앱이어도 한 번 보여 준 뒤(전체 새로고침·화면 이동)에는 다시 안 보이며, 사라진 뒤에는 정상으로 눌린다.
// 웹이 금방 준비돼도 처음 그려진 때부터 최소 1.1초는 보인다
const APP_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ReadmeApp (ios)";

/** 화면 스크립트를 잠깐 늦춰 덮개가 보이는 구간을 만든다(hydrate가 늦어지는 느린 네트워크) */
async function slowScripts(page: Page, ms: number) {
  await page.route("**/_next/static/**/*.js", async (route) => {
    await new Promise((r) => setTimeout(r, ms));
    await route.continue();
  });
}

test.describe("앱 첫 실행 로딩 덮개", () => {
  test.use({ userAgent: APP_UA });

  test("처음 켜면 보였다가 사라지고, 그 뒤 새로고침·화면 이동에는 안 보이며, 조작이 막히지 않는다", async ({ page }) => {
    await slowScripts(page, 1500);
    await page.goto("/", { waitUntil: "commit" });
    const boot = page.getByRole("status", { name: "불러오는 중" });
    await expect(boot).toBeVisible();
    // 글자는 로고와 한 줄 소개뿐(스크린리더에는 이름만 읽힌다), 캐릭터가 얹혀 있다
    await expect(boot.locator(".ry-word")).toHaveText("기억해");
    await expect(boot.locator(".ry-tag")).toHaveText("소울메이트 컨닝페이퍼");
    await expect(boot).toHaveText("기억해소울메이트 컨닝페이퍼");
    await expect(boot.locator(".ry-mascot")).toBeVisible();
    // 앱이 hydrate되면 걷힌다
    await expect(boot).toHaveCount(0, { timeout: 20_000 });
    await page.unroute("**/_next/static/**/*.js");

    // 사라진 뒤에는 눌러진다(데모 가입 → 온보딩)
    await signIn(page);
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.locator(".ry-boot")).toHaveCount(0);

    // 전체 새로고침해도 이 앱 실행 중에는 처음부터 숨겨져 있다
    await page.reload({ waitUntil: "commit" });
    await expect(page.locator("html")).toHaveClass(/ry-seen/);
    await expect(page.locator(".ry-boot")).toBeHidden();
    await expect(page.getByRole("button", { name: "건너뛰기" })).toBeVisible();
  });
});

test.describe("영어 앱", () => {
  test.use({ userAgent: APP_UA, locale: "en-US" });

  test("스크린리더 이름과 로고·한 줄 소개 글자가 영어로 나온다", async ({ page }) => {
    await slowScripts(page, 1200);
    await page.goto("/", { waitUntil: "commit" });
    const boot = page.getByRole("status", { name: "Loading" });
    await expect(boot).toBeVisible();
    await expect(boot.locator(".ry-word")).toHaveText("Remember");
    await expect(boot.locator(".ry-tag")).toHaveText("Your cheat sheet for the people you love");
    await expect(boot).toHaveCount(0, { timeout: 20_000 });
  });
});

test.describe("최소 노출 시간", () => {
  test.use({ userAgent: APP_UA });

  test("웹이 금방 준비돼도 덮개가 바로 걷히지 않고 장면이 보일 만큼은 남는다", async ({ page }) => {
    await page.goto("/", { waitUntil: "commit" });
    const boot = page.getByRole("status", { name: "불러오는 중" });
    await expect(boot).toBeVisible();
    const seenAt = Date.now();
    await expect(boot).toHaveCount(0, { timeout: 20_000 });
    // 처음 그려진 뒤 1.1초 + 걷는 0.45초(여유를 두고 1초 이상만 확인한다)
    expect(Date.now() - seenAt).toBeGreaterThanOrEqual(1000);
  });
});

test("웹 브라우저에는 로딩 덮개가 없다", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".ry-boot")).toHaveCount(0);
  await expect(page.getByRole("status", { name: "불러오는 중" })).toHaveCount(0);
});
