// 첫 메모 뒤 '알림 받기' 안내(components/RemindAsk.tsx)가 쓰는 순수 부분(서버·화면이 같이 쓴다, 서버 전용 모듈을 들이지 않는다):
// 어떤 날을 짚어 물을지, '방금 첫 메모를 저장했다'는 표시(탭 저장소), '이미 한 번 보였다'는 표시(기기 저장소).
// 안내는 계정이 아니라 기기에서 한 번이다: 알림 허락(OS·브라우저)이 기기마다 따로라서 기기에 적어 둔다

import { eventTitle, upcomingEvents, type Locale, type PersonDates, type ReminderOffset, type YMD } from "@readme/core";

/** 안내에서 짚을 다가오는 날: 문구는 "{event} {n}일 전에 알려 드릴까요?" */
export interface RemindLine {
  /** "엄마 생일" */
  event: string;
  /** 며칠 전 알림인지(설정의 알림 시점 중 하나) */
  n: number;
}

/**
 * 그 사람의 다가오는 생일·기념일 중 가장 가까운 것과, 그 알림이 실제로 갈 시점(설정의 알림 시점 중 아직 안 지난 가장 이른 것).
 * 알림 시점이 이미 지난 날(7일 전 알림인데 생일이 3일 뒤)은 건너뛴다: 그 날에 '7일 전에 알려 드릴게요'는 거짓말이 된다.
 * 짚을 날이 없으면 null(안내는 '챙길 날 다가오면'으로 묻는다)
 */
export function remindLine(person: PersonDates, today: YMD, offsets: readonly ReminderOffset[], locale: Locale): RemindLine | null {
  const lead = offsets.filter((o) => o > 0).sort((a, b) => b - a);
  for (const e of upcomingEvents([person], today)) {
    const n = lead.find((o) => o <= e.daysUntil);
    if (n !== undefined) return { event: eventTitle(locale, e), n };
  }
  return null;
}

// ── 방금 첫 메모를 저장했다는 표시(탭 저장소) ────────────────────────────
// 메모를 저장한 화면(메모 쓰기·온보딩)이 남기고, 안내를 띄울 사람 화면이 읽는다.

export const PENDING_KEY = "rm_remind_pending";
/** 이 시간이 지나면 잊는다(저장하고 한참 뒤 사람 화면에서 갑자기 묻지 않게) */
export const PENDING_FRESH_MS = 30 * 60_000;

export interface RemindPending {
  /** 방금 메모가 들어간 사람(contactId) */
  ids: string[];
  /** 저장한 때(ms) */
  at: number;
  /** 온보딩의 첫 메모라 사람 화면에 환영 알림이 뜬다(그 알림이 지나간 뒤에 묻는다) */
  welcome: boolean;
}

/** 저장된 글자를 표시로(깨졌거나 모양이 틀리면 null) */
export function parsePending(raw: string | null): RemindPending | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<RemindPending> | null;
    if (!v || !Array.isArray(v.ids) || typeof v.at !== "number" || !Number.isFinite(v.at)) return null;
    const ids = v.ids.filter((x): x is string => typeof x === "string");
    return ids.length ? { ids, at: v.at, welcome: v.welcome === true } : null;
  } catch {
    return null;
  }
}

/** 이 표시가 아직 살아 있나(너무 오래됐거나 미래 시각이면 아니다) */
export function pendingFresh(p: RemindPending | null, now: number): p is RemindPending {
  return !!p && p.at <= now && now - p.at <= PENDING_FRESH_MS;
}

/** 이 사람 화면에서 안내를 띄울 차례인가: 방금 저장한 사람 중 하나이고 표시가 살아 있다 */
export function pendingFor(p: RemindPending | null, contactId: string, now: number): p is RemindPending {
  return pendingFresh(p, now) && p.ids.includes(contactId);
}

function readPending(): RemindPending | null {
  try {
    return parsePending(sessionStorage.getItem(PENDING_KEY));
  } catch {
    return null;
  }
}

/** 첫 메모를 저장한 자리에서 부른다: 방금 메모가 들어간 사람들을 적어 둔다 */
export function markRemindPending(ids: string[], welcome: boolean): void {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ids, at: Date.now(), welcome } satisfies RemindPending));
  } catch {
    /* 저장소를 못 쓰면 안내만 건너뛴다 */
  }
}

/** 이 사람 화면이 안내를 띄울 차례면 그 표시(아니면 null). 표시는 지우지 않는다: 지우는 건 안내가 끝난 뒤(clearRemindPending) */
export function peekRemindPending(contactId: string): RemindPending | null {
  const p = readPending();
  return pendingFor(p, contactId, Date.now()) ? p : null;
}

/** 안내를 띄웠거나 건너뛰기로 정했으면 표시를 지운다(한 번 쓰면 끝) */
export function clearRemindPending(): void {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* 그만 */
  }
}

/** 안내가 곧 물어볼 차례인가(살아 있는 표시가 있다): 이 동안 앱이 맥락 없는 OS 알림 허락 창을 먼저 띄우지 않는다 */
export function remindAskPending(): boolean {
  return pendingFresh(readPending(), Date.now());
}

// ── 이미 한 번 보였다는 표시(기기 저장소) ───────────────────────────────

export const SHOWN_KEY = "rm_remind_ask";

/** 이 기기에서 안내를 이미 보였나(허락했든 나중에를 눌렀든 닫았든 한 번뿐) */
export function remindAskShown(): boolean {
  try {
    return localStorage.getItem(SHOWN_KEY) !== null;
  } catch {
    // 저장소를 못 쓰는 기기에서는 매번 묻게 되니 아예 묻지 않는다
    return true;
  }
}

/** 안내를 띄우는 순간 적는다(앱을 그냥 닫아도 다시 뜨지 않게 답을 기다리지 않는다) */
export function markRemindAskShown(): void {
  try {
    localStorage.setItem(SHOWN_KEY, String(Date.now()));
  } catch {
    /* 그만 */
  }
}

// ── 같은 화면에서 다른 부탁과 겹치지 않게 ───────────────────────────────────
// '알림 받기' 안내가 곧 뜨거나 막 떴으면, 스토어 리뷰 부탁(components/ReviewAsk)은 이번에는 비켜 간다: 한 화면에 시트나 OS 창은 하나만.

/** 안내를 띄우기로 정한 뒤 이 시간 동안은 리뷰를 부탁하지 않는다 */
export const REMIND_HOLD_MS = 10 * 60_000;

let holdAt = 0;

/** 안내를 띄우기로 정했을 때 부른다(이번 앱 실행 안에서만 기억한다) */
export function holdForRemindAsk(now = Date.now()): void {
  holdAt = now;
}

/** 안내가 곧 뜰 표시가 살아 있거나(pending) 방금 띄우기로 했으면(heldAt) 리뷰 부탁은 쉰다 */
export function remindBlocksReview(pending: RemindPending | null, heldAt: number, now: number): boolean {
  if (pendingFresh(pending, now)) return true;
  return heldAt > 0 && now >= heldAt && now - heldAt <= REMIND_HOLD_MS;
}

/** 지금 리뷰 부탁을 쉬어야 하나 */
export function reviewShouldWait(): boolean {
  return remindBlocksReview(readPending(), holdAt, Date.now());
}
