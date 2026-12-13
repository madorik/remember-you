"use client";

import type { AvatarConfig, DateSpec, YMD } from "@readme/core";
import { useEffect } from "react";
import { Avatar } from "@/components/Avatar";
import { CuteTopicIcon } from "@/components/CuteTopicIcon";
import { Icon } from "@/components/marks";
import { Mascot } from "@/components/Mascot";
import { useDialog } from "@/components/Sheet";
import { Pill } from "@/components/ui";
import { checkedCount, dateFromInput, dateInputValue, groupState, proposalValue, undoable, type ProposalGroup, type ProposalLine } from "@/lib/remember";
import { groupResults, lineText, resultKind, type PersonResult } from "@/lib/save-result";
import type { RememberFlow } from "./useRemember";

export interface SaveCardLabels {
  /** "엄마, 아빠 메모장에 저장했어요"(이름은 이미 채워 둔다). 빈 글이면 첫 줄을 보이지 않는다(사람 화면에서 고친 메모·'기억해 둘 것 찾기') */
  saved: string;
  organizing: string;
  added: string;
  nothing: string;
  known: string;
  failed: string;
  limit: string;
  reverted: string;
  /** "{name} 보기" */
  view: string;
  undo: string;
  /** 계속 쓰기(온보딩에는 없다) */
  more: string;
  /** 이렇게 기억해 둘까요? */
  ask: string;
  /** 기억해 두기 */
  confirm: string;
  /** 그냥 둘게요 */
  skip: string;
  /** 메모를 아직 저장하지 않은 카드의 첫 줄(사람을 못 골라 AI가 사람을 찾았다): 부른 쪽이 saved 자리에 채운다 */
  found: string;
  /** 직접 고를게요(저장 전 메모 카드의 그냥 둘게요 자리) */
  pick: string;
  /** 날짜 바꾸기(날짜 칸의 이름) */
  date: string;
  /** "{name} 모두 고르기"(한 사람 묶음을 켜고 끄는 단추의 이름) */
  group: string;
  /** 새 사람 묶음의 작은 표시(새로) */
  newBadge: string;
}

/** 카드 문구에서 부른 쪽이 따로 채우는 것(첫 줄 saved · 새로 표시 newBadge)을 뺀 나머지 */
export type CardLabels = Omit<SaveCardLabels, "saved" | "newBadge">;

/** 줄 앞의 동그란 표시: 한 일은 보라 체크, 못 한 일·할 게 없던 일은 속이 빈 점선 동그라미 */
function Mark({ ok }: { ok: boolean }) {
  return ok ? (
    <span aria-hidden="true" className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-violet text-white">
      <Icon name="check" size={15} strokeWidth={2.8} />
    </span>
  ) : (
    <span aria-hidden="true" className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-[#B9AFEE]">
      <span className="block h-[5px] w-[5px] rounded-full bg-[#B9AFEE]" />
    </span>
  );
}

/** 줄·묶음 끝의 체크 표시: 켜짐 보라 체크 · 일부 보라 줄 · 꺼짐 빈 동그라미 */
function Tick({ state }: { state: "all" | "some" | "none" }) {
  return state === "none" ? (
    <span aria-hidden="true" className="block h-6 w-6 shrink-0 rounded-full border-[1.5px] border-[#B9AFEE] bg-white" />
  ) : (
    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet text-white">
      {state === "all" ? <Icon name="check" size={14} strokeWidth={2.8} /> : <span className="block h-[2.5px] w-2.5 rounded-full bg-white" />}
    </span>
  );
}

/** YYYY-MM-DD(오늘 이후만 고르게 할 때의 아래 한도) */
const iso = (d: YMD) => `${String(d.y).padStart(4, "0")}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;

/** 한 줄: 아이콘 · 칸 · 값(눌러 켜고 끈다) · 풀어 읽은 말 · 날짜 칸 */
function Line({
  line,
  on,
  date,
  today,
  busy,
  labels,
  onToggle,
  onDate,
}: {
  line: ProposalLine;
  on: boolean;
  /** 사람이 고친 날짜(없으면 제안한 날짜) */
  date: DateSpec | null;
  today: YMD;
  busy: boolean;
  labels: SaveCardLabels;
  onToggle: () => void;
  onDate: (d: DateSpec) => void;
}) {
  const once = line.item.target === "dates.plan";
  // 날짜 칸이 있는 줄은 값(집들이)만, 나머지는 더하기 그대로 · 바꾸기 '땅콩으로 바꾸기' · 빼기 '땅콩 빼기'
  const value = line.value.trim();
  const shown = line.date ? value : proposalValue(line.op, value, "ko");
  return (
    <li>
      <button type="button" role="checkbox" aria-checked={on} disabled={busy} onClick={onToggle} className="flex min-h-11 w-full items-center gap-2.5 text-left disabled:opacity-70">
        <CuteTopicIcon section={line.section} size={30} />
        <span className="min-w-0 flex-1 break-words text-[15.5px] leading-[1.35]">
          <span className={shown ? "font-semibold text-muted" : "font-semibold"}>{line.label}</span>
          {shown ? (
            <>
              <span className="text-muted">{" · "}</span>
              <span className="font-semibold">{shown}</span>
            </>
          ) : null}
          {line.heard ? <span className="mt-0.5 block text-[12.5px] font-medium leading-[1.3] text-subtle">{`‘${line.heard}’`}</span> : null}
        </span>
        <Tick state={on ? "all" : "none"} />
      </button>
      {date ? (
        <div className="pb-1.5 pl-[40px]">
          <input
            type="date"
            aria-label={`${line.label} ${labels.date}`}
            value={dateInputValue(date, today.y)}
            min={once ? iso(today) : undefined}
            disabled={busy}
            onChange={(e) => {
              const next = dateFromInput(e.target.value, line.date ?? date, once);
              if (next) onDate(next);
            }}
            className="h-10 max-w-full rounded-xl border-[1.5px] border-dash bg-white px-3 text-[16px] font-semibold outline-none focus:border-violet disabled:opacity-70"
          />
        </div>
      ) : null}
    </li>
  );
}

/** 한 사람 몫의 묶음: 머리(얼굴·이름·새로)가 그 사람 줄을 한꺼번에 켜고 끈다 */
function Group({
  group,
  off,
  dates,
  today,
  busy,
  avatar,
  labels,
  onToggle,
  onToggleAll,
  onDate,
}: {
  group: ProposalGroup;
  off: string[];
  dates: Record<string, DateSpec>;
  today: YMD;
  busy: boolean;
  avatar: AvatarConfig | null;
  labels: SaveCardLabels;
  onToggle: (key: string) => void;
  onToggleAll: (groupKey: string) => void;
  onDate: (key: string, d: DateSpec) => void;
}) {
  const state = groupState(group, off);
  return (
    <section className="rounded-[18px] bg-violet-wash px-3 pb-1.5 pt-1" aria-label={group.name}>
      <button
        type="button"
        role="checkbox"
        aria-checked={state === "all" ? true : state === "none" ? false : "mixed"}
        aria-label={labels.group.replace("{name}", group.name)}
        disabled={busy}
        onClick={() => onToggleAll(group.key)}
        className="flex min-h-11 w-full items-center gap-2 text-left disabled:opacity-70"
      >
        <Avatar config={avatar} size={26} label={group.name} decorative />
        <span className="min-w-0 truncate text-[14px] font-extrabold leading-none">{group.name}</span>
        {group.isNew ? <span className="shrink-0 rounded-full bg-violet-soft px-2 py-[3px] text-[11px] font-extrabold leading-none text-violet-ink">{labels.newBadge}</span> : null}
        <span className="flex-1" />
        <Tick state={state} />
      </button>
      <ul className="flex flex-col">
        {group.lines.map((l) => (
          <Line key={l.key} line={l} on={!off.includes(l.key)} date={l.date ? (dates[l.key] ?? l.date) : null} today={today} busy={busy} labels={labels} onToggle={() => onToggle(l.key)} onDate={(d) => onDate(l.key, d)} />
        ))}
      </ul>
    </section>
  );
}

/**
 * 메모를 저장한 뒤(또는 메모를 고친 뒤·'기억해 둘 것 찾기') 화면 위에 뜨는 카드. 단계는 flow.phase:
 * ① 저장했어요 ✓(saved 글이 있을 때) → ② 읽는 중(캐릭터가 책을 읽으며 살짝 흔들린다. 움직임 줄이기면 멈춘다) →
 * ③ '이렇게 기억해 둘까요?': 사람마다 묶은 줄(칸 · 값, 다 켜져 있다. 눌러 끄고 켠다, 사람 머리는 그 사람 줄을 한꺼번에) 아래에 '그냥 둘게요' · '기억해 두기'(켠 줄만) →
 * ④ 기억해 둠: '기억해 둔 것에 더했어요'와 적은 줄, '{이름} 보기' · '되돌리기' · '계속 쓰기' — 제안할 게 없었으면 '새로 더할 건 없었어요'·'이미 알고 있던 내용이에요'·'정리하지 못했어요'.
 * 단추 줄은 안쪽 스크롤 밖에 붙어 줄이 많아도 가려지지 않고, 카드는 화면 위아래(홈 막대·아래 메뉴) 안에 들어간다. 읽는 중에는 onCancel을 줬을 때만(사람 화면) 닫을 수 있고, 적는 중에는 눌러 닫을 곳이 없다.
 * 답하지 않고 닫으면(Esc·그냥 둘게요) 아무것도 적지 않는다.
 * 메모를 아직 저장하지 않은 카드(flow.unsaved: 사람을 못 골라 AI가 사람을 찾았다)는 첫 줄이 '저장했어요' 대신 사람을 찾았다는 제목이고, '그냥 둘게요' 자리에 '직접 고를게요'가 오며, 기억해 두면 그때 메모가 저장된다
 */
export function SaveCard({
  flow,
  labels,
  today,
  avatars,
  oneButton = false,
  onToggle,
  onToggleAll,
  onDate,
  onConfirm,
  onSkip,
  onOpen,
  onUndo,
  onContinue,
  onCancel,
  cancelLabel = "",
}: {
  flow: RememberFlow;
  labels: SaveCardLabels;
  /** 날짜 칸의 올해·오늘 이후 한도에 쓴다 */
  today: YMD;
  /** 사람 id → 얼굴(없으면 첫 글자) */
  avatars?: Record<string, AvatarConfig | null>;
  /** 큰 단추는 하나만(온보딩에서 가려던 곳이 따로 있을 때: 사람마다 나누지 않는다) */
  oneButton?: boolean;
  onToggle: (key: string) => void;
  onToggleAll: (groupKey: string) => void;
  onDate: (key: string, d: DateSpec) => void;
  onConfirm: () => void;
  /** 아무것도 적지 않고 닫는다(그냥 둘게요·Esc) */
  onSkip: () => void;
  /** 그 사람 화면으로(더한 것이 있었는지 같이 알린다) */
  onOpen: (personId: string, added: boolean) => void;
  onUndo: () => void;
  /** 닫고 이어서(계속 쓰기). 없으면(온보딩) 보이지 않는다 */
  onContinue?: () => void;
  /** AI가 읽는 중에 닫는다(Esc·닫기 단추). 늦게 끝난 결과는 카드를 다시 띄우지 않는다. 없으면 읽는 중에는 닫을 곳이 없다 */
  onCancel?: () => void;
  /** 읽는 중 닫기 단추의 이름(onCancel과 같이 준다) */
  cancelLabel?: string;
}) {
  const { phase, state, groups, off, dates, reverted, reverting } = flow;
  const asking = phase === "ask" || phase === "applying";
  const results: PersonResult[] = groupResults(
    flow.saved,
    flow.applied.map((p) => ({ contactId: p.contactId, noteId: p.noteId, lines: p.lines })),
  );
  const dialog = useDialog(() => {
    if (phase === "ask") onSkip();
    else if (phase === "thinking") onCancel?.();
    else if (phase === "result" || phase === "applied") onContinue?.();
  });
  const added = !reverted && results.some((r) => r.lines.length > 0);
  // 되돌리기는 이번에 바뀐 칸이 있을 때만 내놓는다(되돌릴 게 없는데 되돌렸다고 하지 않게)
  const canUndo = phase === "applied" && added && flow.applied.some(undoable);
  // 메모가 들어간 사람이 여럿이면 적은 줄마다 누구 것인지 이름을 붙인다(한 사람 것만 적어도)
  const many = results.length > 1;
  // 단계가 바뀌어 단추가 나오면 큰 단추로 포커스를 옮긴다(키보드·스크린리더가 바로 이어 가게)
  useEffect(() => {
    if (phase === "thinking" || phase === "applying") return;
    dialog.current?.querySelector<HTMLElement>("[data-primary]")?.focus({ preventScroll: true });
  }, [phase, dialog]);

  const resultText = reverted ? labels.reverted : labels[resultKind(state, added)];
  const sorry = !added && (state === "failed" || state === "ai_off" || state === "limit" || state === "timeout");
  const hasHeader = labels.saved.trim().length > 0;
  const confirmable = phase === "ask" && checkedCount(groups, off) > 0;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[rgba(37,35,58,0.36)] px-4 pb-[max(calc(var(--sab)+16px),24px)] pt-[max(calc(var(--sat)+56px),68px)]">
      <div ref={dialog} role="dialog" aria-modal="true" aria-label={hasHeader ? labels.saved : labels.ask} tabIndex={-1} className="relative flex max-h-full w-full max-w-[378px] flex-col rounded-[28px] bg-white shadow-card outline-none">
        {/* 책 읽는 캐릭터(카드 윗선에 걸터앉는다: 카드 안쪽만 스크롤되니 밖으로 나와도 잘리지 않는다) */}
        <div aria-hidden="true" className="pointer-events-none absolute right-5" style={{ bottom: "calc(100% - 4px)" }}>
          <Mascot pose={7} size={52} className={phase === "thinking" ? "origin-bottom motion-safe:animate-[save-bob_2.4s_ease-in-out_infinite]" : ""} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-5 pb-3 pt-6">
          {/* ① 저장했어요 */}
          {hasHeader ? (
            <div className="flex items-center gap-2.5">
              <Mark ok />
              <p className="min-w-0 break-keep text-[17px] font-extrabold leading-[1.3] tracking-[-0.03em]">{labels.saved}</p>
            </div>
          ) : null}

          {/* ② 읽는 중 → ③ 이렇게 기억해 둘까요? / 결과 */}
          {phase === "thinking" ? (
            <div role="status" aria-live="polite" className={`${hasHeader ? "mt-3.5" : ""} flex items-center gap-2.5`}>
              <Mark ok={false} />
              <p className="flex min-w-0 items-center text-[16px] font-bold leading-[1.3] text-muted">
                <span>{labels.organizing}</span>
                <span aria-hidden="true" className="organize-dots">
                  <i />
                  <i />
                  <i />
                </span>
              </p>
            </div>
          ) : asking ? (
            <>
              <div className={`${hasHeader ? "mt-3.5" : ""} flex items-center gap-2.5`}>
                <Mark ok={false} />
                <h2 className="min-w-0 break-keep text-[17px] font-extrabold leading-[1.3] tracking-[-0.03em]">{labels.ask}</h2>
              </div>
              <div className="mt-3 flex flex-col gap-2.5">
                {groups.map((g) => (
                  <Group
                    key={g.key}
                    group={g}
                    off={off}
                    dates={dates}
                    today={today}
                    busy={phase === "applying"}
                    avatar={g.id ? (avatars?.[g.id] ?? null) : null}
                    labels={labels}
                    onToggle={onToggle}
                    onToggleAll={onToggleAll}
                    onDate={onDate}
                  />
                ))}
              </div>
            </>
          ) : (
            <div role="status" aria-live="polite" className={`${hasHeader ? "mt-3.5" : ""} flex items-center gap-2.5`}>
              <Mark ok={added} />
              <p className={`min-w-0 break-keep text-[16px] font-bold leading-[1.3] ${sorry ? "text-muted" : ""}`}>{resultText}</p>
            </div>
          )}

          {/* 기억해 둔 것: 항목 아이콘 + 한 줄씩(사람이 여럿이면 사람 이름 밑에) */}
          {phase === "applied" && added ? (
            <div className="mt-3.5 flex flex-col gap-2.5">
              {results
                .filter((r) => r.lines.length)
                .map((r) => (
                  <div key={r.person.noteId} className="flex flex-col gap-2 rounded-[18px] bg-violet-wash px-3 py-2.5">
                    {many ? <p className="pl-0.5 text-[13px] font-bold leading-none text-muted">{r.person.name}</p> : null}
                    <ul className="flex flex-col gap-2">
                      {r.lines.map((l, i) => (
                        <li key={i} className="flex items-center gap-2.5">
                          <CuteTopicIcon section={l.section} size={30} />
                          <span className="min-w-0 break-words text-[15.5px] font-semibold leading-[1.35]">{lineText(l)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          ) : null}
        </div>

        {/* 단추 줄: 안쪽 스크롤 밖에 붙는다 */}
        {phase === "thinking" && onCancel && cancelLabel ? (
          <div className="flex shrink-0 items-center justify-end px-5 pb-[18px] pt-2">
            <button type="button" onClick={onCancel} className="relative flex min-h-11 items-center rounded-full pl-3 text-[14px] font-semibold text-muted">
              {cancelLabel}
            </button>
          </div>
        ) : null}
        {asking ? (
          <div className="flex shrink-0 items-center justify-end gap-2 px-5 pb-[18px] pt-2">
            <Pill tone="soft" className="!h-11 !px-4" disabled={phase === "applying"} onClick={onSkip}>
              {flow.unsaved ? labels.pick : labels.skip}
            </Pill>
            <Pill data-primary="" tone="primary" className="!h-11 !px-5" disabled={!confirmable} onClick={onConfirm}>
              {labels.confirm}
            </Pill>
          </div>
        ) : phase !== "thinking" ? (
          <div className="flex shrink-0 flex-col gap-2 px-5 pb-[18px] pt-2">
            {/* 더한 것이 있는 사람이 먼저(보라 알약) */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {[...results]
                .sort((a, b) => Number(b.lines.length > 0) - Number(a.lines.length > 0))
                .slice(0, oneButton ? 1 : results.length)
                .map((r, i) => {
                  const text = labels.view.replace("{name}", r.person.name);
                  const goes = r.lines.length > 0 && !reverted;
                  return (
                    <Pill key={r.person.noteId} data-primary={i === 0 ? "" : undefined} tone={i === 0 ? "primary" : "soft"} onClick={() => onOpen(r.person.id, goes)}>
                      {text}
                    </Pill>
                  );
                })}
            </div>
            {canUndo || onContinue ? (
              <div className="flex items-center justify-between gap-2">
                {canUndo ? (
                  <button type="button" onClick={onUndo} disabled={reverting} className="relative flex min-h-11 items-center gap-1 rounded-full pr-3 text-[14px] font-semibold text-muted disabled:opacity-60">
                    <Icon name="undo" size={16} strokeWidth={2} />
                    {labels.undo}
                  </button>
                ) : (
                  <span />
                )}
                {onContinue ? (
                  <button type="button" onClick={onContinue} disabled={reverting} className="relative flex min-h-11 items-center rounded-full pl-3 text-[14px] font-semibold text-muted disabled:opacity-60">
                    {labels.more}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
