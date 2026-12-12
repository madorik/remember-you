import { Mascot } from "@/components/Mascot";
import { Pill } from "@/components/ui";
import { DEFAULT_LOCALE } from "@readme/core";
import { makeT } from "@/lib/i18n";

// 없는 주소(또는 notFound())일 때: 캐릭터 + 짧은 제목 + 처음으로
export default function NotFound() {
  const t = makeT(DEFAULT_LOCALE);
  return (
    <main className="screen">
      <div className="page-end flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
        <Mascot pose={10} size={108} />
        <h1 className="text-balance text-[24px] font-extrabold leading-[1.25] tracking-[-0.045em]">{t("notFound.title")}</h1>
        <Pill href="/" className="!h-11 !px-5">
          {t("error.home")}
        </Pill>
      </div>
    </main>
  );
}
