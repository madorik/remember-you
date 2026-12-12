// 앱 안 브라우저(카카오톡·인스타그램 같은 앱이 링크를 여는 웹뷰)에서는 구글이 로그인을 막는다(403 disallowed_useragent).
// 어느 앱 안인지 알아보고, 진짜 브라우저로 빠져나가는 길을 정하는 순수 함수(서버 코드 없음, 시험에서 바로 돌린다)

export type InAppName = "kakaotalk" | "instagram" | "facebook" | "naver" | "line" | "everytime" | "daum";

/** 기록 source로 그대로 쓰는 이름(영문 소문자·밑줄) → 이 앱 안 브라우저를 알아보는 UA 조각. 위에서부터 먼저 맞는 것 */
const IN_APP: [InAppName, RegExp][] = [
  ["kakaotalk", /KAKAOTALK/i],
  ["instagram", /Instagram/i],
  ["facebook", /FBAN|FBAV|FB_IAB/],
  ["naver", /NAVER\(inapp/i],
  ["line", /\bLine\/\d/],
  ["everytime", /everytime/i],
  ["daum", /DaumApps/i],
];

/** 구글 로그인이 막히는 앱 안 브라우저면 그 이름, 아니면 null */
export function inAppName(ua: string | null | undefined): InAppName | null {
  const s = ua ?? "";
  return IN_APP.find(([, re]) => re.test(s))?.[0] ?? null;
}

/** 안드로이드 크롬으로 같은 주소를 여는 intent 주소(# 뒤 조각은 intent 문법과 겹쳐 뺀다. 크롬이 없으면 browser_fallback_url로) */
export function chromeIntentUrl(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}

/** 카카오톡 안에서 기본 브라우저로 여는 주소(아이폰·안드로이드 모두 됨) */
export function kakaoExternalUrl(url: string): string {
  return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
}

export type InAppEscape =
  /** to 주소로 이동하면 진짜 브라우저로 열린다 */
  | { app: InAppName; kind: "redirect"; to: string }
  /** 빠져나갈 주소가 없다(아이폰의 카카오톡 밖 앱): 주소를 복사해 사파리에서 열게 안내한다 */
  | { app: InAppName; kind: "copy" };

/**
 * 구글 단추를 눌렀을 때 앱 안 브라우저면 어떻게 빠져나갈지(앱 안 브라우저가 아니면 null = 그대로 로그인).
 * url은 지금 주소 전체(?next=… 포함)라서 진짜 브라우저에서 이어서 한다
 */
export function inAppEscape(ua: string | null | undefined, url: string): InAppEscape | null {
  const app = inAppName(ua);
  if (!app) return null;
  if (app === "kakaotalk") return { app, kind: "redirect", to: kakaoExternalUrl(url) };
  if (/Android/.test(ua ?? "")) {
    const to = chromeIntentUrl(url);
    if (to) return { app, kind: "redirect", to };
  }
  return { app, kind: "copy" };
}
