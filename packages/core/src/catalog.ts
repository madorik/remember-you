import type { Label, Locale } from "./locale";

// 카드에 고르는 항목 사전. 데이터에는 코드만 저장하고, 화면에서 이름을 붙인다.

export interface CatalogItem {
  code: string;
  label: Label;
}

function item(code: string, ko: string): CatalogItem {
  return { code, label: { ko } };
}

/**
 * 알레르기. 한국 식약처 알레르기 표시 대상과 미국 주요 9종을 합쳤다.
 * 화면에는 "자주 고르는" 순서(ALLERGEN_ORDER)로 앞의 몇 개만 먼저 보이고 나머지는 "그 밖에"로 펼친다.
 */
export const ALLERGENS: CatalogItem[] = [
  item("shrimp", "새우"),
  item("crab", "게"),
  item("peanut", "땅콩"),
  item("milk", "우유"),
  item("egg", "달걀"),
  item("wheat", "밀"),
  item("soy", "대두"),
  item("peach", "복숭아"),
  item("tree_nut", "견과류"),
  item("walnut", "호두"),
  item("pine_nut", "잣"),
  item("buckwheat", "메밀"),
  item("shellfish", "조개류"),
  item("fish", "생선"),
  item("mackerel", "고등어"),
  item("squid", "오징어"),
  item("sesame", "참깨"),
  item("tomato", "토마토"),
  item("pork", "돼지고기"),
  item("beef", "쇠고기"),
  item("chicken", "닭고기"),
  item("sulfite", "아황산류"),
];

export const ALLERGEN_ORDER: Record<Locale, string[]> = {
  ko: ["shrimp", "crab", "peanut", "milk", "egg", "wheat", "peach"],
};

/** 못 먹거나 싫어하는 것 */
export const DISLIKES: CatalogItem[] = [
  item("cilantro", "고수"),
  item("cucumber", "오이"),
  item("raw", "날것"),
  item("offal", "내장"),
  item("eggplant", "가지"),
  item("oyster", "굴"),
  item("lamb", "양고기"),
  item("mint_choco", "민트초코"),
  item("mushroom", "버섯"),
  item("olive", "올리브"),
  item("raw_onion", "생양파"),
  item("seafood", "해산물"),
];

export const DISLIKE_ORDER: Record<Locale, string[]> = {
  ko: ["cilantro", "cucumber", "raw", "offal", "eggplant", "oyster", "lamb", "mint_choco"],
};

/** 식단 */
export const DIETS: CatalogItem[] = [
  item("vegetarian", "채식"),
  item("vegan", "비건"),
  item("halal", "할랄"),
  item("kosher", "코셔"),
  item("gluten_free", "글루텐 프리"),
  item("no_alcohol", "술 안 마셔요"),
];

/** 술: 얼마나 마시는지 */
export const ALCOHOL_LEVELS: CatalogItem[] = [
  item("none", "안 마셔요"),
  item("little", "한두 잔"),
  item("some", "분위기 맞춰"),
  item("lots", "잘 마셔요"),
];

/** 술: 좋아하는 종류 */
export const ALCOHOL_KINDS: CatalogItem[] = [
  item("soju", "소주"),
  item("beer", "맥주"),
  item("wine", "와인"),
  item("makgeolli", "막걸리"),
  item("whisky", "위스키"),
  item("highball", "하이볼"),
  item("cocktail", "칵테일"),
  item("sake", "사케"),
];

/** 좋아하는 것들: 무늬 */
export const PATTERNS: CatalogItem[] = [
  item("solid", "무지"),
  item("stripe", "스트라이프"),
  item("check", "체크"),
  item("dot", "도트"),
  item("floral", "플라워"),
  item("animal", "애니멀"),
];

/** 좋아하는 것들: 옷 스타일 */
export const STYLES: CatalogItem[] = [
  item("minimal", "미니멀"),
  item("casual", "캐주얼"),
  item("classic", "클래식"),
  item("street", "스트릿"),
  item("lovely", "러블리"),
];

/** 좋아하는 것들: 액세서리 색 */
export const METALS: CatalogItem[] = [
  item("gold", "골드"),
  item("silver", "실버"),
  item("rosegold", "로즈골드"),
];

/** 취향: 좋아하는 분위기(약속·데이트 장소 고를 때) */
export const VIBES: CatalogItem[] = [
  item("quiet", "조용한"),
  item("cozy", "아늑한"),
  item("lively", "활기찬"),
  item("nature", "자연 속"),
  item("chic", "세련된"),
  item("retro", "레트로"),
  item("cute", "아기자기한"),
  item("fancy", "고급스러운"),
];

/** 좋아하는 것들: 영화 장르 */
export const MOVIE_GENRES: CatalogItem[] = [
  item("romance", "로맨스"),
  item("comedy", "코미디"),
  item("action", "액션"),
  item("thriller", "스릴러"),
  item("horror", "공포"),
  item("animation", "애니메이션"),
  item("sf", "SF·판타지"),
  item("documentary", "다큐"),
];

/** 좋아하는 것들: 음악 장르 */
export const MUSIC_GENRES: CatalogItem[] = [
  item("ballad", "발라드"),
  item("kpop", "K팝"),
  item("hiphop", "힙합"),
  item("rnb", "R&B"),
  item("indie", "인디"),
  item("rock", "록"),
  item("jazz", "재즈"),
  item("classical", "클래식"),
  item("trot", "트로트"),
];

/** 반려동물 종류 */
export const PET_KINDS: CatalogItem[] = [
  item("dog", "강아지"),
  item("cat", "고양이"),
  item("rabbit", "토끼"),
  item("hamster", "햄스터"),
  item("bird", "새"),
  item("fish", "물고기"),
  item("reptile", "파충류"),
  item("other", "기타"),
];

/** 좋아하는 것들: 계절 */
export const SEASONS: CatalogItem[] = [
  item("spring", "봄"),
  item("summer", "여름"),
  item("autumn", "가을"),
  item("winter", "겨울"),
];

/** 매운맛 0~4 */
export const SPICY_LEVELS: Label[] = [
  { ko: "안 매운 것만" },
  { ko: "살짝 매운 정도" },
  // 가운데 단계는 신라면 정도(기준을 알려 준다)
  { ko: "보통 매운맛 (신라면 정도)" },
  { ko: "매운 거 좋아요" },
  { ko: "아주 매워도 좋아요" },
];

/** 좋아하는 색 */
/** 좋아하는 색. 앞 10가지(COLOR_BASIC_COUNT)는 기본으로 보이는 밝은 기본색, 나머지는 '색 더 보기'. 저장은 code라 순서·색감을 바꿔도 된다 */
export const COLORS: (CatalogItem & { hex: string })[] = [
  { ...item("red", "빨강"), hex: "#E5322B" },
  { ...item("orange", "주황"), hex: "#EE6C2B" },
  { ...item("yellow", "노랑"), hex: "#F4BC5B" },
  { ...item("green", "초록"), hex: "#86D07F" },
  { ...item("blue", "파랑"), hex: "#6CB4D9" },
  { ...item("purple", "보라"), hex: "#9370D2" },
  { ...item("pink", "분홍"), hex: "#F2A2A2" },
  { ...item("white", "하양"), hex: "#FFFFFF" },
  { ...item("gray", "회색"), hex: "#808080" },
  { ...item("black", "검정"), hex: "#111111" },
  { ...item("cream", "크림"), hex: "#F2E8D5" },
  { ...item("beige", "베이지"), hex: "#D8C3A5" },
  { ...item("navy", "남색"), hex: "#16224A" },
  { ...item("sky", "하늘색"), hex: "#9CC3F0" },
  { ...item("sage", "세이지"), hex: "#9CB59A" },
  { ...item("burgundy", "버건디"), hex: "#7A2234" },
  { ...item("brown", "갈색"), hex: "#6B3F2A" },
];
export const COLOR_BASIC_COUNT = 10;

export type Relation = "partner" | "family" | "friend";
export const RELATIONS: { code: Relation; label: Label }[] = [
  { code: "partner", label: { ko: "배우자나 애인" } },
  { code: "family", label: { ko: "가족" } },
  { code: "friend", label: { ko: "친한 친구" } },
];

export function isRelation(v: unknown): v is Relation {
  return v === "partner" || v === "family" || v === "friend";
}

/** '없음'을 고를 수 있는 칸(알레르기·안 먹어요·식단·무늬·스타일·액세서리 색·영화·음악 장르·계절)의 값. 다른 것과 같이 고르면 다른 것이 이긴다 */
export const NONE = "none";
export const NONE_LABEL: Record<Locale, string> = { ko: "없음" };

/** 고른 값에서 '없음'을 뺀 실제 코드 */
export function realCodes(list: readonly string[] | undefined): string[] {
  return (list ?? []).filter((c) => c !== NONE);
}

export function labelOf(list: CatalogItem[], code: string, locale: Locale): string {
  if (code === NONE) return NONE_LABEL[locale];
  return list.find((i) => i.code === code)?.label[locale] ?? code;
}

/** 목록에 없는, 직접 더한 이름(알레르기·안 먹는 것) */
export function customTags(list: CatalogItem[], values: readonly string[]): string[] {
  return values.filter((v) => v !== NONE && !list.some((i) => i.code === v));
}

export function codesOf(list: CatalogItem[]): Set<string> {
  return new Set(list.map((i) => i.code));
}

/** 언어별 순서대로 앞에 보일 것과 나머지 */
export function ordered(list: CatalogItem[], order: string[]): { first: CatalogItem[]; rest: CatalogItem[] } {
  const first = order.map((c) => list.find((i) => i.code === c)).filter((i): i is CatalogItem => !!i);
  const rest = list.filter((i) => !order.includes(i.code));
  return { first, rest };
}
