import { headers } from "next/headers";
import { preload } from "react-dom";
import { AppTabBar } from "@/components/AppTabBar";
import { SPRITE_URL } from "@/components/Mascot";
import { NativeBridge } from "@/components/native";
import { ResumeRefresh } from "@/components/ResumeRefresh";
import { ReviewDays } from "@/components/ReviewAsk";
import { SwipeTabs } from "@/components/SwipeTabs";
import { aiConfigured } from "@/lib/ai";
import { listPeople, requireSession, todayFor } from "@/lib/data";
import { eventsFor } from "@/lib/events";
import { apnsConfigured, pushConfigured } from "@/lib/push";
import { holidayLocalReminders, localReminders } from "@/lib/reminders";
import { enforceWebGate } from "@/lib/web-gate";

// 로그인 + 온보딩까지 마친 사람만(폰 웹 브라우저는 앱 받기 화면으로 보낸다). 앱이면 생일 알림 예약을 붙인다
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // 캐릭터 스프라이트(사람 화면·빈 화면 등 곳곳에 나온다)를 미리 받아 둔다
  preload(SPRITE_URL, { as: "image", type: "image/webp" });
  // 폰 브라우저는 로그인·가입까지만: 폰 웹 브라우저(아이폰, Play 공개 뒤엔 안드로이드 폰도)는 앱 받기 화면으로. 앱 안·PC·태블릿은 그대로(lib/web-gate.ts)
  await enforceWebGate();
  const s = await requireSession();
  const { locale } = s.profile;
  // 앱 웹뷰(UA에 ReadmeApp)일 때만 알림 예약용 사람 목록을 읽는다: 웹 브라우저는 쓰지 않는 값이라 읽지 않는다
  const nativeUa = /ReadmeApp/.test((await headers()).get("user-agent") ?? "");
  // 설정에서 알림을 끄면 기기 로컬 알림도 예약하지 않는다(이미 예약된 것은 NativeBridge가 지운다)
  // 사람의 생일·기념일에 더해, 명절·챙기는 날(설날·추석·크리스마스 …)도 같이 예약한다(알림 받기 하나가 둘 다 켜고 끈다)
  const today = todayFor(s.profile);
  const reminders =
    nativeUa && s.profile.pushEnabled
      ? [
          ...localReminders(eventsFor(await listPeople(s), today), s.profile.reminderOffsets, locale),
          ...holidayLocalReminders(today, s.profile.reminderOffsets, locale),
        ]
      : [];
  return (
    // 가로로 삐져나오는 꾸밈은 휴대폰 폭에서만 자른다. 넓은 화면(PC)에서는 열(432px) 가장자리에서 보라 카드의 그림자가 뚝 잘려 세로 줄이 보여서 자르지 않는다
    <main className="screen overflow-x-clip sm:overflow-x-visible" data-tabs="">
      {children}
      {/* 하단 메뉴는 어느 화면에서도 보인다(화면 틀에 한 번만) */}
      <AppTabBar locale={locale} voice={aiConfigured()} />
      <SwipeTabs />
      <ResumeRefresh />
      <ReviewDays />
      <NativeBridge reminders={reminders} pushEnabled={pushConfigured() && s.profile.pushEnabled} iosPushEnabled={apnsConfigured() && s.profile.pushEnabled} />
    </main>
  );
}
