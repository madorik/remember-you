import type { AvatarConfig } from "@readme/core";
import Link from "@/components/AppLink";
import { COLOR_FILL, ICON_PATH, type FolderColor, type FolderIcon } from "@/lib/folders";
import { Avatar } from "./Avatar";
import { Icon } from "./marks";
import { u } from "@/lib/ui-scale";

// 폴더 그림(새 디자인): 뒤판(탭 달린) → 들어 있는 사람 얼굴(앞에서 셋까지, 없으면 빈 종이) → 앞주머니 순서로 겹쳐서 얼굴이 주머니 위로 빼꼼 보인다. 선 없이 파스텔 색 면만.
// 크기는 폭 기준(높이는 폭의 0.78). 서버·화면이 같이 쓴다

const INK = "#25233A";

/**
 * 사람들 화면 폴더 카드(시안 F2 위젯 카드): 폴더 색마다 카드 바탕(bg) · 카드 뒤로 비치는 한 장(ring) · 카드 밑 그림자(shadow) · 흰 알약·빈 폴더 더하기에 쓰는 글자 색(ink).
 * ink는 흰 바탕에서, 카드 글자(CARD_MUTED)는 bg에서 글자 대비 4.5:1 이상으로 잰 값
 */
export const FOLDER_CARD: Record<FolderColor, { bg: string; ring: string; shadow: string; ink: string }> = {
  mango: { bg: "#FFF3CF", ring: "#FFE08A", shadow: "rgba(214,150,20,0.38)", ink: "#8A5A00" },
  pink: { bg: "#FFE6EE", ring: "#FFCCD8", shadow: "rgba(220,90,130,0.30)", ink: "#B23A62" },
  peach: { bg: "#FFE9DC", ring: "#FFCFB5", shadow: "rgba(230,120,60,0.32)", ink: "#A24E1C" },
  mint: { bg: "#E3F6EA", ring: "#C9F0D6", shadow: "rgba(40,140,90,0.30)", ink: "#23784F" },
  lavender: { bg: "#EEEBFF", ring: "#D6CEFA", shadow: "rgba(91,75,214,0.28)", ink: "#4A3BC2" },
  sky: { bg: "#E3EEFF", ring: "#C6DDFF", shadow: "rgba(60,110,200,0.30)", ink: "#2E5AA8" },
};

/** 카드 위 보조 글자(인원·가까운 날): 파스텔 바탕 위에서 5.5:1 이상. 흐린 회색(#6E6A86)은 분홍·하늘·연보라 바탕에서 4.4:1이라 못 쓴다 */
const CARD_MUTED = "#5E5A78";

export function FolderArt({
  icon,
  color,
  size: sizeIn = 66,
  faces,
  showIcon = false,
}: {
  icon: FolderIcon;
  color: FolderColor;
  /** 폭(px). 높이는 폭의 0.78 */
  size?: number;
  /** 들어 있는 사람 얼굴(앞에서 셋까지). 없거나 비면 빈 종이 */
  faces?: { key: string; avatar: AvatarConfig | null; label: string }[];
  /** 앞주머니 가운데에 고른 모양 그림(폴더 만들기·고치기 미리보기에서만) */
  showIcon?: boolean;
}) {
  const size = u(sizeIn);
  const fill = COLOR_FILL[color];
  const h = Math.round(size * 0.78);
  const shown = (faces ?? []).slice(0, 3);
  const face = Math.round(sizeIn * 0.34);
  const tabH = Math.min(16, Math.round(size * 0.24));
  const pocket = Math.round(h * 0.52);
  const radius = Math.max(8, Math.round(size * 0.1));
  return (
    <span aria-hidden="true" className="relative block shrink-0" style={{ width: size, height: h }}>
      <span className="absolute" style={{ left: Math.round(size * 0.1), top: 0, width: Math.round(size * 0.42), height: tabH + 2, borderRadius: `${radius}px ${radius}px 0 0`, background: fill.back }} />
      <span className="absolute" style={{ left: 0, right: 0, bottom: 0, top: Math.round(tabH * 0.75), borderRadius: radius, background: fill.back }} />
      {shown.length ? (
        shown.map((f, i) => (
          <span key={f.key} className="absolute rounded-full shadow-[0_0_0_2px_#fff]" style={{ left: Math.round(size * (0.1 + i * 0.25)), top: Math.round(h * 0.2) }}>
            <Avatar config={f.avatar} size={face} label={f.label} />
          </span>
        ))
      ) : (
        <span className="absolute bg-white" style={{ left: Math.round(size * 0.14), right: Math.round(size * 0.14), top: Math.round(h * 0.22), height: Math.round(h * 0.3), borderRadius: 4 }} />
      )}
      <span className="absolute" style={{ left: 0, right: 0, bottom: 0, height: pocket, borderRadius: radius, background: fill.front, boxShadow: "inset 0 2px 0 rgba(255,255,255,0.55)" }} />
      {showIcon ? (
        <svg viewBox="27.5 28 17 17" width={Math.round(size * 0.22)} height={Math.round(size * 0.22)} className="absolute block" style={{ left: "50%", bottom: Math.round(pocket / 2 - size * 0.11), marginLeft: -Math.round(size * 0.11) }}>
          <path d={ICON_PATH[icon]} fill="#fff" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      ) : null}
    </span>
  );
}

/** 카드 위 얼굴 겹침: 앞에서 셋까지 9px씩 겹쳐(앞사람이 위) 카드 색 2px 테두리, 셋보다 많으면 맨 위에 흰 동그라미 +N. 같은 층 안에서만 겹치게 isolate */
function CardFaces({ faces, total, bg }: { faces: { key: string; avatar: AvatarConfig | null; label: string }[]; total: number; bg: string }) {
  const shown = faces.slice(0, 3);
  const more = total - shown.length;
  const ring = `0 0 0 2px ${bg}`;
  return (
    <span aria-hidden="true" className="isolate flex items-center">
      {shown.map((f, i) => (
        <span key={f.key} className="relative block h-[30px] w-[30px] shrink-0 rounded-full" style={{ marginLeft: i ? -9 : 0, zIndex: 5 - i, boxShadow: ring }}>
          <Avatar config={f.avatar} size={30} label={f.label} decorative />
        </span>
      ))}
      {more > 0 ? (
        <span className="relative -ml-[9px] grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-white text-[11px] font-extrabold" style={{ zIndex: 6, boxShadow: ring, color: CARD_MUTED }}>
          +{more}
        </span>
      ) : null}
    </span>
  );
}

/**
 * 사람들 화면 폴더 카드(시안 F2 위젯 카드): 누르면 그 폴더. 폴더 색 카드(높이 122, 모서리 22) 뒤로 한 장이 위로 6px 비쳐 포개진 느낌.
 * 위에 든 사람 얼굴 겹침, 아래에 이름 + 인원, 그 밑에 폴더에서 가장 가까운 날("엄마 생일" + D-day 알약, 없으면 줄 없음).
 * 빈 폴더는 비쳐 보이는 한 장 없이 점선 테두리 흰 카드에 폴더 색 동그라미 + 더하기.
 * target: 끌어 온 사람이 이 카드 위에 있다(보라 테두리 + 살짝 커짐). 눌림·커짐은 동작 줄이기 설정이면 없다
 */
export function FolderCard({
  id,
  name,
  color,
  count,
  countLabel,
  faces,
  next,
  target = false,
}: {
  id: string;
  name: string;
  color: FolderColor;
  /** 든 사람 수 */
  count: number;
  /** 스크린리더용 "{n}명" */
  countLabel: string;
  /** 든 사람 얼굴(앞에서 셋까지 그린다) */
  faces: { key: string; avatar: AvatarConfig | null; label: string }[];
  /** 폴더에서 가장 가까운 날(없으면 null). soon: 7일 안이면 보라 알약, 아니면 흰 알약 */
  next: { title: string; badge: string; soon: boolean } | null;
  target?: boolean;
}) {
  const c = FOLDER_CARD[color];
  const empty = count === 0;
  return (
    <Link
      href={`/people/folder/${id}`}
      data-drop={id}
      className={`relative mt-[6px] block min-w-0 rounded-[22px] motion-safe:transition-transform motion-safe:active:scale-[0.98] ${target ? "motion-safe:scale-[1.03]" : ""}`}
    >
      {empty ? null : <span aria-hidden="true" className="absolute left-3 right-3 top-[-6px] h-6 rounded-[14px]" style={{ background: c.ring }} />}
      <span
        className="relative flex h-[122px] flex-col justify-between rounded-[22px]"
        style={{
          padding: empty ? 12.5 : 14,
          background: empty ? "#fff" : c.bg,
          border: empty ? `1.5px dashed ${c.ring}` : undefined,
          boxShadow: empty ? undefined : `0 14px 22px -16px ${c.shadow}`,
          outline: target ? "2px solid #5B4BD6" : undefined,
        }}
      >
        {empty ? (
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full" style={{ background: c.bg, color: c.ink }}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
          </span>
        ) : (
          <CardFaces faces={faces} total={count} bg={c.bg} />
        )}
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 items-baseline gap-[5px]">
            <span className="min-w-0 truncate text-[16px] font-extrabold leading-[1.25]">{name}</span>
            <span aria-hidden="true" className="shrink-0 text-[12px] font-bold" style={{ color: CARD_MUTED }}>
              {count}
            </span>
            <span className="sr-only">{countLabel}</span>
          </span>
          {next ? (
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold" style={{ color: CARD_MUTED }}>
                {next.title}
              </span>
              <span
                className={`inline-flex h-[22px] shrink-0 items-center whitespace-nowrap rounded-[11px] px-2 text-[11.5px] font-extrabold ${next.soon ? "bg-violet text-white" : "bg-white"}`}
                style={next.soon ? undefined : { color: c.ink }}
              >
                {next.badge}
              </span>
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}

/** 작은 폴더(칩·목록 앞): 모양 없이 색만. 뒤판은 진한 쪽, 앞면은 연한 쪽 */
export function FolderMini({ color, size: sizeIn = 20 }: { color: FolderColor; size?: number }) {
  const size = u(sizeIn);
  const fill = COLOR_FILL[color];
  return (
    <svg aria-hidden="true" viewBox="0 0 20 16" width={size} height={(size * 16) / 20} className="block shrink-0">
      <path d="M1.5 3.5A1.5 1.5 0 0 1 3 2h4l1.5 1.5H17A1.5 1.5 0 0 1 18.5 5v8.5A1.5 1.5 0 0 1 17 15H3a1.5 1.5 0 0 1-1.5-1.5z" fill={fill.front} />
      <path d="M1 6.5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1l-.5 7A1.5 1.5 0 0 1 17 15H3a1.5 1.5 0 0 1-1.5-1.5z" fill={fill.back} />
    </svg>
  );
}

/** 모양 고르기 칸에 쓰는 그림만(앞주머니 없이) */
export function FolderIconGlyph({ icon, size: sizeIn = 26 }: { icon: FolderIcon; size?: number }) {
  const size = u(sizeIn);
  return (
    <svg aria-hidden="true" viewBox="27.5 28 17 17" width={size} height={size} className="block">
      <path d={ICON_PATH[icon]} fill="#fff" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
