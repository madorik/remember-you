import { BRAND, QUESTIONS, askMinutes, translate, type DailyQuestion, type Locale, type Section } from "@readme/core";
import type { Metadata } from "next";
import { APP_STORE_ID } from "./store";

// 링크 미리보기(카카오톡·문자·메신저): 제목·설명·이미지(public/og-v3.png, 1200×630)
// 카카오톡 같은 곳은 같은 주소의 사진을 오래(며칠~몇 주) 기억해서, 같은 파일 이름으로 그림만 바꾸면 예전 그림이 계속 보인다.
// 그래서 그림을 바꿀 때는 파일 이름도 올린다(og-v3 → og-v4). 이 줄·public 파일·scripts/make-og.mjs의 출력 경로·proxy.ts의 matcher(og-vN.png)를 같이 고친다.
// og-v3(2026-12-12)는 새 디자인(라벤더·보라), scripts/og/og.html을 scripts/make-og.mjs로 그린다. 예전 og-v2.png·og.png는 이미 미리보기를 만든 링크가 다시 가져갈 수 있어 그대로 둔다.
export const OG_IMAGE = { url: "/og-v3.png", width: 1200, height: 630 };

export function siteDescription(): string {
  return "소울메이트 컨닝페이퍼, 기억해유 앱: 생일·기념일 알림, 음력 생일, 취향·선물 기록";
}

/** 화면마다 openGraph를 통째로 다시 적어야 이미지가 빠지지 않는다(Next는 openGraph를 얕게 합친다) */
export function ogMetadata(locale: Locale, title: string, description = siteDescription()): Metadata {
  return {
    title,
    description,
    openGraph: { type: "website", siteName: BRAND[locale].name, title, description, locale: "ko_KR", images: [{ ...OG_IMAGE, alt: BRAND[locale].title }] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/**
 * 검색에 내보내는 공개 화면(시작·선물 가이드·음력 생일 가이드)의 제목·설명·대표 주소·링크 미리보기에 더해,
 * 아이폰 Safari 맨 위에 앱 받기 배너를 띄우는 apple-itunes-app 메타(스마트 앱 배너, app-id=App Store 앱 ID)를 단다.
 * article을 주면 글(og:type=article, 처음 낸 날·고친 날)로 알린다
 */
export function publicMetadata(o: { title: string; description: string; path: string; keywords?: string[]; article?: { published: string; modified: string } }): Metadata {
  const base = ogMetadata("ko", o.title, o.description);
  return {
    ...base,
    ...(o.article ? { openGraph: { ...base.openGraph, type: "article", publishedTime: o.article.published, modifiedTime: o.article.modified } } : {}),
    alternates: { canonical: o.path },
    ...(o.keywords ? { keywords: o.keywords } : {}),
    itunes: { appId: APP_STORE_ID },
  };
}

/** 약관·처리방침·고객 지원처럼 조용히 열려 있는 안내 화면: 제목(| 기억해유 앱)·화면마다 다른 설명·대표 주소·링크 미리보기(앱 받기 배너는 달지 않는다) */
export function pageMetadata(o: { title: string; description: string; path: string }): Metadata {
  return { ...ogMetadata("ko", `${o.title} | 기억해유 앱`, o.description), alternates: { canonical: o.path } };
}

/**
 * 물어보기 링크(/r/<토큰>)를 메신저에 붙였을 때 보이는 제목·설명. 제목은 보낸 사람 말투로("○○님이 궁금해해요"), 설명은 이 링크가 무엇을 묻는지("로그인 없이 3가지, 1분이면 돼요", 한 질문이면 그 질문 자체).
 * /r/<토큰>의 링크 미리보기(generateMetadata)와 물어보기 화면의 '이렇게 받아요' 미리보기가 같이 쓴다. from은 보낸 사람 이름(없으면 undefined)
 */
export function requestPreview(locale: Locale, from: string | undefined, ask: { question: DailyQuestion["id"] | null; sections: Section[] }): { title: string; description: string } {
  const title = from ? translate(locale, "og.requestTitle", { name: from }) : translate(locale, "request.title");
  const asked = QUESTIONS.find((x) => x.id === ask.question);
  const description = asked ? asked.prompt[locale] : ask.sections.length ? translate(locale, "og.requestDesc", { n: ask.sections.length, min: askMinutes(ask.sections) }) : siteDescription();
  return { title, description };
}
