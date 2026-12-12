// 약관·처리방침의 운영자와 시행일. 서버 전용 코드가 없다(lib/legal.ts가 다시 내보낸다).
// 맹고와 같은 개발자 계정(개인사업자 와타랩스)이라 같은 연락처를 쓴다.
// 처리 항목·위탁처가 바뀌면(푸시 켜기, 분석 도구 등) 처리방침과 시행일을 같이 고친다.

export const OPERATOR = { ko: "와타랩스" } as const;
export const CEO = { ko: "정민균" } as const;
export const SUPPORT_EMAIL = "watalabs.help@gmail.com";
export const LEGAL_EFFECTIVE_ON = "2026-11-28";

export function formatEffective(): string {
  const [y, m, d] = LEGAL_EFFECTIVE_ON.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}
