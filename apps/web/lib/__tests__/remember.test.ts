import assert from "node:assert/strict";
import { test } from "node:test";
import type { DateSpec } from "@readme/core";
import type { CaptureItem } from "../capture-ai";
import { checkedCount, confirmKind, confirmLines, dateFromInput, defaultOff, dateInputValue, editableDate, groupState, lineCount, proposalText, proposalValue, toggleGroup, toggleLine, undoable, type ProposalGroup, type ProposalLine } from "../remember";

const item = (over: Partial<CaptureItem> = {}): CaptureItem => ({ who: { type: "existing", contactId: "mom", name: null }, op: "add", target: "taste.likes", text: "마라탕", codes: null, number: null, date: null, label: null, heard: null, ...over });
const line = (key: string, over: Partial<ProposalLine> = {}): ProposalLine => ({ key, op: "add", section: "taste", label: "좋아하는 음식", value: "마라탕", date: null, heard: null, item: item(), ...over });
const group = (key: string, id: string | null, lines: ProposalLine[], isNew = false): ProposalGroup => ({ key, id, name: key, isNew, lines });

test("줄 글: 더하기는 값 그대로, 바꾸기는 '~로 바꾸기', 빼기는 '~ 빼기'(값이 없으면 모두 지우기)", () => {
  assert.equal(proposalValue("add", "땅콩", "ko"), "땅콩");
  assert.equal(proposalValue("remove", "땅콩", "ko"), "땅콩 빼기");
  assert.equal(proposalValue("remove", "", "ko"), "모두 지우기");
  assert.equal(proposalValue("replace", "땅콩", "ko"), "땅콩으로 바꾸기", "받침 있으면 으로");
  assert.equal(proposalValue("replace", "우유", "ko"), "우유로 바꾸기", "받침 없으면 로");
  assert.equal(proposalValue("replace", "", "ko"), "");
  assert.equal(proposalText({ op: "remove", label: "알레르기", value: "땅콩" }, "ko"), "알레르기 · 땅콩 빼기");
  assert.equal(proposalText({ op: "add", label: "건강", value: "" }, "ko"), "건강");
});

test("고칠 수 있는 날짜: 양력이고 더하기·바꾸기이고 있는 날짜일 때만", () => {
  const d: DateSpec = { calendar: "solar", month: 12, day: 15 };
  assert.equal(editableDate(d, "add"), true);
  assert.equal(editableDate(d, "replace"), true);
  assert.equal(editableDate(d, "remove"), false);
  assert.equal(editableDate({ calendar: "lunar", month: 3, day: 5 }, "add"), false, "음력은 날짜 칸으로 고르기 어렵다");
  assert.equal(editableDate({ calendar: "solar", month: 2, day: 30 }, "add"), false, "없는 날짜");
  assert.equal(editableDate(null, "add"), false);
});

test("날짜 칸의 값: 해가 없으면 올해, 2월 29일이면 가까운 윤년", () => {
  assert.equal(dateInputValue({ calendar: "solar", month: 12, day: 15 }, 2026), "2026-12-15");
  assert.equal(dateInputValue({ calendar: "solar", month: 3, day: 5, year: 1992 }, 2026), "1992-03-05");
  assert.equal(dateInputValue({ calendar: "solar", month: 2, day: 29 }, 2026), "2028-02-29");
  assert.equal(dateInputValue({ calendar: "solar", month: 2, day: 29 }, 2028), "2028-02-29");
});

test("날짜 칸에서 고른 값: 한 번만 있는 날은 연월일 그대로, 생일은 월·일(태어난 해가 있었으면 그 해만 고른 대로)", () => {
  const plan: DateSpec = { calendar: "solar", month: 12, day: 15, year: 2026 };
  assert.deepEqual(dateFromInput("2026-12-22", plan, true), { calendar: "solar", month: 12, day: 22, year: 2026 });
  const birthday: DateSpec = { calendar: "solar", month: 12, day: 15 };
  assert.deepEqual(dateFromInput("2026-12-22", birthday, false), { calendar: "solar", month: 12, day: 22 }, "해를 지어내지 않는다");
  const withYear: DateSpec = { calendar: "solar", month: 3, day: 5, year: 1992 };
  assert.deepEqual(dateFromInput("1993-03-06", withYear, false), { calendar: "solar", month: 3, day: 6, year: 1993 });
  // 비었거나 모양이 틀리거나 없는 날짜는 받지 않는다
  assert.equal(dateFromInput("", plan, true), null);
  assert.equal(dateFromInput("12/22", plan, true), null);
  assert.equal(dateFromInput("2026-02-30", plan, true), null);
});

test("켜고 끄기: 줄 하나·한 사람 묶음(모두 켜져 있으면 모두 끄고, 아니면 모두 켠다)", () => {
  const g = group("엄마", "mom", [line("0"), line("1"), line("2")]);
  assert.equal(groupState(g, []), "all");
  assert.deepEqual(toggleLine([], "1"), ["1"]);
  assert.deepEqual(toggleLine(["1"], "1"), []);
  assert.equal(groupState(g, ["1"]), "some");
  assert.deepEqual(toggleGroup([], g), ["0", "1", "2"]);
  assert.equal(groupState(g, ["0", "1", "2"]), "none");
  assert.deepEqual(toggleGroup(["1"], g), [], "일부만 켜져 있으면 모두 켠다");
  assert.deepEqual(toggleGroup(["0", "1", "2"], g), []);
  // 다른 묶음의 꺼짐은 건드리지 않는다
  assert.deepEqual(toggleGroup(["9"], g), ["9", "0", "1", "2"]);
  assert.deepEqual(toggleGroup(["9", "1"], g), ["9"]);
});

test("켠 줄 수·전체 줄 수", () => {
  const groups = [group("엄마", "mom", [line("0"), line("1")]), group("아빠", null, [line("2")], true)];
  assert.equal(lineCount(groups), 3);
  assert.equal(checkedCount(groups, []), 3);
  assert.equal(checkedCount(groups, ["1", "2"]), 1);
  assert.equal(checkedCount(groups, ["0", "1", "2"]), 0);
  assert.equal(confirmKind(groups, []), "all");
  assert.equal(confirmKind(groups, ["1"]), "some");
});

test("확인으로 보낼 줄: 켠 줄만, 새 사람은 이름으로·내 사람은 id로, 고친 날짜는 그 날짜로", () => {
  const plan = line("1", { section: "dates", label: "챙길 날", value: "집들이", date: { calendar: "solar", month: 12, day: 15, year: 2026 }, item: item({ target: "dates.plan", label: "집들이", date: { calendar: "solar", month: 12, day: 15, year: 2026 } }) });
  const groups = [group("엄마", "mom", [line("0"), plan, line("2")]), group("아빠", null, [line("3", { item: item({ who: { type: "new", contactId: null, name: "아빠" } }) })], true)];
  const picked = confirmLines(groups, ["2"], { "1": { calendar: "solar", month: 12, day: 22, year: 2026 } });
  assert.deepEqual(
    picked.map((l) => [l.id, l.name, l.item.target, l.item.date]),
    [
      ["mom", "", "taste.likes", null],
      ["mom", "", "dates.plan", { calendar: "solar", month: 12, day: 22, year: 2026 }],
      [null, "아빠", "taste.likes", null],
    ],
  );
  // 원본 항목은 바뀌지 않는다
  assert.deepEqual(plan.item.date, { calendar: "solar", month: 12, day: 15, year: 2026 });
  assert.deepEqual(confirmLines(groups, ["0", "1", "2", "3"], {}), []);
});

test("처음부터 꺼 둘 줄: 알레르기·못 먹는 것·식단·건강을 빼거나 바꾸는 줄만(더하기와 다른 칸은 켜 둔다)", () => {
  const safety = (key: string, op: ProposalLine["op"]) => line(key, { op, section: "safety", label: "알레르기", value: "땅콩" });
  const groups = [
    group("엄마", "mom", [line("0"), safety("1", "remove"), safety("2", "replace"), safety("3", "add"), line("4", { op: "remove" })]),
    group("아빠", null, [safety("5", "remove")], true),
  ];
  assert.deepEqual(defaultOff(groups), ["1", "2", "5"]);
  // 처음 상태로 확인하면 꺼진 줄은 보내지 않는다(직접 켜야 적는다)
  assert.deepEqual(
    confirmLines(groups, defaultOff(groups), {}).map((l) => l.item.target),
    ["taste.likes", "taste.likes", "taste.likes"],
  );
  assert.deepEqual(defaultOff([]), []);
});

test("되돌릴 수 있나: 이번 확인이 바꾼 칸이 하나라도 있을 때(빼기만 한 확인도)", () => {
  assert.equal(undoable({ undo: [] }), false);
  assert.equal(undoable({ undo: [{ section: "safety", before: { allergens: ["peanut"] }, after: { allergens: [] } }] }), true);
});
