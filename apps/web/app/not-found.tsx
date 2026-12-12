import Link from "next/link";
import { Mascot } from "@/components/Mascot";
import { DEFAULT_LOCALE } from "@readme/core";
import { makeT } from "@/lib/i18n";

// 없는 주소(또는 notFound())일 때: 리디 + 짧은 제목 + 처음으로
export default function NotFound() {
  const t = makeT(DEFAULT_LOCALE);
  return (
    <main className="screen">
      <div className="page-end flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <Mascot pose={10} size={108} />
        <h1 className="text-[24.3px] leading-[1.2]">{t("notFound.title")}</h1>
        <Link href="/" className="btn-primary w-full max-w-[288px]">
          {t("error.home")}
        </Link>
      </div>
    </main>
  );
}
