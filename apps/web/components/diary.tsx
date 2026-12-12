// 예전 다이어리 장식(별·하트·물결선·반짝이·손그림 동그라미·D-day 도장·폴라로이드·마스킹테이프)은 새 디자인(2026-12-12)에서 그리지 않는다.
// 쓰는 곳이 많아 이름과 속성은 그대로 두고 아무것도 그리지 않게(null) 했다. 화면을 새로 꾸미는 쪽에서 호출을 지워 나간다.
// 남긴 것: MarginLine(노트 여백선)·Highlight(형광펜)·HandRule(점선 구분선)은 새 모양으로, Polaroid는 틀 없이 안의 내용(얼굴·이름)만 그린다.

import type { ReactNode } from "react";

/** 별(장식 없음) */
export const Star: (props: { size?: number; rotate?: number; color?: string; className?: string }) => null = () => null;
export const SKY_STAR = "#8FD2EC";

/** 하트(장식 없음) */
export const Heart: (props: { size?: number; rotate?: number; inline?: boolean; className?: string }) => null = () => null;

/** 물결선(장식 없음) */
export const Squiggle: (props: { w?: number; color?: string; width?: number; className?: string }) => null = () => null;

/** 반짝이(장식 없음) */
export const Sparkle: (props: { size?: number; className?: string }) => null = () => null;

/** 손으로 두른 동그라미(장식 없음) */
export const HandCircle: (props: { w?: number; h?: number; stroke?: number; className?: string }) => null = () => null;

/** 손으로 두른 가로로 긴 동그라미(장식 없음) */
export const HandOval: (props: { w?: number; h?: number; className?: string }) => null = () => null;

/** D-day 도장(장식 없음) */
export const Stamp: (props: { children?: ReactNode; size?: number; fontSize?: number; className?: string }) => null = () => null;

/**
 * 폴라로이드(틀 없음): 흰 종이·기울임·그림자를 없애고 안에 넣은 것(얼굴)과 이름 줄만 가운데 정렬로 그린다.
 * 자리(className)는 그대로 받는다
 */
export function Polaroid({ children, caption, className = "" }: { children: ReactNode; caption?: ReactNode; rotate?: number; photo?: number; dashed?: boolean; className?: string }) {
  return (
    <figure className={`m-0 flex shrink-0 flex-col items-center gap-1 ${className}`}>
      <div className="flex items-center justify-center">{children}</div>
      {caption ? <figcaption className="flex items-center gap-[3px] text-[13px] font-bold leading-[1.2]">{caption}</figcaption> : null}
    </figure>
  );
}

/** 노트의 왼쪽 분홍 여백선(1.5px #F4CCD9, 기본 왼쪽 28px). 부모에 relative가 있어야 한다 */
export function MarginLine({ left = 28 }: { left?: number }) {
  return <span aria-hidden="true" className="pointer-events-none absolute bottom-0 top-0 w-[1.5px] bg-note-margin" style={{ left }} />;
}

/** 구분선(1.5px 연보라 점선). 블록이라 자리를 차지한다 */
export function HandRule({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`border-t-[1.5px] border-dashed border-dash ${className}`} />;
}

/** 제목 속 낱말(이름 등)에 형광펜(연보라 띠): text 안의 word를 .hl로 감싼다(없으면 그대로) */
export function Highlight({ text, word }: { text: string; word: string }) {
  const i = word ? text.indexOf(word) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="hl">{word}</span>
      {text.slice(i + word.length)}
    </>
  );
}
