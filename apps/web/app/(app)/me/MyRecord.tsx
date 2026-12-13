import { SECTIONS_BY_IMPORTANCE, formatSpec, formatSpecFull, type Locale, type PartialCard, type Section } from "@readme/core";
import Link from "@/components/AppLink";
import { sectionSummary } from "@/components/SectionSummary";
import type { T } from "@/lib/i18n";
import { meSectionTitle } from "@/lib/section-title";

/** 형광펜 띠(시안 N7): 글자 아래쪽 3분의 1에 연보라. 값 하나(낱말 단위)마다 따로 그어 줄이 바뀌어도 끊기지 않는다 */
const HIGHLIGHT = "linear-gradient(transparent 58%, #E2DCFF 58%, #E2DCFF 92%, transparent 92%)";

export interface RecordRow {
  section: Section;
  label: string;
  items: string[];
}

/** 항목 하나에서 적어 둔 값들을 한 낱말씩(복숭아 알레르기 · 고수 · 떡볶이 …). 생일은 머리에 있으니 목록에는 기념일만 */
function itemsOf(section: Section, card: PartialCard, locale: Locale, t: T): string[] {
  if (section === "dates") {
    return (card.dates?.anniversaries ?? []).map((a) => `${a.label} ${a.once ? formatSpecFull(a.spec, locale) : formatSpec(a.spec, locale)}`.trim());
  }
  const line = sectionSummary(section, card, locale, t);
  if (!line) return [];
  // 항목 제목이 이미 말해 주는 앞말('안 먹어요 오이' → '오이')과, 값에 이미 들어 있는 앞말('매운맛 보통 매운맛 (신라면 정도)')은 뗀다
  const wontEat = `${t("person.wontEat")} `;
  const spicy = `${t("person.spicy")} `;
  const and = t("common.and");
  const parts = line.text ? line.text.split(" · ") : [];
  const bare = (p: string) => (p.startsWith(wontEat) ? p.slice(wontEat.length) : p.startsWith(spicy) && p.slice(spicy.length).includes(spicy.trim()) ? p.slice(spicy.length) : p);
  const items = [line.lead ?? "", ...parts.flatMap((p) => (p.startsWith("“") ? [p] : bare(p).split(and)))];
  return items.map((x) => x.trim()).filter(Boolean);
}

/** 적어 둔 항목만(중요한 순서) */
export function recordRows(card: PartialCard, locale: Locale, t: T): RecordRow[] {
  return SECTIONS_BY_IMPORTANCE.map((section) => ({ section, label: meSectionTitle(t, section), items: itemsOf(section, card, locale, t) })).filter((r) => r.items.length > 0);
}

/**
 * 나에 대한 기록 목록(시안 N7): 항목마다 위에 작은 제목, 그 밑에 적어 둔 값들이 연보라 형광펜을 두르고 쉼표로 이어진다. 한 줄은 아래 가는 줄.
 * 항목을 누르면 그 항목이 펼쳐진 고치는 화면(/me/edit?open=…)
 */
export function MyRecordList({ rows }: { rows: RecordRow[] }) {
  return (
    <ul className="mt-1">
      {rows.map(({ section, label, items }) => (
        <li key={section} className="border-b border-line">
          <Link href={`/me/edit?open=${section}`} className="block pb-[11px] pt-2.5">
            <span className="flex items-center gap-[5px] text-[12.5px] font-bold text-subtle">{label}</span>
            <span className="mt-[3px] block text-base font-semibold leading-[1.55] tracking-[-0.025em]">
              {items.map((item, i) => (
                <span key={i}>
                  {i > 0 ? ", " : null}
                  <span className="whitespace-nowrap px-px" style={{ backgroundImage: HIGHLIGHT }}>
                    {item}
                  </span>
                </span>
              ))}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
