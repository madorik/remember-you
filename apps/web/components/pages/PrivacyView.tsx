import { cancelInvite } from "@/app/actions/request";
import { AppVersionRow, NotificationSetting, PendingButton } from "@/app/(app)/privacy/Settings";
import { Avatar } from "@/components/Avatar";
import { Notebook } from "@/components/Binder";
import { DeleteAccount } from "@/components/DeleteAccount";
import { Mascot } from "@/components/Mascot";
import { ShareAppRow } from "@/components/ShareAppRow";
import type { PrivacyData } from "@/lib/pages/types";
import { qrShape } from "@/lib/qr";
import { absoluteUrl } from "@/lib/site";
import { makeT } from "@/lib/t";

/** 노트 안 구역 사이의 점선 */
function Divider() {
  return <div aria-hidden="true" className="mb-0.5 mt-2.5 border-t-[1.5px] border-dashed border-dash" />;
}

/** 구역 제목 줄(높이 42) */
function SectionHead({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="flex h-[42px] items-center gap-1.5">
      <h2 className="text-base font-extrabold tracking-[-0.02em]">{children}</h2>
      {count !== undefined ? <span className="text-[13px] font-bold text-subtle">{count}</span> : null}
    </div>
  );
}

// 설정(시안 S1): 노트 한 권. 답장을 기다리는 중(있을 때만) · 앱 설정(알림 받기 하나 + 앱 공유하기 + 앱 안에서만 앱 버전) · 계정(내 기록 내려받기·계정 삭제)
export function PrivacyView({ locale, isAnonymous, invites, pushEnabled, reminderOffsets, webPushKey }: PrivacyData) {
  const t = makeT(locale);
  // 앱 공유하기: 보는 사람 기기에 맞는 스토어로 이어 주는 주소(/get). QR은 서버에서 모양만 만들어 넘긴다
  const shareUrl = absoluteUrl("/get?from=share");

  return (
    <>
      <header className="flex items-end justify-between px-[22px] pt-1">
        <h1 className="text-[28px] font-extrabold leading-[1.15] tracking-[-0.045em]">{t("privacy.title")}</h1>
        {/* 설정 제목 옆에서 구름 위에 잠든 캐릭터(시안) */}
        <Mascot pose={5} size={52} className="-mb-1 -mr-1.5 -mt-5" />
      </header>
      {isAnonymous ? (
        <div className="mx-4 mt-3 flex items-center gap-3 rounded-[20px] bg-violet-soft px-4 py-3">
          <span className="flex-1 text-[13px] font-medium leading-[1.4]">{t("privacy.demo")}</span>
          <a href="/login?next=/home" className="flex min-h-11 shrink-0 items-center text-[13.5px] font-bold text-violet-ink underline underline-offset-4">
            {t("privacy.signIn")}
          </a>
        </div>
      ) : null}

      <div className="mb-0 ml-6 mr-4 mt-3.5 flex flex-1 flex-col">
        <Notebook className="flex flex-1 flex-col" pageClassName="page-end flex-1 pt-2" ringsBottom={140}>
          {/* 아직 아무도 안 연 물어보기 링크는 있을 때만(퍼지면 아무나 답할 수 있으니 취소할 곳) */}
          {invites.length ? (
            <>
              <section aria-label={t("privacy.links")}>
                <SectionHead count={invites.length}>{t("privacy.links")}</SectionHead>
                <ul>
                  {invites.map((i) => (
                    <li key={i.id} className="flex h-[54px] items-center gap-2.5 border-b border-line">
                      <Avatar config={i.avatar} size={34} label={i.recipientName} decorative />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{t("privacy.linkRequest", { name: i.recipientName })}</span>
                      <form action={cancelInvite}>
                        <input type="hidden" name="id" value={i.id} />
                        <input type="hidden" name="back" value="/privacy" />
                        <PendingButton className="flex h-8 items-center rounded-full px-3 text-[13px] font-bold text-danger shadow-[inset_0_0_0_1.5px_#F2C3CF]">{t("privacy.linkCancel")}</PendingButton>
                      </form>
                    </li>
                  ))}
                </ul>
              </section>
              <Divider />
            </>
          ) : null}

          <section aria-label={t("privacy.appSettings")}>
            <SectionHead>{t("privacy.appSettings")}</SectionHead>
            <NotificationSetting locale={locale} enabled={pushEnabled} offsets={reminderOffsets} webPushKey={webPushKey} />
            <ShareAppRow locale={locale} url={shareUrl} qr={qrShape(shareUrl)} />
            <AppVersionRow locale={locale} />
          </section>

          <Divider />

          {/* 계정 삭제는 설정 맨 아래(로그아웃은 홈 오른쪽 위 내 얼굴 메뉴) */}
          <section aria-label={t("profile.account")}>
            <SectionHead>{t("profile.account")}</SectionHead>
            <a href="/api/export" download="remember-you.json" className="flex min-h-[52px] items-center gap-[11px] border-b border-line">
              <span className="flex-1 text-[15.5px] font-semibold">{t("privacy.exportData")}</span>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B9B5CC" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </a>
            <div className="border-b border-line">
              <DeleteAccount locale={locale} />
            </div>
          </section>
        </Notebook>
      </div>
    </>
  );
}
