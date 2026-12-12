import type { AvatarConfig } from "@readme/core";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/marks";

// 물어보기 화면의 그림 조각: 받는 사람 얼굴 · 말풍선

/** 받는 사람 얼굴: 사람이면 얼굴, 새 이름이면 첫 글자, 아직 아무도 없으면 점선 빈 동그라미. photo는 한 변(px) */
export function FaceBadge({ who, size = 72 }: { who: { avatar: AvatarConfig | null; label: string } | null; size?: number }) {
  return (
    <figure className="relative m-0 shrink-0 rounded-full shadow-soft" style={{ width: size, height: size }}>
      {who ? (
        <span className="block rounded-full ring-[3px] ring-white">
          <Avatar config={who.avatar} size={size} label={who.label} decorative />
        </span>
      ) : (
        <span className="flex items-center justify-center rounded-full border-[1.5px] border-dashed border-dash bg-violet-pale text-violet-ink" style={{ width: size, height: size }}>
          <Icon name="personAdd" size={Math.round(size * 0.38)} strokeWidth={1.8} />
        </span>
      )}
      <figcaption className="sr-only">{who?.label ?? ""}</figcaption>
    </figure>
  );
}

/** 캐릭터가 하는 말(작은 말풍선): 오른쪽 꼬리가 캐릭터를 가리킨다 */
export function SpeechBubble({ children }: { children: React.ReactNode }) {
  return (
    <p className="relative min-w-0 flex-1 rounded-[18px] bg-violet-wash px-3.5 py-2 text-[15px] font-bold leading-[1.35] tracking-[-0.03em]">
      {children}
      <span aria-hidden="true" className="absolute -right-1 top-1/2 -mt-1 h-2 w-2 rotate-45 bg-violet-wash" />
    </p>
  );
}
