// 앱 버전 확인(설정의 '앱 버전' 줄): 서버·화면이 같이 쓰는 순수한 것들(서버 전용 아님).
// 설치된 앱 버전은 앱이 알려 주고(App.getInfo), 스토어의 최신 버전은 /api/app-version이 돌려준다.

import { ANDROID_APP_ID, APP_STORE_ID, APP_STORE_URL } from "./store";

/**
 * 구글 Play에 실제로 나가 있는 안드로이드 앱 버전(versionName).
 * Play에는 공개 조회 API가 없어서 직접 적어 둔다. Play에 새 판을 내보낼 때마다(프로덕션 출시 때) 이 값을 올린다:
 * 안 올리면 안드로이드 앱에 '업데이트'가 뜨지 않는다. 앞질러 올리면(아직 안 나간 판) 못 받는 업데이트를 권한다.
 * apps/mobile/android/app/build.gradle의 versionName보다 높을 수는 없다(시험이 본다)
 */
export const PLAY_RELEASED_VERSION = "1.0.7";

/** App Store 조회(iTunes lookup): 한국 스토어에 올라간 최신 판. results[0].version */
export const APP_STORE_LOOKUP_URL = `https://itunes.apple.com/lookup?id=${APP_STORE_ID}&country=kr`;

export type StorePlatform = "ios" | "android";

/** 스토어의 최신 버전. 알 수 없으면 null(조회에 실패한 ios. 그러면 업데이트 단추를 내지 않는다) */
export interface LatestVersions {
  ios: string | null;
  android: string | null;
}

/** '1.0.10'처럼 점으로 나눈 숫자 버전을 자리별 숫자로. 숫자로 읽을 수 없으면 null('1.0.x'·빈 글·글 아님) */
function parseVersion(v: unknown): number[] | null {
  if (typeof v !== "string") return null;
  const parts = v.trim().split(".");
  const nums = parts.map((p) => (/^\d{1,9}$/.test(p) ? Number(p) : NaN));
  return nums.length > 0 && nums.every((n) => !Number.isNaN(n)) ? nums : null;
}

/**
 * 점으로 나눈 숫자 버전 비교(1.0.10 > 1.0.9, 1.0 = 1.0.0). a가 크면 양수, 같으면 0, 작으면 음수.
 * 읽을 수 없는 쪽이 있으면 null: 비교하지 않는다
 */
export function compareVersions(a: unknown, b: unknown): number | null {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return null;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * 설치된 판과 스토어의 최신 판을 견준 결과: update(스토어가 더 새롭다) · latest(같거나 설치된 쪽이 더 새롭다: 심사 중인 판·시험 배포 판 포함).
 * 어느 쪽이든 모르거나 읽을 수 없으면 null(권하지도, 최신이라 하지도 않는다)
 */
export function versionStatus(installed: unknown, latest: unknown): "update" | "latest" | null {
  const c = compareVersions(latest, installed);
  return c === null ? null : c > 0 ? "update" : "latest";
}

/** iTunes lookup 응답에서 최신 버전을 꺼낸다. 앱이 없거나(resultCount 0) 모양이 다르면 null */
export function parseAppStoreLookup(json: unknown): string | null {
  const results = (json as { results?: unknown } | null)?.results;
  const version = Array.isArray(results) ? (results[0] as { version?: unknown } | undefined)?.version : undefined;
  return parseVersion(version) ? String(version).trim() : null;
}

/** 스토어 앱 화면을 여는 주소: open이 먼저(스토어 앱으로 바로), 안 열리면 fallback(웹 주소) */
export function storeLinks(platform: StorePlatform): { open: string; fallback: string } {
  if (platform === "ios") return { open: `itms-apps://apps.apple.com/app/id${APP_STORE_ID}`, fallback: APP_STORE_URL };
  return { open: `market://details?id=${ANDROID_APP_ID}`, fallback: `https://play.google.com/store/apps/details?id=${ANDROID_APP_ID}` };
}

/** /api/app-version 응답을 읽는다. 모양이 다르면 null(화면은 버전만 보인다) */
export function parseLatestVersions(json: unknown): LatestVersions | null {
  const o = json as { ios?: unknown; android?: unknown } | null;
  if (!o || typeof o !== "object") return null;
  return { ios: parseVersion(o.ios) ? String(o.ios) : null, android: parseVersion(o.android) ? String(o.android) : null };
}
