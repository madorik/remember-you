import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/chrome";
import { PAGE_DISCLOSURE, PicksDisclosure } from "@/components/GiftPicksView";
import { JsonLd } from "@/components/JsonLd";
import { Icon } from "@/components/marks";
import { StoreLink } from "@/components/StoreLink";
import { Pill } from "@/components/ui";
import { GUIDES, GUIDES_PUBLISHED, GUIDES_UPDATED, guidePicks } from "@/lib/guides";
import { publicMetadata } from "@/lib/og";
import { breadcrumbLd, publisherLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { playPublic } from "@/lib/store";

// 공개 선물 가이드 모음(검색·AI 답변용): 누구에게(부모님·연인·친구·동료)·무엇을 좋아하는 분께(등산·골프·캠핑·커피) 가이드로 이어진다

const TITLE = "선물 추천 가이드 · 받는 사람별, 금액대별";
const DESCRIPTION = "부모님·연인·친구·직장 동료, 등산·골프·캠핑·커피를 좋아하는 분께 어울리는 선물을 1만원대부터 10만원 이상까지 나눠 담았어요.";

// 한국어 하나뿐인 공개 글이라 빌드 때 한 번 그려 CDN에 둔다. 루트 레이아웃이 요청 헤더를 읽어서 그냥 두면 요청마다 새로 그려지므로,
// force-static으로 그 값을 빈 값으로 읽게 한다(이 화면은 로그인 상태와 상관없다)
export const dynamic = "force-static";

export const metadata: Metadata = publicMetadata({
  title: `${TITLE} | 기억해유 앱`,
  description: DESCRIPTION,
  path: "/gifts",
  keywords: ["가격대별 선물 추천", "선물 추천", "부모님 선물", "생일 선물", "기념일 선물", "5만원대 선물", "기억해유 앱"],
});

// 카드마다 돌아가며 칠하는 사진 바탕색(연보라 · 사람 색 연한 칩 네 가지)
const TILES = ["#EEEBFF", "#FFE6EE", "#FFF3CF", "#E3F6EA", "#E3EEFF", "#FFE6EE", "#E3F6EA", "#FFF3CF"];

export default function Gifts() {
  const cards = GUIDES.map((g) => ({ g, cover: guidePicks(g).flatMap((b) => b.items).find((x) => x.image) }));
  return (
    <main className="screen" lang="ko">
      <JsonLd
        data={[
          breadcrumbLd([
            ["기억해유 앱", "/"],
            ["선물 가이드", "/gifts"],
          ]),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: TITLE,
            description: DESCRIPTION,
            url: absoluteUrl("/gifts"),
            inLanguage: "ko",
            datePublished: GUIDES_PUBLISHED,
            dateModified: GUIDES_UPDATED,
            publisher: publisherLd(),
            hasPart: GUIDES.map((g) => ({ "@type": "WebPage", name: g.title, url: absoluteUrl(`/gifts/${g.slug}`) })),
          },
        ]}
      />
      <div className="flex min-h-12 items-center px-5">
        <Link href="/">
          <Wordmark size={24} locale="ko" />
        </Link>
      </div>
      {/* 쿠팡 파트너스 대가성 고지: 위 막대 바로 아래, 제목(H1)보다 먼저(맨 위) */}
      <PicksDisclosure text={PAGE_DISCLOSURE} className="mx-4 mt-2" />
      <header className="relative px-5 pt-5">
        <h1 className="text-[28px] leading-[1.2] tracking-[-0.045em]">
          <span className="hl">마음 전할 선물</span>, 금액대별로 골라 봤어요
        </h1>
        <p className="pt-3 text-[14px] font-medium leading-[1.6] text-muted">{DESCRIPTION}</p>
      </header>
      <ul aria-label="선물 가이드 목록" className="relative grid grid-cols-2 gap-3 px-4 pt-6">
        {cards.map(({ g, cover }, i) => (
          <li key={g.slug} className="flex">
            <Link href={`/gifts/${g.slug}`} className="card relative flex w-full flex-col gap-2.5 p-3 active:bg-violet-pale">
              <span aria-hidden="true" className="block aspect-square overflow-hidden rounded-2xl" style={{ background: TILES[i % TILES.length] }}>
                {cover?.image ? (
                  // 첫 줄 카드는 첫 화면의 가장 큰 그림(LCP)이라 lazy로 두지 않는다: 앞 네 장은 바로 받고, 앞 두 장은 먼저 받는다
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover.image} alt="" width={300} height={300} loading={i < 4 ? "eager" : "lazy"} fetchPriority={i < 2 ? "high" : "auto"} decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                ) : null}
              </span>
              <span className="px-0.5 text-[16px] font-extrabold leading-[1.3] tracking-[-0.035em]">{g.who} 선물</span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="card relative mx-4 mt-8 flex flex-col gap-2 px-5 pb-5 pt-5">
        <h2 className="text-[17px] leading-[1.3] tracking-[-0.035em]">그 사람에게 꼭 맞는 선물은</h2>
        <p className="text-[14px] font-medium leading-[1.6] text-muted">기억해유 앱에 가까운 사람의 취향·사이즈·챙길 날을 적어 두면, 그 사람에게 맞춘 선물을 가격대별로 골라 드려요.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Pill href="/" icon={<Icon name="chevron" size={17} strokeWidth={2.2} />} className="!px-5">
            기억해유 시작하기
          </Pill>
          <StoreLink from="seo_gifts" playPublic={playPublic()} />
        </div>
      </section>
      <div className="page-end" />
    </main>
  );
}
