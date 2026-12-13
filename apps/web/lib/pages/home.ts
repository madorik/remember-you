import "server-only";
import { isAdminAccount } from "@/lib/admin";
import { todayIn } from "@readme/core";
import { listPeople, openNote, requireSession, todayFor, unreadAnswers } from "@/lib/data";
import { groupMemos, type MemoRow } from "@/lib/recent-memos";
import type { HomeData, RecentMemo } from "./home.data";

/** 홈에 보일 최근 메모 수(두 줄) */
const MEMO_SHOWN = 4;
/** 같은 글을 사람마다 한 건씩 남기니(여러 사람에게 쓴 메모) 한 장으로 묶기 전의 건수는 넉넉히 읽는다 */
const MEMO_READ = 40;

/** 홈: 사람들·아직 안 본 답장·최근 메모 */
export async function loadHome(): Promise<HomeData> {
  const s = await requireSession();
  const today = todayFor(s.profile);
  const [people, answers, rows] = await Promise.all([
    listPeople(s),
    s.tx((q) => unreadAnswers(q, s.user.id)),
    // 글이 풀리지 않는 메모(열쇠가 다른 것)는 건너뛰고, 같은 글은 한 장으로 묶으니 몇 개 더 읽는다
    s.tx((q) => q<{ id: string; contact_id: string; payload: unknown; created_at: Date }>("select id, contact_id, payload, created_at from notes where author_id = $1 order by created_at desc, id desc limit $2", [s.user.id, MEMO_READ])),
  ]);
  const order = new Map(people.map((p, i) => [p.contactId, i]));
  const rank = (id: string) => order.get(id) ?? Number.MAX_SAFE_INTEGER;
  const readable: MemoRow[] = [];
  for (const r of rows) {
    if (!order.has(r.contact_id)) continue;
    const body = openNote(r.payload, s.user.id, r.contact_id)?.body.trim() ?? "";
    if (body) readable.push({ id: r.id, contactId: r.contact_id, body, at: new Date(r.created_at) });
  }
  const memos: RecentMemo[] = groupMemos(readable)
    .slice(0, MEMO_SHOWN)
    .map((g) => ({ id: g.id, contactIds: [...g.contactIds].sort((a, b) => rank(a) - rank(b)), body: g.body, at: todayIn(s.profile.timeZone, g.at) }));
  return {
    locale: s.profile.locale,
    avatar: s.profile.avatar,
    today,
    people,
    answers,
    memos,
    isAdmin: isAdminAccount(s.user),
  };
}
