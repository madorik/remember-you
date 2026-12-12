import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// 검색·AI 로봇: 시작 화면·선물 가이드·음력 생일 가이드·약관·llms.txt만 열고, 개인 화면(로그인 뒤)·가족 카드·통계·API는 닫는다(머리글 X-Robots-Tag와 같은 방침).
// '/privacy'(설정 화면)만 막으려고 끝을 $로 잠근다: 그냥 /privacy로 막으면 앞부분이 같은 /privacy-policy(열어 둔 처리방침)까지 막는 것으로 읽는 로봇이 있다
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/gifts", "/lunar-birthday", "/terms", "/privacy-policy", "/support", "/llms.txt"],
        disallow: ["/home", "/people", "/me", "/privacy$", "/request", "/voice", "/import", "/plan", "/calendar", "/onboarding", "/login", "/delete-account", "/r/", "/g/", "/s/", "/admin", "/api/", "/auth/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
