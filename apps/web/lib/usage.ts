// 이용 기록에서 서버·화면이 같이 쓰는 것(서버 전용 아님): 기록 이름, 화면 주소 정리, 기능 이름(통계 화면용)

/**
 * 화면에서 보내는 기록. visit = 이번 방문의 첫 화면(유입 경로를 함께).
 * 가입 앞 흐름: login_tap(로그인 단추 누름, source = google·apple) · login_fail(로그인하다 오류로 돌아옴, source = 오류 이름) ·
 * inapp_escape(앱 안 브라우저라 구글 로그인이 막혀 빠져나감, source = 앱 이름) · store_tap(공개 화면의 앱 받기 단추를 아이폰 밖에서 누름, source = 어느 화면 from) ·
 * push_perm(알림 허락 창 결과, source = granted·denied·default) ·
 * remind_ask(첫 메모 뒤 '알림 받기' 안내, source = shown 띄움 · yes 알림 받기 누름 · later 나중에·닫음)
 * review_ask(스토어 리뷰 창을 띄움, source = 순간_까닭: saved 기록이 적힌 뒤·answer 답장 확인 + memos 메모를 둘 이상 저장 · days 이틀 이상 열어 봄 · both 둘 다. 예: saved_memos)
 * 메모 뒤 '이렇게 기억해 둘까요?'(내용·이름은 보내지 않고 코드와 개수만):
 *   organize_result(제안을 만들어 본 결과, source = ok·known·nothing·failed·limit·timeout·ai_off, value = 제안한 줄 수. 저장 뒤·메모 고친 뒤·'기억해 둘 것 찾기'·사람을 못 골라 저장 전에 사람을 찾아 본 때 모두)
 *   remember_ask(카드에서 한 일, source = shown 띄움[value = 줄 수] · all 모두 켜고 기억해 둠[value = 줄 수] · some 일부만 켜고 기억해 둠[value = 켠 줄 수] · skip 그냥 둘게요 · pick 직접 고를게요[사람을 못 골라 저장 전에 사람을 찾은 카드에서] · find '기억해 둘 것 찾기' 누름)
 *   undo_press(되돌리기 누름, source = all 저장 카드에서 통째로[value = 메모 수] · memo 메모 하나의 더한 것만 · restore 지운 메모 되살리기)
 */
export const CLIENT_EVENTS = ["visit", "page_view", "page_time", "gift_click", "card_share", "review_ask", "login_tap", "login_fail", "inapp_escape", "store_tap", "push_perm", "remind_ask", "organize_result", "remember_ask", "undo_press", "update_tap"] as const;

/**
 * 미리보기 수집기·검색 로봇이 연 것은 세지 않는다. 라인(LINE) 앱 안 브라우저의 UA('Line/13.x')는 사람이 연 것이니 세고,
 * 라인의 미리보기 수집기(Line-Poker·linebot)만 뺀다
 */
export function isBot(userAgent: string | null): boolean {
  return /bot|crawl|spider|slurp|facebookexternalhit|kakaotalk-scrap|scrap|preview|whatsapp|telegram|discord|line-poker|headless|lighthouse/i.test(userAgent ?? "");
}

/**
 * 로그인 오류로 돌아온 화면(/login?failed=1&error=…)의 오류 코드 중 기록에 남기는 것: 소셜 로그인(Better Auth·구글·Apple)이 실제로 붙이는 코드만.
 * 오른쪽이 기록에 남는 이름이다. 이용 기록의 source는 영문 소문자·밑줄 20자까지만 받으니(DB 제약 0018) 그보다 긴 코드는 짧은 이름으로 줄여 둔다.
 * 주소에 아무 글이나 붙여 기록을 어지럽힐 수 없게, 목록에 없으면 'other'(코드가 없으면 'unknown')로 남긴다
 */
export const LOGIN_FAIL_CODES: Readonly<Record<string, string>> = {
  // OAuth 표준 오류(구글 등 제공자가 돌려준다)
  access_denied: "access_denied",
  invalid_request: "invalid_request",
  unauthorized_client: "unauthorized_client",
  unsupported_response_type: "bad_response_type",
  invalid_scope: "invalid_scope",
  server_error: "server_error",
  temporarily_unavailable: "temp_unavailable",
  interaction_required: "interaction_required",
  login_required: "login_required",
  consent_required: "consent_required",
  account_selection_required: "account_select",
  // Apple
  user_cancelled_authorize: "user_cancelled",
  user_cancelled_login: "user_cancelled",
  // Better Auth의 로그인 마무리(callback)
  state_not_found: "state_not_found",
  state_mismatch: "state_mismatch",
  invalid_state: "invalid_state",
  please_restart_the_process: "please_restart",
  no_code: "no_code",
  oauth_provider_not_found: "provider_not_found",
  issuer_missing: "issuer_missing",
  issuer_mismatch: "issuer_mismatch",
  invalid_code: "invalid_code",
  nonce_binding_missing: "nonce_missing",
  unable_to_get_user_info: "no_user_info",
  no_callback_url: "no_callback_url",
  unable_to_link_account: "link_failed",
  email_does_not_match: "email_does_not_match",
  account_already_linked_to_different_user: "linked_other_user",
  email_not_found: "email_not_found",
  email_not_verified: "email_not_verified",
  signup_disabled: "signup_disabled",
  unable_to_create_user: "create_user_failed",
  unable_to_create_session: "session_failed",
};

/** 주소의 error 값을 기록에 남길 이름으로: 아는 코드는 정해 둔 이름으로, 모르는 것은 'other', 없으면 'unknown' */
export function loginFailCode(raw: unknown): string {
  const code = (typeof raw === "string" ? raw : "").trim().toLowerCase();
  if (!code) return "unknown";
  return Object.hasOwn(LOGIN_FAIL_CODES, code) ? LOGIN_FAIL_CODES[code]! : "other";
}

/** 서버(액션)에서 남기는 기능 기록 */
export const SERVER_EVENTS = [
  "gift_picks_view",
  "gift_reroll",
  "card_open",
  "gift_done",
  "capture",
  "me_save",
  // 가입 직후 첫 메모: 저장해서 마침(source: memo_voice·memo_text)·건너뜀
  "onboarding_done",
  "onboarding_skip",
  "person_add",
  "record_save",
  "note_add",
  // 메모 지움(source: with 같이 지우기를 켜고 · only 메모만)
  "note_delete",
  "ask_create",
  "ask_answer",
  // 내 기록을 링크로 보내고(share_create), 받은 사람이 자기 사람들에 저장한 것(share_claim)
  "share_create",
  "share_claim",
  // 메모 가져오기: 읽기 요청(import_draft)과 저장(import_save)
  "import_draft",
  "import_save",
  "favorite",
  "folder_create",
  "demo_start",
  "logout",
  "account_delete",
  "account_link",
  "app_get",
  // 폰 브라우저는 로그인·가입까지만: 폰 웹 브라우저로 로그인한 사람에게 앱 받기 화면(/app)을 보여 줌(source: ios·android)
  "web_gate",
] as const;

export type ClientEvent = (typeof CLIENT_EVENTS)[number];
export type ServerEvent = (typeof SERVER_EVENTS)[number];
export type EventName = ClientEvent | ServerEvent;

/** 통계 화면에 보일 기능 이름 */
export const FEATURE_LABEL: Record<string, string> = {
  capture: "말로·글로 적기",
  me_save: "내 기록 저장",
  // 홈의 오늘의 질문을 없애기 전 기록(지난 통계를 읽을 때만 쓴다)
  daily_answer: "오늘의 질문 답",
  daily_skip: "오늘의 질문 건너뜀",
  daily_ask: "오늘의 질문 → 물어보기",
  daily_mute: "오늘의 질문 그만 묻기",
  onboarding_done: "온보딩: 첫 메모 저장",
  onboarding_skip: "온보딩 건너뜀",
  person_add: "사람 더하기",
  record_save: "사람 기록 저장",
  note_add: "메모",
  ask_create: "물어보기 링크 만들기",
  ask_answer: "물어보기에 답함",
  share_create: "내 기록 링크 만듦",
  share_claim: "받은 기록 저장",
  import_draft: "메모 가져오기 읽음",
  import_save: "메모 가져오기 저장",
  favorite: "즐겨찾기",
  folder_create: "폴더 만들기",
  demo_start: "데모로 둘러보기",
  logout: "로그아웃",
  account_delete: "계정 삭제",
  gift_picks_view: "선물 추천 봄",
  gift_reroll: "선물 다시 고르기",
  gift_click: "쿠팡 링크 누름",
  card_share: "가족에게 카드 보냄",
  card_open: "가족 카드 열림",
  gift_done: "선물 완료",
  app_get: "앱 받기 누름",
  web_gate: "웹 → 앱 받기 안내 봄",
  review_ask: "스토어 리뷰 창 띄움",
  // 아래 열 가지는 source별로 나눠 보인다(featureLabel)
  login_tap: "로그인 단추 누름",
  login_fail: "로그인 오류로 돌아옴",
  inapp_escape: "앱 안 브라우저 탈출(구글 로그인 막힘)",
  store_tap: "앱 받기 누름(아이폰 밖)",
  push_perm: "알림 허락 창 결과",
  remind_ask: "첫 메모 뒤 알림 안내",
  organize_result: "기억해 둘 것 제안 결과(값 = 줄 수)",
  remember_ask: "기억해 둘까요? 카드",
  undo_press: "되돌리기 누름",
  note_delete: "메모 지움",
  update_tap: "설정의 앱 업데이트 누름",
};

/** 기능 이름에 source를 붙여 나눠 세는 기록(통계 화면의 기능 탭이 '이름:source'로 읽는다) */
export const SOURCE_SPLIT_EVENTS = ["review_ask", "login_tap", "login_fail", "inapp_escape", "store_tap", "push_perm", "remind_ask", "organize_result", "remember_ask", "undo_press", "note_delete", "update_tap"] as const;

/** 통계 화면의 기능 이름: '이름' 또는 '이름:source' → 한국어 이름(· source) */
export function featureLabel(key: string): string {
  const i = key.indexOf(":");
  if (i < 0) return FEATURE_LABEL[key] ?? key;
  const name = key.slice(0, i);
  return `${FEATURE_LABEL[name] ?? name} · ${key.slice(i + 1)}`;
}

/** 화면 이름(통계 화면용). 주소 모양 → 이름 */
export const PAGE_LABEL: Record<string, string> = {
  "/": "시작",
  "/login": "로그인",
  "/home": "챙길 날(홈)",
  "/calendar": "달력",
  "/people": "사람들",
  "/people/new": "사람 더하기",
  "/people/:id": "사람",
  "/people/:id/edit": "사람 기록 고치기",
  "/people/:id/edit/:section": "사람 기록 항목",
  "/people/:id/profile": "사람 이름·얼굴",
  "/people/:id/reminder": "선물 힌트(선물 고르기)",
  "/people/folder/:id": "폴더",
  "/me": "나",
  "/me/edit": "내 기록 고치기",
  "/privacy": "설정",
  "/request": "물어보기",
  "/voice": "말로·글로 적기",
  "/plan/gift": "같이 고르기 · 선물",
  "/plan/menu": "같이 고르기 · 메뉴",
  "/onboarding": "온보딩 · 첫 메모",
  "/app": "앱 받기 안내(웹)",
  "/r/:token": "물어보기에 답하기",
  "/g/:token": "가족 카드",
  "/gifts": "선물 가이드",
  "/terms": "이용약관",
  "/privacy-policy": "개인정보 처리방침",
};

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** 화면 주소에서 사람 id·토큰·쿼리를 지운 모양. 통계에 남기지 않을 곳(/admin·/api)은 null */
export function normalizePath(pathname: string): string | null {
  let p = (pathname.split(/[?#]/)[0] ?? "/").replace(/\/+$/, "") || "/";
  if (/^\/(admin|api|_next|_vercel)(\/|$)/.test(p)) return null;
  p = p.replace(UUID, ":id");
  p = p.replace(/^\/(r|g)\/[^/]+/, "/$1/:token");
  p = p.replace(/^\/people\/:id\/edit\/[a-z]+$/, "/people/:id/edit/:section");
  p = p.slice(0, 80);
  return /^\/[A-Za-z0-9:/._-]{0,80}$/.test(p) ? p : null;
}

/** 화면 이름(없으면 주소 모양 그대로). 선물 가이드 하위는 묶는다 */
export function pageLabel(path: string): string {
  if (PAGE_LABEL[path]) return PAGE_LABEL[path]!;
  if (path.startsWith("/gifts/")) return `선물 가이드 · ${path.slice(7)}`;
  return path;
}

// ── 유입 경로·기기 ─────────────────────────────────────────

/** 유입 이름(통계 화면용) */
export const CHANNEL_LABEL: Record<string, string> = {
  direct: "직접(주소 입력·북마크·앱)",
  google: "구글 검색",
  naver: "네이버",
  daum: "다음·카카오 검색",
  bing: "빙",
  kakaotalk: "카카오톡",
  instagram: "인스타그램",
  facebook: "페이스북",
  threads: "스레드",
  x: "X(트위터)",
  youtube: "유튜브",
  band: "밴드",
  blog: "블로그",
  coupang: "쿠팡",
  other: "그 밖의 사이트",
};

const HOST_CHANNEL: [RegExp, string][] = [
  [/(^|\.)google\./, "google"],
  [/(^|\.)naver\.(com|me)$|(^|\.)naver\.net$/, "naver"],
  [/(^|\.)daum\.net$|(^|\.)kakao\.com$/, "daum"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "facebook"],
  [/(^|\.)threads\.(net|com)$/, "threads"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "x"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"],
  [/(^|\.)band\.us$/, "band"],
  [/(^|\.)(tistory\.com|blog\.me|brunch\.co\.kr|medium\.com|velog\.io)$/, "blog"],
  [/(^|\.)coupang\.com$/, "coupang"],
];

/** 어디서 왔는지: utm_source가 있으면 그것, 인앱 브라우저(카톡·인스타·페북)면 그 앱, 아니면 들어온 사이트, 없으면 직접 */
export function channelOf(opts: { referrer: string; url: string; ua: string; ownHost: string }): { source: string; ref: string | null; campaign: string | null } {
  let utmSource: string | null = null;
  let campaign: string | null = null;
  try {
    const u = new URL(opts.url);
    utmSource = u.searchParams.get("utm_source");
    campaign = u.searchParams.get("utm_campaign");
  } catch {
    /* 주소를 못 읽으면 없이 */
  }
  let ref: string | null = null;
  try {
    const host = opts.referrer ? new URL(opts.referrer).hostname.toLowerCase() : "";
    if (host && host !== opts.ownHost) ref = host.slice(0, 80);
  } catch {
    /* 잘못된 referrer */
  }
  const clean = (v: string | null, max: number, re: RegExp) => (v ? v.toLowerCase().replace(re, "_").slice(0, max) || null : null);
  const utm = clean(utmSource, 20, /[^a-z_]/g);
  const camp = campaign ? campaign.replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 60) || null : null;
  if (utm) return { source: utm, ref, campaign: camp };
  if (/KAKAOTALK/i.test(opts.ua)) return { source: "kakaotalk", ref, campaign: camp };
  if (/Instagram/i.test(opts.ua)) return { source: "instagram", ref, campaign: camp };
  if (/FBAN|FBAV/i.test(opts.ua)) return { source: "facebook", ref, campaign: camp };
  if (/NAVER\(inapp/i.test(opts.ua)) return { source: "naver", ref, campaign: camp };
  if (!ref) return { source: "direct", ref: null, campaign: camp };
  const hit = HOST_CHANNEL.find(([re]) => re.test(ref!));
  return { source: hit ? hit[1] : "other", ref, campaign: camp };
}

/** 기기 OS·브라우저(인앱 포함). 앱 웹뷰는 browser = app */
export function uaInfo(ua: string | null): { os: "ios" | "android" | "windows" | "mac" | "linux" | "other"; browser: string } {
  const s = ua ?? "";
  const os = /iPhone|iPad|iPod/.test(s) ? "ios" : /Android/.test(s) ? "android" : /Windows/.test(s) ? "windows" : /Macintosh|Mac OS X/.test(s) ? "mac" : /Linux/.test(s) ? "linux" : "other";
  const browser = /ReadmeApp/.test(s)
    ? "app"
    : /KAKAOTALK/i.test(s)
      ? "kakaotalk"
      : /Instagram/i.test(s)
        ? "instagram"
        : /FBAN|FBAV/.test(s)
          ? "facebook"
          : /NAVER\(inapp/i.test(s)
            ? "naver_app"
            : /SamsungBrowser/.test(s)
              ? "samsung"
              : /Whale/.test(s)
                ? "whale"
                : /Edg\//.test(s)
                  ? "edge"
                  : /Firefox|FxiOS/.test(s)
                    ? "firefox"
                    : /CriOS|Chrome\//.test(s)
                      ? "chrome"
                      : /Safari\//.test(s)
                        ? "safari"
                        : "other";
  return { os, browser };
}

export const BROWSER_LABEL: Record<string, string> = {
  app: "기억해유 앱",
  kakaotalk: "카카오톡 안",
  instagram: "인스타그램 안",
  facebook: "페이스북 안",
  naver_app: "네이버 앱 안",
  samsung: "삼성 인터넷",
  whale: "웨일",
  edge: "엣지",
  firefox: "파이어폭스",
  chrome: "크롬",
  safari: "사파리",
  other: "그 밖",
};
