"use client";

import { NONE, translate, type Locale, type MessageKey, type Vars } from "@readme/core";
import { useState } from "react";
import { CheckGlyph, DrawnCheck, Icon } from "../marks";

export type TFn = (key: MessageKey, vars?: Vars) => string;

/** '없음'이 있는 고르기: 없음을 누르면 나머지를 지우고, 다른 것을 누르면 없음을 뺀다 */
export function toggleWithNone(list: readonly string[], code: string): string[] {
  if (code === NONE) return list.includes(NONE) ? [] : [NONE];
  const real = list.filter((c) => c !== NONE);
  return real.includes(code) ? real.filter((c) => c !== code) : [...real, code];
}

export function useT(locale: Locale): TFn {
  return (key, vars) => translate(locale, key, vars);
}

/**
 * 눌러서 고르는 칩 하나(알약): 꺼짐은 연보라(#EEEBFF) 바탕 + 진한 보라 글자, 고르면 보라 바탕 + 흰 글자 + 체크. 보이는 높이는 36px, 누르는 자리는 위아래로 넓혀 44px.
 * color: warn(알레르기)이면 골랐을 때 경고 빨강, 나머지는 보라(예전 호출 호환)
 */
export function CircleOption({
  label,
  on,
  onToggle,
  color,
  textClass = "",
  className = "",
  noCheck = false,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
  color?: "red" | "ink" | "warn";
  textClass?: string;
  /** 칩 자리를 더 줄이거나 바꿀 때(설정의 알림 시점 한 줄) */
  className?: string;
  /** 골랐다는 표시를 체크 대신 칩 바탕으로만(자리가 좁을 때) */
  noCheck?: boolean;
}) {
  const onTone = color === "warn" ? "bg-danger text-white" : "bg-violet text-white";
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={`relative inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-full px-3.5 text-[13px] font-bold before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] ${on ? onTone : "bg-violet-soft text-violet-ink"} ${textClass} ${className}`}
    >
      {on && !noCheck ? <CheckGlyph /> : null}
      {label}
    </button>
  );
}

/** 칩을 담는 줄(넘치면 다음 줄로) */
export const CHIP_ROW = "flex flex-wrap gap-2";

export function CheckRow({ on, onToggle, label, sub }: { on: boolean; onToggle: () => void; label: string; sub?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onToggle} className="flex min-h-[52px] w-full items-center gap-3.5 border-t border-line text-left first:border-t-0">
      <DrawnCheck on={on} />
      <span className="flex flex-col gap-0.5">
        <span className="text-[16px] font-semibold">{label}</span>
        {sub ? <span className="text-[13px] font-medium text-muted">{sub}</span> : null}
      </span>
    </button>
  );
}

/** 칸 제목(15/800): 알레르기는 경고 빨강 */
export function SectionHeading({ children, tone = "ink", right }: { children: React.ReactNode; tone?: "ink" | "red"; right?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className={`text-[15px] font-extrabold leading-none tracking-[-0.03em] ${tone === "red" ? "text-red" : ""}`}>{children}</span>
      {right ? <span className="text-[12.5px] font-semibold text-subtle">{right}</span> : null}
    </div>
  );
}

/**
 * 접어 두는 칸 묶음(받는 사람 화면에서 긴 항목이 설문처럼 보이지 않게): 제목 줄을 누르면 펼쳐진다. 이미 값이 든 묶음(startOpen)은 처음부터 펼쳐 둔다.
 * 접혀도 값은 위 편집기가 쥐고 있어서 그대로 남는다
 */
export function Collapsible({ title, startOpen = false, children }: { title: string; startOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="flex flex-col gap-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 items-center justify-between border-b border-line pb-1.5 text-left">
        <SectionHeading>{title}</SectionHeading>
        <Icon name="chevron" size={17} strokeWidth={2} className={`shrink-0 text-subtle transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open ? children : null}
    </section>
  );
}

/** 항목 더하기 알약(기념일 추가·해주고 싶은 선물 추가 등): 연보라 바탕 + 진한 보라 글자 */
export const ADD_PILL =
  "relative inline-flex h-[34px] items-center gap-1 self-start whitespace-nowrap rounded-full bg-violet-soft pl-3 pr-4 text-[13px] font-bold text-violet-ink before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']";

/** 밑줄 입력칸 바탕: 연보라 1.5px 밑줄(고르면 보라), 적는 값은 16.5/600, 안내글은 옅은 보조색. 글자는 16px 밑으로 줄이지 않는다(아이폰이 확대한다) */
export const UNDERLINE_INPUT =
  "w-full min-w-0 border-0 border-b-[1.5px] border-dash bg-transparent p-0 text-[16.5px] font-semibold tracking-[-0.025em] outline-none rounded-none placeholder:font-medium placeholder:text-subtle focus:border-violet";

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  inputMode,
  multiline = false,
  name,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  inputMode?: "text" | "numeric" | "url";
  multiline?: boolean;
  name?: string;
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[12.5px] font-semibold text-subtle">{label}</span>
      {multiline ? (
        <textarea name={name} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={1} className={`${UNDERLINE_INPUT} min-h-10 resize-none py-1.5 leading-[1.4] [field-sizing:content]`} />
      ) : (
        <input name={name} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} className={`${UNDERLINE_INPUT} h-10`} />
      )}
    </label>
  );
}

export function joinList(v: string[]): string {
  return v.join(", ");
}

export function splitList(v: string): string[] {
  return v
    .split(/[,\n、，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
