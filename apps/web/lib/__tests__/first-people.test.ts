import { sanitizeAvatar, translate } from "@readme/core";
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIRST_PEOPLE, FIRST_SPEC, FOLDER_FIRST, isFirstPerson } from "../first-people";

test("처음 사람 칩: 홈에는 다섯 명만 그 순서대로 나오고, ?first=는 폴더 칩 사람까지 알아본다", () => {
  assert.deepEqual([...FIRST_PEOPLE], ["mom", "dad", "partner", "friend", "sibling"]);
  assert.ok(isFirstPerson("mom"));
  for (const k of ["grandma", "grandpa", "boss", "coworker"]) assert.ok(isFirstPerson(k), `${k}는 ?first=로 받는다`);
  assert.ok(!isFirstPerson("stranger"));
  assert.ok(!isFirstPerson(undefined));
  assert.ok(!isFirstPerson("constructor"), "객체 기본 키는 사람이 아니다");
});

test("처음 사람 칩: 얼굴은 그대로 통과하는 올바른 값이고, 이름은 한국어 문구이며, 폴더는 기본 폴더(가족·친구들) 아니면 없음", () => {
  const names = FIRST_PEOPLE.map((id) => translate("ko", FIRST_SPEC[id].label));
  assert.deepEqual(names, ["엄마", "아빠", "연인", "친구", "형제자매"]);
  for (const id of Object.keys(FIRST_SPEC) as (keyof typeof FIRST_SPEC)[]) {
    const { avatar, folder } = FIRST_SPEC[id];
    assert.deepEqual(sanitizeAvatar(avatar), avatar, `${id} 얼굴이 걸러지면 안 된다`);
    assert.ok(folder === null || folder === "family" || folder === "friends" || folder === "work");
  }
  assert.equal(FIRST_SPEC.partner.folder, null, "연인 폴더는 없다");
  assert.equal(FIRST_SPEC.friend.folder, "friends");
  assert.equal(FIRST_SPEC.mom.folder, "family");
});

test("빈 폴더 칩: 가족·친구들·회사마다 정해진 사람, 칩의 기본 폴더는 그 폴더와 같다", () => {
  const names = (k: keyof typeof FOLDER_FIRST) => FOLDER_FIRST[k].map((id) => translate("ko", FIRST_SPEC[id].label));
  assert.deepEqual(names("family"), ["엄마", "아빠", "형제자매", "할머니", "할아버지"]);
  assert.deepEqual(names("friends"), ["친구"]);
  assert.deepEqual(names("work"), ["팀장님", "동료"]);
  for (const kind of Object.keys(FOLDER_FIRST) as (keyof typeof FOLDER_FIRST)[]) {
    for (const id of FOLDER_FIRST[kind]) assert.equal(FIRST_SPEC[id].folder, kind, `${id}는 ${kind} 폴더에 들어간다`);
  }
});
