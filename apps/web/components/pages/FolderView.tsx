import Link from "@/components/AppLink";
import { FolderBoard, type FolderChip } from "@/app/(app)/people/folder/[id]/FolderBoard";
import { FolderSheets } from "@/app/(app)/people/folder/[id]/FolderSheets";
import { TOP_ICON_BTN, TopBar } from "@/components/chrome";
import { Mascot } from "@/components/Mascot";
import { Icon } from "@/components/marks";
import { folderSheetLabels } from "@/lib/folders";
import { FIRST_SPEC, FOLDER_FIRST } from "@/lib/first-people";
import type { FolderData } from "@/lib/pages/folder.data";
import { makeT } from "@/lib/t";

// 폴더 하나: 위 줄(뒤로·고치기) 아래에 하얀 카드 한 장이 위 줄 밑에서 화면 바닥까지 이어진다(위 머리와 아래 노트로 나누지 않는다).
// 카드 뒤 윗선 위로 연보라 한 장이 9px 비쳐(사람들 화면 폴더 카드와 같은 겹침) 있고, 오른쪽 위 연보라 달 위에 큰 하트 든 캐릭터가 있다.
// 카드 안(app/(app)/people/folder/[id]/FolderBoard): 얼굴 겹침 · 폴더 이름 · 몇 명 → 비어 있으면 '누구부터 넣어 볼까요?' 칩(가족·친구들·회사만, 직접 추가는 늘 끝에),
// 들어 있으면 정렬 토글과 든 사람 줄 → 점선 밑 '적어 둔 사람'(이 폴더에 안 든 내 사람, 누르면 바로 넣기·되돌리기, 많으면 더 보기, 들어 있을 땐 새로 적기)
export function FolderView({ locale, folder, all, byName, memberIds, people, open }: FolderData) {
  const t = makeT(locale);
  const here = `/people/folder/${folder.id}${byName ? "?sort=name" : ""}`;
  const withParam = (key: string) => `${here}${byName ? "&" : "?"}${key}=1`;
  // 빈 폴더 칩: 기본 폴더 종류에 맞는 사람들. 같은 이름의 사람이 이미 있으면 뺀다
  const taken = new Set(people.flatMap((p) => [p.name.trim(), p.tag.trim()]));
  const chips: FolderChip[] = (folder.kind ? FOLDER_FIRST[folder.kind] : [])
    .map((key) => ({ key, label: t(FIRST_SPEC[key].label), avatar: FIRST_SPEC[key].avatar }))
    .filter((c) => !taken.has(c.label));

  return (
    <>
      <TopBar
        back="/people"
        label={t("common.back")}
        right={
          <Link href={withParam("edit")} scroll={false} aria-label={t("folder.edit")} className={`${TOP_ICON_BTN} active:opacity-60`}>
            <Icon name="pencil" size={21} strokeWidth={1.8} />
          </Link>
        }
      />

      {/* 카드 뒤 연보라 한 장은 카드 안(overflow-hidden)에 못 넣으니 같은 층에서 뒤에 깐다 */}
      <div className="relative mx-4 mt-4 flex flex-1 flex-col">
        <span aria-hidden="true" className="absolute inset-x-[18px] -top-[9px] h-[34px] rounded-[18px] bg-[#E4DFFA]" />
        <section className="relative flex flex-1 flex-col overflow-hidden rounded-[28px] bg-white px-5 pt-5 shadow-card">
          <span aria-hidden="true" className="absolute -right-[22px] -top-[30px] h-[150px] w-[150px] rounded-full bg-violet-pale" />
          <div aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5">
            <Mascot pose={4} size={104} />
          </div>
          <div className="relative flex flex-1 flex-col">
            <FolderBoard
              folderId={folder.id}
              folderName={folder.name}
              all={all}
              memberIds={memberIds}
              chips={chips}
              byName={byName}
              here={here}
              locale={locale}
              labels={{
                remove: t("folder.removeMember", { name: "{name}" }),
                removed: t("folder.removed"),
                add: t("folder.addMember", { name: "{name}" }),
                added: t("folder.added", { name: "{name}" }),
                count: t("folder.count", { n: "{n}" }),
                emptyWho: t("folder.emptyWho"),
                addOther: t("home.startOther"),
                others: t("folder.others"),
                more: t("folder.more"),
                newPerson: t("folder.newPerson"),
                sortSoon: t("folder.sortSoon"),
                sortName: t("folder.sortName"),
                error: t("common.error"),
              }}
            />
          </div>
        </section>
      </div>

      <FolderSheets
        folder={folder}
        open={open}
        back={here}
        people={people}
        sheet={folderSheetLabels(t)}
        labels={{
          title: t("folder.addPeople"),
          search: t("people.search"),
          addN: t("folder.addN", { n: "{n}" }),
          done: t("folder.done"),
          close: t("common.close"),
          error: t("common.error"),
        }}
      />
    </>
  );
}
