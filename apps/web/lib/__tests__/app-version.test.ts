import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { APP_STORE_LOOKUP_URL, PLAY_RELEASED_VERSION, compareVersions, parseAppStoreLookup, parseLatestVersions, storeLinks, versionStatus } from "../app-version";

// pnpm test는 저장소 루트에서도, apps/web에서도 돈다
const root = existsSync(resolve(process.cwd(), "apps/web/proxy.ts")) ? process.cwd() : resolve(process.cwd(), "../..");
const gradle = readFileSync(resolve(root, "apps/mobile/android/app/build.gradle"), "utf8");

test("버전 비교: 점으로 나눈 숫자로(1.0.10이 1.0.9보다 크다), 자리가 모자라면 0으로 본다", () => {
  assert.ok((compareVersions("1.0.10", "1.0.9") ?? 0) > 0);
  assert.ok((compareVersions("1.0.9", "1.0.10") ?? 0) < 0);
  assert.ok((compareVersions("1.10.0", "1.9.9") ?? 0) > 0);
  assert.ok((compareVersions("2.0.0", "1.99.99") ?? 0) > 0);
  assert.equal(compareVersions("1.0.4", "1.0.4"), 0);
  assert.equal(compareVersions("1.0", "1.0.0"), 0);
  assert.equal(compareVersions("1", "1.0.0.0"), 0);
  assert.ok((compareVersions("1.0.1", "1.0") ?? 0) > 0);
  // 앞뒤 공백·앞의 0은 숫자로만 본다
  assert.equal(compareVersions(" 1.0.04 ", "1.0.4"), 0);
});

test("버전 비교: 숫자로 읽을 수 없으면 null(비교하지 않는다)", () => {
  for (const bad of ["", " ", "1.0.x", "v1.0.4", "1..4", "1.0.4-beta", "abc", null, undefined, 104, {}]) {
    assert.equal(compareVersions(bad, "1.0.4"), null, String(bad));
    assert.equal(compareVersions("1.0.4", bad), null, String(bad));
  }
});

test("버전 상태: 스토어가 새로우면 update, 같거나 설치된 쪽이 새로우면 latest, 모르면 null", () => {
  assert.equal(versionStatus("1.0.4", "1.0.5"), "update");
  assert.equal(versionStatus("1.0.9", "1.0.10"), "update");
  assert.equal(versionStatus("1.0.4", "1.0.4"), "latest");
  assert.equal(versionStatus("1.0.4", "1.0.4.0"), "latest");
  // 심사 중인 판·시험 배포 판은 스토어보다 새롭다: 업데이트를 권하지 않는다
  assert.equal(versionStatus("1.0.7", "1.0.6"), "latest");
  // 조회에 실패했거나(null) 읽을 수 없으면 아무 말도 하지 않는다
  assert.equal(versionStatus("1.0.4", null), null);
  assert.equal(versionStatus("1.0.4", ""), null);
  assert.equal(versionStatus("1.0.4", "latest"), null);
  assert.equal(versionStatus("", "1.0.4"), null);
  assert.equal(versionStatus(undefined, "1.0.4"), null);
});

test("App Store 조회 응답: results[0].version을 꺼낸다, 앱이 없거나 모양이 다르면 null", () => {
  const ok = { resultCount: 1, results: [{ trackId: 6834970170, bundleId: "kr.readme.app", version: "1.0.5", trackName: "기억해유" }] };
  assert.equal(parseAppStoreLookup(ok), "1.0.5");
  assert.equal(parseAppStoreLookup({ results: [{ version: " 1.0.5 " }] }), "1.0.5");
  assert.equal(parseAppStoreLookup({ resultCount: 0, results: [] }), null);
  assert.equal(parseAppStoreLookup({ results: [{}] }), null);
  assert.equal(parseAppStoreLookup({ results: [{ version: "새 버전" }] }), null);
  assert.equal(parseAppStoreLookup({ results: [{ version: 105 }] }), null);
  assert.equal(parseAppStoreLookup({ results: "no" }), null);
  assert.equal(parseAppStoreLookup(null), null);
  assert.equal(parseAppStoreLookup("<html>"), null);
});

test("조회 주소는 한국 스토어의 이 앱, 스토어 주소는 앱으로 먼저 열고 안 되면 웹 주소", () => {
  assert.equal(APP_STORE_LOOKUP_URL, "https://itunes.apple.com/lookup?id=6834970170&country=kr");
  assert.deepEqual(storeLinks("ios"), { open: "itms-apps://apps.apple.com/app/id6834970170", fallback: "https://apps.apple.com/kr/app/id6834970170" });
  assert.deepEqual(storeLinks("android"), { open: "market://details?id=kr.readme.app", fallback: "https://play.google.com/store/apps/details?id=kr.readme.app" });
});

test("안드로이드 스토어 주소의 앱 ID는 build.gradle의 applicationId, Play 출시 버전은 그 versionName보다 새롭지 않다", () => {
  const id = /applicationId\s+"([^"]+)"/.exec(gradle)?.[1];
  const name = /versionName\s+"([^"]+)"/.exec(gradle)?.[1];
  assert.ok(id && name, "build.gradle에서 applicationId·versionName을 못 찾았다");
  assert.equal(storeLinks("android").open, `market://details?id=${id}`);
  assert.ok(storeLinks("android").fallback.endsWith(`?id=${id}`));
  // 아직 안 나간 판을 앞질러 적지 않았나(그러면 못 받는 업데이트를 권한다)
  assert.notEqual(compareVersions(PLAY_RELEASED_VERSION, name), null);
  assert.ok((compareVersions(PLAY_RELEASED_VERSION, name) ?? 1) <= 0, `PLAY_RELEASED_VERSION ${PLAY_RELEASED_VERSION}이 versionName ${name}보다 새롭다`);
});

test("/api/app-version 응답 읽기: 읽을 수 없는 쪽은 null, 모양이 아예 다르면 null", () => {
  assert.deepEqual(parseLatestVersions({ ios: "1.0.5", android: "1.0.6" }), { ios: "1.0.5", android: "1.0.6" });
  assert.deepEqual(parseLatestVersions({ ios: null, android: "1.0.6" }), { ios: null, android: "1.0.6" });
  assert.deepEqual(parseLatestVersions({ ios: "oops", android: 3 }), { ios: null, android: null });
  assert.equal(parseLatestVersions(null), null);
  assert.equal(parseLatestVersions("x"), null);
});
