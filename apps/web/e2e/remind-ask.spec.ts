import { expect, test, type Browser, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DB_URL, KEY_B64, withDb } from "./db";
import { fakeOrganize, signIn } from "./helpers";

// 첫 메모 뒤 '알림 받기' 안내(components/RemindAsk.tsx): 계정의 첫 메모를 저장하고 그 사람 화면에 오면 아래 시트로 한 번만 묻는다.
// 웹 브라우저는 VAPID 키가 있어야 묻는데(개발 서버엔 없다) 앱(Capacitor)은 키 없이도 OS 알림 허락을 묻는다: 진짜 기기 대신 네이티브 다리를 흉내 낸다
// (안드로이드 모양 + LocalNotifications 플러그인 헤더, 허락 상태는 window.__perm). 부른 플러그인 메서드는 window.__calls에 쌓인다.
// 흉내는 이 파일에서 addInitScript로만 넣는다(운영 코드에 시험용 분기를 두지 않는다)

/** 개발 서버에 웹 푸시 키(VAPID)가 있나: 있으면 웹 브라우저도 묻는다 */
const WEB_PUSH = /^VAPID_PUBLIC_KEY=\S/m.test(readFileSync(resolve(process.cwd(), ".env.local"), "utf8"));
const GENERIC = "챙길 날 다가오면 알려 드릴까요?";
// SHOTS=폴더 를 주면 안내 화면을 그 폴더에 저장한다
async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}
const ASK = (page: Page) => page.getByRole("dialog", { name: /알려 드릴까요\?$/ });

/** 네이티브 다리 흉내. perm: OS 알림 허락의 처음 상태(prompt면 묻기 전, requestPermissions를 부르면 허락으로 바뀐다) */
async function fakeNative(page: Page, perm: "prompt" | "granted" | "denied" = "prompt") {
  await page.addInitScript((initial) => {
    const w = window as unknown as Record<string, unknown>;
    const calls: string[] = [];
    w.__calls = calls;
    w.__perm = initial;
    w.androidBridge = {};
    const promise = (name: string) => ({ name, rtype: "promise" });
    const listen = [
      { name: "addListener", rtype: "none" },
      { name: "removeListener", rtype: "none" },
    ];
    w.Capacitor = {
      // 진짜 앱에서는 네이티브 다리가 이 둘을 준다(앱 안인지 알아보는 데 쓴다)
      isNativePlatform: () => true,
      getPlatform: () => "android",
      PluginHeaders: [
        { name: "App", methods: [promise("getInfo"), ...listen] },
        { name: "LocalNotifications", methods: [promise("checkPermissions"), promise("requestPermissions"), promise("getPending"), promise("cancel"), promise("schedule"), ...listen] },
      ],
      nativePromise: (plugin: string, method: string) => {
        calls.push(`${plugin}.${method}`);
        if (plugin === "App" && method === "getInfo") return Promise.resolve({ build: "1" });
        if (plugin === "LocalNotifications" && method === "checkPermissions") return Promise.resolve({ display: w.__perm });
        if (plugin === "LocalNotifications" && method === "requestPermissions") {
          w.__perm = "granted";
          return Promise.resolve({ display: "granted" });
        }
        if (plugin === "LocalNotifications" && method === "getPending") return Promise.resolve({ notifications: [] });
        return Promise.resolve({});
      },
      nativeCallback: () => `cb-${Math.random()}`,
    };
  }, perm);
}

const nativeCalls = (page: Page) => page.evaluate(() => (window as unknown as { __calls: string[] }).__calls);

async function newApp(browser: Browser, perm: "prompt" | "granted" | "denied" = "prompt") {
  const page = await (await browser.newContext()).newPage();
  await fakeNative(page, perm);
  return page;
}

/** 이 계정(세션 쿠키)이 남긴 remind_ask 기록 수(source별) */
async function askEvents(page: Page, source: string): Promise<number> {
  const raw = (await page.context().cookies()).find((c) => c.name.endsWith("session_token"))?.value;
  if (!raw) return 0;
  const token = decodeURIComponent(raw).split(".")[0]!;
  return withDb(async (db) => {
    const r = await db.query<{ n: string }>(
      `select count(*) as n from app_events e join session s on s."userId" = e.user_id where s.token = $1 and e.name = 'remind_ask' and e.source = $2`,
      [token, source],
    );
    return Number(r.rows[0]?.n ?? 0);
  });
}

/**
 * 가입 → 온보딩에서 엄마에게 첫 메모를 저장하고 '엄마 보기'로 사람 화면까지.
 * 제안은 정해 둔 값: birthday를 주면 그 날을 엄마 생일로 제안하고 '기억해 두기'를 눌러 진짜 서버가 적게 한다(없으면 더할 게 없다)
 */
async function firstMemo(page: Page, birthday?: { month: number; day: number }) {
  await fakeOrganize(page, (notes) =>
    birthday
      ? {
          state: "ok",
          groups: [
            {
              id: notes[0]!.contactId,
              name: "엄마",
              lines: [{ key: "0", section: "dates", label: "생일", value: "", target: "dates.birthday", date: { calendar: "solar", month: birthday.month, day: birthday.day }, editable: true }],
            },
          ],
        }
      : { state: "nothing" },
  );
  await page.goto("/");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "엄마", exact: true }).click();
  await page.getByRole("textbox", { name: "엄마는 장미꽃을 좋아해" }).fill("엄마는 장미꽃을 좋아해");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  const saved = page.getByRole("dialog", { name: "엄마 메모장에 저장했어요" });
  if (birthday) await saved.getByRole("button", { name: "기억해 두기" }).click();
  await expect(saved.getByRole("button", { name: "엄마 보기" })).toBeVisible();
  await saved.getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=/);
}

/** 오늘(서울)로부터 days일 뒤의 양력 월·일 */
function inDays(days: number): { month: number; day: number } {
  const seoul = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  seoul.setDate(seoul.getDate() + days);
  return { month: seoul.getMonth() + 1, day: seoul.getDate() };
}

test("앱: 첫 메모를 저장하고 사람 화면에 오면 한 번 묻고, 나중에를 누르면 닫혀서 다시 오지 않는다", async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newApp(browser);
  await firstMemo(page);

  // 날이 안 나온 메모: 챙길 날 다가오면. 설명 글 없이 물음 하나와 알약 둘뿐(환영 알림이 지나간 뒤에 뜬다)
  const ask = page.getByRole("dialog", { name: GENERIC });
  await expect(ask).toBeVisible({ timeout: 20_000 });
  await shot(page, "remind-ask-generic");
  await expect(ask.getByRole("button", { name: "알림 받기" })).toBeVisible();
  await expect(ask.getByRole("button", { name: "나중에" })).toBeVisible();
  expect((await ask.innerText()).split("\n").map((l) => l.trim()).filter(Boolean)).toEqual([GENERIC, "나중에", "알림 받기"]);
  await expect.poll(() => askEvents(page, "shown")).toBe(1);

  // 아래 홈 막대(안전 영역 34px)가 있어도 알약이 가려지지 않는다
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  const yes = await ask.getByRole("button", { name: "알림 받기" }).boundingBox();
  const later = await ask.getByRole("button", { name: "나중에" }).boundingBox();
  const height = await page.evaluate(() => window.innerHeight);
  for (const b of [yes!, later!]) expect(b.y + b.height).toBeLessThanOrEqual(height - 34);
  await page.evaluate(() => document.documentElement.style.removeProperty("--safe-area-inset-bottom"));

  // 나중에: 닫히고, OS 허락 창은 띄우지 않고, 두 번 다시 안 뜬다(표시는 기기에 남는다)
  await ask.getByRole("button", { name: "나중에" }).click();
  await expect(ask).toHaveCount(0);
  await expect.poll(() => askEvents(page, "later")).toBe(1);
  expect(await askEvents(page, "yes")).toBe(0);
  expect(await nativeCalls(page)).not.toContain("LocalNotifications.requestPermissions");
  expect(await page.evaluate(() => localStorage.getItem("rm_remind_ask"))).not.toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).toBeNull();

  // 새로 고침해도, 방금 첫 메모를 저장한 표시가 다시 남아 있어도 뜨지 않는다
  await page.evaluate(() => {
    const id = location.pathname.split("/people/")[1]!.split("/")[0]!;
    sessionStorage.setItem("rm_remind_pending", JSON.stringify({ ids: [id], at: Date.now(), welcome: false }));
  });
  await page.reload();
  await page.waitForTimeout(2_500);
  await expect(ASK(page)).toHaveCount(0);
  expect(await askEvents(page, "shown")).toBe(1);
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).toBeNull();
});

test("앱: 안내가 뜨기를 기다리는 사이 화면을 떠나도 안내는 사라지지 않는다 — 표시가 남아 다시 사람 화면에 오면 묻고, 그전엔 물었다고 적지 않는다", async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newApp(browser);
  await firstMemo(page);
  // 사람 화면에 막 왔다(환영 알림이 지나가길 기다리는 중): 아직 안 떴다. 곧바로 다른 화면으로 간다
  await expect(ASK(page)).toHaveCount(0);
  await page.getByRole("link", { name: "사람들" }).click();
  await expect(page).toHaveURL(/\/people$/);
  // 떴어야 할 때가 지나도 아무것도 뜨지 않고, 물었다는 기록·기기 표시도 없고, 방금 저장했다는 표시는 남아 있다
  await page.waitForTimeout(6_500);
  await expect(ASK(page)).toHaveCount(0);
  expect(await askEvents(page, "shown")).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem("rm_remind_ask"))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).not.toBeNull();
  // 그 사람 화면에 다시 오면 그때 묻는다
  await page.goBack();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}/);
  const ask = page.getByRole("dialog", { name: GENERIC });
  await expect(ask).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => askEvents(page, "shown")).toBe(1);
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).toBeNull();
});

test("앱: 메모에서 생일이 나왔으면 사람 이름과 날로 묻고, 알림 받기는 설정과 같은 알림 받기를 켜며 OS 허락을 묻는다", async ({ browser }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(120_000);
  const page = await newApp(browser);
  // 메모에서 엄마 생일이 나와 '기억해 두기'로 적힌다(20일 뒤 → 기본 알림 시점 1주일 전)
  await firstMemo(page, inDays(20));

  const ask = page.getByRole("dialog", { name: "엄마 생일 7일 전에 알려 드릴까요?" });
  await expect(ask).toBeVisible({ timeout: 20_000 });
  await shot(page, "remind-ask-dated");
  // 아직 OS 허락 창은 없다(묻기 전)
  expect(await nativeCalls(page)).not.toContain("LocalNotifications.requestPermissions");

  // 알림 받기: 설정의 스위치와 같은 서버 동작(push_enabled 켜기)을 부르고, OS 알림 허락을 묻고, 시트가 닫힌다
  const pref = page.waitForRequest((r) => r.method() === "POST" && (r.postData() ?? "").includes("push_enabled"));
  await ask.getByRole("button", { name: "알림 받기" }).click();
  await pref;
  await expect(ask).toHaveCount(0);
  await expect.poll(() => nativeCalls(page)).toContain("LocalNotifications.requestPermissions");
  await expect.poll(() => askEvents(page, "yes")).toBe(1);
  expect(await askEvents(page, "later")).toBe(0);

  // 설정에서도 알림 받기가 켜져 있다(같은 설정)
  await page.goto("/privacy");
  await expect(page.getByRole("switch", { name: "알림 받기" })).toBeChecked();
  // 허락한 기기에서는 다시 묻지 않는다
  expect(await page.evaluate(() => localStorage.getItem("rm_remind_ask"))).not.toBeNull();
});

test("앱: 이미 허락·거절한 기기와 알림을 꺼 둔 사람에게는 묻지 않는다", async ({ browser }) => {
  test.setTimeout(150_000);
  for (const perm of ["granted", "denied"] as const) {
    const page = await newApp(browser, perm);
    await firstMemo(page);
    await page.waitForTimeout(6_500);
    await expect(ASK(page)).toHaveCount(0);
    expect(await askEvents(page, "shown"), perm).toBe(0);
    // 묻지 않기로 정했어도 표시는 지워진다(나중에 다른 화면에서 갑자기 뜨지 않게)
    expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending")), perm).toBeNull();
    await page.context().close();
  }

  // 설정에서 알림 받기를 끈 사람: 묻지 않는다(끈 것은 사람이 정한 것)
  const page = await newApp(browser);
  await fakeOrganize(page);
  await page.goto("/");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/privacy");
  await page.getByRole("switch", { name: "알림 받기" }).click();
  await expect(page.getByRole("switch", { name: "알림 받기" })).not.toBeChecked();
  await page.goto("/voice");
  await page.getByRole("button", { name: "사람 추가하기" }).click();
  await page.getByRole("combobox", { name: "이름" }).fill("엄마");
  await page.getByRole("textbox", { name: /기억해 둘 것/ }).fill("엄마는 장미꽃을 좋아해");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.getByRole("dialog", { name: "엄마 메모장에 저장했어요" }).getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=/);
  await page.waitForTimeout(2_500);
  await expect(ASK(page)).toHaveCount(0);
  expect(await askEvents(page, "shown")).toBe(0);
});

test("앱: 첫 메모만 묻는다 — 두 번째 메모를 저장하고 사람 화면에 가도 안 묻고, 알림을 못 쓰는 웹 브라우저에서도 안 묻는다", async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await newApp(browser);
  await fakeOrganize(page);
  await page.goto("/");
  await signIn(page);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page).toHaveURL(/\/home$/);

  const write = async (text: string) => {
    await page.goto("/voice");
    await page.getByRole("button", { name: "사람 추가하기" }).click();
    await page.getByRole("combobox", { name: "이름" }).fill("엄마");
    await page.getByRole("textbox", { name: /기억해 둘 것/ }).fill(text);
    await page.getByRole("button", { name: "저장", exact: true }).click();
    return page.getByRole("dialog", { name: "엄마 메모장에 저장했어요" });
  };

  // 첫 메모: '계속 쓰기'로 사람 화면에 가지 않아도 표시는 남는다(30분 안에 그 사람 화면에 가면 묻는다)
  const first = await write("엄마는 장미꽃을 좋아해");
  await expect(first.getByRole("button", { name: "계속 쓰기" })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("rm_remind_pending") ?? "null")?.ids?.length ?? 0)).toBe(1);
  // 표시를 지우고(묻기 전으로) 두 번째 메모를 저장한다: 첫 메모가 아니라 표시가 다시 남지 않는다
  await page.evaluate(() => sessionStorage.removeItem("rm_remind_pending"));
  const second = await write("엄마는 마라탕도 좋아해");
  await expect(second.getByRole("button", { name: "엄마 보기" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).toBeNull();
  await second.getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=/);
  await page.waitForTimeout(2_500);
  await expect(ASK(page)).toHaveCount(0);
  expect(await askEvents(page, "shown")).toBe(0);
  await page.context().close();

  // 웹 브라우저(웹 푸시 키가 없는 서버): 첫 메모 뒤에도 묻지 않는다
  if (WEB_PUSH) return;
  const web = await (await browser.newContext()).newPage();
  await fakeOrganize(web);
  await web.goto("/");
  await signIn(web);
  await expect(web).toHaveURL(/\/onboarding$/);
  await web.getByRole("button", { name: "엄마", exact: true }).click();
  await web.getByRole("textbox", { name: "엄마는 장미꽃을 좋아해" }).fill("엄마는 장미꽃을 좋아해");
  await web.getByRole("button", { name: "저장", exact: true }).click();
  await web.getByRole("dialog", { name: "엄마 메모장에 저장했어요" }).getByRole("button", { name: "엄마 보기" }).click();
  await expect(web).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=/);
  await web.waitForTimeout(6_500);
  await expect(ASK(web)).toHaveCount(0);
  expect(await askEvents(web, "shown")).toBe(0);
});

test("앱: 첫 메모에서 생일이 나와 알릴 날이 생겨도 맥락 없는 OS 허락 창이 먼저 뜨지 않고, 안내에서 허락하면 그때 OS 창이 뜬다", async ({ browser }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(120_000);
  // 앱 웹뷰(UA에 ReadmeApp)여야 (app) 틀이 기기 로컬 알림 예약 목록을 만든다
  const page = await (await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36 ReadmeApp (android)" })).newPage();
  await fakeNative(page);
  await firstMemo(page, inDays(20));
  const ask = page.getByRole("dialog", { name: "엄마 생일 7일 전에 알려 드릴까요?" });
  await expect(ask).toBeVisible({ timeout: 20_000 });
  // 알릴 날(생일)이 있는 화면을 한참 보았어도 OS 허락 창은 아직이다(예약 목록이 생긴 순간에 앱이 먼저 묻지 않는다)
  expect(await nativeCalls(page)).toContain("LocalNotifications.getPending");
  expect(await nativeCalls(page)).not.toContain("LocalNotifications.requestPermissions");
  await ask.getByRole("button", { name: "알림 받기" }).click();
  await expect(ask).toHaveCount(0);
  await expect.poll(() => nativeCalls(page)).toContain("LocalNotifications.requestPermissions");
  // 허락한 직후 기기 로컬 알림을 바로 예약한다
  await expect.poll(() => nativeCalls(page)).toContain("LocalNotifications.schedule");
});
