"use client";

import { APP_STORE_URL } from "@/lib/store";

/** Apple 로고(글자 앞의 작은 그림) */
function AppleMark() {
  return (
    <svg aria-hidden="true" width="14" height="17" viewBox="0 0 17 20" fill="currentColor">
      <path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2.1-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
    </svg>
  );
}

/**
 * 검색으로 들어온 사람이 앱을 받는 작은 알약(공개 화면용): App Store 앱 화면으로 가는 링크.
 * 누르는 사람이 아이폰이면 우리 앱 받기 주소(/get?from=…)로 보내서 어디서 눌렀는지 이용 기록에 남기고(그다음 App Store로 간다),
 * 그 밖의 기기·스크립트가 안 돌 때는 App Store 주소 그대로 간다(막다른 길이 없다). 공개 화면 대부분이 빌드 때 한 번 그려 둔 정적 화면이라 서버가 기기를 모르므로 누를 때 확인한다.
 * from은 영문 소문자와 밑줄(app/get/route.ts): 예 seo_landing, seo_guide
 */
export function StoreLink({ from, primary = false, className = "", children = "App Store에서 받기" }: { from: string; primary?: boolean; className?: string; children?: React.ReactNode }) {
  return (
    <a
      href={APP_STORE_URL}
      onClick={(e) => {
        if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
        e.preventDefault();
        window.location.href = new URL(`/get?from=${from}`, window.location.origin).toString();
      }}
      className={`inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-bold transition-transform ${primary ? "bg-violet text-white" : "bg-violet-soft text-violet-ink"} active:scale-[0.97] ${className}`}
    >
      <AppleMark />
      {children}
    </a>
  );
}
