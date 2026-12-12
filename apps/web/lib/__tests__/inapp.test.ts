import assert from "node:assert/strict";
import { test } from "node:test";
import { chromeIntentUrl, inAppEscape, inAppName, kakaoExternalUrl } from "../inapp";

const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const URL_NEXT = "https://remember-you.watalabs.com/login?next=%2Fhome&x=1";

test("앱 안 브라우저 이름: 카톡·인스타·페북·네이버·라인·에브리타임·다음", () => {
  assert.equal(inAppName(`${IOS} KAKAOTALK 10.4.5`), "kakaotalk");
  assert.equal(inAppName(`${ANDROID} KAKAOTALK/10.4.5 (Android)`), "kakaotalk");
  assert.equal(inAppName(`${IOS} Instagram 330.0.0.20.113 (iPhone14,5)`), "instagram");
  assert.equal(inAppName(`${ANDROID} Instagram 330.0.0.38.109`), "instagram");
  assert.equal(inAppName(`${IOS} [FBAN/FBIOS;FBAV/450.0.0]`), "facebook");
  assert.equal(inAppName(`${ANDROID} [FB_IAB/FB4A;FBAV/450.0.0]`), "facebook");
  assert.equal(inAppName(`${ANDROID} NAVER(inapp; search; 1000; 12.1.0)`), "naver");
  assert.equal(inAppName(`${IOS} Safari/604.1 Line/13.1.0`), "line");
  assert.equal(inAppName(`${ANDROID} everytimeApp/1.0`), "everytime");
  assert.equal(inAppName(`${ANDROID} DaumApps/5.4.0`), "daum");
});

test("앱 안 브라우저가 아니면 null(일반 사파리·크롬·삼성 인터넷·앱 웹뷰·빈 값)", () => {
  assert.equal(inAppName(`${IOS} Version/17.0 Safari/604.1`), null);
  assert.equal(inAppName(ANDROID), null);
  assert.equal(inAppName(`${ANDROID.replace("Chrome/130.0.0.0", "SamsungBrowser/26.0 Chrome/122")}`), null);
  assert.equal(inAppName(`${IOS} ReadmeApp (ios)`), null);
  assert.equal(inAppName("Mozilla/5.0 (X11; Linux x86_64) Inline/2 Chrome/130"), null);
  assert.equal(inAppName(""), null);
  assert.equal(inAppName(null), null);
});

test("카카오톡: 아이폰·안드로이드 모두 openExternal(지금 주소 전체를 인코딩해 넘긴다)", () => {
  const to = `kakaotalk://web/openExternal?url=${encodeURIComponent(URL_NEXT)}`;
  assert.equal(kakaoExternalUrl(URL_NEXT), to);
  assert.deepEqual(inAppEscape(`${IOS} KAKAOTALK 10.4.5`, URL_NEXT), { app: "kakaotalk", kind: "redirect", to });
  assert.deepEqual(inAppEscape(`${ANDROID} KAKAOTALK/10.4.5`, URL_NEXT), { app: "kakaotalk", kind: "redirect", to });
});

test("안드로이드의 다른 앱 안 브라우저: 크롬 intent(주소·쿼리 그대로, 못 열면 원래 주소로)", () => {
  const e = inAppEscape(`${ANDROID} Instagram 330.0.0.38.109`, URL_NEXT);
  assert.deepEqual(e, {
    app: "instagram",
    kind: "redirect",
    to: `intent://remember-you.watalabs.com/login?next=%2Fhome&x=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(URL_NEXT)};end`,
  });
  // 시작 화면(경로 /)과 # 조각
  assert.equal(chromeIntentUrl("https://remember-you.watalabs.com/#top"), `intent://remember-you.watalabs.com/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent("https://remember-you.watalabs.com/#top")};end`);
  assert.equal(chromeIntentUrl("not a url"), null);
  assert.equal(chromeIntentUrl("javascript:alert(1)"), null);
});

test("아이폰의 카톡 밖 앱 안 브라우저: 빠져나갈 주소가 없어 복사 안내", () => {
  assert.deepEqual(inAppEscape(`${IOS} Instagram 330.0.0.20.113`, URL_NEXT), { app: "instagram", kind: "copy" });
  assert.deepEqual(inAppEscape(`${IOS} [FBAN/FBIOS;FBAV/450.0.0]`, URL_NEXT), { app: "facebook", kind: "copy" });
  assert.deepEqual(inAppEscape(`${IOS} NAVER(inapp; search; 1000; 12.1.0)`, URL_NEXT), { app: "naver", kind: "copy" });
  assert.deepEqual(inAppEscape(`${IOS} Safari/604.1 Line/13.1.0`, URL_NEXT), { app: "line", kind: "copy" });
});

test("일반 브라우저면 빠져나가지 않는다", () => {
  assert.equal(inAppEscape(`${IOS} Version/17.0 Safari/604.1`, URL_NEXT), null);
  assert.equal(inAppEscape(ANDROID, URL_NEXT), null);
});
