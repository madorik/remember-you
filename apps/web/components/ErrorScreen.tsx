"use client";

import { DEFAULT_LOCALE, translate } from "@readme/core";
import { Mascot } from "./Mascot";
import { Pill } from "./ui";

// 오류 화면(app/error.tsx, app/(app)/error.tsx, app/global-error.tsx가 같이 쓴다).
// 오류 경계는 서버 전용 코드를 못 쓰므로 문구는 @readme/core에서 바로 가져온다

/**
 * 짧은 제목 + 다시 해 보기 + 처음으로(작은 알약 둘). 처음으로는 일반 링크(전체를 새로 불러와 망가진 상태에서 벗어난다).
 * wrap: 화면 틀(<main class="screen">)이 없는 곳(앱 밖 화면·global-error)에서
 */
export function ErrorScreen({ retry, wrap = false }: { retry: () => void; wrap?: boolean }) {
  const t = (key: "error.title" | "error.retry" | "error.home") => translate(DEFAULT_LOCALE, key);
  const body = (
    <div role="alert" className="page-end flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
      <Mascot pose={9} size={108} />
      <h1 className="text-balance text-[24px] font-extrabold leading-[1.25] tracking-[-0.045em]">{t("error.title")}</h1>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <Pill onClick={retry} className="!h-11 !px-5">
          {t("error.retry")}
        </Pill>
        {/* 일부러 일반 링크: 전체를 새로 불러와야 망가진 상태에서 벗어난다 */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full bg-violet-soft px-5 text-[14px] font-bold text-violet-ink transition-transform active:scale-[0.97]">
          {t("error.home")}
        </a>
      </div>
    </div>
  );
  return wrap ? <main className="screen">{body}</main> : body;
}
