import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "pg";
import { contactIdOf } from "./db";
import { fakeOrganize, signIn, type FakeLine } from "./helpers";

// 스토어 리뷰 부탁: 앱(Capacitor) 안에서만, 잘 쓰는 사람(이틀 이상 열어 봤거나 메모를 둘 이상 저장)에게, 좋은 순간(답장 확인·'기억해 두기'로 기록이 적힌 뒤 홈·사람 화면)에 한 번.
// 이용 기록(review_ask)의 source는 순간_까닭(saved_memos·saved_days·answer_days …). 같은 화면에서 '알림 받기' 안내가 뜨거나 곧 뜰 때는 쉰다.
// 진짜 기기 대신 네이티브 다리를 흉내 낸다(안드로이드 모양 + InAppReview 플러그인 헤더). 부른 플러그인 메서드는 window.__native에 쌓인다.
// 흉내는 이 파일에서 addInitScript로만 넣는다(운영 코드에 시험용 분기를 두지 않는다)

const DB_URL = /^DATABASE_URL=(.*)$/m.exec(readFileSync(resolve(process.cwd(), ".env.local"), "utf8"))?.[1]?.trim();
const REVIEW = "InAppReview.requestReview";

/** plugin=false면 리뷰 플러그인이 안 들어간 예전 앱. remind=true면 알림 허락을 아직 안 물어본 기기(첫 메모 뒤 '알림 받기' 안내가 뜰 수 있다) */
async function fakeApp(page: Page, plugin = true, remind = false) {
  await page.addInitScript(
    ({ withPlugin, withRemind }) => {
      const calls: string[] = [];
      const w = window as unknown as Record<string, unknown>;
      w.__native = calls;
      w.androidBridge = {};
      // GTM이 켜진 모양(dataLayer + google_tag_manager): 화면이 보낸 GTM 이벤트가 여기 쌓인다
      w.dataLayer = [];
      w.google_tag_manager = {};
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
          ...(withPlugin ? [{ name: "InAppReview", methods: [promise("requestReview")] }] : []),
          ...(withRemind
            ? [
                { name: "App", methods: [promise("getInfo"), ...listen] },
                { name: "LocalNotifications", methods: [promise("checkPermissions"), promise("requestPermissions"), promise("getPending"), promise("cancel"), promise("schedule"), ...listen] },
              ]
            : []),
        ],
        nativePromise: (plugin: string, method: string) => {
          calls.push(`${plugin}.${method}`);
          if (plugin === "App" && method === "getInfo") return Promise.resolve({ build: "1" });
          if (plugin === "LocalNotifications" && method === "checkPermissions") return Promise.resolve({ display: "prompt" });
          if (plugin === "LocalNotifications" && method === "getPending") return Promise.resolve({ notifications: [] });
          return Promise.resolve({});
        },
        nativeCallback: () => `cb-${Math.random()}`,
      };
    },
    { withPlugin: plugin, withRemind: remind },
  );
}

async function demo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
}

/** 이 기기의 리뷰 기록(며칠 열었는지·메모를 몇 개 저장했는지·언제 물었는지)과 '방금 저장했다' 표시를 심는다 */
async function seed(page: Page, o: { days: number; memos?: number; asked?: number[]; savedAgoMs?: number }) {
  await page.evaluate(({ days, memos, asked, savedAgoMs }) => {
    const old = Array.from({ length: days }, (_, i) => `2026-10-${String(10 + i).padStart(2, "0")}`);
    localStorage.setItem("rm_review", JSON.stringify({ days: old, memos: memos ?? 0, asked: asked ?? [] }));
    sessionStorage.removeItem("rm_saved");
    if (savedAgoMs != null) sessionStorage.setItem("rm_saved", String(Date.now() - savedAgoMs));
  }, o);
}

/** 우리 통계에 남은 '리뷰 창 띄움' 기록 수(화면에서 보낸 기록이 서버에 실제로 들어갔는지 DB에서 본다). source는 순간_까닭(예: saved_memos) */
async function reviewEvents(source: string): Promise<number> {
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  try {
    const r = await db.query<{ n: string }>("select count(*) as n from app_events where name = 'review_ask' and source = $1", [source]);
    return Number(r.rows[0]?.n ?? 0);
  } finally {
    await db.end();
  }
}

const nativeCalls = (page: Page) => page.evaluate(() => (window as unknown as { __native?: string[] }).__native ?? []);
/** GTM(dataLayer)으로 간 review_ask 이벤트의 from(순간) 값들 */
const gtmReviewAsks = (page: Page) =>
  page.evaluate(() => ((window as unknown as { dataLayer?: { event?: string; from?: string }[] }).dataLayer ?? []).filter((e) => e.event === "review_ask").map((e) => e.from));
/** GTM으로 간 review_ask의 why(까닭) 값들 */
const gtmReviewWhys = (page: Page) =>
  page.evaluate(() => ((window as unknown as { dataLayer?: { event?: string; why?: string }[] }).dataLayer ?? []).filter((e) => e.event === "review_ask").map((e) => e.why));
const daysCount = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("rm_review") ?? "{}").days ?? []).length as number);
const askedCount = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("rm_review") ?? "{}").asked ?? []).length as number);
/** 이 기기에서 센 저장한 메모 수(앱 안에서만 센다: 이 값이 늘었으면 앱 모드가 진짜 켜져 있었다) */
const memosCount = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("rm_review") ?? "{}").memos ?? 0) as number);

// 부탁이 가는 데 걸리는 시간(홈 2.5초, 답장 4초)보다 길게 기다려도 안 가는지 본다
const QUIET_MS = 4_500;

test("앱에서 이틀 이상 써 본 사람이 기록을 저장하고 홈에 돌아오면 리뷰 창을 한 번만 부탁한다(까닭은 days)", async ({ page }) => {
  test.skip(!DB_URL, "DATABASE_URL이 없다");
  test.setTimeout(120_000);
  await fakeApp(page);
  await demo(page);
  await seed(page, { days: 2, savedAgoMs: 1_000 });
  const before = await reviewEvents("saved_days");
  await page.goto("/home");
  await expect.poll(() => nativeCalls(page), { timeout: 15_000 }).toContain(REVIEW);
  await expect.poll(() => reviewEvents("saved_days"), { timeout: 15_000 }).toBe(before + 1);
  expect(await gtmReviewAsks(page)).toEqual(["saved"]);
  expect(await gtmReviewWhys(page)).toEqual(["days"]);
  expect(await askedCount(page)).toBe(1);
  // 표시는 한 번 쓰면 지운다
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).toBeNull();
  // 오늘 연 날도 적혔다(2 + 오늘)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rm_review") ?? "{}").days.length as number)).toBe(3);

  // 90일 안에는 같은 조건이어도 다시 부탁하지 않는다
  await page.evaluate(() => sessionStorage.setItem("rm_saved", String(Date.now())));
  await page.reload();
  await page.waitForTimeout(QUIET_MS);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(1);
});

test("하루만 열었고 메모도 하나뿐이면 묻지 않는다(이틀을 열었거나 메모가 둘이면 묻는다)", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page);
  await demo(page);
  // 오늘이 첫날(옛 날 0 + 오늘) · 메모 하나
  await seed(page, { days: 0, memos: 1, savedAgoMs: 1_000 });
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  // 앱으로 알아봤고(오늘이 적혔다) 하루뿐이라 묻지 않았다
  expect(await daysCount(page)).toBe(1);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(0);
});

test("방금 저장한 게 아니면(표시가 없거나 오래됐으면) 홈에 와도 묻지 않는다", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page);
  await demo(page);
  await seed(page, { days: 5 });
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  expect(await daysCount(page)).toBe(6);
  expect(await nativeCalls(page)).toEqual([]);
  await seed(page, { days: 5, savedAgoMs: 5 * 60_000 });
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(0);
});

test("웹 브라우저에서는 아무 일도 하지 않는다", async ({ page }) => {
  test.setTimeout(120_000);
  await demo(page);
  await seed(page, { days: 5, savedAgoMs: 1_000 });
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  expect(await askedCount(page)).toBe(0);
  // 앱이 아니면 표시를 쓰지도 않는다
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).not.toBeNull();
});

test("물어본 답장을 확인하면 리뷰 창을 부탁한다", async ({ page }) => {
  test.skip(!DB_URL, "DATABASE_URL이 없다");
  test.setTimeout(150_000);
  await fakeApp(page);
  await demo(page);
  // 홈 보라 카드의 '메모장' 알약이 가장 가까운 챙길 날(데모는 엄마 칠순)의 그 사람 화면으로 가는 링크
  const mom = page.getByRole("region", { name: "다가오는 날" }).getByRole("link", { name: "메모장", exact: true });
  const contactId = /\/people\/([0-9a-f-]{36})/.exec((await mom.getAttribute("href")) ?? "")?.[1];
  expect(contactId).toBeTruthy();
  // 그 사람에게서 아직 안 읽은 답장 알림이 온 상태로 만든다
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  try {
    await db.query(
      `insert into notifications (user_id, kind, contact_id, label) select user_id, 'answered', id, '엄마' from contacts where id = $1 on conflict do nothing`,
      [contactId],
    );
  } finally {
    await db.end();
  }
  await seed(page, { days: 4 });
  const before = await reviewEvents("answer_days");
  await page.goto(`/people/${contactId}`);
  await expect.poll(() => nativeCalls(page), { timeout: 20_000 }).toContain(REVIEW);
  await expect.poll(() => reviewEvents("answer_days"), { timeout: 15_000 }).toBe(before + 1);
  expect(await gtmReviewAsks(page)).toEqual(["answer"]);
  expect(await askedCount(page)).toBe(1);
});

test("리뷰 플러그인이 없는 예전 앱이면 조용히 넘어가고 물어봤다고 적지 않는다", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await fakeApp(page, false);
  await demo(page);
  await seed(page, { days: 5, savedAgoMs: 1_000 });
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  // 앱으로 알아봤고(오늘이 적혔다) 부탁은 시도했지만 플러그인이 없어 실패했다 → 아무것도 안 불렸고 적지도 않았다
  expect(await daysCount(page)).toBe(6);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(0);
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).toBeNull();
  // 못 띄웠으니 GTM에도 안 보낸다
  expect(await gtmReviewAsks(page)).toEqual([]);
  // 화면이 멀쩡하다
  await expect(page.getByRole("link", { name: "달력 보기" })).toBeVisible();
  expect(errors.filter((m) => /InAppReview|review/i.test(m))).toEqual([]);
});

// ── 메모를 쓰고 '기억해 두기'로 기록이 적힌 순간(앱 모드) ─────────────────────────────────────────

const FOODS = ["마라탕", "훠궈", "샤브샤브", "쌀국수", "곱창"];
const likesLine = (text: string): FakeLine => ({ key: "0", section: "taste", label: "좋아하는 음식", value: text, target: "taste.likes", text });

const body = (page: Page) => page.getByRole("textbox", { name: /기억해 둘 것/ });
const saveBtn = (page: Page) => page.getByRole("button", { name: "저장", exact: true });
const card = (page: Page) => page.getByRole("dialog", { name: "엄마 메모장에 저장했어요" });

/** 엄마에게 메모를 쓰고 저장해 '이렇게 기억해 둘까요?'(또는 정해 둔 결과) 카드까지 */
async function writeMemo(page: Page, mom: string, text: string) {
  await page.goto(`/voice?to=${mom}`);
  await body(page).fill(text);
  await saveBtn(page).click();
  await expect(card(page)).toBeVisible();
}

/** 제안을 정해 둔다: mode가 ok면 매번 다른 음식 한 줄을 제안하고(같은 값은 적을 게 없으니), 아니면 그 결과 그대로 */
async function fakeProposals(page: Page) {
  const control = { mode: "ok" as "ok" | "nothing" | "failed", n: 0 };
  await fakeOrganize(page, (notes) =>
    control.mode === "ok" ? { state: "ok", groups: [{ id: notes[0]!.contactId, name: "엄마", lines: [likesLine(FOODS[control.n++ % FOODS.length]!)] }] } : { state: control.mode },
  );
  return control;
}

const momOf = async (page: Page) => contactIdOf(await page.context().cookies(), "엄마");

test("메모 둘: 첫날이라도 둘째 메모에서 '기억해 두기'를 누르고 그 사람 화면에 가면 리뷰 창을 부탁한다(까닭은 memos)", async ({ page }) => {
  test.skip(!DB_URL, "DATABASE_URL이 없다");
  test.setTimeout(150_000);
  await fakeApp(page);
  const control = await fakeProposals(page);
  await demo(page);
  const mom = await momOf(page);
  const before = await reviewEvents("saved_memos");

  // 첫째 메모: 더할 것 없음 → 계속 쓰기. 아직 메모 하나라 묻지 않는다
  control.mode = "nothing";
  await writeMemo(page, mom, "엄마 메모 하나");
  await expect(card(page).getByText("새로 더할 건 없었어요")).toBeVisible();
  await card(page).getByRole("button", { name: "계속 쓰기" }).click();
  expect(await memosCount(page)).toBe(1);
  // 앱 모드가 진짜 켜져 있었다: 오늘 연 날(하루)과 메모 수가 적혔다
  expect(await daysCount(page)).toBe(1);

  // 둘째 메모: 기억해 두기 → 적힌다 → 엄마 보기
  control.mode = "ok";
  await writeMemo(page, mom, "엄마는 마라탕을 좋아해");
  await card(page).getByRole("button", { name: "기억해 두기" }).click();
  await expect(card(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect(await memosCount(page)).toBe(2);
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).not.toBeNull();
  expect(await nativeCalls(page)).not.toContain(REVIEW); // 카드에서는 묻지 않는다(다른 화면으로 가야 한다)
  await card(page).getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=remembered$/);

  await expect.poll(() => nativeCalls(page), { timeout: 20_000 }).toContain(REVIEW);
  await expect.poll(() => reviewEvents("saved_memos"), { timeout: 15_000 }).toBe(before + 1);
  expect(await gtmReviewAsks(page)).toEqual(["saved"]);
  expect(await gtmReviewWhys(page)).toEqual(["memos"]);
  expect(await askedCount(page)).toBe(1);
  expect(await daysCount(page)).toBe(1); // 이틀이 아니라 메모 때문이다
});

test("메모 하나(첫날): '기억해 두기'로 적고 그 사람 화면에 가도 묻지 않는다", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeApp(page);
  await fakeProposals(page);
  await demo(page);
  const mom = await momOf(page);
  await writeMemo(page, mom, "엄마는 마라탕을 좋아해");
  await card(page).getByRole("button", { name: "기억해 두기" }).click();
  await expect(card(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await card(page).getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=remembered$/);
  await page.waitForTimeout(QUIET_MS + 1_500);
  // 앱 모드였고(메모 수가 적혔다) 하루·메모 하나라 묻지 않았다
  expect(await memosCount(page)).toBe(1);
  expect(await daysCount(page)).toBe(1);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(0);
});

test("둘째 날: 이틀째 열었고 '기억해 두기'로 적힌 뒤 그 사람 화면에 가면 리뷰 창을 부탁한다(까닭은 days)", async ({ page }) => {
  test.skip(!DB_URL, "DATABASE_URL이 없다");
  test.setTimeout(120_000);
  await fakeApp(page);
  await fakeProposals(page);
  await demo(page);
  const mom = await momOf(page);
  // 어제 한 번 열어 본 기기(오늘이 적히면 이틀)
  await seed(page, { days: 1 });
  const before = await reviewEvents("saved_days");
  await writeMemo(page, mom, "엄마는 마라탕을 좋아해");
  expect(await daysCount(page)).toBe(2);
  await card(page).getByRole("button", { name: "기억해 두기" }).click();
  await expect(card(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await card(page).getByRole("button", { name: "엄마 보기" }).click();
  await expect.poll(() => nativeCalls(page), { timeout: 20_000 }).toContain(REVIEW);
  await expect.poll(() => reviewEvents("saved_days"), { timeout: 15_000 }).toBe(before + 1);
  expect(await gtmReviewWhys(page)).toEqual(["days"]);
});

test("그냥 둘게요·더할 게 없었음·실패는 좋은 순간이 아니다: 잘 쓰는 사람이어도 이어서 홈에 가도 묻지 않는다", async ({ page }) => {
  test.setTimeout(150_000);
  await fakeApp(page);
  const control = await fakeProposals(page);
  await demo(page);
  const mom = await momOf(page);
  // 이미 잘 쓰는 사람(메모 5개, 이틀 이상)
  await seed(page, { days: 3, memos: 5 });

  // 그냥 둘게요
  await writeMemo(page, mom, "엄마는 마라탕을 좋아해");
  await card(page).getByRole("button", { name: "그냥 둘게요" }).click();
  await expect(card(page)).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).toBeNull();

  // 더할 게 없었음
  control.mode = "nothing";
  await writeMemo(page, mom, "엄마 메모 둘");
  await expect(card(page).getByText("새로 더할 건 없었어요")).toBeVisible();
  await card(page).getByRole("button", { name: "계속 쓰기" }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).toBeNull();

  // 제안 실패
  control.mode = "failed";
  await writeMemo(page, mom, "엄마 메모 셋");
  await expect(card(page).getByText("정리하지 못했어요 · 메모는 저장됐어요")).toBeVisible();
  await card(page).getByRole("button", { name: "계속 쓰기" }).click();
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).toBeNull();

  // 메모는 세 번 저장됐으니 5 + 3이다(앱 모드였다). 홈에 가도 부탁하지 않는다
  expect(await memosCount(page)).toBe(8);
  // (이 계정의 첫 메모가 남긴 '알림 받기' 안내 표시가 부탁을 막은 것으로 보이지 않게 지운다)
  await page.evaluate(() => sessionStorage.removeItem("rm_remind_pending"));
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(0);
});

/** 가입 → 온보딩에서 엄마에게 첫 메모를 저장하고 '기억해 두기'까지(이 계정의 진짜 첫 메모라 '알림 받기' 안내를 부른다). 잘 쓰는 사람의 기기로 만들어 둔다 */
async function firstMemoRemembered(page: Page) {
  await page.goto("/");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  await seed(page, { days: 3, memos: 5 });
  await page.getByRole("button", { name: "엄마", exact: true }).click();
  await page.getByRole("textbox", { name: "엄마는 장미꽃을 좋아해" }).fill("엄마는 마라탕을 좋아해");
  await saveBtn(page).click();
  await expect(card(page)).toBeVisible();
  await card(page).getByRole("button", { name: "기억해 두기" }).click();
  await expect(card(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
}

test("알림 안내와 겹치지 않는다: 첫 메모 뒤 '알림 받기' 안내가 뜬 화면에서는 리뷰를 부탁하지 않고, 안내를 닫아도 이번 방문에는 다시 부탁하지 않는다", async ({ page }) => {
  test.setTimeout(150_000);
  await fakeApp(page, true, true);
  await fakeProposals(page);
  await firstMemoRemembered(page);
  await card(page).getByRole("button", { name: "엄마 보기" }).click();

  // 알림 안내가 떴다(시트는 하나)
  const remind = page.getByRole("dialog", { name: /알려 드릴까요\?$/ });
  await expect(remind).toBeVisible({ timeout: 20_000 });
  // 리뷰 부탁이 오는 시간(4초)보다 오래 기다려도 안 간다
  await page.waitForTimeout(QUIET_MS + 1_500);
  await expect(remind).toBeVisible();
  expect(await nativeCalls(page)).not.toContain(REVIEW);
  expect(await askedCount(page)).toBe(0);
  // 안내를 닫아도 이번 방문에서는 리뷰를 부탁하지 않는다
  await remind.getByRole("button", { name: "나중에" }).click();
  await page.waitForTimeout(1_500);
  expect(await nativeCalls(page)).not.toContain(REVIEW);
  expect(await askedCount(page)).toBe(0);
});

test("알림 안내가 아직 남아 있으면(첫 메모 뒤 다른 화면) 리뷰를 부탁하지 않는다", async ({ page }) => {
  test.setTimeout(150_000);
  await fakeApp(page, true, true);
  await fakeProposals(page);
  await firstMemoRemembered(page);
  // 사람 화면으로 가지 않고 홈으로: 알림 안내 표시(rm_remind_pending)가 아직 살아 있다. 기록이 적힌 직후라 좋은 순간·잘 쓰는 사람이다
  expect(await page.evaluate(() => sessionStorage.getItem("rm_saved"))).not.toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).not.toBeNull();
  await page.goto("/home");
  await page.waitForTimeout(QUIET_MS);
  expect(await page.evaluate(() => sessionStorage.getItem("rm_remind_pending"))).not.toBeNull();
  expect(await daysCount(page)).toBeGreaterThanOrEqual(4); // 앱 모드였다(오늘이 적혔다)
  expect(await nativeCalls(page)).not.toContain(REVIEW);
  expect(await askedCount(page)).toBe(0);
});

test("90일 간격과 평생 3번은 메모 때문에 잘 쓰는 사람에게도 그대로다", async ({ page }) => {
  test.setTimeout(180_000);
  await fakeApp(page);
  await fakeProposals(page);
  await demo(page);
  const mom = await momOf(page);
  const DAY = 24 * 3600_000;

  // 열흘 전에 물었다(90일 안): 메모 5개여도 묻지 않는다
  await seed(page, { days: 0, memos: 5, asked: [Date.now() - 10 * DAY] });
  await writeMemo(page, mom, "엄마는 마라탕을 좋아해");
  await card(page).getByRole("button", { name: "기억해 두기" }).click();
  await expect(card(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect(await memosCount(page)).toBe(6);
  await card(page).getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?tab=remembered$/);
  await page.waitForTimeout(QUIET_MS);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(1);

  // 평생 3번을 이미 채웠다(모두 90일 전보다 오래): 묻지 않는다
  await seed(page, { days: 0, memos: 5, asked: [Date.now() - 400 * DAY, Date.now() - 300 * DAY, Date.now() - 200 * DAY] });
  await writeMemo(page, mom, "엄마는 훠궈도 좋아해");
  await card(page).getByRole("button", { name: "기억해 두기" }).click();
  await expect(card(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect(await memosCount(page)).toBe(6);
  await card(page).getByRole("button", { name: "엄마 보기" }).click();
  await page.waitForTimeout(QUIET_MS);
  expect(await nativeCalls(page)).toEqual([]);
  expect(await askedCount(page)).toBe(3);
});
