import { SECTIONS_BY_IMPORTANCE } from "@readme/core";
import { MyReadmeList } from "@/app/(app)/me/MyReadmeList";
import { Notebook } from "@/components/Binder";
import { TopBar } from "@/components/chrome";
import type { MeEditData } from "@/lib/pages/types";
import { meSectionSub, meSectionTitle } from "@/lib/section-title";
import { makeT } from "@/lib/t";

// 나에 대한 기록 고치기: 모든 항목을 스프링 노트 한 장에. 누르면 그 자리에서 펼쳐 고치고 바로 저장된다(사람 정보 수정과 같은 모양)
export function MeEditView({ locale, card, open }: MeEditData) {
  const t = makeT(locale);
  return (
    <>
      <TopBar back="/me" label={t("common.back")} center={<h1 className="truncate text-center text-base font-bold tracking-[-0.03em]">{t("me.title")}</h1>} />
      <div className="ml-6 mr-4 mt-3 flex flex-1 flex-col">
        {/* 펼친 항목의 머리 줄이 화면 위에 붙어 있으려면(sticky) 종이가 안을 자르지 않아야 한다 */}
        <Notebook className="flex flex-1 flex-col" pageClassName="page-end flex-1 pt-1.5 !overflow-visible" ringsBottom={140}>
          <MyReadmeList
            plain
            rows={SECTIONS_BY_IMPORTANCE.map((section) => ({
              section,
              title: meSectionTitle(t, section),
              sub: meSectionSub(t, section),
            }))}
            card={card}
            locale={locale}
            initialOpen={open}
          />
        </Notebook>
      </div>
    </>
  );
}
