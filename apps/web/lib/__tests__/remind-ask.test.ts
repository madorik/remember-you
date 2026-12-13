import assert from "node:assert/strict";
import { test } from "node:test";
import type { PersonDates } from "@readme/core";
import { PENDING_FRESH_MS, REMIND_HOLD_MS, parsePending, pendingFor, pendingFresh, remindBlocksReview, remindLine } from "../remind-ask";

const NOW = Date.UTC(2026, 11, 13);
const today = { y: 2026, m: 12, d: 13 };
const solar = (month: number, day: number, year?: number) => ({ calendar: "solar" as const, month, day, ...(year ? { year } : {}) });
const mom = (p: Partial<PersonDates>): PersonDates => ({ contactId: "c1", name: "엄마", ...p });

test("안내 문구: 가장 가까운 생일을 짚고, 알림 시점은 설정의 가장 이른 시점(기본 1주일 전)", () => {
  // 생일이 20일 뒤(1월 2일): 기본 알림 시점 {7, 0} → 7일 전
  assert.deepEqual(remindLine(mom({ birthday: solar(1, 2) }), today, [7, 0], "ko"), { event: "엄마 생일", n: 7 });
  // 2주 전도 켜 둔 사람은 2주 전(가장 이른 알림이 처음 간다)
  assert.deepEqual(remindLine(mom({ birthday: solar(1, 2) }), today, [14, 7, 0], "ko"), { event: "엄마 생일", n: 14 });
  // 켜 둔 시점이 아직 안 지난 것 중에서: 생일이 10일 뒤면 2주 전은 이미 지났으니 1주일 전
  assert.deepEqual(remindLine(mom({ birthday: solar(12, 23) }), today, [14, 7, 0], "ko"), { event: "엄마 생일", n: 7 });
});

test("안내 문구: 알림 시점이 이미 지난 날은 짚지 않는다(3일 뒤 생일에 '7일 전'은 거짓말) — 다음 날이 있으면 그것, 없으면 null", () => {
  assert.equal(remindLine(mom({ birthday: solar(12, 16) }), today, [7, 0], "ko"), null);
  // 당일만 켠 사람은 몇 일 전 알림이 없다
  assert.equal(remindLine(mom({ birthday: solar(1, 2) }), today, [0], "ko"), null);
  assert.deepEqual(
    remindLine(mom({ birthday: solar(12, 16), anniversaries: [{ label: "결혼기념일", spec: solar(3, 1) }] }), today, [7, 0], "ko"),
    { event: "엄마 결혼기념일", n: 7 },
  );
});

test("안내 문구: 날이 없으면 null, 큰 생일은 그 이름으로, 연도를 아는 기념일은 주년까지", () => {
  assert.equal(remindLine(mom({}), today, [7, 0], "ko"), null);
  // 1957년생은 2027년 1월 2일에 만 70세: 칠순
  assert.deepEqual(remindLine(mom({ birthday: solar(1, 2, 1957) }), today, [7, 0], "ko"), { event: "엄마 칠순", n: 7 });
  assert.deepEqual(remindLine(mom({ anniversaries: [{ label: "결혼기념일", spec: solar(1, 2, 2017) }] }), today, [7, 0], "ko"), { event: "엄마 결혼기념일 10주년", n: 7 });
});

test("방금 첫 메모를 저장했다는 표시: 깨졌거나 모양이 틀리면 없는 것", () => {
  assert.equal(parsePending(null), null);
  assert.equal(parsePending("{깨진"), null);
  assert.equal(parsePending("null"), null);
  assert.equal(parsePending(JSON.stringify({ ids: [], at: NOW })), null);
  assert.equal(parsePending(JSON.stringify({ ids: ["a"], at: "지금" })), null);
  assert.deepEqual(parsePending(JSON.stringify({ ids: ["a", 3, "b"], at: NOW })), { ids: ["a", "b"], at: NOW, welcome: false });
  assert.deepEqual(parsePending(JSON.stringify({ ids: ["a"], at: NOW, welcome: true })), { ids: ["a"], at: NOW, welcome: true });
});

test("표시는 저장한 직후 한동안만 살아 있고, 방금 저장한 사람 화면에서만 쓴다", () => {
  const p = { ids: ["c1", "c2"], at: NOW, welcome: false };
  assert.equal(pendingFresh(p, NOW + 1000), true);
  assert.equal(pendingFresh(p, NOW + PENDING_FRESH_MS), true);
  assert.equal(pendingFresh(p, NOW + PENDING_FRESH_MS + 1), false);
  assert.equal(pendingFresh(p, NOW - 1), false);
  assert.equal(pendingFresh(null, NOW), false);
  assert.equal(pendingFor(p, "c2", NOW + 1000), true);
  assert.equal(pendingFor(p, "c3", NOW + 1000), false);
  assert.equal(pendingFor(p, "c1", NOW + PENDING_FRESH_MS + 1), false);
  assert.equal(pendingFor(null, "c1", NOW), false);
});

test("알림 안내가 곧 뜨거나 막 떴으면 리뷰 부탁은 쉰다(한 화면에 시트·OS 창은 하나)", () => {
  const pending = { ids: ["c1"], at: NOW - 1000, welcome: false };
  // 표시가 살아 있다(안내가 아직 결정 전)
  assert.equal(remindBlocksReview(pending, 0, NOW), true);
  // 표시가 오래됐고 띄운 적도 없다: 쉬지 않는다
  assert.equal(remindBlocksReview({ ...pending, at: NOW - PENDING_FRESH_MS - 1 }, 0, NOW), false);
  assert.equal(remindBlocksReview(null, 0, NOW), false);
  // 안내를 띄우기로 정한 뒤(표시는 지워졌다) 일정 시간은 쉰다
  assert.equal(remindBlocksReview(null, NOW - 1000, NOW), true);
  assert.equal(remindBlocksReview(null, NOW - REMIND_HOLD_MS, NOW), true);
  assert.equal(remindBlocksReview(null, NOW - REMIND_HOLD_MS - 1, NOW), false);
  // 미래 시각(시계가 어긋남)은 믿지 않는다
  assert.equal(remindBlocksReview(null, NOW + 5000, NOW), false);
});
