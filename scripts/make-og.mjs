// 링크 미리보기 그림(카카오톡·문자·메신저·검색 결과 공유)을 만든다: scripts/og/og.html → apps/web/public/og-v3.png (1200×630).
//   node scripts/make-og.mjs
// apps/web의 Playwright 크로미엄으로 그린다. 글꼴(Pretendard 조각·로고 손글씨)·캐릭터 그림은 저장소 안 파일을 작은 정적 서버로 내보내 쓴다(인터넷 필요 없음).
// 그림을 바꾸면 파일 이름도 올린다(og-v3 → og-v4): 카카오톡이 같은 주소의 그림을 오래 기억한다. apps/web/lib/og.ts의 OG_IMAGE·proxy.ts의 matcher와 같이 고친다.
// (예전 og-v2.png는 apps/mobile/scripts/make-assets.mjs가 만들던 크림·망고 디자인. 이미 만들어진 링크 미리보기가 가져갈 수 있어 파일은 그대로 둔다)
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, extname, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const web = resolve(root, "apps/web");
const out = process.argv[2] ?? resolve(web, "public/og-v3.png");
const { chromium } = createRequire(resolve(web, "package.json"))("@playwright/test");

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  // 글꼴 css는 app/ 안에 있고 그림·글꼴 파일은 public/ 안에 있다
  const file = path === "/" ? resolve(root, "scripts/og/og.html") : path === "/fonts.css" ? resolve(web, "app/fonts.css") : path === "/wordmark.css" ? resolve(web, "app/wordmark.css") : resolve(web, "public", `.${path}`);
  try {
    if (!file.startsWith(web) && !file.startsWith(resolve(root, "scripts/og"))) throw new Error("out of root");
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const { port } = server.address();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/`);
await page.evaluate(() => document.fonts.ready);
// 캐릭터 그림이 다 받아질 때까지
await page.waitForFunction(() => getComputedStyle(document.querySelector(".mascot")).backgroundImage !== "none");
await page.waitForTimeout(400);
await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
await browser.close();
server.close();
console.log("wrote", out);
