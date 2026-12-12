import { DEFAULT_LOCALE, SECTIONS_BY_IMPORTANCE, mergeDiffers, translate } from "@readme/core";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppTabBar } from "@/components/AppTabBar";
import { ClaimShare, type ClaimPerson } from "@/components/ClaimShare";
import { TopBar, Wordmark } from "@/components/chrome";
import { Mascot } from "@/components/Mascot";
import { aiConfigured } from "@/lib/ai";
import { getSession, listPeople } from "@/lib/data";
import { makeT } from "@/lib/i18n";
import { ogMetadata } from "@/lib/og";
import { displayName } from "@/lib/person";
import { readRecordShare, shareTokenOf } from "@/lib/record-share";
import { shareParts } from "@/lib/share-record";
import { VioletCard } from "@/components/ui";
import { webGateFor } from "@/lib/web-gate-core";

// 링크 미리보기(카카오톡·문자): 누가·무슨 정보인지는 담지 않는다("정보가 도착했어요"만)
export function generateMetadata() {
  return ogMetadata(DEFAULT_LOCALE, translate(DEFAULT_LOCALE, "og.shareTitle"));
}

// 보라 카드 위의 알약 단추(높이 44)
const PILL = "inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full px-5 text-[14px] font-bold transition-transform active:scale-[0.97]";

// 링크로 받은 기록(/s/<10글자>). 링크에는 정보가 없고, 로그인한 사람에게만 내용을 보여 준다.
// 앱이 깔려 있으면 앱 링크로 앱에서 열리고(Android /s/ 앱 링크, iOS 유니버설 링크), 아니면 이 화면에서 앱 열기·앱 받기·로그인을 고른다
export default async function ReceiveSharePage({ params }: { params: Promise<{ token: string }> }) {
  const token = shareTokenOf((await params).token);
  const session = await getSession();
  const locale = DEFAULT_LOCALE;
  const t = makeT(locale);
  const view = await readRecordShare(token);
  const ua = (await headers()).get("user-agent") ?? "";
  const inApp = /ReadmeApp/.test(ua);

  // 링크 안내 화면: 단추가 있으면(로그인 전 도착 안내) 보라 카드, 없으면(없는·지난 링크) 흰 카드에 글만
  const message = (text: string, extra?: React.ReactNode) => (
    <main className="screen">
      <div className="flex min-h-12 items-center px-5">
        <Wordmark size={24} locale={locale} />
      </div>
      {extra ? (
        <VioletCard className="mx-4 mt-6" mascot={<Mascot pose={9} size={92} />} mascotClassName="right-4 top-5" bubble={false}>
          <h1 className="max-w-[220px] text-balance pb-6 pt-14 text-[26px] font-extrabold leading-[1.25] tracking-[-0.045em] text-white">{text}</h1>
          {extra}
        </VioletCard>
      ) : (
        <section className="card relative mx-4 mt-6 px-6 py-7">
          <h1 className="text-[19px] font-bold leading-[1.45] tracking-[-0.03em]">{text}</h1>
        </section>
      )}
    </main>
  );

  if (view.state !== "ok") return message(t(view.state === "expired" ? "accept.expired" : view.state === "full" ? "share.in.full" : "accept.notFound"));

  // 로그인 전: 앱에서 열기·앱 받기·로그인(받은 내용은 로그인한 뒤에야 보인다)
  if (!session || !session.profile.onboardedAt) {
    if (session) redirect(`/onboarding?next=${encodeURIComponent(`/s/${token}`)}`);
    const next = encodeURIComponent(`/s/${token}`);
    return message(
      t("share.in.title"),
      <div className="flex flex-wrap gap-2">
        {inApp ? null : (
          <>
            <a href={`kr.readme.app://s/${token}`} className={`${PILL} bg-white text-violet-ink`}>
              {t("share.in.openApp")}
            </a>
            <a href={`/get?from=share_record&next=${next}`} className={`${PILL} bg-white/[0.16] text-white`}>
              {t("share.in.getApp")}
            </a>
          </>
        )}
        <Link href={`/?next=${next}`} className={`${PILL} ${inApp ? "bg-white text-violet-ink" : "bg-white/[0.16] text-white"}`}>
          {t("share.in.login")}
        </Link>
      </div>,
    );
  }

  // 웹은 로그인·가입만: 받은 기록을 내 사람들에 저장하는 화면은 앱에서(웹 브라우저는 앱 받기 화면으로)
  if (webGateFor(ua)) redirect("/app");

  const shell = (children: React.ReactNode) => (
    <main className="screen overflow-x-clip" data-tabs="">
      <TopBar close="/home" label={t("common.close")} />
      {children}
      <AppTabBar locale={locale} voice={aiConfigured()} />
    </main>
  );

  // 내가 보낸 링크는 내가 받을 수 없다
  if (view.fromId === session.user.id) return shell(<p className="page-end px-6 pt-6 text-[19px] font-bold leading-[1.45] tracking-[-0.03em]">{t("share.in.mine")}</p>);

  const { record } = view;
  const from = record.name || t("share.in.someone");
  const parts = shareParts(SECTIONS_BY_IMPORTANCE, record.card, locale, t, { wishlist: true });
  const mine = await listPeople(session);
  const people: ClaimPerson[] = mine.map((p) => ({ id: p.contactId, name: displayName(p), avatar: p.avatar, conflict: mergeDiffers(p.card, record.card) }));
  // 이름이 같은 사람이 있으면 먼저 보여 주고 처음부터 골라 둔다(이미 저장해 둔 사람일 수 있다)
  const same = people.find((p) => record.name && p.name.replace(/\s+/g, "").toLowerCase() === record.name.replace(/\s+/g, "").toLowerCase()) ?? null;
  const ordered = same ? [same, ...people.filter((p) => p !== same)] : people;

  return shell(
    <ClaimShare
      token={token}
      from={from}
      avatar={record.avatar}
      parts={parts}
      people={ordered}
      suggestedId={same?.id ?? null}
      labels={{
        title: t("share.in.from", { name: from }),
        where: t("share.in.where"),
        newPerson: t("share.in.new"),
        people: t("share.in.people"),
        conflict: t("share.in.conflict"),
        keep: t("share.in.keep"),
        overwrite: t("share.in.overwrite"),
        save: t("share.in.save"),
        avatarOf: t("avatar.of", { name: "{name}" }),
        errors: {
          login: t("share.in.login"),
          notfound: t("accept.notFound"),
          expired: t("accept.expired"),
          full: t("share.in.full"),
          mine: t("share.in.mine"),
          limit: t("share.in.limit"),
          target: t("common.error"),
          busy: t("share.in.busy"),
          error: t("share.in.error"),
        },
      }}
    />,
  );
}
