import assert from "node:assert/strict";
import { test } from "node:test";
import { hasLeapMonth, lunarToSolar } from "@readme/core";
import { convertLunar } from "../lunar-convert";
import { allRows, CONVERTER_YEARS, GUIDE_YEAR, lunarFacts, lunarFaq, lunarMonthRows, LUNAR_GUIDE_PUBLISHED, LUNAR_GUIDE_UPDATED } from "../lunar-guide";

// 음력 생일 가이드(/lunar-birthday)의 표·변환기는 앱이 쓰는 음력 변환(@readme/core lunarToSolar)과 같은 답을 내야 한다

const key = (s: { y: number; m: number; d: number }) => `${s.y}-${String(s.m).padStart(2, "0")}-${String(s.d).padStart(2, "0")}`;

test("2027 설날(2월 7일)·추석(9월 15일)은 한국천문연구원 월력 자료·우주항공청 월력요항과 같고, 2027년에는 윤달이 없다", () => {
  const f = lunarFacts();
  assert.deepEqual([f.seollal.y, f.seollal.m, f.seollal.d], [2027, 2, 7]);
  assert.deepEqual([f.chuseok.y, f.chuseok.m, f.chuseok.d], [2027, 9, 15]);
  // 요일: 설날 일요일, 추석 수요일(월력요항: 설날 2월 7일(일), 추석 9월 15일(수))
  assert.equal(f.seollal.weekday, 0);
  assert.equal(f.chuseok.weekday, 3);
  assert.equal(f.rows.length, 12);
  assert.ok(f.rows.every((r) => !r.leap));
  // 윤달: 2025 윤6월(한국천문연구원 월력 자료), 2026·2027 없음, 2028 윤5월
  assert.deepEqual(f.leapMonths, [
    { year: 2025, month: 6 },
    { year: 2028, month: 5 },
  ]);
  // 같은 음력 8월 15일이 해마다 옮겨 간다(글에 쓰는 예)
  assert.deepEqual(f.chuseokByYear.map((c) => key(c.solar)), ["2026-09-25", "2027-09-15", "2028-10-03"]);
  // 설날 사이 날수: 2026→2027은 355일, 2027→2028은 354일(양력 365일보다 10~11일 짧다)
  assert.deepEqual(f.seollalShift.map((s) => [s.between, s.days]), [
    [355, 10],
    [354, 11],
  ]);
});

test("표: 2027년 음력 달마다 1일·마지막 날이 라이브러리 계산과 같고, 달 길이는 29 또는 30이며 이어진다", () => {
  const rows = lunarMonthRows(GUIDE_YEAR);
  for (const r of rows) {
    assert.ok(r.days === 29 || r.days === 30);
    const first = lunarToSolar(GUIDE_YEAR, r.month, 1, r.leap)!;
    assert.equal(r.start, key(first), `${r.month}월 1일`);
    const lastDay = lunarToSolar(GUIDE_YEAR, r.month, r.days, r.leap)!;
    const next = rows[rows.indexOf(r) + 1];
    if (next) {
      // 다음 달 1일은 이 달 마지막 날의 다음 날
      const after = new Date(Date.UTC(lastDay.y, lastDay.m - 1, lastDay.d) + 86_400_000);
      assert.equal(next.start, key({ y: after.getUTCFullYear(), m: after.getUTCMonth() + 1, d: after.getUTCDate() }), `${r.month}월 다음 달`);
    }
  }
});

test("변환기: 2026~2028년 모든 음력 월·일·윤달 조합이 라이브러리와 같은 양력 날짜를 낸다(윤달 없는 해의 윤달·29일 달의 30일 포함)", () => {
  const rows = allRows();
  const diffs: string[] = [];
  let checked = 0;
  for (const year of CONVERTER_YEARS) {
    for (let month = 1; month <= 12; month++) {
      for (const leap of [false, true]) {
        for (let day = 1; day <= 30; day++) {
          const got = convertLunar(rows, { year, month, day, leap });
          const want = lunarToSolar(year, month, day, leap);
          checked++;
          assert.ok(got, `${year} ${month}${leap ? "윤" : ""} ${day}`);
          if (!want || key(got.solar) !== key(want)) diffs.push(`${year}-${month}${leap ? "윤" : ""}-${day}: 변환기 ${key(got.solar)} / 라이브러리 ${want ? key(want) : "null"}`);
        }
      }
    }
  }
  assert.equal(checked, 3 * 12 * 2 * 30);
  // 라이브러리(lunarToSolar)는 윤달이 29일뿐인 달의 30일을 평달 30일로 답하는 모서리가 있다(없는 날을 윤달 날짜로 두지 않고 평달로 넘어간다). 그 모서리만 달라야 한다
  for (const d of diffs) {
    const [, y, m, day] = /^(\d+)-(\d+)윤-(30):/.exec(d) ?? [];
    assert.ok(y && m && day, `윤달 30일 모서리가 아닌 차이: ${d}`);
    assert.ok(hasLeapMonth(Number(y), Number(m)), d);
  }
});

test("변환기 규칙: 없는 윤달은 평달로, 29일 달의 30일은 29일로(알림 계산과 같다)", () => {
  const rows = allRows();
  // 2027년에는 윤달이 없다: 윤3월 12일 → 평달 3월 12일(4월 18일)
  const a = convertLunar(rows, { year: 2027, month: 3, day: 12, leap: true })!;
  assert.equal(key(a.solar), "2027-04-18");
  assert.equal(a.note, "leap-missing");
  assert.equal(a.leap, false);
  // 2027년 음력 3월은 29일까지: 30일 → 29일(5월 5일)
  const b = convertLunar(rows, { year: 2027, month: 3, day: 30, leap: false })!;
  assert.equal(key(b.solar), "2027-05-05");
  assert.equal(b.note, "clamped");
  assert.equal(b.day, 29);
  // 2028년 윤5월은 있다
  const c = convertLunar(rows, { year: 2028, month: 5, day: 1, leap: true })!;
  assert.equal(c.leap, true);
  assert.equal(c.note, null);
  // 표에 없는 해는 null
  assert.equal(convertLunar(rows, { year: 2030, month: 1, day: 1, leap: false }), null);
});

test("자주 묻는 질문: 날짜가 계산에서 나온 값이고, 날짜 뒤 조사가 맞고, 안드로이드는 '준비 중'뿐", () => {
  const faq = lunarFaq(lunarFacts());
  const all = faq.map((f) => `${f.q} ${f.a}`).join(" ");
  assert.match(all, /2026년 9월 25일, 2027년 9월 15일, 2028년 10월 3일로/);
  assert.match(all, /2027년 설날\(음력 1월 1일\)은 2027년 2월 7일 일요일, 추석\(음력 8월 15일\)은 2027년 9월 15일 수요일/);
  assert.match(all, /2028년 윤5월/);
  assert.match(all, /2028년 1월 11일/);
  assert.doesNotMatch(all, /일으로/);
  assert.equal(faq.filter((f) => /안드로이드/.test(f.a)).length, 1);
  assert.match(faq.find((f) => /안드로이드/.test(f.a))!.a, /안드로이드 앱은 준비 중/);
  for (const f of faq) {
    assert.ok(f.q.endsWith("?"), f.q);
    assert.ok(f.a.length >= 20, f.q);
  }
});

test("수정일은 날짜 모양이고 처음 낸 날보다 앞서지 않는다", () => {
  for (const d of [LUNAR_GUIDE_PUBLISHED, LUNAR_GUIDE_UPDATED]) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(LUNAR_GUIDE_UPDATED >= LUNAR_GUIDE_PUBLISHED);
});
