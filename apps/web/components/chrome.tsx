import Link from "next/link";
import { BRAND, type Locale } from "@readme/core";
import type { T } from "@/lib/i18n";
import { Icon } from "./marks";

/** 위쪽 줄의 아이콘 단추(44×44, 아이콘은 안에 가운데) */
export const TOP_ICON_BTN = "grid h-11 w-11 shrink-0 place-items-center";

/**
 * 위쪽 줄: 뒤로(또는 닫기) 44px 단추 · 가운데 글(title은 16/700, 더 꾸밀 것은 center) · 오른쪽 자리(44px 아이콘 단추들).
 * 오른쪽에 넣는 단추는 TOP_ICON_BTN 클래스(44×44)를 쓰면 같은 크기다
 */
export function TopBar({ back, close, label, title, center, right }: { back?: string; close?: string; label: string; title?: string; center?: React.ReactNode; right?: React.ReactNode }) {
  const href = back ?? close;
  return (
    <div className="flex min-h-11 items-center pl-1.5 pr-2">
      {href ? (
        <Link href={href} prefetch={false} aria-label={label} className={TOP_ICON_BTN}>
          <Icon name={back ? "back" : "close"} size={back ? 24 : 22} strokeWidth={2} />
        </Link>
      ) : (
        <span className="w-11 shrink-0" />
      )}
      <div className="flex min-w-0 flex-1 items-center justify-center px-1">
        {center ?? (title ? <span className="truncate text-center text-[16px] font-bold tracking-[-0.03em]">{title}</span> : null)}
      </div>
      {right ?? <span className="w-11 shrink-0" />}
    </div>
  );
}

/** 로고 글자: '기억해' 뒤에 손그림 U(위에 점 둘). 읽어 줄 때는 이름 그대로(기억해유) */
const WORD = { ko: "기억해" } as const;

export function Wordmark({ size = 26, locale = "ko" }: { size?: number; locale?: Locale }) {
  return (
    // 손글씨체는 같은 크기에서 작게 보여 글자 크기를 조금 키운다
    <span className="wordmark inline-flex items-center leading-[39.6px]" style={{ fontSize: Math.round(size * 1.25 * 0.9 * 10) / 10 }}>
      <span className="sr-only">{BRAND[locale].name}</span>
      <span aria-hidden="true" className="inline-flex items-center">
        {WORD[locale]}
        <svg viewBox="0 0 26 34" aria-hidden="true" className="relative shrink-0" style={{ width: "0.78em", height: "1.03em", marginLeft: "0.06em", top: "-0.11em" }}>
          <circle cx="4.4" cy="3.6" r="2.4" fill="currentColor" />
          <circle cx="22.3" cy="3.6" r="2.4" fill="currentColor" />
          <path d="M4.2 10.6 C3.8 18.5 4.3 24 6.6 27.6 C8.6 30.6 11 31.8 13.4 31.8 C15.8 31.8 18.2 30.6 20.2 27.6 C22.5 24 22.9 18.5 22.5 10.2" fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" />
        </svg>
      </span>
    </span>
  );
}

/**
 * 아래 메뉴 아이콘(시안 A5-Home 그대로, 24px 격자). 지금 탭은 안쪽을 연보라(#EEEBFF)로 채우고 선을 조금 굵게(1.9) 그린다.
 * 챙길 날은 켜졌을 때만 달력 안에 작은 하트가 있다
 */
function NavIcon({ name, on }: { name: "home" | "people" | "me" | "privacy"; on: boolean }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill={on ? "#EEEBFF" : "none"}
      stroke="currentColor"
      strokeWidth={on ? 1.9 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "home" ? (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="4" />
          <path d="M3.5 10h17M8 3v4M16 3v4" fill="none" />
          {on ? <path d="M12 17.2l-2.2-2.1a1.3 1.3 0 0 1 2.2-1.3 1.3 1.3 0 0 1 2.2 1.3z" fill="currentColor" stroke="none" /> : null}
        </>
      ) : name === "people" ? (
        <>
          <circle cx="9" cy="8.5" r="3.5" />
          <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M15.5 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.8c2 .7 3.4 2.4 4 5.2" fill="none" />
        </>
      ) : name === "me" ? (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9 14.2c1.6 1.6 4.4 1.6 6 0" fill="none" />
          <circle cx="9.3" cy="10" r=".9" fill="currentColor" />
          <circle cx="14.7" cy="10" r=".9" fill="currentColor" />
        </>
      ) : (
        <>
          <path d="M4 7h9M18 7h2M4 17h3M12 17h8" fill="none" />
          <circle cx="15.5" cy="7" r="2.3" />
          <circle cx="9.5" cy="17" r="2.3" />
        </>
      )}
    </svg>
  );
}

/**
 * 아래 메뉴(시안 A5·M1): 흰 알약 판이 화면 바닥에서 안전 영역 + 14px 위, 좌우 12px 띄워 떠 있다(높이 70, 모서리 28, 칸 5개. 자리는 globals.css의 nav.app-tabbar).
 * 지금 탭은 보라 글자 + 안쪽을 연보라로 채운 아이콘. 가운데 메모 단추는 보라 56px 동그라미가 판 위로 솟고 바탕색 5px 테두리가 있다(메모 쓰기 화면에서는 #25233A).
 * 판 뒤에는 스크롤하는 내용을 바탕색으로 흐리는 띠(.app-tabbar-fade)가 깔린다.
 * voice: 가운데 메모 단추(메모 쓰기, /voice). AI 키가 있을 때만 화면이 aiConfigured()로 켠다(이 파일은 클라이언트에서도 불려서 서버 전용 모듈을 못 들인다).
 * voiceTo: 사람 화면이면 그 사람의 contactId — 메모 단추가 그 사람에게 적는 메모 쓰기(/voice?to=)로 간다.
 * memoOn: 지금 메모 쓰기 화면이면 가운데 단추가 어두운(#25233A) 켜진 모양
 */
export function TabBar({ active, t, voice = false, voiceTo = null, memoOn = false }: { active: "home" | "people" | "me" | "privacy" | null; t: T; voice?: boolean; voiceTo?: string | null; memoOn?: boolean }) {
  const tabs = [
    { key: "home", href: "/home", label: t("nav.home") },
    { key: "people", href: "/people", label: t("nav.people") },
    { key: "me", href: "/me", label: t("nav.me") },
    { key: "privacy", href: "/privacy", label: t("nav.privacy") },
  ] as const;
  const tab = (item: (typeof tabs)[number]) => {
    const on = item.key === active;
    return (
      <Link
        key={item.key}
        href={item.href}
        // 다른 탭 화면은 데이터까지 미리 받아 둔다(누르거나 좌우로 밀 때 빈 화면 없이 바로).
        // 지금 보고 있는 탭은 받지 않는다: 이미 떠 있는 화면을 서버가 한 번 더 그리는 낭비다(미리 받기 하나가 함수 한 번, 2026-11-21 CPU 한도)
        prefetch={!on}
        aria-current={on ? "page" : undefined}
        className={`flex flex-col items-center gap-[3px] whitespace-nowrap text-[11px] leading-[1.2] ${on ? "font-bold text-violet" : "font-semibold text-muted"}`}
      >
        <NavIcon name={item.key} on={on} />
        {item.label}
      </Link>
    );
  };
  const dark = "#25233A";
  const violet = "#5B4BD6";
  return (
    <>
      <div aria-hidden="true" data-tabbar-fade="" className="app-tabbar-fade" />
      <nav aria-label={t("nav.menu")} data-tabbar="" className={`app-tabbar grid items-center ${voice ? "grid-cols-5" : "grid-cols-4"}`}>
        {tabs.slice(0, 2).map(tab)}
        {voice ? (
          // 가운데 메모 단추: 누르면 메모 쓰기. 눌리는 느낌만 살짝
          <Link
            href={voiceTo ? `/voice?to=${voiceTo}` : "/voice"}
            prefetch={false}
            aria-label={t("nav.memo")}
            aria-current={memoOn ? "page" : undefined}
            className="flex justify-center"
          >
            <span
              className="grid h-14 w-14 place-items-center rounded-full transition-transform active:scale-95"
              style={{
                marginTop: -30,
                background: memoOn ? dark : violet,
                boxShadow: `0 8px 18px ${memoOn ? "rgba(37,35,58,0.30)" : "rgba(91,75,214,0.38)"}, 0 0 0 5px var(--color-bg)`,
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4.5" y="4" width="12.5" height="16.5" rx="2.5" />
                <path d="M7.5 2.5v3M11 2.5v3M14.5 2.5v3M7.5 10h6M7.5 13.5h4" />
                <path d="M19.5 9.5l-5.8 5.8-.7 2.6 2.6-.7 5.8-5.8z" fill={memoOn ? dark : violet} />
              </svg>
            </span>
          </Link>
        ) : null}
        {tabs.slice(2).map(tab)}
      </nav>
    </>
  );
}

/** 시작·로그인 화면 아래 약관 · 개인정보 처리방침 */
export function LegalLinks({ t }: { t: T }) {
  return (
    <p className="flex justify-center gap-x-3.5 pt-1 text-[12.6px] text-muted">
      <a href="/terms" className="flex min-h-11 items-center underline underline-offset-2">
        {t("legal.terms")}
      </a>
      <a href="/privacy-policy" className="flex min-h-11 items-center underline underline-offset-2">
        {t("legal.privacy")}
      </a>
      <Link href="/gifts" className="flex min-h-11 items-center underline underline-offset-2">
        선물 가이드
      </Link>
    </p>
  );
}

export function Notice({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "red" | "ok" }) {
  const color = tone === "red" ? "text-red" : tone === "ok" ? "text-ok" : "text-muted";
  return (
    <p role={tone === "red" ? "alert" : "status"} className={`text-[12.2px] leading-[1.5] ${color}`}>
      {children}
    </p>
  );
}
