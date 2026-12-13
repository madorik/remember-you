import type { Section } from "@readme/core";
import type { T } from "./t";

// 나의 기록 항목의 이름·부제. 건강 칸은 사람 기록에만 있어(나에게는 칸이 없다) 안전 항목은 사람 기록에서만 '건강과 알레르기'고, 나는 예전 이름 '알레르기와 못 먹는 음식'이다.

/** 나의 기록 항목 이름 */
export function meSectionTitle(t: T, section: Section): string {
  return section === "safety" ? t("section.safety.me") : t(`section.${section}` as "section.safety");
}

/** 나의 기록 항목 부제(그 항목에 든 것들) */
export function meSectionSub(t: T, section: Section): string {
  return section === "safety" ? t("section.safety.me.sub") : t(`section.${section}.sub` as "section.safety.sub");
}
