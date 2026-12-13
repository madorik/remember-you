"use client";

import { type AvatarConfig, type EffectLine, type Locale, type YMD } from "@readme/core";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Notebook } from "@/components/Binder";
import { TOP_ICON_BTN } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { BODY_FIELD, BODY_LINE, BODY_TEXT, chipTint, DateHead, MemoPeek, PEEK_GAP, RuledBody, TagChip, TagRow } from "@/components/MemoPaper";
import { SectionIcon } from "@/components/SectionIcon";
import { useLatest } from "@/components/UndoToast";

export interface BookNote {
  id: string;
  body: string;
  /** 적은 날(내 시간대) */
  date: YMD;
  /** 같이 지우기로 지금 되돌려지는 것(이 메모가 사람 기록에 더한 것 중 지금도 그대로 남은 것). 없으면 메모만 지우는 단추 하나 */
  adds: EffectLine[];
  /** 이 메모에 저장된 '더한 것'(일)의 수. 글을 고쳐 다시 정리하면 새 일이 그 뒤에 붙는다 */
  fx: number;
}

/** 메모 보기에 쓰는 문구 */
export interface NoteLabels {
  /** 뒤로(목록으로) */
  back: string;
  /** 화면 이름: 메모 */
  detail: string;
  prevNote: string;
  nextNote: string;
  /** "{n} / {total}" */
  position: string;
  fix: string;
  /** 기억해 둘 것 찾기 */
  find: string;
  del: string;
  delOnly: string;
  delWith: string;
  /** 더해진 것 상자 이름 */
  added: string;
  save: string;
  cancel: string;
  error: string;
}

/** 메모 줄·메모 보기 머리의 달 라벨(올해가 아니면 연도도) */
export function monthLabel(d: YMD, today: YMD): string {
  const m = `${d.m}월`;
  return d.y === today.y ? m : `${d.y}년 ${m}`;
}

/** 가로로 이만큼 움직이면 '넘기기'로 본다(그 전에 세로로 움직이면 스크롤) */
const LOCK = 10;
/** 속지 너비의 이만큼 넘게 밀었거나 */
const COMMIT_RATIO = 0.25;
/** 이만큼 빠르게 튕기면(px/ms) 넘어간다 */
const FLING = 0.45;
/** 화면 양 끝은 비워 둔다(휴대폰의 뒤로 가기 몸짓) */
const EDGE = 24;
const EASE = "cubic-bezier(0.22, 0.8, 0.24, 1)";
/** 옆 메모로 미끄러지는 시간 */
const SLIDE_MS = 220;
/** 끝 메모에서 더 밀면 이만큼만 따라온다(고무줄) */
const RUBBER = 0.25;
/** 속지가 이만큼(px) 넘게 내려가면 위 줄의 캐릭터를 감춘다 */
const SCROLLED_AT = 4;

const still = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * 좌우로 넘기기: 속지 석 장(앞·지금·뒤)을 가로로 나란히 둔 줄(track)이 손가락을 따라오고, 놓으면 짧게 미끄러져 옆 메모로 가거나 제자리로 돌아온다.
 * 끝 메모에서 더 밀면 고무줄처럼 덜 따라온다. 세로 스크롤은 건드리지 않는다: 속지에 touch-action: pan-y를 걸어 두어 브라우저는 세로 움직임만 맡고, 가로로 뚜렷하게 움직일 때(10px 넘게, 세로의 1.2배)만 잡는다.
 * 움직임 줄이기를 켠 사람은 따라오거나 미끄러지지 않고 넘기기만 한다. 고치는 중(enabled=false)에는 안 넘긴다.
 * 단추·화살표 키는 step()으로 같은 움직임을 쓴다.
 * 줄이 움직이는 동안(따라오기 · 미끄러지기 · 제자리로 돌아오기) onMoving(true)로 알려, 위 줄에 붙은 캐릭터가 속지 위가 아닌 데서 손을 얹고 있지 않게 한다. 끝나면 onMoving(false)
 */
function usePager({
  enabled,
  currentId,
  prevId,
  nextId,
  onMove,
  onMoving,
}: {
  enabled: boolean;
  currentId: string;
  prevId: string | null;
  nextId: string | null;
  onMove: (id: string) => void;
  onMoving: (on: boolean) => void;
}) {
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  // 넘기는 중(끝날 때까지 새 몸짓·단추를 받지 않는다). 새 메모가 그려지면 풀린다
  const busy = useRef(false);
  // 새 메모가 그려질 때마다 오르는 번호: 늦게 오는 타이머·끝난 움직임이 지난 일을 건드리지 않게
  const seq = useRef(0);
  const raf = useRef(0);
  const dx = useRef(0);
  const g = useRef<{ x: number; y: number; lastX: number; lastT: number; v: number; drag: boolean; width: number } | null>(null);
  const live = useLatest({ enabled, prevId, nextId, onMove, onMoving });

  // 새 메모가 그려진 바로 그 틈에 줄을 제자리(0)로 돌리고, 떠난 메모는 맨 위로 되감아 둔다
  useLayoutEffect(() => {
    seq.current += 1;
    const el = track.current;
    if (el) {
      for (const a of el.getAnimations()) a.cancel();
      el.style.transform = "";
    }
    busy.current = false;
    for (const s of view.current?.querySelectorAll<HTMLElement>("[data-note-slide]") ?? []) if (s.dataset.noteSlide !== currentId) s.scrollTop = 0;
  }, [currentId]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const paint = (x: number) => {
    if (track.current) track.current.style.transform = x ? `translate3d(${x}px, 0, 0)` : "";
  };

  /** 지금 자리(from)에서 옆 메모 자리까지 미끄러진 뒤 그 메모로 간다 */
  const slide = (dir: 1 | -1, target: string, from: number, width: number) => {
    const el = track.current;
    if (!el) return;
    busy.current = true;
    live.current.onMoving(true);
    const token = seq.current;
    const ms = Math.max(120, SLIDE_MS * (1 - Math.min(1, Math.abs(from) / width)));
    const run = el.animate([{ transform: `translate3d(${from}px, 0, 0)` }, { transform: `translate3d(${-dir * width}px, 0, 0)` }], { duration: ms, easing: EASE, fill: "forwards" });
    // 끝나면 새 메모로(그려지는 틈에 위 layout effect가 줄을 0으로 돌린다. 그 전까지는 옆 메모 자리에 붙들어 둔다)
    void run.finished.then(
      () => {
        if (seq.current === token) live.current.onMove(target);
      },
      () => {},
    );
    // 새 메모가 안 그려지면(같은 메모로 불렸다 등) 제자리로
    window.setTimeout(() => {
      if (seq.current !== token || !busy.current) return;
      for (const a of el.getAnimations()) a.cancel();
      paint(0);
      busy.current = false;
      live.current.onMoving(false);
    }, 1500);
  };

  /** 덜 밀었거나 끝이면 제자리로 돌아온다 */
  const settle = (from: number) => {
    const el = track.current;
    if (!el || !from) {
      paint(0);
      live.current.onMoving(false);
      return;
    }
    busy.current = true;
    const run = el.animate([{ transform: `translate3d(${from}px, 0, 0)` }, { transform: "translate3d(0, 0, 0)" }], { duration: SLIDE_MS, easing: EASE, fill: "forwards" });
    const done = () => {
      run.cancel();
      paint(0);
      busy.current = false;
      live.current.onMoving(false);
    };
    void run.finished.then(done, done);
  };

  /** 단추·화살표 키: dir 1은 다음(목록에서 아래), -1은 앞 */
  const step = (dir: 1 | -1) => {
    const L = live.current;
    const target = dir > 0 ? L.nextId : L.prevId;
    if (!L.enabled || !target || busy.current) return;
    if (still() || !view.current) return L.onMove(target);
    slide(dir, target, 0, view.current.clientWidth);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const L = live.current;
    if (!t || e.touches.length !== 1 || !L.enabled || busy.current || !(L.prevId || L.nextId) || t.clientX < EDGE || t.clientX > window.innerWidth - EDGE) {
      g.current = null;
      return;
    }
    dx.current = 0;
    g.current = { x: t.clientX, y: t.clientY, lastX: t.clientX, lastT: e.timeStamp, v: 0, drag: false, width: 0 };
  };

  const onTouchMove = (e: React.TouchEvent) => {
    const s = g.current;
    const t = e.touches[0];
    if (!s || !t) return;
    const mx = t.clientX - s.x;
    const my = t.clientY - s.y;
    if (!s.drag) {
      // 세로로 먼저 움직였으면 스크롤이다
      if (Math.abs(my) > LOCK && Math.abs(my) >= Math.abs(mx)) {
        g.current = null;
        return;
      }
      // 가로로 뚜렷할 때만 넘기기로 잡는다(글자를 고르는 중이면 건드리지 않는다)
      if (Math.abs(mx) < LOCK || Math.abs(mx) < Math.abs(my) * 1.2) return;
      if (window.getSelection()?.toString()) {
        g.current = null;
        return;
      }
      s.drag = true;
      s.width = view.current?.clientWidth ?? window.innerWidth;
      if (!still()) live.current.onMoving(true);
    }
    const dt = e.timeStamp - s.lastT;
    if (dt > 0) s.v = 0.7 * ((t.clientX - s.lastX) / dt) + 0.3 * s.v;
    s.lastX = t.clientX;
    s.lastT = e.timeStamp;
    const L = live.current;
    const has = mx < 0 ? L.nextId : L.prevId;
    const raw = Math.max(-s.width, Math.min(s.width, mx));
    dx.current = has ? raw : raw * RUBBER;
    if (!raf.current && !still()) {
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        if (g.current?.drag) paint(dx.current);
      });
    }
  };

  const finish = (cancelled: boolean) => {
    const s = g.current;
    g.current = null;
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    if (!s?.drag) return;
    const x = dx.current;
    dx.current = 0;
    const dir = x < 0 ? 1 : -1;
    const L = live.current;
    const target = dir > 0 ? L.nextId : L.prevId;
    const far = Math.abs(x) > s.width * COMMIT_RATIO;
    const quick = Math.abs(x) > 40 && Math.abs(s.v) > FLING && Math.sign(s.v) === Math.sign(x);
    const go = !cancelled && !!target && (far || quick);
    if (still()) {
      if (go && target) L.onMove(target);
      return;
    }
    if (go && target) slide(dir, target, x, s.width);
    else settle(x);
  };

  return { view, track, step, touch: { onTouchStart, onTouchMove, onTouchEnd: () => finish(false), onTouchCancel: () => finish(true) } };
}

/** 고치는 칸: 글이 늘어나는 만큼 키운다(메모 쓰기 본문 칸과 같은 모양) */
function BodyEditor({ value, onChange, label }: { value: string; onChange: (text: string) => void; label: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={box}
      autoFocus
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
      rows={1}
      maxLength={1000}
      aria-label={label}
      className={BODY_FIELD}
      style={BODY_LINE}
    />
  );
}

/** 메모 한 장: 메모 쓰기와 같은 속지(날짜 머리 · @ 사람 칩 · 줄 위의 본문) + 이 메모로 더해진 것 */
function NotePage({
  note,
  locale,
  today,
  person,
  labels,
  edit,
}: {
  note: BookNote;
  locale: Locale;
  today: YMD;
  person: { name: string; avatar: AvatarConfig | null };
  labels: NoteLabels;
  /** 고치는 중이면 그 글 */
  edit: { text: string; onChange: (text: string) => void; failed: boolean } | null;
}) {
  return (
    // 아래 32px: 속지 그림자(번짐 34px)가 속지 칸 끝에서 뚝 잘려 줄처럼 보이지 않게. 넓은 화면은 양옆에도 64px(아래 view의 -mx-16)
    <div className="flex min-h-full flex-col pb-8 sm:px-16">
      {/* 속지 위 간격은 PEEK_GAP뿐: 캐릭터는 속지 위에 자리를 잡지 않고 위 줄(NoteDetail)에서 내려와 손을 얹는다 */}
      <div className="relative ml-6 mr-4 flex flex-1 flex-col" style={{ marginTop: PEEK_GAP }}>
        <Notebook ringsTop={70} ringsBottom={44} className="flex flex-1 flex-col" pageClassName="flex flex-1 flex-col">
          <DateHead date={note.date} month={monthLabel(note.date, today)} locale={locale} />
          <TagRow height={54}>
            <TagChip tint={chipTint(person.avatar)} face={<Avatar config={person.avatar} size={28} label={person.name} decorative />} label={person.name} />
          </TagRow>
          <RuledBody className="pb-6">
            {edit ? (
              <>
                <BodyEditor value={edit.text} onChange={edit.onChange} label={labels.fix} />
                {edit.failed ? (
                  <p role="alert" className="mt-2 text-[13px] text-red">
                    {labels.error}
                  </p>
                ) : null}
              </>
            ) : (
              <p className={`whitespace-pre-wrap break-words ${BODY_TEXT}`} style={BODY_LINE}>
                {note.body}
              </p>
            )}
            {!edit && note.adds.length ? (
              <div className="mt-4 rounded-2xl bg-violet-wash px-3.5 pb-3 pt-3">
                <p className="text-[12.5px] font-bold text-subtle">{labels.added}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {note.adds.map((a, i) => (
                    <li key={`${a.label}-${i}`} className="flex items-center gap-2.5">
                      <SectionIcon section={a.section} size={32} />
                      <span className="min-w-0 flex-1 leading-[1.35]">
                        <span className="text-[12.5px] font-semibold text-subtle">{a.label}</span>
                        <span aria-hidden="true" className="text-[12.5px] text-subtle">
                          {" · "}
                        </span>
                        <span className="text-[16px] font-semibold">{a.prev ? `${a.prev} → ${a.value}` : a.value}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </RuledBody>
        </Notebook>
      </div>
    </div>
  );
}

/** 이 글자판에서 치는 중이면 화살표·Esc는 글자판의 것이다 */
const TYPING = 'input, textarea, select, [contenteditable="true"]';

/** 옆 메모로 가는 화살표(마우스·터치패드 기기에서만 보인다) */
const ARROW =
  "absolute top-1/2 z-[2] hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-[0_6px_16px_rgba(76,62,180,0.18)] active:scale-95 [@media(hover:hover)_and_(pointer:fine)]:flex";

/**
 * 메모장에서 메모를 눌러 연 메모 보기: 메모 쓰기와 같은 속지에 그 메모가 그대로 앉은 전체 화면.
 * 아래 메뉴는 그대로 두고(그 위로 아래 단추 줄이 얹힌다) 뒤의 사람 화면은 막아 둔다. 주소(?note=)와 뒤로 가기는 PersonBook이 맡는다(onClose·onMove).
 * 좌우로 밀면(usePager) 목록 순서대로 앞·뒤 메모로 넘어가고, 마우스 기기는 양옆 화살표와 ←/→ 키로 넘긴다. 고치는 동안에는 안 넘어간다.
 * 고치기는 속지 위에서 그대로(저장 · 취소는 아래 줄), 지우기·'기억해 둘 것 찾기'는 아래 줄에 있다
 */
export function NoteDetail({
  notes,
  index,
  locale,
  today,
  person,
  canWrite,
  labels,
  onMove,
  onClose,
  onSave,
  onFind,
  onRemove,
}: {
  /** 넘겨 볼 차례(목록에 보이는 순서) */
  notes: BookNote[];
  /** 지금 보는 메모의 자리 */
  index: number;
  locale: Locale;
  today: YMD;
  person: { name: string; avatar: AvatarConfig | null };
  /** 메모 쓰기(AI)가 켜져 있다: '기억해 둘 것 찾기' */
  canWrite: boolean;
  labels: NoteLabels;
  /** 옆 메모로 넘어갔다(주소만 바꾼다) */
  onMove: (id: string) => void;
  onClose: () => void;
  /** 고친 글을 저장한다. 저장됐으면 true */
  onSave: (note: BookNote, text: string) => Promise<boolean>;
  onFind: (note: BookNote) => void;
  onRemove: (id: string, revert: boolean) => void;
}) {
  const note = notes[index]!;
  const prev = notes[index - 1] ?? null;
  const next = notes[index + 1] ?? null;
  const root = useRef<HTMLDivElement>(null);
  // 고치는 중인 글(어느 메모의 것인지 함께)
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const editing = draft !== null && draft.id === note.id;
  // 위 줄 캐릭터를 감춘다: 지금 보는 메모가 조금이라도 내려갔거나(위 줄 아래로 글이 지나간다) 옆 메모로 넘기는 중(속지가 가로로 움직인다).
  // 어느 메모인지를 같이 적어 두니 다른 메모로 넘어가면 저절로 풀린다
  const [scrolledId, setScrolledId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const { view, track, step, touch } = usePager({
    enabled: !editing,
    currentId: note.id,
    prevId: prev?.id ?? null,
    nextId: next?.id ?? null,
    onMove,
    onMoving: (on) => setMovingId(on ? note.id : null),
  });
  const live = useLatest({ id: note.id, editing, onClose });
  const stepper = useLatest(step);

  // 열려 있는 동안: 뒤의 사람 화면은 눌리지도 읽히지도 않게 막고(아래 메뉴·떠 있는 것은 그대로), 몸 스크롤을 잠그고, 지금 속지로 포커스를 옮긴다. 닫히면 그 메모의 목록 줄로 포커스를 돌려준다
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const blocked: HTMLElement[] = [];
    for (const child of Array.from(el.closest("main")?.children ?? [])) {
      if (child === el || !(child instanceof HTMLElement) || child.inert || child.hasAttribute("data-tabbar") || child.hasAttribute("data-tabbar-fade") || getComputedStyle(child).position === "fixed") continue;
      child.inert = true;
      blocked.push(child);
    }
    el.querySelector<HTMLElement>("[data-current]")?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      for (const b of blocked) b.inert = false;
      // 닫힐 때 보던 메모(넘겨 본 뒤라면 처음 연 메모가 아니다)의 목록 줄로: ref의 가장 새 값을 읽는 것이 맞다
      // eslint-disable-next-line react-hooks/exhaustive-deps
      document.querySelector<HTMLElement>(`[data-note-id="${live.current.id}"]`)?.focus({ preventScroll: true });
    };
  }, [live]);

  // 옆 메모로 넘어가도 읽던 자리(포커스)가 같이 따라간다(안 그러면 사라진 속지에 남아 키가 먹지 않는다)
  useLayoutEffect(() => {
    const el = root.current;
    const active = document.activeElement;
    if (el && (active === document.body || (active instanceof Element && el.contains(active) && active.closest("[data-note-slide]") && !active.closest("[data-current]")))) {
      el.querySelector<HTMLElement>("[data-current]")?.focus({ preventScroll: true });
    }
  }, [note.id]);

  // ←/→: 앞·뒤 메모, Esc: 목록으로(글자를 치는 중이거나 위에 창이 떠 있으면 그 쪽 것)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest(TYPING)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepper.current(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepper.current(1);
      } else if (e.key === "Escape" && !live.current.editing) {
        e.preventDefault();
        live.current.onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [live, stepper]);

  const cancel = () => {
    setDraft(null);
    setFailed(false);
  };
  // 고친 글을 저장한다(앞뒤 공백은 걷는다. 같은 글이면 서버를 부르지 않는다). 실패하면 고치던 글을 그대로 두고 알린다
  const save = async () => {
    if (!draft || !editing || saving) return;
    const text = draft.text.trim();
    if (!text) return;
    if (text === note.body.trim()) return cancel();
    setSaving(true);
    setFailed(false);
    const ok = await onSave(note, text);
    setSaving(false);
    if (ok) setDraft(null);
    else setFailed(true);
  };

  const slides = [prev ? { n: prev, rel: -1 } : null, { n: note, rel: 0 }, next ? { n: next, rel: 1 } : null].filter((s): s is { n: BookNote; rel: number } => s !== null);
  const pill = "flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] font-bold";

  return (
    <div ref={root} role="region" aria-label={labels.detail} className="fixed inset-0 z-[26] bg-bg">
      <div className="mx-auto flex h-full max-w-[432px] flex-col" style={{ paddingTop: "max(var(--sat), 11px)", paddingBottom: "var(--above-tab)" }}>
        {/* 위 줄: 뒤로(목록으로) · 몇 번째. 몇 번째 칸의 오른쪽에서 캐릭터가 아래 속지 윗선에 손을 얹고 내다본다(속지 위로 내려오니 속지 칸보다 위에 그린다) */}
        <div className="relative z-[3] flex min-h-11 shrink-0 items-center pl-1.5 pr-2">
          <button type="button" aria-label={labels.back} onClick={onClose} className={TOP_ICON_BTN}>
            <Icon name="back" size={24} strokeWidth={2} />
          </button>
          <div className="relative flex min-w-0 flex-1 items-center justify-center self-stretch px-1">
            {notes.length > 1 ? (
              <span aria-live="polite" className="text-[15px] font-bold tabular-nums text-muted">
                {labels.position.replace("{n}", String(index + 1)).replace("{total}", String(notes.length))}
              </span>
            ) : null}
            <MemoPeek away={scrolledId === note.id || movingId === note.id} className="absolute inset-x-0 bottom-0" />
          </div>
          <span className="w-11 shrink-0" />
        </div>

        {/* 속지 석 장(앞 · 지금 · 뒤)이 가로로 나란히 놓인 줄. 속지마다 세로로 스크롤한다 */}
        <div ref={view} className="relative min-h-0 flex-1 touch-pan-y overflow-hidden sm:-mx-16" {...touch}>
          <div ref={track} className="absolute inset-0">
            {slides.map(({ n, rel }) => (
              <div
                key={n.id}
                data-note-slide={n.id}
                data-current={rel === 0 ? "" : undefined}
                tabIndex={rel === 0 ? -1 : undefined}
                inert={rel !== 0}
                aria-hidden={rel !== 0 ? true : undefined}
                className="absolute inset-0 touch-pan-y overflow-y-auto overscroll-contain outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                style={{ transform: `translate3d(${rel * 100}%, 0, 0)` }}
                onScroll={(e) => {
                  const down = e.currentTarget.scrollTop > SCROLLED_AT;
                  setScrolledId((now) => (down ? n.id : now === n.id ? null : now));
                }}
              >
                <NotePage
                  note={n}
                  locale={locale}
                  today={today}
                  person={person}
                  labels={labels}
                  edit={rel === 0 && editing && draft ? { text: draft.text, onChange: (text) => setDraft({ id: n.id, text }), failed } : null}
                />
              </div>
            ))}
          </div>
        </div>

        {/* 아래 단추 줄(아래 메뉴 위): 고치는 중이면 취소·저장, 아니면 지우기(더해진 것이 있으면 메모만 지우기·같이 지우기) · 기억해 둘 것 찾기 · 고치기 */}
        <div className="bottom-bar shrink-0 px-4 pt-2">
          {editing && draft ? (
            <div className="flex gap-2">
              <button type="button" onClick={cancel} disabled={saving} className="btn-outline flex-1">
                {labels.cancel}
              </button>
              <button type="button" onClick={() => void save()} disabled={saving || !draft.text.trim()} className="btn-primary flex-1">
                {labels.save}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <div className={`flex gap-2 ${note.adds.length ? "w-full" : ""}`}>
                {note.adds.length ? (
                  <>
                    <button type="button" onClick={() => onRemove(note.id, false)} className="btn-outline flex-1">
                      {labels.delOnly}
                    </button>
                    <button type="button" onClick={() => onRemove(note.id, true)} className="btn-outline flex-1 !bg-red-soft !text-red">
                      {labels.delWith}
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => onRemove(note.id, false)} className={`${pill} bg-red-soft text-red`}>
                    <Icon name="trash" size={16} strokeWidth={1.8} />
                    {labels.del}
                  </button>
                )}
              </div>
              <div className="ml-auto flex gap-2">
                {canWrite ? (
                  <button type="button" onClick={() => onFind(note)} className={`${pill} bg-violet-soft text-violet-ink`}>
                    <Icon name="search" size={16} strokeWidth={1.9} />
                    {labels.find}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setFailed(false);
                    setDraft({ id: note.id, text: note.body });
                  }}
                  className={`${pill} bg-violet-soft text-violet-ink`}
                >
                  <Icon name="pencil" size={16} strokeWidth={1.8} />
                  {labels.fix}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 마우스·터치패드 기기: 속지 양옆의 앞·뒤 화살표(끝 메모에서는 그쪽이 없다). 휴대폰 열(432px) 바로 바깥, 좁은 창이면 화면 안쪽 가장자리 */}
      {!editing && prev ? (
        <button type="button" aria-label={labels.prevNote} onClick={() => step(-1)} className={ARROW} style={{ left: "max(8px, calc(50% - 216px - 60px))" }}>
          <Icon name="back" size={24} strokeWidth={2} />
        </button>
      ) : null}
      {!editing && next ? (
        <button type="button" aria-label={labels.nextNote} onClick={() => step(1)} className={ARROW} style={{ right: "max(8px, calc(50% - 216px - 60px))" }}>
          <Icon name="chevron" size={24} strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}
