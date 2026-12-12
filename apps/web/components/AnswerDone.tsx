import { SECTIONS_BY_IMPORTANCE, type Section } from "@readme/core";
import { Icon } from "./marks";
import { Mascot } from "./Mascot";
import { SectionIcon } from "./SectionIcon";
import { VioletCard } from "./ui";

type IconName = Parameters<typeof Icon>[0]["name"];

/**
 * 물어보기에 답한 뒤 화면(마음이 전해졌어요): 하트 든 캐릭터가 있는 보라 카드 · 보낸 항목 타일 · 기억해유를 쓰면 되는 것(로그인 안 한 사람만) · 아래 고정 버튼(children)
 */
export function AnswerDone({
  title,
  body,
  topics,
  labels,
  perks,
  alert,
  children,
}: {
  title: string;
  body: string;
  topics: Section[];
  labels: { sentTitle: string; topic: (s: Section) => string; perksTitle: string };
  /** 기억해유를 쓰면 되는 것. 로그인한 사람에게는 비운다 */
  perks: { icon: IconName; text: string }[];
  alert?: string;
  children: React.ReactNode;
}) {
  const shown = SECTIONS_BY_IMPORTANCE.filter((s) => topics.includes(s));
  const h2 = "text-[17px] leading-[1.3] tracking-[-0.035em]";
  return (
    <div className="flex flex-1 flex-col">
      <VioletCard className="mx-4 mt-3" bubble={false} mascot={<Mascot pose={4} size={104} />} mascotClassName="right-[6px] top-[8px]">
        <h1 className="mt-1 max-w-[176px] text-[26px] font-extrabold leading-[1.25] tracking-[-0.045em] text-white">{title}</h1>
        {/* 달(연보라 동그라미)이 카드 오른쪽 끝에서 154px 안쪽부터라(폭 358이면 x 204) 제목과 같은 폭(176)에서 줄을 바꾼다. 좁은 화면에서는 그만큼 더 좁게 */}
        <p className="mt-3 max-w-[min(176px,calc(100%-142px))] text-balance text-[15px] font-medium leading-[1.5] text-white/90">{body}</p>
      </VioletCard>

      {shown.length ? (
        <section className="card relative mx-4 mt-3.5 px-4 pb-4 pt-4">
          <h2 className={h2}>{labels.sentTitle}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {shown.map((s) => (
              <li key={s} className="relative flex min-h-12 items-center gap-2.5 rounded-2xl bg-violet-wash py-1.5 pl-2.5 pr-3 text-[13.5px] font-bold leading-[1.25]">
                <SectionIcon section={s} size={28} outline />
                <span className="min-w-0 flex-1">{labels.topic(s)}</span>
                <Icon name="check" size={16} strokeWidth={2.6} className="shrink-0 text-violet" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {perks.length ? (
        <section className="card relative mx-4 mt-3.5 px-4 pb-2 pt-4">
          <h2 className={h2}>{labels.perksTitle}</h2>
          <ul className="mt-2 flex flex-col">
            {perks.map((p) => (
              <li key={p.text} className="flex items-center gap-3 border-b border-line py-3 text-[15px] font-semibold leading-[1.4] last:border-b-0">
                <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-soft text-violet-ink">
                  <Icon name={p.icon} size={17} strokeWidth={1.9} />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="bottom-bar mt-auto flex flex-col items-center gap-2 bg-bg px-4 pt-4">
        {alert ? (
          <p role="alert" className="px-1 text-[13px] font-semibold text-red">
            {alert}
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
