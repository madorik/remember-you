import { createPerson } from "@/app/actions/people";
import { AvatarField } from "@/components/editors/AvatarField";
import { NameField } from "@/components/editors/AvatarBuilder";
import { TopBar } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { Pill } from "@/components/ui";
import type { PersonNewData } from "@/lib/pages/person-new.data";
import { makeT } from "@/lib/t";

// 직접 적어 두기: 이름(부르는 말)·프로필(얼굴)·폴더만 받고 카드를 만든다. 나머지(생일 포함)는 그 사람 화면에서 항목별로 적는다.
// 한 줄 머리(닫기 · 제목 · 만들기 알약) 아래에 캐릭터 만들기 카드가 있고, 이름·폴더 칸은 미리보기 오른쪽에 있다. 메모 가져오기는 맨 아래 알약
export function PersonNewView({ locale, folders, error, name, folderId, backFolder, avatar, ai, xmas }: PersonNewData) {
  const t = makeT(locale);
  return (
    <form action={createPerson} className="flex flex-1 flex-col">
      {xmas ? <input type="hidden" name="xmas" value="1" /> : null}
      {backFolder ? <input type="hidden" name="backFolder" value={backFolder} /> : null}
      <TopBar
        close={backFolder ? `/people/folder/${backFolder}` : "/people"}
        label={t("common.close")}
        center={<h1 className="min-w-0 truncate text-[16px] font-bold leading-none tracking-[-0.03em]">{t("people.newTitle")}</h1>}
        right={
          <Pill type="submit" size="sm" className="mr-1">
            {t(xmas ? "people.createAsk" : "people.create")}
          </Pill>
        }
      />
      {/* 프로필: 그 사람의 얼굴(사람 화면의 프로필 고치기와 같은 만들기). 안 만져도 보이는 얼굴이 그대로 저장된다 */}
      <div className="px-4 pt-3">
        <AvatarField
          locale={locale}
          initial={avatar ?? undefined}
          side={
            <>
              {/* 이름이나 부르는 말: 위에 작은 라벨, 칸은 연보라 밑줄 */}
              <NameField label={t("people.newName")} value={(name ?? "").slice(0, 40)} autoFocus invalid={error === "name"} />
              {error === "name" || error === "limit" ? (
                <span role="alert" className="-mt-1.5 text-[12.5px] font-semibold leading-[1.2] text-red">
                  {t(error === "limit" ? "people.newLimit" : "people.newNameError")}
                </span>
              ) : null}
              {/* 처음 넣을 폴더(드롭다운): 다른 폴더는 그 사람 화면에서 더 넣는다 */}
              <label className="flex flex-col gap-0.5">
                <span className="text-[12.5px] font-semibold text-subtle">{t("folder.label")}</span>
                <span className="relative flex">
                  <select name="folderId" defaultValue={folderId ?? ""} className="h-11 w-full min-w-0 appearance-none rounded-2xl border-[1.5px] border-dash bg-white pl-9 pr-9 text-[16px] font-semibold outline-none focus:border-violet">
                    <option value="">{t("folder.none")}</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
                  </svg>
                  <Icon name="chevron" size={16} strokeWidth={2} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-muted" />
                </span>
              </label>
            </>
          }
        />
      </div>
      {ai ? (
        <Pill href="/import?new=1" tone="soft" size="sm" className="mt-4 self-center" icon={<Icon name="pencil" size={15} strokeWidth={1.8} />}>
          {t("import.open")}
        </Pill>
      ) : null}
      <div className="page-end" />
    </form>
  );
}
