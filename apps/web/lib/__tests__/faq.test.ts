import assert from "node:assert/strict";
import { test } from "node:test";
import { LANDING_UPDATED_ON, START_FAQ } from "../faq";
import { GUIDES_PUBLISHED, GUIDES_UPDATED, koDate } from "../guides";

const YMD = /^\d{4}-\d{2}-\d{2}$/;

test("시작 화면 질문: 빈 칸이 없고 질문이 겹치지 않는다", () => {
  const qs = START_FAQ.map((f) => f.q);
  assert.equal(new Set(qs).size, qs.length, "질문 중복");
  for (const f of START_FAQ) {
    assert.ok(f.q.trim().endsWith("?"), `질문은 물음표로 끝난다: ${f.q}`);
    assert.ok(f.a.trim().length >= 20, `답이 너무 짧다: ${f.q}`);
  }
});

test("시작 화면 질문: 안드로이드 앱은 '준비 중'까지만(Play 공개 전), 스토어 주소는 없고 웹은 컴퓨터·태블릿에서 쓸 수 있다고만 한다", () => {
  const where = START_FAQ.find((f) => f.q === "어디서 쓸 수 있나요?")!.a;
  assert.match(where, /iPhone 앱/);
  assert.match(where, /안드로이드 앱은 준비 중/);
  assert.match(where, /컴퓨터·태블릿에서는 웹에서도/);
  const all = START_FAQ.map((f) => f.a).join(" ");
  assert.doesNotMatch(all, /Google Play|구글 플레이|웹 브라우저에서 쓸/i);
  // 안드로이드를 말하는 곳은 그 한 곳뿐
  assert.equal(START_FAQ.filter((f) => /안드로이드|Android/i.test(f.a)).length, 1);
});

test("시작 화면 질문: 낡은 사실(앱 잠금·Face ID·언어 바꾸기)이 없고 브랜드는 '기억해유 앱'으로 쓴다", () => {
  const all = START_FAQ.map((f) => `${f.q} ${f.a}`).join(" ");
  assert.doesNotMatch(all, /앱 잠금|Face ID|언어를? 바꿀|English|영어/);
  assert.match(START_FAQ[0]!.a, /^기억해유 앱은/);
});

test("시작 화면 질문: 핵심 키워드(생일·기념일 알림, 음력 생일, 취향·선물 기록, 가격대별 선물 추천, 물어보기, 무료·쿠팡 파트너스)를 다 다룬다", () => {
  const text = START_FAQ.map((f) => `${f.q} ${f.a}`).join(" ");
  for (const word of ["생일·기념일 알림", "음력 생일", "취향", "선물", "가격대", "물어보기", "쿠팡 파트너스", "무료"]) assert.ok(text.includes(word), word);
  // 음력 생일 가이드로 이어지는 링크
  assert.equal(START_FAQ.find((f) => f.link?.href === "/lunar-birthday") !== undefined, true);
});

test("수정일은 날짜 모양이고 처음 낸 날보다 앞서지 않는다", () => {
  for (const d of [GUIDES_PUBLISHED, GUIDES_UPDATED, LANDING_UPDATED_ON]) assert.match(d, YMD);
  assert.ok(GUIDES_UPDATED >= GUIDES_PUBLISHED);
});

test("날짜를 한국어로 쓴다", () => {
  assert.equal(koDate("2026-11-21"), "2026년 11월 21일");
  assert.equal(koDate("2026-01-05"), "2026년 1월 5일");
});
