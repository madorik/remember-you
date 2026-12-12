import type { AvatarConfig } from "@readme/core";
import { COLOR_FILL, ICON_PATH, type FolderColor, type FolderIcon } from "@/lib/folders";
import { Avatar } from "./Avatar";
import { u } from "@/lib/ui-scale";

// 폴더 그림(새 디자인): 뒤판(탭 달린) → 들어 있는 사람 얼굴(앞에서 셋까지, 없으면 빈 종이) → 앞주머니 순서로 겹쳐서 얼굴이 주머니 위로 빼꼼 보인다. 선 없이 파스텔 색 면만.
// 크기는 폭 기준(높이는 폭의 0.78). 서버·화면이 같이 쓴다

const INK = "#25233A";

/** 사람들 화면 폴더 칸(시안 P1): 폴더 색마다 칸 바탕과 안쪽 1.5px 테두리 */
export const FOLDER_TILE: Record<FolderColor, { bg: string; ring: string }> = {
  mango: { bg: "#FFF3CF", ring: "#FFE08A" },
  pink: { bg: "#FFE6EE", ring: "#FFCCD8" },
  peach: { bg: "#FFE9DC", ring: "#FFCFB5" },
  mint: { bg: "#E3F6EA", ring: "#C9F0D6" },
  lavender: { bg: "#EEEBFF", ring: "#D6CEFA" },
  sky: { bg: "#E3EEFF", ring: "#C6DDFF" },
};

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

/**
 * 폴더 칸 위의 얼굴 겹침(시안 P1): 앞에서 셋까지 9px씩 겹쳐 놓고 칸 색 2px 테두리, 셋보다 많으면 흰 동그라미에 +N. 비어 있으면 작은 폴더 그림.
 * ring: 얼굴 테두리 색(칸 바탕색)
 */
export function FaceStack({ faces, total, ring }: { faces: { key: string; avatar: AvatarConfig | null; label: string }[]; total: number; ring: string }) {
  const shown = faces.slice(0, 3);
  // 빈 폴더: 얼굴 자리에 흰 동그라미만(자리를 지킨다)
  if (!shown.length) return <span aria-hidden="true" className="block h-7 w-7 rounded-full bg-white/70" style={{ boxShadow: `0 0 0 2px ${ring}` }} />;
  const more = total - shown.length;
  return (
    <span aria-hidden="true" className="flex items-center">
      {shown.map((f, i) => (
        <span key={f.key} className="relative block h-7 w-7 shrink-0 rounded-full" style={{ marginLeft: i ? -9 : 0, zIndex: 5 - i, boxShadow: `0 0 0 2px ${ring}` }}>
          <Avatar config={f.avatar} size={28} label={f.label} decorative />
        </span>
      ))}
      {more > 0 ? (
        <span className="relative -ml-[9px] grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white text-[11px] font-extrabold text-muted" style={{ boxShadow: `0 0 0 2px ${ring}` }}>
          +{more}
        </span>
      ) : null}
    </span>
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
