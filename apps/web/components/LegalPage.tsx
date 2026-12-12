import Link from "next/link";
import { Wordmark } from "./chrome";
import { formatEffective, SUPPORT_EMAIL } from "@/lib/legal";

const LINKS = [
  { path: "/privacy-policy", ko: "개인정보 처리방침" },
  { path: "/terms", ko: "이용약관" },
  { path: "/delete-account", ko: "계정 삭제" },
  { path: "/support", ko: "고객 지원" },
] as const;

/** 약관·처리방침·계정 삭제 안내(로그인 없이 열린다): 제목 아래 흰 카드 한 장에 본문, 끝에 다른 안내로 가는 알약 */
export function LegalPage({ path, title, children }: { path: string; title: string; children: React.ReactNode }) {
  return (
    <main className="screen px-4 lg:!max-w-[760px] lg:px-6">
      <div className="flex min-h-12 items-center justify-between px-1">
        <Link href="/" aria-label="기억해유 처음으로">
          <Wordmark size={24} />
        </Link>
      </div>
      <h1 className="px-1 pt-5 text-[28px] font-extrabold leading-[1.2] tracking-[-0.045em]">{title}</h1>
      <p className="px-1 pt-2 text-[13px] font-semibold text-subtle">시행일 {formatEffective()}</p>
      <article className="legal card mt-5 px-5 pb-7 pt-1">{children}</article>
      <nav aria-label="다른 안내" className="page-end mt-6 flex flex-wrap gap-2 px-1">
        {LINKS.filter((l) => l.path !== path).map((l) => (
          <Link key={l.path} href={l.path} className="chip !min-h-11 !px-4 !text-[14px]">
            {l.ko}
          </Link>
        ))}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="chip !min-h-11 !px-4 !text-[14px]">
          {SUPPORT_EMAIL}
        </a>
      </nav>
    </main>
  );
}
