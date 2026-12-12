// 앱은 한국어 전용이다. 문구·이름표 함수가 locale 인자를 그대로 받아 두어 호출부를 건드리지 않아도 되게, 타입만 "ko" 하나로 둔다.
export const LOCALES = ["ko"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ko";

/** 이름표. 사전 항목은 코드로 저장하고 화면에서 이름을 붙인다 */
export type Label = Record<Locale, string>;
