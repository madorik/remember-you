import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { lunarToSolar } from "@readme/core";

// 검색·AI 답변용 공개 화면: 시작 화면의 자주 묻는 질문·선물 가이드 링크, 가이드의 업데이트 날짜·글 구조화 데이터, 사이트맵 수정일.
// 로그인 없이 보는 화면이라 서로 이어진 흐름이 없다(단독으로 돌려도 된다)

type Ld = { "@type": string; [k: string]: unknown };

async function ldOf(page: import("@playwright/test").Page): Promise<Ld[]> {
  const raw = await page.locator('script[type="application/ld+json"]').allTextContents();
  return raw.flatMap((s) => [JSON.parse(s)].flat() as Ld[]);
}

test("시작 화면: 자주 묻는 질문(접힌 답도 HTML에 있다)과 선물 가이드 링크, 질문과 같은 글의 FAQPage", async ({ page }) => {
  await page.goto("/");
  const faq = page.getByRole("region", { name: "자주 묻는 질문" });
  await expect(faq).toBeVisible();
  const questions = faq.locator("summary");
  expect(await questions.count()).toBeGreaterThanOrEqual(5);
  // 접혀 있어도 답은 DOM에 있고, 눌러서 펼치면 보인다
  const first = faq.locator("details").first();
  await expect(first.locator("p")).toBeHidden();
  await questions.first().click();
  await expect(first.locator("p")).toBeVisible();
  // 아직 공개 전인 안드로이드 앱은 '준비 중'으로만 적고, 스토어 이름은 쓰지 않는다(웹은 컴퓨터·태블릿에서 쓸 수 있다고만 한다)
  await expect(faq).not.toContainText(/Google Play|구글 플레이|Android 앱을 받/);
  await expect(faq.getByText(/안드로이드 앱은 준비 중/)).toHaveCount(1);
  // 낡은 사실(앱 잠금·Face ID·언어 바꾸기)은 없다
  await expect(faq).not.toContainText(/Face ID|앱 잠금|언어를 바꿀/);

  // 선물 가이드로 이어지는 안쪽 길
  const guides = page.getByRole("navigation", { name: "선물 가이드" });
  await expect(guides.getByRole("link", { name: "부모님 선물" })).toHaveAttribute("href", "/gifts/parents");
  await expect(guides.getByRole("link", { name: "모아 보기" })).toHaveAttribute("href", "/gifts");

  // 구조화 데이터: 눈에 보이는 질문과 같은 글, 앱의 설치 주소와 수정일
  const ld = await ldOf(page);
  const faqLd = ld.find((x) => x["@type"] === "FAQPage") as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] } | undefined;
  expect(faqLd).toBeTruthy();
  const shown = await questions.allTextContents();
  expect(faqLd!.mainEntity.map((q) => q.name)).toEqual(shown.map((s) => s.trim()));
  const answers = await faq.locator("details p").allTextContents();
  expect(faqLd!.mainEntity.map((q) => q.acceptedAnswer.text)).toEqual(answers.map((s) => s.trim()));
  const app = ld.find((x) => x["@type"] === "MobileApplication");
  expect(String(app?.installUrl)).toMatch(/^https:\/\/apps\.apple\.com\//);
  expect(String(app?.dateModified)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test("앱 안(UA에 ReadmeApp)에서는 로그인 화면 하나로 두고 질문·가이드 링크·그 구조화 데이터를 내지 않는다", async ({ browser }) => {
  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ReadmeApp (ios)" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /컨닝페이퍼/ }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "자주 묻는 질문" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "선물 가이드" })).toHaveCount(0);
  expect((await ldOf(page)).some((x) => x["@type"] === "FAQPage")).toBe(false);
  await ctx.close();
});

test("선물 가이드: 업데이트 날짜가 보이고, 글 구조화 데이터에 작성·수정일이 있다", async ({ page }) => {
  await page.goto("/gifts/parents");
  const time = page.locator("time[datetime]").first();
  await expect(time).toHaveText(/^\d{4}년 \d{1,2}월 \d{1,2}일 업데이트$/);
  const modified = await time.getAttribute("datetime");
  const ld = await ldOf(page);
  const article = ld.find((x) => x["@type"] === "Article");
  expect(article).toBeTruthy();
  expect(article!.dateModified).toBe(modified);
  expect(String(article!.datePublished)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(String(article!.datePublished) <= String(article!.dateModified)).toBe(true);
  expect((article!.author as { name: string }).name).toBeTruthy();
  // 예전 구조화 데이터와 질문 칸은 그대로
  expect(ld.map((x) => x["@type"])).toEqual(expect.arrayContaining(["BreadcrumbList", "ItemList", "FAQPage"]));
  await expect(page.getByRole("region", { name: "자주 묻는 질문" }).locator("summary").first()).toBeVisible();
});

test("사이트맵: 수정일이 실제 내용을 고친 날이고, 가이드 허브·시작 화면도 들어 있다", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const entries = [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map((m) => ({ loc: m[1]!, lastmod: m[2]! }));
  expect(entries.length).toBeGreaterThanOrEqual(10);
  for (const e of entries) expect(e.lastmod).toMatch(/^\d{4}-\d{2}-\d{2}/);
  const byPath = (p: string) => entries.find((e) => new URL(e.loc).pathname === p);
  expect(byPath("/")).toBeTruthy();
  expect(byPath("/gifts")).toBeTruthy();
  // 가이드 수정일은 처음 낸 날(2026-11-16)에 묶여 있지 않다
  expect(byPath("/gifts/parents")!.lastmod > "2026-11-16").toBe(true);
});

test("IndexNow 키 파일은 로그인 없이 열리고 키와 같은 글이다(로그인해야 보이는 화면은 여전히 막힌다)", async ({ request }) => {
  const key = readFileSync(new URL("../../../scripts/indexnow.mjs", import.meta.url), "utf8").match(/const KEY = "([0-9a-f]{32})"/)?.[1];
  expect(key).toBeTruthy();
  const res = await request.get(`/${key}.txt`, { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect((await res.text()).trim()).toBe(key);
  // 로그인해야 보이는 화면은 그대로 시작 화면으로
  expect((await request.get("/home", { maxRedirects: 0 })).status()).toBe(307);
});

const APP_STORE = "https://apps.apple.com/kr/app/id6834970170";

test("시작 화면: '기억해유 앱' 제목, '기억해유' H1, App Store 단추(/get?from=seo_landing), 스마트 배너 메타, iOS 앱·조직 구조화 데이터", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/^기억해유 앱 - 소울메이트 컨닝페이퍼/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /^기억해유 앱은 .*음력 포함.*무료 iPhone 앱/);
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toContainText("기억해유");
  await expect(h1).not.toContainText("기억해유 앱");
  await expect(h1).toContainText("소울메이트 컨닝페이퍼");
  // 첫 화면 제목이 투명에서 시작하지 않는다(LCP)
  expect(await h1.evaluate((el) => getComputedStyle(el).animationName)).not.toMatch(/hero-rise/);
  // iPhone(기본 장치): App Store 단추. 눌러서 /get?from=seo_landing으로 간다(주소는 스토어 주소)
  const pill = page.getByRole("link", { name: "App Store에서 받기" }).first();
  await expect(pill).toHaveAttribute("href", APP_STORE);
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute("content", "app-id=6834970170");
  const getRes = await request.get("/get?from=seo_landing", { maxRedirects: 0, headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1" } });
  expect(getRes.status()).toBeGreaterThanOrEqual(300);
  expect(getRes.headers()["location"]).toContain("apps.apple.com");

  const ld = await ldOf(page);
  const app = ld.find((x) => x["@type"] === "MobileApplication")!;
  expect(app.operatingSystem).toBe("iOS");
  expect(String(app.alternateName)).toContain("기억해유 앱");
  const org = ld.find((x) => x["@type"] === "Organization") as { sameAs: string[] } | undefined;
  expect(org).toBeTruthy();
  expect(org!.sameAs).toEqual(expect.arrayContaining([APP_STORE, "https://watalabs.com"]));
  // 음력 생일 가이드로 이어지는 안쪽 길
  await expect(page.getByRole("navigation", { name: "음력 생일 가이드" }).getByRole("link")).toHaveAttribute("href", "/lunar-birthday");
});

test("시작 화면: 안드로이드 브라우저에는 App Store 단추를 보이지 않는다(스마트 배너 메타는 iOS 전용이라 그대로)", async ({ browser }) => {
  const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("기억해유");
  await expect(page.getByRole("link", { name: "App Store에서 받기" })).toHaveCount(0);
  await ctx.close();
});

test("음력 생일 가이드(/lunar-birthday): 로그인 없이 열리고, 제목·정규 주소·구조화 데이터·변환표가 라이브러리와 같다", async ({ page, request }) => {
  const res = await request.get("/lunar-birthday", { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()["x-robots-tag"]).toBeUndefined();
  await page.goto("/lunar-birthday");
  await expect(page).toHaveTitle(/^2027년 음력 생일 양력 변환표.*\| 기억해유 앱$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/음력 생일, 해마다\s*양력으로 며칠일까요\?/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/lunar-birthday$/);
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute("content", "app-id=6834970170");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og-v3\.png/);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
  // 쿠팡 링크는 없다(상품 가이드가 아니다)
  expect(await page.locator('a[href*="coupang.com"]').count()).toBe(0);

  // 구조화 데이터: 이동 경로·글·FAQ, 눈에 보이는 질문·답과 같은 글
  const ld = await ldOf(page);
  expect(ld.map((x) => x["@type"])).toEqual(expect.arrayContaining(["BreadcrumbList", "Article", "FAQPage"]));
  const article = ld.find((x) => x["@type"] === "Article")!;
  expect(String(article.dateModified)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(article.image).toBeTruthy();
  const faq = page.getByRole("region", { name: "자주 묻는 질문" });
  const faqLd = ld.find((x) => x["@type"] === "FAQPage") as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
  expect(faqLd.mainEntity.length).toBeGreaterThanOrEqual(5);
  expect(faqLd.mainEntity.map((q) => q.name)).toEqual((await faq.locator("summary").allTextContents()).map((s) => s.trim()));
  expect(faqLd.mainEntity.map((q) => q.acceptedAnswer.text)).toEqual((await faq.locator("details p").allTextContents()).map((s) => s.trim()));

  // 변환표(첫 번째 표): 2027년 음력 1~12월의 1일·15일이 라이브러리 계산과 같다
  const table = page.getByRole("table", { name: /음력 월별 1일·15일·마지막 날/ });
  const rows = table.locator("tbody tr");
  expect(await rows.count()).toBe(12);
  const dow = ["일", "월", "화", "수", "목", "금", "토"];
  for (let m = 1; m <= 12; m++) {
    const first = lunarToSolar(2027, m, 1, false)!;
    const mid = lunarToSolar(2027, m, 15, false)!;
    const cells = await rows.nth(m - 1).locator("td").allTextContents();
    const fmt = (s: { y: number; m: number; d: number }) => `${s.m}월 ${s.d}일(${dow[new Date(Date.UTC(s.y, s.m - 1, s.d)).getUTCDay()]})`;
    expect(cells[0]).toContain(fmt(first));
    expect(cells[1]).toContain(fmt(mid));
  }
  // 설날 2월 7일(일), 추석 9월 15일(수)
  await expect(rows.nth(0).locator("td").first()).toContainText("2월 7일(일)");
  await expect(rows.nth(7).locator("td").nth(1)).toContainText("9월 15일(수)");
  await expect(rows.nth(0)).toContainText("설날");
  await expect(rows.nth(7)).toContainText("추석");
});

test("음력 생일 변환기: 음력 → 양력(기본값 2027 음력 8월 15일), 윤달 없는 해는 윤달을 못 누르고, 29일까지인 달에 30일을 두고 옮기면 29일로", async ({ page }) => {
  await page.goto("/lunar-birthday");
  const out = page.locator("output").first();
  await expect(out).toContainText("2027년 9월 15일");
  await expect(out).toContainText("수요일");
  // 2028 음력 5월에는 윤달이 있다(화면이 살아나기 전에 고르면 무시되니 결과가 바뀔 때까지 다시 고른다)
  await expect(async () => {
    await page.getByLabel("음력 연도").selectOption("2028");
    await page.getByLabel("음력 월").selectOption("5");
    await expect(out).toContainText("음력 2028년 5월", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  const leap = page.getByRole("button", { name: /윤달/ });
  await expect(leap).toBeEnabled();
  const want = lunarToSolar(2028, 5, 15, true)!;
  await leap.click();
  await expect(leap).toHaveAttribute("aria-pressed", "true");
  await expect(out).toContainText(`${want.y}년 ${want.m}월 ${want.d}일`);
  // 2027에는 윤달이 없다
  await page.getByLabel("음력 연도").selectOption("2027");
  await expect(page.getByRole("button", { name: /윤달 없음/ })).toBeDisabled();
  // 2027 음력 3월은 29일까지: 일 칸에 30일이 없고, 30일을 고른 채 옮겨 와도 29일로 계산한다
  await page.getByLabel("음력 월").selectOption("2");
  await page.getByLabel("음력 일").selectOption("30");
  await page.getByLabel("음력 월").selectOption("3");
  await expect(page.getByLabel("음력 일").locator("option")).toHaveCount(29);
  const c = lunarToSolar(2027, 3, 29, false)!;
  await expect(out).toContainText(`양력 ${c.y}년 ${c.m}월 ${c.d}일`);
});

test("robots·sitemap·llms.txt: 새 가이드가 열려 있고, 법적 페이지는 정규 주소·고유 제목, 앱 키워드가 llms.txt에 있다", async ({ page, request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Allow: /lunar-birthday");
  expect(robots).toContain("Disallow: /privacy$");
  expect(robots).not.toMatch(/Disallow: \/privacy\s*$/m);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/lunar-birthday");
  const llms = await (await request.get("/llms.txt")).text();
  expect(llms).toContain("# 기억해유 앱");
  expect(llms).toContain("/lunar-birthday");
  expect(llms).toContain("와타랩스");
  expect(llms).not.toMatch(/Face ID|앱 잠금|안드로이드 앱 · 웹/);

  for (const [path, title] of [["/terms", "이용약관 | 기억해유 앱"], ["/privacy-policy", "개인정보 처리방침 | 기억해유 앱"], ["/support", "고객 지원 | 기억해유 앱"]] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path}$`));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{20,}/);
  }
});

test("모르는 주소는 진짜 404(로그인 안 한 사람에게도), 로그인해야 보이는 화면은 시작 화면으로", async ({ request }) => {
  expect((await request.get("/this-page-does-not-exist", { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.get("/Gifts", { maxRedirects: 0 })).status()).toBe(404);
  for (const p of ["/home", "/people", "/me", "/voice", "/import"]) {
    const r = await request.get(p, { maxRedirects: 0 });
    expect(r.status(), p).toBe(307);
    expect(r.headers()["location"], p).toContain("/?next=");
  }
});
