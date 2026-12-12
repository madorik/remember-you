import "server-only";
import { isAdminAccount } from "@/lib/admin";
import { todayIn } from "@readme/core";
import { listPeople, openNote, requireSession, todayFor, unreadAnswers } from "@/lib/data";
import type { HomeData, RecentMemo } from "./home.data";

/** 홈에 보일 최근 메모 수(두 줄) */
const MEMO_SHOWN = 4;

/** 홈: 사람들·아직 안 본 답장·최근 메모 */
export async function loadHome(): Promise<HomeData> {
  const s = await requireSession();
  const today = todayFor(s.profile);
  const [people, answers, rows] = await Promise.all([
    listPeople(s),
    s.tx((q) => unreadAnswers(q, s.user.id)),
    // 글이 풀리지 않는 메모(열쇠가 다른 것)는 건너뛰니 몇 개 더 읽는다
    s.tx((q) => q<{ id: string; contact_id: string; payload: unknown; created_at: Date }>("select id, contact_id, payload, created_at from notes where author_id = $1 order by created_at desc limit $2", [s.user.id, MEMO_SHOWN * 2])),
  ]);
  const known = new Set(people.map((p) => p.contactId));
  const memos: RecentMemo[] = [];
  for (const r of rows) {
    if (!known.has(r.contact_id)) continue;
    const body = openNote(r.payload, s.user.id, r.contact_id)?.body.trim() ?? "";
    if (!body) continue;
    memos.push({ id: r.id, contactId: r.contact_id, body, at: todayIn(s.profile.timeZone, new Date(r.created_at)) });
    if (memos.length === MEMO_SHOWN) break;
  }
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
