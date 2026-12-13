import type { AvatarConfig, Locale, YMD } from "@readme/core";
import type { Person, UnreadAnswer } from "@/lib/data";

// 홈 화면 데이터(lib/pages/home.ts가 읽고 components/pages/HomeView가 그린다). 타입만 둔다

/** 최근 메모 한 장: 사람 메모장에 적은 글(가장 최근 것부터). 한 번에 여러 사람에게 남긴 같은 글은 한 장이다(lib/recent-memos.ts) */
export interface RecentMemo {
  id: string;
  /** 이 글이 들어간 사람들(사람 목록 차례). 누르면 첫 사람 화면 */
  contactIds: string[];
  /** 메모 글 그대로 */
  body: string;
  /** 적은 날(내 시간대) */
  at: YMD;
}

export interface HomeData {
  locale: Locale;
  /** 내 얼굴(오른쪽 위 메뉴) */
  avatar: AvatarConfig;
  today: YMD;
  people: Person[];
  /** 아직 안 본 답장 */
  answers: UnreadAnswer[];
  /** 최근 메모(사람 메모장에 적은 글, 최신순 몇 개) */
  memos: RecentMemo[];
  /** 관리자 계정이면 프로필 메뉴에 '관리자'가 보인다 */
  isAdmin: boolean;
}
