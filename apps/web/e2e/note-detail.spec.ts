import { expect, test, type Browser, type CDPSession, type Page } from "@playwright/test";
import { blockAi, DB_URL, KEY_B64, likes, putSection, readNote, seedNote, TASTE, withDb } from "./db";
import { fakeOrganize } from "./helpers";

// 메모장의 메모를 누르면 열리는 전체 화면 메모 상세: 메모 쓰기와 같은 속지, 주소의 note, 좌우로 밀어 앞·뒤 메모(휴대폰), 양옆 ‹ › 단추와 ←/→ 키(마우스 기기),
// 고치기·지우기(되돌리기)·아래 홈 막대(34px). AI 결과에 기대지 않는다: 메모는 DB에 직접 심는다.

const DESKTOP_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

/** 데모로 들어가 새 사람을 만들고 그 사람의 contactId와 (암호화 범위에 쓰는) 내 id를 돌려준다 */
async function newPerson(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await expect(page).toHaveURL(/\/home/, { timeout: 60_000 });
  await page.goto("/people/new");
  await page.getByLabel("이름이나 부르는 말").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  const contactId = new URL(page.url()).pathname.split("/people/")[1]!.split("/")[0]!;
  const author = await withDb(async (db) => (await db.query<{ user_id: string }>("select user_id from contacts where id = $1::uuid", [contactId])).rows[0]!.user_id);
  return { contactId, author };
}

/** 최신순으로 8개(0번이 가장 새 메모). 글 앞머리로 단추를 찾는다 */
const BODIES = ["마라탕 좋아함", "짜장면보다 짬뽕", "생일 선물은 책", "여름 휴가는 산", "손난로를 좋아함", "커피는 산미 없는 것", "빵은 소금빵", "겨울엔 귤"];

async function seedEight(author: string, contactId: string) {
  const ids: string[] = [];
  for (const [i, body] of BODIES.entries()) ids.push(await seedNote(author, contactId, body, [], (i + 1) * 60));
  return ids;
}

const detailOf = (page: Page) => page.getByRole("region", { name: "메모", exact: true });
const currentOf = (page: Page) => detailOf(page).locator("[data-current]");
const position = (page: Page) => detailOf(page).getByText(/^\d+ \/ \d+$/);
const noteParam = (page: Page) => new URL(page.url()).searchParams.get("note");

/** 목록의 메모를 눌러 연다(화면이 새로 그려지는 틈에 누른 것이 사라져도 열릴 때까지 다시 누른다) */
async function openNote(page: Page, body: string | RegExp) {
  const detail = detailOf(page);
  await expect(async () => {
    if (!(await detail.isVisible())) await page.getByRole("button", { name: body }).click({ timeout: 5000 });
    await expect(detail).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 40_000 });
  return detail;
}

/** 손가락으로 민다(실제 터치 이벤트). next = 왼쪽으로 밀어 다음(아래) 메모, prev = 오른쪽으로 밀어 앞(위) 메모 */
async function swipe(page: Page, cdp: CDPSession, dir: "next" | "prev", opts: { hold?: boolean; distance?: number } = {}) {
  const vp = page.viewportSize()!;
  const y = Math.round(vp.height * 0.45);
  const dist = opts.distance ?? Math.round(vp.width * 0.6);
  const from = dir === "next" ? Math.round(vp.width * 0.8) : Math.round(vp.width * 0.2);
  const sign = dir === "next" ? -1 : 1;
  const send = (type: string, x?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  await send("touchStart", from);
  for (let i = 1; i <= 8; i++) await send("touchMove", from + (sign * dist * i) / 8);
  if (!opts.hold) await send("touchEnd");
}

/** 지금 속지를 담은 줄이 손가락을 따라 옮겨진 가로 거리(px) */
const trackShift = (page: Page) => currentOf(page).evaluate((el) => new DOMMatrix(getComputedStyle(el.parentElement!).transform).m41);

/** 데스크톱처럼(마우스·터치 없음) 새 창을 열어 로그인하고 사람을 만든다 */
async function desktop(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false, userAgent: DESKTOP_UA, locale: "ko-KR", timezoneId: "Asia/Seoul" });
  const page = await ctx.newPage();
  return { ctx, page };
}

test("메모 상세: 메모를 누르면 전체 화면으로 열리고 주소에 note가 붙으며, 뒤로 가면 목록의 같은 자리로 돌아오고, 주소로 바로 열 수도 있다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  const ids = await seedEight(author, contactId);
  const url = `/people/${contactId}?tab=memo`;
  await page.goto(url);
  await expect(page.getByRole("button", { name: /마라탕 좋아함/ })).toBeVisible();

  // 목록을 조금 내린 자리에서 셋째 메모를 연다: 전체 화면(아래 메뉴만 남고 화면을 덮는다) · 사람 칩 · 몇 번째
  await page.evaluate(() => window.scrollTo(0, 220));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const before = await page.evaluate(() => window.scrollY);
  const detail = await openNote(page, /생일 선물은 책/);
  await expect(page).toHaveURL(new RegExp(`[?&]note=${ids[2]}`));
  await expect(position(page)).toHaveText("3 / 8");
  await expect(currentOf(page).getByText("생일 선물은 책", { exact: true })).toBeVisible();
  await expect(currentOf(page).getByText("초롱이", { exact: true })).toBeVisible();
  const box = (await detail.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x).toBeLessThanOrEqual(0);
  expect(box.width).toBeGreaterThanOrEqual(vp.width);
  expect(box.height).toBeGreaterThanOrEqual(vp.height);
  // 아래 메뉴는 그대로 보인다
  await expect(page.locator("nav.app-tabbar")).toBeVisible();
  // 설명 문구는 없다: 몇 번째 한 줄과 단추만. 터치 기기에는 ‹ › 단추도 없다(밀어서 넘긴다)
  await expect(detail.getByText(/밀어|넘겨|스와이프/)).toHaveCount(0);
  await expect(detail.getByRole("button", { name: /^(이전|다음) 메모$/ })).toHaveCount(0);

  // 뒤로: 목록으로, 같은 자리로
  await page.goBack();
  await expect(detail).toHaveCount(0);
  expect(noteParam(page)).toBeNull();
  await expect(page.getByRole("button", { name: /생일 선물은 책/ })).toBeVisible();
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(2);

  // 위쪽 뒤로 단추도 같다
  await openNote(page, /생일 선물은 책/);
  await detail.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(detail).toHaveCount(0);
  expect(noteParam(page)).toBeNull();

  // 주소로 바로 연다: 그 메모가 열리고, 뒤로 단추는 주소에서 note만 걷어 목록으로 둔다
  await page.goto(`${url}&note=${ids[4]}`);
  await expect(detail).toBeVisible();
  await expect(position(page)).toHaveText("5 / 8");
  await expect(currentOf(page).getByText("손난로를 좋아함", { exact: true })).toBeVisible();
  await detail.getByRole("button", { name: "뒤로", exact: true }).click();
  await expect(detail).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/people/${contactId}\\?tab=memo$`));
  await expect(page.getByRole("button", { name: /손난로를 좋아함/ })).toBeVisible();

  // 없는 메모 주소는 열리지 않고 주소도 정리된다
  await page.goto(`${url}&note=00000000-0000-4000-8000-000000000000`);
  await expect(page.getByRole("button", { name: /마라탕 좋아함/ })).toBeVisible();
  await expect(detail).toHaveCount(0);
  await expect.poll(() => noteParam(page)).toBeNull();
});

test("넘겨 보기: 왼쪽으로 밀면 다음, 오른쪽으로 밀면 앞 메모, 끝에서는 더 넘어가지 않고(고무줄), 넘겨도 뒤로 한 번이면 목록이다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  const ids = await seedEight(author, contactId);
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`/people/${contactId}?tab=memo`);
  const detail = await openNote(page, /짜장면보다 짬뽕/);
  await expect(position(page)).toHaveText("2 / 8");

  // 다음 · 다음 · 앞
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("3 / 8");
  await expect.poll(() => noteParam(page)).toBe(ids[2]);
  await expect(currentOf(page).getByText("생일 선물은 책", { exact: true })).toBeVisible();
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("4 / 8");
  await expect(currentOf(page).getByText("여름 휴가는 산", { exact: true })).toBeVisible();
  await swipe(page, cdp, "prev");
  await expect(position(page)).toHaveText("3 / 8");
  await expect.poll(() => noteParam(page)).toBe(ids[2]);
  // 짧게 끄는 것(넘길 만큼이 아니다)은 제자리로 돌아온다
  await swipe(page, cdp, "next", { distance: 30 });
  await expect(position(page)).toHaveText("3 / 8");
  await expect.poll(() => trackShift(page)).toBeCloseTo(0, 0);

  // 맨 앞: 더 앞으로 밀어도 넘어가지 않고, 손가락을 따라 조금만(고무줄) 움직였다가 돌아온다
  await swipe(page, cdp, "prev");
  await expect(position(page)).toHaveText("2 / 8");
  await swipe(page, cdp, "prev");
  await expect(position(page)).toHaveText("1 / 8");
  await expect.poll(() => noteParam(page)).toBe(ids[0]);
  await swipe(page, cdp, "prev", { hold: true, distance: 200 });
  const shift = await trackShift(page);
  expect(shift).toBeGreaterThan(5);
  expect(shift).toBeLessThan(100); // 손가락이 간 200px보다 훨씬 덜
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => trackShift(page)).toBeCloseTo(0, 0);
  await expect(position(page)).toHaveText("1 / 8");
  expect(noteParam(page)).toBe(ids[0]);

  // 맨 뒤까지 간 뒤 더 밀어도 그대로
  for (let i = 2; i <= 8; i++) {
    await swipe(page, cdp, "next");
    await expect(position(page)).toHaveText(`${i} / 8`);
  }
  await expect.poll(() => noteParam(page)).toBe(ids[7]);
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("8 / 8");
  expect(noteParam(page)).toBe(ids[7]);
  await expect(currentOf(page).getByText("겨울엔 귤", { exact: true })).toBeVisible();
  await expect.poll(() => trackShift(page)).toBeCloseTo(0, 0);

  // 움직임 줄이기: 따라 움직이지 않고 바로 바뀐다
  await page.emulateMedia({ reducedMotion: "reduce" });
  await swipe(page, cdp, "prev", { hold: true, distance: 150 });
  expect(await trackShift(page)).toBeCloseTo(0, 0);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(position(page)).toHaveText("7 / 8");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // 넘겨 보기는 주소를 갈아 끼울 뿐(쌓지 않는다): 뒤로 한 번이면 목록
  await page.goBack();
  await expect(detail).toHaveCount(0);
  expect(noteParam(page)).toBeNull();
  await expect(page.getByRole("button", { name: /마라탕 좋아함/ })).toBeVisible();
});

test("넘겨 보기: 세로로 긴 메모를 위아래로 끌면 속지만 스크롤되고 메모는 바뀌지 않으며, 메모가 하나뿐이면 몇 번째 표시도 없다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  await seedNote(author, contactId, "짧은 메모", [], 10);
  const long = Array.from({ length: 40 }, (_, i) => `${i + 1}번째 줄: 오늘 있었던 일을 길게 적어 둔다`).join("\n");
  const longId = await seedNote(author, contactId, long, [], 30);
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`/people/${contactId}?tab=memo`);
  await openNote(page, /1번째 줄/);
  await expect.poll(() => noteParam(page)).toBe(longId);
  await expect(position(page)).toHaveText("2 / 2");
  await page.waitForTimeout(500); // 열린 화면이 다 그려진 뒤의 손길(터치 대상은 그려진 뒤에 정해진다)

  // 위로 끈다(옆으로 조금 흔들려도 세로 끌기)
  const send = (type: string, x?: number, y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  const y0 = Math.round(page.viewportSize()!.height * 0.6); // 속지 안(아래 단추 줄 위)
  await send("touchStart", 200, y0);
  for (let i = 1; i <= 8; i++) await send("touchMove", 200 + (i % 2 ? 6 : -6), y0 - i * 30);
  await send("touchEnd");
  await expect.poll(() => currentOf(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(50);
  await expect(position(page)).toHaveText("2 / 2");
  expect(noteParam(page)).toBe(longId);
  expect(await trackShift(page)).toBeCloseTo(0, 0);

  // 메모가 하나뿐이면 표시도 없고, 끝에서 밀어도 그대로
  await page.goBack();
  await withDb((db) => db.query("delete from notes where id = $1::uuid", [longId]));
  await page.reload();
  await openNote(page, /짧은 메모/);
  await expect(position(page)).toHaveCount(0);
  await swipe(page, cdp, "next");
  await swipe(page, cdp, "prev");
  await expect(currentOf(page).getByText("짧은 메모", { exact: true })).toBeVisible();
});

test("위 줄 캐릭터: 속지 윗선에 손을 얹고(위 줄 밖 14px), 속지를 내리거나 옆으로 끌면 사라졌다가 제자리에 돌아오면 다시 보인다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  const ids: string[] = [];
  ids.push(await seedNote(author, contactId, "마라탕 좋아함", [], 60));
  ids.push(await seedNote(author, contactId, "긴 메모 ".repeat(150), [], 120));
  ids.push(await seedNote(author, contactId, "생일 선물은 책", [], 180));
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`/people/${contactId}?tab=memo&note=${ids[1]}`);
  const detail = detailOf(page);
  await expect(detail).toBeVisible();
  const peek = detail.locator("div.pointer-events-none[aria-hidden='true'] > div").first();
  const opacity = () => peek.evaluate((el) => getComputedStyle(el).opacity);
  await expect.poll(opacity).toBe("1");

  // 속지는 위 줄 바로 아래 14px에서 시작하고(캐릭터가 자리를 따로 먹지 않는다), 캐릭터 바닥은 그 윗선에 닿는다(그림 바닥의 투명한 4px 빼고)
  const bar = (await position(page).evaluate((el) => el.parentElement!.parentElement!.getBoundingClientRect().bottom)) as number;
  const paperTop = await currentOf(page).evaluate((el) => el.querySelector<HTMLElement>("div.relative.ml-6")!.getBoundingClientRect().top);
  expect(Math.round(paperTop - bar)).toBe(14);
  const mascot = (await peek.locator("> span").boundingBox())!;
  expect(Math.abs(mascot.y + mascot.height - 4 - paperTop)).toBeLessThanOrEqual(1);

  // 속지를 내리면 사라지고, 맨 위로 올리면 돌아온다
  const slide = currentOf(page);
  await slide.evaluate((el) => (el.scrollTop = 300));
  await expect.poll(opacity).toBe("0");
  await slide.evaluate((el) => (el.scrollTop = 0));
  await expect.poll(opacity).toBe("1");

  // 내린 채로 옆 메모로 넘어가면 새 메모에서는 보이고, 돌아온 메모도 맨 위라 보인다
  await slide.evaluate((el) => (el.scrollTop = 300));
  await expect.poll(opacity).toBe("0");
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("3 / 3");
  await expect.poll(opacity).toBe("1");
  await swipe(page, cdp, "prev");
  await expect(position(page)).toHaveText("2 / 3");
  await expect.poll(opacity).toBe("1");

  // 끌고 있는 동안은 감춰지고, 놓아서 제자리로 돌아오면 다시 보인다
  await swipe(page, cdp, "next", { hold: true, distance: 80 });
  await expect.poll(opacity).toBe("0");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await expect(position(page)).toHaveText("2 / 3");
  await expect.poll(opacity).toBe("1");
});

test("메모 상세 고치기: 글 그대로 든 칸에서 고치고 저장하면 그 자리에서 새 글로 바뀌며, 고치는 동안에는 밀어도 넘어가지 않고 취소하면 그대로다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  await fakeOrganize(page);
  const { contactId, author } = await newPerson(page, "초롱이");
  await blockAi(author);
  await putSection(author, contactId, "taste", TASTE("마라탕"));
  const ids = [await seedNote(author, contactId, "마라탕 좋아함", [likes("마라탕")], 20), await seedNote(author, contactId, "다른 메모", [], 40)];
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`/people/${contactId}?tab=memo`);
  const detail = await openNote(page, /마라탕 좋아함/);

  await detail.getByRole("button", { name: "고치기", exact: true }).click();
  const area = detail.getByRole("textbox", { name: "고치기" });
  await expect(area).toHaveValue("마라탕 좋아함");
  // 같은 속지 위에서 고친다: 글 크기·줄 간격은 읽을 때와 같다
  const reading = await detail.getByRole("textbox").evaluate((el) => ({ size: getComputedStyle(el).fontSize, line: getComputedStyle(el).lineHeight }));
  expect(reading).toEqual({ size: "18px", line: "44px" });
  // 고치는 중에는 앞·뒤로 넘어가지 않는다(밀어도 · 화살표도 없다)
  await area.fill("버릴 글");
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("1 / 2");
  await expect(area).toHaveValue("버릴 글");
  expect(noteParam(page)).toBe(ids[0]);
  await detail.getByRole("button", { name: "취소" }).click();
  await expect(detail.getByText("마라탕 좋아함", { exact: true })).toBeVisible();
  expect((await readNote(author, contactId, ids[0]!))?.body).toBe("마라탕 좋아함");

  // 저장: 그 자리에서 새 글로 바뀐다(더한 것은 그대로). 제안 카드가 뜨면 닫는다
  await detail.getByRole("button", { name: "고치기", exact: true }).click();
  await detail.getByRole("textbox", { name: "고치기" }).fill("  마라탕 정말 좋아함  ");
  await detail.getByRole("button", { name: "저장" }).click();
  const card = page.getByRole("dialog", { name: "이렇게 기억해 둘까요?" });
  if (await page.getByRole("link", { name: "초롱이 이야기 적기" }).count()) {
    await expect(card.getByText("새로 더할 건 없었어요")).toBeVisible();
    await card.getByRole("button", { name: "닫기" }).click();
  }
  await expect(detail.getByRole("textbox")).toHaveCount(0);
  await expect(currentOf(page).getByText("마라탕 정말 좋아함", { exact: true })).toBeVisible();
  await expect(currentOf(page).getByText("이 메모로 더해진 것")).toBeVisible();
  await expect(position(page)).toHaveText("1 / 2");
  expect(noteParam(page)).toBe(ids[0]);
  await expect.poll(async () => (await readNote(author, contactId, ids[0]!))?.body).toBe("마라탕 정말 좋아함");
  expect((await readNote(author, contactId, ids[0]!))?.effects).toEqual([likes("마라탕")]);

  // 고친 뒤에는 다시 밀어서 넘어간다
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("2 / 2");
  await expect(currentOf(page).getByText("다른 메모", { exact: true })).toBeVisible();
});

test("메모 상세 지우기: 지우면 목록으로 돌아오고(넘겨 본 메모도) 되돌리기 알림이 뜨며, 되돌리면 그 메모가 돌아온다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  const ids = await seedEight(author, contactId);
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`/people/${contactId}?tab=memo`);
  const detail = await openNote(page, /마라탕 좋아함/);
  await swipe(page, cdp, "next");
  await expect(position(page)).toHaveText("2 / 8");

  // 넘겨 본 메모(짜장면보다 짬뽕)를 지운다 → 상세가 닫히고 주소에 note가 없다
  await detail.getByRole("button", { name: "지우기", exact: true }).click();
  await expect(detail).toHaveCount(0);
  await expect.poll(() => noteParam(page)).toBeNull();
  await expect(page.getByRole("button", { name: /짜장면보다 짬뽕/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /마라탕 좋아함/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /생일 선물은 책/ })).toBeVisible();
  await expect.poll(() => withDb(async (db) => Number((await db.query("select count(*) as n from notes where id = $1::uuid", [ids[1]])).rows[0]?.n))).toBe(0);

  // 되돌리기
  await page.getByRole("status").getByRole("button", { name: "되돌리기" }).click();
  await expect(page.getByRole("button", { name: /짜장면보다 짬뽕/ })).toBeVisible();
  await expect.poll(() => withDb(async (db) => Number((await db.query("select count(*) as n from notes where contact_id = $1::uuid", [contactId])).rows[0]?.n))).toBe(8);

  // 되돌린 뒤에는 다시 여덟 장을 넘겨 볼 수 있다
  await openNote(page, /생일 선물은 책/);
  await expect(position(page)).toHaveText(/^\d \/ 8$/);
});

test("아래 홈 막대(34px): 단추 줄이 아래 메뉴 위에 있고, 긴 메모의 끝도 단추 줄에 가리지 않는다", async ({ page }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { contactId, author } = await newPerson(page, "초롱이");
  await putSection(author, contactId, "taste", TASTE("마라탕"));
  await seedNote(author, contactId, "마라탕 좋아함, " + "긴 메모 ".repeat(150), [likes("마라탕")], 10);
  await seedNote(author, contactId, "다른 메모", [], 20);
  await page.goto(`/people/${contactId}?tab=memo`);
  const detail = await openNote(page, /마라탕 좋아함/);
  await page.evaluate(() => document.documentElement.style.setProperty("--safe-area-inset-bottom", "34px"));
  const height = await page.evaluate(() => window.innerHeight);
  const nav = (await page.locator("nav.app-tabbar").boundingBox())!;
  expect(nav.y + nav.height).toBeLessThanOrEqual(height);

  // 더해진 것이 있으면 두 줄: 맨 아래 단추도 아래 메뉴 윗면 위
  // (기억해 둘 것 찾기는 AI가 켜져 있을 때만 있다)
  for (const name of ["메모만 지우기", "같이 지우기", "고치기", "기억해 둘 것 찾기"]) {
    const button = detail.getByRole("button", { name }).first();
    if (name === "기억해 둘 것 찾기" && !(await button.count())) continue;
    const b = (await button.boundingBox())!;
    expect(b.y, name).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height, name).toBeLessThanOrEqual(nav.y);
  }
  // 긴 메모를 끝까지 내리면 마지막 줄(더해진 것 상자 안의 값)이 단추 줄 위에 닿는다
  const slide = currentOf(page);
  await slide.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const bar = (await detail.locator(".bottom-bar").boundingBox())!;
  const added = (await slide.getByText("마라탕", { exact: true }).boundingBox())!;
  expect(added.y + added.height).toBeLessThanOrEqual(bar.y);

  // 고치는 중: 취소·저장도 아래 메뉴 위
  await detail.getByRole("button", { name: "고치기", exact: true }).click();
  for (const name of ["취소", "저장"]) {
    const b = (await detail.getByRole("button", { name, exact: true }).boundingBox())!;
    expect(b.y + b.height, name).toBeLessThanOrEqual(nav.y);
  }
  await page.evaluate(() => document.documentElement.style.removeProperty("--safe-area-inset-bottom"));
});

test("마우스 기기: 양옆의 ‹ › 단추와 ←/→ 키로 앞·뒤 메모를 보고, 끝에서는 그쪽 단추가 없으며, 글을 치는 중의 화살표 키는 글 안에서만 움직이고, Esc로 목록에 돌아온다", async ({ browser }) => {
  test.skip(!DB_URL || !KEY_B64, "DATABASE_URL·DATA_ENCRYPTION_KEY가 없다");
  test.setTimeout(150_000);
  const { ctx, page } = await desktop(browser);
  try {
    await fakeOrganize(page);
    const { contactId, author } = await newPerson(page, "초롱이");
    await blockAi(author);
    const ids = await seedEight(author, contactId);
    await page.goto(`/people/${contactId}?tab=memo`);
    const detail = await openNote(page, /마라탕 좋아함/);
    const prev = detail.getByRole("button", { name: "이전 메모" });
    const next = detail.getByRole("button", { name: "다음 메모" });

    // 첫 메모: 앞 단추는 없고 다음만 있다
    await expect(position(page)).toHaveText("1 / 8");
    await expect(prev).toHaveCount(0);
    await expect(next).toBeVisible();
    // 휴대폰 열(432px) 바깥 양옆
    const column = (await currentOf(page).getByText("마라탕 좋아함", { exact: true }).boundingBox())!;
    const nb = (await next.boundingBox())!;
    expect(nb.x).toBeGreaterThan(column.x + column.width);

    await next.click();
    await expect(position(page)).toHaveText("2 / 8");
    await expect.poll(() => noteParam(page)).toBe(ids[1]);
    await expect(prev).toBeVisible();
    await prev.click();
    await expect(position(page)).toHaveText("1 / 8");

    // 키: → 다음, ← 앞
    await page.keyboard.press("ArrowRight");
    await expect(position(page)).toHaveText("2 / 8");
    await page.keyboard.press("ArrowRight");
    await expect(position(page)).toHaveText("3 / 8");
    await page.keyboard.press("ArrowLeft");
    await expect(position(page)).toHaveText("2 / 8");
    await expect.poll(() => noteParam(page)).toBe(ids[1]);
    // 맨 끝에서는 다음 단추가 없고 키도 더 가지 않는다
    for (let i = 3; i <= 8; i++) {
      await page.keyboard.press("ArrowRight");
      await expect(position(page)).toHaveText(`${i} / 8`);
    }
    await expect(next).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(position(page)).toHaveText("8 / 8");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/note-detail-desktop-end.png` });

    // 글을 치는 중: 화살표 키는 글 안에서만 움직이고, 고치는 동안은 ‹ › 단추도 없다
    await page.keyboard.press("ArrowLeft");
    await expect(position(page)).toHaveText("7 / 8");
    await detail.getByRole("button", { name: "고치기", exact: true }).click();
    const area = detail.getByRole("textbox", { name: "고치기" });
    await expect(area).toBeFocused();
    await expect(prev).toHaveCount(0);
    await expect(next).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape"); // 고치는 중의 Esc는 목록으로 나가지 않는다
    await expect(position(page)).toHaveText("7 / 8");
    await expect(detail).toBeVisible();
    await detail.getByRole("button", { name: "취소" }).click();
    await expect(prev).toBeVisible();

    // Esc: 목록으로. 마지막에 보던 메모의 줄로 포커스가 돌아온다
    await page.keyboard.press("Escape");
    await expect(detail).toHaveCount(0);
    expect(noteParam(page)).toBeNull();
    await expect(page.getByRole("button", { name: /빵은 소금빵/ })).toBeFocused();
  } finally {
    await ctx.close();
  }
});
