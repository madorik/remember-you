import { formatMonthDay, formatSpec, nextOccurrence, recordCompletion, solarToLunar } from "@readme/core";
import Link from "@/components/AppLink";
import { CompletionBar } from "@/app/(app)/people/[id]/CompletionBar";
import { EffectToast } from "@/app/(app)/people/[id]/EffectToast";
import { FavoriteStar } from "@/app/(app)/people/[id]/FavoriteStar";
import { NameEditor } from "@/app/(app)/people/[id]/NameEditor";
import { OrganizeRefresh } from "@/app/(app)/people/[id]/OrganizeRefresh";
import { PersonMenu } from "@/app/(app)/people/[id]/PersonMenu";
import { ViewBeacon } from "@/app/(app)/people/[id]/ViewBeacon";
import { FindButton, PersonBook, PersonBookProvider } from "@/app/(app)/people/[id]/PersonBook";
import { ResendLink } from "@/components/ResendLink";
import { TagEditor } from "@/app/(app)/people/[id]/TagEditor";
import { WelcomeToast } from "@/app/(app)/people/[id]/WelcomeToast";
import { cancelInvite } from "@/app/actions/request";
import { Avatar } from "@/components/Avatar";
import { lunarDots } from "@/components/BirthdayLine";
import { TopBar } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { filledSections, RememberedList } from "@/components/RememberedList";
import { RemindAsk } from "@/components/RemindAsk";
import { ReviewMoment } from "@/components/ReviewAsk";
import { SeeAnswers } from "@/components/SeeAnswers";
import { Pill } from "@/components/ui";
import { cardLabels } from "./MemoView";
import { personFolderLabels } from "@/lib/folders";
import type { T } from "@/lib/i18n";
import { defaultBookTab } from "@/lib/person-tab";
import type { PersonData } from "@/lib/pages/person.data";
import { makeT } from "@/lib/t";

function dayLeft(daysUntil: number, t: T) {
  return daysUntil === 0 ? t("start.today") : `D-${daysUntil}`;
}

export function PersonView({ locale, back, today, person: p, name, notes, tab, folders, answered, waiting, ai, remind }: PersonData) {
  const t = makeT(locale);
  // 적어 둔 항목만(중요한 순서). 생일·기념일도 이 목록의 첫 칸
  const filled = filledSections({ card: p.card, today, locale, t });
  const birthday = p.card.dates?.birthday ?? null;
  const nextBirthday = birthday ? nextOccurrence(birthday, today) : null;
  // 프로필 생일 줄: 양력 날짜 · 음력(음력 생일이면 적은 그대로, 양력 생일이면 그 날의 음력)
  const birthdayLunar = !birthday ? null : birthday.calendar === "lunar" ? { m: birthday.month, d: birthday.day, leap: birthday.leap } : nextBirthday ? solarToLunar(nextBirthday.date) : null;
  const editDates = `/people/${p.contactId}/edit?open=dates`;
  // 기억해 둔 것 작성률(질문 모음이 묻는 칸 중 채운 비율): 막대에 올리면 어느 항목 채우기가 남았는지(앞 셋 + 외 n개) 말풍선으로
  const rate = recordCompletion(p.card);
  const rateChips = rate.missing.map((section) => ({ section, label: t(`person.short.${section}` as "person.short.taste"), href: `/people/${p.contactId}/edit?open=${section}` }));
  const rateNames = rateChips.slice(0, 3).map((c) => c.label).join("·");
  const rateMessage = !rateChips.length ? t("person.rate.done") : rateChips.length > 3 ? t("person.rate.leftMore", { names: rateNames, n: rateChips.length - 3 }) : t("person.rate.left", { names: rateNames });
  // 말풍선 끝의 '물어보기': 물어보기 화면에는 항목을 여럿 미리 고르는 주소가 없어 가장 중요한 남은 항목 하나(topic)로 연다
  const rateAsk = rateChips[0] ? { label: t("person.askMore"), href: `/request?to=${p.contactId}&topic=${rateChips[0].section}` } : null;
  // 바인더가 처음 여는 칸: 주소(?tab=)가 먼저, 없으면 메모는 거의 없는데 기록이 풍부한 사람은 기억해 둔 것, 아니면 메모장
  const defaultTab = defaultBookTab(notes.length, filled.length);
  const displayName = p.name || name;

  return (
    <PersonBookProvider initialTab={tab ?? defaultTab}>
      {answered ? <SeeAnswers contactId={p.contactId} /> : null}
      {/* 물어본 답장을 확인하는 순간이 가장 좋을 때: 답을 읽을 틈을 두고 스토어 리뷰 부탁(앱에서만, 며칠 써 본 사람에게만).
          열자마자 읽음 처리로 화면이 다시 그려져 answered가 false가 되니, 조건부로 붙이지 않고 늘 붙여 둔다 */}
      <ReviewMoment source="answer" delay={4000} armed={answered} />
      {/* 말로·글로 적기를 저장하고 이 화면으로 왔을 때도 리뷰를 부탁할 좋은 순간(앱에서만, 기록을 막 저장한 직후에만) */}
      <ReviewMoment source="saved" when="saved" delay={4000} />
      {/* 위 줄(시안 V1): 뒤로 … 메모 찾기 · 즐겨찾기 하트 · ··· 메뉴(물어보기 · 선물 고르기 · 메모 가져오기 · 폴더 · 지우기). 사람 기록 공유하기는 개인정보 우려로 껐다(2026-11-21) */}
      <TopBar
        back={back}
        label={t("common.back")}
        right={
          <div className="flex items-center">
            <FindButton label={t("memo.search")} hasNotes={notes.length > 0} />
            <FavoriteStar contactId={p.contactId} initial={p.favorite} label={t("person.favorite")} />
            <PersonMenu
              contactId={p.contactId}
              name={name}
              folders={folders}
              mine={p.folderIds}
              labels={{
                more: t("person.moreMenu"),
                ask: t("person.askMore"),
                gift: t("person.pickGift"),
                importNotes: t("import.open"),
                folder: t("folder.label"),
                remove: t("common.delete"),
                folderSheet: personFolderLabels(t),
                sheet: {
                  open: t("person.remove"),
                  title: t("person.removeTitle", { name: displayName }),
                  body: t("person.removeBody", { name: displayName }),
                  remove: t("common.delete"),
                  cancel: t("common.cancel"),
                  close: t("common.close"),
                },
              }}
            />
          </div>
        }
      />

      <ViewBeacon contactId={p.contactId} />
      {/* 메모를 막 저장하고 왔으면 AI 정리가 끝날 즈음 화면을 다시 받아 온다 */}
      <OrganizeRefresh contactId={p.contactId} />
      {/* 정리가 끝나 방금 저장한 메모가 더한 것이 보이면 한 번 알리고 되돌리기를 준다 */}
      <EffectToast contactId={p.contactId} locale={locale} notes={notes.map((n) => ({ id: n.id, createdAt: n.createdAt, adds: n.adds }))} />
      {/* 온보딩에서 첫 메모를 저장하고 막 왔을 때(?welcome=1) 한 번 뜨는 알림 */}
      <WelcomeToast text={t("person.welcome", { name: displayName })} />
      {/* 첫 메모를 저장하고 막 왔으면 알림 받기를 한 번 묻는다(아래 시트, 환영 알림이 지나간 뒤) */}
      <RemindAsk locale={locale} contactId={p.contactId} line={remind.line} pushEnabled={remind.pushEnabled} webPushKey={remind.webPushKey} />

      {/* 프로필(시안 V1): 동그란 얼굴(흰 테두리 3px, 누르면 얼굴·부르는 말 꾸미기) · 이름 28/800 · 생일 줄(케이크 · 양력 · 음력 · D-day 알약) · 작성률 막대.
          폴더는 칩으로 두지 않고 ··· 메뉴의 '폴더'에서 */}
      <section aria-label={displayName} className="relative mx-[22px] mt-1 flex items-center gap-4">
        <Link href={`/people/${p.contactId}/profile`} aria-label={t("me.face")} className="block shrink-0 rounded-full shadow-[0_0_0_3px_#fff]">
          <Avatar config={p.avatar} size={80} label={t("avatar.of", { name: displayName })} />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col items-start">
          {/* 이어지지 않은 사람은 이름이 곧 내가 부르는 말이라 이름을 눌러 그 자리에서 고친다(이어진 사람의 이름은 그 사람 것이라 아래 태그로). 긴 이름은 두 줄까지 */}
          {p.personId ? (
            <h1 className="line-clamp-2 min-w-0 break-words text-[28px] leading-[1.15]">{displayName}</h1>
          ) : (
            <NameEditor contactId={p.contactId} initial={displayName} labels={{ edit: t("person.renameName"), save: t("common.save"), cancel: t("common.cancel"), error: t("common.error") }} />
          )}
          {/* 앱 사용자와 이어진 사람은 내가 단 태그도 이름 밑에서 바로 고친다 */}
          {p.personId ? (
            <div className="mt-1.5">
              <TagEditor
                contactId={p.contactId}
                initial={p.nickname}
                nameIsTag={false}
                labels={{
                  tag: t("person.relation"),
                  add: t("person.addTag"),
                  edit: t("common.edit"),
                  rename: t("person.rename"),
                  placeholder: t("person.relationPlaceholder"),
                  save: t("common.save"),
                  cancel: t("common.cancel"),
                  error: t("common.error"),
                }}
              />
            </div>
          ) : null}
          {/* 생일(적어 뒀을 때만): 케이크 · 양력 날짜 · 음력 · D-day */}
          {birthday ? (
            <span className="mt-[5px] inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[14px] font-semibold text-muted">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M4 20h16M5 20v-7h14v7M8 13v-3h8v3M12 10V7" />
                <path d="M12 4.2c.9.8.9 1.8 0 2.4-.9-.6-.9-1.6 0-2.4z" fill="currentColor" />
              </svg>
              <span>
                {nextBirthday ? formatMonthDay(nextBirthday.date, locale) : formatSpec(birthday, locale)}
                {birthdayLunar && nextBirthday ? <span> · {lunarDots(birthdayLunar, locale, t)}</span> : null}
              </span>
              {nextBirthday ? <span className="inline-flex h-6 items-center rounded-xl bg-violet px-[9px] text-[12px] font-extrabold text-white">{dayLeft(nextBirthday.daysUntil, t)}</span> : null}
            </span>
          ) : null}
          <div className="mt-2.5 w-full">
            <CompletionBar pct={rate.pct} label={t("person.rate", { pct: rate.pct })} message={rateMessage} chips={rateChips} ask={rateAsk} />
          </div>
        </div>
      </section>

      {/* 물어보고 답을 기다리는 중: 아직 아무도 안 연 링크는 여기서 취소한다 */}
      {waiting ? (
        <div className="mx-4 mt-3 flex min-h-12 items-center gap-2 rounded-2xl bg-violet-soft pl-4 pr-1.5">
          <Icon name="link" size={17} strokeWidth={2} className="shrink-0 text-violet" />
          <span className="flex min-w-0 flex-1 flex-col py-1.5">
            <span className="text-[13px] font-bold leading-[1.25]">{t("home.waiting")}</span>
            <span className="text-[11.5px] font-semibold leading-[1.3] text-muted">{t("person.waitingDays", { n: waiting.days })}</span>
          </span>
          <ResendLink locale={locale} contactId={p.contactId} className="flex min-h-11 shrink-0 items-center px-2 text-[13px] font-bold text-violet-ink disabled:opacity-50" />
          <form action={cancelInvite}>
            <input type="hidden" name="id" value={waiting.inviteId} />
            <input type="hidden" name="back" value={`/people/${p.contactId}`} />
            <button className="flex min-h-11 items-center px-2 text-[13px] font-bold text-red">{t("privacy.linkCancel")}</button>
          </form>
        </div>
      ) : null}

      {/* 노트(시안 V1): 메모장 칸(달별 메모 타임라인 + 오른쪽 아래 연필 단추) · 기억해 둔 것 칸(나 화면의 '나에 대한 기록'과 같은 목록, RememberedList) */}
      <PersonBook
        contactId={p.contactId}
        name={displayName}
        avatar={p.avatar}
        locale={locale}
        today={today}
        notes={notes.map((n) => ({ id: n.id, body: n.body, date: n.date, adds: n.adds, fx: n.fx }))}
        initialTab={tab ?? defaultTab}
        defaultTab={defaultTab}
        auto={tab == null}
        canWrite={ai}
        labels={{
          memo: t("memo.tab"),
          remembered: t("person.mineList"),
          write: t("memo.writeAbout", { name }),
          close: t("common.close"),
          del: t("common.delete"),
          added: t("memo.added"),
          delOnly: t("memo.deleteOnly"),
          delWith: t("memo.deleteWith"),
          edit: t("common.edit"),
          error: t("common.error"),
          fix: t("memo.fix"),
          save: t("common.save"),
          cancel: t("common.cancel"),
          search: t("memo.search"),
          searchEmpty: t("memo.searchEmpty"),
          find: t("memo.find"),
          back: t("common.back"),
          detail: t("memo.detail"),
          prevNote: t("memo.prevNote"),
          nextNote: t("memo.nextNote"),
          position: t("memo.position", { n: "{n}", total: "{total}" }),
          card: cardLabels(t),
          newBadge: t("memo.newBadge"),
        }}
        remembered={
          <RememberedList
            plain
            title={t("person.mineList")}
            filled={filled}
            editHref={`/people/${p.contactId}/edit`}
            sectionHref={(section) => `/people/${p.contactId}/edit?open=${section}`}
            editLabel={t("me.edit")}
            t={t}
            // 아직 아무것도 없을 때: 직접 적거나, 그 사람에게 물어보거나(물어보기 화면이 이 사람으로 열린다)
            empty={
              <div className="flex flex-wrap gap-2">
                <Pill href={editDates} tone="soft" icon={<Icon name="plus" size={17} strokeWidth={2.2} />}>
                  {t("person.write")}
                </Pill>
                <Pill
                  href={`/request?to=${p.contactId}`}
                  icon={
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                      <rect x="3" y="6" width="18" height="13" rx="3" />
                      <path d="M3.8 7.5l8.2 6 8.2-6" />
                    </svg>
                  }
                >
                  {t("person.askMore")}
                </Pill>
              </div>
            }
          />
        }
      />
    </PersonBookProvider>
  );
}
