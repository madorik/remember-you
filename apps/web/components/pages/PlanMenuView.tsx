import { ALCOHOL_KINDS, ALLERGENS, ALLERGY_NOTE_CODE, DIETS, DISLIKES, SPICY_LEVELS, alcoholLabel, groupMemo, judgeMenus, labelOf, mealBrief, orderNote, uncheckedAllergies, type Locale, type MenuReason, type MenuVerdict, type WhoCode } from "@readme/core";
import { ShareBar } from "@/app/(app)/plan/ShareBar";
import { ChiliMeter } from "@/components/Chili";
import { TopBar } from "@/components/chrome";
import { CopyButton } from "@/components/CopyButton";
import { Icon } from "@/components/marks";
import { ShareTextButton } from "@/components/ShareButtons";
import type { PlanMenuData } from "@/lib/pages/plan-menu.data";
import { makeT, type T } from "@/lib/t";

function mapUrl(menu: string): string {
  return `https://map.naver.com/p/search/${encodeURIComponent(menu)}`;
}

function reasonText(r: MenuReason, locale: Locale, t: T): string {
  const who = r.who.join(", ");
  if (r.kind === "allergy") return `${labelOf(ALLERGENS, r.code, locale)} ${t("person.allergy")} · ${who}`;
  if (r.kind === "diet") return `${labelOf(DIETS, r.code, locale)} · ${who}`;
  if (r.kind === "dislike") return `${labelOf(DISLIKES, r.code, locale)} · ${who}`;
  return `${t("plan.reasonSpicy")} · ${who}`;
}

/** 같이 고르기 > 메뉴 고르기 */
export function PlanMenuView({ locale, diners, back }: PlanMenuData) {
  const t = makeT(locale);
  const brief = mealBrief(diners);
  const verdicts = judgeMenus(diners);
  // 메뉴 표로는 안전하다고 말할 수 없는 알레르기(복숭아·직접 적은 이름·꼭 알려 둘 말): 메뉴를 내리지 않고 여기서 한 번 알린다
  const check = uncheckedAllergies(brief);
  const ok = verdicts.filter((v) => v.status === "ok");
  const soft = verdicts.filter((v) => v.status === "soft");
  const avoid = verdicts.filter((v) => v.status === "avoid");
  const note = orderNote(brief, locale);
  const picks = ok.slice(0, 3).map((v) => v.item.label[locale]);
  const recommend = picks.length ? `\n${t("plan.recommend", { menus: picks.join(", ") })}` : "";
  const memo = groupMemo(brief, locale, false) + recommend;
  const memoNamed = groupMemo(brief, locale, true) + recommend;
  const label = "w-[72px] shrink-0 pt-[3px] text-[13px] font-semibold leading-[1.4] text-muted";
  const who = "text-[13px] font-medium text-muted";
  const avoidRow = (name: string, list: WhoCode[], catalog: Parameters<typeof labelOf>[0], red = false) =>
    list.length ? (
      <div className="row">
        <span className={label}>{name}</span>
        <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-2">
          {list.map((x) => (
            <span key={x.code} className="flex items-center gap-1.5">
              <span className={red ? "rounded-full bg-red-soft px-2.5 py-0.5 text-[14px] font-bold leading-[1.4] text-red" : "text-[15px] font-semibold leading-[1.4]"}>{labelOf(catalog, x.code, locale)}</span>
              <span className={who}>{x.who.join(", ")}</span>
            </span>
          ))}
        </span>
      </div>
    ) : null;
  const menuRow = (v: MenuVerdict) => {
    const menu = v.item.label[locale];
    return (
      <li key={v.item.code} className="flex min-h-12 flex-col justify-center border-t border-line first:border-t-0">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5 py-3">
            <span className="text-[17px] font-bold leading-[1.3] tracking-[-0.03em]">{menu}</span>
            <span className="flex flex-wrap gap-x-2.5 text-[12.5px] font-medium leading-[1.4]">
              {v.likedBy.length ? <span className="text-violet-ink">{t("plan.likedBy", { names: v.likedBy.join(", ") })}</span> : null}
              {v.milder ? <span className="text-muted">{t("plan.milder")}</span> : null}
              {v.reasons.map((r, i) => (
                <span key={i} className="text-muted">
                  {reasonText(r, locale, t)}
                </span>
              ))}
            </span>
          </div>
          {v.status === "ok" ? (
            <div className="flex shrink-0 items-center gap-1 pt-1">
              <a href={mapUrl(menu)} target="_blank" rel="noopener noreferrer" aria-label={`${menu} · ${t("plan.findPlace")}`} className="grid h-11 w-9 place-items-center text-muted">
                <Icon name="map" size={20} strokeWidth={1.8} />
              </a>
              <ShareTextButton text={t("plan.proposal", { menu })} label={t("plan.propose")} doneLabel={t("plan.proposed")} className="inline-flex h-8 items-center whitespace-nowrap rounded-full bg-violet-soft px-3 text-[13px] font-bold text-violet-ink" />
            </div>
          ) : null}
        </div>
      </li>
    );
  };

  const h2 = "text-[17px] leading-[1.3] tracking-[-0.035em]";
  const count = "inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-violet-soft px-2.5 text-[14px] font-extrabold text-violet-ink";
  const sum = "flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-bold";
  return (
    <div className="flex flex-1 flex-col">
      <TopBar back={back} label={t("common.back")} center={<h1 className="truncate text-center text-[16px] font-bold tracking-[-0.03em]">{t("plan.menuTitle")}</h1>} />
      <ul className="flex flex-wrap gap-2 px-5 pt-2">
        {diners.map((d) => (
          <li key={d.key} className="inline-flex h-8 items-center rounded-full bg-violet-pale px-3 text-[13px] font-bold text-violet-ink">
            {d.name}
          </li>
        ))}
      </ul>

      <section aria-labelledby="avoid" className="relative mx-4 mt-5 flex flex-col">
        {brief.allergens.length || brief.dislikes.length || brief.diets.length || brief.spicy || check.length ? (
          <div className="card relative px-4 pb-2 pt-4">
            <h2 id="avoid" className={`${h2} mb-2 w-fit`}>
              {t("plan.mustAvoid")}
            </h2>
            {avoidRow(t("plan.allergy"), brief.allergens, ALLERGENS, true)}
            {check.length ? (
              <div className="row">
                <span className={label}>{t("plan.reasonCheckAllergy")}</span>
                <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">
                  {check.map((x) => (
                    <span key={x.code} className="flex items-center gap-1.5">
                      <span className="text-[15px] font-semibold leading-[1.4]">{x.code === ALLERGY_NOTE_CODE ? t("safety.note") : labelOf(ALLERGENS, x.code, locale)}</span>
                      <span className={who}>{x.who.join(", ")}</span>
                    </span>
                  ))}
                </span>
              </div>
            ) : null}
            {avoidRow(t("plan.dislike"), brief.dislikes, DISLIKES)}
            {avoidRow(t("plan.diet"), brief.diets, DIETS)}
            {brief.spicy ? (
              <div className="row">
                <span className={label}>{t("plan.spicy")}</span>
                <span className="flex flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                  <ChiliMeter level={brief.spicy.level} size={16} />
                  <span className={who}>{t("plan.spicyUpTo", { level: SPICY_LEVELS[brief.spicy.level]?.[locale] ?? "" })}</span>
                  <span className={who}>{brief.spicy.who.join(", ")}</span>
                </span>
              </div>
            ) : null}
            {brief.alcohol.length ? (
              <div className="row">
                <span className={label}>{t("plan.alcohol")}</span>
                <span className="flex flex-1 flex-col gap-1 text-[14px] font-medium leading-[1.45]">
                  {brief.alcohol.map((a) => (
                    <span key={a.who}>
                      <span className="font-semibold">{a.who}</span> <span className="text-muted">{[alcoholLabel(a.level, locale), ...a.kinds.map((k) => labelOf(ALCOHOL_KINDS, k, locale))].join(" · ")}</span>
                    </span>
                  ))}
                </span>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <h2 id="avoid" className="sr-only">
              {t("plan.mustAvoid")}
            </h2>
            <p className="card px-4 py-4 text-[14px] font-medium text-muted">{t("plan.nothingToAvoid")}</p>
          </>
        )}
      </section>

      {note ? (
        <section className="relative mx-4 mt-4 flex flex-col gap-1 rounded-[20px] bg-violet-wash px-4 py-3.5">
          <span className="text-[13px] font-extrabold text-violet-ink">{t("plan.order")}</span>
          <p className="text-[14px] font-medium leading-[1.55] text-ink-2">
            {note}{" "}
            <CopyButton text={note} label={t("plan.copy")} doneLabel={t("plan.copied")} className="inline-flex min-h-8 items-center text-[13px] font-bold text-violet underline underline-offset-4" />
          </p>
        </section>
      ) : null}

      <section aria-labelledby="ok" className="relative mx-4 mt-4 flex flex-col">
        <div className="card relative px-4 pb-2 pt-4">
          <div className="mb-1 flex min-h-8 items-center justify-between">
            <h2 id="ok" className={h2}>
              {t("plan.okMenus")}
            </h2>
            <span className={count}>{ok.length}</span>
          </div>
          <ul className="flex flex-col">{ok.slice(0, 8).map(menuRow)}</ul>
        </div>
      </section>

      {soft.length ? (
        <div className="card relative mx-4 mt-4 px-4">
          <details>
            <summary className={sum}>
              {t("plan.softMenus")} <span className="text-[13px] font-semibold text-muted">{soft.length}</span>
            </summary>
            <ul className="flex flex-col pb-2">{soft.map(menuRow)}</ul>
          </details>
          {avoid.length ? (
            <details className="border-t border-line">
              <summary className={sum}>
                {t("plan.avoidMenus")} <span className="text-[13px] font-semibold text-muted">{avoid.length}</span>
              </summary>
              <ul className="flex flex-col pb-2">{avoid.map(menuRow)}</ul>
            </details>
          ) : null}
        </div>
      ) : avoid.length ? (
        <div className="card relative mx-4 mt-4 px-4">
          <details>
            <summary className={sum}>
              {t("plan.avoidMenus")} <span className="text-[13px] font-semibold text-muted">{avoid.length}</span>
            </summary>
            <ul className="flex flex-col pb-2">{avoid.map(menuRow)}</ul>
          </details>
        </div>
      ) : null}

      <p className="mx-6 pb-6 pt-4 text-[12.5px] font-medium leading-normal text-subtle">{t("plan.menuNote")}</p>
      <ShareBar plain={memo} named={memoNamed} label={t("plan.share")} doneLabel={t("plan.sent")} namesLabel={t("plan.withNames")} />
    </div>
  );
}
