import type { Locale } from "@readme/core";
import Link from "@/components/AppLink";
import { use } from "react";
import { BasisTags, GiftLinkTabs } from "@/components/GiftLinkTabs";
import { Icon } from "@/components/marks";
import type { GiftPickData, GiftPicksData } from "@/lib/pages/gift-picks.data";
import { makeT, type T } from "@/lib/t";

// 이런 선물은 어때요: 이 사람 기록 전체와 메모로 고른 선물. 쿠팡 API 키가 있으면 찾을 말마다 '왜'(이유)와 쿠팡 상품 줄,
// 없으면(파트너스 최종 승인 전) 가격대 칩 + 미리 만든 파트너스 링크 목록에서 고른 것. 누르면 쿠팡(파트너스 링크)으로 간다.
// 화면은 Suspense로 감싸 먼저 그리고, 이 부분만 나중에 채운다(처음엔 AI·쿠팡을 부르느라 몇 초 걸린다).
// 고르기는 서버(lib/pages/gift-picks)가 하고 여기는 그리기만(서버 전용 모듈을 들이지 않는다)

const SCROLLER = "flex snap-x gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** 상품 방식(쿠팡 API 키가 있을 때): 찾을 말 하나 + 까닭 + 쿠팡 상품 줄. 시안 G2의 줄 모양(흰 카드 안 구분선) */
function Row({ pick, pad, t, priceOf }: { pick: GiftPickData; pad: string; t: T; priceOf: (n: number) => string }) {
  return (
    <div className="flex flex-col border-b border-line py-3.5 last:border-b-0">
      <div className={`flex items-start justify-between gap-3 pb-2.5 ${pad}`}>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[16px] font-bold leading-[1.3]">{pick.keyword}</span>
            {pick.basis?.length ? <BasisTags words={pick.basis} /> : null}
          </span>
          <span className="line-clamp-3 text-[13.5px] font-medium leading-[1.5] text-muted">{pick.reason}</span>
        </span>
        {pick.products.length ? (
          <a href={pick.more} target="_blank" rel="sponsored noopener noreferrer" aria-label={`${pick.keyword} ${t("picks.more")}`} className="-mr-1 flex min-h-11 shrink-0 items-center gap-0.5 whitespace-nowrap pl-2 text-[13px] font-bold text-violet">
            {t("picks.more")}
            <Icon name="chevron" size={14} strokeWidth={2.2} />
          </a>
        ) : null}
      </div>
      {pick.products.length ? (
        <ul className={`${SCROLLER} ${pad}`}>
          {pick.products.map((p) => (
            <li key={p.id} className="w-[104px] shrink-0 snap-start">
              <a href={p.url} target="_blank" rel="sponsored noopener noreferrer" className="flex flex-col">
                <span className="grid aspect-square place-items-center overflow-hidden rounded-2xl bg-white shadow-[inset_0_0_0_1.5px_#EEEBFA]">
                  {/* 쿠팡 이미지 주소를 그대로(이미지 최적화 서버를 거치지 않게) */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-[88%] w-[88%] object-contain" />
                </span>
                <span className="mt-2 line-clamp-2 text-[12px] font-medium leading-[1.35] text-muted">{p.name}</span>
                <span className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
                  <span className="num text-[15px]">{priceOf(p.price)}</span>
                  {p.rocket ? <span className="text-[12px] font-bold text-sat">{t("picks.rocket")}</span> : null}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div className={pad}>
          <a href={pick.more} target="_blank" rel="sponsored noopener noreferrer" className="flex min-h-12 items-center justify-between gap-2 rounded-2xl bg-violet-wash px-4 text-[14px] font-bold">
            <span className="min-w-0 truncate">{pick.keyword}</span>
            <span className="flex shrink-0 items-center gap-1 text-[13px] text-violet-ink">
              {t("picks.coupang")}
              <Icon name="external" size={15} />
            </span>
          </a>
        </div>
      )}
    </div>
  );
}

/** 공개 글(선물 가이드·같이 고르기 카드)용 고지 문장. 앱 화면은 i18n picks.disclosure('이 화면은 …') */
export const PAGE_DISCLOSURE = "이 페이지는 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.";

/**
 * 쿠팡 파트너스 대가성 고지: 파트너스 링크가 나오는 모든 화면·페이지에서 이것 하나만 쓴다.
 * 쿠팡 규정: 맨 위(제목 위)에 두고, 본문보다 크거나 눈에 띄는 색으로 구분하고, '받을 수 있어요' 같은 조건 표현 없이 단정으로 쓴다.
 * 그래서 화면 맨 위(위 막대 바로 아래, 날짜 머리·제목·보라 카드·노트보다 먼저)에 한 번만 두고 아래에는 두지 않는다. className은 가로 여백(mx-4)·위 여백용
 */
export function PicksDisclosure({ text, className = "" }: { text: string; className?: string }) {
  return (
    <p data-disclosure="" className={`rounded-[14px] bg-violet-soft px-3.5 py-3 text-[13.5px] font-bold leading-[1.5] text-violet-ink ${className}`}>
      <span className="mr-2 inline-flex h-5 items-center rounded-full bg-violet px-2.5 align-[1px] text-[12px] font-extrabold leading-none text-white">광고</span>
      {text}
    </p>
  );
}

/** 이 사람에게 어울릴 선물(max: 찾을 말 몇 개까지). title이 없으면 제목 없이 줄만(여러 사람 화면) */
/** 다시 고르기로 넘어온 '지난번에 보인 것'(주소 ?skip=a,b,…). 목록 id만, 60개까지 */
export function parseSkip(v: string | undefined): string[] {
  return [...new Set((v ?? "").split(",").filter((x) => /^[a-z0-9-]{1,40}$/.test(x)))].slice(-60);
}

/**
 * 고른 선물 그리기(picks: lib/pages/gift-picks가 고른 것). title이 없으면 고른 까닭 없이(여러 사람 화면). 대가성 고지는 여기 없다: 화면 맨 위에서 PicksDisclosure로 한 번만 보인다.
 * picks가 Promise면(웹) 여기서 기다린다: 부모 Suspense가 먼저 빈 자리를 보이고 다 고르면 채운다.
 * again: 다시 고르기 주소의 앞부분(지금 화면 주소). 주면 오른쪽 위에 다시 고르기 단추(부모 section이 relative여야 한다)
 */
export function GiftPicksBody({ picks, locale, pad = "", title = true, again }: { picks: GiftPicksData | null | Promise<GiftPicksData | null>; locale: Locale; pad?: string; title?: boolean; again?: string }) {
  const data = picks instanceof Promise ? use(picks) : picks;
  const t = makeT(locale);
  if (!data) return null;
  if (data.kind === "links") {
    const { bands, initial, note, next, source } = data;
    return (
      <>
        {/* 오른쪽 위 다시 고르기(제목 줄 자리는 .picks-again-slot이 비워 둔다) */}
        {again ? (
          <Link
            href={`${again}${again.includes("?") ? "&" : "?"}skip=${next}#picks`}
            scroll={false}
            className="absolute right-0 top-0 flex h-8 items-center gap-1 px-1 text-[13.5px] font-bold text-violet before:absolute before:-inset-y-2 before:-inset-x-1 before:content-['']"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
            </svg>
            {t("picks.again")}
          </Link>
        ) : null}
        {/* 무엇을 보고 어떻게 골랐는지, 얘기하듯(노란 별 + 보조색 글) */}
        {title && note ? (
          <p data-note="" className={`mt-1.5 flex gap-1.5 text-[13px] font-medium leading-normal text-muted ${pad}`}>
            <span aria-hidden="true" className="pt-px">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFC23D" stroke="#C98A00" strokeWidth="1.4" strokeLinejoin="round">
                <path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
              </svg>
            </span>
            <span>{note}</span>
          </p>
        ) : null}
        <GiftLinkTabs
          pad={pad}
          initial={initial}
          source={source}
          label={t("picks.bands")}
          badges={{ pick: t("picks.badge.pick"), top: t("picks.badge.top"), see: t("picks.see") }}
          bands={bands.map((b) => ({ band: b.band, label: t(`picks.band.${b.band}` as "picks.band.1"), items: b.items }))}
        />
      </>
    );
  }
  const num = new Intl.NumberFormat("ko-KR");
  const priceOf = (n: number) => t("picks.price", { n: num.format(n) });
  return (
    <>
      {data.picks.map((pick) => (
        <Row key={pick.keyword} pick={pick} pad={pad} t={t} priceOf={priceOf} />
      ))}
    </>
  );
}
