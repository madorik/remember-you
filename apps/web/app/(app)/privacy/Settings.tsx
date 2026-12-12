"use client";

import { REMINDER_OFFSETS, type Locale, type ReminderOffset } from "@readme/core";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { setPreference } from "@/app/actions/account";
import { saveOffsets } from "@/app/actions/card";
import { useT } from "@/components/editors/shared";
import { isNativeApp } from "@/components/native";
import { Switch } from "@/components/ui";
import { disableWebPush, enableWebPush, readWebPushState } from "@/lib/web-push-client";

/** 서버 액션이 도는 동안 흐리게 하고 누르지 못하게 하는 단추(폼 안에서). 움직임 줄이기를 켜면 깜빡이지 않는다 */
export function PendingButton({ className = "", children }: { className?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} aria-busy={pending} className={`${className} disabled:opacity-50 motion-safe:disabled:animate-pulse`}>
      {children}
    </button>
  );
}

/** 이 브라우저가 웹 푸시를 줄 수 있나(서비스 워커·푸시·알림). 눌리는 그 자리에서 바로 알 수 있어야 해서 비동기로 확인하지 않는다 */
function webPushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function Check() {
  return (
    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/**
 * 알림 받기: 생일·기념일 알림과 명절·챙기는 날 알림 전부를 이 스위치 하나가 켜고 끈다(끄면 푸시와 기기 로컬 알림을 모두 멈춘다).
 * 바로 밑에 언제 알릴지(2주 전·1주일 전·3일 전·당일) 칩: 누르면 바로 저장되고, 알림을 끄면 숨는다.
 * 웹 브라우저(앱이 아닌 곳)에서는 같은 스위치가 브라우저 알림 허락을 묻고 구독하고(켜기), 구독을 푼다(끄기). 앱 안에서는 지금처럼 앱 푸시 길을 쓴다.
 */
export function NotificationSetting({ locale, enabled, offsets, webPushKey }: { locale: Locale; enabled: boolean; offsets: ReminderOffset[]; webPushKey: string | null }) {
  const t = useT(locale);
  const [on, setOn] = useOptimistic(enabled);
  const [, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  // 브라우저에서 알림이 막혀 있나(허락을 거절했다): 스위치는 켜지지만 브라우저 알림은 오지 않는다
  const [blocked, setBlocked] = useState(false);

  // 이미 켜 둔 사람은 열 때 이 브라우저의 상태를 한 번 본다(구독돼 있으면 서버에도 다시 저장해 둔다)
  useEffect(() => {
    if (!enabled || !webPushKey || isNativeApp()) return;
    let gone = false;
    void readWebPushState().then((state) => {
      if (!gone) setBlocked(state === "blocked");
    });
    return () => {
      gone = true;
    };
  }, [enabled, webPushKey]);

  const toggle = () => {
    const next = !on;
    setFailed(false);
    // 눌린 그 자리에서 곧바로 시작한다: 브라우저는 알림 허락을 사용자가 누른 순간에만 묻게 한다
    startTransition(async () => {
      setOn(next);
      try {
        if (webPushKey && !isNativeApp() && webPushSupported()) {
          if (next) setBlocked((await enableWebPush(webPushKey)) === "blocked");
          else {
            await disableWebPush();
            setBlocked(false);
          }
        }
        const fd = new FormData();
        fd.set("key", "push_enabled");
        fd.set("value", next ? "1" : "0");
        await setPreference(fd);
      } catch {
        setFailed(true);
      }
    });
  };

  const label = t("privacy.push");
  return (
    <div className={`border-b border-line pt-1 ${on ? "pb-3.5" : "pb-1"}`}>
      <div className="flex h-12 items-center">
        <span className="flex-1 text-[15.5px] font-semibold">{label}</span>
        <Switch checked={on} label={label} onClick={toggle} />
      </div>
      {on ? (
        <div id="reminders">
          <ReminderChips locale={locale} offsets={offsets} />
        </div>
      ) : null}
      {blocked && on ? <p className="pt-2 text-[12.5px] font-medium text-subtle">{t("privacy.webPushBlocked")}</p> : null}
      {failed ? (
        <p role="alert" className="pt-2 text-[12.5px] font-semibold text-danger">
          {t("common.error")}
        </p>
      ) : null}
    </div>
  );
}

/** 언제 알릴지(생일·기념일): 2주 전 · 1주일 전 · 3일 전 · 당일 칩. 누르면 바로 저장한다 */
function ReminderChips({ locale, offsets }: { locale: Locale; offsets: ReminderOffset[] }) {
  const t = useT(locale);
  const [value, setValue] = useState(offsets);
  const [failed, setFailed] = useState(false);

  const toggle = async (o: ReminderOffset) => {
    const before = value;
    const next = REMINDER_OFFSETS.filter((x) => (x === o ? !value.includes(o) : value.includes(x)));
    setValue(next);
    setFailed(false);
    try {
      const fd = new FormData();
      fd.set("offsets", JSON.stringify(next));
      await saveOffsets(fd);
    } catch {
      setValue(before);
      setFailed(true);
    }
  };

  return (
    <>
      <div role="group" aria-label={t("privacy.reminders")} className="flex flex-wrap gap-1.5">
        {REMINDER_OFFSETS.map((o) => {
          const picked = value.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={picked}
              onClick={() => void toggle(o)}
              className={`inline-flex h-[34px] items-center gap-1 rounded-full text-[13px] font-bold transition-colors ${picked ? "bg-violet px-[11px] text-white" : "bg-violet-pale px-3 text-violet-ink"}`}
            >
              {picked ? <Check /> : null}
              {t(`remind.${o}` as "remind.7")}
            </button>
          );
        })}
      </div>
      {failed ? (
        <p role="alert" className="pt-2 text-[12.5px] font-semibold text-danger">
          {t("common.error")}
        </p>
      ) : null}
    </>
  );
}
