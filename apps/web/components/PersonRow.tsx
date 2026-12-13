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
  /** 가장 가까운 챙길 날(생일·기념일, 홈과 같은 이름 "엄마 생일"·"엄마 칠순"). 없으면 null(soon은 위 soon과 같은 7일 안 규칙). 폴더 카드가 폴더에서 가장 가까운 날을 고르는 데 쓴다 */
  next: { title: string; badge: string; days: number; soon: boolean } | null;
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

/** 머리 줄 바로 아래 것(찾기 칸·스프링 노트)과 머리 사이 간격(px). 캐릭터가 이만큼 머리 줄 밖으로 내려와 그 윗선에 손을 얹는다 */
export const HEAD_GAP = 14;

/**
 * 사람들 화면 머리 줄 가운데 빈자리(왼쪽 제목·요약과 오른쪽 단추 사이)에서, 바로 아래 것(찾기 칸. 사람이 없으면 노트)의 윗선에 손을 얹고 빼꼼 내다보는 캐릭터.
 * 높이 0짜리 칸이라 자리를 따로 차지하지 않는다: 몸이 머리 줄과 겹쳐 있고, 제목·요약·단추는 칸 밖이라 가리지 않는다(칸이 몸보다 좁으면 손 얹은 아랫부분만 줄 아래 빈 틈으로 넘친다).
 * 장식이라 스크린리더에서 숨기고 눌리지도 않는다. 머리 줄 안에서(flex 자식) 쓴다
 */
export function HeaderPeek() {
  return (
    <div aria-hidden="true" className="pointer-events-none relative h-0 min-w-0 flex-1 self-end">
      {/* 손 얹은 선이 아래 것의 윗선에 닿도록: 그림 바닥은 선보다 4px쯤 아래(투명)라 그만큼 더 내린다 */}
      <div className="absolute right-1 z-[2]" style={{ bottom: -(HEAD_GAP + 4) }}>
        <Mascot pose={2} size={46} />
      </div>
    </div>
  );
}

/**
 * 사람들·폴더 화면의 스프링 노트 한 권(시안 P1): 바깥 여백 좌24·우16. 노트는 화면 바닥 가까이까지 길고(내용이 적어도), 길어지면 같이 늘어난다.
 * 아래 메뉴 뒤로 흘러 들어가므로 종이 안쪽 아래 여백은 메뉴 윗면 위 28px가 비도록(노트 바닥은 화면 바닥에서 36px 위) 마지막 줄이 가리지 않는다.
 * 사람들 화면의 캐릭터는 노트 위에 자리를 잡지 않고 머리 줄 빈자리에서 내다본다(HeaderPeek)
 * above: 이 노트 위에 있는 것들의 높이 합(상태바 제외, px). 노트 바닥이 화면 바닥 36px 위에 오도록 최소 높이를 잡는다.
 * top: 위 것과의 간격(px)
 */
export function ListNotebook({ children, above = 121, minHeight = 520, top = 20 }: { children: React.ReactNode; above?: number; minHeight?: number; top?: number }) {
  return (
    <div className="relative ml-6 mr-4 pb-9" style={{ marginTop: top }}>
      <Notebook
        ringsBottom={103}
        pageClassName="pt-2 pb-[calc(var(--nav-top)_-_8px)]"
        pageStyle={{ minHeight: `max(${minHeight}px, calc(100dvh - max(var(--sat), 11px) - ${above + top + 36}px))` }}
      >
        {children}
      </Notebook>
    </div>
  );
}
