import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const env = Object.fromEntries(
  readFileSync(resolve(process.cwd(), ".env.local"), "utf8")
    .split("\n")
    .map((l) => /^([A-Z_]+)=(.*)$/.exec(l.trim()))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => [m[1]!, m[2]!]),
);

export const CRON_SECRET = env.CRON_SECRET!;
export const ADMIN_KEY = env.ADMIN_KEY;

/** 데모 로그인(샘플 없이 빈 계정). 지금 화면에 로그인 버튼이 있어야 한다. ?demo=empty는 개발 서버에서만 먹는다 */
export async function signIn(page: Page) {
  const url = new URL(page.url());
  url.searchParams.set("demo", "empty");
  await page.goto(url.toString());
  await page.getByRole("button", { name: "데모로 둘러보기" }).click();
  await page.waitForURL((u) => !u.searchParams.has("demo"));
}

/**
 * 가입 직후의 온보딩(첫 메모 화면)은 건너뛰고 홈으로, 그 뒤 테스트가 쓸 내 기록(이름 · 알레르기 · 안 먹는 것 · 생일)은 내 화면에서 직접 채운다.
 * 첫 메모를 쓰는 흐름은 따로 시험한다(flows.spec.ts의 "가입 직후 첫 메모")
 */
export async function onboard(page: Page, opts: { name: string; allergy?: string; dislike?: string; lunar?: { month: number; day: number }; solar?: { month: number; day: number } }) {
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page).toHaveURL(/\/home$/);

  // 이름(내 프로필)
  await page.goto("/me/avatar");
  await page.getByLabel("닉네임").fill(opts.name);
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page).toHaveURL(/\/me$/);

  // 알레르기 · 안 먹는 것
  if (opts.allergy || opts.dislike) {
    await page.goto("/me/edit/safety");
    if (opts.allergy) await page.getByRole("button", { name: opts.allergy, exact: true }).first().click();
    if (opts.dislike) await page.getByRole("button", { name: opts.dislike, exact: true }).first().click();
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText("저장했어요.", { exact: true })).toBeVisible();
  }

  // 생일(음력이면 음력으로)
  const date = opts.lunar ?? opts.solar;
  if (date) {
    await page.goto("/me/edit/dates");
    if (opts.lunar) await page.getByRole("radio", { name: "음력" }).click();
    await page.getByLabel("월").selectOption(String(date.month));
    await page.getByLabel("일").selectOption(String(date.day));
    if (opts.lunar) await expect(page.getByText(/올해는 양력/)).toBeVisible();
    if (process.env.SHOTS && opts.lunar) await page.screenshot({ path: `${process.env.SHOTS}/00-birthday.png`, fullPage: true });
    await page.getByRole("button", { name: "저장" }).click();
    await expect(page.getByText("저장했어요.", { exact: true })).toBeVisible();
  }
  await page.goto("/home");
}

/** 제안(proposeSaved)이 돌려줄 한 줄 */
export interface FakeLine {
  key: string;
  op?: "add" | "replace" | "remove";
  section: string;
  /** 칸 이름(화면에 보이는 한국어: 알레르기·생일·건강) */
  label: string;
  /** 화면에 보일 값(날짜 칸이면 이름만) */
  value: string;
  /** AI 항목의 칸(taste.likes·safety.allergens·dates.birthday …) */
  target: string;
  text?: string | null;
  codes?: string[] | null;
  number?: number | null;
  date?: { calendar: "solar" | "lunar"; month: number; day: number; year?: number } | null;
  /** 날짜 칸으로 고칠 수 있게 한다(date를 그대로 날짜 칸에 보인다) */
  editable?: boolean;
  /** 항목의 label(집들이·결혼기념일 …) */
  itemLabel?: string | null;
  /** 풀어 읽은 말 */
  heard?: string | null;
}

/** 제안의 한 사람 몫: id는 내 사람의 contactId, 새 사람이면 id 없이 name */
export interface FakeGroup {
  id?: string;
  name: string;
  isNew?: boolean;
  lines: FakeLine[];
}

/** 정리(제안) 서버 동작이 돌려줄 값 */
export interface OrganizeFake {
  state: "ok" | "known" | "nothing" | "ai_off" | "limit" | "failed";
  /** state가 ok일 때 보일 제안(사람마다) */
  groups?: FakeGroup[];
  /** 답을 늦게 준다(읽는 중 모습을 볼 시간) */
  delayMs?: number;
}

/** 제안 줄 하나를 서버가 돌려주는 모양(ProposalLine)으로 */
function wireLine(g: FakeGroup, l: FakeLine) {
  const who = g.id ? { type: "existing", contactId: g.id, name: null } : { type: "new", contactId: null, name: g.name };
  const date = l.date ?? null;
  return {
    key: l.key,
    op: l.op ?? "add",
    section: l.section,
    label: l.label,
    value: l.value,
    date: l.editable ? date : null,
    heard: l.heard ?? null,
    item: { who, target: l.target, op: l.op ?? "add", text: l.text ?? null, codes: l.codes ?? null, number: l.number ?? null, date, label: l.itemLabel ?? null, heard: l.heard ?? null },
  };
}

/**
 * 메모를 저장하면 화면이 이어서 부르는 제안 서버 동작(proposeSaved)의 응답을 정해 둔 값으로 바꿔 끼운다(진짜 AI를 부르지 않는다: 서버까지 가지 않는다).
 * '기억해 두기'(confirmRemember)는 가짜가 아니라 진짜 서버가 받아 진짜 DB에 적는다 — 요청 인자 수로 가른다(제안은 메모 목록 하나, 확인은 메모 목록과 줄).
 * 메모 쓰기·온보딩·사람 화면에서 시험은 이걸 먼저 달아 둔다. answer는 요청한 메모들(사람 contactId·메모 id)을 받아 돌려줄 값을 정한다(기본: 더할 게 없었다).
 * 돌려주는 calls에는 부른 요청들이 쌓인다
 */
export async function fakeOrganize(page: Page, answer: (notes: { contactId: string; noteId: string }[]) => OrganizeFake | Promise<OrganizeFake> = () => ({ state: "nothing" })) {
  // 사람을 못 골라 저장 전에 AI가 사람을 찾는 길(proposeUnsaved)도 진짜 AI를 부르지 않게 기본은 '아무도 못 찾았다'로 막아 둔다(정해 둔 값은 fakeFind를 뒤에 달아 바꾼다)
  await fakeFind(page, () => ({ state: "nothing" }));
  const calls: { contactId: string; noteId: string }[][] = [];
  await page.route(/\/(voice|onboarding|people\/[^/?#]+)(\?|$)/, async (route) => {
    const req = route.request();
    const data = req.postData() ?? "";
    // 제안 요청만(저장·확인 같은 다른 서버 동작·화면은 그대로): 서버 동작 헤더가 있고 본문이 [메모들] 하나뿐이다
    if (req.method() !== "POST" || !req.headers()["next-action"] || !data.includes('"noteId"')) return route.fallback();
    let args: unknown;
    try {
      args = JSON.parse(data);
    } catch {
      return route.fallback();
    }
    if (!Array.isArray(args) || args.length !== 1 || !Array.isArray(args[0])) return route.fallback();
    // 되돌리기(undoRemembered)도 [사람·메모 id…] 모양이라 undo가 든 것은 제안 요청이 아니다
    if ((args[0] as Record<string, unknown>[]).some((n) => !n || typeof n !== "object" || "undo" in n)) return route.fallback();
    const notes = args[0] as { contactId: string; noteId: string }[];
    calls.push(notes);
    const a = await answer(notes);
    if (a.delayMs) await new Promise((r) => setTimeout(r, a.delayMs));
    return route.fulfill({ status: 200, headers: { "content-type": "text/x-component" }, body: proposalBody(a, notes) });
  });
  return { calls };
}

/** 제안 응답 몸(서버 동작이 돌려주는 모양): groups는 FakeGroup을 화면이 받는 모양으로 */
function proposalBody(a: OrganizeFake, notes: { contactId: string; noteId: string }[]) {
  const groups = (a.groups ?? []).map((g) => ({ key: g.id ?? `new:${g.name}`, id: g.id ?? null, name: g.name, isNew: !g.id || !!g.isNew, lines: g.lines.map((l) => wireLine(g, l)) }));
  return `0:{"a":"$@1","f":"","q":"","i":true,"b":"development"}\n1:${JSON.stringify({ state: a.state, groups, notes })}\n`;
}

/**
 * 사람을 못 골라 메모를 아직 저장하지 않았을 때 화면이 먼저 부르는 제안 서버 동작(proposeUnsaved: 글 하나를 받는다)의 응답을 정해 둔 값으로 바꿔 끼운다(진짜 AI를 부르지 않는다).
 * 메모 쓰기·온보딩 화면에서만 가로챈다. 뒤에 단 것이 앞의 것보다 먼저 받으니 fakeOrganize가 달아 둔 기본 '아무도 못 찾음'을 이걸로 바꿀 수 있다.
 * '기억해 두기'(confirmRemember · confirmFirstRemember)는 가짜가 아니라 진짜 서버가 받아 진짜 DB에 적는다. calls에는 부른 글들이 쌓인다
 */
export async function fakeFind(page: Page, answer: (text: string) => OrganizeFake | Promise<OrganizeFake>) {
  const calls: string[] = [];
  await page.route(/\/(voice|onboarding)(\?|$)/, async (route) => {
    const req = route.request();
    if (req.method() !== "POST" || !req.headers()["next-action"]) return route.fallback();
    let args: unknown;
    try {
      args = JSON.parse(req.postData() ?? "");
    } catch {
      return route.fallback();
    }
    if (!Array.isArray(args) || args.length !== 1 || typeof args[0] !== "string") return route.fallback();
    calls.push(args[0]);
    const a = await answer(args[0]);
    if (a.delayMs) await new Promise((r) => setTimeout(r, a.delayMs));
    return route.fulfill({ status: 200, headers: { "content-type": "text/x-component" }, body: proposalBody(a, []) });
  });
  return { calls };
}
