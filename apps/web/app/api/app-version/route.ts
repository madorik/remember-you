import { NextResponse } from "next/server";
import { APP_STORE_LOOKUP_URL, PLAY_RELEASED_VERSION, parseAppStoreLookup, type LatestVersions } from "@/lib/app-version";

// 스토어의 최신 앱 버전: 설정의 '앱 버전' 줄이 앱 안에서만 부른다(로그인한 사람만, proxy가 막는다).
// iOS는 App Store 조회(iTunes lookup)를 서버가 대신 하고 1시간 동안 서버 캐시에 둔다(fetch의 next.revalidate, 이 프로젝트는 Cache Components를 안 쓴다).
// 안드로이드는 Play에 조회 API가 없어서 lib/app-version의 PLAY_RELEASED_VERSION을 그대로 준다.
// 조회가 안 되면 ios는 null: 화면은 버전만 보이고 업데이트 단추를 내지 않는다

async function appStoreVersion(): Promise<string | null> {
  try {
    const res = await fetch(APP_STORE_LOOKUP_URL, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(3000) });
    return res.ok ? parseAppStoreLookup(await res.json()) : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const ios = await appStoreVersion();
  const body: LatestVersions = { ios, android: PLAY_RELEASED_VERSION };
  // 조회에 성공했을 때만 브라우저·CDN도 잠깐 들고 있는다(실패는 다음에 바로 다시 본다)
  return NextResponse.json(body, { headers: { "Cache-Control": ios ? "public, max-age=300, s-maxage=3600" : "no-store" } });
}
