import { COLORS, METALS, PATTERNS, STYLES, describeShoe, describeTop, labelOf, type UpcomingEvent } from "@readme/core";
import { Avatar } from "@/components/Avatar";
import { TopBar } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { Pill } from "@/components/ui";
import type { Person } from "@/lib/data";
import { eventName, eventsFor } from "@/lib/events";
import type { PlanGiftData } from "@/lib/pages/plan-gift.data";
import { displayName } from "@/lib/person";
import { makeT } from "@/lib/t";

/** 선물 추천 자리. 웹은 AI·쿠팡을 부르는 서버 컴포넌트를 Suspense로 나중에 채워 넣고, 없으면(토스 번들) 그리지 않는다 */
export interface PlanGiftPicks {
  /** 사람 카드 아래 한 줄 */
  row: (p: Person, name: string, next: UpcomingEvent | undefined) => React.ReactNode;
  /** 쿠팡 파트너스 대가성 고지(맨 위 막대 바로 아래에 둔다) */
  disclosure: React.ReactNode;
}

/** 같이 고르기 > 선물 고르기: 고른 사람마다 선물 힌트 한 장 */
export function PlanGiftView({ locale, today, people, back, picksOn, picks }: PlanGiftData & { picks?: PlanGiftPicks }) {
  const t = makeT(locale);
  const and = t("common.and");

  const hints = (p: Person) => {
    const { gifts: g, sizes: z, favorites: f, life: l, taste: tt, culture: c } = p.card;
    const style = [...(f?.patterns ?? []).map((x) => labelOf(PATTERNS, x, locale)), ...(f?.styles ?? []).map((x) => labelOf(STYLES, x, locale)), ...(f?.metals ?? []).map((x) => labelOf(METALS, x, locale))].join(and);
    const top = describeTop(z?.top ?? "", locale);
    const shoe = describeShoe(z?.shoe ?? null, locale);
    const sizes = [top ? `${t("size.top")} ${top.value}${top.unit}` : "", z?.bottom ? `${t("size.bottom")} ${z.bottom}` : "", shoe ? `${t("size.shoe")} ${shoe.value}mm` : "", z?.ring ? `${t("size.ring")} ${z.ring}` : ""].filter(Boolean).join(and);
    return [
      l?.hobbies.length ? { label: t("life.hobbies"), value: l.hobbies.join(and) } : null,
      g?.wishlist.length ? { label: t("gift.ideas"), value: g.wishlist.map((w) => w.title).join(and) } : null,
      g?.brands?.length ? { label: t("gift.brands"), value: g.brands.join(and) } : null,
      f?.idol ? { label: t("fav.idol"), value: f.idol } : null,
      f?.character ? { label: t("fav.character"), value: f.character } : null,
      f?.team ? { label: t("fav.team"), value: f.team } : null,
      f?.animal ? { label: t("fav.animal"), value: f.animal } : null,
      style ? { label: t("fav.style"), value: style } : null,
      f?.colors?.length ? { label: t("gift.colors"), value: f.colors.map((x) => labelOf(COLORS, x, locale)).join(and) } : null,
      f?.flowers ? { label: t("gift.flowers"), value: f.flowers } : null,
      f?.scent ? { label: t("gift.scent"), value: f.scent } : null,
      f?.places?.length ? { label: t("fav.places"), value: f.places.join(and) } : null,
      tt?.dessert ? { label: t("fav.dessert"), value: tt.dessert } : null,
      c?.book ? { label: t("fav.book"), value: c.book } : null,
      g?.giftCard ? { label: t("gift.giftCard"), value: t(g.giftCard === "yes" ? "gift.giftCardYes" : "gift.giftCardNo") } : null,
      sizes ? { label: t("person.sizes"), value: sizes } : null,
      g?.skip.length ? { label: t("gift.skip"), value: g.skip.join(and), strike: true } : null,
    ].filter((x): x is { label: string; value: string; strike?: boolean } => !!x);
  };

  // 선물 힌트는 글로 만들어 내보내지 않는다(취향·사이즈 같은 사람 정보가 그대로 나가는 길이라 공유하기를 뺐다, 2026-11-21)
  return (
    <div className="page-end flex flex-1 flex-col">
      <TopBar back={back} label={t("common.back")} center={<h1 className="truncate text-center text-[16px] font-bold tracking-[-0.03em]">{t("plan.giftTitle")}</h1>} />
      {picksOn && picks ? <div className="px-4 pt-3">{picks.disclosure}</div> : null}
      <div className="flex flex-col gap-4 px-4 pt-4">
        {people.map((p) => {
          const name = displayName(p);
          const next = eventsFor([p], today)[0];
          const rows = hints(p);
          return (
            <section key={p.contactId} className="card relative flex flex-col px-4 pb-2 pt-4">
              <div className="flex min-h-12 items-center gap-3">
                <Avatar config={p.avatar} size={48} label={t("avatar.of", { name })} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[17px] font-extrabold leading-[1.25] tracking-[-0.035em]">{name}</span>
                  {next ? <span className={`text-[13px] font-semibold ${next.daysUntil <= 30 ? "text-violet-ink" : "text-muted"}`}>{t("plan.nextDate", { event: eventName(next, t, locale), n: next.daysUntil })}</span> : null}
                </div>
                <Pill href={`/people/${p.contactId}/reminder`} tone="soft" size="sm">
                  {t("plan.seeHints")}
                  <Icon name="chevron" size={14} strokeWidth={2.2} />
                </Pill>
              </div>
              <div className="mt-3">
                {rows.length ? (
                  rows.map((r) => (
                    <div key={r.label} className="flex items-start gap-3 border-t border-line py-3">
                      <span className="w-[88px] shrink-0 pt-0.5 text-[13px] font-semibold leading-[1.4] text-muted">{r.label}</span>
                      <span className={`min-w-0 flex-1 text-[15px] font-semibold leading-[1.45] ${r.strike ? "text-red line-through decoration-2" : ""}`}>{r.value}</span>
                    </div>
                  ))
                ) : (
                  <p className="border-t border-line py-3.5 text-[14px] font-medium text-muted">{t("plan.giftNone")}</p>
                )}
              </div>
              {picksOn && picks ? <div className="border-t border-line pb-2">{picks.row(p, name, next)}</div> : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
