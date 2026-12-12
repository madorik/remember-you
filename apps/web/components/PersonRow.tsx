import type { AvatarConfig } from "@readme/core";
import { Avatar } from "./Avatar";
import { Notebook } from "./Binder";
import { Mascot } from "./Mascot";

// 사람 목록 한 줄(서버 목록과 고르기 화면이 같이 쓴다)과 사람들·폴더 화면의 스프링 노트 틀. 서버 전용 모듈을 들이지 않는다

/** 사람 목록 한 줄에 보일 것(서버에서 만들어 화면 컴포넌트에 넘긴다) */
export interface PersonRow {
  contactId: string;
  /** 그 사람 이름(앱 사용자와 이어지지 않은 사람은 내가 적은 말) */
  name: string;
  /** 내가 붙인 태그(부르는 말). 이름과 같거나 없으면 "" */
  tag: string;
  sub: string;
  avatar: AvatarConfig | null;
  /** 다음 생일 "11.21" */
  date: string;
  /** "7일 남음" 또는 "음력 10월 13일" */
  dateSub: string;
  /** 음력 생일이고 7일보다 먼 때만 "음력 10월 13일", 아니면 "" */
  lunar: string;
  /** 오른쪽 알약 글자: 오늘이면 "오늘", 아니면 "D-6". 다음 생일이 없으면 "" */
  badge: string;
  /** 7일 안이면 보라 알약, 아니면 연초록 */
  soon: boolean;
  /** 들어 있는 폴더(여러 개) */
  folderIds: string[];
  /** 즐겨찾기(맨 위에 고정) */
  favorite: boolean;
  /** 아직 아무것도 적지 않은 사람이면 '비어 있음', 아니면 "" */
  blankTag: string;
}

/** 작은 연보라 태그 글(부르는 말 같은 것) */
export function TagChip({ children, large = false }: { children: React.ReactNode; large?: boolean }) {
  return (
    <span className={`max-w-[9em] shrink-0 truncate rounded-md bg-violet-pale font-bold text-violet-ink ${large ? "px-2 py-[3px] text-[12.5px]" : "px-1.5 py-px text-[11.5px]"}`}>
      {children}
    </span>
  );
}

/** 목록 줄 사이 1px 연보라 줄(시안 #ECE8FB) */
export const ROW_LINE = "border-b border-line";

/**
 * 한 줄의 가운데·오른쪽(링크와 고르기 칸이 같이 쓴다, 시안 P1): 얼굴 38 · 이름 16/700 + 밑줄 12.5/500(부르는 말 · 든 폴더 · 다음 생일) · 오른쪽 D-day 알약.
 * 얼굴은 이름이 같은 줄에 있어 스크린리더에서 숨긴다(avatarLabel은 부르는 쪽 호환용으로 받기만 한다).
 * hideHeart: 즐겨찾기 구역 안에서는 구역 제목의 하트가 이미 알려 주니 줄의 하트를 뺀다
 */
export function RowBody({ row, hideHeart = false }: { row: PersonRow; avatarLabel?: string; hideHeart?: boolean }) {
  const date = row.date ? (row.lunar ? `${row.date} (${row.lunar})` : row.date) : "";
  const subText = [row.tag, row.sub, date].filter(Boolean).join(" · ");
  return (
    <>
      <Avatar config={row.avatar} size={38} label={row.name} decorative />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-[16px] font-bold leading-[1.3]">{row.name}</span>
          {row.favorite && !hideHeart ? (
            <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="#E8627C" className="shrink-0">
              <path d="M12 21s-8-4.9-8-11a4.6 4.6 0 0 1 8-3.1A4.6 4.6 0 0 1 20 10c0 6.1-8 11-8 11z" />
            </svg>
          ) : null}
        </span>
        {subText || row.blankTag ? (
          <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium leading-[1.3] text-subtle">
            {row.blankTag ? <span className="shrink-0 rounded-md bg-violet-pale px-1.5 text-[11.5px] font-bold leading-[1.5] text-violet-ink">{row.blankTag}</span> : null}
            {subText ? <span className="truncate">{subText}</span> : null}
          </span>
        ) : null}
      </span>
      {row.badge ? (
        <span className={`inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-xl px-[9px] text-[12px] font-extrabold ${row.soon ? "bg-violet text-white" : "bg-chip-green text-ok"}`}>
          {row.badge}
        </span>
      ) : null}
    </>
  );
}

/**
 * 사람들·폴더 화면의 스프링 노트 한 권(시안 P1): 바깥 여백 좌24·우16, 위에 캐릭터가 고개를 내민다(mascot).
 * 노트는 화면 바닥 가까이까지 길고(내용이 적어도), 길어지면 같이 늘어난다. 아래 메뉴 뒤로 흘러 들어가므로
 * 종이 안쪽 아래 여백은 메뉴 윗면 위 28px가 비도록(노트 바닥은 화면 바닥에서 36px 위) 마지막 줄이 가리지 않는다.
 * above: 이 노트 위에 있는 것들의 높이 합(상태바 제외, px). 노트 바닥이 화면 바닥 36px 위에 오도록 최소 높이를 잡는다.
 * roomy: 위에 찾기 칸이 없어 캐릭터가 머리 줄에 닿을 때(사람이 아직 없는 화면) 위 여백을 12px 더
 */
export function ListNotebook({ children, mascot = true, above = 121, minHeight = 520, roomy = false }: { children: React.ReactNode; mascot?: boolean; above?: number; minHeight?: number; roomy?: boolean }) {
  return (
    <div className={`relative ml-6 mr-4 pb-9 ${mascot ? (roomy ? "mt-[52px]" : "mt-10") : "mt-5"}`}>
      {mascot ? (
        <div aria-hidden="true" className="pointer-events-none absolute right-[18px] top-[-48px] z-[2]">
          <Mascot pose={2} size={52} />
        </div>
      ) : null}
      <Notebook
        ringsBottom={103}
        pageClassName="pt-2 pb-[calc(var(--nav-top)_-_8px)]"
        pageStyle={{ minHeight: `max(${minHeight}px, calc(100dvh - max(var(--sat), 11px) - ${above + (mascot ? (roomy ? 52 : 40) : 20) + 36}px))` }}
      >
        {children}
      </Notebook>
    </div>
  );
}
