import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { DB_URL, KEY_B64, blockAi, contactIdOf, noteIdsOf, readNote, readSection, withDb } from "./db";
import { fakeFind, fakeOrganize, signIn, type FakeGroup, type FakeLine } from "./helpers";

// 아직 등록하지 않은 사람 이야기만 적은 메모(app/(app)/voice/MemoPad.tsx · useRemember.ts · SaveCard.tsx, 서버 proposeUnsaved · confirmRemember · confirmFirstRemember):
// 칩·@이름·등록한 이름이 하나도 없는 글을 저장하면 AI가 먼저 글에서 사람을 찾아 '이렇게 기억해 둘까요?'로 묻는다(아직 아무것도 저장하지 않는다).
// '기억해 두기'가 사람을 만들고 사람마다 메모를 남기고 켠 줄을 적는다. '직접 고를게요'는 글만 남기고 닫는다. 아무도 못 찾으면 예전처럼 '누구 이야기인지 골라 주세요'.
// 홈 '최근 메모'는 여러 사람에게 남긴 같은 글을 한 장으로 묶는다.
// SHOTS=폴더 를 주면 카드·홈 화면을 그 폴더에 저장한다
// AI 결과에 기대지 않는다: 사람 찾기(proposeUnsaved)는 정해 둔 값으로 바꿔 끼우고(helpers fakeFind), '기억해 두기'는 진짜 서버가 받아 진짜 DB에 적는다. 진짜 AI로 한 번 보려면 E2E_REAL_AI=1

async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

const needDb = () => test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");

/** 등록한 이름(데모: 엄마·아내·아빠·단짝)이 하나도 안 나오는 글 */
const TEXT = "어머니 생신은 다음 주 화요일이야. 동생 지수는 3월 2일 생일이고 고양이 알레르기 있어";
const ASK = "이렇게 기억해 둘까요?";
const CONFIRM = "기억해 두기";
const PICK = "직접 고를게요";
const FOUND = "메모에서 사람을 찾았어요";
const PICK_WHO = "누구 이야기인지 골라 주세요";
const DRAFT = "rm_memo_draft:free";
const DRAFT_ONB = "rm_memo_draft:onboarding";

async function demo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
}

const idOf = async (page: Page, name: string) => contactIdOf(await page.context().cookies(), name);

async function authorOf(page: Page): Promise<string> {
  const raw = (await page.context().cookies()).find((c) => c.name.endsWith("session_token"))?.value;
  if (!raw) throw new Error("session cookie not found");
  const token = decodeURIComponent(raw).split(".")[0]!;
  return withDb(async (db) => (await db.query<{ id: string }>(`select "userId" as id from session where token = $1`, [token])).rows[0]!.id);
}

const contactsNamed = (author: string, name: string) => withDb(async (db) => (await db.query<{ id: string }>("select id from contacts where user_id = $1 and nickname = $2", [author, name])).rows.map((r) => r.id));
const noteCount = (author: string) => withDb(async (db) => Number((await db.query<{ n: string }>("select count(*) as n from notes where author_id = $1", [author])).rows[0]!.n));
const contactCount = (author: string) => withDb(async (db) => Number((await db.query<{ n: string }>("select count(*) as n from contacts where user_id = $1", [author])).rows[0]!.n));

/** 이 계정(세션 쿠키)이 남긴 이용 기록(이름별): source와 value */
async function events(page: Page, name: string): Promise<{ source: string | null; value: number | null }[]> {
  const raw = (await page.context().cookies()).find((c) => c.name.endsWith("session_token"))?.value;
  if (!raw) return [];
  const token = decodeURIComponent(raw).split(".")[0]!;
  return withDb(async (db) => {
    const r = await db.query<{ source: string | null; value: number | null }>(`select e.source, e.value from app_events e join session s on s."userId" = e.user_id where s.token = $1 and e.name = $2 order by e.at`, [token, name]);
    return r.rows;
  });
}

const body = (page: Page) => page.getByRole("textbox", { name: /기억해 둘 것|엄마는 장미꽃을 좋아해/ });
const save = (page: Page) => page.getByRole("button", { name: "저장", exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const nameBox = (page: Page) => page.getByRole("combobox", { name: "이름" });
const toast = (page: Page) => page.getByRole("alert").filter({ hasText: PICK_WHO });
const draft = (page: Page, key = DRAFT) => page.evaluate((k) => sessionStorage.getItem(k), key);
const askCard = (page: Page) => page.getByRole("dialog", { name: FOUND });

/** 오늘(서울)로부터 days일 뒤 */
function inDays(days: number) {
  const seoul = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  seoul.setDate(seoul.getDate() + days);
  return { year: seoul.getFullYear(), month: seoul.getMonth() + 1, day: seoul.getDate() };
}

const PLAN = inDays(10);
const birthday = (key: string): FakeLine => ({ key, section: "dates", label: "생일", value: "", target: "dates.birthday", date: { calendar: "solar", month: 3, day: 2 }, editable: true });
const note = (key: string, text: string): FakeLine => ({ key, section: "safety", label: "꼭 알려 둘 말", value: text, target: "safety.allergyNote", text });
const likes = (key: string, text: string): FakeLine => ({ key, section: "taste", label: "좋아하는 음식", value: text, target: "taste.likes", text });

/** 엄마(등록한 사람): 챙길 날 한 줄 · 지수(새 사람): 생일과 꼭 알려 둘 말 */
const found = (mom: string): FakeGroup[] => [
  {
    id: mom,
    name: "엄마",
    lines: [{ key: "0", section: "dates", label: "챙길 날", value: "생신 식사", target: "dates.plan", itemLabel: "생신 식사", date: { calendar: "solar", month: PLAN.month, day: PLAN.day, year: PLAN.year }, editable: true, heard: "다음 주 화요일" }],
  },
  { name: "지수", isNew: true, lines: [birthday("1"), note("2", "고양이 알레르기")] },
];

/** 메모를 쓰고 저장을 누른다 */
async function write(page: Page, text: string, to = "/voice") {
  await page.goto(to);
  await body(page).fill(text);
  await save(page).click();
}

test("사람을 못 골랐으면 AI가 사람을 먼저 찾아 묻고(새로·등록한 사람), 기억해 두면 사람이 만들어지고 사람마다 메모가 남고 줄이 적힌다 — 그 전에는 아무것도 저장되지 않는다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  const author = await authorOf(page);
  const proposals = await fakeOrganize(page);
  const finder = await fakeFind(page, () => ({ state: "ok", delayMs: 1200, groups: found(mom) }));
  const momNotes = (await noteIdsOf(mom)).length;
  const notesBefore = await noteCount(author);
  const peopleBefore = await contactCount(author);

  await write(page, TEXT);
  // 읽는 중: 저장했어요도 단추도 없다
  await expect(dialog(page).getByText("기억해 둔 것으로 정리하는 중")).toBeVisible();
  await expect(dialog(page).getByRole("button")).toHaveCount(0);
  await expect(dialog(page).getByText("저장했어요")).toHaveCount(0);

  // 제안: 첫 줄은 '사람을 찾았어요'(저장했어요가 아니다), 사람마다 묶음(새 사람에는 '새로'), 줄은 모두 켜져 있고, 단추는 직접 고를게요·기억해 두기
  const card = askCard(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  await expect(card.getByText(FOUND)).toBeVisible();
  await expect(card.getByText("저장했어요")).toHaveCount(0);
  await expect(card.getByRole("region", { name: "엄마" }).getByText("새로", { exact: true })).toHaveCount(0);
  await expect(card.getByRole("region", { name: "지수" }).getByText("새로", { exact: true })).toBeVisible();
  for (const box of await card.getByRole("checkbox").all()) await expect(box).toBeChecked();
  await expect(card.getByText("‘다음 주 화요일’")).toBeVisible();
  await expect(card.getByLabel("생일 날짜 바꾸기")).toHaveValue(/^\d{4}-03-02$/);
  await expect(card.getByRole("button")).toHaveText([PICK, CONFIRM]);
  // 한 번만 읽었고(저장한 메모의 제안은 부르지 않았다), 아직 아무것도 저장되지 않았다. 쓰던 글은 그대로 남아 있다
  expect(finder.calls).toEqual([TEXT]);
  expect(proposals.calls).toEqual([]);
  expect(await contactsNamed(author, "지수")).toEqual([]);
  expect(await noteCount(author)).toBe(notesBefore);
  expect(await contactCount(author)).toBe(peopleBefore);
  expect(await draft(page)).toContain("지수");
  expect(await events(page, "note_add")).toEqual([]);
  await shot(page, "u1-ask");

  // 기억해 두기: 지수가 만들어지고, 엄마·지수 메모장에 같은 글이 남고, 켠 줄이 적힌다. 카드 첫 줄은 이제 저장했어요
  await card.getByRole("button", { name: CONFIRM }).click();
  const done = page.getByRole("dialog", { name: "엄마, 지수 메모장에 저장했어요" });
  await expect(done.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await expect(done.getByText("생일 · 3월 2일")).toBeVisible();
  await expect(done.getByText("꼭 알려 둘 말 · 고양이 알레르기")).toBeVisible();
  await expect(done.getByRole("button", { name: /보기$/ })).toHaveText(["엄마 보기", "지수 보기"]);
  await expect(done.getByRole("button", { name: "되돌리기" })).toBeVisible();
  await shot(page, "u2-applied");

  const jisu = await contactsNamed(author, "지수");
  expect(jisu).toHaveLength(1);
  expect(await contactCount(author)).toBe(peopleBefore + 1);
  expect(await noteCount(author)).toBe(notesBefore + 2);
  // 메모마다 글 그대로 + 더한 것(같이 지우기·되돌리기 대상)
  const momNote = (await noteIdsOf(mom)).at(-1)!;
  expect((await noteIdsOf(mom)).length).toBe(momNotes + 1);
  const motherRead = await readNote(author, mom, momNote);
  expect(motherRead?.body).toBe(TEXT);
  expect(motherRead?.effects.length).toBeGreaterThan(0);
  const jisuNote = (await noteIdsOf(jisu[0]!))[0]!;
  const jisuRead = await readNote(author, jisu[0]!, jisuNote);
  expect(jisuRead?.body).toBe(TEXT);
  expect(jisuRead?.effects.length).toBeGreaterThan(0);
  expect((await readSection<{ birthday: { month: number; day: number } | null }>(author, jisu[0]!, "dates"))?.birthday).toMatchObject({ month: 3, day: 2 });
  expect((await readSection<{ allergyNote: string }>(author, jisu[0]!, "safety"))?.allergyNote).toContain("고양이");
  expect((await readSection<{ anniversaries: { label: string; once?: boolean }[] }>(author, mom, "dates"))?.anniversaries).toContainEqual(expect.objectContaining({ label: "생신 식사", once: true }));
  // 저장됐으니 쓰던 글은 지운다
  expect(await draft(page)).toBeNull();
  // 이용 기록: 제안 결과·카드를 띄움·모두 켜고 기억해 둠, 메모를 저장했다(글로), 사람을 하나 더했다(메모에서)
  await expect.poll(() => events(page, "organize_result")).toEqual([{ source: "ok", value: 3 }]);
  await expect.poll(() => events(page, "remember_ask")).toEqual(expect.arrayContaining([{ source: "shown", value: 3 }, { source: "all", value: 3 }]));
  await expect.poll(() => events(page, "note_add")).toEqual([{ source: "text", value: null }]);
  await expect.poll(async () => (await events(page, "person_add")).filter((e) => e.source === "memo").length).toBe(1);

  // 지수 보기: 더한 것이 있으니 기억해 둔 것 칸
  await done.getByRole("button", { name: "지수 보기" }).click();
  await expect(page).toHaveURL(new RegExp(`/people/${jisu[0]}\\?tab=remembered$`));

  // 홈 최근 메모: 같은 글을 한 번만(엄마·지수 한 장)
  await page.goto("/home");
  const cards = page.getByRole("link").filter({ hasText: TEXT });
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("엄마");
  await expect(cards.first()).toContainText("지수");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await shot(page, "u3-home");
});

test("카드의 되돌리기: 사람과 메모는 그대로 두고 이 기억이 더한 것만 되돌린다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const author = await authorOf(page);
  await fakeOrganize(page);
  await fakeFind(page, () => ({ state: "ok", groups: [{ name: "지수", isNew: true, lines: [birthday("0")] }] }));
  await write(page, "동생 지수는 3월 2일 생일이야");
  await askCard(page).getByRole("button", { name: CONFIRM }).click();
  const done = page.getByRole("dialog", { name: "지수 메모장에 저장했어요" });
  await expect(done.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  const jisu = (await contactsNamed(author, "지수"))[0]!;
  expect((await readSection<{ birthday: unknown }>(author, jisu, "dates"))?.birthday).toMatchObject({ month: 3, day: 2 });
  await done.getByRole("button", { name: "되돌리기" }).click();
  await expect(done.getByText("되돌렸어요")).toBeVisible();
  expect((await readSection<{ birthday: unknown }>(author, jisu, "dates"))?.birthday ?? null).toBeNull();
  expect(await noteIdsOf(jisu)).toHaveLength(1);
});

test("직접 고를게요·Esc: 글은 그대로 두고 아무것도 저장하지 않으며 이름 칸을 연다. 그 뒤 사람을 골라 저장하면 예전 길(저장 → 제안)로 간다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  const author = await authorOf(page);
  await fakeOrganize(page);
  const finder = await fakeFind(page, () => ({ state: "ok", groups: found(mom) }));
  const notesBefore = await noteCount(author);
  const peopleBefore = await contactCount(author);

  await write(page, TEXT);
  await expect(askCard(page).getByRole("heading", { name: ASK })).toBeVisible();
  await askCard(page).getByRole("button", { name: PICK }).click();
  await expect(dialog(page)).toHaveCount(0);
  // 글은 그대로, 이름 칸이 열려 있고(고를 수 있는 사람 칩도 보인다), 아무것도 저장되지 않았다
  await expect(body(page)).toHaveValue(TEXT);
  await expect(nameBox(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "엄마", exact: true })).toBeVisible();
  expect(await noteCount(author)).toBe(notesBefore);
  expect(await contactCount(author)).toBe(peopleBefore);
  expect(await draft(page)).toContain("지수");
  await expect.poll(() => events(page, "remember_ask")).toEqual(expect.arrayContaining([{ source: "pick", value: null }]));
  expect(await events(page, "note_add")).toEqual([]);

  // Esc도 같다: 답하지 않고 나가는 것(글은 그대로)
  await save(page).click();
  await expect(askCard(page).getByRole("heading", { name: ASK })).toBeVisible();
  expect(finder.calls).toEqual([TEXT, TEXT]);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(body(page)).toHaveValue(TEXT);
  expect(await noteCount(author)).toBe(notesBefore);

  // 사람을 직접 골라 저장: 이제 칩이 있으니 AI에게 사람을 묻지 않고 예전처럼 저장한다
  await page.getByRole("button", { name: "엄마", exact: true }).click();
  await save(page).click();
  const saved = page.getByRole("dialog", { name: "엄마 메모장에 저장했어요" });
  await expect(saved.getByText("새로 더할 건 없었어요")).toBeVisible();
  expect(finder.calls).toHaveLength(2);
  expect(await noteCount(author)).toBe(notesBefore + 1);
  expect(await draft(page)).toBeNull();
});

for (const state of ["nothing", "known", "failed", "ai_off", "limit"] as const) {
  test(`AI가 사람을 못 찾으면(${state}) 예전처럼 '누구 이야기인지 골라 주세요': 아무것도 저장하지 않고 글은 그대로`, async ({ page }) => {
    needDb();
    test.setTimeout(120_000);
    await demo(page);
    const author = await authorOf(page);
    await fakeOrganize(page);
    const finder = await fakeFind(page, () => ({ state }));
    const notesBefore = await noteCount(author);
    const peopleBefore = await contactCount(author);

    await write(page, TEXT);
    await expect(toast(page)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await expect(body(page)).toHaveValue(TEXT);
    // 추천 사람 칩은 그대로 보인다
    await expect(page.getByRole("button", { name: "엄마", exact: true })).toBeVisible();
    expect(await noteCount(author)).toBe(notesBefore);
    expect(await contactCount(author)).toBe(peopleBefore);
    expect(await draft(page)).toContain("지수");
    await expect.poll(() => events(page, "organize_result")).toEqual([{ source: state, value: 0 }]);
    expect(await events(page, "remember_ask")).toEqual([]);

    // 같은 글을 다시 저장해도: 아무도 못 찾았다고 이미 알면(nothing·known) AI를 또 부르지 않고, 실패·한도는 다시 시도한다
    await save(page).click();
    await expect(toast(page)).toBeVisible();
    expect(finder.calls).toHaveLength(state === "nothing" || state === "known" ? 1 : 2);
    // 글을 바꾸면 다시 찾는다
    await body(page).fill(`${TEXT}!`);
    await save(page).click();
    await expect.poll(() => finder.calls.length).toBe(state === "nothing" || state === "known" ? 2 : 3);
  });
}

test("진짜 서버: 오늘 AI 한도를 다 썼으면 AI를 부르지 않고 예전처럼 '누구 이야기인지 골라 주세요'(메모는 저장되지 않는다)", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const author = await authorOf(page);
  await blockAi(author);
  const notesBefore = await noteCount(author);
  await write(page, TEXT);
  await expect(toast(page)).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(body(page)).toHaveValue(TEXT);
  expect(await noteCount(author)).toBe(notesBefore);
  await expect.poll(() => events(page, "organize_result")).toEqual([{ source: "limit", value: 0 }]);
});

test("20초가 넘게 걸리면 사람 찾기를 접고 예전처럼 알린다(늦게 온 제안은 카드를 다시 띄우지 않는다)", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  const author = await authorOf(page);
  await fakeOrganize(page);
  await fakeFind(page, () => ({ state: "ok", delayMs: 21_500, groups: found(mom) }));
  const notesBefore = await noteCount(author);
  await write(page, TEXT);
  await expect(dialog(page).getByText("기억해 둔 것으로 정리하는 중")).toBeVisible();
  await expect(toast(page)).toBeVisible({ timeout: 25_000 });
  await expect(dialog(page)).toHaveCount(0);
  // 늦게 와도 카드는 다시 뜨지 않는다
  await page.waitForTimeout(2500);
  await expect(dialog(page)).toHaveCount(0);
  await expect(body(page)).toHaveValue(TEXT);
  expect(await noteCount(author)).toBe(notesBefore);
  await expect.poll(() => events(page, "organize_result")).toEqual([{ source: "timeout", value: 0 }]);
});

test("일부러 뺀 사람은 제안에서 빠진다: 엄마 칩을 ×로 빼고 다른 사람 이야기를 쓰면 엄마 묶음은 나오지 않고 저장도 되지 않는다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  const author = await authorOf(page);
  await fakeOrganize(page);
  await fakeFind(page, () => ({ state: "ok", groups: found(mom) }));
  const momNotes = (await noteIdsOf(mom)).length;
  await page.goto(`/voice?to=${mom}`);
  await page.getByRole("button", { name: "엄마 빼기" }).click();
  await body(page).fill(TEXT);
  await save(page).click();
  const card = askCard(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  await expect(card.getByRole("region", { name: "엄마" })).toHaveCount(0);
  await expect(card.getByRole("region", { name: "지수" })).toBeVisible();
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: "지수 메모장에 저장했어요" })).toBeVisible();
  expect((await noteIdsOf(mom)).length).toBe(momNotes);
  expect(await contactsNamed(author, "지수")).toHaveLength(1);
});

test("저장되기 전에는 쓰던 글을 지우지 않는다: 카드가 떠 있는 채로 나갔다 와도 글이 남아 있고, 기억해 두기로 저장된 뒤에는 지운다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  await fakeOrganize(page);
  await fakeFind(page, () => ({ state: "ok", groups: found(mom) }));
  await write(page, TEXT);
  await expect(askCard(page).getByRole("heading", { name: ASK })).toBeVisible();
  expect(await draft(page)).toContain("지수");
  // 답하지 않고 나갔다 오면 그대로 이어 쓴다
  await page.goto("/home");
  await page.goto("/voice");
  await expect(body(page)).toHaveValue(TEXT);
  // 이번엔 기억해 두기까지 하고 나갔다 오면 비어 있다
  await save(page).click();
  await askCard(page).getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: "엄마, 지수 메모장에 저장했어요" })).toBeVisible();
  expect(await draft(page)).toBeNull();
  await page.goto("/home");
  await page.goto("/voice");
  await expect(body(page)).toHaveValue("");
});

test("온보딩의 첫 메모: 사람을 안 골라도 AI가 찾은 사람으로 묻고, 기억해 두면 사람이 생기고 온보딩이 끝난다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await fakeOrganize(page);
  await fakeFind(page, () => ({
    state: "ok",
    groups: [
      { name: "아빠", isNew: true, lines: [likes("0", "막걸리")] },
      { name: "지수", isNew: true, lines: [birthday("1")] },
    ],
  }));
  await page.goto("/");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  const author = await authorOf(page);
  const text = "아빠는 막걸리를 좋아하셔. 동생 지수는 3월 2일 생일";
  await body(page).fill(text);
  await save(page).click();
  const card = askCard(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  await expect(card.getByText("새로", { exact: true })).toHaveCount(2);
  await expect(card.getByRole("button")).toHaveText([PICK, CONFIRM]);
  // 아직 아무것도 저장되지 않았고 온보딩도 안 끝났다
  expect(await contactCount(author)).toBe(0);
  expect(await noteCount(author)).toBe(0);
  expect(await draft(page, DRAFT_ONB)).toContain("막걸리");

  await card.getByRole("button", { name: CONFIRM }).click();
  const done = page.getByRole("dialog", { name: "아빠, 지수 메모장에 저장했어요" });
  await expect(done.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding$/);
  expect(await draft(page, DRAFT_ONB)).toBeNull();
  const dad = (await contactsNamed(author, "아빠"))[0]!;
  const jisu = (await contactsNamed(author, "지수"))[0]!;
  expect(await contactCount(author)).toBe(2);
  expect((await readNote(author, dad, (await noteIdsOf(dad))[0]!))?.body).toBe(text);
  expect((await readNote(author, jisu, (await noteIdsOf(jisu))[0]!))?.body).toBe(text);
  expect((await readSection<{ likes: string[] }>(author, dad, "taste"))?.likes).toEqual(["막걸리"]);
  // 이용 기록: 온보딩을 저장해서 마쳤다(글로)
  await expect.poll(() => events(page, "onboarding_done")).toEqual([{ source: "memo_text", value: null }]);
  await expect.poll(() => events(page, "note_add")).toEqual([{ source: "text", value: null }]);

  // '아빠 보기'로 그 사람 화면(환영 알림), 온보딩은 끝난 것: 다시 열면 홈으로
  await done.getByRole("button", { name: "아빠 보기" }).click();
  await expect(page).toHaveURL(/\/people\/[0-9a-f-]{36}\?(welcome=1&)?tab=remembered$/);
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/home$/);
});

test("온보딩의 첫 메모: 직접 고를게요는 글을 그대로 두고 아무것도 저장하지 않으며 온보딩도 끝나지 않는다. 아무도 못 찾으면 예전처럼 알린다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await fakeOrganize(page);
  let answer: "found" | "nothing" = "found";
  const finder = await fakeFind(page, () => (answer === "found" ? { state: "ok", groups: [{ name: "지수", isNew: true, lines: [birthday("0")] }] } : { state: "nothing" }));
  await page.goto("/");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  const author = await authorOf(page);
  const text = "동생 지수는 3월 2일 생일";
  await body(page).fill(text);
  await save(page).click();
  await askCard(page).getByRole("button", { name: PICK }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(body(page)).toHaveValue(text);
  await expect(nameBox(page)).toBeVisible();
  expect(await contactCount(author)).toBe(0);
  expect(await noteCount(author)).toBe(0);
  expect(await draft(page, DRAFT_ONB)).toContain("지수");
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/onboarding$/);

  // 아무도 못 찾으면: 알림만 뜨고 글은 그대로
  answer = "nothing";
  await body(page).fill(`${text}!`);
  await save(page).click();
  await expect(toast(page)).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect(finder.calls).toEqual([text, `${text}!`]);
  expect(await noteCount(author)).toBe(0);
});

test("홈 최근 메모: 여러 사람에게 쓴 한 메모는 한 장으로(얼굴·이름이 사람마다), 다른 글은 따로, 누르면 첫 사람 화면. 사람 화면의 메모장은 사람마다 그대로", async ({ page }) => {
  needDb();
  test.setTimeout(150_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  const dad = await idOf(page, "아빠");
  await fakeOrganize(page);
  const shared = "부모님 결혼기념일 저녁 예약해 드리기";
  const other = "단짝이랑 영화 보기로 함";

  // 엄마·아빠 두 사람에게 한 번에
  await page.goto("/voice");
  await body(page).fill(shared);
  await page.getByRole("button", { name: "엄마", exact: true }).click();
  await page.getByRole("button", { name: "사람 추가하기" }).click();
  await page.getByRole("button", { name: "아빠", exact: true }).click();
  await save(page).click();
  await page.getByRole("dialog", { name: "엄마, 아빠 메모장에 저장했어요" }).getByRole("button", { name: "계속 쓰기" }).click();
  // 단짝 한 사람에게 다른 글
  await body(page).fill(other);
  await page.getByRole("button", { name: "단짝", exact: true }).click();
  await save(page).click();
  await page.getByRole("dialog", { name: "단짝 메모장에 저장했어요" }).getByRole("button", { name: "계속 쓰기" }).click();

  await page.goto("/home");
  const grouped = page.getByRole("link").filter({ hasText: shared });
  await expect(grouped).toHaveCount(1);
  await expect(grouped.first()).toContainText("엄마");
  await expect(grouped.first()).toContainText("아빠");
  const single = page.getByRole("link").filter({ hasText: other });
  await expect(single).toHaveCount(1);
  await expect(single.first()).toContainText("단짝");
  await expect(single.first()).not.toContainText("엄마");
  // 한 장이 둘 이상의 얼굴을 가진다(겹친 얼굴: 사람 수만큼)
  await expect(grouped.first().locator("[class*='ring-white']")).toHaveCount(2);

  // 누르면 첫 사람 화면(사람 목록 차례의 첫 사람)
  await grouped.first().click();
  await expect(page).toHaveURL(new RegExp(`/people/(${mom}|${dad})$`));

  // 사람 화면의 메모장은 사람마다: 엄마도 아빠도 그 글이 한 번씩
  for (const id of [mom, dad]) {
    await page.goto(`/people/${id}?tab=memo`);
    await expect(page.getByText(shared, { exact: true })).toHaveCount(1);
  }
});

test("저장 전 메모도 홈에서는 한 장: '기억해 두기'로 사람마다 따로 남은 메모(만든 때가 조금씩 다르다)가 같은 글이면 묶인다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  const author = await authorOf(page);
  await fakeOrganize(page);
  await fakeFind(page, () => ({ state: "ok", groups: found(mom) }));
  await write(page, TEXT);
  await askCard(page).getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: "엄마, 지수 메모장에 저장했어요" })).toBeVisible();
  // 지수 메모의 만든 때를 몇 분 전으로(저장을 사람마다 따로 한 것처럼): 10분 안이면 한 장이다
  const jisu = (await contactsNamed(author, "지수"))[0]!;
  await withDb((db) => db.query("update notes set created_at = created_at - interval '4 minutes' where contact_id = $1::uuid", [jisu]));
  await page.goto("/home");
  await expect(page.getByRole("link").filter({ hasText: TEXT })).toHaveCount(1);
  // 11분 넘게 떨어지면 따로
  await withDb((db) => db.query("update notes set created_at = created_at - interval '8 minutes' where contact_id = $1::uuid", [jisu]));
  await page.goto("/home");
  await expect(page.getByRole("link").filter({ hasText: TEXT })).toHaveCount(2);
});

test("아래 막대(34px): 저장 전 메모의 카드는 줄이 많아도 막대 위에 들어가 단추가 가려지지 않고, 홈의 묶은 메모 카드도 맨 아래에서 가려지지 않는다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const mom = await idOf(page, "엄마");
  await fakeOrganize(page);
  const many: FakeLine[] = Array.from({ length: 9 }, (_, i) => likes(String(i), `음식${i}`));
  await fakeFind(page, () => ({
    state: "ok",
    groups: [
      { id: mom, name: "엄마", lines: many },
      { name: "지수", isNew: true, lines: [likes("20", "순대"), likes("21", "홍삼")] },
    ],
  }));
  await write(page, "어머니는 음식이 많아, 동생 지수는 순대랑 홍삼");
  const card = askCard(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  const height = await page.evaluate(() => window.innerHeight);
  const box = await card.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height - 34);
  for (const name of [PICK, CONFIRM]) {
    const b = await card.getByRole("button", { name }).boundingBox();
    expect(b!.y + b!.height, name).toBeLessThanOrEqual(height - 34);
    expect(b!.y, name).toBeGreaterThanOrEqual(0);
  }
  const last = card.getByRole("checkbox", { name: /홍삼/ });
  await last.scrollIntoViewIfNeeded();
  const lastBox = await last.boundingBox();
  const confirmBox = await card.getByRole("button", { name: CONFIRM }).boundingBox();
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(confirmBox!.y + 1);
  await page.evaluate(() => document.documentElement.style.removeProperty("--safe-area-inset-bottom"));

  // 홈: 끝까지 내리면 맨 아래 메모 카드가 아래 메뉴에 가려지지 않는다(묶은 카드는 줄이 하나 더 있다)
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: "엄마, 지수 메모장에 저장했어요" })).toBeVisible();
  await page.goto("/home");
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  const grouped = page.getByRole("link").filter({ hasText: "어머니는 음식이 많아" });
  await expect(grouped).toHaveCount(1);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  const nav = await page.getByRole("navigation", { name: "메뉴" }).boundingBox();
  const cardBox = await grouped.boundingBox();
  expect(cardBox!.y + cardBox!.height).toBeLessThanOrEqual(nav!.y + 1);
  // 카드 안: 이름 줄과 얼굴 줄이 카드 밖으로 넘치지 않는다
  const inside = await grouped.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return Array.from(el.querySelectorAll("*")).every((c) => {
      const b = c.getBoundingClientRect();
      return b.width === 0 || (b.bottom <= r.bottom + 0.5 && b.right <= r.right + 0.5);
    });
  });
  expect(inside).toBe(true);
});

// ── 앱(Capacitor) 안: 리뷰 부탁의 메모 수 · 첫 메모 뒤 알림 안내 표시 ────────────────────────────────────────────────

/** 앱 모양(안드로이드 + 리뷰·알림 플러그인 헤더). 흉내는 이 파일에서 addInitScript로만 넣는다 */
async function fakeApp(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.androidBridge = {};
    const promise = (name: string) => ({ name, rtype: "promise" });
    const listen = [
      { name: "addListener", rtype: "none" },
      { name: "removeListener", rtype: "none" },
    ];
    w.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      PluginHeaders: [
        { name: "InAppReview", methods: [promise("requestReview")] },
        { name: "App", methods: [promise("getInfo"), ...listen] },
        { name: "LocalNotifications", methods: [promise("checkPermissions"), promise("requestPermissions"), promise("getPending"), promise("cancel"), promise("schedule"), ...listen] },
      ],
      nativePromise: (plugin: string, method: string) => {
        if (plugin === "App" && method === "getInfo") return Promise.resolve({ build: "1" });
        if (plugin === "LocalNotifications" && method === "checkPermissions") return Promise.resolve({ display: "prompt" });
        if (plugin === "LocalNotifications" && method === "getPending") return Promise.resolve({ notifications: [] });
        return Promise.resolve({});
      },
      nativeCallback: () => `cb-${Math.random()}`,
    };
  });
}

const reviewMemos = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("rm_review") ?? "{}").memos ?? 0) as number);
const remindPending = (page: Page) => page.evaluate(() => sessionStorage.getItem("rm_remind_pending"));
const savedMark = (page: Page) => page.evaluate(() => sessionStorage.getItem("rm_saved"));

test("앱: 리뷰 부탁의 메모 수·알림 안내 표시·'기록이 적혔다' 표시는 메모가 실제로 저장되는 '기억해 두기'에서만 남는다(직접 고를게요에서는 남지 않는다)", async ({ browser }) => {
  needDb();
  test.setTimeout(150_000);
  const page = await (await browser.newContext()).newPage();
  await fakeApp(page);
  await fakeOrganize(page);
  await fakeFind(page, () => ({
    state: "ok",
    groups: [
      { name: "아빠", isNew: true, lines: [likes("0", "막걸리")] },
      { name: "지수", isNew: true, lines: [birthday("1")] },
    ],
  }));
  await page.goto("/");
  await signIn(page);
  await expect(page).toHaveURL(/\/onboarding$/);
  const author = await authorOf(page);
  const text = "아빠는 막걸리를 좋아하셔. 동생 지수는 3월 2일 생일";

  // 카드가 떠 있는 동안·직접 고를게요 뒤에는 아무것도 세지 않는다
  await body(page).fill(text);
  await save(page).click();
  await expect(askCard(page).getByRole("heading", { name: ASK })).toBeVisible();
  expect(await reviewMemos(page)).toBe(0);
  expect(await remindPending(page)).toBeNull();
  await askCard(page).getByRole("button", { name: PICK }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await reviewMemos(page)).toBe(0);
  expect(await remindPending(page)).toBeNull();
  expect(await savedMark(page)).toBeNull();

  // 기억해 두기: 메모 하나를 저장했다고 세고, 첫 메모라 두 사람(아빠·지수)에게 알림 안내를 띄울 표시를 남기고(환영 알림이 먼저 뜬다), 기록이 적혔다는 표시도 남긴다
  await save(page).click();
  await askCard(page).getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: "아빠, 지수 메모장에 저장했어요" })).toBeVisible();
  expect(await reviewMemos(page)).toBe(1);
  expect(await savedMark(page)).not.toBeNull();
  const pending = JSON.parse((await remindPending(page)) ?? "null") as { ids: string[]; welcome: boolean } | null;
  expect(pending?.welcome).toBe(true);
  const dad = (await contactsNamed(author, "아빠"))[0]!;
  const jisu = (await contactsNamed(author, "지수"))[0]!;
  expect([...(pending?.ids ?? [])].sort()).toEqual([dad, jisu].sort());
  await page.context().close();
});

test("앱: 두 번째 메모부터는 첫 메모 알림 안내 표시를 남기지 않고, 메모 수는 저장될 때마다 센다", async ({ browser }) => {
  needDb();
  test.setTimeout(150_000);
  const page = await (await browser.newContext()).newPage();
  await fakeApp(page);
  await fakeOrganize(page);
  await fakeFind(page, () => ({ state: "ok", groups: [{ name: "지수", isNew: true, lines: [birthday("0")] }] }));
  await demo(page);
  // 데모 계정에는 이미 메모가 있어 첫 메모가 아니다
  await write(page, "동생 지수는 3월 2일 생일이야");
  await askCard(page).getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: "지수 메모장에 저장했어요" })).toBeVisible();
  expect(await reviewMemos(page)).toBe(1);
  expect(await remindPending(page)).toBeNull();
  await page.context().close();
});

// ── 진짜 AI(E2E_REAL_AI=1) ─────────────────────────────────────────────────────────────────────────

test("진짜 AI로: 등록한 이름이 안 나오는 글(어머니·동생 지수)에서 엄마와 새로 지수를 찾아 묻고, 기억해 두면 저장된다(E2E_REAL_AI=1)", async ({ page }) => {
  test.skip(!process.env.E2E_REAL_AI, "E2E_REAL_AI=1일 때만(진짜 AI를 부른다)");
  needDb();
  test.setTimeout(120_000);
  await demo(page);
  const author = await authorOf(page);
  const notesBefore = await noteCount(author);
  await write(page, TEXT);
  const card = askCard(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible({ timeout: 60_000 });
  const regions = await card.getByRole("region").count();
  expect(regions).toBeGreaterThanOrEqual(1);
  expect(await noteCount(author)).toBe(notesBefore);
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(page.getByRole("dialog", { name: /메모장에 저장했어요/ })).toBeVisible();
  expect(await noteCount(author)).toBeGreaterThan(notesBefore);
});
