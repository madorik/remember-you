"use client";

import { useState } from "react";
import { convertLunar, findRow, WEEKDAY_LONG, type LunarMonthRow } from "@/lib/lunar-convert";

// 음력 생일 가이드의 변환기: 음력 연도·월·일(윤달)을 고르면 양력 날짜와 요일을 바로 보여 준다.
// 계산은 서버가 라이브러리로 만든 '음력 달마다 양력 1일·달 길이' 표(rows)에서 날짜를 더하기만 한다(외부 API·라이브러리 없음).
// 처음 그릴 때(서버)부터 결과가 들어 있어 검색 로봇도 읽는다

const SELECT = "num h-11 w-full appearance-none rounded-2xl border-[1.5px] border-dash bg-white pl-3.5 pr-8 text-[16px] font-bold outline-none focus:border-violet";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[12.5px] font-semibold text-muted">{label}</span>
      <span className="relative flex">
        {children}
        <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-violet-ink">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </span>
    </label>
  );
}

export function LunarConverter({ rows, years, initial }: { rows: LunarMonthRow[]; years: readonly number[]; initial: { year: number; month: number; day: number } }) {
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [day, setDay] = useState(initial.day);
  const [leap, setLeap] = useState(false);

  const hasLeap = !!findRow(rows, year, month, true);
  const plain = findRow(rows, year, month, false);
  // 윤달이 없는 해·달로 바뀌면 윤달 표시는 꺼 두고(없는 윤달을 고른 채로 두지 않는다), 그 달이 29일까지면 30일은 29일로 눌러 맞춘다
  const useLeap = leap && hasLeap;
  const maxDay = findRow(rows, year, month, useLeap)?.days ?? plain?.days ?? 30;
  const shownDay = Math.min(day, maxDay);
  const out = convertLunar(rows, { year, month, day: shownDay, leap: useLeap });

  return (
    <div className="card flex flex-col gap-4 px-5 py-5">
      <div className="grid grid-cols-3 gap-2.5">
        <Field label="음력 연도">
          <select value={year} onChange={(e) => {
              setYear(Number(e.target.value));
              setLeap(false);
            }} className={SELECT}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}년
              </option>
            ))}
          </select>
        </Field>
        <Field label="음력 월">
          <select value={month} onChange={(e) => {
              setMonth(Number(e.target.value));
              setLeap(false);
            }} className={SELECT}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {m}월
              </option>
            ))}
          </select>
        </Field>
        <Field label="음력 일">
          <select value={shownDay} onChange={(e) => setDay(Number(e.target.value))} className={SELECT}>
            {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                {d}일
              </option>
            ))}
          </select>
        </Field>
      </div>

      <button type="button" aria-pressed={useLeap} disabled={!hasLeap} onClick={() => setLeap((v) => !v)} className="chip self-start disabled:opacity-45">
        {hasLeap ? "윤달" : "윤달 없음"}
      </button>

      <output aria-live="polite" className="flex flex-col gap-1 rounded-[20px] bg-violet-wash px-4 py-4">
        {out ? (
          <>
            <span className="text-[13px] font-semibold text-muted">
              음력 {year}년 {out.leap ? "윤" : ""}
              {month}월 {out.day}일은
            </span>
            <span className="text-[24px] font-extrabold leading-[1.3] tracking-[-0.04em] text-violet-ink">
              양력 {out.solar.y}년 {out.solar.m}월 {out.solar.d}일 <span className="text-[18px]">{WEEKDAY_LONG[out.solar.weekday]}</span>
            </span>
            {out.note === "clamped" ? <span className="text-[12.5px] font-medium text-muted">그 달은 음력 29일까지라서 29일로 계산했어요.</span> : null}
          </>
        ) : (
          <span className="text-[14px] font-medium text-muted">이 날짜는 계산하지 못했어요.</span>
        )}
      </output>
    </div>
  );
}
