import { expect, test, type Browser, type Page } from "@playwright/test";
import { withDb } from "./db";
import { ADMIN_KEY } from "./helpers";

// 가입 앞 흐름의 새는 곳 막기:
// ① 앱 안 브라우저(카톡·인스타 등)에서 구글 로그인이 막히는 것 → 구글 단추를 누르면 로그인을 시작하지 않고 빠져나간다
// ② 공개 화면의 앱 받기 알약이 안드로이드에서 막다른 길인 것 → '바로 시작하기'(Play 공개 전)
// ③ 측정 구멍: login_tap·login_fail·inapp_escape·store_tap(이용 기록 /api/e → app_events)
// 로그인 없이 보는 화면이라 단독으로 돌려도 된다. Play 공개 뒤 라벨('Google Play에서 받기')은 서버 환경(PLAY_PUBLIC=1)이 달라 여기서는 보지 않는다

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const APP_STORE = "https://apps.apple.com/kr/app/id6834970170";

async function newPage(browser: Browser, userAgent: string, mobile = true) {
  const ctx = await browser.newContext(mobile ? { userAgent, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { userAgent, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  // 화면이 붙을 때 서버 화면과 어긋났다는 경고가 없어야 한다
  const warnings: string[] = [];
  page.on("console", (m) => {
    if (/hydrat|did not match/i.test(m.text())) warnings.push(m.text());
  });
  return { ctx, page, warnings };
}

/** 이 기기의 익명 방문자 id(화면이 처음 열릴 때 기기에 만들어 둔다). 다른 주소로 떠나기 전에 읽어 둔다 */
async function anonOf(page: Page): Promise<string> {
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rm_aid"))).toBeTruthy();
  return (await page.evaluate(() => localStorage.getItem("rm_aid")))!;
}

/** 이 기기(익명 방문자 id)로 남은 기록의 source들 */
async function sources(anon: string, name: string): Promise<string[]> {
  return withDb(async (db) => (await db.query<{ source: string | null }>("select source from app_events where anon = $1 and name = $2 order by id", [anon, name])).rows.map((r) => r.source ?? ""));
}

test.describe("공개 화면 앱 받기 알약", () => {
  test("안드로이드: '바로 시작하기'(Apple 로고 없음) → /get?from=…&next=/ 로 가고 누른 것이 남는다", async ({ browser }) => {
    const { ctx, page, warnings } = await newPage(browser, ANDROID);
    for (const [path, from] of [
      ["/lunar-birthday", "seo_lunar"],
      ["/gifts", "seo_gifts"],
      ["/gifts/parents", "seo_guide"],
    ] as const) {
      await page.goto(path);
      const pill = page.getByRole("link", { name: "바로 시작하기" });
      await expect(pill).toHaveAttribute("href", `/get?from=${from}&next=%2F`);
      await expect(pill.locator("svg")).toHaveCount(0);
      await expect(page.getByRole("link", { name: "App Store에서 받기" })).toHaveCount(0);
    }
    // 누르면 서버가 Play 공개 전에는 웹 시작 화면으로 보낸다
    await page.goto("/lunar-birthday");
    const anon = await anonOf(page);
    await page.getByRole("link", { name: "바로 시작하기" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(() => sources(anon, "store_tap")).toEqual(["seo_lunar"]);
    expect(warnings).toEqual([]);
    await ctx.close();
  });

  test("아이폰: App Store 알약 그대로(Apple 로고), 누르면 /get?from=… 으로 가고 store_tap은 남기지 않는다", async ({ browser }) => {
    const { ctx, page, warnings } = await newPage(browser, IOS);
    await page.route("**/get?from=seo_lunar", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
    await page.goto("/lunar-birthday");
    const pill = page.getByRole("link", { name: "App Store에서 받기" });
    await expect(pill).toHaveAttribute("href", APP_STORE);
    await expect(pill.locator("svg")).toHaveCount(1);
    const anon = await anonOf(page);
    await pill.click();
    await expect(page).toHaveURL(/\/get\?from=seo_lunar$/);
    expect(await sources(anon, "store_tap")).toEqual([]);
    expect(warnings).toEqual([]);
    await ctx.close();
  });

  test("스크립트가 없으면 안드로이드에서도 서버가 그린 그대로 App Store 링크(막다른 길 없음, 안드로이드 전환은 화면이 붙은 뒤)", async ({ browser }) => {
    const ctx = await browser.newContext({ userAgent: ANDROID, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/lunar-birthday");
    await expect(page.getByRole("link", { name: "App Store에서 받기" })).toHaveAttribute("href", APP_STORE);
    await expect(page.getByRole("link", { name: "바로 시작하기" })).toHaveCount(0);
    await ctx.close();
  });

  test("PC: App Store 주소 그대로 가고, 누른 것을 store_tap으로 남긴다", async ({ browser }) => {
    const { ctx, page, warnings } = await newPage(browser, DESKTOP, false);
    await page.route("https://apps.apple.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
    await page.goto("/gifts");
    const pill = page.getByRole("link", { name: "App Store에서 받기" });
    await expect(pill).toHaveAttribute("href", APP_STORE);
    const anon = await anonOf(page);
    await pill.click();
    await expect(page).toHaveURL(APP_STORE);
    await expect.poll(() => sources(anon, "store_tap")).toEqual(["seo_gifts"]);
    expect(warnings).toEqual([]);
    await ctx.close();
  });
});

test.describe("앱 안 브라우저에서 구글 로그인", () => {
  const google = (page: Page) => page.getByRole("button", { name: "Google로 계속하기" });
  const LOGIN = "/login?next=%2Fpeople";

  /** 누른 뒤에 일어난 일: OAuth 시작 요청(/api/auth/sign-in/social)이 나갔는지, 어느 앱 주소(kakaotalk:·intent:)로 이동하려 했는지 */
  function watch(page: Page) {
    const social: string[] = [];
    const nav: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/auth/sign-in/social")) social.push(r.url());
      if (/^(kakaotalk|intent):/.test(r.url())) nav.push(r.url());
    });
    return { social, nav };
  }

  for (const [label, ua] of [
    ["카카오톡(안드로이드)", `${ANDROID} KAKAOTALK/10.4.5`],
    ["카카오톡(아이폰)", `${IOS} KAKAOTALK 10.4.5`],
  ] as const) {
    test(`${label}: 구글 단추는 로그인을 시작하지 않고 카카오톡 외부 브라우저 열기(?next 그대로)로 간다`, async ({ browser }) => {
      const { ctx, page } = await newPage(browser, ua);
      const w = watch(page);
      await page.goto(LOGIN);
      const anon = await anonOf(page);
      // 화면을 열 때는 아무 일도 없다(누른 뒤에만)
      await page.waitForTimeout(800);
      expect(w.nav).toEqual([]);
      await expect(page.getByText("Safari에서 열어야")).toHaveCount(0);
      await google(page).click();
      await expect.poll(() => w.nav).toEqual([`kakaotalk://web/openExternal?url=${encodeURIComponent(page.url())}`]);
      expect(decodeURIComponent(w.nav[0]!)).toContain("/login?next=%2Fpeople");
      await expect.poll(() => sources(anon, "inapp_escape")).toEqual(["kakaotalk"]);
      expect(await sources(anon, "login_tap")).toEqual(["google"]);
      expect(w.social).toEqual([]);
      // 카카오톡은 아래 복사 줄 없이 곧바로 나간다(열렸다면 이 화면은 가려진다). 시험 브라우저는 kakaotalk: 주소를 열 곳이 없어 이 화면이 그대로니,
      // 1.5초 뒤에는 빠져나가지 못한 것으로 보고 '링크 복사' 줄로 이어 준다
      await expect(page.getByText("Safari에서 열어야")).toHaveCount(0);
      await expect(page.getByText("Safari에서 열어야 Google 로그인이 돼요")).toBeVisible({ timeout: 6000 });
      await expect(page.getByRole("button", { name: "링크 복사" })).toBeVisible();
      await ctx.close();
    });

    test(`${label}: 외부 브라우저가 열려 이 화면이 포커스를 잃으면 '링크 복사' 줄은 나오지 않는다`, async ({ browser }) => {
      const { ctx, page } = await newPage(browser, ua);
      const w = watch(page);
      await page.goto(LOGIN);
      await google(page).click();
      await expect.poll(() => w.nav.length).toBe(1);
      // 외부 브라우저가 열린 것처럼 창이 포커스를 잃는다
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await page.waitForTimeout(2200);
      await expect(page.getByText("Safari에서 열어야")).toHaveCount(0);
      await ctx.close();
    });
  }

  test("안드로이드 인스타그램: 크롬 intent 주소로 간다(호스트·경로·쿼리 그대로)", async ({ browser }) => {
    const { ctx, page } = await newPage(browser, `${ANDROID} Instagram 330.0.0.38.109 Android`);
    const w = watch(page);
    await page.goto(LOGIN);
    const anon = await anonOf(page);
    await google(page).click();
    // 요청 주소에는 # 뒤(#Intent;scheme;package;S.browser_fallback_url)가 안 잡힌다: 그 조각은 lib/__tests__/inapp.test.ts에서 본다
    await expect.poll(() => w.nav).toEqual(["intent://localhost:3200/login?next=%2Fpeople"]);
    await expect.poll(() => sources(anon, "inapp_escape")).toEqual(["instagram"]);
    expect(w.social).toEqual([]);
    await ctx.close();
  });

  test("아이폰 인스타그램: 누르기 전에는 없고, 누른 뒤 한 줄 + '링크 복사' 알약, 복사하면 '복사했어요'", async ({ browser }) => {
    const { ctx, page } = await newPage(browser, `${IOS} Instagram 330.0.0.20.113 (iPhone14,5)`);
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://localhost:3200" });
    const w = watch(page);
    await page.goto(LOGIN);
    const anon = await anonOf(page);
    const line = page.getByText("Safari에서 열어야 Google 로그인이 돼요");
    await expect(line).toHaveCount(0);
    await google(page).click();
    await expect(line).toBeVisible();
    // 설명은 그 한 줄뿐(복사 알약 말고 다른 새 글이 없다)
    const row = page.getByRole("status").filter({ has: line });
    await expect(row).toHaveText(/^Safari에서 열어야 Google 로그인이 돼요링크 복사$/);
    await row.getByRole("button", { name: "링크 복사" }).click();
    await expect(row.getByRole("button", { name: "복사했어요" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
    expect(page.url()).toContain("/login?next=%2Fpeople");
    expect(w.nav).toEqual([]);
    expect(w.social).toEqual([]);
    await expect.poll(() => sources(anon, "inapp_escape")).toEqual(["instagram"]);
    await ctx.close();
  });

  test("일반 브라우저(사파리)에서는 그대로 로그인을 시작한다: 구글 단추 누름 login_tap, 시작이 실패하면 login_fail(request)", async ({ browser }) => {
    const { ctx, page } = await newPage(browser, `${IOS} Version/17.0 Safari/604.1`);
    const w = watch(page);
    await page.route("**/api/auth/sign-in/social", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "x" }) }));
    await page.goto(LOGIN);
    const anon = await anonOf(page);
    await google(page).click();
    await expect(page.getByText("로그인을 마치지 못했어요")).toBeVisible();
    expect(w.social.length).toBe(1);
    expect(w.nav).toEqual([]);
    await expect(page.getByText("Safari에서 열어야")).toHaveCount(0);
    await expect.poll(() => sources(anon, "login_tap")).toEqual(["google"]);
    await expect.poll(() => sources(anon, "login_fail")).toEqual(["request"]);
    expect(await sources(anon, "inapp_escape")).toEqual([]);
    await ctx.close();
  });

  test("로그인 오류로 돌아온 화면(/login?failed=1&error=…)은 login_fail을 한 번 남긴다(오류 이름만)", async ({ browser }) => {
    const { ctx, page } = await newPage(browser, `${IOS} Version/17.0 Safari/604.1`);
    await page.goto("/login?next=%2Fhome&failed=1&error=access_denied&error_description=secret%20text");
    await expect(page.getByText("로그인을 마치지 못했어요")).toBeVisible();
    const anon = await anonOf(page);
    await expect.poll(() => sources(anon, "login_fail")).toEqual(["access_denied"]);
    await ctx.close();
  });

  test("로그인 오류로 돌아온 화면에 아는 코드가 아닌 글을 붙여도 기록은 other 하나뿐이다(주소로 기록을 어지럽힐 수 없다)", async ({ browser }) => {
    const { ctx, page } = await newPage(browser, `${IOS} Version/17.0 Safari/604.1`);
    await page.goto("/login?next=%2Fhome&failed=1&error=zzz_flooding_the_log_" + Date.now());
    await expect(page.getByText("로그인을 마치지 못했어요")).toBeVisible();
    const anon = await anonOf(page);
    await expect.poll(() => sources(anon, "login_fail")).toEqual(["other"]);
    await ctx.close();
  });
});

test("통계: 기능 탭에 새 기록이 source별 한국어 이름으로 보이고, 화면이 보낼 수 있는 이름이다", async ({ page, request }) => {
  test.skip(!ADMIN_KEY, "ADMIN_KEY가 없는 개발 환경");
  const rows = [
    { n: "login_tap", s: "google" },
    { n: "inapp_escape", s: "kakaotalk" },
    { n: "store_tap", s: "seo_lunar" },
    { n: "push_perm", s: "denied" },
    { n: "login_fail", s: "access_denied" },
  ];
  expect((await request.post("/api/e", { data: { a: "leakAdmin12345678", e: rows } })).status()).toBe(204);
  // 모르는 이름은 여전히 받지 않는다
  expect((await request.post("/api/e", { data: { e: [{ n: "login_tapp", s: "google" }] } })).status()).toBe(400);
  await page.goto("/admin");
  await page.getByPlaceholder("관리자 키").fill(ADMIN_KEY!);
  await page.getByRole("button", { name: "들어가기" }).click();
  await page.getByRole("navigation", { name: "탭" }).getByRole("link", { name: "기능", exact: true }).click();
  const table = page.getByRole("heading", { name: "기능별 사용", exact: true }).locator("xpath=ancestor::section[1]");
  for (const label of ["로그인 단추 누름 · google", "앱 안 브라우저 탈출(구글 로그인 막힘) · kakaotalk", "앱 받기 누름(아이폰 밖) · seo_lunar", "알림 허락 창 결과 · denied", "로그인 오류로 돌아옴 · access_denied"]) {
    await expect(table.getByText(label, { exact: true })).toBeVisible();
  }
});
