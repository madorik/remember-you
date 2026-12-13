"use client";

import { formatDayFull, weekdayShort, type EffectLine, type Locale, type YMD } from "@readme/core";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useId, useLayoutEffect, useState } from "react";
import { removeNote, restoreNote } from "@/app/actions/capture";
import { updateNote } from "@/app/actions/notes";
import AppLink from "@/components/AppLink";
import { SaveCard, type CardLabels } from "@/app/(app)/voice/SaveCard";
import { useRemember } from "@/app/(app)/voice/useRemember";
import { Notebook, RULE_VIEW, ruledLines } from "@/components/Binder";
import { signal } from "@/components/beacon";
import { Icon } from "@/components/marks";
import { Mascot } from "@/components/Mascot";
import { SectionIcon } from "@/components/SectionIcon";
import { Sheet } from "@/components/Sheet";
import { useUndoToast } from "@/components/UndoToast";
import { noteMatches, noteParts, searchNeedle } from "@/lib/note-search";
import { ORGANIZING_KEY, parseOrganizing } from "@/lib/organizing";
import { personHref } from "@/lib/save-result";
import type { BookTab as Tab } from "@/lib/person-tab";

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

export interface BookLabels {
  /** 탭 이름: 메모장 · 기억해 둔 것 */
  memo: string;
  remembered: string;
  /** 오른쪽 아래 연필 단추의 이름: "엄마 이야기 적기" */
  write: string;
  close: string;
  del: string;
  /** 지우는 시트: 더해진 것 상자 이름 · 메모만 지우기 · 같이 지우기 */
  added: string;
  delOnly: string;
  delWith: string;
  edit: string;
  error: string;
  /** 메모 고치기 단추 · 저장 · 취소 */
  fix: string;
  save: string;
  cancel: string;
  /** 메모 찾기(돋보기·찾는 칸의 이름) · 찾는 메모가 없을 때의 한 줄 */
  search: string;
  searchEmpty: string;
  /** 메모 시트의 '기억해 둘 것 찾기' */
  find: string;
  /** 메모를 고치거나 '기억해 둘 것 찾기'를 누른 뒤 뜨는 카드('이렇게 기억해 둘까요?')의 문구 */
  card: CardLabels;
  /** 새 사람 묶음의 작은 표시(새로) */
  newBadge: string;
}

/** 메모장 끝에 비워 두는 높이: 오른쪽 아래 연필 단추(60)가 마지막 메모를 가리지 않게 */
const PEN_ROOM = 76;

/** 메모 한 줄의 달 라벨(올해가 아니면 연도도) */
function monthLabel(d: YMD, today: YMD): string {
  const m = `${d.m}월`;
  return d.y === today.y ? m : `${d.y}년 ${m}`;
}

/** 돋보기(메모 찾기). 위쪽 줄 단추·찾는 칸이 같이 쓴다 */
function MagnifierGlyph({ size, className }: { size: number; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </svg>
  );
}

// 칸막이(메모장·기억해 둔 것)와 위쪽 줄의 돋보기 단추가 같은 상태(어느 칸이 열렸나 · 찾는 글)를 나눠 쓴다
interface BookState {
  tab: Tab;
  setTab: (t: Tab) => void;
  find: string | null;
  setFind: React.Dispatch<React.SetStateAction<string | null>>;
}
const BookContext = createContext<BookState | null>(null);

function useBookState(): BookState {
  const ctx = useContext(BookContext);
  if (!ctx) throw new Error("PersonBookProvider가 필요해요");
  return ctx;
}

/** 사람 화면 전체를 감싸 칸(메모장 · 기억해 둔 것)과 메모 찾기 상태를 위쪽 줄과 속지가 같이 쓰게 한다 */
export function PersonBookProvider({ initialTab, children }: { initialTab: Tab; children: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  // 메모 찾기: null이면 찾는 칸이 닫혀 있다
  const [find, setFind] = useState<string | null>(null);
  return <BookContext value={{ tab, setTab, find, setFind }}>{children}</BookContext>;
}

/** 위쪽 줄의 돋보기(메모 찾기). 메모장 칸에 메모가 있을 때만 보인다 */
export function FindButton({ label, hasNotes }: { label: string; hasNotes: boolean }) {
  const { tab, find, setFind } = useBookState();
  if (tab !== "memo" || !(hasNotes || find !== null)) return null;
  return (
    <button
      type="button"
      aria-label={label}
      aria-expanded={find !== null}
      onClick={() => setFind((f) => (f === null ? "" : null))}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${find !== null ? "bg-violet-soft text-violet-ink" : ""}`}
    >
      <MagnifierGlyph size={22} />
    </button>
  );
}

/** 달 이름표: 연보라 알약. 줄 한 칸(RULE_VIEW) 높이를 차지해 밑의 메모가 줄에 맞게 이어진다 */
function MonthChip({ label }: { label: string }) {
  return (
    <div className="flex items-center" style={{ height: RULE_VIEW }}>
      <span className="inline-flex h-6 items-center rounded-xl bg-violet-soft px-2.5 text-[12px] font-extrabold text-violet-ink">{label}</span>
    </div>
  );
}

/** 속지 위쪽 여백(첫 줄 칸이 시작하는 곳) */
const TOP = 14;

/**
 * 사람 화면의 노트(시안 V1): 위쪽 줄·프로필 밑에 ‘메모장’ · ‘기억해 둔 것’ 두 칸막이가 솟은 스프링 노트 한 장. 노트 위로 캐릭터가 빼꼼.
 * 메모장은 줄 노트 위 달별(최근 메모부터) 타임라인: 달 이름표 알약 · 날짜(날 크게, 요일 작게) · 메모 한 줄(길면 여러 줄, 누르면 시트에서 전부 보고 고치고 지운다). 줄 간격과 글줄 높이는 RULE_VIEW(40)라 글이 모두 줄 위에 앉는다.
 * 메모장 칸이 열려 있는 동안 오른쪽 아래에 보라 동그라미 연필 단추가 떠 있고, 누르면 이 사람이 붙은 채로 메모 쓰기가 열린다.
 * 기억해 둔 것은 같은 노트에 항목별 기록 목록(remembered, 서버가 그린 RememberedList)이고 맨 위 ‘수정’이 고치는 화면으로 간다.
 * 노트는 메모가 적어도 화면 아래까지 늘어나고(flex-1, 화면 틀 <main>이 세로 flex), 메모가 많으면 내용만큼 길어진다(맨 끝은 아래 메뉴에 가리지 않게 비운다).
 * 메모를 지우면 목록에서 바로 사라지고(서버에서도 바로 지운다) 5초 동안 되돌릴 수 있다. 시트의 '고치기'는 그 자리에서 글을 고쳐 저장한다(사람 기록에 더해진 것은 그대로).
 * 위쪽 줄의 돋보기(FindButton)는 찾는 칸을 열어, 이미 받아 온 메모를 글자로 거른다(맞는 글자에 형광펜. Esc·✕로 닫으면 비운다).
 * 그 메모가 사람 기록에 더한 것이 아직 남아 있으면 시트에 '이 메모로 더해진 것'이 보이고, '같이 지우기'는 그것도 되돌린다(되돌리기는 메모와 되돌린 칸을 되살린다)
 */
export function PersonBook({
  contactId,
  name,
  locale,
  today,
  notes,
  initialTab,
  defaultTab,
  auto,
  canWrite,
  remembered,
  labels,
}: {
  contactId: string;
  name: string;
  locale: Locale;
  today: YMD;
  notes: BookNote[];
  initialTab: Tab;
  /** 주소에 tab이 없을 때 여는 칸(메모·기록의 양으로 정한다). 이 칸이 아닌 쪽을 고르면 주소에 tab을 남긴다 */
  defaultTab: Tab;
  /** initialTab이 주소(?tab=)가 아니라 defaultTab으로 정해졌다 */
  auto: boolean;
  /** 메모 쓰기(/voice)를 열 수 있다(AI가 켜져 있을 때) */
  canWrite: boolean;
  remembered: React.ReactNode;
  labels: BookLabels;
}) {
  const uid = useId();
  const router = useRouter();
  const { tab, setTab, find, setFind } = useBookState();
  // 메모를 막 저장하고 온 화면이면(저장 표시가 있다) 기억해 둔 것이 기본이어도 방금 쓴 메모가 보이게 메모장을 연다(주소가 칸을 정했으면 그대로).
  // 그릴 틈 없이 바꾸려고 layout effect(앱 안 화면 이동은 서버가 그린 화면이 먼저 보이지 않아 깜박이지 않는다)
  useLayoutEffect(() => {
    if (!auto || initialTab !== "remembered") return;
    try {
      if (parseOrganizing(sessionStorage.getItem(ORGANIZING_KEY), contactId) != null) setTab("memo");
    } catch {
      /* 저장소를 못 쓰면 기본 칸 그대로 */
    }
  }, [auto, initialTab, contactId, setTab]);
  const [picked, setOpen] = useState<BookNote | null>(null);
  // 지운(5초 되돌릴 수 있는) 메모 id. 서버가 새 목록을 주면 목록에서 이미 빠져 있다
  const [gone, setGone] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  // 고친 메모의 새 글(id → 글): 서버가 새 목록을 주기 전에도 바로 보이게
  const [edits, setEdits] = useState<Record<string, string>>({});
  // 시트에서 고치는 중인 글(null이면 보기만)
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editFailed, setEditFailed] = useState(false);
  const undo = useUndoToast(locale);
  // 메모를 고친 뒤·'기억해 둘 것 찾기': 그 메모 하나로 '이렇게 기억해 둘까요?' 카드를 띄운다(첫 줄 '저장했어요'는 없다)
  const rem = useRemember({ onError: () => setFailed(true) });
  const flow = rem.flow;
  const close = useCallback(() => {
    setOpen(null);
    setDraft(null);
    setSaving(false);
    setEditFailed(false);
  }, []);
  const all = notes.filter((n) => !gone.includes(n.id)).map((n) => (edits[n.id] === undefined ? n : { ...n, body: edits[n.id]! }));
  // 시트에 보이는 메모는 늘 가장 새 목록의 것(고친 글·다시 정리해 새로 더해진 것이 시트를 연 채로도 보인다)
  const open = picked ? (all.find((n) => n.id === picked.id) ?? picked) : null;
  const needle = searchNeedle(find);
  const shown = needle ? all.filter((n) => noteMatches(n.body, needle)) : all;

  const pick = (next: Tab) => {
    setTab(next);
    setFind(null);
    // 고치러 갔다 돌아와도(뒤로) 같은 칸이 열리게 주소에 남긴다(기본 칸이 아닌 쪽을 골랐을 때만)
    const q = new URLSearchParams(window.location.search);
    if (next === defaultTab) q.delete("tab");
    else q.set("tab", next);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${q.size ? `?${q}` : ""}`);
  };

  // 시트에서 고친 글을 저장한다(앞뒤 공백은 걷는다. 같은 글이면 서버를 부르지 않는다). 실패하면 고치던 글을 그대로 두고 알린다
  const saveEdit = async () => {
    if (!open || draft === null || saving) return;
    const text = draft.trim();
    if (!text) return;
    if (text === open.body.trim()) {
      setDraft(null);
      return;
    }
    setSaving(true);
    setEditFailed(false);
    let done: Awaited<ReturnType<typeof updateNote>> = { ok: false, body: "", changed: false };
    try {
      done = await updateNote(contactId, open.id, text);
    } catch {
      /* 아래에서 알린다 */
    }
    setSaving(false);
    if (!done.ok) {
      setEditFailed(true);
      return;
    }
    setEdits((e) => ({ ...e, [open.id]: done.body }));
    // 시트는 닫는다: 목록이 새 글로 바로 바뀌어 있고, 곧 뜰 카드가 시트 뒤로 막히지 않는다
    close();
    // 글이 바뀌었으면 고친 글에서 기억해 둘 것을 물어본다(자동으로 적지 않는다)
    if (done.changed && canWrite) void rem.start([{ id: contactId, noteId: open.id, name }], [{ contactId, noteId: open.id }]);
  };

  /** 시트의 '기억해 둘 것 찾기': 이 메모에서 기억해 둘 것을 다시 찾아 물어본다 */
  const findIn = (note: BookNote) => {
    signal("remember_ask", "find");
    close();
    void rem.start([{ id: contactId, noteId: note.id, name }], [{ contactId, noteId: note.id }]);
  };

  // 메모를 지운다(revert면 그 메모가 사람 기록에 더한 것도 같이). 목록에서는 바로 감추고 서버에서 바로 지운다(AI 정리가 아직 안 끝났어도 지운 메모에는 아무것도 적히지 않게).
  // 5초 안에 되돌리면 서버가 메모(같은 글·날짜·더한 것)와 같이 되돌린 칸을 되살린다. 실패하면 목록에 다시 보인다
  const removeIt = async (id: string, revert: boolean) => {
    setFailed(false);
    setGone((g) => [...g, id]);
    setOpen(null);
    let done: Awaited<ReturnType<typeof removeNote>> = { ok: false, restore: null };
    try {
      done = await removeNote(contactId, id, revert);
    } catch {
      /* 아래에서 알린다 */
    }
    if (!done.ok) {
      setGone((g) => g.filter((x) => x !== id));
      setFailed(true);
      return;
    }
    const restore = done.restore;
    if (!restore) return; // 풀 수 없는 메모라 되살릴 것이 없다
    undo.show({
      onUndo: () =>
        void (async () => {
          signal("undo_press", "restore");
          const back = await restoreNote(restore).catch(() => ({ ok: false }));
          if (back.ok) setGone((g) => g.filter((x) => x !== id));
          else setFailed(true);
        })(),
    });
  };

  // 달별로 묶는다(이미 최근 것부터)
  const groups: { key: string; label: string; items: BookNote[] }[] = [];
  for (const n of shown) {
    const key = `${n.date.y}-${n.date.m}`;
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(n);
    else groups.push({ key, label: monthLabel(n.date, today), items: [n] });
  }

  const tabClass = (on: boolean) =>
    `inline-flex items-center gap-[5px] whitespace-nowrap text-[15px] ${on ? "h-[46px] rounded-t-2xl bg-white px-[18px] pb-1.5 font-extrabold" : "h-[38px] rounded-t-[14px] bg-[#E8E4FC] px-4 pb-1 font-bold text-muted"}`;
  const panelId = `${uid}-panel`;

  return (
    <>
      <div className="relative ml-6 mr-4 mt-14 flex flex-1 flex-col">
        {/* 칸막이: 노트 윗선 밑으로 6px 파묻혀(노트가 위에 얹힌다) 켜진 칸은 노트와 이어져 보인다. 켜진 칸이 더 높다 */}
        <div role="tablist" aria-label={name} className="absolute left-4 flex items-end gap-1" style={{ bottom: "calc(100% - 6px)" }}>
          <button type="button" role="tab" id={`${uid}-memo`} aria-selected={tab === "memo"} aria-controls={panelId} onClick={() => pick("memo")} className={tabClass(tab === "memo")}>
            {labels.memo}
            {all.length ? <span className="text-[12px] font-extrabold text-violet">{all.length}</span> : null}
          </button>
          <button type="button" role="tab" id={`${uid}-remembered`} aria-selected={tab === "remembered"} aria-controls={panelId} onClick={() => pick("remembered")} className={tabClass(tab === "remembered")}>
            {labels.remembered}
          </button>
        </div>
        {/* 노트 위로 빼꼼 내민 캐릭터(노트가 위에 얹혀 손만 걸친 듯) */}
        <div aria-hidden="true" className="pointer-events-none absolute right-3" style={{ bottom: "calc(100% - 3px)" }}>
          <Mascot pose={2} size={44} />
        </div>

        <Notebook margin ringsBottom={150} className="flex flex-1 flex-col" pageClassName="flex min-h-[300px] flex-1 flex-col">
          <div role="tabpanel" id={panelId} aria-labelledby={`${uid}-${tab}`} className="flex-1">
            {tab === "memo" ? (
              <div style={{ paddingTop: TOP }}>
                <div className="relative" style={ruledLines(RULE_VIEW - 1, RULE_VIEW)}>
                  {/* 찾는 칸: 높이가 줄 두 칸(RULE_VIEW × 2)이라 아래 메모가 줄에 맞게 이어진다 */}
                  {find !== null ? (
                    <div id={`${uid}-find`} role="search" className="relative" style={{ height: RULE_VIEW * 2 }}>
                      <MagnifierGlyph size={18} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-subtle" />
                      <input
                        type="search"
                        autoFocus
                        value={find}
                        onChange={(e) => setFind(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape" && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            setFind(null);
                          }
                        }}
                        placeholder={labels.search}
                        aria-label={labels.search}
                        enterKeyHint="search"
                        className="absolute inset-y-0 left-0 right-0 my-auto h-11 w-full rounded-2xl border-[1.5px] border-dash bg-white pl-[42px] pr-12 text-[16px] font-medium outline-none placeholder:text-subtle focus:border-violet [&::-webkit-search-cancel-button]:appearance-none"
                      />
                      <button type="button" aria-label={labels.close} onClick={() => setFind(null)} className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted">
                        <Icon name="close" size={18} strokeWidth={2} />
                      </button>
                    </div>
                  ) : null}
                  {needle && !shown.length ? (
                    <p role="status" className="text-[15px] font-semibold text-muted" style={{ height: RULE_VIEW * 2, lineHeight: `${RULE_VIEW}px` }}>
                      {labels.searchEmpty}
                    </p>
                  ) : null}
                  {failed ? (
                    <p role="alert" className="flex items-center text-[13px] text-red" style={{ height: RULE_VIEW }}>
                      {labels.error}
                    </p>
                  ) : null}
                  {groups.map((g) => (
                    <div key={g.key}>
                      <MonthChip label={g.label} />
                      {g.items.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setDraft(null);
                            setEditFailed(false);
                            setOpen(n);
                          }}
                          aria-haspopup="dialog"
                          className="grid w-full grid-cols-[48px_minmax(0,1fr)] text-left"
                          style={{ lineHeight: `${RULE_VIEW}px` }}
                        >
                          {/* 날짜: 날은 크게, 요일은 작게 옆에 */}
                          <span className="whitespace-nowrap">
                            <span className="text-[20px] font-extrabold tracking-[-0.04em]">{n.date.d}</span>
                            <span className="ml-1 text-[12px] font-semibold text-subtle">{weekdayShort(n.date, locale)}</span>
                          </span>
                          <span className="line-clamp-6 whitespace-pre-line text-[16.5px] font-medium tracking-[-0.025em]">
                            {needle
                              ? noteParts(n.body, needle).map((part, i) =>
                                  part.hit ? (
                                    <mark key={i} className="hl bg-transparent text-inherit">
                                      {part.text}
                                    </mark>
                                  ) : (
                                    part.text
                                  ),
                                )
                              : n.body}
                          </span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                {/* 오른쪽 아래 연필 단추(아래 PersonBook 끝)가 마지막 메모를 가리지 않게 비워 두는 자리 */}
                {canWrite ? <div aria-hidden="true" style={{ height: PEN_ROOM }} /> : null}
              </div>
            ) : (
              <div className="pb-1 pt-3.5">
                <div className="flex h-8 items-center justify-end">
                  <AppLink href={`/people/${contactId}/edit`} aria-label={labels.edit} className="relative flex h-8 items-center gap-1 px-1 text-[13.5px] font-bold text-violet before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-['']">
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 20h4L19 9l-4-4L4 16z" />
                      <path d="M13.5 6.5l4 4" />
                    </svg>
                    {labels.edit}
                  </AppLink>
                </div>
                {remembered}
              </div>
            )}
          </div>
          {/* 노트 맨 끝: 아래 메뉴에 가리지 않게 비운다 */}
          <div className="page-end" />
        </Notebook>

        {open ? (
          <Sheet
            id={`${uid}-note`}
            title={formatDayFull(open.date, locale)}
            titleClassName="text-[18px] font-extrabold leading-none"
            handle
            closeLabel={labels.close}
            onClose={close}
            footer={
              draft !== null ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => setDraft(null)} disabled={saving} className="btn-outline flex-1">
                    {labels.cancel}
                  </button>
                  <button type="button" onClick={() => void saveEdit()} disabled={saving || !draft.trim()} className="btn-primary flex-1">
                    {labels.save}
                  </button>
                </div>
              ) : open.adds.length ? (
                <div className="flex gap-2">
                  <button type="button" onClick={() => void removeIt(open.id, false)} className="btn-outline flex-1">
                    {labels.delOnly}
                  </button>
                  <button type="button" onClick={() => void removeIt(open.id, true)} className="btn-outline flex-1 !bg-red-soft !text-red">
                    {labels.delWith}
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => void removeIt(open.id, false)} className="flex h-11 items-center gap-1.5 self-start rounded-full bg-red-soft px-4 text-[14px] font-bold text-red">
                  <Icon name="trash" size={16} strokeWidth={1.8} />
                  {labels.del}
                </button>
              )
            }
          >
            {draft !== null ? (
              <div className="px-6 pb-3 pt-2">
                <textarea
                  autoFocus
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={1000}
                  rows={5}
                  aria-label={labels.fix}
                  className="block max-h-[40dvh] min-h-[8.5rem] w-full resize-none rounded-2xl border-[1.5px] border-dash bg-white px-3.5 py-3 text-[17px] font-medium leading-[1.55] outline-none [field-sizing:content] focus:border-violet"
                />
                {editFailed ? (
                  <p role="alert" className="mt-2 text-[13px] text-red">
                    {labels.error}
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <p className="whitespace-pre-line px-6 pb-1 pt-2 text-[17px] font-medium leading-[1.6]">{open.body}</p>
                <div className="flex flex-wrap justify-end gap-2 px-6 pb-2">
                  {canWrite ? (
                    <button type="button" onClick={() => findIn(open)} className="flex h-11 items-center gap-1.5 rounded-full bg-violet-soft px-4 text-[14px] font-bold text-violet-ink">
                      <MagnifierGlyph size={16} />
                      {labels.find}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setEditFailed(false);
                      setDraft(open.body);
                    }}
                    className="flex h-11 items-center gap-1.5 rounded-full bg-violet-soft px-4 text-[14px] font-bold text-violet-ink"
                  >
                    <Icon name="pencil" size={16} strokeWidth={1.8} />
                    {labels.fix}
                  </button>
                </div>
              </>
            )}
            {draft === null && open.adds.length ? (
              <div className="mx-6 mb-3 rounded-2xl bg-violet-wash px-3.5 pb-3 pt-3">
                <p className="text-[12.5px] font-bold text-subtle">{labels.added}</p>
                <ul className="mt-2 flex flex-col gap-2">
                  {open.adds.map((a, i) => (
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
            {/* 시트가 열려 있으면 토스트도 그 안에(열린 시트 밖은 키보드로 갈 수 없다) */}
            {undo.toast}
          </Sheet>
        ) : (
          undo.toast
        )}

        {/* 메모를 고친 뒤·'기억해 둘 것 찾기': 이렇게 기억해 둘까요? */}
        {flow ? (
          <SaveCard
            flow={flow}
            today={today}
            labels={{ ...labels.card, newBadge: labels.newBadge, saved: "", more: labels.close }}
            onToggle={rem.toggle}
            onToggleAll={rem.toggleAll}
            onDate={rem.setDate}
            onConfirm={() => void rem.confirm()}
            onSkip={() => {
              rem.skip();
              rem.close();
            }}
            onOpen={(id, added) => {
              rem.close();
              // 카드가 보인 다른 사람(같은 메모의 다른 사람·새 사람) 보기는 그 사람 화면으로
              if (id !== contactId) return router.push(personHref(id, added));
              if (added) pick("remembered");
            }}
            onUndo={() => void rem.undo()}
            onContinue={rem.close}
            onCancel={rem.close}
            cancelLabel={labels.close}
          />
        ) : null}
      </div>
      {/* 오른쪽 아래 연필(시안 V1): 보라 동그라미 60, 하단 메뉴 윗면 위로 28px(.memo-mic). 메모장 칸에서만, 키보드가 뜨면 숨는다.
          높이 0짜리 sticky 줄이라 화면이 길어져도 같은 자리에 있다. 노트(위 flex-1)가 화면 아래까지 늘어나 이 줄도 맨 아래에 있다 */}
      {tab === "memo" && canWrite ? (
        <div className="memo-mic sticky z-20 h-0 w-full [:root[data-kb]_&]:hidden">
          <div className="absolute bottom-0 right-[26px] h-[60px] w-[60px]">
            <AppLink href={`/voice?to=${contactId}`} aria-label={labels.write} className="flex h-full w-full items-center justify-center rounded-full bg-violet text-white shadow-[0_10px_22px_rgba(91,75,214,0.38)]">
              <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20h4L19 9l-4-4L4 16z" />
                <path d="M13.5 6.5l4 4" />
              </svg>
            </AppLink>
          </div>
        </div>
      ) : null}
    </>
  );
}
