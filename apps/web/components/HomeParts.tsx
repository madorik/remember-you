import type { AvatarBg, AvatarConfig } from "@readme/core";
import Link from "@/components/AppLink";
import { Avatar } from "@/components/Avatar";

// 홈(챙길 날) 시안 A5의 조각: 구역 제목 · 보라 카드 안 이름 줄 · 얼굴 카드(다가오는 날) · 메모 카드(최근 메모).
// 보라 카드 자체는 ui.tsx의 VioletCard, 알약 단추는 Pill. 서버·클라이언트 어디서나 쓴다(훅 없음).

/** 사람 색: 메모 카드 윗띠 · D-day 칩 바탕과 글자. 얼굴 배경색을 따른다(분홍·초록·파랑·노랑 + 보라) */
interface Tone {
  bar: string;
  chip: string;
  text: string;
}
const YELLOW: Tone = { bar: "#FFE08A", chip: "#FFF3CF", text: "#8A6400" };
const ORANGE: Tone = { bar: "#FFD9B3", chip: "#FFE9DC", text: "#9A4A1E" };
const GREEN: Tone = { bar: "#C9F0D6", chip: "#E3F6EA", text: "#23784F" };
const BLUE: Tone = { bar: "#C6DDFF", chip: "#E3EEFF", text: "#2F5BB5" };
const PINK: Tone = { bar: "#FFCCD8", chip: "#FFE6EE", text: "#B8335A" };
const VIOLET: Tone = { bar: "#DCD0FF", chip: "#EEEBFF", text: "#4A3BC2" };
const GRAY: Tone = { bar: "#E0DEEC", chip: "#EEEEF4", text: "#55536B" };
const TONE: Record<AvatarBg, Tone> = { sky: YELLOW, pale: YELLOW, peach: ORANGE, lilac: ORANGE, water: GREEN, ocean: BLUE, rose: PINK, violet: VIOLET, gray: GRAY, white: VIOLET };

export function personTone(avatar: AvatarConfig | null): Tone {
  return avatar ? TONE[avatar.bg] : VIOLET;
}

/** 구역 제목 줄: 왼쪽 제목(17/800), 오른쪽 작은 링크(14/600 보조색). linkLabel은 읽어 주는 이름(보이는 글자와 다를 때). 링크(href·linkText)를 안 주면 제목만(처음 쓰는 사람의 초대 구역) */
export function SectionHead({ title, href, linkText, linkLabel }: { title: string; href?: string; linkText?: string; linkLabel?: string }) {
  return (
    <div className="mx-4 mt-6 flex shrink-0 items-baseline justify-between px-1.5">
      <h2 className="text-[17px] font-extrabold leading-[1.2]">{title}</h2>
      {href && linkText ? (
        <Link href={href} aria-label={linkLabel} className="relative py-1 text-[14px] font-semibold leading-[1.15] text-muted before:absolute before:-inset-x-2 before:-inset-y-2 before:content-['']">
          {linkText}
        </Link>
      ) : null}
    </div>
  );
}

/** 보라 카드 안 선물 상자 아이콘(시안 A5 '선물 힌트' 알약) */
export function GiftGlyph({ size = 17 }: { size?: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <rect x="4" y="9" width="16" height="11" rx="2" />
      <path d="M3 9h18M12 9v11M12 9c-1.6-3.4-5.4-3.8-5.4-1.4S10.3 9 12 9zm0 0c1.6-3.4 5.4-3.8 5.4-1.4S13.7 9 12 9z" />
    </svg>
  );
}

/** 보라 카드 윗줄: 28px 동그라미(얼굴·그림) + 이름 글(14/700, 흰 .9). 달 동그라미에 글자가 걸치지 않게 폭을 줄인다. href가 있으면 누르면 그 사람 화면 */
export function HeroLabel({ lead, children, href }: { lead: React.ReactNode; children: React.ReactNode; href?: string }) {
  const body = (
    <>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white shadow-[0_0_0_2px_rgba(255,255,255,0.9)]">{lead}</span>
      <h2 className="min-w-0 max-w-[168px] truncate text-[14px] font-bold leading-[1.15] text-white/90">{children}</h2>
    </>
  );
  const cls = "flex w-fit max-w-full items-center gap-[7px]";
  return href ? (
    <Link href={href} className={`${cls} relative before:absolute before:-inset-y-2 before:inset-x-0 before:content-['']`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** 보라 카드의 큰 글: 28/800, 달을 피해 왼쪽 칸에 둔다. first면 카드 맨 위 글이라 위 간격이 없다 */
export function HeroBig({ children, first = false }: { children: React.ReactNode; first?: boolean }) {
  return <p className={`${first ? "" : "mt-3"} max-w-[176px] text-[28px] font-extrabold leading-[1.25] tracking-[-0.045em]`}>{children}</p>;
}

/** 보라 카드의 작은 글(날짜·한 줄 문구): 14, 흰 .8. loose면 줄바꿈(\n)을 살리고 줄 사이를 넓힌 두 줄 문구 */
export function HeroSub({ children, loose = false }: { children: React.ReactNode; loose?: boolean }) {
  return <p className={`mt-1 max-w-[176px] text-[14px] text-white/80 ${loose ? "whitespace-pre-line leading-[1.4]" : "leading-[1.15]"}`}>{children}</p>;
}

/** 얼굴 카드(다가오는 날): 128×150 흰 카드, 얼굴 50 · 이름 · 날짜 · D-day 칩(사람 색) */
export function EventCard({ href, avatar, name, date, badge }: { href: string; avatar: AvatarConfig | null; name: string; date: string; badge: string }) {
  const tone = personTone(avatar);
  return (
    <Link href={href} className="flex h-[150px] w-[128px] shrink-0 flex-col rounded-[24px] bg-white px-3.5 pb-3 pt-3.5 transition-transform active:scale-[0.98]">
      <Avatar config={avatar} size={50} label={name} decorative />
      <span className="mt-2.5 truncate text-[15px] font-bold leading-[1.2]">{name}</span>
      <span className="mt-px truncate text-[12px] leading-[1.2] text-muted">{date}</span>
      <span className="mt-auto flex h-6 items-center self-start rounded-full px-[9px] text-[12px] font-extrabold" style={{ background: tone.chip, color: tone.text }}>
        {badge}
      </span>
    </Link>
  );
}

/** 메모 카드(최근 메모): 윗띠 6px(사람 색) · 글 세 줄 · 얼굴 24 + 이름 + 적은 날. 여러 사람에게 남긴 같은 글이면 겹친 얼굴(셋까지, 더 있으면 +N)과 이름들이 한 줄 더 들어간다 */
export function MemoCard({ href, people, body, when }: { href: string; people: { avatar: AvatarConfig | null; name: string }[]; body: string; when: string }) {
  const first = people[0] ?? { avatar: null, name: "" };
  const tone = personTone(first.avatar);
  const many = people.length > 1;
  return (
    <Link href={href} className="relative flex h-[150px] min-w-0 flex-col overflow-hidden rounded-[22px] bg-white px-3.5 pb-3 pt-4 transition-transform active:scale-[0.98]">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5" style={{ background: tone.bar }} />
      <span className="line-clamp-3 break-words text-[14px] font-semibold leading-[1.5]">{body}</span>
      {many ? (
        <span className="mt-auto flex min-w-0 flex-col gap-1">
          <span className="truncate text-[12px] font-bold leading-[1.2]">{people.map((p) => p.name).join(", ")}</span>
          <span className="flex items-center">
            <span className="flex items-center">
              {people.slice(0, 3).map((p, i) => (
                <span key={i} className={`flex rounded-full ring-2 ring-white ${i ? "-ml-2" : ""}`}>
                  <Avatar config={p.avatar} size={24} label={p.name} decorative />
                </span>
              ))}
              {people.length > 3 ? <span className="ml-1 text-[11px] font-bold leading-none text-muted">{`+${people.length - 3}`}</span> : null}
            </span>
            <span className="ml-auto shrink-0 whitespace-nowrap text-[11px] leading-[1.2] text-muted">{when}</span>
          </span>
        </span>
      ) : (
        <span className="mt-auto flex items-center gap-1.5">
          <Avatar config={first.avatar} size={24} label={first.name} decorative />
          <span className="min-w-0 truncate text-[12px] font-bold leading-[1.2]">{first.name}</span>
          <span className="ml-auto shrink-0 whitespace-nowrap text-[11px] leading-[1.2] text-muted">{when}</span>
        </span>
      )}
    </Link>
  );
}
