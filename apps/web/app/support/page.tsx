import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { demoEnabled } from "@/lib/demo-core";
import { SUPPORT_EMAIL } from "@/lib/legal";
import { pageMetadata } from "@/lib/og";

export const metadata: Metadata = pageMetadata({
  title: "고객 지원",
  description: "기억해유 앱 문의처(이메일)와 자주 묻는 것: 로그인, 생일·기념일 알림 설정, 내 정보 내려받기와 계정 삭제를 안내해요.",
  path: "/support",
});

// App Store '지원 URL'로 등록하는 페이지: 문의처와 자주 묻는 것(로그인, 데모, 알림, 내보내기·삭제)
export default function Support() {
  // 운영에서는 데모로 둘러보기가 닫혀 있어(lib/demo-core) 그 안내도 뺀다
  const demo = demoEnabled();
  const mail = <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("기억해유 문의")}`}>{SUPPORT_EMAIL}</a>;
  return (
    <LegalPage path="/support" title="기억해유 고객 지원">
      <h2>문의</h2>
      <p>{mail}로 메일을 보내 주세요. 보통 영업일 2일 안에 답장드려요.</p>

      <h2>자주 묻는 것</h2>
      <ul>
        {demo ? (
          <li>
            <b>가입 없이 써 보기</b>: 첫 화면에서 <b>데모로 둘러보기</b>를 누르세요. 데모 계정은 7일 뒤 자동으로 지워져요.
          </li>
        ) : null}
        <li>
          <b>로그인</b>: Apple 또는 Google로 로그인해요. 비밀번호는 받지 않아요.
        </li>
        <li>
          <b>생일 알림</b>: 알림을 허용한 뒤 <b>설정</b>에서 알림 받을 때(2주 전·1주 전·3일 전·당일)를 고를 수 있어요.
        </li>
        <li>
          <b>내 정보 내려받기·계정 삭제</b>: <b>설정</b>에서 할 수 있어요. <Link href="/delete-account">계정 삭제 안내</Link>도 참고해 주세요.
        </li>
      </ul>

      <h2>정책</h2>
      <p>
        <Link href="/privacy-policy">개인정보 처리방침</Link> · <Link href="/terms">이용약관</Link>
      </p>
    </LegalPage>
  );
}
