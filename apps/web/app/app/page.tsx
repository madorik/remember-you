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
import { track } from "@/lib/track";
import { uaInfo } from "@/lib/usage";
import { webGateFor } from "@/lib/web-gate";

// 앱 받기 화면: 폰 브라우저는 로그인·가입까지만이라(lib/web-gate-core.ts) 폰 웹 브라우저로 로그인한 사람은 앱 화면 대신 여기로 온다.
// 아이폰은 App Store 단추, 안드로이드 폰은 Play가 공개된 뒤에만 여기로 온다(Play 단추). PC·태블릿은 웹 앱을 그대로 쓰니 여기로 오지 않는다.
// 앱 안이거나 막지 않는 기기·환경이면 홈으로, 로그인 전이면 시작 화면으로. 설명 글은 두지 않는다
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
  // /get은 보는 기기에 맞는 스토어로 보내고 누른 것을 이용 기록(app_get)으로 남긴다
  const getUrl = "/get?from=web_gate";

  // 스토어로 가는 알약(보라 카드 위의 주 동작: 흰 바탕 + 진한 보라 글자)
  const store = "inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-white px-6 text-[15px] font-bold text-violet-ink transition-transform active:scale-[0.97]";

  return (
    <main className="screen">
      <div className="flex min-h-12 items-center px-5">
        <Wordmark size={24} locale={locale} />
      </div>

      {/* 보라 카드 하나(제목 + 스토어 단추) */}
      <section className="flex flex-1 flex-col justify-center px-4 py-6">
        <VioletCard mascot={<Mascot pose={8} size={104} />} mascotClassName="right-3 top-4" className="flex min-h-[200px] flex-col justify-end">
          <h1 className="max-w-[230px] text-balance text-[26px] font-extrabold leading-[1.25] tracking-[-0.045em] text-white">{t("webGate.title")}</h1>

          <div className="mt-5 flex flex-wrap gap-2">
            <a href={getUrl} className={store}>
              {t(kind === "ios" ? "webGate.appStore" : "webGate.googlePlay")}
            </a>
          </div>
        </VioletCard>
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
