import { SaveButton } from "@/components/editors/SaveButton";
import { SectionForm } from "@/components/editors/SectionForm";
import { TopBar } from "@/components/chrome";
import { PersonNameChip } from "@/components/PersonNameChip";
import type { PersonEditSectionData } from "@/lib/pages/person-edit-section.data";
import { makeT } from "@/lib/t";

// 사람 기록의 항목 하나 고치기(내 리드미 편집과 같은 편집기). 답받은 항목도 고친다.
// 머리 줄(뒤로 · 저장 알약) 아래에 이름표와 제목(28/800), 흰 카드 안에 편집기
export function PersonEditSectionView({ locale, contactId, name, avatar, section, card }: PersonEditSectionData) {
  const t = makeT(locale);
  return (
    <div className="flex flex-1 flex-col">
      <SectionForm
        section={section}
        initial={card[section] ?? null}
        locale={locale}
        contactId={contactId}
        header={
          <>
            <TopBar back={`/people/${contactId}`} label={t("common.back")} right={<span className="mr-1 flex h-11 items-center"><SaveButton label={t("common.save")} /></span>} />
            <div className="flex flex-col gap-2.5 px-5 pt-1">
              <PersonNameChip avatar={avatar} name={name} />
              <h1 className="self-start text-[28px] leading-[1.15]">{t(`section.${section}` as "section.safety")}</h1>
            </div>
          </>
        }
      />
    </div>
  );
}
