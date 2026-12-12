import { SECTIONS_BY_IMPORTANCE, nextDay } from "@readme/core";
import { MyRecordList, recordRows } from "@/app/(app)/me/MyRecord";
import Link from "@/components/AppLink";
import { AvatarArt, avatarBackground } from "@/components/Avatar";
import { Notebook } from "@/components/Binder";
import { birthdayParts } from "@/components/BirthdayLine";
import { Icon } from "@/components/marks";
import { ShareMyRecord } from "@/components/ShareMyRecord";
import { Pill } from "@/components/ui";
import type { MeData } from "@/lib/pages/types";
import { shareParts } from "@/lib/share-record";
import { makeT } from "@/lib/t";

const PENCIL = (
  <>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </>
);

// 나(시안 N7): 머리에 얼굴(연필 배지)·이름·생일 D-day·'기록 공유하기' 알약, 그 밑 스프링 노트에 적어 둔 것(항목 제목 + 형광펜 값).
// 고치기는 /me/edit에서 항목을 펼쳐서
export function MeView({ locale, name, avatar, card, today }: MeData) {
  const t = makeT(locale);
  // 내가 적어 둔 것을 가족·친구에게 링크로 보내기(선물 칸은 '받고 싶은 것'이라 같이 보낸다). 링크에는 정보가 없고 받는 사람이 앱에서 연다
  const shareable = shareParts(SECTIONS_BY_IMPORTANCE, card, locale, t, { wishlist: true });
  const rows = recordRows(card, locale, t);
  // 생일은 이름 밑에: 올해(다음) 날짜와 D-day
  const birthday = card.dates?.birthday ?? null;
  const next = birthday ? nextDay(birthday, today) : null;
  const solar = birthday ? birthdayParts(birthday, today, locale).solar : null;

  return (
    <>
      <section className="mx-[22px] mt-3.5 flex items-center gap-4">
        <Link href="/me/avatar" aria-label={t("me.face")} className="relative flex shrink-0">
          <span className="block h-20 w-20 overflow-hidden rounded-full shadow-[0_0_0_3px_#fff]" style={{ background: avatarBackground(avatar) }}>
            <AvatarArt config={avatar} size={80} />
          </span>
          <span className="absolute -right-0.5 bottom-0 grid h-7 w-7 place-items-center rounded-full bg-white shadow-[0_1px_5px_rgba(37,35,58,0.12)]">
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4A3BC2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {PENCIL}
            </svg>
          </span>
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-[28px] font-extrabold tracking-[-0.04em]">{name}</h1>
          {solar ? (
            <div className="mt-[5px] flex items-center gap-1.5 text-sm font-semibold text-muted">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20h16M5 20v-7h14v7M8 13v-3h8v3M12 10V7" />
              </svg>
              <span>
                {solar} {t("dates.birthday")}
              </span>
              {next ? <span className="inline-flex h-6 items-center whitespace-nowrap rounded-xl bg-violet-soft px-[9px] text-xs font-extrabold text-violet-ink">{next.daysUntil === 0 ? t("start.today") : `D-${next.daysUntil}`}</span> : null}
            </div>
          ) : null}
          <ShareMyRecord
            parts={shareable}
            className="mt-2.5"
            labels={{ open: t("share.record"), title: t("share.recordTitle"), send: t("share.send"), shared: t("share.done"), copied: t("share.copied"), failed: t("share.failed"), busy: t("share.busy"), text: t("share.linkText"), close: t("common.close") }}
          />
        </div>
      </section>

      {/* 나에 대한 기록: 항목을 누르면 그 항목이 펼쳐진 고치는 화면 */}
      <div className="ml-6 mr-4 mt-6 flex flex-1 flex-col">
        <Notebook className="flex flex-1 flex-col" pageClassName="page-end flex-1 pt-3.5" ringsBottom={140}>
          <section aria-labelledby="mine-title">
            <div className="flex items-center justify-between">
              <h2 id="mine-title" className="text-[17px] font-extrabold tracking-[-0.035em]">
                {t("me.title")}
              </h2>
              <Link href="/me/edit" className="flex h-8 shrink-0 items-center gap-1 px-1 text-[13.5px] font-bold text-violet">
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5B4BD6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {PENCIL}
                </svg>
                {t("me.edit")}
              </Link>
            </div>
            {rows.length ? (
              <MyRecordList rows={rows} />
            ) : (
              <div className="pt-3">
                <Pill href="/me/edit" tone="soft" icon={<Icon name="plus" size={16} strokeWidth={2.4} />}>
                  {t("person.write")}
                </Pill>
              </div>
            )}
          </section>
        </Notebook>
      </div>
    </>
  );
}
