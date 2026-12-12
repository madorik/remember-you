"use server";

import { track } from "@/lib/track";
import { todayIn } from "@readme/core";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";
import { getSession } from "@/lib/data";
import { demoEnabled } from "@/lib/demo-core";
import { seedDemo } from "@/lib/demo";
import { safeNext } from "@/lib/site";

export async function signOut(): Promise<void> {
  const before = await getSession().catch(() => null);
  if (before) track("logout", { userId: before.user.id });
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    /* 이미 끝난 세션 */
  }
  redirect("/");
}

/**
 * 데모로 둘러보기: 익명 로그인 직후 부른다. 샘플 사람들을 넣고 가려던 곳으로(온보딩 전이면 화면이 알아서 온보딩으로 보낸다).
 * 개발 서버에서만 empty=1로 빈 계정(온보딩부터)을 만들 수 있다(E2E용)
 */
export async function prepareDemo(form: FormData): Promise<void> {
  const session = await getSession();
  const next = safeNext(String(form.get("next") ?? ""));
  if (!session) redirect("/");
  const empty = form.get("empty") === "1" && process.env.NODE_ENV !== "production";
  if (demoEnabled() && session.user.isAnonymous && !empty && !session.profile.onboardedAt) {
    await seedDemo(session.user.id, todayIn(session.profile.timeZone));
    track("demo_start", { userId: session.user.id });
  }
  redirect(next);
}
