import Link from "next/link";
import { Wordmark } from "./chrome";
import { formatEffective, SUPPORT_EMAIL } from "@/lib/legal";

const LINKS = [
  { path: "/privacy-policy", ko: "개인정보 처리방침" },
  { path: "/terms", ko: "이용약관" },
  { path: "/delete-account", ko: "계정 삭제" },
  { path: "/support", ko: "고객 지원" },
] as const;

/** 약관·처리방침·계정 삭제 안내(로그인 없이 열린다) */
export function LegalPage({ path, title, children }: { path: string; title: string; children: React.ReactNode }) {
  return (
    <main className="screen px-6">
      <div className="flex items-center justify-between">
        <Link href="/" aria-label="기억해유 처음으로">
          <Wordmark size={24} />
        </Link>
      </div>
      <div className="relative pt-5">
        <h1 className="text-[29.2px] leading-[1.15]">
          <span className="hl">{title}</span>
        </h1>
      </div>
      <p className="pt-3 text-[10.8px] text-muted">시행일 {formatEffective()}</p>
      <article className="legal pt-2">{children}</article>
      <nav className="page-end mt-10 flex flex-wrap gap-x-5 gap-y-1 border-t border-dashed border-ink/30 pt-4 text-[11.7px] text-muted">
        {LINKS.filter((l) => l.path !== path).map((l) => (
          <Link key={l.path} href={l.path} className="flex min-h-11 items-center">
            {l.ko}
          </Link>
        ))}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="flex min-h-11 items-center">
          {SUPPORT_EMAIL}
        </a>
      </nav>
    </main>
  );
}
