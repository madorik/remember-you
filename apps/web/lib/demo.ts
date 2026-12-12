import "server-only";
import { addDays, sanitizeAvatar, sanitizeSection, solarToLunar, type AvatarConfig, type DateSpec, type PartialCard, type YMD } from "@readme/core";
import { aad, seal } from "./crypto";
import { ensureBuiltinFolders, sealContactSections, writeSection, type BuiltinGroup } from "./data";
import { asSystem, asUser } from "./db";

// 데모 계정에 넣는 샘플: 테스터·스토어 심사자가 로그인 없이 바로 눌러 볼 수 있게.
// 날짜는 오늘 기준으로 계산해서(음력 생신 7일 전 등) 언제 열어도 홈에 "다가오는 날"이 보인다.

function lunarSpec(day: YMD): DateSpec {
  const l = solarToLunar(day);
  return l ? { calendar: "lunar", month: l.m, day: l.d, leap: l.leap } : { calendar: "solar", month: day.m, day: day.d };
}

function solarSpec(day: YMD): DateSpec {
  return { calendar: "solar", month: day.m, day: day.d };
}

/** 그 날(day)에 만 n세(또는 n주년)가 되도록 연도를 붙인다. 음력이면 음력 연도 */
function turning(spec: DateSpec, day: YMD, n: number): DateSpec {
  const year = spec.calendar === "lunar" ? (solarToLunar(day)?.y ?? day.y) : day.y;
  return { ...spec, year: year - n };
}

interface Sample {
  nickname: string;
  /** 내가 꾸며 둔 얼굴 */
  avatar?: Partial<AvatarConfig>;
  card: PartialCard;
  note?: { label: string; body: string };
  /** 내가 직접 적기만 한 사람(물어본 적 없음). 아니면 물어봐서 받은 답으로 채워진 기록 */
  mine?: boolean;
  /** 넣어 둘 기본 폴더(여러 개) */
  folders?: BuiltinGroup[];
}

function samples(today: YMD): { me: { name: string; card: PartialCard }; people: Sample[] } {
  return {
    me: {
      name: "데모",
      card: {
        safety: sanitizeSection("safety", { allergens: ["peach"], dislikes: ["cucumber"] }),
        taste: sanitizeSection("taste", { likes: ["떡볶이", "파스타"], spicy: 2, drinks: "라떼" }),
        dates: sanitizeSection("dates", { birthday: turning(solarSpec(addDays(today, 64)), addDays(today, 64), 35) }),
        favorites: sanitizeSection("favorites", { colors: ["green", "white"] }),
        culture: sanitizeSection("culture", { musicGenres: ["indie"], movie: "어바웃 타임" }),
        life: sanitizeSection("life", { seasons: ["autumn"] }),
      },
    },
    people: [
      {
        nickname: "엄마",
        folders: ["family"],
        avatar: { hair: "perm", face: "round", body: "cardigan", item: "earrings", bg: "rose", cloth: "#E7D3B0", hairColor: "#5A4334", skin: "#FFF1E6" },
        card: {
          // 올해 음력 생신에 만 70세: 홈에 "엄마 칠순"
          dates: sanitizeSection("dates", { birthday: turning(lunarSpec(addDays(today, 7)), addDays(today, 7), 70) }),
          safety: sanitizeSection("safety", { dislikes: ["raw"] }),
          taste: sanitizeSection("taste", { spicy: 1, alcohol: { level: "little", kinds: ["makgeolli"] } }),
          favorites: sanitizeSection("favorites", {
            flowers: "카네이션보다 수국",
            metals: ["gold"],
            vibes: ["quiet", "nature"],
            places: ["수목원", "온천"],
          }),
          culture: sanitizeSection("culture", { musicGenres: ["trot"], shows: "인간극장" }),
          life: sanitizeSection("life", { hobbies: ["걷기", "트로트"], seasons: ["autumn"] }),
          pets: sanitizeSection("pets", { pets: [{ name: "콩이", kind: "dog", breed: "말티즈", treats: ["닭가슴살 육포"], note: "7살, 산책을 좋아해요" }] }),
          sizes: sanitizeSection("sizes", { shoe: 240 }),
          gifts: sanitizeSection("gifts", {
            giftCard: "yes",
            wishlist: [{ title: "안마 쿠션", url: "" }],
            skip: ["스카프"],
          }),
        },
        note: { label: "작년 생신", body: "홍삼 세트 드렸음" },
      },
      {
        nickname: "아내",
        folders: ["family"],
        avatar: { hair: "wave", face: "vline", body: "turtle", item: "necklace", bg: "sky", cloth: "#FF9DB0", hairColor: "#1F2340" },
        card: {
          dates: sanitizeSection("dates", {
            birthday: turning(solarSpec(addDays(today, 20)), addDays(today, 20), 33),
            anniversaries: [{ label: "결혼기념일", spec: turning(solarSpec(addDays(today, 120)), addDays(today, 120), 6) }],
          }),
          safety: sanitizeSection("safety", { allergens: ["shrimp", "crab"], allergyNote: "국물에 들어간 것도 안 돼요. 해물탕집은 피해 주세요.", dislikes: ["cilantro"] }),
          taste: sanitizeSection("taste", {
            dessert: "바스크 치즈케이크",
            likes: ["마라탕", "연어 초밥", "크림 파스타"],
            spicy: 3,
            drinks: "아메리카노",
            alcohol: { level: "some", kinds: ["wine", "highball"] },
          }),
          sizes: sanitizeSection("sizes", { top: "55", bottom: "26", shoe: 235, ring: 11 }),
          gifts: sanitizeSection("gifts", {
            giftCard: "yes",
            wishlist: [{ title: "캠핑용 접이식 의자", url: "" }, { title: "원데이 도자기 클래스", url: "" }],
            skip: ["텀블러", "머그컵", "향초"],
            brands: ["이솝", "무인양품"],
          }),
          favorites: sanitizeSection("favorites", { scent: "우디, 너무 달지 않은 향", flowers: "튤립", vibes: ["cozy", "chic"],
            colors: ["sage", "cream", "burgundy"],
            patterns: ["stripe", "solid"],
            styles: ["minimal"],
            metals: ["silver"],
            idol: "아이유",
            character: "망그러진 곰",
            animal: "고양이",
          }),
          culture: sanitizeSection("culture", {
            movieGenres: ["romance", "animation"],
            drama: "나의 아저씨",
            musicGenres: ["ballad", "indie"],
            song: "밤편지",
          }),
          life: sanitizeSection("life", {
            seasons: ["spring"],
            travel: "교토",
          }),
        },
        note: { label: "10월 2일", body: "소품샵에서 라탄 바구니 예쁘다고 함" },
      },
      {
        nickname: "아빠",
        folders: ["family"],
        avatar: { hair: "side", face: "square", body: "suit", item: "mustache", glasses: "square", bg: "ocean", cloth: "#1F2340", hairColor: "#A3A8BC", skin: "#F8DCC3" },
        mine: true,
        card: {
          dates: sanitizeSection("dates", { birthday: turning(lunarSpec(addDays(today, 28)), addDays(today, 28), 72) }),
          safety: sanitizeSection("safety", { dislikes: ["offal"] }),
          taste: sanitizeSection("taste", { spicy: 2, alcohol: { level: "lots", kinds: ["soju", "makgeolli"] } }),
          life: sanitizeSection("life", { hobbies: ["등산", "막걸리"] }),
          sizes: sanitizeSection("sizes", { top: "100", shoe: 265 }),
        },
      },
      {
        nickname: "단짝",
        folders: ["friends"],
        avatar: { hair: "pony", face: "oval", body: "zip", item: "cap", bg: "water", cloth: "#34B36A", hairColor: "#D9A15B" },
        card: {
          dates: sanitizeSection("dates", { birthday: turning(solarSpec(addDays(today, 93)), addDays(today, 93), 34) }),
          safety: sanitizeSection("safety", { allergens: ["peanut"] }),
          taste: sanitizeSection("taste", { likes: ["곱창", "평양냉면"], spicy: 4, alcohol: { level: "lots", kinds: ["beer"] } }),
          favorites: sanitizeSection("favorites", { team: "LG 트윈스" }),
          culture: sanitizeSection("culture", { movieGenres: ["action", "sf"], musicGenres: ["hiphop"] }),
        },
      },
    ],
  };
}

/** 데모 계정 채우기(한 번만). 사람마다 내 기록 하나. 물어봐서 받은 사람은 며칠 전에 답한 것으로 */
export async function seedDemo(uid: string, today: YMD): Promise<void> {
  const data = samples(today);
  const done = await asSystem(async (q) => {
    const row = await q.one<{ is_demo: boolean }>("select is_demo from profiles where id = $1 for update", [uid]);
    if (!row || row.is_demo) return true;
    await q(
      `update profiles set is_demo = true, display_name = $2, avatar = $3, onboarded_at = coalesce(onboarded_at, now()) where id = $1`,
      [uid, data.me.name, JSON.stringify({ hair: "bob", body: "shirt", item: "pencil", glasses: "round", bg: "sky", cloth: "#FFFFFF", hairColor: "#1F2340" })],
    );
    await ensureBuiltinFolders(q, uid);
    // 한 트랜잭션이라 now()가 같다. 넣은 순서대로 보이게 사람마다 실제 시각을 찍는다
    for (const [i, p] of data.people.entries()) {
      const c = await q.one<{ id: string }>(`insert into contacts (user_id, nickname, avatar, created_at) values ($1, $2, $3, clock_timestamp()) returning id`, [
        uid,
        p.nickname,
        p.avatar ? JSON.stringify(sanitizeAvatar(p.avatar)) : null,
      ]);
      if (p.folders?.length) {
        await q(
          "insert into contact_group_members (group_id, contact_id, user_id) select g.id, $2, $1 from contact_groups g where g.user_id = $1 and g.builtin = any($3::text[])",
          [uid, c!.id, p.folders],
        );
      }
      const answeredAt = new Date(Date.now() - (i + 2) * 86_400_000).toISOString();
      const answered = p.mine ? {} : Object.fromEntries(Object.keys(p.card).map((k) => [k, answeredAt]));
      await q(`insert into contact_cards (contact_id, author_id, sections, answered) values ($1, $2, $3, $4)`, [
        c!.id,
        uid,
        JSON.stringify(sealContactSections(uid, c!.id, p.card)),
        JSON.stringify(answered),
      ]);
      if (p.note) {
        await q(`insert into notes (author_id, contact_id, label, payload) values ($1, $2, $3, $4)`, [
          uid,
          c!.id,
          p.note.label,
          JSON.stringify(seal({ body: p.note.body }, aad.note(uid, c!.id))),
        ]);
      }
    }
    return false;
  });
  if (done) return;
  await asUser(uid, async (q) => {
    for (const [section, value] of Object.entries(data.me.card)) await writeSection(q, uid, section as keyof PartialCard, value);
  });
}
