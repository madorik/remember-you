import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_REVIEW, GAP_MS, MAX_ASKS, MIN_DAYS, MIN_MEMOS, SAVED_FRESH_MS, noteAsked, noteDay, noteMemo, parseReview, reviewDue, reviewSource, reviewWhy, savedFresh, type ReviewState } from "../review";

const NOW = Date.UTC(2026, 10, 22);
const days = (n: number) => Array.from({ length: n }, (_, i) => `2026-11-${String(10 + i).padStart(2, "0")}`);
const used = (n: number, asked: number[] = [], memos = 0): ReviewState => ({ days: days(n), memos, asked });
const wrote = (memos: number, asked: number[] = []): ReviewState => ({ days: days(1), memos, asked });

test("이틀을 열어 보거나 메모를 둘 저장하기 전에는 묻지 않는다", () => {
  assert.equal(MIN_DAYS, 2);
  assert.equal(MIN_MEMOS, 2);
  assert.equal(reviewDue(EMPTY_REVIEW, NOW), false);
  assert.equal(reviewDue(used(MIN_DAYS - 1), NOW), false);
  assert.equal(reviewDue(used(MIN_DAYS), NOW), true);
});

test("열어 본 날(2일 이상) 또는 저장한 메모(2개 이상) 중 하나면 된다: 까닭은 days · memos · both", () => {
  // 첫날 하루만 열었고 메모 하나: 아니다
  assert.equal(reviewDue(wrote(1), NOW), false);
  assert.equal(reviewWhy(wrote(1)), null);
  // 첫날이어도 메모 둘: 된다(메모 때문)
  assert.equal(reviewDue(wrote(MIN_MEMOS), NOW), true);
  assert.equal(reviewWhy(wrote(MIN_MEMOS)), "memos");
  // 메모 없이 이틀: 된다(날수 때문)
  assert.equal(reviewDue(used(2, [], 0), NOW), true);
  assert.equal(reviewWhy(used(2, [], 0)), "days");
  // 메모 하나 + 하루: 아니다. 메모 하나 + 이틀: 날수 때문
  assert.equal(reviewDue(used(1, [], 1), NOW), false);
  assert.equal(reviewWhy(used(2, [], 1)), "days");
  // 둘 다
  assert.equal(reviewWhy(used(3, [], 5)), "both");
});

test("메모 수가 많아도 90일 간격과 평생 3번은 그대로다", () => {
  assert.equal(reviewDue(wrote(5, [NOW - GAP_MS + 1]), NOW), false);
  assert.equal(reviewDue(wrote(5, [NOW - GAP_MS]), NOW), true);
  const long = GAP_MS * 2;
  const three = [NOW - long * 3, NOW - long * 2, NOW - long];
  assert.equal(reviewDue(wrote(5, three), NOW), false);
});

test("메모는 하나씩 세고 99에서 멈춘다", () => {
  let s = EMPTY_REVIEW;
  for (let i = 0; i < 150; i++) s = noteMemo(s);
  assert.equal(s.memos, 99);
  assert.equal(noteMemo(EMPTY_REVIEW).memos, 1);
  assert.equal(noteMemo(noteMemo(EMPTY_REVIEW)).memos, MIN_MEMOS);
});

test("이용 기록의 source는 순간_까닭이고 20자 안이다", () => {
  assert.equal(reviewSource("saved", "memos"), "saved_memos");
  assert.equal(reviewSource("answer", "both"), "answer_both");
  for (const m of ["saved", "answer"] as const) for (const w of ["days", "memos", "both"] as const) assert.match(reviewSource(m, w), /^[a-z_]{1,20}$/);
});

test("한 번 물은 뒤 90일 안에는 다시 묻지 않는다", () => {
  assert.equal(reviewDue(used(5, [NOW - GAP_MS + 1]), NOW), false);
  assert.equal(reviewDue(used(5, [NOW - GAP_MS]), NOW), true);
});

test("평생 세 번까지만 묻는다", () => {
  const long = GAP_MS * 2;
  const three = [NOW - long * 3, NOW - long * 2, NOW - long];
  assert.equal(three.length, MAX_ASKS);
  assert.equal(reviewDue(used(5, three), NOW), false);
  assert.equal(reviewDue(used(5, three.slice(1)), NOW), true);
});

test("같은 날을 두 번 적어도 하루로 센다", () => {
  const once = noteDay(EMPTY_REVIEW, "2026-11-22");
  assert.deepEqual(noteDay(once, "2026-11-22").days, ["2026-11-22"]);
  assert.equal(noteDay(once, "2026-11-23").days.length, 2);
});

test("날짜는 최근 10개만 남기고, 그래도 며칠 써 본 것으로 본다", () => {
  let s = EMPTY_REVIEW;
  for (let i = 1; i <= 15; i++) s = noteDay(s, `2026-11-${String(i).padStart(2, "0")}`);
  assert.equal(s.days.length, 10);
  assert.equal(s.days[0], "2026-11-06");
  assert.equal(reviewDue(s, NOW), true);
});

test("띄운 시각은 세 개까지만 남긴다", () => {
  let s = used(5);
  for (let i = 1; i <= 5; i++) s = noteAsked(s, NOW + i);
  assert.deepEqual(s.asked, [NOW + 3, NOW + 4, NOW + 5]);
});

test("깨졌거나 이상한 저장값은 빈 상태로 본다", () => {
  assert.deepEqual(parseReview(null), EMPTY_REVIEW);
  assert.deepEqual(parseReview("{깨진 글자"), EMPTY_REVIEW);
  assert.deepEqual(parseReview("null"), EMPTY_REVIEW);
  assert.deepEqual(parseReview(JSON.stringify({ days: ["오늘", 3, "2026-11-22"], asked: ["a", 5, null] })), { days: ["2026-11-22"], memos: 0, asked: [5] });
  assert.deepEqual(parseReview(JSON.stringify({ days: "x", asked: {} })), EMPTY_REVIEW);
  assert.deepEqual(parseReview(JSON.stringify({ memos: "많이" })), EMPTY_REVIEW);
  assert.deepEqual(parseReview(JSON.stringify({ memos: -3 })), EMPTY_REVIEW);
});

test("memos가 없던 예전 저장값은 0으로 읽고 나머지는 그대로 둔다", () => {
  const old = JSON.stringify({ days: ["2026-11-20", "2026-11-21"], asked: [123] });
  assert.deepEqual(parseReview(old), { days: ["2026-11-20", "2026-11-21"], memos: 0, asked: [123] });
  // 옛 값으로도 이틀이면 부탁할 수 있다(3일 → 2일로 넓어졌다)
  assert.equal(reviewDue(parseReview(JSON.stringify({ days: ["2026-11-20", "2026-11-21"], asked: [] })), NOW), true);
  // 새 값은 되돌려 읽어도 같다
  assert.deepEqual(parseReview(JSON.stringify({ days: ["2026-11-20"], memos: 4.9, asked: [] })), { days: ["2026-11-20"], memos: 4, asked: [] });
});

test("저장한 직후에만 '기록을 저장한 순간'으로 친다", () => {
  assert.equal(savedFresh(NOW - 1000, NOW), true);
  assert.equal(savedFresh(NOW - SAVED_FRESH_MS - 1, NOW), false);
  assert.equal(savedFresh(NOW + 5000, NOW), false);
  assert.equal(savedFresh(Number.NaN, NOW), false);
});
