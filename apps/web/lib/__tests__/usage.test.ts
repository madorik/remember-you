import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePeriod } from "../period";
import { CLIENT_EVENTS, LOGIN_FAIL_CODES, SERVER_EVENTS, SOURCE_SPLIT_EVENTS, channelOf, featureLabel, isBot, loginFailCode, normalizePath, pageLabel, uaInfo } from "../usage";

test("화면 주소: 사람 id·토큰·쿼리를 지우고, 통계·API는 남기지 않는다", () => {
  assert.equal(normalizePath("/people/66e88902-1600-448b-a9e2-e17129846116/reminder?skip=a,b#picks"), "/people/:id/reminder");
  assert.equal(normalizePath("/people/66e88902-1600-448b-a9e2-e17129846116/edit/gifts"), "/people/:id/edit/:section");
  assert.equal(normalizePath("/g/2BuRMhGo"), "/g/:token");
  assert.equal(normalizePath("/r/abcDEF123_-xyz"), "/r/:token");
  assert.equal(normalizePath("/home/"), "/home");
  assert.equal(normalizePath("/"), "/");
  assert.equal(normalizePath("/admin"), null);
  assert.equal(normalizePath("/api/e"), null);
  assert.equal(pageLabel("/people/:id/reminder"), "선물 힌트(선물 고르기)");
  assert.equal(pageLabel("/gifts/parents"), "선물 가이드 · parents");
});

test("유입 경로: utm → 인앱 브라우저 → 들어온 사이트 → 직접", () => {
  const base = { url: "https://remember-you.watalabs.com/", ua: "Mozilla/5.0 (iPhone) Safari/604.1", ownHost: "remember-you.watalabs.com" };
  assert.deepEqual(channelOf({ ...base, referrer: "" }), { source: "direct", ref: null, campaign: null });
  assert.deepEqual(channelOf({ ...base, referrer: "https://www.google.com/" }), { source: "google", ref: "www.google.com", campaign: null });
  assert.equal(channelOf({ ...base, referrer: "https://m.search.naver.com/search.naver?query=x" }).source, "naver");
  assert.equal(channelOf({ ...base, referrer: "https://remember-you.watalabs.com/home" }).source, "direct");
  assert.equal(channelOf({ ...base, referrer: "", ua: "Mozilla/5.0 (iPhone) KAKAOTALK 10.4.5" }).source, "kakaotalk");
  assert.equal(channelOf({ ...base, referrer: "https://some.example.org/x" }).source, "other");
  assert.deepEqual(channelOf({ ...base, url: "https://remember-you.watalabs.com/gifts?utm_source=Insta-Ad&utm_campaign=dec 2026!", referrer: "https://l.instagram.com/" }), {
    source: "insta_ad",
    ref: "l.instagram.com",
    campaign: "dec_2026_",
  });
});

test("기기: OS와 브라우저(앱·인앱 포함)", () => {
  assert.deepEqual(uaInfo("Mozilla/5.0 (Linux; Android 14) AppleWebKit Chrome/131 Mobile Safari/537.36 ReadmeApp (android)"), { os: "android", browser: "app" });
  assert.deepEqual(uaInfo("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit Mobile/15E148 KAKAOTALK 10.4.5"), { os: "ios", browser: "kakaotalk" });
  assert.deepEqual(uaInfo("Mozilla/5.0 (Linux; Android 14; SM-S921N) SamsungBrowser/26.0 Chrome/122 Mobile Safari/537.36"), { os: "android", browser: "samsung" });
  assert.deepEqual(uaInfo("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit Version/18.0 Safari/605.1.15"), { os: "mac", browser: "safari" });
  assert.deepEqual(uaInfo("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36 Edg/131"), { os: "windows", browser: "edge" });
  assert.deepEqual(uaInfo(null), { os: "other", browser: "other" });
});

test("통계 기간: 빠른 범위·직접 고른 날·이전 같은 길이 기간", () => {
  assert.deepEqual(parsePeriod({}, "2026-11-16"), { from: "2026-11-16", to: "2026-11-16", days: 1, prevFrom: "2026-11-15", prevTo: "2026-11-15" });
  assert.deepEqual(parsePeriod({ range: "30" }, "2026-11-16"), { from: "2026-10-18", to: "2026-11-16", days: 30, prevFrom: "2026-09-18", prevTo: "2026-10-17" });
  assert.deepEqual(parsePeriod({ range: "7" }, "2026-11-16"), { from: "2026-11-10", to: "2026-11-16", days: 7, prevFrom: "2026-11-03", prevTo: "2026-11-09" });
  assert.deepEqual(parsePeriod({ range: "1" }, "2026-11-16"), { from: "2026-11-16", to: "2026-11-16", days: 1, prevFrom: "2026-11-15", prevTo: "2026-11-15" });
  assert.deepEqual(parsePeriod({ from: "2026-11-20", to: "2026-11-01" }, "2026-11-16"), { from: "2026-11-01", to: "2026-11-16", days: 16, prevFrom: "2026-10-16", prevTo: "2026-10-31" });
  assert.equal(parsePeriod({ from: "2024-01-01", to: "2026-11-16" }, "2026-11-16").days, 366);
  assert.equal(parsePeriod({ from: "bad", to: "2026-11-01" }, "2026-11-16").days, 1);
});

test("가입 앞 흐름 기록: 화면에서 보내는 이름에 들어 있고, 통계 화면에서 source별로 읽힌다", () => {
  for (const n of ["login_tap", "login_fail", "inapp_escape", "store_tap", "push_perm", "remind_ask", "update_tap"]) {
    assert.ok((CLIENT_EVENTS as readonly string[]).includes(n), n);
    assert.ok((SOURCE_SPLIT_EVENTS as readonly string[]).includes(n), n);
  }
  assert.equal(featureLabel("login_tap:google"), "로그인 단추 누름 · google");
  assert.equal(featureLabel("inapp_escape:kakaotalk"), "앱 안 브라우저 탈출(구글 로그인 막힘) · kakaotalk");
  assert.equal(featureLabel("push_perm:default"), "알림 허락 창 결과 · default");
  assert.equal(featureLabel("remind_ask:shown"), "첫 메모 뒤 알림 안내 · shown");
  assert.equal(featureLabel("remind_ask:later"), "첫 메모 뒤 알림 안내 · later");
  assert.equal(featureLabel("update_tap:ios"), "설정의 앱 업데이트 누름 · ios");
  // source가 없는 기록·다른 기능은 이름만
  assert.equal(featureLabel("store_tap"), "앱 받기 누름(아이폰 밖)");
  assert.equal(featureLabel("capture"), "말로·글로 적기");
  assert.equal(featureLabel("unknown_event"), "unknown_event");
});

test("기억해 둘 것 기록: 제안 결과·카드에서 한 일·되돌리기는 화면에서, 메모 지움은 서버에서 남기고 source별로 읽힌다", () => {
  for (const n of ["organize_result", "remember_ask", "undo_press"]) {
    assert.ok((CLIENT_EVENTS as readonly string[]).includes(n), n);
    assert.ok((SOURCE_SPLIT_EVENTS as readonly string[]).includes(n), n);
  }
  assert.ok((SERVER_EVENTS as readonly string[]).includes("note_delete"));
  assert.ok((SOURCE_SPLIT_EVENTS as readonly string[]).includes("note_delete"));
  assert.equal(featureLabel("organize_result:ok"), "기억해 둘 것 제안 결과(값 = 줄 수) · ok");
  assert.equal(featureLabel("organize_result:timeout"), "기억해 둘 것 제안 결과(값 = 줄 수) · timeout");
  assert.equal(featureLabel("remember_ask:shown"), "기억해 둘까요? 카드 · shown");
  assert.equal(featureLabel("remember_ask:skip"), "기억해 둘까요? 카드 · skip");
  assert.equal(featureLabel("undo_press:all"), "되돌리기 누름 · all");
  assert.equal(featureLabel("note_delete:with"), "메모 지움 · with");
  assert.equal(featureLabel("note_delete:only"), "메모 지움 · only");
  // source는 영문 소문자·밑줄 20자 안(서버가 그렇지 않으면 버린다)
  for (const s of ["ok", "known", "nothing", "failed", "limit", "timeout", "ai_off", "shown", "all", "some", "skip", "find", "memo", "restore", "with", "only"]) assert.match(s, /^[a-z_]{1,20}$/);
});

test("리뷰 창 기록: source가 순간_까닭이라 통계 화면에서 메모 때문인지 날수 때문인지 나눠 읽힌다", () => {
  assert.ok((CLIENT_EVENTS as readonly string[]).includes("review_ask"));
  assert.ok((SOURCE_SPLIT_EVENTS as readonly string[]).includes("review_ask"));
  assert.equal(featureLabel("review_ask:saved_memos"), "스토어 리뷰 창 띄움 · saved_memos");
  assert.equal(featureLabel("review_ask:answer_days"), "스토어 리뷰 창 띄움 · answer_days");
});

test("로봇 거르기: 라인 앱 안 브라우저(Line/13.x)는 사람이니 세고, 미리보기 수집기·검색 로봇만 뺀다", () => {
  const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
  // 사람이 여는 앱 안 브라우저
  assert.equal(isBot(`${IOS} Safari/604.1 Line/13.1.0`), false);
  assert.equal(isBot(`${IOS} KAKAOTALK 10.4.5`), false);
  assert.equal(isBot(`${IOS} Instagram 330.0.0.20.113`), false);
  assert.equal(isBot("Mozilla/5.0 (Linux; Android 14) Chrome/130.0.0.0 Mobile Safari/537.36"), false);
  assert.equal(isBot(null), false);
  // 라인의 미리보기 수집기와 그 밖의 로봇
  assert.equal(isBot("Line-Poker/1.0"), true);
  assert.equal(isBot("Linebot/2.0 (+https://help.line.me/)"), true);
  assert.equal(isBot("facebookexternalhit/1.1"), true);
  assert.equal(isBot("Googlebot/2.1 (+http://www.google.com/bot.html)"), true);
  assert.equal(isBot("kakaotalk-scrap/1.0"), true);
  assert.equal(isBot("Mozilla/5.0 HeadlessChrome/120.0"), true);
});

test("로그인 오류 코드 기록: 소셜 로그인이 붙이는 아는 코드만 남기고(긴 것은 20자 안 이름으로), 주소에 아무 글을 붙여도 other, 없으면 unknown", () => {
  for (const code of ["access_denied", "invalid_code", "state_mismatch", "email_not_found"]) assert.equal(loginFailCode(code), code);
  assert.equal(loginFailCode("unable_to_get_user_info"), "no_user_info");
  assert.equal(loginFailCode("user_cancelled_authorize"), "user_cancelled");
  assert.equal(loginFailCode("account_already_linked_to_different_user"), "linked_other_user");
  assert.equal(loginFailCode("ACCESS_DENIED"), "access_denied");
  assert.equal(loginFailCode(" invalid_code "), "invalid_code");
  assert.equal(loginFailCode("hello_world_i_am_flooding"), "other");
  assert.equal(loginFailCode("access_denied; drop table"), "other");
  assert.equal(loginFailCode("a".repeat(500)), "other");
  assert.equal(loginFailCode("constructor"), "other");
  assert.equal(loginFailCode("__proto__"), "other");
  assert.equal(loginFailCode(""), "unknown");
  assert.equal(loginFailCode(undefined), "unknown");
  assert.equal(loginFailCode(["access_denied"]), "unknown");
  // 기록 source는 영문 소문자·밑줄 20자 안(이용 기록 DB 제약): 남는 이름은 모두 그 모양이다
  for (const name of [...Object.values(LOGIN_FAIL_CODES), "other", "unknown"]) assert.match(name, /^[a-z_]{1,20}$/);
});
