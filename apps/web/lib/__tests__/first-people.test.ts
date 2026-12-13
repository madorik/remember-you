import { sanitizeAvatar, translate } from "@readme/core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIRST_PEOPLE, FIRST_SPEC, isFirstPerson } from "../first-people";

test("처음 사람 칩: 다섯 명이 홈 칩 순서대로 있고, 알아보는 이름만 받는다", () => {
  assert.deepEqual([...FIRST_PEOPLE], ["mom", "dad", "partner", "friend", "sibling"]);
  assert.ok(isFirstPerson("mom"));
  assert.ok(!isFirstPerson("boss"));
  assert.ok(!isFirstPerson(undefined));
  assert.ok(!isFirstPerson("constructor"), "객체 기본 키는 사람이 아니다");
});

test("처음 사람 칩: 얼굴은 그대로 통과하는 올바른 값이고, 이름은 한국어 문구이며, 폴더는 기본 폴더(가족·친구들) 아니면 없음", () => {
  const names = FIRST_PEOPLE.map((id) => translate("ko", FIRST_SPEC[id].label));
  assert.deepEqual(names, ["엄마", "아빠", "연인", "친구", "형제자매"]);
  for (const id of FIRST_PEOPLE) {
    const { avatar, folder } = FIRST_SPEC[id];
    assert.deepEqual(sanitizeAvatar(avatar), avatar, `${id} 얼굴이 걸러지면 안 된다`);
    assert.ok(folder === null || folder === "family" || folder === "friends");
  }
  assert.equal(FIRST_SPEC.partner.folder, null, "연인 폴더는 없다");
  assert.equal(FIRST_SPEC.friend.folder, "friends");
  assert.equal(FIRST_SPEC.mom.folder, "family");
});
