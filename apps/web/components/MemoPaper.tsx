import { weekday, weekdayLong, weekdayNames, type AvatarBg, type AvatarConfig, type Locale, type YMD } from "@readme/core";
import { RULE, RULE_AT, ruledLines } from "@/components/Binder";
import { Mascot } from "@/components/Mascot";

// 메모 쓰기(app/(app)/voice/MemoPad.tsx)와 사람 화면의 메모 보기(app/(app)/people/[id]/NoteDetail.tsx)가 같이 쓰는 메모지의 생김새:
// 날짜 머리 · @ 사람 칩 줄 · 줄 위에 앉는 본문. 한 곳에서 그려야 쓸 때와 볼 때 같은 종이로 보인다.

/** 본문 글씨(쓸 때도 볼 때도 같다). 줄 높이는 BODY_LINE(RULE 44)이라 글이 노트 줄 위에 앉는다 */
export const BODY_TEXT = "text-[18px] font-medium tracking-[-0.025em]";
export const BODY_LINE = { lineHeight: `${RULE}px` } as const;
/** 본문을 적는 칸(textarea) */
export const BODY_FIELD = `block w-full resize-none overflow-hidden border-0 bg-transparent p-0 ${BODY_TEXT} text-ink caret-violet outline-none placeholder:text-faint`;

/** 사람 색 연한 칩(시안 M1의 이름 칩): 얼굴 배경색에 맞춰 분홍·초록·파랑·노랑, 그 밖은 연보라 */
const CHIP_TINT: Record<AvatarBg, string> = {
  rose: "#FFE6EE",
  water: "#E3F6EA",
  ocean: "#E3EEFF",
  sky: "#FFF3CF",
  pale: "#FFF3CF",
  lilac: "#FFF3CF",
  peach: "#FFF3CF",
  violet: "#EEEBFF",
  gray: "#F3F1FF",
  white: "#F3F1FF",
};
export const chipTint = (avatar: AvatarConfig | null) => (avatar ? CHIP_TINT[avatar.bg] : "#EEEBFF");

/** 위 줄 바로 아래 속지와 위 줄 사이 간격(px). 캐릭터가 이만큼 위 줄 밖으로 내려와 속지 윗선에 손을 얹는다 */
export const PEEK_GAP = 14;

/**
 * 메모 쓰기·메모 보기 위 줄 빈자리(닫기·뒤로와 오른쪽 단추 사이)에서, 아래 속지 윗선에 손을 얹고 빼꼼 내다보는 캐릭터(사람들 화면 HeaderPeek과 같은 생각).
 * 높이 0짜리 칸이라 속지 위에 자리를 따로 잡지 않는다: 몸은 위 줄과 겹쳐 있고 단추·제목은 칸 밖이라 가리지 않으며, 손 얹은 아랫부분만 줄 아래 PEEK_GAP 틈으로 내려온다.
 * 위 줄이 화면에 붙어 따라오는 동안 글이 아래로 지나가니, away일 때(글이 내려갔거나 옆 메모로 넘기는 중) 서서히 사라진다.
 * 장식이라 스크린리더에서 숨기고 눌리지도 않는다. 위 줄 안에서 쓴다: 기본은 줄의 flex 자식(남는 자리를 채움), 줄 안 다른 칸 위에 얹으려면 className으로 자리를 준다(예: "absolute inset-x-0 bottom-0")
 */
export function MemoPeek({ away = false, className = "relative flex-1" }: { away?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none h-0 min-w-0 self-end ${className}`}>
      {/* 손 얹은 선이 속지 윗선에 닿도록: 그림 바닥은 선보다 4px쯤 아래(투명)라 그만큼 더 내린다 */}
      <div className={`absolute right-1 z-[2] transition-opacity duration-150 motion-reduce:transition-none ${away ? "opacity-0" : ""}`} style={{ bottom: -(PEEK_GAP + 4) }}>
        <Mascot pose={2} size={52} />
      </div>
    </div>
  );
}

/** 그 날이 든 주 월~일 줄(시안 M1): 그 날은 보라 동그라미에 흰 글자, 일요일은 분홍빛 빨강 */
function WeekStrip({ date, locale }: { date: YMD; locale: Locale }) {
  const names = weekdayNames(locale);
  const now = weekday(date);
  return (
    <div aria-label={weekdayLong(date, locale)} className="flex items-center text-[13px] font-semibold text-subtle">
      {[1, 2, 3, 4, 5, 6, 0].map((d) =>
        d === now ? (
          <span key={d} className="grid h-[27px] w-[27px] place-items-center rounded-full bg-violet font-extrabold text-white">
            {names[d]}
          </span>
        ) : (
          <span key={d} className={`w-6 text-center ${d === 0 ? "text-[#E0527E]" : ""}`}>
            {names[d]}
          </span>
        ),
      )}
    </div>
  );
}

/** 날짜 머리: 큰 날짜 · 달(작게) · 요일 · 그 주 줄, 밑에 점선. month는 "12월"(올해가 아니면 "2025년 12월") */
export function DateHead({ date, month, locale }: { date: YMD; month: string; locale: Locale }) {
  return (
    <>
      <div className="-mr-0.5 flex items-end justify-between pt-[22px]">
        <div className="flex items-end gap-2">
          <span className="text-[54px] font-extrabold leading-[0.9] tracking-[-0.05em]">{date.d}</span>
          <span className="flex flex-col">
            <span className="text-[13px] font-semibold text-muted">{month}</span>
            <span className="text-[17px] font-bold leading-[1.3]">{weekdayLong(date, locale)}</span>
          </span>
        </div>
        <WeekStrip date={date} locale={locale} />
      </div>
      <div aria-hidden="true" className="mt-4 border-t-[1.5px] border-dashed border-dash" />
    </>
  );
}

/** @ 이야기의 주인공 줄: 앞의 @ 표시 + 칩들(넘치면 옆으로 넘기고 오른쪽 끝이 흐려진다). 칩의 커진 누르는 자리를 안 자르게 위아래 6px 여백 */
export function TagRow({ height, children }: { height: number; children: React.ReactNode }) {
  return (
    <div
      className="-mr-4 mt-[3px] -mb-[6px] flex shrink-0 items-center gap-2 overflow-x-auto overflow-y-hidden py-[6px] [-webkit-mask-image:linear-gradient(90deg,#000_88%,transparent)] [mask-image:linear-gradient(90deg,#000_88%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ height }}
    >
      <span aria-hidden="true" className="shrink-0 text-[22px] font-extrabold leading-none text-violet">
        @
      </span>
      {children}
    </div>
  );
}

/** 사람 칩: 얼굴 + 이름(+ 작은 표시) + 빼기 단추(onRemove가 있을 때만) */
export function TagChip({ tint, face, label, badge, remove }: { tint: string; face: React.ReactNode; label: string; badge?: React.ReactNode; remove?: { label: string; onClick: () => void } }) {
  return (
    <span className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full pl-1 ${remove ? "pr-1" : "pr-3.5"}`} style={{ background: tint }}>
      {face}
      <span className="text-[15px] font-bold leading-none">{label}</span>
      {badge}
      {remove ? (
        <button type="button" aria-label={remove.label} onClick={remove.onClick} className="relative grid h-[26px] w-[26px] place-items-center rounded-full before:absolute before:-inset-x-[6px] before:-inset-y-[9px]">
          <svg aria-hidden="true" viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="#6E6A86" strokeWidth="3" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ) : null}
    </span>
  );
}

/**
 * 본문 칸: 줄이 칸에서 시작해 글줄 높이 RULE마다 되풀이되니 글이 줄 위에 앉고, 글이 늘면 줄도 같이 늘어난다.
 * 속지 양 끝까지 닿게 안쪽 여백만큼 밖으로 펼친다
 */
export function RuledBody({ className = "", onClick, children }: { className?: string; onClick?: () => void; children: React.ReactNode }) {
  return (
    <div className={`relative -ml-10 -mr-4 mt-[7px] flex-1 pl-10 pr-[18px] ${className}`} style={ruledLines(RULE_AT)} onClick={onClick}>
      {children}
    </div>
  );
}
