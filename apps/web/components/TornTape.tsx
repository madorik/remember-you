// 예전 플래너 시안의 마스킹테이프는 새 디자인(2026-12-12)에서 그리지 않는다. 쓰는 곳이 많아 이름과 속성은 그대로 두고 아무것도 그리지 않게(null) 했다.
// 화면을 새로 꾸미는 쪽에서 호출을 지워 나간다.

export type TornTapeColor = "mango" | "pink" | "mint";

export const TornTape: (props: { color?: TornTapeColor; w?: number; h?: number; rotate?: number; className?: string }) => null = () => null;
