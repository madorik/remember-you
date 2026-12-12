import Link from "next/link";
import type { Faq } from "@/lib/faq";

/**
 * 자주 묻는 질문(접이식, 흰 카드). 선물 가이드와 시작 화면이 같이 쓴다.
 * 접어 둔 답도 HTML에는 그대로 있어서 검색·AI가 읽는다(구조화 데이터와 같은 글)
 */
export function FaqList({ id, title, items, lang }: { id: string; title: string; items: Faq[]; lang?: string }) {
  return (
    <section aria-labelledby={id} lang={lang} className="relative flex flex-col gap-3 px-4 pt-10">
      <h2 id={id} className="ml-1 self-start text-[17px] leading-none">
        {title}
      </h2>
      <div className="card relative px-5 py-1">
        {items.map((f) => (
          <details key={f.q} className="group border-t border-line first:border-t-0">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 py-3 text-[15px] font-bold leading-[1.4] tracking-[-0.025em] [&::-webkit-details-marker]:hidden">
              <span>{f.q}</span>
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-soft text-violet-ink">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-open:rotate-180">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </span>
            </summary>
            <p className={`text-[14px] font-medium leading-[1.65] text-muted ${f.link ? "pb-2" : "pb-4"}`}>{f.a}</p>
            {f.link ? (
              <Link href={f.link.href} className="mb-4 inline-flex min-h-9 items-center rounded-full bg-violet-soft px-3.5 text-[13px] font-bold text-violet-ink">
                {f.link.label}
              </Link>
            ) : null}
          </details>
        ))}
      </div>
    </section>
  );
}
