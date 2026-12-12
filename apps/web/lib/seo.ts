// 공개 화면(시작·선물 가이드·음력 생일 가이드)의 구조화 데이터(schema.org JSON-LD)에서 같이 쓰는 조각.
// 만든 곳(와타랩스)은 회사 사이트(watalabs.com)를 대표 주소로, 같은 곳을 가리키는 주소들(sameAs)로 묶는다: 회사 사이트·App Store 앱 화면.
// 네이버 블로그(nomad-rich)는 경제 글도 함께 올리는 블로그라 회사·앱과 같은 곳으로 묶지 않는다
import { OPERATOR, SUPPORT_EMAIL } from "./legal-info";
import { OG_IMAGE } from "./og";
import { absoluteUrl } from "./site";
import { APP_STORE_URL } from "./store";

/** 와타랩스 회사 사이트(2026-12-12 확인: 200, 제목 '와타랩스') */
export const COMPANY_URL = "https://watalabs.com";
/** 구조화 데이터 안에서 서로 가리키는 이름표 */
export const ORG_ID = `${COMPANY_URL}/#organization`;

export function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: OPERATOR.ko,
    url: COMPANY_URL,
    email: SUPPORT_EMAIL,
    logo: absoluteUrl("/icon.png"),
    sameAs: [COMPANY_URL, APP_STORE_URL],
  };
}

/** 글(Article)의 만든 곳·낸 곳 */
export function publisherLd() {
  return { "@type": "Organization", "@id": ORG_ID, name: OPERATOR.ko, url: COMPANY_URL, logo: { "@type": "ImageObject", url: absoluteUrl("/icon.png") } };
}

/** 글의 대표 그림(링크 미리보기와 같은 그림) */
export function articleImage(): string[] {
  return [absoluteUrl(OG_IMAGE.url)];
}

/** 위치(BreadcrumbList): [이름, 주소 경로] 순서대로 */
export function breadcrumbLd(trail: [name: string, path: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: absoluteUrl(path) })),
  };
}

/** 묻고 답하기(FAQPage): 눈에 보이는 질문·답과 같은 글이어야 한다 */
export function faqLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: "ko",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
