import { PersonView } from "@/components/pages/PersonView";
import { loadPerson } from "@/lib/pages/person";
import { firstParams } from "@/lib/pages/routes";

// 이 화면의 메모 고치기·'기억해 둘 것 찾기'가 AI가 읽는 제안(proposeSaved)을 서버 동작으로 기다린다(최대 25초): 서버 동작은 부른 화면의 시간 한도를 따른다
export const maxDuration = 60;

export default async function PersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PersonView {...await loadPerson({ params: await params, searchParams: firstParams(await searchParams) })} />;
}
