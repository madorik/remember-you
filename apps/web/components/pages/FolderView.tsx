import Link from "@/components/AppLink";
import { FolderMembers } from "@/app/(app)/people/folder/[id]/FolderMembers";
import { FolderSheets } from "@/app/(app)/people/folder/[id]/FolderSheets";
import { TOP_ICON_BTN, TopBar } from "@/components/chrome";
import { FolderArt } from "@/components/FolderArt";
import { Icon } from "@/components/marks";
import { ListNotebook } from "@/components/PersonRow";
import { folderSheetLabels } from "@/lib/folders";
import type { FolderData } from "@/lib/pages/folder.data";
import { makeT } from "@/lib/t";

// 폴더 하나(시안이 없어 사람들 P1과 같은 톤): 위 줄(뒤로·고치기) · 폴더 그림(든 사람 얼굴이 빼꼼) + 이름 + 몇 명 · 스프링 노트 한 권(생일 가까운 순/이름순, 든 사람 줄, 끝에 사람 넣기)
export function FolderView({ locale, folder, rows, byName, memberIds, people, open }: FolderData) {
  const t = makeT(locale);
  const here = `/people/folder/${folder.id}${byName ? "?sort=name" : ""}`;
  const withParam = (key: string) => `${here}${byName ? "&" : "?"}${key}=1`;
  const faces = rows.map((r) => ({ key: r.contactId, avatar: r.avatar, label: r.name }));
  // 정렬 토글(노트 맨 위 알약 두 칸): 고른 쪽은 보라
  const seg = (on: boolean) => `flex h-[34px] flex-1 items-center justify-center whitespace-nowrap rounded-full text-[13px] font-bold ${on ? "bg-violet" : "text-violet-ink"}`;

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

      <div className="flex items-center gap-4 pl-[22px] pr-4 pt-2">
        <FolderArt icon={folder.icon} color={folder.color} size={96} faces={faces} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="line-clamp-2 break-words text-[28px] font-extrabold leading-[1.15] tracking-[-0.045em]">{folder.name}</h1>
          <span className="text-[13px] font-semibold leading-[1.2] text-muted">{t("folder.count", { n: memberIds.length })}</span>
        </div>
      </div>

      <ListNotebook mascot={false} above={127} minHeight={480}>
        {memberIds.length > 1 ? (
          <div className="mb-1 mt-1 flex gap-1 rounded-full bg-violet-pale p-1">
            <Link href={`/people/folder/${folder.id}`} replace scroll={false} aria-current={!byName ? "true" : undefined} className={seg(!byName)}>
              {t("folder.sortSoon")}
            </Link>
            <Link href={`/people/folder/${folder.id}?sort=name`} replace scroll={false} aria-current={byName ? "true" : undefined} className={seg(byName)}>
              {t("folder.sortName")}
            </Link>
          </div>
        ) : null}
        <FolderMembers
          folderId={folder.id}
          rows={rows}
          here={here}
          locale={locale}
          labels={{
            remove: t("folder.removeMember", { name: "{name}" }),
            removed: t("folder.removed"),
            addPeople: t("folder.addPeople"),
            error: t("common.error"),
          }}
        />
      </ListNotebook>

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
