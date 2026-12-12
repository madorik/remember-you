"use client";

import type { Locale, PartialCard, Section } from "@readme/core";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/marks";
import { Pill } from "@/components/ui";

// 편집기(여덟 가지)는 항목을 펼칠 때만 쓴다. 따로 받아 오고, 목록이 뜨면 바로 미리 받아 둬서 누를 때 기다리지 않게
const loadForm = () => import("@/components/editors/SectionForm").then((m) => ({ default: m.SectionForm }));
const SectionForm = lazy(loadForm);

/** 편집기를 받는 동안 자리(펼친 모양과 비슷한 높이, 글자 없음) */
function FormPlaceholder() {
  return (
    <div aria-hidden="true" className="flex min-h-[198px] flex-col gap-3 pt-1">
      <div className="h-12 rounded-2xl bg-violet-pale" />
      <div className="h-12 w-2/3 rounded-2xl bg-violet-pale" />
      <div className="h-12 w-1/2 rounded-2xl bg-violet-pale" />
    </div>
  );
}

export interface MyRow {
  section: Section;
  title: string;
  /** 제목 아래: 이 항목에서 무엇을 고르고 적을 수 있는지(적은 값은 보이지 않는다) */
  sub: string;
  /** 비어 있는 항목 옆의 작은 '물어보기' 링크(그 사람에게 이 항목을 물어보는 화면으로) */
  ask?: { href: string; label: string };
}

/**
 * 내 리드미 항목 목록(나·사람 정보 수정이 같이 쓴다). 누르면 화면을 옮기지 않고 그 항목 아래에 편집기를 펼친다(한 번에 하나).
 * 펼친 항목은 머리(주제와 설명)가 화면 위에 붙어 고치는 동안 계속 보인다. 고치면 바로 저장된다(저장 버튼 없음).
 * 펼친 항목은 주소(?open=)에도 적어 두어, 저장 후 다시 그려지거나 새로고침·뒤로가기를 해도 펼친 채로 있다.
 */
export function MyReadmeList({
  rows,
  card,
  locale,
  initialOpen = null,
  contactId,
  stickyTop = "var(--sat)",
  stickTo,
  plain = false,
}: {
  rows: MyRow[];
  card: PartialCard;
  locale: Locale;
  initialOpen?: Section | null;
  /** 있으면 그 사람 기록에 저장(사람 정보 수정 화면) */
  contactId?: string;
  /** 펼친 항목 머리가 붙을 위치(기본: 상태바 바로 아래) */
  stickyTop?: string;
  /** 저장 상태 줄이 붙을 아래 위치(기본: 하단 메뉴·키보드 바로 위) */
  stickTo?: string;
  /** 스프링 노트 안에 넣을 때: 바깥 흰 카드 틀 없이 목록만(노트가 종이다). 아니면 흰 카드 */
  plain?: boolean;
}) {
  const [open, setOpen] = useState<Section | null>(initialOpen);
  const items = useRef<Partial<Record<Section, HTMLLIElement | null>>>({});
  const first = useRef(true);

  // 편집기 조각을 한가할 때 미리 받아 둔다
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 400));
    idle(() => void loadForm());
  }, []);

  // 연 항목 머리를 화면 맨 위로(위에 펼쳐 있던 항목이 접힌 뒤 자리에서) + 주소에 적기
  useEffect(() => {
    const url = new URL(window.location.href);
    if (open) url.searchParams.set("open", open);
    else url.searchParams.delete("open");
    // 첫 인자는 null이어야 Next 라우터가 바뀐 주소를 안다(저장 후 다시 그릴 때 ?open=이 지워지지 않게)
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    if (open && !(first.current && !initialOpen)) items.current[open]?.scrollIntoView({ behavior: first.current ? "auto" : "smooth", block: "start" });
    first.current = false;
  }, [open, initialOpen]);

  const list = (
    <ul className={`flex flex-col ${plain ? "" : "px-4 py-1"}`}>
      {rows.map(({ section, title, sub, ask }) => {
        const isOpen = open === section;
        return (
          <li
            key={section}
            ref={(el) => {
              items.current[section] = el;
            }}
            className="border-b border-line last:border-b-0"
            style={{ scrollMarginTop: stickyTop }}
          >
            {/* 머리 줄: 펼치는 단추 + (비어 있으면) 그 항목만 물어보는 작은 알약. 알약은 단추 안에 넣지 못하니 줄 오른쪽에 겹쳐 놓고 단추가 그 자리를 비운다 */}
            <div className={`relative ${isOpen ? "sticky z-20 bg-white" : ""}`} style={isOpen ? { top: stickyTop } : undefined}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`edit-${section}`}
                onClick={() => setOpen(isOpen ? null : section)}
                className={`flex min-h-[60px] w-full items-center gap-2.5 py-2 text-left ${ask ? "pr-[112px]" : "pr-6"}`}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={`text-base font-bold leading-[1.25] tracking-[-0.02em] ${section === "safety" ? "text-red" : ""}`}>{title}</span>
                  <span className="text-[12.5px] font-medium leading-[1.35] text-subtle">{sub}</span>
                </span>
                <Icon name="chevron" size={15} strokeWidth={2.2} className={`absolute right-0.5 shrink-0 text-faint ${isOpen ? "-rotate-90" : ""}`} />
              </button>
              {ask ? (
                <Pill
                  href={ask.href}
                  tone="soft"
                  size="sm"
                  className="absolute right-7 top-1/2 -translate-y-1/2 !px-2.5 !text-[12.5px] before:absolute before:-inset-x-1 before:-inset-y-1 before:content-['']"
                  icon={
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                      <rect x="3" y="6" width="18" height="13" rx="3" />
                      <path d="M3.8 7.5l8.2 6 8.2-6" />
                    </svg>
                  }
                >
                  {ask.label}
                </Pill>
              ) : null}
            </div>
            {isOpen ? (
              <div id={`edit-${section}`} className="pb-3 pt-2">
                <Suspense fallback={<FormPlaceholder />}>
                  <SectionForm section={section} initial={card[section] ?? null} locale={locale} contactId={contactId} inline autoSave stickTo={stickTo} />
                </Suspense>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
  if (plain) return list;
  return <div className="relative mx-4 mt-6 rounded-3xl bg-white shadow-card">{list}</div>;
}
