"use client";

import type { DateSpec } from "@readme/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { confirmFirstRemember, confirmRemember, proposeSaved, proposeUnsaved, undoRemembered } from "@/app/actions/capture";
import { signal } from "@/components/beacon";
import { markSaved } from "@/components/ReviewAsk";
import { checkedCount, confirmKind, confirmLines, defaultOff, lineCount, toggleGroup, toggleLine, undoable, type AppliedPerson, type ConfirmResult, type ProposalGroup, type ProposeResult, type UnsavedMemo } from "@/lib/remember";
import type { OrganizeState, SavedPerson } from "@/lib/save-result";

/**
 * 카드가 어디까지 왔나
 * thinking AI가 읽는 중 · ask '이렇게 기억해 둘까요?' · applying 기억해 두는 중 · result 제안할 게 없었거나 못 읽었다 · applied 기억해 뒀다
 */
export type RememberPhase = "thinking" | "ask" | "applying" | "result" | "applied";

/** 제안·확인 카드 하나의 상태(id는 카드가 새로 뜰 때마다 다르다: 늦게 온 결과가 다른 카드를 덮지 않게) */
export interface RememberFlow {
  id: number;
  /** 이 메모가 들어간 사람들(카드 첫 줄·'{이름} 보기'·되돌리기). 확인에서 다른 사람·새 사람에게도 메모가 남으면 거기에 보탠다 */
  saved: SavedPerson[];
  /** 읽은 메모들(확인 때 그대로 돌려보낸다) */
  notes: { contactId: string; noteId: string }[];
  phase: RememberPhase;
  /** 제안을 만든 결과(result 단계의 문구를 정한다) */
  state: OrganizeState;
  groups: ProposalGroup[];
  /** 꺼 둔 줄의 열쇠 */
  off: string[];
  /** 사람이 고친 날짜(줄 열쇠 → 날짜) */
  dates: Record<string, DateSpec>;
  /** 기억해 둔 것(사람마다) */
  applied: AppliedPerson[];
  reverted: boolean;
  reverting: boolean;
  /** 이번에 새로 만든 사람이 있다(계속 쓰기 전에 사람 목록을 다시 받는다) */
  fresh: boolean;
  /** 아직 저장하지 않은 메모면 그 글(saved·notes는 비어 있고, '기억해 두기'가 메모까지 저장한다). 저장해 둔 메모의 제안이면 null */
  unsaved: PendingMemo | null;
}

/** 아직 저장하지 않은 메모(사람을 못 골라 AI가 먼저 사람을 찾았다). tz가 있으면 온보딩의 첫 메모(기기 시간대: 저장하면 온보딩이 끝난다) */
export interface PendingMemo extends UnsavedMemo {
  tz: string | null;
}

/** 제안을 이만큼(ms) 기다려도 안 끝나면 카드에 '정리하지 못했어요'를 보인다(서버 일은 끝까지 간다. 늦게 끝나면 그 제안으로 바뀐다) */
const WAIT_MS = 20_000;

/**
 * 메모를 저장하거나 고친 뒤(또는 '기억해 둘 것 찾기'로) '이렇게 기억해 둘까요?' 카드를 움직이는 상태.
 * start가 제안을 만들어(proposeSaved: 아무것도 적지 않는다) 카드에 줄로 보이고, 사람이 켜 둔 줄만 confirm이 적는다(confirmRemember). 끄고 나가면 아무것도 적지 않는다.
 * 사람을 못 골라 메모를 아직 저장하지 않은 때는 find가 같은 제안을 먼저 만들고(proposeUnsaved: 아무것도 저장하지 않는다), '기억해 두기'가 사람을 만들고 메모를 저장하고 줄을 적는다.
 * 사람을 한 명도 못 찾았거나 AI가 못 읽었으면 카드를 띄우지 않고 find가 false를 돌려준다(부른 쪽이 '누구 이야기인지 골라 주세요'로 이어 간다).
 * 이용 기록은 코드와 개수만(organize_result·remember_ask·undo_press): 이름·글은 보내지 않는다
 */
export function useRemember({ onError, onApplied, onSaved }: { onError: () => void; onApplied?: (people: AppliedPerson[]) => void; onSaved?: (result: ConfirmResult) => void }) {
  const [flow, setFlow] = useState<RememberFlow | null>(null);
  const ref = useRef<RememberFlow | null>(null);
  const seq = useRef(0);
  const alive = useRef(false);
  const errorRef = useRef(onError);
  const appliedRef = useRef(onApplied);
  const savedRef = useRef(onSaved);
  useEffect(() => {
    ref.current = flow;
    errorRef.current = onError;
    appliedRef.current = onApplied;
    savedRef.current = onSaved;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /** 제안 결과를 카드에 보인다(late: 기다리다 지친 카드를 늦게 온 결과로 바꾸는 때) */
  const show = useCallback((id: number, got: ProposeResult | "timeout" | null, late: boolean) => {
    const state: OrganizeState = got === "timeout" ? "timeout" : (got?.state ?? "failed");
    const groups = got && got !== "timeout" && state === "ok" ? got.groups : [];
    const n = lineCount(groups);
    const cur = ref.current;
    if (!cur || cur.id !== id || (late && !(cur.phase === "result" && cur.state === "timeout"))) return;
    // 기다리다 지친 것은 그 때 한 번 센다(늦게 온 결과를 또 세지 않는다)
    if (!late) signal("organize_result", state, n);
    if (n) signal("remember_ask", "shown", n);
    setFlow((f) => (f && f.id === id ? { ...f, phase: n ? "ask" : "result", state, groups, off: defaultOff(groups), dates: {} } : f));
  }, []);

  /** 카드를 띄워 제안을 만든다. saved는 이 메모가 들어간 사람들(카드 첫 줄을 보일 때), notes는 읽을 메모들 */
  const start = useCallback(
    async (saved: SavedPerson[], notes: { contactId: string; noteId: string }[], fresh = false) => {
      const id = ++seq.current;
      const next: RememberFlow = { id, saved, notes, phase: "thinking", state: "ok", groups: [], off: [], dates: {}, applied: [], reverted: false, reverting: false, fresh, unsaved: null };
      ref.current = next;
      setFlow(next);
      const call = proposeSaved(notes).catch(() => null);
      const first = await Promise.race([call, new Promise<"timeout">((resolve) => window.setTimeout(() => resolve("timeout"), WAIT_MS))]);
      if (!alive.current || seq.current !== id) return;
      show(id, first, false);
      // 기다리다 지쳤어도 서버 일은 끝까지 간다: 늦게라도 끝나면 카드를 그 제안으로 바꾼다
      if (first === "timeout") void call.then((late) => alive.current && seq.current === id && show(id, late, true));
    },
    [show],
  );

  /**
   * 사람을 못 골라 아직 저장하지 않은 메모에서 AI가 먼저 사람을 찾는다(proposeUnsaved: 아무것도 저장하지 않는다). 줄이 있으면 카드가 '이렇게 기억해 둘까요?'로 바뀌고 found가 true.
   * 줄이 없으면(아무도 못 찾음·이미 아는 내용·AI 꺼짐·한도·실패·시간 초과) 카드를 닫고 found가 false다: 메모도 사람도 아무것도 저장되지 않았다. state는 어떻게 끝났나.
   * leave는 사람이 일부러 뺀 사람(칩의 ×)의 묶음 열쇠: 그 사람의 묶음은 제안에서 뺀다
   */
  const find = useCallback(async (unsaved: PendingMemo, leave: ReadonlySet<string> = new Set()): Promise<{ found: boolean; state: OrganizeState }> => {
    const id = ++seq.current;
    const next: RememberFlow = { id, saved: [], notes: [], phase: "thinking", state: "ok", groups: [], off: [], dates: {}, applied: [], reverted: false, reverting: false, fresh: false, unsaved };
    ref.current = next;
    setFlow(next);
    const got = await Promise.race([proposeUnsaved(unsaved.text).catch(() => null), new Promise<"timeout">((resolve) => window.setTimeout(() => resolve("timeout"), WAIT_MS))]);
    if (!alive.current || seq.current !== id) return { found: false, state: "failed" };
    const state: OrganizeState = got === "timeout" ? "timeout" : (got?.state ?? "failed");
    const groups = got && got !== "timeout" && state === "ok" ? got.groups.filter((g) => !leave.has(g.key)) : [];
    const n = lineCount(groups);
    signal("organize_result", state, n);
    if (!n) {
      // 서버 일이 늦게 끝나도 저장할 것이 없으니 카드를 다시 띄우지 않는다
      ref.current = null;
      setFlow(null);
      return { found: false, state };
    }
    signal("remember_ask", "shown", n);
    setFlow((f) => (f && f.id === id ? { ...f, phase: "ask", state, groups, off: defaultOff(groups), dates: {} } : f));
    return { found: true, state };
  }, []);

  const toggle = useCallback((key: string) => setFlow((f) => (f && f.phase === "ask" ? { ...f, off: toggleLine(f.off, key) } : f)), []);
  const toggleAll = useCallback((groupKey: string) => setFlow((f) => (f && f.phase === "ask" ? { ...f, off: toggleGroup(f.off, f.groups.find((g) => g.key === groupKey) ?? { lines: [] }) } : f)), []);
  const setDate = useCallback((key: string, date: DateSpec) => setFlow((f) => (f && f.phase === "ask" ? { ...f, dates: { ...f.dates, [key]: date } } : f)), []);

  /** '기억해 두기': 켜 둔 줄만 적는다 */
  const confirm = useCallback(async () => {
    const f = ref.current;
    if (!f || f.phase !== "ask") return;
    const lines = confirmLines(f.groups, f.off, f.dates);
    if (!lines.length) return;
    const id = f.id;
    const next: RememberFlow = { ...f, phase: "applying" };
    ref.current = next;
    setFlow(next);
    signal("remember_ask", confirmKind(f.groups, f.off), lines.length);
    const u = f.unsaved;
    const r = await (u ? (u.tz !== null ? confirmFirstRemember(lines, { text: u.text, via: u.via }, u.tz) : confirmRemember([], lines, { text: u.text, via: u.via })) : confirmRemember(f.notes, lines)).catch(() => null);
    if (!alive.current || seq.current !== id) return;
    if (!r?.ok) {
      // 사람은 이미 만들어졌는데 적다가 실패했다: 사람 목록을 다시 받게 한다(fresh). 다시 눌러도 서버가 같은 이름의 내 사람을 찾아 새 사람을 또 만들지 않는다
      const made = r && r.created > 0;
      setFlow((cur) => (cur && cur.id === id ? { ...cur, phase: "ask", fresh: cur.fresh || !!made } : cur));
      errorRef.current();
      return;
    }
    // 저장 전 메모였다면 이제 메모가 실제로 저장됐다(리뷰 부탁의 메모 수·첫 메모 안내·쓰던 글 지우기는 부른 쪽이 여기서 한다)
    if (u) savedRef.current?.(r);
    const wrote = r.people.some((p) => p.lines.length > 0);
    // 실제로 적혔다: 스토어 리뷰를 부탁할 좋은 순간(이어서 홈·사람 화면에 가면). 더할 게 없었던 것·실패는 아니다
    if (wrote || r.created > 0) markSaved();
    setFlow((cur) => {
      if (!cur || cur.id !== id) return cur;
      // 다른 사람·새 사람에게도 같은 메모가 남았다: 카드 첫 줄·보기·되돌리기에 같이 든다
      const more = r.people.filter((p) => !cur.saved.some((s) => s.noteId === p.noteId)).map((p) => ({ id: p.contactId, noteId: p.noteId, name: p.name }));
      return { ...cur, saved: [...cur.saved, ...more], phase: wrote || r.created > 0 ? "applied" : "result", state: "nothing", applied: r.people, fresh: cur.fresh || r.created > 0 };
    });
    appliedRef.current?.(r.people);
  }, []);

  /** '그냥 둘게요'(저장 전 메모는 '직접 고를게요') 또는 답하지 않고 나감: 아무것도 적지 않는다. 카드를 닫는 일은 부른 쪽이 한다 */
  const skip = useCallback(() => {
    const f = ref.current;
    if (!f || f.phase !== "ask") return;
    // 저장 전 메모에서는 '직접 고를게요'(pick)
    signal("remember_ask", f.unsaved ? "pick" : "skip");
  }, []);

  /**
   * 카드의 '되돌리기': 이번에 기억해 둔 것(더하기·바꾸기·빼기)을 칸마다 옛 값으로 되돌린다(메모와 그 전 기록은 그대로).
   * 하나도 되돌리지 못했으면(그 사이 직접 고쳤거나 실패) '되돌렸어요'를 보이지 않고 오류를 알린다
   */
  const undo = useCallback(async () => {
    const f = ref.current;
    if (!f || f.phase !== "applied" || f.reverting || f.reverted) return;
    const targets = f.applied.filter(undoable);
    const next: RememberFlow = { ...f, reverting: true };
    ref.current = next;
    setFlow(next);
    signal("undo_press", "all", targets.length);
    const out = await undoRemembered(targets.map((p) => ({ contactId: p.contactId, noteId: p.noteId, from: p.from, undo: p.undo }))).catch(() => null);
    if (!alive.current) return;
    const ok = !!out?.ok && out.restored > 0;
    setFlow((cur) => (cur && cur.id === f.id ? { ...cur, reverting: false, reverted: ok } : cur));
    if (!ok) errorRef.current();
  }, []);

  const close = useCallback(() => {
    ref.current = null;
    setFlow(null);
  }, []);

  /** 카드 아래 큰 단추가 켜져 있나: 켜 둔 줄이 하나라도 있고 적는 중이 아닐 때 */
  const canConfirm = !!flow && flow.phase === "ask" && checkedCount(flow.groups, flow.off) > 0;

  return { flow, canConfirm, start, find, toggle, toggleAll, setDate, confirm, skip, undo, close };
}
