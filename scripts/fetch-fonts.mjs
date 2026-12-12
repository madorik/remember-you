// 앱 글꼴 한 벌(Pretendard Variable, SIL Open Font License 1.1)을 직접 호스팅한다.
//   · 프리텐다드 가변 글꼴의 동적 서브셋(unicode-range로 쪼갠 woff2 92조각)을 jsDelivr(orioncactus/pretendard)에서 받아 public/fonts/pretendard에 둔다
//   · 라이선스 전문(OFL.txt)도 같은 폴더에 둔다
//   · app/fonts.css(@font-face)를 만든다: 굵기 45~920 가변이라 굵기 파일을 따로 두지 않는다
// 브라우저는 화면에 나온 글자의 조각만 받는다. 빌드·개발 서버가 외부 CDN을 부르지 않고, 사용자 IP도 CDN으로 가지 않는다.
// 로고 글자 손글씨체(Wordmark Hand)는 이것과 별개라 scripts/fetch-wordmark-font.mjs가 맡는다.
//   node scripts/fetch-fonts.mjs   (글꼴을 바꿀 때만 다시 돌린다)
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const VERSION = "v1.3.9";
const BASE = `https://cdn.jsdelivr.net/gh/orioncactus/pretendard@${VERSION}`;
const CSS_URL = `${BASE}/dist/web/variable/pretendardvariable-dynamic-subset.css`;
const SLICE_DIR = `${BASE}/packages/pretendard/dist/web/variable/woff2-dynamic-subset`;
const LICENSE_URL = `${BASE}/LICENSE`;
const FAMILY = "Pretendard";
const DIR = "pretendard";

const root = resolve(import.meta.dirname, "../apps/web");
const cssPath = resolve(root, "app/fonts.css");
const outDir = resolve(root, `public/fonts/${DIR}`);

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (attempt >= 3) throw e;
    }
  }
}

const css = (await get(CSS_URL)).toString("utf8");
const faces = [];
for (const m of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
  const body = m[1];
  const slice = /subset\.(\d+)\.woff2/.exec(body)?.[1];
  const range = /unicode-range:\s*([^;]+);/.exec(body)?.[1];
  const weight = /font-weight:\s*([\d ]+);/.exec(body)?.[1]?.trim();
  if (slice === undefined || !range || !weight) continue;
  faces.push({ slice, range: range.trim(), weight });
}
if (faces.length < 80) throw new Error(`@font-face가 너무 적다: ${faces.length}`);

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// 동시에 8개씩
const jobs = [...faces];
let done = 0;
async function worker() {
  for (let face = jobs.shift(); face; face = jobs.shift()) {
    const buf = await get(`${SLICE_DIR}/PretendardVariable.subset.${face.slice}.woff2`);
    if (buf.subarray(0, 4).toString("latin1") !== "wOF2") throw new Error(`woff2 파일이 아니다: ${face.slice}`);
    writeFileSync(resolve(outDir, `${face.slice}.woff2`), buf);
    done++;
  }
}
await Promise.all(Array.from({ length: 8 }, worker));

// 라이선스 전문(OFL 1.1)
writeFileSync(resolve(outDir, "OFL.txt"), await get(LICENSE_URL));

const out = faces.map((f) => `@font-face{font-family:"${FAMILY}";font-style:normal;font-weight:${f.weight};font-display:swap;src:url(/fonts/${DIR}/${f.slice}.woff2) format("woff2");unicode-range:${f.range}}`);
writeFileSync(cssPath, `/* scripts/fetch-fonts.mjs 로 만든 파일(${FAMILY} Variable ${VERSION}, 동적 서브셋; SIL Open Font License 1.1, 전문은 public/fonts/${DIR}/OFL.txt). 손으로 고치지 않는다 */\n${out.join("\n")}\n`);
console.log(`${done}/${faces.length} files, ${out.length} faces\nwrote ${cssPath}`);
