"use client";

import { useSyncExternalStore } from "react";
import { signal } from "@/components/beacon";
import { APP_STORE_URL } from "@/lib/store";

/** Apple 로고(글자 앞의 작은 그림) */
function AppleMark() {
  return (
    <svg aria-hidden="true" width="14" height="17" viewBox="0 0 17 20" fill="currentColor">
      <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2.1-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
    </svg>
  );
}

const IPHONE = /iPhone|iPad|iPod/;

const noop = () => () => {};

/** 안드로이드 기기인가(서버가 그린 화면과 어긋나지 않게 처음엔 false, 화면이 붙은 뒤 바뀐다) */
function useIsAndroid(): boolean {
  return useSyncExternalStore(noop, () => /Android/.test(navigator.userAgent) && !IPHONE.test(navigator.userAgent), () => false);
}

/**
 * 검색으로 들어온 사람이 앱을 받는 작은 알약(공개 화면용). 서버가 그린 화면(스크립트 없이도)은 모두 App Store 앱 화면으로 가는 링크라 막다른 길이 없다.
 * 공개 화면 대부분이 빌드 때 한 번 그려 둔 정적 화면이라 서버가 기기를 모르므로, 화면이 붙은 뒤·누를 때 기기를 확인한다:
 * - 아이폰: 우리 앱 받기 주소(/get?from=…)로 보내 어디서 눌렀는지 이용 기록에 남기고(그다음 App Store로 간다)
 * - 안드로이드: App Store는 못 쓰니 '바로 시작하기'(Apple 로고 없음)로 바꿔 /get?from=…&next=/ 로 보낸다. 서버가 Play 공개 전에는 웹 시작 화면으로, 공개 뒤(playPublic)에는 Play 스토어로 보낸다(그때는 'Google Play에서 받기')
 * - PC·그 밖: App Store 주소 그대로. 눌러도 /get을 거치지 않아 안 보이던 것을 store_tap으로 남긴다
 * playPublic은 서버 화면이 playPublic()을 읽어 내려준다(정적 화면이라 빌드 때 값). from은 영문 소문자와 밑줄(app/get/route.ts): 예 seo_landing, seo_guide
 */
export function StoreLink({ from, primary = false, className = "", playPublic = false, children = "App Store에서 받기" }: { from: string; primary?: boolean; className?: string; playPublic?: boolean; children?: React.ReactNode }) {
  const android = useIsAndroid();
  return (
    <a
      href={android ? `/get?from=${from}&next=${encodeURIComponent("/")}` : APP_STORE_URL}
      onClick={(e) => {
        if (IPHONE.test(navigator.userAgent)) {
          e.preventDefault();
          window.location.href = new URL(`/get?from=${from}`, window.location.origin).toString();
          return;
        }
        // 아이폰 밖(안드로이드·PC)은 /get을 거치지 않을 수도 있어 누른 것을 따로 남긴다(이동은 링크가 한다)
        signal("store_tap", from);
      }}
      className={`inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-bold transition-transform ${primary ? "bg-violet text-white" : "bg-violet-soft text-violet-ink"} active:scale-[0.97] ${className}`}
    >
      {android ? null : <AppleMark />}
      {android ? (playPublic ? "Google Play에서 받기" : "바로 시작하기") : children}
    </a>
  );
}
