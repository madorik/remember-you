import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // packages/core는 빌드 없이 TS 소스를 그대로 내보낸다
  transpilePackages: ["@readme/core"],
  // 개발 서버만: 안드로이드 에뮬레이터(호스트 = 10.0.2.2)·같은 와이파이의 휴대폰에서 띄운 앱이 개발 서버 스크립트를 받게
  allowedDevOrigins: ["10.0.2.2", "192.168.*.*"],
  poweredByHeader: false,
  // 운영 DB 마이그레이션 경로(/api/cron/migrate)가 저장소의 db/migrations를 읽도록 함께 싣는다
  outputFileTracingIncludes: { "/api/cron/migrate": ["../../db/migrations/*.sql"] },
  // 탭 막대가 미리 받아 둔 탭 화면은 1분 동안 다시 받지 않는다(서버 액션으로 고치면 바로 새로 받는다).
  // 그냥 본 화면(dynamic)은 기억하지 않는다: 온보딩 전 '홈 → 온보딩' 넘기기 같은 결과를 다시 쓰면 안 된다
  // 운영 번들(Turbopack) 쪼개는 기준: 기본값(minChunkSize 50000)에선 작은 조각을 큰 조각에 합치면서 공용 모듈(@readme/core의 번역 사전 등 43KB)이
  // 합쳐진 조각마다 복사돼, 한 화면에서 같은 사전을 세 번 받았다(gzip 57KB, 첫 화면 238KB 중 약 24%). 기준을 낮춰 합치기를 줄이면 한 번만 받는다
  // (홈 첫 화면 gzip 238KB → 203KB, 모든 조각의 gzip 합 657KB → 529KB, 요청은 16개 → 23개). 기능은 그대로고 쪼개는 방식만 다르다
  // 서버 액션 본문 한도(기본 1MB): 메모 사진 가져오기가 줄인 사진 세 장(장당 900KB 이하, 글자로 바꾸면 1.2MB쯤)을 한 번에 보낸다. Vercel 함수 본문 한도(4.5MB) 안에서 4MB
  experimental: { staleTimes: { static: 60 }, turbopackChunking: { minChunkSize: 20000 }, serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    // 기억해유는 개인 정보 화면이라 다른 사이트 안에 넣지 못하게 하고, 검색에도 안 나오게 한다.
    // 검색에 열어 두는 곳: 시작 화면·선물 가이드(/gifts)·음력 생일 가이드(/lunar-birthday)·약관류·robots·sitemap·llms.txt(가족에게 보낸 카드 /g·통계 /admin은 닫는다)
    const base = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
    ];
    return [
      { source: "/:path*", headers: base },
      { source: "/((?!$|gifts|lunar-birthday|terms|privacy-policy|support$|robots\\.txt|sitemap\\.xml|llms\\.txt).*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // 웹 푸시 서비스 워커는 바뀌면 바로 새로 받게(캐시하지 않는다)
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      // 폰트 조각은 파일 이름이 안 바뀌면 내용도 안 바뀐다(바꿀 땐 scripts/fetch-fonts.mjs가 통째로 다시 만든다)
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
