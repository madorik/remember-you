import {
  ALCOHOL_KINDS,
  ALCOHOL_LEVELS,
  ALLERGENS,
  COLORS,
  DIETS,
  DISLIKES,
  METALS,
  MOVIE_GENRES,
  MUSIC_GENRES,
  NONE,
  PATTERNS,
  SEASONS,
  SPICY_LEVELS,
  STYLES,
  VIBES,
  isEmptySection,
  labelOf,
  realCodes,
  type CatalogItem,
  type DatesData,
  type Locale,
  type PartialCard,
  type Section,
  type YMD,
  PET_KINDS,
  ageLine,
  describeRing,
  describeShoe,
  describeTop,
  formatDayFull,
  formatMonthDay,
  formatSpec,
  formatSpecFull,
  milestoneOf,
  nextDay,
  weekdayLong,
  yearsAt,
} from "@readme/core";
import type { T } from "@/lib/i18n";
import { ChiliMeter } from "./Chili";
import { ColorDot } from "./ColorDot";
import { Icon } from "./marks";
import { sectionSummary } from "./SectionSummary";

/** 나 화면의 촘촘한 미리보기 한 줄: 작은 라벨(12.5/600) + 사람이 적은 값(16/600)이 한 줄로 이어진다 */
function CompactRow({ label, children, center = false }: { label: string; children: React.ReactNode; center?: boolean; mark?: boolean }) {
  return (
    <div className={`py-[2px] ${center ? "flex flex-wrap items-center gap-x-1.5" : ""}`}>
      <span className="text-[12.5px] font-semibold leading-[1.3] text-subtle">{label} </span>
      <span className="min-w-0 text-[16px] font-semibold leading-[1.4]">{children}</span>
    </div>
  );
}

/** 사람 화면·나 화면의 항목 본문 한 줄(시안 V3·N7): 왼쪽 라벨 칸(13/700 옅은 보라회색) + 오른쪽 값(16/600, 연보라 형광펜)이 두 칸으로 맞춰진다 */
function RichRow({ label, children, center = false, mark = true }: { label: string; children: React.ReactNode; center?: boolean; mark?: boolean }) {
  return (
    <div className={`grid grid-cols-[84px_minmax(0,1fr)] gap-x-2 py-[3px] ${center ? "items-center" : "items-baseline"}`}>
      <span className="text-[13px] font-bold leading-[1.4] text-subtle">{label}</span>
      <span className="min-w-0 text-[16px] font-semibold leading-[1.55] tracking-[-0.025em]">{mark ? <span className="hl">{children}</span> : children}</span>
    </div>
  );
}

/** 생일·기념일 한 줄 본문(시안 V3의 줄 모양): 이름(생일·기념일 이름) · 날짜(양력 · 음력 · 요일) · 나이·주년 · D-day */
function DateRows({ dates, today, locale, t }: { dates: DatesData | undefined; today: YMD; locale: Locale; t: T }) {
  const yearly = [
    ...(dates?.birthday ? [{ label: t("dates.birthday"), spec: dates.birthday, birth: true, once: false }] : []),
    ...(dates?.anniversaries ?? []).filter((a) => !a.once).map((a) => ({ label: a.label, spec: a.spec, birth: false, once: false })),
  ].slice(0, 4);
  // 한 번만 있는 날(약속)은 해마다 도는 날 뒤에: 다가오는 것이 날짜 순으로 먼저, 지난 것은 맨 뒤(기록에는 남는다). 네 개까지
  const plans = (dates?.anniversaries ?? [])
    .filter((a) => a.once)
    .map((a) => ({ label: a.label, spec: a.spec, birth: false, once: true, left: nextDay(a.spec, today, true)?.daysUntil ?? null }))
    .sort((a, b) => (a.left === null ? 1 : 0) - (b.left === null ? 1 : 0) || (a.left ?? 0) - (b.left ?? 0) || b.spec.year! - a.spec.year!)
    .slice(0, 4);
  const items = [...yearly, ...plans];
  if (!items.length) return null;
  return (
    <>
      {items.map((item, i) => {
        // 한 번만 있는 날(약속)은 그 하루, 지났으면 D-day 없이 날짜만(기록에는 남는다)
        const next = nextDay(item.spec, today, item.once);
        // 생일은 칠순·돌 같은 뜻 있는 해에 '칠순 생일'처럼
        const milestone = item.birth && next ? milestoneOf(yearsAt(item.spec, next.date)) : null;
        const label = milestone ? `${milestone.ko} ${t("dates.birthday")}` : item.label;
        const when = item.once
          ? [formatSpecFull(item.spec, locale), next ? weekdayLong(next.date, locale) : null].filter(Boolean).join(" · ")
          : next
            ? [item.spec.calendar === "lunar" ? formatSpec(item.spec, locale) : formatMonthDay(next.date, locale), weekdayLong(next.date, locale)].filter(Boolean).join(" · ")
            : formatSpec(item.spec, locale);
        const years = !item.spec.year || item.once
          ? null
          : item.birth
            ? ageLine(item.spec, today, locale)
            : (() => {
                const n = next ? yearsAt(item.spec, next.date) : null;
                return n != null && n > 0 ? `${item.spec.year} · ${t("dates.years", { n })}` : String(item.spec.year);
              })();
        return (
          <RichRow key={i} label={label} mark={false}>
            <span className="hl">{when}</span>
            {years ? <span className="text-subtle"> · {years}</span> : null}
            {next ? <span className="sr-only">{formatDayFull(next.date, locale)}</span> : null}
            {next ? (
              <span className="ml-1.5 inline-flex h-[22px] items-center rounded-[11px] bg-violet px-2 align-middle text-[11.5px] font-extrabold leading-none text-white">{next.daysUntil === 0 ? t("start.today") : `D-${next.daysUntil}`}</span>
            ) : null}
          </RichRow>
        );
      })}
    </>
  );
}

/** 생일·기념일 나 화면 미리보기: '생일 · 5월 3일' 한 줄씩 */
function DateLines({ dates, locale }: { dates: DatesData | undefined; locale: Locale }) {
  const items = [
    ...(dates?.birthday ? [{ label: "", spec: dates.birthday, once: false }] : []),
    ...(dates?.anniversaries ?? []).map((a) => ({ label: a.label, spec: a.spec, once: a.once === true })),
  ].slice(0, 4);
  return (
    <ul className="flex flex-col">
      {items.map((item, i) => (
        <li key={i} className="text-[16px] font-semibold leading-[1.55]">
          {[item.label, item.once ? formatSpecFull(item.spec, locale) : formatSpec(item.spec, locale)].filter(Boolean).join(" · ")}
        </li>
      ))}
    </ul>
  );
}

/**
 * 사람 기록 한 항목에 기억해 둔 것. 적어 둔 게 없으면 null(빈 항목은 제목 줄만 보인다).
 * variant: compact = 나 화면의 촘촘한 미리보기(기본), rich = 사람 화면의 풀 본문(라벨·값 두 칸, 알레르기 알약, 매운맛 고추, 색 동그라미, 생일·기념일 달력 칸)
 */
export function SectionBody({ section, card, today, locale, t, variant = "compact" }: { section: Section; card: PartialCard; today: YMD; locale: Locale; t: T; variant?: "compact" | "rich" }): React.ReactNode {
  if (isEmptySection(section, card[section])) return null;
  const rich = variant === "rich";
  const Row = rich ? RichRow : CompactRow;
  const and = t("common.and");
  const codes = (list: CatalogItem[], c: string[]) => c.map((x) => labelOf(list, x, locale)).join(and);

  switch (section) {
    case "dates":
      return rich ? <DateRows dates={card.dates} today={today} locale={locale} t={t} /> : <DateLines dates={card.dates} locale={locale} />;

    case "safety": {
      const s = card.safety!;
      const allergens = realCodes(s.allergens);
      return (
        <>
          {allergens.length && rich ? (
            <Row label={t("person.allergy")} mark={false}>
              <span className="flex flex-wrap gap-1.5">
                {allergens.map((c) => (
                  <span key={c} className="inline-flex h-6 items-center rounded-full bg-red-soft px-2.5 text-[13px] font-bold leading-none text-red">
                    {labelOf(ALLERGENS, c, locale)}
                  </span>
                ))}
              </span>
            </Row>
          ) : allergens.length ? (
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 py-[3px]">
              {allergens.map((c) => (
                <span key={c} className="inline-flex h-6 items-center rounded-full bg-red-soft px-2.5 text-[13px] font-bold leading-none text-red">
                  {labelOf(ALLERGENS, c, locale)}
                </span>
              ))}
              <span className="text-[12.5px] font-semibold leading-[1.3] text-subtle">{t("person.allergy")}</span>
            </div>
          ) : null}
          {s.allergens.includes(NONE) ? <Row label={t("safety.allergens")}>{labelOf(ALLERGENS, NONE, locale)}</Row> : null}
          {s.dislikes.length ? <Row label={t("person.wontEat")}>{codes(DISLIKES, s.dislikes)}</Row> : null}
          {s.diets.length ? <Row label={t("person.diet")}>{codes(DIETS, s.diets)}</Row> : null}
          {s.health?.length ? <Row label={t("person.health")}>{s.health.join(and)}</Row> : null}
          {s.allergyNote ? <p className="py-[3px] text-[16px] font-semibold leading-[1.45]">“{s.allergyNote}”</p> : null}
        </>
      );
    }

    case "taste": {
      const x = card.taste!;
      const a = x.alcohol;
      return (
        <>
          {x.likes.length ? <Row label={t("person.likes")}>{x.likes.join(and)}</Row> : null}
          {x.spicy != null ? (
            <Row label={t("person.spicy")} center mark={false}>
              {rich ? (
                <span className="inline-flex flex-wrap items-center gap-x-1.5">
                  <ChiliMeter level={x.spicy} size={15} />
                  {SPICY_LEVELS[x.spicy]?.[locale]}
                </span>
              ) : (
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <ChiliMeter level={x.spicy} size={16} />
                  <span className="text-[12.5px] font-semibold text-subtle">{SPICY_LEVELS[x.spicy]?.[locale]}</span>
                </span>
              )}
            </Row>
          ) : null}
          {x.dessert ? <Row label={t("fav.dessert")}>{x.dessert}</Row> : null}
          {x.drinks ? <Row label={t("person.drinks")}>{x.drinks}</Row> : null}
          {a?.level || a?.kinds.length ? (
            <Row label={t("person.alcohol")}>
              {[a.level ? labelOf(ALCOHOL_LEVELS, a.level, locale) : "", codes(ALCOHOL_KINDS, a.kinds)].filter(Boolean).join(" · ")}
            </Row>
          ) : null}
        </>
      );
    }

    case "sizes": {
      if (rich) {
        const z = card.sizes!;
        const top = describeTop(z.top, locale);
        const shoe = describeShoe(z.shoe, locale);
        const ring = describeRing(z.ring, locale);
        const cells = [
          top ? { label: t("size.top"), ...top } : null,
          z.bottom ? { label: t("size.bottom"), value: z.bottom, unit: t("size.bottomUnit"), hint: null } : null,
          shoe ? { label: t("size.shoe"), ...shoe } : null,
          ring ? { label: t("size.ring"), ...ring } : null,
        ].filter((c) => c !== null);
        return (
          <>
            {cells.map((c) => (
              <Row key={c.label} label={c.label}>
                {c.value}
                {c.unit ? ` ${c.unit}` : ""}
                {c.hint ? <span className="ml-1.5 text-[12.5px] font-semibold text-subtle">{c.hint}</span> : null}
              </Row>
            ))}
          </>
        );
      }
      const line = sectionSummary("sizes", card, locale, t);
      return line ? <p className="py-[2px] text-[16px] font-semibold leading-[1.4]">{line.text}</p> : null;
    }

    case "gifts": {
      const g = card.gifts!;
      return (
        <>
          {g.wishlist.length ? (
            <Row label={t("gift.ideas")} mark={false}>
              <span className="flex flex-col">
                {g.wishlist.map((w, i) =>
                  w.url ? (
                    <a key={i} href={w.url} target="_blank" rel="noopener noreferrer nofollow" className="flex min-h-11 items-center justify-between gap-2">
                      {w.title}
                      <Icon name="external" size={16} className="shrink-0 text-subtle" />
                    </a>
                  ) : (
                    <span key={i}>{w.title}</span>
                  ),
                )}
              </span>
            </Row>
          ) : null}
          {g.brands?.length ? <Row label={t("gift.brands")}>{g.brands.join(and)}</Row> : null}
          {g.giftCard ? <Row label={t("gift.giftCard")}>{t(g.giftCard === "yes" ? "gift.giftCardYes" : "gift.giftCardNo")}</Row> : null}
          {g.skip.length ? (
            <Row label={t("gift.skip")} mark={false}>
              <span className="text-subtle line-through decoration-red decoration-2">{g.skip.join(and)}</span>
            </Row>
          ) : null}
        </>
      );
    }

    case "favorites": {
      const f = card.favorites!;
      return (
        <>
          {f.scent ? <Row label={t("gift.scent")}>{f.scent}</Row> : null}
          {f.flowers ? <Row label={t("gift.flowers")}>{f.flowers}</Row> : null}
          {f.colors?.length ? (
            <Row label={t("gift.colors")} center mark={false}>
              <span className="flex flex-wrap gap-x-3 gap-y-1.5">
                {f.colors.map((code) => {
                  const c = COLORS.find((x) => x.code === code);
                  return (
                    <span key={code} className="flex items-center gap-1.5">
                      <ColorDot hex={c?.hex ?? "#FFFFFF"} size={rich ? 14 : 18} />
                      {c?.label[locale] ?? code}
                    </span>
                  );
                })}
              </span>
            </Row>
          ) : null}
          {f.idol ? <Row label={t("fav.idol")}>{f.idol}</Row> : null}
          {f.character ? <Row label={t("fav.character")}>{f.character}</Row> : null}
          {f.team ? <Row label={t("fav.team")}>{f.team}</Row> : null}
          {f.animal ? <Row label={t("fav.animal")}>{f.animal}</Row> : null}
          {f.patterns.length ? <Row label={t("fav.patterns")}>{codes(PATTERNS, f.patterns)}</Row> : null}
          {f.styles.length ? <Row label={t("fav.styles")}>{codes(STYLES, f.styles)}</Row> : null}
          {f.metals.length ? <Row label={t("fav.metals")}>{codes(METALS, f.metals)}</Row> : null}
          {f.vibes?.length ? <Row label={t("fav.vibes")}>{codes(VIBES, f.vibes)}</Row> : null}
          {f.places?.length ? <Row label={t("fav.places")}>{f.places.join(and)}</Row> : null}
        </>
      );
    }

    case "culture": {
      const c = card.culture!;
      return (
        <>
          {c.movie ? <Row label={t("fav.movie")}>{c.movie}</Row> : null}
          {c.movieGenres.length ? <Row label={t("fav.movieGenres")}>{codes(MOVIE_GENRES, c.movieGenres)}</Row> : null}
          {c.drama ? <Row label={t("fav.drama")}>{c.drama}</Row> : null}
          {c.shows ? <Row label={t("fav.shows")}>{c.shows}</Row> : null}
          {c.song ? <Row label={t("fav.song")}>{c.song}</Row> : null}
          {c.musicGenres.length ? <Row label={t("fav.musicGenres")}>{codes(MUSIC_GENRES, c.musicGenres)}</Row> : null}
          {c.book ? <Row label={t("fav.book")}>{c.book}</Row> : null}
        </>
      );
    }

    case "pets": {
      const p = card.pets!;
      if (!p.pets.length) return <Row label={t("section.pets")}>{t("pets.none")}</Row>;
      return (
        <>
          {p.pets.map((pet, i) => {
            const kind = pet.kind ? labelOf(PET_KINDS, pet.kind, locale) : "";
            const what = [kind, pet.breed].filter(Boolean).join(" · ");
            return (
              <Row key={i} label={pet.name || kind || t("section.pets")} mark={false}>
                <span className="flex flex-col gap-0.5">
                  {what && pet.name ? <span>{what}</span> : pet.breed && !pet.name ? <span>{pet.breed}</span> : null}
                  {pet.treats.length ? (
                    <span className="text-[13px] font-semibold text-ink-2">
                      {t("pets.treats")} · {pet.treats.join(and)}
                    </span>
                  ) : null}
                  {pet.note ? <span className="text-[13px] font-semibold text-subtle">{pet.note}</span> : null}
                </span>
              </Row>
            );
          })}
        </>
      );
    }
    case "life": {
      const l = card.life!;
      return (
        <>
          {l.hobbies.length ? <Row label={t("life.hobbies")}>{l.hobbies.join(and)}</Row> : null}
          {l.seasons.length ? <Row label={t("fav.seasons")}>{codes(SEASONS, l.seasons)}</Row> : null}
          {l.travel ? <Row label={t("fav.travel")}>{l.travel}</Row> : null}
        </>
      );
    }
  }
}
