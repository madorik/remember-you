import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { PrivacyBody, PRIVACY_TITLE } from "@/components/legal/PrivacyBody";

export const metadata: Metadata = { title: "개인정보 처리방침" };

export default function PrivacyPolicy() {
  return (
    <LegalPage path="/privacy-policy" title={PRIVACY_TITLE}>
      <PrivacyBody />
    </LegalPage>
  );
}
