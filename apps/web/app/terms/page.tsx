import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { TermsBody, TERMS_TITLE } from "@/components/legal/TermsBody";
import { pageMetadata } from "@/lib/og";

export const metadata: Metadata = pageMetadata({
  title: "이용약관",
  description: "기억해유 앱 이용약관: 서비스 이용 조건, 계정, 내가 적고 나누는 정보, 하면 안 되는 일, 탈퇴와 책임의 한계를 안내해요.",
  path: "/terms",
});

export default function Terms() {
  return (
    <LegalPage path="/terms" title={TERMS_TITLE}>
      <TermsBody />
    </LegalPage>
  );
}
