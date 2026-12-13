import "server-only";
import { aiConfigured } from "@/lib/ai";
import { folderName, listFolders, requireSession } from "@/lib/data";
import { FIRST_SPEC, isFirstPerson } from "@/lib/first-people";
import { makeT } from "@/lib/t";
import type { PersonNewData } from "./person-new.data";
import type { PageInput } from "./routes";

/**
 * 직접 적어 두기: 처음 넣을 폴더 목록.
 * 주소 ?first=mom 같은 처음 사람 칩(홈의 '누구부터 챙겨 볼까요?', 빈 폴더의 '누구부터 넣어 볼까요?')에서 오면 그 이름·기본 폴더·얼굴이 미리 채워진다. ?name=은 이름만.
 * 주소 ?folder=<폴더 id>(폴더 화면에서 옴)가 내 폴더면 칩의 기본 폴더 대신 그 폴더를 고르고, 닫거나 만든 뒤 그 폴더 화면으로 돌아간다
 */
export async function loadPersonNew({ searchParams: sp }: PageInput): Promise<PersonNewData> {
  const s = await requireSession();
  const t = makeT(s.profile.locale);
  const folders = await s.tx((q) => listFolders(q, s.user.id));
  const first = isFirstPerson(sp.first) ? FIRST_SPEC[sp.first] : null;
  const from = folders.find((f) => f.id === sp.folder) ?? null;
  return {
    locale: s.profile.locale,
    folders: folders.map((f) => ({ id: f.id, name: folderName(f, t) })),
    error: sp.error ?? null,
    name: first ? t(first.label) : (sp.name ?? null),
    folderId: from?.id ?? (first?.folder ? (folders.find((f) => f.builtin === first.folder)?.id ?? null) : null),
    backFolder: from?.id ?? null,
    avatar: first?.avatar ?? null,
    ai: aiConfigured(),
    xmas: !!sp.xmas,
  };
}
