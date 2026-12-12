// 음력 생일 가이드(/lunar-birthday)의 내용과 표: 음력 한 달마다 양력 1일·달 길이를 @readme/core의 음력 변환(lunarToSolar·hasLeapMonth, 앱이 생일을 양력으로 바꿀 때 쓰는 그 코드)으로 만든다.
// 표의 숫자는 모두 이 계산에서 나온다(손으로 적은 날짜 없음). 연도를 바꾸거나 글을 고치면 LUNAR_GUIDE_UPDATED도 바꾼다(사이트맵 수정일·구조화 데이터·화면 날짜)

import { diffDays, hasLeapMonth, lunarToSolar, sameYmd, ymdKey } from "@readme/core";
import type { Faq } from "./faq";
import { addDaysTo, WEEKDAY_LONG, type LunarMonthRow, type SolarDay } from "./lunar-convert";

/** 처음 낸 날 / 마지막으로 고친 날(YYYY-MM-DD) */
export const LUNAR_GUIDE_PUBLISHED = "2026-12-12";
export const LUNAR_GUIDE_UPDATED = "2026-12-12";

/** 이 글이 표로 보여 주는 해(음력 연도) */
export const GUIDE_YEAR = 2027;
/** 변환기가 고를 수 있는 해(음력 연도) */
export const CONVERTER_YEARS = [2026, 2027, 2028] as const;
/** 윤달이 언제 있었고 있을지 글에서 보여 주는 해 */
export const LEAP_YEARS = [2025, 2026, 2027, 2028] as const;

export const LUNAR_TITLE = "2027년 음력 생일 양력 변환표, 음력 생일 알림 받는 법";
export const LUNAR_DESCRIPTION = "2027년 음력 생일(부모님 음력 생신)이 양력으로 며칠인지 월별 표와 변환기로 확인하고, 음력 생일 알림을 해마다 받는 방법을 알려 드려요.";

/** 한 해(음력 연도)의 음력 달 목록(윤달 포함): 달마다 음력 1일의 양력 날짜와 달 길이 */
export function lunarMonthRows(year: number): LunarMonthRow[] {
  const rows: LunarMonthRow[] = [];
  for (let month = 1; month <= 12; month++) {
    for (const leap of hasLeapMonth(year, month) ? [false, true] : [false]) {
      const first = lunarToSolar(year, month, 1, leap);
      if (!first) continue;
      // 30일을 물으면 그 달이 29일까지일 때 29일 날짜를 돌려주니, 30일과 29일 답이 같으면 29일까지만 있는 달
      const d30 = lunarToSolar(year, month, 30, leap);
      const d29 = lunarToSolar(year, month, 29, leap);
      rows.push({ year, month, leap, start: ymdKey(first), days: d30 && d29 && sameYmd(d30, d29) ? 29 : 30 });
    }
  }
  return rows;
}

export function allRows(): LunarMonthRow[] {
  return CONVERTER_YEARS.flatMap((y) => lunarMonthRows(y));
}

/** 양력 날짜 글: 2월 7일 */
export function mdText(s: { m: number; d: number }): string {
  return `${s.m}월 ${s.d}일`;
}

/** 표 한 칸: 음력 month월 day일의 양력(연 포함 여부는 호출하는 쪽이 정한다). 윤달·없는 날은 null */
export function solarOf(rows: LunarMonthRow[], month: number, day: number, leap = false) {
  const r = rows.find((x) => x.month === month && x.leap === leap);
  if (!r || day > r.days) return null;
  return addDaysTo(r.start, day - 1);
}

export interface LunarFacts {
  /** GUIDE_YEAR 음력 달 목록 */
  rows: LunarMonthRow[];
  /** 설날(음력 1월 1일)·추석(음력 8월 15일)의 양력 */
  seollal: SolarDay;
  chuseok: SolarDay;
  /** 같은 음력 8월 15일이 해마다 양력으로 며칠인가(CONVERTER_YEARS) */
  chuseokByYear: { year: number; solar: SolarDay }[];
  /** 설날(음력 1월 1일)의 양력(CONVERTER_YEARS) */
  seollalByYear: { year: number; solar: SolarDay }[];
  /** LEAP_YEARS 안의 윤달(해·달) */
  leapMonths: { year: number; month: number }[];
  /** 설날이 앞 해보다 양력으로 며칠 앞당겨졌나(음력 열두 달이 양력 1년보다 짧아서): 두 설날 사이 날수를 365에서 뺀 값 */
  seollalShift: { from: number; to: number; days: number; between: number }[];
}

/** 음력 연·월·일(평달)의 양력. 요일까지 */
function solarDay(year: number, month: number, day: number): SolarDay {
  const s = lunarToSolar(year, month, day);
  if (!s) throw new Error(`음력 ${year}년 ${month}월 ${day}일을 변환하지 못했다`);
  return addDaysTo(ymdKey(s), 0);
}

export function lunarFacts(): LunarFacts {
  const rows = lunarMonthRows(GUIDE_YEAR);
  const leapMonths = LEAP_YEARS.flatMap((year) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => hasLeapMonth(year, m)).map((month) => ({ year, month })));
  const seollalShift = CONVERTER_YEARS.slice(0, -1).map((from) => {
    const a = lunarToSolar(from, 1, 1)!;
    const b = lunarToSolar(from + 1, 1, 1)!;
    const between = diffDays(a, b);
    return { from, to: from + 1, days: 365 - between, between };
  });
  return {
    rows,
    seollal: solarDay(GUIDE_YEAR, 1, 1),
    chuseok: solarDay(GUIDE_YEAR, 8, 15),
    chuseokByYear: CONVERTER_YEARS.map((year) => ({ year, solar: solarDay(year, 8, 15) })),
    seollalByYear: CONVERTER_YEARS.map((year) => ({ year, solar: solarDay(year, 1, 1) })),
    leapMonths,
    seollalShift,
  };
}

/** 연·월·일 글: 2027년 2월 7일 */
export function ymdText(s: { y: number; m: number; d: number }): string {
  return `${s.y}년 ${s.m}월 ${s.d}일`;
}

/** 출처: 날짜는 한국천문연구원 천문우주지식정보 월력 자료와 우주항공청 월력요항으로 맞춰 봤다(2026-12-12 확인) */
export const LUNAR_SOURCES = [
  { label: "한국천문연구원 천문우주지식정보: 월력 자료 2027년(음력 대월 30일·소월 29일, 설날 2월 7일, 추석 9월 15일, 2027년 윤달 없음)", href: "https://astro.kasi.re.kr/life/post/calendarData?year=2027" },
  { label: "우주항공청: 2027년도 월력요항 발표 보도자료(2026년 6월 29일, 설날 2월 7일·추석 9월 15일)", href: "https://m.korea.kr/briefing/pressReleaseView.do?newsId=156768474" },
] as const;

/** 자주 묻는 질문(눈에 보이는 글 = FAQPage 글). 날짜는 위 계산에서 만든다 */
export function lunarFaq(f: LunarFacts): Faq[] {
  const leap2028 = f.leapMonths.find((l) => l.year === 2028);
  const m12 = solarOf(f.rows, 12, 15)!;
  const c = (year: number) => ymdText(f.chuseokByYear.find((x) => x.year === year)!.solar);
  return [
    {
      q: "음력 생일은 해마다 양력으로 같은 날인가요?",
      a: `아니요, 해마다 달라요. 예를 들어 음력 8월 15일은 ${c(2026)}, ${c(2027)}, ${c(2028)}로 해마다 옮겨 가요. 그래서 양력 날짜로 ‘매년 반복’을 걸어 두면 음력 생일과 어긋나고, 해마다 그 해의 양력 날짜로 바꿔야 해요.`,
    },
    {
      q: "2027년 설날과 추석은 양력으로 며칠인가요?",
      a: `${GUIDE_YEAR}년 설날(음력 1월 1일)은 ${ymdText(f.seollal)} ${WEEKDAY_LONG[f.seollal.weekday]}, 추석(음력 8월 15일)은 ${ymdText(f.chuseok)} ${WEEKDAY_LONG[f.chuseok.weekday]}이에요. 한국천문연구원 월력 자료와 우주항공청 월력요항에 나온 날짜와 같아요.`,
    },
    {
      q: "2027년에 윤달이 있나요?",
      a: `2027년에는 음력 윤달이 없어요.${leap2028 ? ` 가까운 윤달은 2028년 윤${leap2028.month}월이에요.` : ""} 윤달 생일은 윤달이 있는 해에는 윤달 날짜로, 없는 해에는 같은 달의 평달 날짜로 계산해요.`,
    },
    {
      q: "음력 12월 생일은 양력으로 다음 해에 오나요?",
      a: `네, 음력 12월은 양력으로 다음 해 1월이나 2월까지 이어질 수 있어요. 예를 들어 ${GUIDE_YEAR}년 음력 12월 15일은 양력 ${ymdText(m12)}이에요.`,
    },
    {
      q: "음력 30일이 생일인데 그 달이 29일까지면 어떻게 하나요?",
      a: "음력은 한 달이 29일이나 30일이에요(대월 30일·소월 29일). 30일 생일인데 그 해 그 달이 29일까지라면 기억해유 앱은 29일로 계산해서 알려 드려요.",
    },
    {
      q: "기억해유 앱은 음력 생일 알림을 언제 보내나요?",
      a: "음력 생일을 음력 그대로 한 번만 적어 두면 해마다 그 해의 양력 날짜를 계산해서, 설정에서 고른 때(2주 전·1주일 전·3일 전·당일)에 알려 드려요. 처음에는 1주일 전과 당일로 맞춰져 있어요.",
    },
    {
      q: "음력 생일 알림은 무료인가요?",
      a: "네, 기억해유 앱은 무료예요. 지금은 iPhone 앱(App Store)에서 쓸 수 있고, 안드로이드 앱은 준비 중이에요.",
    },
  ];
}
