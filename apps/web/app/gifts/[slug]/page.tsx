import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Wordmark } from "@/components/chrome";
import { FaqList } from "@/components/Faq";
import { PAGE_DISCLOSURE, PicksDisclosure } from "@/components/GiftPicksView";
import { GuideList } from "@/components/GuideList";
import { JsonLd } from "@/components/JsonLd";
import { Icon } from "@/components/marks";
import { StoreLink } from "@/components/StoreLink";
import { Pill } from "@/components/ui";
import { BAND_NAME, GUIDE_BY_SLUG, GUIDES, GUIDES_PUBLISHED, GUIDES_UPDATED, bandFaq, guidePicks, koDate } from "@/lib/guides";
import { publicMetadata } from "@/lib/og";
import { articleImage, breadcrumbLd, faqLd, publisherLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { playPublic } from "@/lib/store";

// 공개 선물 가이드(검색·AI 답변용): 먼저 답하는 몇 문장 → 가격대별 선물 다섯 → 묻고 답하기 → 기억해유로 이어 가기.
// 구조화 데이터: 글(Article, 작성·수정일)·상품 목록(ItemList)·묻고 답하기(FAQPage)·위치(BreadcrumbList)

// 빌드 때 한 번 그려 CDN에 둔다(generateStaticParams). 루트 레이아웃이 쿠키·헤더를 읽어서 그냥 두면 요청마다 새로 그려지므로 force-static으로 빈 값으로 읽게 한다
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = GUIDE_BY_SLUG.get((await params).slug);
  if (!g) return {};
  return publicMetadata({
    title: `${g.title} | 기억해유 앱`,
    description: g.description,
    path: `/gifts/${g.slug}`,
    keywords: [`${g.who} 선물`, `${g.who} 선물 추천`, ...Object.values(BAND_NAME).map((b) => `${g.who} 선물 ${b}`)],
    article: { published: GUIDES_PUBLISHED, modified: GUIDES_UPDATED },
  });
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = GUIDE_BY_SLUG.get((await params).slug);
  if (!g) notFound();
  const picks = guidePicks(g);
  const faq = [...g.faq, ...bandFaq(g, picks)];
  const url = absoluteUrl(`/gifts/${g.slug}`);
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  // 제목은 쉼표 앞 첫 마디에 형광펜(없으면 통째로)
  const comma = g.title.indexOf(", ");
  const title = comma > 0 ? { head: g.title.slice(0, comma + 1), rest: g.title.slice(comma + 2) } : { head: g.title, rest: "" };
  return (
    <main className="screen" lang="ko">
      <JsonLd
        data={[
          breadcrumbLd([
            ["기억해유 앱", "/"],
            ["선물 가이드", "/gifts"],
            [`${g.who} 선물`, `/gifts/${g.slug}`],
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: g.title,
            description: g.description,
            inLanguage: "ko",
            mainEntityOfPage: url,
            image: articleImage(),
            datePublished: GUIDES_PUBLISHED,
            dateModified: GUIDES_UPDATED,
            author: publisherLd(),
            publisher: publisherLd(),
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: g.title,
            url,
            itemListElement: picks.flatMap((b) => b.items).map((x, i) => ({ "@type": "ListItem", position: i + 1, name: `${x.q} (${BAND_NAME[x.band]})`, url: x.url, ...(x.image ? { image: x.image } : {}) })),
          },
          faqLd(faq),
        ]}
      />
      <nav aria-label="위치" className="flex min-h-12 items-center gap-1.5 px-5 text-[13px] font-semibold text-muted">
        <Link href="/">
          <Wordmark size={24} locale="ko" />
        </Link>
        <span aria-hidden="true">›</span>
        <Link href="/gifts" className="flex min-h-11 items-center">
          선물 가이드
        </Link>
      </nav>
      {/* 쿠팡 파트너스 대가성 고지: 위 막대 바로 아래, 제목(H1)보다 먼저(맨 위) */}
      <PicksDisclosure text={PAGE_DISCLOSURE} className="mx-4 mt-2" />
      <article className="flex flex-col">
        <header className="relative px-5 pt-5">
          <h1 className="text-[28px] leading-[1.2] tracking-[-0.045em]">
            {title.rest ? (
              <>
                <span className="hl">{title.head}</span> <br />
                {title.rest}
              </>
            ) : (
              <span className="hl">{g.title}</span>
            )}
          </h1>
          <p className="mt-3 text-[12.5px] font-medium text-subtle">
            <time dateTime={GUIDES_UPDATED}>{koDate(GUIDES_UPDATED)} 업데이트</time>
          </p>
          <p className="mt-4 rounded-[20px] bg-violet-wash px-4 py-3.5 text-[14px] font-medium leading-[1.6] text-ink-2">{g.answer}</p>
        </header>
        <div className="px-4 pt-9">
          <GuideList bands={picks.map((b) => ({ band: b.band, title: `${BAND_NAME[b.band]} ${g.who} 선물`, items: b.items.map((x) => ({ id: x.id, title: x.q, name: x.name, url: x.url, image: x.image })) }))} />
        </div>
        <FaqList id="faq" title="자주 묻는 질문" items={faq} />
        <section className="card relative mx-4 mt-10 flex flex-col gap-2 px-5 pb-5 pt-5">
          <h2 className="text-[17px] leading-[1.3] tracking-[-0.035em]">{g.who}의 취향을 알면 더 꼭 맞아요</h2>
          <p className="text-[14px] font-medium leading-[1.6] text-muted">기억해유 앱에 {g.who}의 취향·사이즈·챙길 날을 적어 두면, 그 사람에게 맞춘 선물을 가격대별로 골라 드려요. 가족과 카드로 같이 고를 수도 있어요.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Pill href="/" icon={<Icon name="chevron" size={17} strokeWidth={2.2} />} className="!px-5">
              기억해유 시작하기
            </Pill>
            <StoreLink from="seo_guide" playPublic={playPublic()} />
          </div>
        </section>
        {g.related ? (
          <Link href={g.related.href} className="card relative mx-4 mt-4 flex flex-col gap-1 px-5 py-4 active:bg-violet-pale">
            <span className="text-[15px] font-extrabold leading-[1.35] tracking-[-0.03em]">{g.related.title}</span>
            <span className="text-[13.5px] font-medium leading-[1.55] text-muted">{g.related.text}</span>
          </Link>
        ) : null}
        <nav aria-label="다른 선물 가이드" className="flex flex-col gap-3 px-4 pt-9">
          <h2 className="ml-1 text-[17px] tracking-[-0.035em]">다른 선물 가이드</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((x) => (
              <Link key={x.slug} href={`/gifts/${x.slug}`} className="chip">
                {x.who} 선물
              </Link>
            ))}
          </div>
        </nav>
      </article>
      <div className="page-end" />
    </main>
  );
}
