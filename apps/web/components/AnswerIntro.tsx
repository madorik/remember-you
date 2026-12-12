import type { AvatarConfig } from "@readme/core";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/marks";
import { Mascot } from "@/components/Mascot";
import { VioletCard } from "@/components/ui";

/**
 * 답하는 화면 맨 앞의 소개 카드(홈의 보라 카드와 같은 모양): 물어본 사람 얼굴(꾸민 얼굴, 없으면 캐릭터) · 제목 · 그 사람만 본다는 표시 · 같이 보낸 말.
 * 여러 항목 답하기(AnswerForm)와 한 질문 답하기(AnswerQuestion)가 같이 쓴다
 */
export function AnswerIntro({ title, from, fromAvatar, message, onlyFrom }: { title: React.ReactNode; from: string; fromAvatar: AvatarConfig | null; message: string; onlyFrom: string }) {
  return (
    <VioletCard className="mx-4 mt-3" bubble={false} mascot={<Mascot pose={6} size={96} />} mascotClassName="right-[8px] top-[10px]">
      {fromAvatar ? (
        <span className="block w-fit rounded-full ring-[3px] ring-white/90">
          <Avatar config={fromAvatar} size={40} label={from} decorative />
        </span>
      ) : null}
      <h1 className={`${fromAvatar ? "mt-3" : "mt-1"} max-w-[176px] text-[22px] font-extrabold leading-[1.3] tracking-[-0.04em] text-white`}>{title}</h1>
      <span className="mt-3 inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.16] pl-2 pr-3 text-[12.5px] font-bold text-white">
        <Icon name="lock" size={14} strokeWidth={2} className="shrink-0" />
        {onlyFrom}
      </span>
      {message ? <p className="mt-3.5 whitespace-pre-line rounded-[18px] bg-white/[0.16] px-3.5 py-2.5 text-[15px] font-semibold leading-[1.45] text-white">{message}</p> : null}
    </VioletCard>
  );
}
