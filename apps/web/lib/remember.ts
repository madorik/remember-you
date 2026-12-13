// 메모를 저장한 뒤 AI가 '이렇게 기억해 둘까요?'로 내놓는 제안: 서버(app/actions/capture.ts)와 화면(SaveCard·useRemember)이 같이 쓰는 모양과 순수 함수.
// 서버 전용 모듈을 들이지 않는다(화면 번들에도 들어간다)
import { isValidSpec, translate, type CaptureOp, type DateSpec, type EffectLine, type Locale, type Section } from "@readme/core";
import type { CaptureItem } from "./capture-ai";

/** 제안의 한 줄: 한 사람의 한 칸에 무엇을 할지 */
export interface ProposalLine {
  /** 이 줄의 열쇠(AI가 나눈 항목의 차례). 한 제안 안에서 겹치지 않는다 */
  key: string;
  op: CaptureOp;
  section: Section;
  /** 칸 이름("알레르기") */
  label: string;
  /** 보일 값("땅콩"). 날짜 칸은 날짜를 따로 보이니 이름("집들이")만 */
  value: string;
  /** 고칠 수 있는 날짜(양력 생일·기념일·챙길 날). 그 밖에는 null */
  date: DateSpec | null;
  /** 상대적인 말('다음 주 화요일')을 풀어서 나온 값이면 그 말 그대로 */
  heard: string | null;
  /** 화면이 확인 때 그대로 되돌려 보내는 항목(서버가 다시 확인한다) */
  item: CaptureItem;
}

/** 한 사람 몫의 줄들. id가 null이면 아직 없는 사람(확인하면 새로 만든다) */
export interface ProposalGroup {
  key: string;
  id: string | null;
  name: string;
  isNew: boolean;
  lines: ProposalLine[];
}

/** 제안을 만든 결과(서버 proposeSaved). state는 어떻게 끝났나, groups는 보일 줄(없으면 빈 목록) */
export interface ProposeResult {
  state: "ok" | "known" | "nothing" | "ai_off" | "limit" | "failed";
  groups: ProposalGroup[];
  /** 이 제안이 읽은 메모들(확인 때 그대로 돌려보낸다) */
  notes: { contactId: string; noteId: string }[];
}

/** 확인 때 화면이 보내는 줄: 누구(기존 사람 id 또는 새 사람 이름)와 고쳤을 수 있는 항목 */
export interface ConfirmLine {
  id: string | null;
  name: string;
  item: CaptureItem;
}

/** 확인해서 적은 사람 한 명(메모가 들어간 사람마다) */
export interface AppliedPerson {
  contactId: string;
  noteId: string;
  name: string;
  /** 이번 확인으로 새로 만든 사람 */
  isNew: boolean;
  /** 적은 줄(더하기·바꾸기·빼기 모두) */
  lines: EffectLine[];
  /**
   * 이번 확인이 바꾼 칸(더하기·바꾸기·빼기 모두)의 옛 값과 적은 값: 되돌리기가 그대로 쓴다(지금 값이 적은 값 그대로일 때만 옛 값으로).
   * 바뀐 칸이 없으면 빈 목록 — 되돌릴 게 없으니 되돌리기를 내놓지 않는다
   */
  undo: UndoStep[];
  /** 이번 확인 앞에 그 메모에 이미 남아 있던 일의 수: 되돌리기가 메모에서 이번에 붙은 일(그 뒤)만 걷어 낸다 */
  from: number;
}

/** 칸 하나를 되돌릴 때 쓰는 값: 이번 확인 앞의 칸(없었으면 null)과 이번에 적은 칸 */
export interface UndoStep {
  section: Section;
  before: unknown;
  after: unknown;
}

/** 되돌릴 수 있나: 바뀐 칸이 하나라도 있다 */
export const undoable = (p: Pick<AppliedPerson, "undo">): boolean => p.undo.length > 0;

/** 확인한 결과 */
export interface ConfirmResult {
  ok: boolean;
  people: AppliedPerson[];
  /** 이번에 새로 만든 사람 수 */
  created: number;
  /** 아직 저장하지 않은 메모를 이번에 처음 저장했고, 이 계정의 첫 메모다(저장해 둔 메모를 확인한 때는 늘 false). 화면이 첫 메모 뒤 '알림 받기' 안내를 띄울 차례를 정한다 */
  first: boolean;
}

/** 아직 저장하지 않은 메모(사람을 못 골라 AI가 먼저 사람을 찾은 메모): '기억해 두기'가 메모까지 저장한다. via는 말로·글로 적었나(이용 기록) */
export interface UnsavedMemo {
  text: string;
  via: "voice" | "text";
}

/**
 * 처음부터 꺼 둘 줄: 알레르기·못 먹는 것을 빼거나 바꾸는 줄(안전에 관한 것이라 사람이 직접 켜야 적는다).
 * 켜지 않으면 적지 않으니, 말을 잘못 알아들어 알레르기가 조용히 지워지는 일이 없다
 */
export function defaultOff(groups: readonly ProposalGroup[]): string[] {
  return groups.flatMap((g) => g.lines.filter((l) => l.section === "safety" && l.op !== "add").map((l) => l.key));
}

/** 줄의 값 글: 더하기는 값 그대로, 바꾸기는 '땅콩으로 바꾸기', 빼기는 '땅콩 빼기'(값이 없으면 '모두 지우기') */
export function proposalValue(op: CaptureOp, value: string, locale: Locale): string {
  if (op === "remove") return value ? translate(locale, "memo.card.remove", { value }) : translate(locale, "memo.card.clear");
  if (op === "replace" && value) return translate(locale, "memo.card.change", { value });
  return value;
}

/** 줄 글: "알레르기 · 땅콩 빼기" */
export function proposalText(l: Pick<ProposalLine, "op" | "label" | "value">, locale: Locale): string {
  const v = proposalValue(l.op, l.value, locale);
  return v ? `${l.label} · ${v}` : l.label;
}

/** 고칠 수 있는 날짜인가: 양력이고 더하기·바꾸기인 날짜 칸(음력은 날짜 칸으로 고르기 어렵다) */
export function editableDate(date: DateSpec | null | undefined, op: CaptureOp): date is DateSpec {
  return !!date && op !== "remove" && date.calendar === "solar" && isValidSpec(date);
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** 해가 없는 날짜를 날짜 칸에 보일 때의 해: 올해(2월 29일이면 가까운 윤년) */
function showYear(d: DateSpec, thisYear: number): number {
  if (d.year !== undefined) return d.year;
  if (d.month === 2 && d.day === 29) {
    let y = thisYear;
    while (!(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) y++;
    return y;
  }
  return thisYear;
}

/** 날짜 칸(input type=date)에 넣는 값 YYYY-MM-DD */
export function dateInputValue(d: DateSpec, thisYear: number): string {
  return `${pad(showYear(d, thisYear), 4)}-${pad(d.month)}-${pad(d.day)}`;
}

/**
 * 날짜 칸에서 고른 값을 날짜로. 한 번만 있는 날(once)은 연·월·일 그대로, 생일·기념일은 월·일만 쓰고
 * 처음 해가 있던 것(태어난 해)만 고른 해로 바꾼다. 없는 날짜·모양이 틀리면 null
 */
export function dateFromInput(value: string, original: DateSpec, once: boolean): DateSpec | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const spec: DateSpec = { calendar: "solar", month: Number(m[2]), day: Number(m[3]), ...(once || original.year !== undefined ? { year: Number(m[1]) } : {}) };
  return isValidSpec(spec) ? spec : null;
}

/** 한 사람 몫의 줄이 꺼진 정도: 모두 켜짐 / 일부 / 모두 꺼짐 */
export function groupState(group: Pick<ProposalGroup, "lines">, off: readonly string[]): "all" | "some" | "none" {
  const on = group.lines.filter((l) => !off.includes(l.key)).length;
  return on === group.lines.length ? "all" : on === 0 ? "none" : "some";
}

/** 줄 하나를 켜고 끈다 */
export function toggleLine(off: readonly string[], key: string): string[] {
  return off.includes(key) ? off.filter((k) => k !== key) : [...off, key];
}

/** 한 사람의 줄을 한꺼번에: 모두 켜져 있으면 모두 끄고, 아니면 모두 켠다 */
export function toggleGroup(off: readonly string[], group: Pick<ProposalGroup, "lines">): string[] {
  const keys = group.lines.map((l) => l.key);
  return groupState(group, off) === "all" ? [...new Set([...off, ...keys])] : off.filter((k) => !keys.includes(k));
}

/** 켜진 줄 수 */
export function checkedCount(groups: readonly ProposalGroup[], off: readonly string[]): number {
  return groups.reduce((n, g) => n + g.lines.filter((l) => !off.includes(l.key)).length, 0);
}

/** 모든 줄 수 */
export function lineCount(groups: readonly ProposalGroup[]): number {
  return groups.reduce((n, g) => n + g.lines.length, 0);
}

/** 확인 때 서버로 보낼 줄: 켜진 줄만, 고친 날짜(dates)가 있으면 그 날짜로 */
export function confirmLines(groups: readonly ProposalGroup[], off: readonly string[], dates: Readonly<Record<string, DateSpec>>): ConfirmLine[] {
  return groups.flatMap((g) =>
    g.lines
      .filter((l) => !off.includes(l.key))
      .map((l) => ({ id: g.id, name: g.isNew ? g.name : "", item: dates[l.key] ? { ...l.item, date: dates[l.key]! } : l.item })),
  );
}

/** 확인 결과가 어떤 모양인가(이벤트): 모두 켜서 / 일부만 켜서 */
export function confirmKind(groups: readonly ProposalGroup[], off: readonly string[]): "all" | "some" {
  return checkedCount(groups, off) === lineCount(groups) ? "all" : "some";
}
