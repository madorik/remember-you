import type { CSSProperties } from "react";

// 스프링 노트(시안 M1·V1·P1·S1·N7·G2): 흰 종이(모서리 24, 보라빛 그림자) 왼쪽 바깥으로 튀어나온 고리 여섯(32×11 캡슐, 위 셋·아래 셋),
// 왼쪽 28px에 1.5px 분홍 여백선, 안쪽 왼쪽 여백 40px·오른쪽 16px. 메모 쓰기·사람 화면·사람들·나·설정·선물 고르기가 같이 쓴다.
// 노트를 감싸는 바깥 여백은 화면이 정한다: 왼쪽 24px·오른쪽 16px(고리가 왼쪽으로 15px 나오므로 왼쪽을 더 둔다).

/** 노트 안쪽 가로 줄 간격(px): 메모 쓰기 본문(줄 높이 44). 사람 화면 타임라인은 RULE_VIEW(40) */
export const RULE = 44;
export const RULE_VIEW = 40;
/** 줄 위치: 줄 높이 칸 안에서 줄이 놓이는 곳(칸의 맨 아래 1px) */
export const RULE_AT = RULE - 1;
const LINE = "#ECE8FB";
const MARGIN_X = 28;
const MARGIN_LINE = "#F4CCD9";

/**
 * 가로 줄 배경: 맨 위에서 first(px) 내려간 곳에 1px 줄이 있고 rule(기본 RULE)마다 되풀이된다.
 * 내용이 흐르는 자리(예: 본문 칸)에 이 배경을 주면 글이 늘어도 줄이 같이 늘어난다
 */
export function ruledLines(first: number, rule: number = RULE): CSSProperties {
  const at = ((first % rule) + rule) % rule;
  const top = at > 0 ? `transparent 0, transparent ${at}px, ` : "";
  return {
    backgroundImage: `repeating-linear-gradient(to bottom, ${top}${LINE} ${at}px, ${LINE} ${at + 1}px, transparent ${at + 1}px, transparent ${rule}px)`,
  };
}

/** 고리 하나: 흰→연보라 그라데이션 캡슐에 안쪽 1.5px 보라 선. 종이 왼쪽 가장자리를 15px 넘어 나온다 */
export function Ring({ top, bottom }: { top?: number; bottom?: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute z-[3] block h-[11px] w-8 rounded-md"
      style={{
        left: -15,
        top,
        bottom,
        background: "linear-gradient(#FFFFFF, #E2DCFA)",
        boxShadow: "inset 0 0 0 1.5px #ADA2EA, 0 2px 3px rgba(76, 62, 180, 0.12)",
      }}
    />
  );
}

/**
 * 스프링 노트 한 장. 감싸는 쪽이 위치·바깥 여백을 정한다(className은 바깥 틀, pageClassName은 흰 종이).
 * 고리가 종이 밖으로 나오므로 바깥 틀은 overflow를 자르지 않고, 종이만 둥근 모서리로 자른다.
 *
 * - margin: 왼쪽 28px 분홍 여백선(기본 켬)
 * - lines: 종이 전체에 가로 줄을 긋는다(값은 종이 맨 위에서 첫 줄까지의 거리). 줄 높이 칸이 종이 맨 위에서 가늠되지 않으면 lines 없이 본문 칸에 ruledLines()를 준다
 * - ruleHeight: lines의 줄 간격(기본 RULE 44)
 * - left·right: 종이 안쪽 왼쪽·오른쪽 여백(기본 40·16)
 * - rings: 고리를 그린다(기본 켬). ringsTop: 위 고리 셋의 첫 고리 위치(종이 맨 위에서, 기본 40), ringsBottom: 아래 고리 셋의 마지막 고리가 종이 맨 아래에서 떨어진 거리(기본 110 — 노트가 화면 바닥까지 가면 아래 메뉴에 가리지 않는 높이)
 * - shadow: 보라빛 그림자(기본 켬)
 */
export function Notebook({
  children,
  margin = true,
  lines,
  ruleHeight = RULE,
  left = 40,
  right = 16,
  rings = true,
  ringsTop = 40,
  ringsBottom = 110,
  shadow = true,
  className = "",
  pageClassName = "",
  pageStyle,
}: {
  children: React.ReactNode;
  margin?: boolean;
  lines?: number;
  ruleHeight?: number;
  left?: number;
  right?: number;
  rings?: boolean;
  ringsTop?: number;
  ringsBottom?: number;
  shadow?: boolean;
  className?: string;
  pageClassName?: string;
  pageStyle?: CSSProperties;
}) {
  const paper: CSSProperties = {
    paddingLeft: left,
    paddingRight: right,
    ...(lines !== undefined ? ruledLines(lines, ruleHeight) : null),
    ...pageStyle,
  };
  return (
    <div className={`relative ${className}`}>
      <div className={`relative z-[1] box-border h-full overflow-hidden rounded-3xl bg-white ${shadow ? "shadow-card" : ""} ${pageClassName}`} style={paper}>
        {margin ? <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-[1.5px]" style={{ left: MARGIN_X, background: MARGIN_LINE }} /> : null}
        {children}
      </div>
      {rings ? (
        <>
          {[0, 28, 56].map((d) => (
            <Ring key={`t${d}`} top={ringsTop + d} />
          ))}
          {[56, 28, 0].map((d) => (
            <Ring key={`b${d}`} bottom={ringsBottom + d} />
          ))}
        </>
      ) : null}
    </div>
  );
}

/**
 * 예전 이름(메모 쓰기·사람 화면이 아직 쓴다): Notebook과 같다. margin을 안 주면 여백선이 없던 예전과 같게 꺼 둔다
 */
export function BinderPage({
  margin = false,
  lines,
  left = 40,
  className = "",
  pageClassName = "",
  children,
}: {
  margin?: boolean;
  lines?: number;
  /** 종이 안쪽 왼쪽 여백 */
  left?: number;
  className?: string;
  pageClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <Notebook margin={margin} lines={lines} left={left} className={className} pageClassName={pageClassName}>
      {children}
    </Notebook>
  );
}
