import type { CaptureLine } from "@/app/actions/capture";

export interface CaptureBadgeLabels {
  same: string;
  gone: string;
  changed: string;
  removed: string;
}

/** AI로 적은 한 줄 옆 작은 표: 바꿨어요·지웠어요·이미 알고 있어요·이미 없어요(새로 더한 건 표 없음) */
export function CaptureBadge({ line, labels }: { line: CaptureLine; labels: CaptureBadgeLabels }) {
  const text = line.same ? (line.op === "remove" ? labels.gone : labels.same) : line.op === "replace" ? labels.changed : line.op === "remove" ? labels.removed : null;
  if (!text) return null;
  // 작은 알약: 이미 알고 있어요는 연보라, 바꿨어요는 연노랑, 지웠어요는 연분홍(빨강 글자)
  const tone = line.same ? "bg-violet-soft text-violet-ink" : line.op === "remove" ? "bg-red-soft text-red" : "bg-chip-yellow text-ink-2";
  return <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-[3px] text-[11px] font-bold leading-[1.3] ${tone}`}>{text}</span>;
}
