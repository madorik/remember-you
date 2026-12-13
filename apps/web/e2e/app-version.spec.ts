import { expect, test, type Page, type Request } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { PLAY_RELEASED_VERSION } from "../lib/app-version";

// 설정의 '앱 버전' 줄: 앱(Capacitor) 안에서만, 설치된 앱 버전 + 스토어에 더 새 판이 있으면 '업데이트'(스토어 앱 화면으로), 아니면 '최신 버전'.
// 진짜 기기 대신 네이티브 다리를 흉내 낸다(플랫폼 + App.getInfo가 주는 버전). 스토어 앱으로 가는 링크(itms-apps·market)는 눌린 순간 window.__opened에 쌓고 이동은 막는다.
// 스토어의 최신 버전은 서버(/api/app-version)가 App Store를 조회해 주는데, 그 응답을 가로채 바꾼다(시험이 바깥 네트워크에 기대지 않는다).
// 흉내는 이 파일에서 addInitScript·route로만 넣는다(운영 코드에 시험용 분기를 두지 않는다)

const IOS_OPEN = "itms-apps://apps.apple.com/app/id6834970170";
const IOS_WEB = "https://apps.apple.com/kr/app/id6834970170";
const ANDROID_OPEN = "market://details?id=kr.readme.app";
const ANDROID_WEB = "https://play.google.com/store/apps/details?id=kr.readme.app";

// SHOTS=폴더 를 주면 화면을 그 폴더에 저장한다
async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

/** 네이티브 다리 흉내: platform은 ios·android, version은 App.getInfo가 주는 설치된 앱 버전 */
async function fakeApp(page: Page, platform: "ios" | "android", version: string) {
  await page.addInitScript(
    ({ platform, version }) => {
      const w = window as unknown as Record<string, unknown>;
      const opened: string[] = [];
      w.__opened = opened;
      // 진짜 앱은 플랫폼을 네이티브 다리(androidBridge · webkit.messageHandlers.bridge)로 알려 준다
      if (platform === "android") w.androidBridge = {};
      else w.webkit = { messageHandlers: { bridge: { postMessage: () => {} } } };
      const promise = (name: string) => ({ name, rtype: "promise" });
      w.Capacitor = {
        isNativePlatform: () => true,
        getPlatform: () => platform,
        PluginHeaders: [{ name: "App", methods: [promise("getInfo"), { name: "addListener", rtype: "none" }, { name: "removeListener", rtype: "none" }] }],
        nativePromise: (plugin: string, method: string) => Promise.resolve(plugin === "App" && method === "getInfo" ? { name: "기억해유", id: "kr.readme.app", build: "14", version } : {}),
        nativeCallback: () => `cb-${Math.random()}`,
      };
      // 앱이 알아서 여는 스토어 링크: 눌린 주소만 적고 이동은 막는다
      document.addEventListener(
        "click",
        (e) => {
          const a = (e.target as Element | null)?.closest?.("a");
          if (a && /^(itms-apps|market):/.test(a.getAttribute("href") ?? "")) {
            opened.push(a.href);
            e.preventDefault();
          }
        },
        true,
      );
    },
    { platform, version },
  );
}

type Latest = { ios: string | null; android: string | null } | "fail" | "abort" | "html";

/** 이 페이지에서 /api/app-version이 불린 횟수를 세고, 응답을 바꿔 준다 */
async function mockLatest(page: Page, latest: Latest): Promise<{ hits: () => number }> {
  let hits = 0;
  await page.route("**/api/app-version", (route) => {
    hits += 1;
    if (latest === "fail") return route.fulfill({ status: 502, contentType: "text/plain", body: "bad gateway" });
    if (latest === "abort") return route.abort();
    if (latest === "html") return route.fulfill({ status: 200, contentType: "text/html", body: "<html>로그인</html>" });
    return route.fulfill({ json: latest });
  });
  return { hits: () => hits };
}

async function demo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
}

/** 설정을 연다(앱 설정 구역이 그려질 때까지) */
async function openSettings(page: Page) {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "앱 설정" })).toBeVisible();
}

const versionRow = (page: Page) => page.getByText("앱 버전", { exact: true }).locator("xpath=..");
const lines = async (page: Page) =>
  (await versionRow(page).innerText())
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
const opened = (page: Page) => page.evaluate(() => (window as unknown as { __opened?: string[] }).__opened ?? []);

/** 스토어(웹 주소)로 간 요청을 모은다 */
function watchStoreRequests(page: Page): () => string[] {
  const urls: string[] = [];
  const on = (r: Request) => {
    if (/^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(r.url())) urls.push(r.url());
  };
  page.on("request", on);
  return () => urls;
}

test("아이폰 앱: 스토어에 더 새 판이 있으면 버전 옆에 '업데이트', 누르면 App Store 앱 주소를 열고, 안 열리면 웹 주소로 간다", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page, "ios", "1.0.4");
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  const latest = await mockLatest(page, { ios: "1.0.5", android: "1.0.6" });
  await page.route("https://apps.apple.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<html>App Store</html>" }));
  await demo(page);
  await openSettings(page);

  // 설명 글 없이 이름·버전·알약 하나뿐
  await expect(versionRow(page)).toBeVisible();
  await expect.poll(() => lines(page)).toEqual(["앱 버전", "1.0.4", "업데이트"]);
  expect(latest.hits()).toBe(1);
  await expect(page.getByText("최신 버전")).toHaveCount(0);
  const update = versionRow(page).getByRole("link", { name: "업데이트" });
  await expect(update).toHaveAttribute("href", IOS_OPEN);
  expect((await update.boundingBox())!.height).toBeGreaterThanOrEqual(34);
  await shot(page, "version-ios-update");

  // 누르면 App Store 앱 주소(itms-apps)가 열린다. 앱이 못 열어서 이 화면이 그대로면 1.5초쯤 뒤 웹 주소로 간다
  await update.click();
  expect(await opened(page)).toEqual([IOS_OPEN]);
  await page.waitForRequest((r) => r.url() === IOS_WEB, { timeout: 10_000 });
  // 스토어 주소(itms-apps)를 링크로 두어도 화면 오류·hydration 경고가 없다
  expect(problems.filter((p) => /hydrat|itms-apps|market:|Invalid|Unhandled|TypeError/i.test(p))).toEqual([]);
});

test("안드로이드 앱: 스토어 앱(market) 주소를 열고, 안 열리면 웹 주소로, 앱을 떠났으면(Play가 떴으면) 웹 주소로 다시 가지 않는다", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page, "android", "1.0.5");
  // 안드로이드의 최신 버전은 서버가 적어 둔 Play 출시 버전이다(아래 /api/app-version 시험): 여기서는 응답을 바꿔 새 판이 있는 것처럼 한다
  await mockLatest(page, { ios: "1.0.4", android: "1.0.9" });
  const store = watchStoreRequests(page);
  await page.route("https://play.google.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<html>Play</html>" }));
  await demo(page);
  await openSettings(page);

  await expect(versionRow(page)).toBeVisible();
  await expect.poll(() => lines(page)).toEqual(["앱 버전", "1.0.5", "업데이트"]);
  const update = versionRow(page).getByRole("link", { name: "업데이트" });
  await expect(update).toHaveAttribute("href", ANDROID_OPEN);
  await shot(page, "version-android-update");

  // 열리지 않았다(Play 앱이 없는 기기): 웹 주소로
  await update.click();
  expect(await opened(page)).toEqual([ANDROID_OPEN]);
  await page.waitForRequest((r) => r.url() === ANDROID_WEB, { timeout: 10_000 });
  expect(store()).toEqual([ANDROID_WEB]);

  // 다시 설정으로 와서 눌렀는데 Play가 떠서 이 화면이 숨었다(visibilitychange): 열린 것으로 보고 웹 주소로 보내지 않는다
  await openSettings(page);
  await expect(versionRow(page)).toBeVisible();
  await versionRow(page).getByRole("link", { name: "업데이트" }).click();
  expect(await opened(page)).toEqual([ANDROID_OPEN]);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(2_300);
  expect(store()).toEqual([ANDROID_WEB]);
  await expect(page).toHaveURL(/\/privacy$/);
});

test("같은 버전이면 '최신 버전'(업데이트 없음), 설치된 쪽이 스토어보다 새로워도 마찬가지", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page, "ios", "1.0.4");
  await mockLatest(page, { ios: "1.0.4", android: "1.0.6" });
  await demo(page);
  await openSettings(page);
  await expect(versionRow(page)).toBeVisible();
  await expect.poll(() => lines(page)).toEqual(["앱 버전", "1.0.4", "최신 버전"]);
  await expect(page.getByRole("link", { name: "업데이트" })).toHaveCount(0);
  await shot(page, "version-ios-latest");

  // 심사 중인 판처럼 스토어보다 새로우면(1.0.4 > 1.0.3) 업데이트를 권하지 않는다. 1.0.10 > 1.0.9도 숫자로 견준다
  await page.unroute("**/api/app-version");
  await mockLatest(page, { ios: "1.0.3", android: "1.0.6" });
  await page.reload();
  await expect(versionRow(page)).toBeVisible();
  await expect.poll(() => lines(page)).toEqual(["앱 버전", "1.0.4", "최신 버전"]);
  await page.unroute("**/api/app-version");
  await mockLatest(page, { ios: "1.0.10", android: "1.0.6" });
  await page.reload();
  await expect(versionRow(page)).toBeVisible();
  await expect.poll(() => lines(page)).toEqual(["앱 버전", "1.0.4", "업데이트"]);
});

test("최신 버전을 못 알아내면(조회 실패·잘못된 응답·네트워크 끊김) 버전만 보이고 단추도 '최신 버전'도 없다", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page, "ios", "1.0.4");
  const failing = await mockLatest(page, "fail");
  await demo(page);
  await openSettings(page);
  await expect.poll(() => failing.hits()).toBe(1);
  await expect(versionRow(page)).toBeVisible();
  await expect.poll(() => lines(page)).toEqual(["앱 버전", "1.0.4"]);
  await page.waitForTimeout(700);
  expect(await lines(page)).toEqual(["앱 버전", "1.0.4"]);
  await expect(page.getByRole("link", { name: "업데이트" })).toHaveCount(0);
  await shot(page, "version-lookup-failed");

  // 서버의 App Store 조회가 실패한 모양(ios null), 로그인 화면 같은 HTML, 끊긴 네트워크도 같다
  for (const latest of [{ ios: null, android: "1.0.6" }, "html", "abort"] as const) {
    await page.unroute("**/api/app-version");
    const m = await mockLatest(page, latest);
    await page.reload();
    await expect.poll(() => m.hits()).toBe(1);
    await expect(versionRow(page)).toBeVisible();
    await expect.poll(() => lines(page), JSON.stringify(latest)).toEqual(["앱 버전", "1.0.4"]);
    await page.waitForTimeout(500);
    expect(await lines(page), JSON.stringify(latest)).toEqual(["앱 버전", "1.0.4"]);
  }
});

test("웹 브라우저: 앱 버전 줄이 없고 최신 버전을 묻지도 않는다", async ({ page }) => {
  test.setTimeout(120_000);
  const latest = await mockLatest(page, { ios: "9.9.9", android: "9.9.9" });
  await demo(page);
  await openSettings(page);
  await expect(page.getByRole("heading", { name: "설정", exact: true })).toBeVisible();
  await expect(page.getByText("앱 공유하기")).toBeVisible();
  await page.waitForTimeout(1_000);
  await expect(page.getByText("앱 버전", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "업데이트" })).toHaveCount(0);
  expect(latest.hits()).toBe(0);
});

test("아래 홈 막대(34px): 버전 줄이 있어도 설정 맨 아래 계정 삭제가 아래 메뉴에 가리지 않고, 알약이 화면 안에 있다", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page, "ios", "1.0.4");
  await mockLatest(page, { ios: "1.0.5", android: "1.0.6" });
  await demo(page);
  await openSettings(page);
  const update = versionRow(page).getByRole("link", { name: "업데이트" });
  await expect(update).toBeVisible();
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));

  const width = page.viewportSize()!.width;
  const pill = (await update.boundingBox())!;
  expect(pill.x + pill.width).toBeLessThanOrEqual(width - 16);

  // 맨 아래까지 내리면 마지막 줄(계정 삭제)이 떠 있는 아래 메뉴 윗면 위에 있다
  const last = page.getByRole("button", { name: "계정 삭제" });
  await last.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const nav = (await page.locator("nav.app-tabbar").boundingBox())!;
  const box = (await last.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
  expect(nav.y + nav.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await shot(page, "version-34px-bottom");

  // 버전 줄은 눌러서 잘 눌린다(알약이 다른 것에 가려지지 않는다)
  await update.scrollIntoViewIfNeeded();
  await update.click();
  expect(await opened(page)).toEqual([IOS_OPEN]);
  await page.evaluate(() => document.documentElement.style.removeProperty("--safe-area-inset-bottom"));
});

test("/api/app-version: 안드로이드는 적어 둔 Play 출시 버전, ios는 조회한 버전이거나 못 가져오면 null(캐시하지 않는다)", async ({ page }) => {
  test.setTimeout(120_000);
  await demo(page);
  const res = await page.request.get("/api/app-version");
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { ios: string | null; android: string };
  expect(body.android).toBe(PLAY_RELEASED_VERSION);
  expect(body.ios === null || /^\d+(\.\d+)*$/.test(body.ios)).toBe(true);
  expect(res.headers()["cache-control"]?.includes("no-store")).toBe(body.ios === null);
});

test("로그인하지 않으면 /api/app-version도 시작 화면으로 돌려보낸다", async ({ request }) => {
  const res = await request.get("/api/app-version", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers().location).toContain("/?next=");
});
