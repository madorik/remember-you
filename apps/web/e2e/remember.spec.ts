import { expect, test, type Page } from "@playwright/test";
import { DB_URL, KEY_B64, contactIdOf, likes as fxLikes, noteIdsOf, putSection, readNote, readSection, setEffects, withDb } from "./db";
import { mkdirSync } from "node:fs";
import { fakeOrganize, type FakeGroup, type FakeLine } from "./helpers";

// 메모를 저장한 뒤 '이렇게 기억해 둘까요?'(app/(app)/voice/SaveCard.tsx · useRemember.ts, 서버 proposeSaved·confirmRemember):
// 제안(proposeSaved)만 정해 둔 값으로 바꿔 끼우고(진짜 AI를 부르지 않는다), '기억해 두기'는 진짜 서버가 받아 진짜 DB에 적는다 — 결과는 DB를 직접 읽어 확인한다.
// 사람이 켜 둔 줄만 적히고, 끄거나 '그냥 둘게요'면 아무것도 적히지 않는다. 다른 사람·새 사람 이야기, 날짜 풀이(heard)·날짜 고치기, 알레르기 빼기, 건강 칸, 나중에 '기억해 둘 것 찾기', 메모 고치기 뒤 제안, 아래 홈 막대(34px)

// SHOTS=폴더 를 주면 카드 화면을 그 폴더에 저장한다
async function shot(page: Page, name: string) {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

async function demo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
}

/** 데모로 들어가 새 사람을 만들고 그 사람의 contactId와 (암호화 범위에 쓰는) 내 id를 돌려준다 */
async function newPerson(page: Page, name: string) {
  await demo(page);
  await page.goto("/people/new");
  await page.getByLabel("이름이나 부르는 말").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const contactId = new URL(page.url()).pathname.split("/people/")[1]!.split("/")[0]!;
  return { contactId, author: await authorOf(contactId) };
}

const authorOf = (contactId: string) => withDb(async (db) => (await db.query<{ user_id: string }>("select user_id from contacts where id = $1::uuid", [contactId])).rows[0]!.user_id);
const idOf = async (page: Page, name: string) => contactIdOf(await page.context().cookies(), name);
const contactsNamed = (author: string, name: string) => withDb(async (db) => (await db.query<{ id: string }>("select id from contacts where user_id = $1 and nickname = $2", [author, name])).rows.map((r) => r.id));

type Sec<T> = T & Record<string, unknown>;
const taste = (author: string, id: string) => readSection<Sec<{ likes: string[]; drinks: string }>>(author, id, "taste");
const safety = (author: string, id: string) => readSection<Sec<{ allergens: string[]; health: string[] }>>(author, id, "safety");
const dates = (author: string, id: string) => readSection<Sec<{ birthday: { month: number; day: number; year?: number } | null; anniversaries: { label: string; spec: { month: number; day: number; year?: number }; once?: boolean }[] }>>(author, id, "dates");

/** 이 계정(세션 쿠키)이 남긴 이용 기록(이름별): source와 value */
async function events(page: Page, name: string): Promise<{ source: string | null; value: number | null }[]> {
  const raw = (await page.context().cookies()).find((c) => c.name.endsWith("session_token"))?.value;
  if (!raw) return [];
  const token = decodeURIComponent(raw).split(".")[0]!;
  return withDb(async (db) => {
    const r = await db.query<{ source: string | null; value: number | null }>(
      `select e.source, e.value from app_events e join session s on s."userId" = e.user_id where s.token = $1 and e.name = $2 order by e.at`,
      [token, name],
    );
    return r.rows;
  });
}

const body = (page: Page) => page.getByRole("textbox", { name: /기억해 둘 것/ });
const save = (page: Page) => page.getByRole("button", { name: "저장", exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const ASK = "이렇게 기억해 둘까요?";
const CONFIRM = "기억해 두기";
const SKIP = "그냥 둘게요";

/** 제안 줄 만들기(항목의 칸·값은 서버가 다시 확인하는 그대로) */
const likes = (key: string, text: string): FakeLine => ({ key, section: "taste", label: "좋아하는 음식", value: text, target: "taste.likes", text });
const drinks = (key: string, text: string): FakeLine => ({ key, section: "taste", label: "요즘 마시는 것", value: text, target: "taste.drinks", text });

/** 오늘(서울)로부터 days일 뒤 */
function inDays(days: number) {
  const seoul = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  seoul.setDate(seoul.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { year: seoul.getFullYear(), month: seoul.getMonth() + 1, day: seoul.getDate(), iso: `${seoul.getFullYear()}-${pad(seoul.getMonth() + 1)}-${pad(seoul.getDate())}` };
}

/** 한 사람에게 메모를 쓰고 저장해 제안 카드가 뜨게 한다 */
async function write(page: Page, contactId: string, text: string) {
  await page.goto(`/voice?to=${contactId}`);
  await body(page).fill(text);
  await save(page).click();
}

const needDb = () => test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");

test("여러 사람: 메모를 쓴 사람·다른 내 사람·새 사람(새로)이 묶음으로 나오고, 기억해 두면 새 사람이 만들어져 생일과 같은 메모가 들어가고 다른 사람 메모장에도 같은 글이 남는다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  const mom = await idOf(page, "엄마");
  const text = "초롱이는 마라탕, 엄마는 홍삼, 큰이모는 3월 5일 생일";
  const groups: FakeGroup[] = [
    { id: contactId, name: "초롱이", lines: [likes("0", "마라탕")] },
    { id: mom, name: "엄마", lines: [drinks("1", "홍삼")] },
    { name: "큰이모", isNew: true, lines: [{ key: "2", section: "dates", label: "생일", value: "", target: "dates.birthday", date: { calendar: "solar", month: 3, day: 5 }, editable: true }] },
  ];
  await fakeOrganize(page, () => ({ state: "ok", groups }));
  await write(page, contactId, text);

  const card = dialog(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  // 저장했어요 첫 줄은 그대로, 사람마다 묶음(새 사람에는 '새로')
  await expect(card.getByText("초롱이 메모장에 저장했어요")).toBeVisible();
  await expect(card.getByRole("region", { name: "초롱이" })).toBeVisible();
  await expect(card.getByRole("region", { name: "엄마" })).toBeVisible();
  const fresh = card.getByRole("region", { name: "큰이모" });
  await expect(fresh.getByText("새로", { exact: true })).toBeVisible();
  // 줄은 모두 켜져 있다
  for (const box of await card.getByRole("checkbox").all()) await expect(box).toBeChecked();
  await expect(card.getByRole("checkbox", { name: "좋아하는 음식 · 마라탕" })).toBeVisible();
  await expect(fresh.getByLabel("생일 날짜 바꾸기")).toHaveValue(new RegExp(`^\\d{4}-03-05$`));
  // 아직 아무것도 적지 않았다
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
  expect(await contactsNamed(author, "큰이모")).toEqual([]);
  await shot(page, "r1-ask");

  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await shot(page, "r2-applied");
  // 적은 줄(사람 이름 밑)과 단추
  await expect(card.getByText("좋아하는 음식 · 마라탕")).toBeVisible();
  await expect(card.getByText("요즘 마시는 것 · 홍삼")).toBeVisible();
  await expect(card.getByText("생일 · 3월 5일")).toBeVisible();
  await expect(card.getByRole("button", { name: /보기$/ })).toHaveCount(3);
  await expect(card.getByRole("button", { name: "되돌리기" })).toBeVisible();

  // 진짜 DB: 초롱이·엄마의 값, 새로 생긴 큰이모(생일·메모)
  expect((await taste(author, contactId))?.likes).toEqual(["마라탕"]);
  expect((await taste(author, mom))?.drinks).toContain("홍삼");
  const aunts = await contactsNamed(author, "큰이모");
  expect(aunts).toHaveLength(1);
  expect((await dates(author, aunts[0]!))?.birthday).toMatchObject({ month: 3, day: 5 });
  for (const id of [contactId, mom, aunts[0]!]) {
    const notes = await Promise.all((await noteIdsOf(id)).map((n) => readNote(author, id, n)));
    expect(notes.map((n) => n?.body), id).toContain(text);
  }
  // 메모마다 더한 것이 남는다(같이 지우기·되돌리기 대상)
  const motherNote = (await noteIdsOf(mom)).at(-1)!;
  expect((await readNote(author, mom, motherNote))?.effects.length).toBeGreaterThan(0);

  // 큰이모 보기: 더했으니 기억해 둔 것 칸
  await card.getByRole("button", { name: "큰이모 보기" }).click();
  await expect(page).toHaveURL(new RegExp(`/people/${aunts[0]}\\?tab=remembered$`));
});

test("줄 끄기: 끈 줄은 적히지 않고, 한 사람 머리는 그 사람 줄을 한꺼번에 켜고 끄며, 하나도 안 켜면 기억해 두기가 눌리지 않는다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  await fakeOrganize(page, () => ({ state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [likes("0", "마라탕"), drinks("1", "홍삼"), likes("2", "순대")] }] }));
  await write(page, contactId, "초롱이는 마라탕, 홍삼, 순대");
  const card = dialog(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();

  // 줄을 누르면 꺼진다
  await card.getByRole("checkbox", { name: "요즘 마시는 것 · 홍삼" }).click();
  await expect(card.getByRole("checkbox", { name: "요즘 마시는 것 · 홍삼" })).not.toBeChecked();
  await expect(card.getByRole("checkbox", { name: "초롱이 모두 고르기" })).toBeChecked({ checked: false });
  // 머리: 일부만 켜져 있으면 모두 켜고, 다 켜져 있으면 모두 끈다 → 하나도 없으면 기억해 두기가 눌리지 않는다
  const head = card.getByRole("checkbox", { name: "초롱이 모두 고르기" });
  await head.click();
  for (const key of ["마라탕", "홍삼", "순대"]) await expect(card.getByRole("checkbox", { name: new RegExp(key) }).first()).toBeChecked();
  await head.click();
  await expect(card.getByRole("button", { name: CONFIRM })).toBeDisabled();
  // 마라탕·순대만 다시 켠다
  await card.getByRole("checkbox", { name: /마라탕/ }).click();
  await card.getByRole("checkbox", { name: /순대/ }).click();
  await expect(card.getByRole("button", { name: CONFIRM })).toBeEnabled();

  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await expect(card.getByText("요즘 마시는 것 · 홍삼")).toHaveCount(0);
  const t = await taste(author, contactId);
  expect(t?.likes).toEqual(["마라탕", "순대"]);
  expect(t?.drinks ?? "").toBe("");
  // 이용 기록: 일부만 켜고 기억해 둠(켠 줄 수 2), 제안을 만든 결과(ok, 줄 수 3)와 카드를 띄움(3)
  await expect.poll(() => events(page, "remember_ask")).toEqual(expect.arrayContaining([{ source: "shown", value: 3 }, { source: "some", value: 2 }]));
  await expect.poll(() => events(page, "organize_result")).toEqual([{ source: "ok", value: 3 }]);
});

test("그냥 둘게요·Esc: 아무것도 적지 않고 카드를 닫는다(메모는 저장돼 있다). 새 사람도 만들지 않는다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  await fakeOrganize(page, () => ({
    state: "ok",
    groups: [
      { id: contactId, name: "초롱이", lines: [likes("0", "마라탕")] },
      { name: "큰이모", isNew: true, lines: [likes("1", "순대")] },
    ],
  }));

  await write(page, contactId, "초롱이는 마라탕, 큰이모는 순대");
  await expect(dialog(page).getByRole("heading", { name: ASK })).toBeVisible();
  await dialog(page).getByRole("button", { name: SKIP }).click();
  await expect(dialog(page)).toHaveCount(0);
  // 메모지는 비어 이어서 쓸 수 있다(계속 쓰기와 같다)
  await expect(body(page)).toHaveValue("");
  expect(await noteIdsOf(contactId)).toHaveLength(1);
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
  expect(await contactsNamed(author, "큰이모")).toEqual([]);
  await expect.poll(() => events(page, "remember_ask")).toEqual(expect.arrayContaining([{ source: "skip", value: null }]));

  // Esc도 답하지 않고 나가는 것: 아무것도 적지 않는다
  await body(page).fill("초롱이는 마라탕 또");
  await save(page).click();
  await expect(dialog(page).getByRole("heading", { name: ASK })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
  expect(await noteIdsOf(contactId)).toHaveLength(2);
});

test("상대적인 날짜 풀이: 풀어 읽은 말을 값 밑에 작게 보이고, 날짜 칸에서 날짜를 바꾸면 바꾼 날짜가 저장된다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  const guess = inDays(10);
  const picked = inDays(12);
  await fakeOrganize(page, () => ({
    state: "ok",
    groups: [
      {
        id: contactId,
        name: "초롱이",
        lines: [{ key: "0", section: "dates", label: "챙길 날", value: "생신 식사", target: "dates.plan", itemLabel: "생신 식사", date: { calendar: "solar", month: guess.month, day: guess.day, year: guess.year }, editable: true, heard: "다음 주 화요일" }],
      },
    ],
  }));
  await write(page, contactId, "생신 식사는 다음 주 화요일");
  const card = dialog(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  // 값(이름)과 풀이한 말, 풀이한 날짜
  await expect(card.getByText("챙길 날 · 생신 식사")).toBeVisible();
  await expect(card.getByText("‘다음 주 화요일’")).toBeVisible();
  const input = card.getByLabel("챙길 날 날짜 바꾸기");
  await expect(input).toHaveValue(guess.iso);
  await shot(page, "r3-date");
  // 날짜를 바꾼다: 바꾼 날짜가 저장된다
  await input.fill(picked.iso);
  await expect(input).toHaveValue(picked.iso);
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await expect(card.getByText(`챙길 날 · ${picked.month}월 ${picked.day}일 생신 식사`)).toBeVisible();
  const saved = await dates(author, contactId);
  expect(saved?.anniversaries).toHaveLength(1);
  expect(saved?.anniversaries[0]).toMatchObject({ label: "생신 식사", once: true, spec: { year: picked.year, month: picked.month, day: picked.day } });
});

test("알레르기·못 먹는 것을 빼거나 바꾸는 줄은 조용히 버리지 않고 보여 주되 처음엔 꺼져 있고(직접 켜야 한다), 켜면 적는다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  await putSection(author, contactId, "safety", { allergens: ["peanut", "shrimp"], allergyNote: "", dislikes: [], diets: [], health: [] });
  await fakeOrganize(page, () => ({
    state: "ok",
    groups: [
      {
        id: contactId,
        name: "초롱이",
        lines: [
          likes("2", "마라탕"),
          { key: "0", op: "remove", section: "safety", label: "알레르기", value: "땅콩", target: "safety.allergens", codes: ["peanut"] },
          { key: "1", op: "replace", section: "safety", label: "식단", value: "채식", target: "safety.diets", codes: ["vegetarian"] },
        ],
      },
    ],
  }));
  await write(page, contactId, "초롱이는 이제 땅콩 괜찮고 채식을 해");
  const card = dialog(page);
  // 안전에 관한 줄(빼기·바꾸기)은 꺼져 있고, 더하기만 켜져 있다
  await expect(card.getByRole("checkbox", { name: "알레르기 · 땅콩 빼기" })).not.toBeChecked();
  await expect(card.getByRole("checkbox", { name: "식단 · 채식으로 바꾸기" })).not.toBeChecked();
  await expect(card.getByRole("checkbox", { name: "좋아하는 음식 · 마라탕" })).toBeChecked();
  // 켜지 않으면 적지 않는다: 마라탕만 적는다
  await card.getByRole("checkbox", { name: "좋아하는 음식 · 마라탕" }).uncheck();
  await expect(card.getByRole("button", { name: CONFIRM })).toBeDisabled();
  await card.getByRole("checkbox", { name: "알레르기 · 땅콩 빼기" }).check();
  await card.getByRole("checkbox", { name: "식단 · 채식으로 바꾸기" }).check();
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  const s = await readSection<{ allergens: string[]; diets: string[] }>(author, contactId, "safety");
  expect(s?.allergens).toEqual(["shrimp"]);
  expect(s?.diets).toEqual(["vegetarian"]);
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
});

test("빼기·바꾸기도 되돌린다: 알레르기만 빼도 되돌리기가 있고, 눌러야 옛 값이 돌아오며(더하기와 섞여도 같이), 직접 고친 칸이면 되돌렸다고 하지 않고 오류를 보인다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  const allergic = { allergens: ["peanut", "shrimp"], allergyNote: "", dislikes: [], diets: [], health: [] };
  await putSection(author, contactId, "safety", allergic);
  const removal = { key: "0", op: "remove" as const, section: "safety", label: "알레르기", value: "땅콩", target: "safety.allergens", codes: ["peanut"] };
  await fakeOrganize(page, () => ({ state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [removal] }] }));
  await write(page, contactId, "초롱이는 이제 땅콩 괜찮아");
  const card = dialog(page);

  // ① 알레르기 빼기만 확인: 되돌리기가 있고, 누르면 땅콩이 돌아온다
  await card.getByRole("checkbox", { name: "알레르기 · 땅콩 빼기" }).check();
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect((await safety(author, contactId))?.allergens).toEqual(["shrimp"]);
  await card.getByRole("button", { name: "되돌리기" }).click();
  await expect(card.getByText("되돌렸어요")).toBeVisible();
  expect((await safety(author, contactId))?.allergens).toEqual(["peanut", "shrimp"]);
  await expect.poll(() => events(page, "undo_press")).toEqual([{ source: "all", value: 1 }]);

  // ② 더하기와 빼기가 섞인 확인: 둘 다 되돌린다(메모는 그대로, 메모가 더한 일은 걷어 낸다)
  await fakeOrganize(page, () => ({ state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [likes("1", "마라탕"), removal] }] }));
  await write(page, contactId, "초롱이는 마라탕 좋아하고 땅콩 괜찮아");
  await card.getByRole("checkbox", { name: "알레르기 · 땅콩 빼기" }).check();
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect((await safety(author, contactId))?.allergens).toEqual(["shrimp"]);
  expect((await taste(author, contactId))?.likes).toEqual(["마라탕"]);
  await card.getByRole("button", { name: "되돌리기" }).click();
  await expect(card.getByText("되돌렸어요")).toBeVisible();
  expect((await safety(author, contactId))?.allergens).toEqual(["peanut", "shrimp"]);
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
  const noteIds = await noteIdsOf(contactId);
  expect((await readNote(author, contactId, noteIds[noteIds.length - 1]!))?.effects).toEqual([]);

  // ③ 확인한 뒤 그 칸을 직접 고쳤으면 되돌리지 못한다: '되돌렸어요'를 보이지 않고 오류를 알리고, 고친 값은 그대로다
  await card.getByRole("button", { name: "계속 쓰기" }).click();
  await fakeOrganize(page, () => ({ state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [removal] }] }));
  await write(page, contactId, "초롱이는 이제 땅콩 괜찮아");
  await card.getByRole("checkbox", { name: "알레르기 · 땅콩 빼기" }).check();
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await putSection(author, contactId, "safety", { ...allergic, allergens: ["shrimp", "egg"] });
  await card.getByRole("button", { name: "되돌리기" }).click();
  await expect(page.getByText("문제가 생겼어요. 다시 해 주세요.")).toBeVisible();
  await expect(card.getByText("되돌렸어요")).toHaveCount(0);
  expect((await safety(author, contactId))?.allergens).toEqual(["shrimp", "egg"]);
});

test("건강: 건강 줄은 사람의 '건강' 칸에 적히고(기억해 둔 것에 '건강'), 고치는 화면에 건강 칸이 있다. 나의 기록에는 건강 칸이 없다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  await fakeOrganize(page, () => ({
    state: "ok",
    groups: [{ id: contactId, name: "초롱이", lines: [{ key: "0", section: "safety", label: "건강", value: "무릎이 안 좋음", target: "safety.health", text: "무릎이 안 좋음" }] }],
  }));
  await write(page, contactId, "초롱이는 무릎이 안 좋아");
  const card = dialog(page);
  await expect(card.getByRole("checkbox", { name: "건강 · 무릎이 안 좋음" })).toBeChecked();
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await expect(card.getByText("건강 · 무릎이 안 좋음")).toBeVisible();
  expect((await safety(author, contactId))?.health).toEqual(["무릎이 안 좋음"]);

  // 사람 화면의 기억해 둔 것: '건강과 알레르기' 항목에 건강 줄
  await card.getByRole("button", { name: "초롱이 보기" }).click();
  await expect(page).toHaveURL(new RegExp(`/people/${contactId}\\?tab=remembered$`));
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText("건강과 알레르기", { exact: true })).toBeVisible();
  await expect(panel.getByText("무릎이 안 좋음")).toBeVisible();

  // 고치는 화면: 사람에게는 건강 칸이 있고 값이 들어 있다, 나의 기록에는 없다
  await page.goto(`/people/${contactId}/edit/safety`);
  await expect(page.getByRole("heading", { name: "건강과 알레르기" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "건강", exact: true })).toHaveValue("무릎이 안 좋음");
  // 나의 기록은 건강 칸이 없어 항목 이름도 예전 그대로('건강과 알레르기'는 사람 기록에만)
  await page.goto("/me/edit/safety");
  await expect(page.getByRole("heading", { name: "알레르기와 못 먹는 음식" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "건강과 알레르기" })).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "건강", exact: true })).toHaveCount(0);
  await page.goto("/me/edit");
  await expect(page.getByText("알레르기와 못 먹는 음식", { exact: true })).toBeVisible();
  await expect(page.getByText("건강과 알레르기")).toHaveCount(0);
});

test("나중에 찾기: 답하지 않고 나가도 메모장의 메모 상세에서 '기억해 둘 것 찾기'로 같은 제안을 다시 받아 기억해 둘 수 있다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  let asked = 0;
  await fakeOrganize(page, () => {
    asked++;
    return { state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [likes("0", "마라탕")] }] };
  });
  await write(page, contactId, "초롱이는 마라탕");
  await expect(dialog(page).getByRole("heading", { name: ASK })).toBeVisible();
  await page.keyboard.press("Escape"); // 답하지 않고 나간다
  await expect(dialog(page)).toHaveCount(0);
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);

  // 메모장의 그 메모를 열어 '기억해 둘 것 찾기'
  await page.goto(`/people/${contactId}?tab=memo`);
  await page.getByRole("button", { name: /초롱이는 마라탕/ }).click();
  await page.getByRole("button", { name: "기억해 둘 것 찾기" }).click();
  const card = dialog(page);
  // 저장했어요 첫 줄은 없고, 읽은 뒤 같은 제안이 뜬다
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  await expect(card.getByText("메모장에 저장했어요")).toHaveCount(0);
  expect(asked).toBe(2);
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect((await taste(author, contactId))?.likes).toEqual(["마라탕"]);
  // 메모 상세의 '이 메모로 더해진 것'에도 올라온다(메모가 한 일을 기록했다)
  await card.getByRole("button", { name: "닫기" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const note = (await noteIdsOf(contactId))[0]!;
  expect((await readNote(author, contactId, note))?.effects.length).toBe(1);
  await expect.poll(() => events(page, "remember_ask")).toEqual(expect.arrayContaining([{ source: "find", value: null }, { source: "shown", value: 1 }]));
  await expect.poll(async () => (await events(page, "organize_result")).length).toBe(2);
});

test("메모 고치기: 글을 고치면 자동으로 적지 않고 같은 제안 카드를 띄운다(그냥 둘게요면 아무것도 안 적힌다). 같은 글이면 서버도 카드도 부르지 않는다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  let asked = 0;
  await fakeOrganize(page, () => {
    asked++;
    return { state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [likes("0", "순대")] }] };
  });
  // 메모 하나를 심는다(제안은 닫고 시작한다)
  await write(page, contactId, "초롱이는 마라탕");
  await expect(dialog(page).getByRole("heading", { name: ASK })).toBeVisible();
  await dialog(page).getByRole("button", { name: SKIP }).click();
  expect(asked).toBe(1);

  await page.goto(`/people/${contactId}?tab=memo`);
  await page.getByRole("button", { name: /초롱이는 마라탕/ }).click();
  await page.getByRole("button", { name: "고치기", exact: true }).click();
  // 같은 글로 저장: 서버도 카드도 부르지 않는다
  await page.getByRole("textbox", { name: "고치기", exact: true }).fill("초롱이는 마라탕");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(dialog(page).getByRole("heading", { name: ASK })).toHaveCount(0);
  expect(asked).toBe(1);

  // 글을 바꿔 저장: 제안 카드(같은 글 저장은 고치기를 닫았으니 다시 연다)
  await page.getByRole("button", { name: "고치기", exact: true }).click();
  await page.getByRole("textbox", { name: "고치기", exact: true }).fill("초롱이는 순대를 좋아해");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  const card = dialog(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  expect(asked).toBe(2);
  // 자동으로 적히지 않았다
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
  expect((await readNote(author, contactId, (await noteIdsOf(contactId))[0]!))?.body).toBe("초롱이는 순대를 좋아해");
  await card.getByRole("button", { name: SKIP }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
});

test("사람 화면의 카드: 읽는 중에는 닫을 수 있고(늦게 끝난 제안은 카드를 다시 띄우지 않는다), 같은 메모의 다른 사람 '보기'는 그 사람 화면으로 간다", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  const { contactId } = await newPerson(page, "초롱이");
  const mom = await idOf(page, "엄마");
  // 메모 하나를 심는다(제안은 더할 게 없다고 하고 닫는다)
  await fakeOrganize(page);
  await write(page, contactId, "초롱이는 마라탕");
  await expect(dialog(page).getByRole("button", { name: "계속 쓰기" })).toBeVisible();

  // 이제 제안이 늦게(2.5초) 온다: 초롱이와 엄마 이야기
  await fakeOrganize(page, () => ({
    state: "ok",
    delayMs: 2500,
    groups: [
      { id: contactId, name: "초롱이", lines: [likes("0", "순대")] },
      { id: mom, name: "엄마", lines: [likes("1", "순대")] },
    ],
  }));
  await page.goto(`/people/${contactId}?tab=memo`);
  await page.getByRole("button", { name: /초롱이는 마라탕/ }).click();
  await page.getByRole("button", { name: "고치기", exact: true }).click();
  await page.getByRole("textbox", { name: "고치기", exact: true }).fill("초롱이는 순대를 좋아해");
  await page.getByRole("button", { name: "저장", exact: true }).click();

  // 읽는 중: 닫기가 있다. 닫으면 카드가 사라지고, 늦게 끝난 제안이 와도 다시 뜨지 않는다
  const card = dialog(page);
  await expect(card.getByText("기억해 둔 것으로 정리하는 중")).toBeVisible();
  await card.getByRole("button", { name: "닫기" }).click();
  await expect(card).toHaveCount(0);
  await page.waitForTimeout(3500);
  await expect(card).toHaveCount(0);
  // Esc로도 닫는다(메모 상세는 열려 있고, 카드만 닫힌다)
  await expect(page.getByRole("region", { name: "메모", exact: true }).locator("[data-current]").getByText("초롱이는 순대를 좋아해", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "고치기", exact: true }).click();
  await page.getByRole("textbox", { name: "고치기", exact: true }).fill("초롱이는 순대를 좋아해, 엄마도");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(card.getByText("기억해 둔 것으로 정리하는 중")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await page.waitForTimeout(3500);
  await expect(card).toHaveCount(0);

  // 이번에는 끝까지: 기억해 두면 엄마에게도 적히고, '엄마 보기'는 엄마 화면으로 간다(이 화면에 머물지 않는다)
  await expect(page.getByRole("region", { name: "메모", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "고치기", exact: true }).click();
  await page.getByRole("textbox", { name: "고치기", exact: true }).fill("초롱이는 순대를 좋아해, 엄마도 좋아해");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible({ timeout: 15_000 });
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await card.getByRole("button", { name: "엄마 보기" }).click();
  await expect(page).toHaveURL(new RegExp(`/people/${mom}\\?tab=remembered$`));
  await expect(page.getByRole("heading", { name: "엄마" })).toBeVisible();
});

test("되돌리기·지우기 기록: 카드의 되돌리기는 더한 것만 되돌리고, 메모 지우기는 같이 지웠는지를 남긴다(이용 기록에는 코드와 개수만)", async ({ page }) => {
  needDb();
  test.setTimeout(120_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  await fakeOrganize(page, () => ({ state: "ok", groups: [{ id: contactId, name: "초롱이", lines: [likes("0", "마라탕")] }] }));
  await write(page, contactId, "초롱이는 마라탕");
  const card = dialog(page);
  await card.getByRole("button", { name: CONFIRM }).click();
  await expect(card.getByText("기억해 둔 것에 더했어요")).toBeVisible();
  await card.getByRole("button", { name: "되돌리기" }).click();
  await expect(card.getByText("되돌렸어요")).toBeVisible();
  expect((await taste(author, contactId))?.likes ?? []).toEqual([]);
  expect((await readNote(author, contactId, (await noteIdsOf(contactId))[0]!))?.effects).toEqual([]);
  await expect.poll(() => events(page, "undo_press")).toEqual([{ source: "all", value: 1 }]);
  await expect.poll(() => events(page, "remember_ask")).toEqual(expect.arrayContaining([{ source: "all", value: 1 }]));

  // 메모 지우기: 메모만 → only
  await card.getByRole("button", { name: "계속 쓰기" }).click();
  await page.goto(`/people/${contactId}?tab=memo`);
  await page.getByRole("button", { name: /초롱이는 마라탕/ }).click();
  await page.getByRole("button", { name: "지우기", exact: true }).click();
  await expect.poll(() => events(page, "note_delete")).toEqual([{ source: "only", value: null }]);
  // 5초 안 되돌리기도 센다
  await page.getByRole("status").getByRole("button", { name: "되돌리기" }).click();
  await expect.poll(() => events(page, "undo_press")).toEqual([{ source: "all", value: 1 }, { source: "restore", value: null }]);
  await expect(page.getByRole("button", { name: /초롱이는 마라탕/ })).toBeVisible();

  // 같이 지우기 → with(더한 것이 있는 메모만 그 단추가 있다: 직접 심는다)
  await putSection(author, contactId, "taste", { likes: ["마라탕"], spicy: null, dessert: "", drinks: "", alcohol: { level: null, kinds: [] } });
  await setEffects(author, contactId, (await noteIdsOf(contactId))[0]!, "초롱이는 마라탕", [fxLikes("마라탕")]);
  await page.reload();
  await page.getByRole("button", { name: /초롱이는 마라탕/ }).click();
  await page.getByRole("button", { name: "같이 지우기" }).click();
  await expect.poll(() => events(page, "note_delete")).toEqual([{ source: "only", value: null }, { source: "with", value: null }]);
});

test("이미 있는 사람 이름: 새 사람이라고 나온 이름이 내 사람 중에 있으면 같은 사람이 둘 생기지 않고 그 사람에게 적는다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  const mom = await idOf(page, "엄마");
  await fakeOrganize(page, () => ({ state: "ok", groups: [{ name: "엄마", isNew: true, lines: [drinks("0", "홍삼")] }] }));
  await write(page, contactId, "엄마는 홍삼");
  await dialog(page).getByRole("button", { name: CONFIRM }).click();
  await expect(dialog(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  expect(await contactsNamed(author, "엄마")).toEqual([mom]);
  expect((await taste(author, mom))?.drinks).toContain("홍삼");
  // 엄마 메모장에도 같은 글
  const bodies = await Promise.all((await noteIdsOf(mom)).map((n) => readNote(author, mom, n)));
  expect(bodies.map((n) => n?.body)).toContain("엄마는 홍삼");
});

test("서버는 화면이 보낸 줄을 믿지 않는다: 값이 틀린 줄·없는 칸·내 사람이 아닌 id는 적지 않는다", async ({ page }) => {
  needDb();
  const { contactId, author } = await newPerson(page, "초롱이");
  const stranger = "00000000-0000-4000-8000-000000000001";
  await fakeOrganize(page, () => ({
    state: "ok",
    groups: [
      {
        id: contactId,
        name: "초롱이",
        lines: [
          likes("0", "마라탕"),
          { key: "1", section: "sizes", label: "신발(mm)", value: "27", target: "sizes.shoe", number: 27 }, // 범위 밖
          { key: "2", section: "taste", label: "없는 칸", value: "x", target: "no.such", text: "x" },
          { key: "3", section: "safety", label: "알레르기", value: "해킹", target: "safety.allergens", codes: ["not_a_code_xx"] },
        ],
      },
      { id: stranger, name: "남", lines: [likes("4", "남의 것")] },
    ],
  }));
  await write(page, contactId, "초롱이는 마라탕");
  await dialog(page).getByRole("button", { name: CONFIRM }).click();
  await expect(dialog(page).getByText("기억해 둔 것에 더했어요")).toBeVisible();
  // 맞는 줄만: 마라탕. 틀린 줄(범위 밖 신발·없는 칸)은 적히지 않는다
  await expect(dialog(page).getByText("좋아하는 음식 · 마라탕")).toBeVisible();
  await expect(dialog(page).getByText(/신발|없는 칸|남의 것/)).toHaveCount(0);
  expect((await taste(author, contactId))?.likes).toEqual(["마라탕"]);
  expect(await readSection(author, contactId, "sizes")).toBeNull();
  // 목록에 없는 알레르기 코드도 들어가지 않는다
  expect((await safety(author, contactId))?.allergens ?? []).not.toContain("not_a_code_xx");
  expect(await withDb(async (db) => (await db.query("select 1 from notes where contact_id = $1::uuid", [stranger])).rowCount)).toBe(0);
});

test("아래 홈 막대(34px): 줄이 많아도 카드가 막대 위에 들어가고, 단추 줄이 가려지지 않으며, 안쪽이 스크롤된다", async ({ page }) => {
  needDb();
  const { contactId } = await newPerson(page, "초롱이");
  const many: FakeLine[] = Array.from({ length: 9 }, (_, i) => likes(String(i), `음식${i}`));
  await fakeOrganize(page, () => ({
    state: "ok",
    groups: [
      { id: contactId, name: "초롱이", lines: many },
      { name: "큰이모", isNew: true, lines: [likes("20", "순대"), drinks("21", "홍삼")] },
    ],
  }));
  await write(page, contactId, "초롱이는 음식이 많아");
  const card = dialog(page);
  await expect(card.getByRole("heading", { name: ASK })).toBeVisible();
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  const height = await page.evaluate(() => window.innerHeight);
  await shot(page, "r4-34px");
  const box = await card.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height - 34);
  for (const name of [SKIP, CONFIRM]) {
    const b = await card.getByRole("button", { name }).boundingBox();
    expect(b!.y + b!.height, name).toBeLessThanOrEqual(height - 34);
    expect(b!.y, name).toBeGreaterThanOrEqual(0);
  }
  // 줄이 많으면 안쪽이 스크롤되고, 맨 아래 줄도 스크롤하면 닿는다
  const last = card.getByRole("checkbox", { name: /홍삼/ });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeVisible();
  const lastBox = await last.boundingBox();
  const confirmBox = await card.getByRole("button", { name: CONFIRM }).boundingBox();
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(confirmBox!.y + 1);
  await page.evaluate(() => document.documentElement.style.removeProperty("--safe-area-inset-bottom"));
});

test("제안이 없을 때: 새로 더할 건 없었어요(되돌리기 없이 보기·계속 쓰기), 이용 기록에 결과 코드와 줄 수 0", async ({ page }) => {
  needDb();
  const { contactId } = await newPerson(page, "초롱이");
  await fakeOrganize(page, () => ({ state: "nothing" }));
  await write(page, contactId, "초롱이 메모");
  const card = dialog(page);
  await expect(card.getByText("새로 더할 건 없었어요")).toBeVisible();
  await expect(card.getByRole("button")).toHaveText(["초롱이 보기", "계속 쓰기"]);
  await expect.poll(() => events(page, "organize_result")).toEqual([{ source: "nothing", value: 0 }]);
  expect(await events(page, "remember_ask")).toEqual([]);
});
