import type { Locale } from "@readme/core";
import { Wordmark } from "@/components/chrome";
import { Mascot } from "@/components/Mascot";
import { Pill } from "@/components/ui";

/**
 * 없는·지난·닫힌 링크 화면(답하기 /r, 받은 기록 /s). 없는 페이지(not-found)와 같은 모양: 캐릭터 + 짧은 제목 + 갈 곳 하나(작은 알약).
 * 설명 문단은 두지 않는다. 갈 곳은 로그인 전이면 시작 화면(/), 로그인했으면 홈(/home)
 */
export function LinkGone({ locale, title, href, label }: { locale: Locale; title: string; href: string; label: string }) {
  return (
    <main className="screen">
      <div className="flex min-h-12 items-center px-5">
        <Wordmark size={24} locale={locale} />
      </div>
      <div className="page-end flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <Mascot pose={10} size={108} />
        <h1 className="max-w-[300px] text-balance text-[22px] font-extrabold leading-[1.3] tracking-[-0.04em]">{title}</h1>
        <Pill href={href} className="!h-11 !px-5">
          {label}
        </Pill>
      </div>
    </main>
  );
}
