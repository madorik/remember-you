import { METALS, MOVIE_GENRES, MUSIC_GENRES, NONE, NONE_LABEL, PATTERNS, SEASONS, STYLES, type CatalogItem } from "./catalog";
import { emptySection, type CardData, type CultureData, type FavoritesData, type Section } from "./card";
import type { Label, Locale } from "./locale";
import { josa } from "./i18n";
import { clip } from "./text";

// 질문 모음: 사람 기록의 칸 하나를 묻는 질문들("엄마는 어떤 향을 좋아해요?"). 물어보기(링크로 그 사람에게 한 칸만 묻기)와 답하는 화면, 기록 작성률이 쓰고, 답은 그 사람 기록의 한 칸에 들어간다.

export interface QuestionOption {
  value: string;
  label: Label;
}

export interface DailyQuestion {
  id: "drinks" | "flowers" | "scent" | "giftCard" | "spicy" | "season" | "musicGenre" | "movieGenre" | "pattern" | "metal" | "style";
  prompt: Label;
  options: QuestionOption[];
}

/** 좋아하는 것들 질문: 답은 그 칸(배열)에 코드로 더한다. 음악·영화는 문화생활, 계절은 생활과 여행 칸으로 */
const FAVORITE_QUESTION_KEY = {
  pattern: "patterns",
  metal: "metals",
  style: "styles",
} as const satisfies Partial<Record<DailyQuestion["id"], keyof FavoritesData>>;
const CULTURE_QUESTION_KEY = {
  musicGenre: "musicGenres",
  movieGenre: "movieGenres",
} as const satisfies Partial<Record<DailyQuestion["id"], keyof CultureData>>;

/** 첫 칸 '없음'. 고르는 칸이면 코드(none), 글 칸이면 글자(없음)로 저장한다 */
const NONE_OPTION: QuestionOption = { value: NONE, label: NONE_LABEL };

/** 그 목록의 보기 전부(앞에 '없음') */
function fromCatalog(list: CatalogItem[]): QuestionOption[] {
  return [NONE_OPTION, ...list.map((i) => ({ value: i.code, label: i.label }))];
}

/** 글 칸 질문의 보기: 값은 한국어 글 그대로 저장한다 */
function texts(list: string[]): QuestionOption[] {
  return [NONE_OPTION, ...list.map((ko) => ({ value: ko, label: { ko } }))];
}

// 보기는 많아도 된다
export const QUESTIONS: DailyQuestion[] = [
  {
    id: "drinks",
    prompt: { ko: "요즘 제일 자주 마시는 건?" },
    options: texts([
      "아메리카노",
      "라떼",
      "믹스커피",
      "녹차",
      "보리차",
      "유자차",
      "허브티",
      "탄산수",
      "콜라·사이다",
      "과일 주스",
      "우유",
      "두유",
    ]),
  },
  {
    id: "flowers",
    prompt: { ko: "꽃을 받는다면?" },
    options: texts([
      "장미",
      "튤립",
      "수국",
      "프리지아",
      "안개꽃",
      "해바라기",
      "카네이션",
      "작약",
      "백합",
      "라넌큘러스",
      "리시안셔스",
      "꽃보다 화분",
    ]),
  },
  {
    id: "scent",
    prompt: { ko: "좋아하는 향은?" },
    options: texts([
      "우디",
      "플로럴",
      "시트러스",
      "머스크",
      "비누 향",
      "바닐라",
      "허브",
      "바다 향",
      "파우더리",
      "과일 향",
      "향 없는 게 좋아요",
    ]),
  },
  {
    id: "giftCard",
    prompt: { ko: "선물로 상품권은 어때요?" },
    options: [
      { value: "yes", label: { ko: "좋아요" } },
      { value: "no", label: { ko: "별로예요" } },
    ],
  },
  {
    id: "spicy",
    prompt: { ko: "매운 음식은 어디까지?" },
    // 매운맛 0~4 다섯 단계 전부(가운데는 신라면 정도)
    options: [
      { value: "0", label: { ko: "못 먹어요" } },
      { value: "1", label: { ko: "살짝만" } },
      { value: "2", label: { ko: "신라면 정도" } },
      { value: "3", label: { ko: "매운 거 좋아요" } },
      { value: "4", label: { ko: "아주 매워도" } },
    ],
  },
  { id: "season", prompt: { ko: "제일 좋아하는 계절은?" }, options: fromCatalog(SEASONS) },
  { id: "musicGenre", prompt: { ko: "요즘 즐겨 듣는 음악은?" }, options: fromCatalog(MUSIC_GENRES) },
  { id: "movieGenre", prompt: { ko: "영화를 고른다면?" }, options: fromCatalog(MOVIE_GENRES) },
  { id: "pattern", prompt: { ko: "옷이나 소품, 어떤 무늬가 좋아요?" }, options: fromCatalog(PATTERNS) },
  { id: "metal", prompt: { ko: "액세서리는 어떤 색?" }, options: fromCatalog(METALS) },
  { id: "style", prompt: { ko: "평소 옷 스타일은?" }, options: fromCatalog(STYLES) },
];

/** 보기에 없는 답을 직접 적을 수 있는 질문과 그 답이 들어갈 글 칸(음악은 즐겨 듣는 노래, 영화는 인생 영화) */
const OWN_ANSWER = ["drinks", "flowers", "scent", "musicGenre", "movieGenre"] as const satisfies DailyQuestion["id"][];

export function canAnswerOwn(id: DailyQuestion["id"]): boolean {
  return (OWN_ANSWER as readonly string[]).includes(id);
}

/** 이미 답이 있는 질문 */
export function isAnswered(card: Partial<CardData>, id: DailyQuestion["id"]): boolean {
  switch (id) {
    case "drinks":
      return !!card.taste?.drinks;
    case "flowers":
      return !!card.favorites?.flowers;
    case "scent":
      return !!card.favorites?.scent;
    case "giftCard":
      return card.gifts?.giftCard != null;
    case "spicy":
      return card.taste?.spicy != null;
    case "season":
      return !!card.life?.seasons.length;
    case "musicGenre":
      return !!card.culture?.musicGenres?.length || !!card.culture?.song;
    case "movieGenre":
      return !!card.culture?.movieGenres?.length || !!card.culture?.movie;
    default:
      return !!card.favorites?.[FAVORITE_QUESTION_KEY[id]]?.length;
  }
}

/**
 * 가장 최근에 사람 화면을 연 사람: 연 날(viewedOn 'YYYY-MM-DD')이 늦은 순 → 연 날 수가 많은 순 → 받은 순서(앞선 사람).
 * 연 적이 없는 사람(viewedOn 없음)은 맨 뒤. 목록이 비면 null
 */
export function mostRecentlyViewed<T extends ViewedPerson>(list: readonly T[]): T | null {
  let best: T | null = null;
  for (const p of list) {
    if (!best || viewedLater(p, best)) best = p;
  }
  return best;
}

interface ViewedPerson {
  viewedOn: string | null;
  viewDays: number;
}

/** a가 b보다 나중에(같은 날이면 더 많이) 열린 사람인가 */
function viewedLater(a: ViewedPerson, b: ViewedPerson): boolean {
  const x = a.viewedOn ?? "";
  const y = b.viewedOn ?? "";
  return x > y || (x === y && a.viewDays > b.viewDays);
}

/**
 * 사람 화면을 연 적 있는 사람을 mostRecentlyViewed와 같은 순서(늦게 연 날 → 연 날 수 → 받은 순서)로 최대 limit명.
 * 연 적이 없는 사람(viewedOn 없음)은 넣지 않는다
 */
export function recentlyViewed<T extends ViewedPerson>(list: readonly T[], limit: number): T[] {
  return list
    .filter((p) => p.viewedOn)
    .sort((a, b) => (viewedLater(a, b) ? -1 : viewedLater(b, a) ? 1 : 0))
    .slice(0, Math.max(0, limit));
}

/** 질문에 답이 들어갈 항목(물어보기로 그 항목만 물어볼 때) */
export const QUESTION_SECTION = {
  drinks: "taste",
  spicy: "taste",
  flowers: "favorites",
  scent: "favorites",
  pattern: "favorites",
  metal: "favorites",
  style: "favorites",
  giftCard: "gifts",
  season: "life",
  musicGenre: "culture",
  movieGenre: "culture",
} as const satisfies Record<DailyQuestion["id"], Section>;

/** 그 사람에 대해 묻는 말(질문마다 사람 이름을 넣는다). 이름에 받침이 있으면 '은/이' */
const ABOUT: Record<DailyQuestion["id"], { ko: (n: string) => string }> = {
  drinks: { ko: (n) => `${josa(n, "은")} 요즘 제일 자주 마시는 게 뭐예요?` },
  flowers: { ko: (n) => `${n}에게 꽃을 준다면 어떤 꽃이 좋을까요?` },
  scent: { ko: (n) => `${josa(n, "은")} 어떤 향을 좋아해요?` },
  giftCard: { ko: (n) => `${n}에게 상품권을 선물하면 좋아할까요?` },
  spicy: { ko: (n) => `${josa(n, "은")} 매운 음식을 어디까지 먹어요?` },
  season: { ko: (n) => `${josa(n, "은")} 어떤 계절을 제일 좋아해요?` },
  musicGenre: { ko: (n) => `${josa(n, "은")} 요즘 어떤 음악을 즐겨 들어요?` },
  movieGenre: { ko: (n) => `${josa(n, "은")} 어떤 영화를 좋아해요?` },
  pattern: { ko: (n) => `${josa(n, "은")} 어떤 무늬를 좋아해요?` },
  metal: { ko: (n) => `${josa(n, "은")} 액세서리는 어떤 색을 좋아해요?` },
  style: { ko: (n) => `${n}의 평소 옷 스타일은 어때요?` },
};

export function aboutPrompt(id: DailyQuestion["id"], name: string, locale: Locale): string {
  return ABOUT[id][locale](clip(name.trim(), 20).trim() || "이 사람");
}

/** 답을 카드 칸에 넣은 결과(바뀐 항목만) */
export function applyAnswer(card: Partial<CardData>, id: DailyQuestion["id"], value: string, locale: Locale = "ko"): Partial<CardData> {
  const v = clip(value.trim(), 60).trim();
  const text = v === NONE ? NONE_LABEL[locale] : v;
  const add = (list: string[]) => (v === NONE ? [NONE] : list.includes(v) ? list.filter((x) => x !== NONE) : [...list.filter((x) => x !== NONE), v]);
  switch (id) {
    case "drinks":
      return { taste: { ...emptySection("taste"), ...card.taste, drinks: text } };
    case "spicy": {
      const n = Number(v);
      return { taste: { ...emptySection("taste"), ...card.taste, spicy: Number.isInteger(n) && n >= 0 && n <= 4 ? n : null } };
    }
    case "flowers":
    case "scent":
      return { favorites: { ...emptySection("favorites"), ...card.favorites, [id]: text } };
    case "giftCard": {
      const base = { ...emptySection("gifts"), ...card.gifts };
      return { gifts: { ...base, giftCard: v === "yes" ? "yes" : v === "no" ? "no" : null } };
    }
    case "season": {
      const base = { ...emptySection("life"), ...card.life };
      return { life: { ...base, seasons: add(base.seasons) } };
    }
    case "musicGenre":
    case "movieGenre": {
      const key = CULTURE_QUESTION_KEY[id];
      const base = { ...emptySection("culture"), ...card.culture };
      // 보기에 없는 말(직접 적은 답)은 글 칸으로: 음악은 즐겨 듣는 노래, 영화는 인생 영화
      const known = v === NONE || (id === "musicGenre" ? MUSIC_GENRES : MOVIE_GENRES).some((c) => c.code === v);
      if (!known) return { culture: { ...base, [id === "musicGenre" ? "song" : "movie"]: v } };
      return { culture: { ...base, [key]: add(base[key] ?? []) } };
    }
    default: {
      const key = FAVORITE_QUESTION_KEY[id];
      const base = { ...emptySection("favorites"), ...card.favorites };
      return { favorites: { ...base, [key]: add(base[key] ?? []) } };
    }
  }
}
