import type { AvatarConfig, MessageKey } from "@readme/core";

// 아무도 없는 홈의 '누구부터 챙겨 볼까요?' 칩(components/HomeStart.tsx)이 쓰는 처음 사람들.
// 칩을 누르면 사람 추가하기(/people/new?first=…)가 이름·처음 넣을 폴더·얼굴이 채워진 채로 열린다(lib/pages/person-new.ts가 이 표로 읽는다). 서버·화면이 같이 쓴다.

export const FIRST_PEOPLE = ["mom", "dad", "partner", "friend", "sibling"] as const;
export type FirstPerson = (typeof FIRST_PEOPLE)[number];

interface FirstSpec {
  /** 칩 글자이자 사람 이름 */
  label: MessageKey;
  /** 처음 넣을 기본 폴더(없으면 폴더 없음) */
  folder: "family" | "friends" | null;
  /** 칩의 얼굴이자 사람 추가하기가 처음 보여 주는 얼굴 */
  avatar: AvatarConfig;
}

export const FIRST_SPEC: Record<FirstPerson, FirstSpec> = {
  mom: { label: "home.startMom", folder: "family", avatar: { hair: "wave", face: "oval", body: "cardigan", item: "earrings", glasses: "none", bg: "rose", cloth: "#FF9DB0", hairColor: "#5A4334", skin: "#FFF1E6" } },
  dad: { label: "home.startDad", folder: "family", avatar: { hair: "short", face: "square", body: "knit", item: "none", glasses: "round", bg: "ocean", cloth: "#7C8CF8", hairColor: "#1F2340", skin: "#F8DCC3" } },
  partner: { label: "home.startPartner", folder: null, avatar: { hair: "bangs", face: "round", body: "hoodie", item: "hearts", glasses: "none", bg: "lilac", cloth: "#FFC23D", hairColor: "#A8553A", skin: "#FFF1E6" } },
  friend: { label: "home.startFriend", folder: "friends", avatar: { hair: "curly", face: "round", body: "tee", item: "none", glasses: "none", bg: "water", cloth: "#34B36A", hairColor: "#5A4334", skin: "#E8B88F" } },
  sibling: { label: "home.startSibling", folder: "family", avatar: { hair: "pony", face: "oval", body: "zip", item: "ribbon", glasses: "none", bg: "peach", cloth: "#FF7A5A", hairColor: "#D9A15B", skin: "#F8DCC3" } },
};

export function isFirstPerson(v: unknown): v is FirstPerson {
  return typeof v === "string" && (FIRST_PEOPLE as readonly string[]).includes(v);
}
