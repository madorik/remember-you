"use client";

import type { Locale } from "@readme/core";
import { useEffect, useRef, useState } from "react";
import { setPreference } from "@/app/actions/account";
import { WELCOME_MS } from "@/app/(app)/people/[id]/WelcomeToast";
import { signal } from "@/components/beacon";
import { useT } from "@/components/editors/shared";
import { askRemindAlerts, isNativeApp, remindAlertsAskable } from "@/components/native";
import { Sheet } from "@/components/Sheet";
import { Pill } from "@/components/ui";
import { clearRemindPending, holdForRemindAsk, markRemindAskShown, peekRemindPending, remindAskShown, type RemindLine } from "@/lib/remind-ask";
import { enableWebPush, webPushSupported } from "@/lib/web-push-client";

/** 화면이 막 열린 직후 바로 뜨면 놀라니 조금 있다 띄운다 */
const SETTLE_MS = 600;

/** 이 브라우저에서 알림을 아직 안 물어봤고 받을 수 있나(키가 없거나, 아이폰 사파리처럼 홈 화면 앱이 아니면 웹 푸시가 없거나, 이미 허락·거절했으면 아니다) */
function webAskable(webPushKey: string | null): boolean {
  return !!webPushKey && webPushSupported() && Notification.permission === "default";
}

/**
 * 첫 메모를 저장하고 그 사람 화면에 왔을 때 한 번 뜨는 작은 아래 시트: "엄마 생일 7일 전에 알려 드릴까요?" · [나중에] [알림 받기].
 * 날을 짚을 수 없으면(방금 메모에서 날이 안 나왔다) "챙길 날 다가오면 알려 드릴까요?".
 * '알림 받기'는 설정의 '알림 받기' 스위치와 같은 것을 켠다(같은 서버 동작 setPreference의 push_enabled, 웹은 설정과 같은 enableWebPush, 앱은 OS 푸시·로컬 알림 허락). 알림 시점(1주일 전·당일)은 가입할 때 기본값 그대로다.
 *
 * 띄우는 때: 첫 메모를 저장한 화면이 남긴 표시(lib/remind-ask)가 이 사람을 가리키고, 이 기기에서 아직 한 번도 안 띄웠고, 알림을 켜 둔 사람(설정에서 끈 사람은 묻지 않는다)이고,
 * OS·브라우저 허락을 아직 안 물어본 기기일 때만. 허락·거절한 뒤나 알림을 못 쓰는 기기(웹 푸시를 못 주는 브라우저 등)는 아무것도 하지 않는다.
 * '한 번뿐'은 기기 저장소(localStorage)에 적는다: 알림 허락 자체가 기기·브라우저마다 따로라 기기에 맞춘다. 띄우는 순간 적어 앱을 그냥 닫아도 다시 뜨지 않는다.
 * 보이지 않을 때는 아무것도 그리지 않는다
 */
export function RemindAsk({ locale, contactId, line, pushEnabled, webPushKey }: { locale: Locale; contactId: string; line: RemindLine | null; pushEnabled: boolean; webPushKey: string | null }) {
  const t = useT(locale);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // 답을 한 번만 기록한다(알림 받기 → 시트 닫힘이 나중에로도 세어지지 않게)
  const answered = useRef(false);

  useEffect(() => {
    let gone = false;
    let timer: number | undefined;
    const pending = peekRemindPending(contactId);
    if (!pending) return;
    void (async () => {
      const ok = pushEnabled && !remindAskShown() && (isNativeApp() ? await remindAlertsAskable() : webAskable(webPushKey));
      // 개발 모드의 이중 실행이 표시를 먼저 지우지 않게, 끝까지 살아 있는 실행만 이어 간다
      if (gone) return;
      // 물어보지 않기로 정했으면(알림을 끈 사람·이미 물어본 기기·알림을 못 쓰는 기기) 표시를 지운다
      if (!ok) {
        clearRemindPending();
        return;
      }
      // 온보딩이면 사람 화면의 환영 알림이 지나간 뒤에(같은 자리를 쓴다). 표시는 시트가 실제로 뜰 때 지운다:
      // 기다리는 사이에 이 화면을 떠나면 표시가 남아 다음에 이 사람 화면에 왔을 때 물어보고, 그동안 스토어 리뷰 부탁은 표시가 살아 있어 비켜 간다
      timer = window.setTimeout(() => {
        clearRemindPending();
        holdForRemindAsk(); // 떴다: 스토어 리뷰 부탁은 이번 화면에서 비켜 간다
        markRemindAskShown();
        signal("remind_ask", "shown");
        setOpen(true);
      }, pending.welcome ? WELCOME_MS + 500 : SETTLE_MS);
    })();
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, [contactId, pushEnabled, webPushKey]);

  if (!open) return null;

  const later = () => {
    if (!answered.current) signal("remind_ask", "later");
    answered.current = true;
    setOpen(false);
  };

  const yes = async () => {
    if (busy) return;
    setBusy(true);
    answered.current = true;
    signal("remind_ask", "yes");
    try {
      // 눌린 그 자리에서 곧바로 시작한다(브라우저는 알림 허락을 사용자가 누른 순간에만 묻게 한다): 설정의 스위치를 켤 때와 같은 순서
      if (isNativeApp()) await askRemindAlerts();
      else if (webPushKey) await enableWebPush(webPushKey);
      const fd = new FormData();
      fd.set("key", "push_enabled");
      fd.set("value", "1");
      await setPreference(fd);
    } catch {
      /* 켜지 못해도 조용히 닫는다(설정에서 다시 켤 수 있다) */
    } finally {
      setBusy(false);
      setOpen(false);
    }
  };

  return (
    <Sheet
      id="remind-ask-title"
      title={line ? t("remindAsk.dated", { event: line.event, n: line.n }) : t("remindAsk.generic")}
      wrapTitle
      closeLabel={t("common.close")}
      onClose={() => {
        if (!busy) later();
      }}
      footer={
        <div className="flex justify-end gap-2">
          <Pill tone="soft" onClick={later} disabled={busy}>
            {t("remindAsk.later")}
          </Pill>
          <Pill onClick={() => void yes()} disabled={busy} aria-busy={busy}>
            {t("remindAsk.yes")}
          </Pill>
        </div>
      }
    >
      {null}
    </Sheet>
  );
}
