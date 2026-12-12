import { weekday, type DateSpec, type YMD } from "./calendar";
import type { Locale } from "./locale";

const WEEKDAY_SHORT: Record<Locale, string[]> = {
  ko: ["일", "월", "화", "수", "목", "금", "토"],
};

const WEEKDAY_LONG: Record<Locale, string[]> = {
  ko: ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"],
};

export function weekdayShort(v: YMD, locale: Locale): string {
  return WEEKDAY_SHORT[locale][weekday(v)]!;
}

export function weekdayLong(v: YMD, locale: Locale): string {
  return WEEKDAY_LONG[locale][weekday(v)]!;
}

export function weekdayNames(locale: Locale): string[] {
  return WEEKDAY_SHORT[locale];
}

export function monthName(m: number, _locale: Locale): string {
  return `${m}월`;
}

/** 11월 20일 */
export function formatMonthDay(v: { m: number; d: number }, _locale: Locale): string {
  return `${v.m}월 ${v.d}일`;
}

/** 달력 숫자처럼: 11.20 */
export function formatDotted(v: { m: number; d: number }): string {
  return `${v.m}.${v.d}`;
}

/** 11월 20일 금요일 */
export function formatDayFull(v: YMD, locale: Locale): string {
  return `${v.m}월 ${v.d}일 ${weekdayLong(v, locale)}`;
}

/** 2027년 11월 9일 화요일 */
export function formatDateLong(v: YMD, locale: Locale): string {
  return `${v.y}년 ${formatDayFull(v, locale)}`;
}

/** 음력 10월 12일, 양력은 10월 12일 */
export function formatSpec(spec: DateSpec, locale: Locale): string {
  if (spec.calendar === "solar") return formatMonthDay({ m: spec.month, d: spec.day }, locale);
  return `음력 ${spec.leap ? "윤" : ""}${spec.month}월 ${spec.day}일`;
}

/** 연도까지: "1990년 11월 20일", "음력 1956년 10월 13일". 연도를 모르면 formatSpec과 같다 */
export function formatSpecFull(spec: DateSpec, locale: Locale): string {
  if (!spec.year) return formatSpec(spec, locale);
  return `${spec.calendar === "lunar" ? `음력 ${spec.leap ? "윤" : ""}` : ""}${spec.year}년 ${spec.month}월 ${spec.day}일`;
}

/** 오늘 / 내일 / 7일 남음 */
export function formatDaysLeft(n: number, _locale: Locale): string {
  return n === 0 ? "오늘" : n === 1 ? "내일" : `${n}일 남음`;
}

const KO_UNITS = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"];
const KO_TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"];

/** 세는 말 앞의 수를 글자로: 고유어(1 → 한, 2 → 두, 20 → 스무, 21 → 스물한), 100 이상은 숫자 그대로 */
export function countWord(n: number, _locale: Locale): string {
  if (!Number.isInteger(n) || n < 1 || n > 99) return String(n);
  if (n === 20) return "스무";
  return (KO_TENS[Math.floor(n / 10)] ?? "") + (KO_UNITS[n % 10] ?? "");
}
