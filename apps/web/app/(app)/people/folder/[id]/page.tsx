import { FolderView } from "@/components/pages/FolderView";
import { loadFolder } from "@/lib/pages/folder";
import { firstParams } from "@/lib/pages/routes";

// 폴더 하나: 하얀 카드 한 장(얼굴 겹침 · 이름 · 몇 명, 비면 처음 사람 칩, 들면 생일 가까운 순/이름순 줄, 점선 밑 '적어 둔 사람'을 눌러 바로 넣기)
export default async function FolderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <FolderView {...await loadFolder({ params: await params, searchParams: firstParams(await searchParams) })} />;
}
