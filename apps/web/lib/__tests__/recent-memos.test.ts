import assert from "node:assert/strict";
import { test } from "node:test";
import { SAME_MEMO_MS, groupMemos, type MemoRow } from "../recent-memos";

const T0 = Date.UTC(2026, 11, 13, 1, 0, 0);
const row = (id: string, contactId: string, body: string, ms: number): MemoRow => ({ id, contactId, body, at: new Date(T0 - ms) });

test("한 번에 여러 사람에게 남긴 같은 글(만든 때가 같다)은 한 장으로 묶고 사람은 먼저 만난 차례", () => {
  const g = groupMemos([row("n1", "mom", "마라탕 좋아함", 0), row("n2", "dad", "마라탕 좋아함", 0), row("n3", "jisu", "마라탕 좋아함", 0)]);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0], { id: "n1", contactIds: ["mom", "dad", "jisu"], body: "마라탕 좋아함", at: new Date(T0) });
});

test("글이 다르면 따로, 묶은 뒤에도 가장 새 묶음부터의 차례는 그대로", () => {
  const g = groupMemos([row("a", "mom", "A", 0), row("b", "mom", "B", 1000), row("c", "dad", "A", 2000)]);
  assert.deepEqual(
    g.map((x) => [x.id, x.contactIds]),
    [
      ["a", ["mom", "dad"]],
      ["b", ["mom"]],
    ],
  );
});

test("저장을 사람마다 따로 해 몇 초~몇 분 차이가 나도(10분 안) 한 장이고, 10분을 넘으면 따로다", () => {
  const near = groupMemos([row("n1", "mom", "글", 0), row("n2", "dad", "글", 45_000), row("n3", "jisu", "글", SAME_MEMO_MS)]);
  assert.equal(near.length, 1);
  assert.deepEqual(near[0]!.contactIds, ["mom", "dad", "jisu"]);
  const far = groupMemos([row("n1", "mom", "글", 0), row("n2", "dad", "글", SAME_MEMO_MS + 1)]);
  assert.deepEqual(
    far.map((x) => x.contactIds),
    [["mom"], ["dad"]],
  );
});

test("시간 폭은 묶음의 가장 새 건 기준이다: 꼬리를 이어 늘리지 않는다", () => {
  const g = groupMemos([row("n1", "a", "글", 0), row("n2", "b", "글", 6 * 60_000), row("n3", "c", "글", 12 * 60_000)]);
  assert.deepEqual(
    g.map((x) => x.contactIds),
    [["a", "b"], ["c"]],
  );
});

test("같은 사람에게 같은 글을 두 번 남겨도 그 사람은 한 번만 센다", () => {
  const g = groupMemos([row("n1", "mom", "글", 0), row("n2", "mom", "글", 1000)]);
  assert.equal(g.length, 1);
  assert.deepEqual(g[0]!.contactIds, ["mom"]);
});

test("글의 앞뒤 공백은 무시하고, 빈 글은 건너뛰며, 중간 글자가 다르면 다른 메모다", () => {
  const g = groupMemos([row("n1", "a", " 글\n", 0), row("n2", "b", "글", 0), row("n3", "c", "", 0), row("n4", "d", "글 ", 0), row("n5", "e", "글!", 0)]);
  assert.deepEqual(
    g.map((x) => x.contactIds),
    [["a", "b", "d"], ["e"]],
  );
  assert.equal(g[0]!.body, "글");
});

test("한 건뿐이면 그대로 한 장", () => {
  assert.deepEqual(groupMemos([row("n1", "mom", "글", 0)]), [{ id: "n1", contactIds: ["mom"], body: "글", at: new Date(T0) }]);
  assert.deepEqual(groupMemos([]), []);
});
