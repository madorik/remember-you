import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { PrivacyBody, PRIVACY_TITLE } from "@/components/legal/PrivacyBody";
import { pageMetadata } from "@/lib/og";

export const metadata: Metadata = pageMetadata({
  title: "개인정보 처리방침",
  description: "기억해유 앱이 처리하는 개인정보 항목과 목적, 민감정보(알레르기·건강), 처리 위탁·국외 이전, 보유 기간, 이용자의 권리를 안내해요.",
  path: "/privacy-policy",
});

export default function PrivacyPolicy() {
  return (
    <LegalPage path="/privacy-policy" title={PRIVACY_TITLE}>
      <PrivacyBody />
    </LegalPage>
  );
}
