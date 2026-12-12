import assert from "node:assert/strict";
import { test } from "node:test";
import { BAND_NAME, GUIDES, GUIDE_BY_SLUG, bandFaq, guidePicks, roParticle } from "../guides";

test("선물 가이드: 모든 가이드가 가격대별 선물을 갖고, 대상에 안 맞는 것은 빠진다", () => {
  assert.equal(new Set(GUIDES.map((g) => g.slug)).size, GUIDES.length);
  for (const g of GUIDES) {
    const picks = guidePicks(g);
    assert.ok(picks.length >= 1, g.slug);
    for (const b of picks) assert.ok(b.items.length >= 1 && b.items.length <= 5, `${g.slug} ${b.band}`);
    assert.ok(g.answer.length > 40 && g.description.length > 30, g.slug);
  }
  const parents = guidePicks(GUIDE_BY_SLUG.get("parents")!);
  assert.equal(parents.length, 4);
  assert.ok(parents.every((b) => b.items.length === 5));
  assert.ok(!parents.flatMap((b) => b.items).some((x) => x.id === "lego" || x.id === "instant-camera"), "부모님 가이드에 20대 선물은 없다");
  const partner = guidePicks(GUIDE_BY_SLUG.get("partner")!).flatMap((b) => b.items);
  assert.ok(!partner.some((x) => x.tags.includes("효도")), "연인 가이드에 효도 선물은 없다");
  const coworkers = guidePicks(GUIDE_BY_SLUG.get("coworkers")!);
  assert.ok(!coworkers.some((b) => b.band === "10"), "직장 동료는 10만원 이상 없이");
});

test("선물 가이드 묻고 답하기: 가격대마다 한 질문, 답에 그 가격대 선물 이름", () => {
  const g = GUIDE_BY_SLUG.get("parents")!;
  const picks = guidePicks(g);
  const faq = bandFaq(g, picks);
  assert.equal(faq.length, picks.length);
  assert.equal(faq[2]!.q, "부모님 선물 5만원대로는 무엇이 좋을까요?");
  assert.ok(picks[2]!.items.every((x) => faq[2]!.a.includes(x.q)));
});

test("조사 으로/로: 받침 없음·ㄹ 받침은 '로', 그 밖의 받침은 '으로'", () => {
  assert.equal(roParticle("1만원대"), "로");
  assert.equal(roParticle("10만원 이상"), "으로");
  assert.equal(roParticle("서울"), "로");
  assert.equal(roParticle("집"), "으로");
  assert.equal(roParticle("바다"), "로");
  assert.equal(roParticle("3만원"), "으로");
  assert.equal(roParticle("5"), "로");
});

test("가격대 묻고 답하기 문법: 모든 가이드·모든 가격대 질문에 '이상로는' 같은 틀린 조사가 없다", () => {
  for (const g of GUIDES) {
    const faq = bandFaq(g, guidePicks(g));
    for (const f of faq) {
      assert.doesNotMatch(f.q, /이상로/, f.q);
      assert.match(f.q, /^.+ 선물 (1만원대로|3만원대로|5만원대로|10만원 이상으로)는 무엇이 좋을까요\?$/, f.q);
    }
  }
  const parents = GUIDE_BY_SLUG.get("parents")!;
  const faq = bandFaq(parents, guidePicks(parents));
  assert.equal(faq.at(-1)!.q, `부모님 선물 ${BAND_NAME["10"]}으로는 무엇이 좋을까요?`);
  assert.equal(faq.at(-1)!.q, "부모님 선물 10만원 이상으로는 무엇이 좋을까요?");
});

test("부모님 가이드 설문 수치: 조사 주체·대상·시기가 같이 적혀 있다(근거 없는 숫자 금지)", () => {
  const g = GUIDE_BY_SLUG.get("parents")!;
  const text = [g.answer, ...g.faq.map((f) => f.a)].join(" ");
  if (/\d+(\.\d+)?%/.test(text)) {
    assert.match(text, /롯데멤버스/);
    assert.match(text, /2,000명/);
    assert.match(text, /2026년 5월/);
  }
  // 출처 없는 '2026 어버이날 설문' 같은 말은 없다
  assert.doesNotMatch(text, /\(2026 어버이날 설문\)/);
});
