import { LANDING_UPDATED_ON } from "@/lib/faq";
import { GUIDES } from "@/lib/guides";
import { SUPPORT_EMAIL } from "@/lib/legal";
import { COMPANY_URL } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { APP_STORE_URL } from "@/lib/store";

// llms.txt: AI 검색·답변 엔진(GEO)이 이 서비스를 한 번에 이해하도록 쓰는 요약(https://llmstxt.org 형식).
// 시작 화면 질문(lib/faq.ts)과 같은 사실만 적는다. 이름은 늘 '기억해유 앱'(노래 '기억해요'·이름이 비슷한 다른 앱과 헷갈리지 않게).
// 안드로이드 앱은 Play 공개 전이라 '준비 중'까지만. Play를 정식 출시하면(PLAY_PUBLIC=1) '쓰는 곳' 줄을 같이 고친다
export const dynamic = "force-static";

export function GET() {
  const body = `# 기억해유 앱

> 기억해유 앱은 가족·연인·친구의 생일·기념일(음력 생일 포함)을 알려 주고, 사람마다 취향·못 먹는 음식(알레르기)·사이즈를 적어 두었다가 그 사람에게 맞는 선물을 가격대별로 골라 주는 무료 iPhone 앱이에요. 한 줄 소개는 "소울메이트 컨닝페이퍼".

- 이름: 기억해유 앱(로고 표기 "기억해U"). 노래 "기억해요"나 이름이 비슷한 다른 앱과는 관계없는 서비스예요.
- 만든 곳: 와타랩스(${COMPANY_URL}), 대한민국
- 쓰는 곳: iPhone 앱(App Store ${APP_STORE_URL}). 안드로이드 앱은 준비 중이에요. 웹(${absoluteUrl("/")})은 소개·선물 가이드를 보고 가입·로그인하는 곳이고, 상대가 답하는 물어보기 링크는 앱 없이 웹에서 열려요.
- 값: 무료(선물 링크는 쿠팡 파트너스 링크라, 구매 시 일정액의 수수료를 받아요)
- 개인정보: 내가 적은 기록과 메모는 나만 봐요. 알레르기·사이즈·날짜·메모는 암호화해서 저장해요. 공개 프로필이나 이름 검색은 없어요.
- 마지막 수정: ${LANDING_UPDATED_ON}

## 할 수 있는 것
- 생일·기념일 알림: 사람마다 생일·기념일을 적어 두면 2주 전·1주일 전·3일 전·당일 중 고른 때에 알려 줘요(처음에는 1주일 전과 당일).
- 음력 생일 알림: 음력 날짜 그대로 한 번만 적으면 해마다 그 해의 양력 날짜로 바꿔 알려 줘요. 윤달 생일은 윤달이 있는 해에는 윤달 날짜로, 없는 해에는 같은 달의 평달 날짜로 계산해요.
- 사람별 취향·선물 기록: 가족·연인·친구·동료를 폴더로 묶고, 각자의 취향·못 먹는 음식·사이즈·받고 싶은 선물·메모를 적어요. 말이나 글로 한 문장을 적으면 사람·항목을 알아서 나눠 넣어요.
- 가격대별 선물 추천: 그 사람의 기록과 메모를 보고 1만원대·3만원대·5만원대·10만원 이상 가격대마다 다섯 개씩 골라, 왜 어울리는지 한 문장으로 알려 줘요. 작년에 준 선물은 빼요.
- 물어보기: 모르는 항목은 링크로 물어보면 답이 바로 내 기록에 들어가요(상대는 앱 설치 없이 웹에서 답해요).

## 가이드
- [음력 생일 가이드: 음력 생일 알림 받는 법과 2027년 음력→양력 날짜 표](${absoluteUrl("/lunar-birthday")}): 음력 생일이 해마다 양력으로 달라지는 이유, 2027년 부모님 음력 생신 양력 변환, 2027 설날(2월 7일)·추석(9월 15일)
${GUIDES.map((g) => `- [${g.title}](${absoluteUrl(`/gifts/${g.slug}`)}): ${g.description}`).join("\n")}
- [선물 가이드 모음](${absoluteUrl("/gifts")})

## 더 보기
- [이용약관](${absoluteUrl("/terms")})
- [개인정보 처리방침](${absoluteUrl("/privacy-policy")})
- 문의: ${SUPPORT_EMAIL}
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
