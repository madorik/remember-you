import { translate } from "@readme/core";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Wordmark } from "@/components/chrome";
import { GiftLinkTabs } from "@/components/GiftLinkTabs";
import { PAGE_DISCLOSURE, PicksDisclosure } from "@/components/GiftPicksView";
import { Icon } from "@/components/marks";
import { Mascot } from "@/components/Mascot";
import { Pill, VioletCard } from "@/components/ui";
import { CATALOG_BY_ID, PRICE_BANDS, type CatalogGift } from "@/lib/gift-catalog";
import { readGiftCard } from "@/lib/gifts";
import { ogMetadata } from "@/lib/og";
import { isBot, track } from "@/lib/track";

// 가족과 같이 준비: 선물 힌트 화면에서 고른 선물을 가격대별로 보여 주는 카드(로그인 없이 연다).
// 주소는 짧은 id(gift_cards) 또는 예전 긴 서명 토큰. 담긴 것은 부르는 말·날·선물 id뿐이고, 사진·상품명·쿠팡 링크는 목록에서 찾는다. ?b=가격대 로 처음 가격대를 고른다

const card = cache(async (token: string) => {
  const c = await readGiftCard(token);
  if (!c) return null;
  const items = c.ids.map((id) => CATALOG_BY_ID.get(id)).filter((x): x is CatalogGift => !!x);
  const bands = PRICE_BANDS.map((band) => ({ band, items: items.filter((x) => x.band === band) })).filter((b) => b.items.length);
  return { ...c, bands };
});

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const c = await card(token);
  if (!c) return {};
  const meta = ogMetadata(c.locale, translate(c.locale, "picks.cardTitle", { name: c.name }), [c.event, translate(c.locale, "picks.cardDesc")].filter(Boolean).join(" · "));
  // 미리보기 이미지는 같은 폴더의 opengraph-image(상품 사진 모음)
  const image = { url: `/g/${token}/opengraph-image`, width: 1200, height: 630, alt: translate(c.locale, "picks.cardTitle", { name: c.name }) };
  return { ...meta, openGraph: { ...meta.openGraph, images: [image] }, twitter: { ...meta.twitter, images: [image.url] } };
}

export default async function GiftCardPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ b?: string }> }) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const c = await card(token);
  if (!c || !c.bands.length) notFound();
  if (!isBot((await headers()).get("user-agent"))) track("card_open", { source: "card" });
  const t = (k: Parameters<typeof translate>[1], v?: Record<string, string>) => translate(c.locale, k, v);
  // 제목은 쉼표에서 두 줄로(쉼표 뒤에 이어지는 말이 없으면 한 줄)
  const full = t("picks.cardTitle", { name: c.name });
  const cut = full.indexOf(", ");
  const title = cut > 0 ? [full.slice(0, cut + 1), full.slice(cut + 2)] : [full];
  const initial = c.bands.some((b) => b.band === sp.b) ? sp.b! : c.bands[0]!.band;
  return (
    <main className="screen">
      <div className="flex min-h-12 items-center px-5">
        <Link href="/" aria-label={t("app.name")}>
          <Wordmark size={24} locale={c.locale} />
        </Link>
      </div>
      {/* 쿠팡 파트너스 대가성 고지: 위 막대 바로 아래, 제목 카드보다 먼저(맨 위) */}
      <PicksDisclosure text={PAGE_DISCLOSURE} className="mx-4 mt-2" />
      <VioletCard className="mx-4 mt-3" bubble={false} mascot={<Mascot pose={11} size={104} />} mascotClassName="right-[6px] top-[8px]">
        <h1 className="mt-1 max-w-[188px] text-[24px] font-extrabold leading-[1.3] tracking-[-0.045em] text-white">
          {title.map((line, i) => (
            <span key={i}>
              {i ? <br /> : null}
              {line}
            </span>
          ))}
        </h1>
        {/* 달(연보라 동그라미) 왼쪽에서 줄을 바꾼다: 달은 카드 오른쪽 끝에서 154px 안쪽부터라(폭 358이면 x 204) 글이 그 안으로 들어가면 흰 글자가 안 보인다. 폭 358에서 176, 좁은 화면에서는 그만큼 더 좁게 */}
        {c.event ? <p className="mt-2.5 max-w-[min(176px,calc(100%-142px))] text-balance text-[13px] font-semibold leading-[1.45] text-white/85">{c.event}</p> : null}
      </VioletCard>
      <GiftLinkTabs
        look="paper"
        initial={initial}
        source="card"
        label={t("picks.bands")}
        bands={c.bands.map((b) => ({
          band: b.band,
          label: t(`picks.band.${b.band}` as "picks.band.1"),
          items: b.items.map((x) => ({ id: x.id, title: x.q, reason: "", name: x.name, url: x.url, image: x.image })),
        }))}
      />
      <div className="mt-auto flex justify-center px-4 pt-6">
        <Pill href="/" icon={<Icon name="chevron" size={17} strokeWidth={2.2} />} className="!px-5">
          {t("picks.cardOpen")}
        </Pill>
      </div>
      <div className="page-end" />
    </main>
  );
}
