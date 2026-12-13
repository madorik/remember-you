// 홈 '최근 메모': 한 번 적은 메모는 사람마다 한 건씩 남으니(메모 쓰기에서 여러 사람을 고르면 사람 수만큼), 같은 글이 줄줄이 나오지 않게 한 장으로 묶는다.
// 서버(lib/pages/home.ts)가 쓰는 순수 로직이라 서버 전용 모듈을 들이지 않는다

/** 같은 메모로 보는 시간 폭(ms): 한 트랜잭션에서 저장하면 만든 때가 같지만, 사람을 못 골라 '기억해 두기'로 저장할 때는 사람마다 따로 몇 초~몇 분 사이를 두고 남을 수 있다 */
export const SAME_MEMO_MS = 10 * 60_000;

/** 메모 한 건(작성자는 같은 사람의 것만 읽는다) */
export interface MemoRow {
  id: string;
  contactId: string;
  /** 풀어 읽은 글 */
  body: string;
  /** 만든 때 */
  at: Date;
}

/** 한 장으로 묶은 메모: 가장 새 건을 기준으로 같은 글을 같은 시간 폭 안에 남긴 건들 */
export interface MemoGroup {
  /** 가장 새 건의 id(카드의 열쇠) */
  id: string;
  /** 이 글이 들어간 사람들(contactId, 중복 없이 먼저 만난 차례) */
  contactIds: string[];
  body: string;
  /** 가장 새 건을 만든 때 */
  at: Date;
}

/**
 * 메모 건들(가장 새 것부터)을 같은 글끼리 묶는다: 글이 앞뒤 공백까지 똑같고, 묶음의 가장 새 건보다 window(기본 10분) 안에 만든 건만 같은 묶음이다(꼬리를 이어 늘리지 않는다).
 * 같은 사람에게 같은 글을 그 안에 두 번 남겨도 그 사람은 한 번만 센다. 묶음은 가장 새 건이 먼저 나온 차례
 */
export function groupMemos(rows: readonly MemoRow[], window = SAME_MEMO_MS): MemoGroup[] {
  const groups: MemoGroup[] = [];
  for (const r of rows) {
    const body = r.body.trim();
    if (!body) continue;
    const at = r.at.getTime();
    const hit = groups.find((g) => g.body === body && g.at.getTime() - at <= window && g.at.getTime() >= at);
    if (hit) {
      if (!hit.contactIds.includes(r.contactId)) hit.contactIds.push(r.contactId);
    } else groups.push({ id: r.id, contactIds: [r.contactId], body, at: r.at });
  }
  return groups;
}
