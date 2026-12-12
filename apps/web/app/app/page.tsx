import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { Wordmark } from "@/components/chrome";
import { Mascot } from "@/components/Mascot";
import { VioletCard } from "@/components/ui";
import { isAdminAccount } from "@/lib/admin";
import { getSession } from "@/lib/data";
import { DEFAULT_LOCALE } from "@readme/core";
import { makeT } from "@/lib/i18n";
import { qrShape } from "@/lib/qr";
import { absoluteUrl } from "@/lib/site";
import { APP_STORE_URL, playPublic, playUrl } from "@/lib/store";
import { track } from "@/lib/track";
import { uaInfo } from "@/lib/usage";
import { webGateFor } from "@/lib/web-gate";

// 앱 받기 화면: 웹은 로그인·가입만이라(lib/web-gate-core.ts) 웹 브라우저로 로그인한 사람은 앱 화면 대신 여기로 온다.
// 아이폰은 App Store 단추, PC는 폰 카메라로 찍는 QR(/get?from=web_gate이 폰 기기에 맞는 스토어로) + 스토어 링크, 안드로이드는 Play가 공개된 뒤에만 여기로 온다(Play 단추).
// 앱 안이거나 막지 않는 환경이면 홈으로, 로그인 전이면 시작 화면으로. 설명 글은 두지 않는다
export function generateMetadata(): Metadata {
  return { title: makeT(DEFAULT_LOCALE)("webGate.title"), robots: { index: false, follow: false } };
}

export default async function GetTheApp() {
  const session = await getSession();
  // ?next가 있어야 proxy가 낡은 쿠키 때문에 이 화면으로 다시 돌려보내지 않는다
  if (!session) redirect("/?next=%2Fapp");
  const ua = (await headers()).get("user-agent");
  const kind = webGateFor(ua);
  if (!kind) redirect("/home");

  const locale = DEFAULT_LOCALE;
  const t = makeT(locale);
  track("web_gate", { userId: session.user.id, source: kind, platform: "web", ...uaInfo(ua) });

  const admin = isAdminAccount(session.user);
  // /get은 보는 기기에 맞는 스토어로 보내고 누른 것을 이용 기록(app_get)으로 남긴다(아이폰·안드로이드 단추). PC의 스토어 링크는 바로 스토어
  const getUrl = "/get?from=web_gate";
  const appStore = process.env.APP_STORE_URL || APP_STORE_URL;
  const qrUrl = absoluteUrl(getUrl);
  const qr = kind === "desktop" ? qrShape(qrUrl) : null;
  const pad = 2;

  // 스토어로 가는 알약(보라 카드 위의 주 동작: 흰 바탕 + 진한 보라 글자)
  const store = "inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-white px-6 text-[15px] font-bold text-violet-ink transition-transform active:scale-[0.97]";

  return (
    <main className="screen lg:!max-w-[960px]">
      <div className="flex min-h-12 items-center px-5 lg:px-10 lg:pt-4">
        <Wordmark size={24} locale={locale} />
      </div>

      {/* 폰: 보라 카드 하나(제목 + 스토어 단추). PC: 왼쪽 보라 카드(제목 + 스토어 링크), 오른쪽 흰 카드(폰 카메라로 찍는 QR) */}
      <section className="flex flex-1 flex-col justify-center px-4 py-6 lg:px-10 lg:py-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-6">
          <VioletCard mascot={<Mascot pose={8} size={104} />} mascotClassName="right-3 top-4" className="flex min-h-[200px] flex-col justify-end lg:min-h-[340px] lg:flex-1 lg:!px-8 lg:!pb-8">
            <h1 className="max-w-[230px] text-balance text-[26px] font-extrabold leading-[1.25] tracking-[-0.045em] text-white lg:max-w-[300px] lg:text-[32px]">{t("webGate.title")}</h1>

            <div className="mt-5 flex flex-wrap gap-2">
              {kind === "ios" ? (
                <a href={getUrl} className={store}>
                  {t("webGate.appStore")}
                </a>
              ) : null}

              {kind === "android" ? (
                <a href={getUrl} className={store}>
                  {t("webGate.googlePlay")}
                </a>
              ) : null}

              {qr ? (
                <>
                  <a href={appStore} className={store}>
                    {t("webGate.appStore")}
                  </a>
                  {playPublic() ? (
                    <a href={playUrl("web_gate")} className={store}>
                      {t("webGate.googlePlay")}
                    </a>
                  ) : null}
                </>
              ) : null}
            </div>
          </VioletCard>

          {qr ? (
            <div className="card flex flex-col items-center justify-center gap-5 px-8 py-8 lg:flex-1">
              {/* QR은 밝은 바탕에 어두운 점이어야 잘 읽혀서 연보라 판 안에 흰 바탕으로 둔다 */}
              <div className="rounded-[20px] bg-violet-wash p-3.5">
                <svg role="img" aria-label={t("privacy.shareAppQr")} viewBox={`${-pad} ${-pad} ${qr.size + pad * 2} ${qr.size + pad * 2}`} width="208" height="208" shapeRendering="crispEdges" className="block rounded-xl">
                  <rect x={-pad} y={-pad} width={qr.size + pad * 2} height={qr.size + pad * 2} fill="#fff" />
                  <path d={qr.d} fill="#25233A" />
                </svg>
              </div>
              <p className="text-balance text-center text-[14.5px] font-semibold leading-[1.5] text-muted">{t("webGate.scan")}</p>
            </div>
          ) : null}
        </div>
      </section>

      {/* 화면 끝: 아래 막대 가림 띠 위로 여유(.page-end) */}
      <footer className="page-end flex flex-wrap items-center justify-center gap-x-2 px-6 pt-2 text-[13px] font-semibold text-muted">
        <form action={signOut}>
          <button className="flex min-h-[44px] items-center px-3 underline underline-offset-4">{t("privacy.signOut")}</button>
        </form>
        <Link href="/delete-account" prefetch={false} className="flex min-h-[44px] items-center px-3 underline underline-offset-4">
          {t("webGate.deleteGuide")}
        </Link>
        {admin ? (
          <Link href="/admin" prefetch={false} className="flex min-h-[44px] items-center px-3 underline underline-offset-4">
            {t("home.adminMenu")}
          </Link>
        ) : null}
      </footer>
    </main>
  );
}
