import { formatSpec, monthName, weekdayLong } from "@readme/core";
import Link from "@/components/AppLink";
import { SeeAnswers } from "@/components/SeeAnswers";
import { Suspense } from "react";
import { Avatar } from "@/components/Avatar";
import { Notebook } from "@/components/Binder";
import { TOP_ICON_BTN, TopBar } from "@/components/chrome";
import { GiftPicksBody, PicksDisclosure } from "@/components/GiftPicksView";
import { Icon } from "@/components/marks";
import { PicksContent, PicksPending } from "@/components/PicksContent";
import { PicksStage } from "@/components/PicksStage";
import type { PersonReminderProps } from "@/lib/pages/person-reminder.data";
import { makeT } from "@/lib/t";

// 선물 고르기(시안 G2): 스프링 노트 위에 날짜 머리(큰 날 · 달 · 요일 · 사람 · D-day) → 점선 → 제목 + 다시 고르기 → 고른 까닭 → 가격대 칩 → 1순위 큰 카드 + 나머지 줄.
// 노트 위로 고개를 내미는 캐릭터는 없다(위쪽을 비우지 않는다)
export function PersonReminderView({ locale, contactId, avatar, name, spec, next, event, picksOn, skip, again, eventKnown, answered, picks }: PersonReminderProps) {
  const t = makeT(locale);
  const dday = next ? (next.daysUntil === 0 ? t("start.today") : `D-${next.daysUntil}`) : "";
  return (
    <>
      {/* 답이 온 사람의 선물 고르기로 곧장 왔으면(홈 연말 카드) 그 답장 알림은 읽은 것으로 */}
      {answered ? <SeeAnswers contactId={contactId} /> : null}
      <TopBar
        back={`/people/${contactId}`}
        label={t("common.back")}
        right={
          <Link href="/privacy#reminders" aria-label={t("privacy.reminders")} className={TOP_ICON_BTN}>
            <Icon name="bell" size={23} strokeWidth={1.8} />
          </Link>
        }
      />

      {/* 쿠팡 파트너스 대가성 고지: 위 막대 바로 아래, 날짜 머리·제목·노트보다 먼저(맨 위). 선물이 그려지기 전에도 먼저 보인다 */}
      {picksOn ? <PicksDisclosure text={t("picks.disclosure")} className="mx-4 mt-2" /> : null}

      <Notebook className="ml-6 mr-4 mt-2.5" pageClassName="min-h-[600px] pb-6 pt-4">
        {/* 홈·달력·알림에서 챙길 날(생일·기념일·크리스마스)을 짚어 열었을 때만 그 날을 머리로. 사람 화면의 '선물 고르기'처럼 날을 정하지 않고 열면 생일이라고 단정하지 않는다 */}
        {eventKnown && next && spec ? (
          <>
            {/* 눈으로는 날짜 머리가 알리고, 읽어 줄 때는 제목 한 줄('엄마 칠순까지 7일 남았어요') */}
            <h1 className="sr-only">{next.daysUntil === 0 ? t("reminder.today", { event }) : t("reminder.left", { event, n: next.daysUntil })}</h1>
            <div aria-hidden="true" className="flex items-end gap-2">
              <span className="text-[54px] font-extrabold leading-[0.9] tracking-[-0.05em]">{next.date.d}</span>
              <span className="flex flex-col">
                <span className="text-[13px] font-semibold text-muted">{monthName(next.date.m, locale)}</span>
                <span className="text-[17px] font-bold leading-[1.3]">{weekdayLong(next.date, locale)}</span>
              </span>
              <span className="ml-auto flex min-w-0 items-center gap-1.5 pb-0.5">
                <Avatar config={avatar} size={30} label={name} decorative />
                <span className="min-w-0 truncate text-[14px] font-bold">{event}</span>
                <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full bg-violet px-[9px] text-[12px] font-extrabold text-white">{dday}</span>
              </span>
            </div>
            {spec.calendar === "lunar" ? <p className="mt-1.5 text-[12px] font-medium text-muted">{formatSpec(spec, locale)}</p> : null}
          </>
        ) : eventKnown ? (
          <div className="flex items-center gap-2.5">
            <Avatar config={avatar} size={30} label={name} decorative />
            <h1 className="min-w-0 truncate text-[17px] font-extrabold tracking-[-0.035em]">{event}</h1>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <Avatar config={avatar} size={40} label={name} decorative />
            <h1 className="min-w-0 text-[17px] font-extrabold leading-[1.3] tracking-[-0.035em]">{t("reminder.giftFor", { name })}</h1>
          </div>
        )}
        <div aria-hidden="true" className="mb-3.5 mt-4 border-t-[1.5px] border-dashed border-dash" />

        {picksOn ? (
          <section id="picks" aria-labelledby="picks-title" className="relative flex scroll-mt-2 flex-col">
            {/* 제목 줄 오른쪽 끝은 다시 고르기(다 고르면 GiftPicksBody가 그 자리에 올린다. 고르는 동안은 .picks-again-slot이 숨어 제목이 폭을 다 쓴다) */}
            <div className="flex items-start gap-2">
              <h2 id="picks-title" className="min-w-0 flex-1 text-[17px] leading-[1.4] tracking-[-0.035em] [text-wrap:balance]">
                <span className="picks-t-done">{t("picks.titleFor", { name })}</span>
                <span className="picks-t-busy">{t("picks.titleBusy", { name })}</span>
              </h2>
              <span aria-hidden="true" className="picks-again-slot h-8 w-24 shrink-0" />
            </div>
            {/* 고르는 동안은 꼬마 마법사 장면, 다 고르면 번쩍임 뒤에 선물이 나온다. 다시 고르면 key가 바뀌어 장면을 다시 보인다 */}
            <PicksStage key={skip.join(",")} lines={[1, 2, 3, 4].map((n) => t(`picks.loading.${n}` as "picks.loading.1", { name }))} shout={t("picks.shout")}>
              <Suspense fallback={<PicksPending />}>
                <PicksContent>
                  <GiftPicksBody picks={picks} locale={locale} again={again} />
                </PicksContent>
              </Suspense>
            </PicksStage>
          </section>
        ) : null}
      </Notebook>

      <div className="page-end" />
    </>
  );
}
