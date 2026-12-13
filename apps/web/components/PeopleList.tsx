import { SECTIONS, formatDotted, formatSpec, isEmptySection, nextOccurrence, type Locale, type UpcomingEvent, type YMD } from "@readme/core";
import Link from "@/components/AppLink";
import type { T } from "@/lib/i18n";
import { displayName, type Person } from "@/lib/data";
import { eventName, eventsFor } from "@/lib/events";
import { RowBody, type PersonRow } from "./PersonRow";

/** folders를 주면 이름 밑에 든 폴더 이름을 적는다(물어보고 기다리는 중이면 그게 먼저) */
export function personRows(people: Person[], today: YMD, locale: Locale, t: T, folders?: { id: string; name: string }[]): PersonRow[] {
  // 즐겨찾기 → 나머지(같은 칸 안에서는 추가한 순서)
  const rank = (p: Person) => (p.favorite ? 0 : 1);
  // 사람마다 가장 가까운 챙길 날 하나(홈과 같은 일정·같은 이름): 날이 가까운 순으로 오니 처음 만난 것
  const nearest = new Map<string, UpcomingEvent>();
  for (const e of eventsFor(people, today)) if (!nearest.has(e.contactId)) nearest.set(e.contactId, e);
  return [...people].sort((a, b) => rank(a) - rank(b)).map((p) => {
    // 목록에는 그 사람 이름을 쓰고, 내가 붙인 부르는 말은 옆에 태그로
    const name = p.name || displayName(p);
    const tag = p.nickname && p.nickname !== name ? p.nickname : "";
    const birthday = p.card.dates?.birthday ?? null;
    const next = birthday ? nextOccurrence(birthday, today) : null;
    const inFolders = folders ? folders.filter((f) => p.folderIds.includes(f.id)).map((f) => f.name).join(" · ") : "";
    const sub = p.asking?.state === "active" ? t("home.waiting") : inFolders;
    // 아직 아무것도 안 적은 사람: 줄에 작은 '비어 있음' 표시(눌러 들어가면 사람 화면에 적기·물어보기 두 단추가 있다)
    const blank = SECTIONS.every((section) => isEmptySection(section, p.card[section]));
    const event = nearest.get(p.contactId);
    return {
      contactId: p.contactId,
      name,
      tag,
      sub,
      avatar: p.avatar,
      date: next ? formatDotted(next.date) : "",
      dateSub:
        next && birthday
          ? next.daysUntil === 0
            ? t("start.today")
            : next.daysUntil <= 7 || birthday.calendar !== "lunar"
              ? t("person.daysLeft", { n: next.daysUntil })
              : formatSpec(birthday, locale)
          : "",
      lunar: next && birthday && birthday.calendar === "lunar" && next.daysUntil > 7 ? formatSpec(birthday, locale) : "",
      badge: next ? (next.daysUntil === 0 ? t("start.today") : `D-${next.daysUntil}`) : "",
      soon: !!next && next.daysUntil <= 7,
      folderIds: p.folderIds,
      favorite: p.favorite,
      blankTag: blank ? t("people.rowEmpty") : "",
      next: event ? { title: eventName(event, t, locale), badge: event.daysUntil === 0 ? t("start.today") : `D-${event.daysUntil}`, days: event.daysUntil, soon: event.daysUntil <= 7 } : null,
    };
  });
}

/** 내 사람들: 이름 · 부르는 말 · 다음 생일 */
export function PeopleList({ people, today, locale, t }: { people: Person[]; today: YMD; locale: Locale; t: T }) {
  return (
    <ul className="flex flex-col px-6">
      {personRows(people, today, locale, t).map((row) => (
        <li key={row.contactId} className="border-b border-line">
          <Link href={`/people/${row.contactId}`} className="flex min-h-14 items-center gap-[11px]">
            <RowBody row={row} avatarLabel={t("avatar.of", { name: row.name })} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
