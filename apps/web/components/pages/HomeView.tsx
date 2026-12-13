import { diffDays, eventPath, formatDayFull, formatMonthDay, holidayKey, mostRecentlyViewed, nextHoliday, yearEnd, type UpcomingEvent } from "@readme/core";
import Link from "@/components/AppLink";
import { Avatar } from "@/components/Avatar";
import { Wordmark } from "@/components/chrome";
import { HolidayArt } from "@/components/HolidayArt";
import { EventCard, GiftGlyph, HeroBig, HeroLabel, HeroSub, MemoCard, SectionHead } from "@/components/HomeParts";
import { FirstMemoCard, FirstPeopleCard } from "@/components/HomeStart";
import { Mascot } from "@/components/Mascot";
import { ReplyAlertsPrompt } from "@/components/native";
import { NotificationBell, type BellItem } from "@/components/NotificationBell";
import { ProfileMenu } from "@/components/ProfileMenu";
import { ReviewMoment } from "@/components/ReviewAsk";
import { Pill, VioletCard } from "@/components/ui";
import { eventName, eventsFor } from "@/lib/events";
import type { HomeData } from "@/lib/pages/home.data";
import { displayName } from "@/lib/person";
import { makeT } from "@/lib/t";

// 홈(챙길 날) 시안 A5: 머리(기억해U 로고 · 종 · 내 얼굴) → 오늘 날짜 → 보라 카드(가장 가까운 챙길 날: 이름 · 'n일 남았어요' · 날짜 · 알약 단추)
// → 다가오는 날(얼굴 카드 가로 줄, 달력 링크) → 최근 메모(2열 카드, 사람 메모장으로).
// 보라 카드: 사람 기념일이 두 달 안에 있으면 그 사람 카드. 하나도 없을 때만 30일 안의 명절·챙기는 날, 그것도 없으면 '새 친구 추가해 봐요'. 변형들도 같은 보라 카드.
// 연말(크리스마스 45일 전~당일)엔 더 가까운 사람 기념일이 없으면(사람이 하나도 없을 때 포함) 크리스마스 카드(감성 문구 + 상태를 따라가는 단추)가 보라 카드 자리를 채운다.
// 처음 쓰는 사람의 빈 홈(components/HomeStart.tsx): 아무도 없으면 '다가오는 날 없어요' 빈 상자 자리를 사람 칩 카드가, 메모가 하나도 없으면 최근 메모 자리를 첫 메모 카드가 채운다. 단계를 마치면 알아서 평소 홈으로 돌아간다.

/** 보라 카드 머리 큰 글: 'n일 남았어요' · 내일이에요 · 오늘이에요 */
function daysText(n: number, t: ReturnType<typeof makeT>): string {
  return n === 0 ? t("home.bigToday") : n === 1 ? t("home.bigTomorrow") : t("home.bigLeft", { n });
}

/** 보라 카드 아래 얼굴 한 명 + 단추(연말·명절) 줄: 얼굴은 흰 테두리 동그라미 */
const FACE_RING = "relative flex h-[38px] w-[38px] shrink-0 overflow-hidden rounded-full shadow-[0_0_0_2px_rgba(255,255,255,0.9)] before:absolute before:-inset-[3px] before:content-['']";

export function HomeView({ locale, avatar, today, people, answers, memos, isAdmin }: HomeData) {
  const t = makeT(locale);
  // 물어보기에 온 답장(아직 안 본 것)은 오른쪽 위 종에 모은다. 누르면 그 사람 화면, 열면 읽은 것으로
  const rtf = new Intl.RelativeTimeFormat("ko", { numeric: "auto" });
  const ago = (min: number) => {
    if (min < 1) return t("home.justNow");
    if (min < 60) return rtf.format(-min, "minute");
    if (min < 60 * 24) return rtf.format(-Math.round(min / 60), "hour");
    return rtf.format(-Math.round(min / (60 * 24)), "day");
  };
  const events = eventsFor(people, today);
  const nearest = events.find((e) => e.daysUntil <= 60) ?? null;
  // 연말(크리스마스 45일 전~당일): 사람이 있든 없든 더 가까운 사람 기념일이 없으면 크리스마스 카드(D-day는 크리스마스까지)
  const xmasAt = yearEnd(today);
  const xmas = xmasAt && (!nearest || xmasAt.daysUntil < nearest.daysUntil) ? xmasAt : null;
  const next = xmas ? null : nearest;
  const personOf = (contactId: string) => people.find((p) => p.contactId === contactId) ?? null;
  // 연말 카드의 흐름: 단추 앞에 사람 한 명(얼굴)을 보이고, 단추는 그 사람의 선물 고르기 화면(크리스마스용 ?xmas=1)으로 간다.
  // 그 사람은 답이 온 사람이 있으면 그 사람, 아니면 가장 최근에 사람 화면을 연 사람. 얼굴을 누르면(사람이 여럿일 때) 사람들에서 다른 한 명을 고른다. 아직 사람이 없으면 사람 추가 → 물어보기로
  const answeredIds = [...new Set(answers.map((a) => a.contactId))].filter((id) => personOf(id));
  const answeredFirst = answeredIds[0] ? personOf(answeredIds[0]) : null;
  const xmasPerson = answeredFirst ?? mostRecentlyViewed(people);
  const bellItems: BellItem[] = answers.map((a) => {
    const who = personOf(a.contactId);
    const name = who ? displayName(who) : a.label;
    return { id: a.id, href: `/people/${a.contactId}`, avatar: who?.avatar ?? null, name: name || t("notif.answeredAnon"), title: name ? t("notif.answered", { name }) : t("notif.answeredAnon"), when: ago(a.minutes) };
  });
  const nextPerson = next ? personOf(next.contactId) : null;
  // 같은 날 챙길 날이 여럿이면 모두 보인다. 얼굴·단추는 사람마다 하나
  const nextGroup = next ? events.filter((e) => e.daysUntil === next.daysUntil) : [];
  // 사람마다 하나: 그 사람의 생일·기념일이 있으면 그것, 한 번만 있는 날(약속)뿐이면 그것(선물 힌트 단추는 선물 날에만)
  const nextFaces = [
    ...nextGroup
      .reduce((m, e) => {
        const cur = m.get(e.contactId);
        if (!cur || (cur.once && !e.once)) m.set(e.contactId, e);
        return m;
      }, new Map<string, UpcomingEvent>())
      .values(),
  ];
  // 사람 기념일이 두 달 안에 하나도 없을 때만: 30일 안에 오는 명절·챙기는 날 중 가장 가까운 하나
  const holiday = next || xmas ? null : nextHoliday(today);
  // 보라 카드 단추는 세 명까지(그보다 많으면 나머지는 아래 얼굴 카드 줄에 남는다)
  const pillFaces = nextFaces.slice(0, 3);
  const pillIds = new Set(pillFaces.map((e) => e.contactId));
  // 보라 카드 다음의 날들: 보라 카드가 사람의 날이면 그 카드에 단추가 있는 사람의 그 날은 빼고
  const followUps = events.filter((e) => !(next && e.daysUntil === next.daysUntil && pillIds.has(e.contactId)));

  const heroProps = { "aria-label": t("home.upcoming"), mascot: <Mascot pose={3} size={117} />, className: "mx-4 mt-3.5 shrink-0" } as const;

  let heroCard: React.ReactNode;
  if (next) {
    const first = eventName(next, t, locale);
    const label =
      nextFaces.length > 1
        ? `${first} ${t("home.others", { n: nextFaces.length - 1 })}`
        : nextGroup.length > 1
          ? nextGroup
              .slice(0, 2)
              .map((e) => eventName(e, t, locale))
              .join(" · ")
          : first;
    // 생일·기념일 단추: 선물 힌트로. 한 번만 있는 날(약속)은 선물과 상관없으니 그 사람 메모장으로
    heroCard = (
      <VioletCard {...heroProps}>
        <HeroLabel lead={<Avatar config={nextPerson?.avatar ?? null} size={28} label={next.name} decorative />} href={nextFaces.length > 1 ? undefined : `/people/${next.contactId}`}>
          {label}
        </HeroLabel>
        <HeroBig>{daysText(next.daysUntil, t)}</HeroBig>
        <HeroSub>{formatDayFull(next.date, locale)}</HeroSub>
        <div className="mt-4 flex flex-wrap gap-2">
          {pillFaces.length > 1
            ? pillFaces.map((e, i) =>
                e.once ? (
                  <Pill key={e.contactId} tone={i === 0 ? "white" : "glass"} href={eventPath(e)} aria-label={t("home.notebookFor", { name: e.name })}>
                    {t("memo.tab")} · {e.name}
                  </Pill>
                ) : (
                  <Pill key={e.contactId} tone={i === 0 ? "white" : "glass"} href={eventPath(e)} icon={i === 0 ? <GiftGlyph /> : undefined}>
                    {t("home.hintsFor", { name: e.name })}
                  </Pill>
                ),
              )
            : (() => {
                const e = pillFaces[0] ?? next;
                const notebook = `/people/${e.contactId}`;
                return e.once ? (
                  <Pill tone="white" href={notebook} aria-label={t("home.notebookFor", { name: e.name })}>
                    {t("memo.tab")}
                  </Pill>
                ) : (
                  <>
                    <Pill tone="white" href={eventPath(e)} icon={<GiftGlyph />}>
                      {t("home.giftHint")}
                    </Pill>
                    <Pill tone="glass" href={notebook}>
                      {t("memo.tab")}
                    </Pill>
                  </>
                );
              })()}
        </div>
      </VioletCard>
    );
  } else if (xmas) {
    // 사람이 없으면: 챙기고 싶은 사람을 더하고(사람 추가) → 곧바로 그 사람에게 물어보기(받고 싶은 것) → 답이 오면 이 카드가 알려 주며 선물 고르기로. 사람이 있으면 곧장 선물 고르기
    const pickHref = xmasPerson && people.length > 1 ? "/people?pick=1&me=0&to=gift&xmas=1" : null;
    heroCard = (
      <VioletCard {...heroProps}>
        <HeroLabel lead={<HolidayArt id="christmas" size={26} />}>{t("home.yearEnd")}</HeroLabel>
        <HeroBig>{daysText(xmas.daysUntil, t)}</HeroBig>
        {/* 답이 온 사람이 있으면 그 소식이 곧 문구(누가 답했는지), 아니면 감성 문구 */}
        <HeroSub loose>
          {answeredFirst
            ? answeredIds.length > 1
              ? t("home.yearEndAnswered", { name: displayName(answeredFirst), n: answeredIds.length - 1 })
              : t("notif.answered", { name: displayName(answeredFirst) })
            : t("home.yearEndLine")}
        </HeroSub>
        <div className="mt-4 flex items-center gap-2">
          {xmasPerson ? (
            <>
              {pickHref ? (
                <Link href={pickHref} aria-label={displayName(xmasPerson)} className={FACE_RING}>
                  <Avatar config={xmasPerson.avatar} size={38} label={displayName(xmasPerson)} decorative />
                </Link>
              ) : (
                <span className={FACE_RING}>
                  <Avatar config={xmasPerson.avatar} size={38} label={displayName(xmasPerson)} />
                </span>
              )}
              <Pill tone="white" href={`/people/${xmasPerson.contactId}/reminder?xmas=1`} icon={<GiftGlyph />}>
                {t("home.yearEndGift")}
              </Pill>
            </>
          ) : (
            <Pill tone="white" href="/people/new?xmas=1">
              {t("home.yearEndAdd")}
            </Pill>
          )}
        </div>
      </VioletCard>
    );
  } else if (holiday) {
    // 사람이 있으면 그 중 골라 선물 힌트로(사람들 고르기), 없으면 먼저 사람부터
    heroCard = (
      <VioletCard {...heroProps}>
        <HeroLabel lead={<HolidayArt id={holiday.id} size={26} />}>{t(holidayKey(holiday.id))}</HeroLabel>
        <HeroBig>{daysText(holiday.daysUntil, t)}</HeroBig>
        <HeroSub>{formatDayFull(holiday.date, locale)}</HeroSub>
        <div className="mt-4 flex flex-wrap gap-2">
          {people.length ? (
            <Pill tone="white" href="/people?pick=1&me=0&to=gift" icon={<GiftGlyph />}>
              {t("plan.gift")}
            </Pill>
          ) : (
            <Pill tone="white" href="/people/new">
              {t("home.addPerson")}
            </Pill>
          )}
        </div>
      </VioletCard>
    );
  } else {
    // 챙길 날이 하나도 없다: 첫 사람을 더하게. 사람은 있는데 날짜를 아는 사람이 없으면 생일·기념일을 물어볼 수도 있다
    heroCard = (
      <VioletCard {...heroProps}>
        <HeroBig first>{t("home.newFriend")}</HeroBig>
        <div className="mt-4 flex flex-wrap gap-2">
          <Pill tone="white" href="/people/new">
            {t("home.addPerson")}
          </Pill>
          <Pill tone="glass" href="/request" aria-label={people.length ? t("home.askDates") : undefined}>
            {t("home.ask")}
          </Pill>
        </div>
      </VioletCard>
    );
  }

  const memoWhen = (m: HomeData["memos"][number]) => {
    const ago = diffDays(m.at, today);
    return ago <= 0 ? t("start.today") : ago === 1 ? t("home.yesterday") : `${m.at.y === today.y ? "" : `${m.at.y}년 `}${formatMonthDay(m.at, locale)}`;
  };

  return (
    <>
      {/* 기록을 저장하고 돌아온 직후면(앱에서만, 며칠 써 본 사람에게만) 스토어 리뷰 부탁 */}
      <ReviewMoment source="saved" when="saved" delay={2500} />
      <header className="relative mt-1 flex h-11 shrink-0 items-center justify-between pl-[22px] pr-4">
        <Wordmark size={22} locale={locale} />
        <div className="flex items-center gap-0.5">
          <NotificationBell items={bellItems} labels={{ title: t("notif.title"), empty: t("notif.empty") }} />
          <ProfileMenu avatar={avatar} admin={isAdmin} labels={{ menu: t("home.profileMenu"), profile: t("profile.title"), admin: t("home.adminMenu"), signOut: t("privacy.signOut") }} />
        </div>
      </header>

      <p className="mx-[22px] mt-1.5 shrink-0 text-[15px] font-semibold leading-[1.2] text-muted">{formatDayFull(today, locale)}</p>

      {heroCard}

      {/* 답장을 기다리는 중인데 아직 알림을 안 켰으면(앱에서만) 알림 켜기 단추 */}
      {people.some((p) => p.asking?.state === "active") ? <ReplyAlertsPrompt label={t("home.replyAlerts")} className="mx-[22px] mt-3 self-start" /> : null}

      {/* 다가오는 날: 얼굴 카드 가로 줄. 누르면 그 사람 화면, 제목 옆 '달력'은 월별 달력. 빈 상자 자리: 아무도 없으면 사람 칩 카드('누구부터 챙겨 볼까요?', 누르면 그 이름·폴더·얼굴로 사람 추가하기), 사람은 있는데 날이 없으면 빈 상자 */}
      <SectionHead title={t("home.upcoming")} href="/calendar" linkText={t("home.calendar")} linkLabel={t("home.openCalendar")} />
      {followUps.length ? (
        <div className="mt-2.5 flex shrink-0 gap-2.5 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {followUps.slice(0, 10).map((e) => (
            <EventCard
              key={`${e.contactId}-${e.kind}-${e.label ?? ""}`}
              href={`/people/${e.contactId}`}
              avatar={personOf(e.contactId)?.avatar ?? null}
              name={eventName(e, t, locale)}
              date={formatDayFull(e.date, locale)}
              badge={e.daysUntil === 0 ? t("start.today") : `D-${e.daysUntil}`}
            />
          ))}
        </div>
      ) : people.length === 0 ? (
        <FirstPeopleCard t={t} />
      ) : (
        <p className="mx-4 mt-2.5 flex h-[72px] shrink-0 items-center justify-center rounded-[24px] bg-white text-[14px] font-semibold text-muted">{t("cal.upcomingEmpty")}</p>
      )}

      {/* 최근 메모: 사람 메모장에 적은 글(여러 사람에게 쓴 같은 글은 한 장). 누르면 그 사람(여럿이면 첫 사람) 화면. 하나도 없으면 그 자리가 첫 메모 카드(사람이 딱 한 명이면 그 사람을 붙여서 연다) */}
      {memos.length ? (
        <>
          <SectionHead title={t("home.recentMemos")} href="/people" linkText={t("home.all")} />
          <div className="mx-4 mt-2.5 grid shrink-0 grid-cols-2 gap-2.5">
            {memos.map((m) => {
              const who = m.contactIds.flatMap((id) => personOf(id) ?? []).map((p) => ({ avatar: p.avatar, name: displayName(p) }));
              return <MemoCard key={m.id} href={`/people/${m.contactIds[0]}`} people={who} body={m.body} when={memoWhen(m)} />;
            })}
          </div>
        </>
      ) : (
        <>
          <SectionHead title={t("home.startMemo")} />
          <FirstMemoCard href={people.length === 1 ? `/voice?to=${people[0]!.contactId}` : "/voice"} t={t} />
        </>
      )}

      <div className="page-end min-h-0 flex-1" />
    </>
  );
}
