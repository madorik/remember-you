import { SECTIONS_BY_IMPORTANCE, type Locale, type PartialCard, type Section, type YMD } from "@readme/core";
import Link from "@/components/AppLink";
import { Icon } from "@/components/marks";
import { SectionBody } from "@/components/SectionBody";
import type { T } from "@/lib/i18n";

/** 적어 둔 항목만(중요한 순서)과 그 풀 본문. 생일·기념일도 이 목록의 첫 칸 */
export function filledSections({ card, today, locale, t }: { card: PartialCard; today: YMD; locale: Locale; t: T }) {
  return SECTIONS_BY_IMPORTANCE.map((section) => ({ section, body: SectionBody({ section, card, today, locale, t, variant: "rich" }) })).filter((x) => x.body != null);
}

/**
 * 사람 화면의 '기억해 둔 것'과 나 화면의 '나에 대한 기록'이 같이 쓰는 목록(시안 N7·V3).
 * 적어 둔 항목마다 작은 제목 줄(12.5/700, 누르면 그 항목이 펼쳐진 고치는 화면)과 그 밑에 적어 둔 내용 전부, 항목 사이는 연보라 1px 줄. 연필(수정)은 모든 항목을 고치는 화면
 * plain: 스프링 노트 안에 넣을 때: 제목 줄·수정·카드 틀 없이 목록만. 아니면 제목(17/800) + 오른쪽 '수정' + 흰 카드
 */
export function RememberedList({
  title,
  filled,
  editHref,
  sectionHref,
  editLabel,
  t,
  empty,
  className = "mt-5",
  plain = false,
}: {
  title: string;
  filled: { section: Section; body: React.ReactNode }[];
  /** 연필: 모든 항목을 고치는 화면 */
  editHref: string;
  /** 항목 줄: 그 항목이 펼쳐진 고치는 화면 */
  sectionHref: (section: Section) => string;
  editLabel: string;
  t: T;
  /** 아무것도 적어 두지 않았을 때 */
  empty: React.ReactNode;
  className?: string;
  /** 사람 화면의 스프링 노트 안에 넣는다: 제목 줄·수정·카드 틀 없이 목록만(같은 항목 모양) */
  plain?: boolean;
}) {
  const list = (
    <ul className="flex flex-col">
      {filled.map(({ section, body }) => (
        <li key={section} className="border-b border-line">
          <Link href={sectionHref(section)} className="flex min-h-11 items-center gap-1.5 pt-1">
            <span className={`min-w-0 flex-1 text-[12.5px] font-bold ${section === "safety" ? "text-red" : "text-subtle"}`}>{t(`section.${section}` as "section.safety")}</span>
            <Icon name="chevron" size={14} strokeWidth={2.2} className="shrink-0 text-faint" />
          </Link>
          <div className="pb-3 pt-px">{body}</div>
        </li>
      ))}
    </ul>
  );
  if (plain) return <div className="pb-2">{filled.length ? list : <div className="pb-2 pt-3">{empty}</div>}</div>;
  return (
    <section aria-labelledby="mine-title" className={`relative mx-4 flex flex-col ${className}`}>
      <div className="flex h-11 items-center justify-between">
        <h2 id="mine-title" className="text-[17px] leading-none">
          {title}
        </h2>
        <Link href={editHref} aria-label={editLabel} className="flex h-8 items-center gap-1 px-1 text-[13.5px] font-bold text-violet">
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20h4L19 9l-4-4L4 16z" />
            <path d="M13.5 6.5l4 4" />
          </svg>
          {editLabel}
        </Link>
      </div>
      {filled.length ? <div className="card relative px-4 pt-1">{list}</div> : empty}
    </section>
  );
}
