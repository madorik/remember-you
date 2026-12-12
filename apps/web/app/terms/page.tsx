import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { TermsBody, TERMS_TITLE } from "@/components/legal/TermsBody";

export const metadata: Metadata = { title: "이용약관" };

export default function Terms() {
  return (
    <LegalPage path="/terms" title={TERMS_TITLE}>
      <TermsBody />
    </LegalPage>
  );
}
