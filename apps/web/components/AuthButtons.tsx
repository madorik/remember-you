"use client";

import type { Locale } from "@readme/core";
import { useRef, useState } from "react";
import { prepareDemo } from "@/app/actions/auth";
import { authClient } from "@/lib/auth-client";
import { inAppEscape } from "@/lib/inapp";
import { appSignIn } from "@/lib/native-auth";
import { signal } from "./beacon";
import { useT } from "./editors/shared";
import { useIsNative } from "./native";
import { copyText } from "./ShareButtons";
import { Pill } from "./ui";

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function AppleGlyph() {
  return (
    <svg aria-hidden="true" width="16" height="19" viewBox="0 0 17 20" fill="currentColor">
      <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2.1-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
    </svg>
  );
}

/**
 * 앱 안 브라우저를 빠져나가려고 주소를 바꾼 뒤: 진짜 브라우저가 열렸으면 이 화면이 가려지거나 포커스를 잃는다.
 * 잠깐(1.5초) 뒤에도 이 화면이 그대로 보이고 있으면(빠져나가지 못했다) onStay를 부른다 — '주소 복사' 줄을 보이는 데 쓴다(설정의 watchStoreOpen과 같은 방식)
 */
function watchEscape(onStay: () => void) {
  let left = false;
  const onVisibility = () => {
    if (document.visibilityState === "hidden") left = true;
  };
  const onBlur = () => {
    left = true;
  };
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onBlur);
  window.setTimeout(() => {
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("blur", onBlur);
    if (!left && document.visibilityState !== "hidden") onStay();
  }, 1500);
}

/**
 * 구글 · Apple · 데모. 앱에서는 구글·Apple을 시스템 브라우저로. 이미 데모 계정이면 demo={false}(익명 로그인을 다시 하면 실패한다).
 * 앱 안 브라우저(카카오톡·인스타그램 등)에서는 구글이 로그인을 막으므로 구글 단추를 누르면 로그인을 시작하지 않고 진짜 브라우저로 빠져나간다(lib/inapp.ts).
 * 빠져나가지 못하고 이 화면이 그대로면 1.5초 뒤 '주소 복사' 줄을 보인다.
 * 누른 뒤에만 움직인다(화면을 열 때 알아서 보내지 않는다)
 */
export function AuthButtons({ locale, next, google, apple, demo: showDemo = true, pcStart = false }: { locale: Locale; next: string; google: boolean; apple: boolean; demo?: boolean; /** 넓은 화면(lg)에서는 예전처럼 왼쪽 정렬 알약(PC 시작 화면 왼쪽 칸) */ pcStart?: boolean }) {
  const t = useT(locale);
  const native = useIsNative();
  const [busy, setBusy] = useState<null | "google" | "apple" | "demo">(null);
  const [failed, setFailed] = useState(false);
  // 아이폰의 앱 안 브라우저처럼 빠져나갈 주소가 없을 때, 구글 단추를 누른 뒤에만 나오는 '주소 복사' 줄
  const [copyRow, setCopyRow] = useState<null | "ask" | "copied">(null);
  const demoForm = useRef<HTMLFormElement>(null);
  const emptyInput = useRef<HTMLInputElement>(null);

  const social = async (provider: "google" | "apple") => {
    setBusy(provider);
    setFailed(false);
    if (native) {
      if (!(await appSignIn(provider, next))) {
        setBusy(null);
        setFailed(true);
      }
      return;
    }
    const r = await authClient.signIn.social({ provider, callbackURL: next, errorCallbackURL: `/login?next=${encodeURIComponent(next)}&failed=1` });
    if (r.error) {
      setBusy(null);
      setFailed(true);
      signal("login_fail", "request");
    }
  };

  // 단추를 누른 것을 남기고(source = google·apple), 구글은 앱 안 브라우저면 로그인을 시작하지 않고 빠져나간다. 지금 주소(?next 포함) 그대로라 진짜 브라우저에서 이어진다
  const tap = (provider: "google" | "apple") => {
    signal("login_tap", provider);
    if (provider === "google" && !native) {
      const esc = inAppEscape(navigator.userAgent, window.location.href);
      if (esc) {
        signal("inapp_escape", esc.app);
        if (esc.kind === "redirect") {
          // 열리지 않았으면(이 화면이 그대로 보이고 있으면) 주소 복사 줄로 이어 준다
          watchEscape(() => setCopyRow((row) => row ?? "ask"));
          window.location.href = esc.to;
        } else setCopyRow("ask");
        return;
      }
    }
    void social(provider);
  };

  const copyHere = async () => {
    if (await copyText(window.location.href)) setCopyRow("copied");
  };

  const demo = async () => {
    setBusy("demo");
    setFailed(false);
    const r = await authClient.signIn.anonymous();
    if (r.error) {
      setBusy(null);
      setFailed(true);
      return;
    }
    // 개발 서버의 E2E만: ?demo=empty 면 샘플 없이 온보딩부터(운영 서버는 무시한다)
    if (emptyInput.current) emptyInput.current.value = new URLSearchParams(window.location.search).get("demo") === "empty" ? "1" : "0";
    demoForm.current?.requestSubmit();
  };

  // 단추는 줄 폭을 꽉 채운 알약(세로로 쌓는다, pcStart면 넓은 화면에서만 글자만큼): 소셜은 흰 알약 + 작은 그림자, 데모는 연보라 알약(로그인 수단이 없을 때만 보라 주 단추)
  const col = pcStart ? "items-stretch lg:items-start" : "items-stretch";
  const mid = pcStart ? "text-center lg:pl-1 lg:text-left" : "text-center";
  const row = pcStart ? "justify-center lg:justify-start lg:pl-1" : "justify-center";
  const base = "inline-flex h-12 min-w-[248px] items-center justify-center gap-2.5 whitespace-nowrap rounded-full px-7 text-[15px] font-bold tracking-[-0.02em] transition-transform active:scale-[0.98] disabled:opacity-60";
  const white = `${base} bg-white text-ink shadow-soft`;
  return (
    <div className={`flex flex-col gap-2.5 ${col}`}>
      {google ? (
        <button type="button" disabled={!!busy} onClick={() => tap("google")} className={white}>
          <GoogleGlyph />
          {t("start.google")}
        </button>
      ) : null}
      {apple ? (
        <button type="button" disabled={!!busy} onClick={() => tap("apple")} className={white}>
          <AppleGlyph />
          {t("start.apple")}
        </button>
      ) : null}
      {showDemo ? (
        <>
          <button type="button" disabled={!!busy} onClick={() => void demo()} className={`${base} ${google || apple ? "bg-violet-soft text-violet-ink" : "bg-violet text-white"}`}>
            {t("start.demo")}
          </button>
          <span className={`text-[12.5px] font-medium leading-[1.3] text-subtle ${mid}`}>{t("start.demoNote")}</span>
        </>
      ) : null}
      {copyRow ? (
        <div role="status" className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 ${row}`}>
          <span className="text-[13px] font-semibold leading-[1.35] text-muted">{t("login.openSafari")}</span>
          <Pill size="sm" tone="soft" onClick={() => void copyHere()}>
            {copyRow === "copied" ? t("login.copiedShort") : t("common.copyLink")}
          </Pill>
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className={`text-[13px] font-semibold text-red ${mid}`}>
          {t("login.failed")}
        </p>
      ) : null}
      <form ref={demoForm} action={prepareDemo} hidden>
        <input type="hidden" name="next" value={next} />
        <input ref={emptyInput} type="hidden" name="empty" defaultValue="0" />
      </form>
    </div>
  );
}
