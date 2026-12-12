// 음력 생일 가이드(/lunar-birthday)의 변환기가 쓰는 순수 계산. 음력 변환 라이브러리(@readme/core의 lunarToSolar)는 서버에서만 돌리고,
// 그 결과로 만든 '음력 달마다 양력 1일·달 길이' 표(LunarMonthRow)만 화면에 내려 보낸다. 브라우저는 표에서 날짜를 더하기만 해서(라이브러리·번들 없이) 같은 답을 낸다.
// 규칙은 lunarToSolar와 같다: 그 해에 윤달이 없는데 윤달로 고르면 평달로, 그 달이 29일까지인데 30일을 고르면 29일로 계산한다(lib/__tests__/lunar-guide.test.ts가 모든 경우를 라이브러리와 견준다)

/** 음력 한 달: 그 달 음력 1일이 양력으로 며칠이고, 며칠까지 있나(29 또는 30) */
export interface LunarMonthRow {
  /** 음력 연도 */
  year: number;
  month: number;
  /** 윤달 */
  leap: boolean;
  /** 음력 1일의 양력 날짜(YYYY-MM-DD) */
  start: string;
  days: 29 | 30;
}

export interface SolarDay {
  y: number;
  m: number;
  d: number;
  /** 0 = 일요일 … 6 = 토요일 */
  weekday: number;
}

export type ConvertNote = "leap-missing" | "clamped" | null;

export interface Converted {
  solar: SolarDay;
  /** 윤달로 골랐지만 그 해에 윤달이 없어 평달로 계산했다 / 30일로 골랐지만 그 달은 29일까지라 29일로 계산했다 */
  note: ConvertNote;
  /** 실제로 쓴 음력 날(30일 → 29일로 바뀐 경우를 알려 준다) */
  day: number;
  leap: boolean;
}

const DAY_MS = 86_400_000;

function parse(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

/** YYYY-MM-DD에 n일을 더한 양력 날짜 */
export function addDaysTo(ymd: string, n: number): SolarDay {
  const dt = new Date(parse(ymd) + n * DAY_MS);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), weekday: dt.getUTCDay() };
}

export function findRow(rows: LunarMonthRow[], year: number, month: number, leap: boolean): LunarMonthRow | undefined {
  return rows.find((r) => r.year === year && r.month === month && r.leap === leap);
}

/** 음력 연·월·일(윤달 여부)을 양력으로. 표에 없는 연도·달이면 null */
export function convertLunar(rows: LunarMonthRow[], q: { year: number; month: number; day: number; leap: boolean }): Converted | null {
  let note: ConvertNote = null;
  let leap = q.leap;
  let row = leap ? findRow(rows, q.year, q.month, true) : undefined;
  if (leap && !row) {
    note = "leap-missing";
    leap = false;
  }
  row ??= findRow(rows, q.year, q.month, false);
  if (!row || q.day < 1 || q.day > 30) return null;
  let day = q.day;
  if (day > row.days) {
    day = row.days;
    note ??= "clamped";
  }
  return { solar: addDaysTo(row.start, day - 1), note, day, leap };
}

export const WEEKDAY_LONG = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"] as const;
