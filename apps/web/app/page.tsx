import { APP_ID, BRAND, DEFAULT_LOCALE } from "@readme/core";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthButtons } from "@/components/AuthButtons";
import { Wordmark } from "@/components/chrome";
import { FaqList } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { HeroHeadline, LoginHero, StartLegal } from "@/components/LoginHero";
import { PROVIDERS } from "@/lib/auth";
import { getSession } from "@/lib/data";
import { demoEnabled } from "@/lib/demo-core";
import { StoreLink } from "@/components/StoreLink";
import { LANDING_UPDATED_ON, START_FAQ } from "@/lib/faq";
import { GUIDES } from "@/lib/guides";
import { makeT } from "@/lib/i18n";
import { publicMetadata } from "@/lib/og";
import { faqLd, organizationLd, ORG_ID } from "@/lib/seo";
import { absoluteUrl, safeNext } from "@/lib/site";
import { APP_STORE_URL, playPublic } from "@/lib/store";

// 시작 화면은 검색에 내보내는 첫 화면: 제목·설명·대표 주소와 구조화 데이터(서비스·앱·만든 곳·자주 묻는 질문).
// 키워드 우선순위(2026-12-12 소유자 결정): ① 기억해유 앱·소울메이트 컨닝페이퍼(브랜드는 늘 '기억해유 앱', 노래 '기억해요'와 겹쳐서) ② 생일·기념일 알림 앱 ③ 음력 생일 알림 ④ 사람별 취향·선물 기록 ⑤ 가격대별 선물 추천
// 화면 아래에는 자주 묻는 질문(접이식)과 음력 생일·선물 가이드 링크가 있다: 검색·AI가 읽을 글과 안쪽 길을 늘리려는 것. 앱 안(UA에 ReadmeApp)에서는 로그인 화면 하나로 두려고 그리지 않는다
const TITLE = "기억해유 앱 - 소울메이트 컨닝페이퍼 | 생일·기념일·음력 생일 알림";
const DESCRIPTION = "기억해유 앱은 가족·연인·친구의 생일·기념일(음력 포함)을 알려 주고, 취향·알레르기·사이즈를 적어 두었다가 가격대별 선물까지 골라 주는 무료 iPhone 앱이에요.";
/** 웹으로 들어온 사람에게 보이는 H1·소개(앱 안 로그인 화면은 예전 문구 그대로). *별표* 사이는 형광펜. H1은 '앱' 없이 '기억해유'(2026-12-13 소유자), 검색용 '기억해유 앱'은 제목·설명에 */
const WEB_HEADLINE = "기억해유\n*소울메이트 컨닝페이퍼*";
const WEB_LEAD = "생일·기념일·음력 생일 알림, 사람별 취향·선물 기록, 가격대별 선물 추천을 한 곳에서 챙겨 주는 iPhone 앱이에요.";

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: "/",
    keywords: ["기억해유 앱", "소울메이트 컨닝페이퍼", "생일 알림 앱", "기념일 알림 앱", "음력 생일 알림", "취향 기록", "선물 기록", "가격대별 선물 추천", "알레르기 기록", "사이즈 기록"],
  });
}

export default async function Start({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);
  // 세션 쿠키가 있고 ?next가 없으면 proxy가 먼저 /home으로 보낸다. 여기는 ?next가 있거나 쿠키가 낡은 때
  const session = await getSession();
  if (session) redirect(session.profile.onboardedAt ? next : `/onboarding${next !== "/home" ? `?next=${encodeURIComponent(next)}` : ""}`);

  const locale = DEFAULT_LOCALE;
  const t = makeT(locale);
  const ua = (await headers()).get("user-agent") ?? "";
  const web = !/ReadmeApp/.test(ua);
  // 안드로이드 앱은 아직 Play 공개 전이라 안드로이드 브라우저에는 App Store 알약을 보이지 않는다
  const iosApp = web && !/Android/.test(ua);
  const faq = START_FAQ;

  return (
    <main className="screen lg:!max-w-[1080px]">
      <JsonLd
        data={[
          // 눈에 보이는 질문과 같은 글(웹일 때만: 앱 안에서는 그리지 않으니 구조화 데이터도 내지 않는다)
          ...(web ? [faqLd(faq)] : []),
          organizationLd(),
          { "@context": "https://schema.org", "@type": "WebSite", name: BRAND.ko.name, alternateName: ["기억해유 앱", "기억해U"], url: absoluteUrl("/"), inLanguage: "ko", publisher: { "@id": ORG_ID } },
          {
            "@context": "https://schema.org",
            "@type": "MobileApplication",
            name: BRAND.ko.name,
            alternateName: ["기억해유 앱", "기억해U"],
            applicationCategory: "LifestyleApplication",
            // iPhone 앱만(안드로이드는 Play 공개 전, 컴퓨터·태블릿은 웹에서도 쓸 수 있다)
            operatingSystem: "iOS",
            identifier: APP_ID,
            url: absoluteUrl("/"),
            installUrl: APP_STORE_URL,
            inLanguage: "ko",
            dateModified: LANDING_UPDATED_ON,
            description: DESCRIPTION,
            offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
            author: { "@id": ORG_ID },
            publisher: { "@id": ORG_ID },
          },
        ]}
      />
      {/* 큰 로고의 U 위 점이 글줄 위로 5px쯤 나온다. 상태바·화면 위 끝에 붙어 잘리지 않게 위를 비워 둔다 */}
      <div className="flex items-center justify-between pl-5 pr-2 pt-4 lg:px-10 lg:pt-6">
        <Wordmark size={24} locale={locale} />
      </div>

      {/* 폰: 그림 → 제목·소개 → 단추를 세로로. 넓은 화면(PC): 왼쪽에 제목·소개·단추, 오른쪽에 그림(같은 순서를 두고 자리만 옮긴다) */}
      <div className="flex flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-2 lg:items-center lg:gap-x-20 lg:px-10 lg:pb-10 lg:pt-6">
        <div className="flex flex-1 items-center px-6 pb-6 pt-3 [@media(max-height:760px)]:pb-3 [@media(max-height:760px)]:pt-1 max-lg:[@media(max-height:760px)]:[zoom:0.9] max-lg:[@media(max-height:680px)]:[zoom:0.78] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex-none lg:justify-center lg:px-0 lg:py-0 lg:[zoom:1.3]">
          <LoginHero t={t} />
        </div>

        <section className="relative flex flex-col gap-3 px-6 lg:col-start-1 lg:row-start-1 lg:self-end lg:px-0 lg:pb-4">
          <HeroHeadline text={web ? WEB_HEADLINE : t("start.headline")} compact={web} className="lg:text-[56px]" />
          <p className="hero-slide whitespace-pre-line text-[16px] font-medium leading-[1.55] text-muted lg:text-[19px]" style={{ animationDelay: "0.3s" }}>
            {web ? WEB_LEAD : t("start.body")}
          </p>
          {iosApp ? <StoreLink from="seo_landing" playPublic={playPublic()} className="mt-1 self-start" /> : null}
        </section>

        <div className="px-6 pt-6 lg:col-start-1 lg:row-start-2 lg:self-start lg:px-0 lg:pt-4">
          <AuthButtons locale={locale} next={next} google={PROVIDERS.google} apple={PROVIDERS.apple} demo={demoEnabled()} pcStart />
          <StartLegal className="justify-center lg:justify-start" />
        </div>
      </div>

      {web ? (
        <div className="lg:mx-auto lg:w-full lg:max-w-[760px] lg:px-6">
          <FaqList id="start-faq" title="자주 묻는 질문" items={faq} lang={locale} />
          <nav aria-label="음력 생일 가이드" className="flex flex-col gap-3 px-4 pt-10">
            <h2 className="ml-1 text-[17px] leading-none">음력 생일</h2>
            <Link href="/lunar-birthday" className="card flex flex-col gap-1 px-5 py-4 active:bg-violet-pale">
              <span className="text-[15px] font-extrabold leading-[1.35] tracking-[-0.03em]">음력 생일, 해마다 양력으로 며칠일까요?</span>
              <span className="text-[13.5px] font-medium leading-[1.55] text-muted">2027년 부모님 음력 생신 양력 변환표와 음력 생일 알림 받는 법</span>
            </Link>
          </nav>
          <nav aria-label="선물 가이드" className="flex flex-col gap-3 px-4 pt-10">
            <h2 className="ml-1 text-[17px] leading-none">선물 가이드</h2>
            <div className="flex flex-wrap gap-2">
              {GUIDES.map((g) => (
                <Link key={g.slug} href={`/gifts/${g.slug}`} className="chip">
                  {g.who} 선물
                </Link>
              ))}
              <Link href="/gifts" className="chip">
                모아 보기
              </Link>
            </div>
          </nav>
          <div className="page-end" />
        </div>
      ) : null}
    </main>
  );
}
