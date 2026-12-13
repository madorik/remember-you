import type { AvatarConfig, MessageKey } from "@readme/core";

// 처음 만나는 사람들. 두 곳의 칩이 이 표를 쓴다:
// - 아무도 없는 홈의 '누구부터 챙겨 볼까요?' 칩(components/HomeStart.tsx): FIRST_PEOPLE 다섯
// - 빈 폴더의 '누구부터 넣어 볼까요?' 칩(components/pages/FolderView.tsx): 폴더 종류마다 FOLDER_FIRST
// 칩을 누르면 사람 추가하기(/people/new?first=…)가 이름·처음 넣을 폴더·얼굴이 채워진 채로 열린다(lib/pages/person-new.ts가 이 표로 읽는다). 서버·화면이 같이 쓴다.

/** 홈 칩(이 순서). 폴더 칩 때문에 늘어난 사람(할머니·할아버지·팀장님·동료)은 홈에 나오지 않는다 */
export const FIRST_PEOPLE = ["mom", "dad", "partner", "friend", "sibling"] as const;
/** 폴더 칩에만 나오는 사람 */
const FOLDER_ONLY = ["grandma", "grandpa", "boss", "coworker"] as const;
const ALL_FIRST = [...FIRST_PEOPLE, ...FOLDER_ONLY] as const;
export type FirstPerson = (typeof ALL_FIRST)[number];

interface FirstSpec {
  /** 칩 글자이자 사람 이름 */
  label: MessageKey;
  /** 처음 넣을 기본 폴더(없으면 폴더 없음) */
  folder: "family" | "friends" | "work" | null;
  /** 칩의 얼굴이자 사람 추가하기가 처음 보여 주는 얼굴 */
  avatar: AvatarConfig;
}

export const FIRST_SPEC: Record<FirstPerson, FirstSpec> = {
  mom: { label: "home.startMom", folder: "family", avatar: { hair: "wave", face: "oval", body: "cardigan", item: "earrings", glasses: "none", bg: "rose", cloth: "#FF9DB0", hairColor: "#5A4334", skin: "#FFF1E6" } },
  dad: { label: "home.startDad", folder: "family", avatar: { hair: "short", face: "square", body: "knit", item: "none", glasses: "round", bg: "ocean", cloth: "#7C8CF8", hairColor: "#1F2340", skin: "#F8DCC3" } },
  partner: { label: "home.startPartner", folder: null, avatar: { hair: "bangs", face: "round", body: "hoodie", item: "hearts", glasses: "none", bg: "lilac", cloth: "#FFC23D", hairColor: "#A8553A", skin: "#FFF1E6" } },
  friend: { label: "home.startFriend", folder: "friends", avatar: { hair: "curly", face: "round", body: "tee", item: "none", glasses: "none", bg: "water", cloth: "#34B36A", hairColor: "#5A4334", skin: "#E8B88F" } },
  sibling: { label: "home.startSibling", folder: "family", avatar: { hair: "pony", face: "oval", body: "zip", item: "ribbon", glasses: "none", bg: "peach", cloth: "#FF7A5A", hairColor: "#D9A15B", skin: "#F8DCC3" } },
  grandma: { label: "home.startGrandma", folder: "family", avatar: { hair: "perm", face: "round", body: "cardigan", item: "necklace", glasses: "round", bg: "violet", cloth: "#E7D3B0", hairColor: "#A3A8BC", skin: "#F8DCC3" } },
  grandpa: { label: "home.startGrandpa", folder: "family", avatar: { hair: "buzz", face: "square", body: "knit", item: "mustache", glasses: "none", bg: "pale", cloth: "#8B5E3C", hairColor: "#A3A8BC", skin: "#F8DCC3" } },
  boss: { label: "home.startBoss", folder: "work", avatar: { hair: "side", face: "square", body: "suit", item: "none", glasses: "square", bg: "gray", cloth: "#1F2340", hairColor: "#1F2340", skin: "#F8DCC3" } },
  coworker: { label: "home.startCoworker", folder: "work", avatar: { hair: "bob", face: "oval", body: "shirt", item: "none", glasses: "none", bg: "sky", cloth: "#6CB4D9", hairColor: "#5A4334", skin: "#FFF1E6" } },
};

/** 빈 폴더 칩: 기본 폴더 종류마다 보일 사람(이 순서). 직접 만든 폴더는 없다 */
export const FOLDER_FIRST: Record<"family" | "friends" | "work", readonly FirstPerson[]> = {
  family: ["mom", "dad", "sibling", "grandma", "grandpa"],
  friends: ["friend"],
  work: ["boss", "coworker"],
};

export function isFirstPerson(v: unknown): v is FirstPerson {
  return typeof v === "string" && (ALL_FIRST as readonly string[]).includes(v);
}
