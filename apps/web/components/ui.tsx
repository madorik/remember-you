import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes, ReactNode } from "react";
import Link from "@/components/AppLink";

// 새 디자인(2026-12-12)의 자주 쓰는 조각: 보라 카드 · 알약 단추 · 스위치. 서버·클라이언트 어디서나 쓴다(훅 없음).
// 스프링 노트는 components/Binder.tsx의 Notebook, 위쪽 줄은 components/chrome.tsx의 TopBar, 시트는 components/Sheet.tsx.

/**
 * 보라 카드(홈·선물 머리): 보라(#5B4BD6) 바탕 · 모서리 28 · 보라 그림자 · 흰 글자. 오른쪽 위에 연보라 큰 동그라미(달)와 아래쪽의 짙은 동그라미가 깔리고,
 * 그 위 오른쪽 위에 캐릭터(mascot 자리: 예 `<Mascot pose={2} size={110} />`)가 얹힌다. children은 카드 안쪽(왼쪽)에 쌓인다.
 * 안쪽 여백은 위 20·옆 20·아래 18(padding 클래스로 바꿀 수 있다). 시안 A5-Home의 큰 카드
 */
export function VioletCard({
  children,
  mascot,
  moon = true,
  bubble = true,
  mascotClassName = "right-[10px] top-[14px]",
  className = "",
  as: Tag = "section",
  ...rest
}: {
  children: ReactNode;
  /** 오른쪽 위 캐릭터(없으면 달만) */
  mascot?: ReactNode;
  /** 연보라 큰 동그라미(달) */
  moon?: boolean;
  /** 아래쪽 짙은 보라 동그라미 */
  bubble?: boolean;
  /** 캐릭터 자리(absolute의 위치 클래스) */
  mascotClassName?: string;
  className?: string;
  as?: "section" | "div" | "article";
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">) {
  return (
    <Tag {...rest} className={`relative overflow-hidden rounded-[28px] bg-violet px-5 pb-[18px] pt-5 shadow-violet ${className}`}>
      {moon ? <span aria-hidden="true" className="absolute -right-[26px] -top-9 h-[180px] w-[180px] rounded-full bg-[#EEEAFF]" /> : null}
      {bubble ? <span aria-hidden="true" className="absolute right-10 top-[136px] h-[120px] w-[120px] rounded-full bg-[#6455DE]" /> : null}
      {mascot ? (
        <div aria-hidden="true" className={`pointer-events-none absolute ${mascotClassName}`}>
          {mascot}
        </div>
      ) : null}
      <div className="relative">{children}</div>
    </Tag>
  );
}

type PillTone = "primary" | "soft" | "white" | "glass";

const PILL_TONE: Record<PillTone, string> = {
  // 주 동작: 보라 바탕 흰 글자
  primary: "bg-violet text-white",
  // 보조: 연보라 바탕 진한 보라 글자
  soft: "bg-violet-soft text-violet-ink",
  // 보라 카드 위의 주 동작: 흰 바탕 진한 보라 글자
  white: "bg-white text-violet-ink",
  // 보라 카드 위의 보조: 반투명 흰 바탕 흰 글자
  glass: "bg-white/[0.16] text-white",
};

/**
 * 알약 단추(높이 md 38 · sm 34, 모서리 가득, 글자 700). href를 주면 링크(앱 안 화면, 미리 받기 없음), 아니면 button(type 기본 button).
 * tone: primary(보라) · soft(연보라) · white·glass(보라 카드 위). icon은 글자 앞의 작은 그림(17px 안팎의 svg).
 * 가로를 꽉 채우지 않고 글자만큼 자리를 차지한다(inline-flex)
 */
export function Pill({
  tone = "primary",
  size = "md",
  icon,
  className = "",
  children,
  ...rest
}: ({ href: ComponentProps<typeof Link>["href"] } & Omit<ComponentProps<typeof Link>, "href" | "className" | "children"> | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)) & {
  tone?: PillTone;
  size?: "md" | "sm";
  icon?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const cls = `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-bold transition-transform active:scale-[0.97] disabled:opacity-50 ${
    size === "sm" ? "h-[34px] px-3 text-[13px]" : "h-[38px] px-3.5 text-[14px]"
  } ${PILL_TONE[tone]} ${className}`;
  const body = (
    <>
      {icon}
      {children}
    </>
  );
  if ("href" in rest && rest.href !== undefined) {
    return (
      <Link {...(rest as ComponentProps<typeof Link>)} className={cls}>
        {body}
      </Link>
    );
  }
  const { href: _href, ...button } = rest as ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
  void _href;
  return (
    <button type="button" {...button} className={cls}>
      {body}
    </button>
  );
}

/** 스위치 모양(누르는 건 감싼 button이 한다): 48×28 알약, 켜짐 보라 · 꺼짐 #DCD8EE, 흰 손잡이 22 */
export function SwitchLook({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`relative block h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-violet" : "bg-[#DCD8EE]"}`}>
      <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-[0_1px_3px_rgba(37,35,58,0.18)] transition-[left] ${on ? "left-[23px]" : "left-[3px]"}`} />
    </span>
  );
}

/**
 * 켜고 끄는 스위치 단추(role="switch"): 눌리는 칸은 48×44로 넉넉하게. 폼 안에서 쓰면 type="submit"으로 바꿔 쓴다.
 * label은 스크린리더가 읽는 이름(필수)
 */
export function Switch({
  checked,
  label,
  className = "",
  ...rest
}: {
  checked: boolean;
  label: string;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "role" | "aria-checked" | "aria-label">) {
  return (
    <button type="button" {...rest} role="switch" aria-checked={checked} aria-label={label} className={`flex h-11 w-12 shrink-0 items-center justify-center disabled:opacity-40 ${className}`}>
      <SwitchLook on={checked} />
    </button>
  );
}
