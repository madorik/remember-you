"use server";

import { track } from "@/lib/track";
import { captureField, cleanMemo, clip, describeCapture, isSection, mergeCapture, mergeImport, mergeNoteEffects, parseEffects, recordEffect, revertEffects, sanitizeSection, splitMemo, translate, whyUnchanged, type CaptureOp, type CardData, type EffectLine, type NoteEffect, type PartialCard, type Section } from "@readme/core";
import { revalidatePath } from "next/cache";
import { aiConfigured, classifyCapture, classifyImport, classifyImportImage, type CaptureItem, type ImageKind, type ImageReading, type ImportScope } from "@/lib/ai";
import { cleanCaptureItems, tidyImportItems, type CapturePerson } from "@/lib/capture-ai";
import { findLeftovers } from "@/lib/capture-leftover";
import { NEW_PEOPLE_MAX, matchPeople, nameKey, resolveCapture, resolveSaved, sameSectionValue, tidyName, unfitForProposal, whoOf, type CaptureTarget, type ResolvedCapture } from "@/lib/capture-target";
import { editableDate, proposalValue, type AppliedPerson, type ConfirmLine, type ConfirmResult, type ProposalGroup, type ProposeResult, type UndoStep, type UnsavedMemo } from "@/lib/remember";
import { markOnboarded } from "@/lib/onboarding";
import { refundAi, reserveAi } from "@/lib/ai-quota";
import type { Q } from "@/lib/db";
import { displayName, listNotes, listPeopleLite, openNote, readCard, readContactCard, requireSession, sealNote, todayFor, writeContactSection, writeSection, type Note, type Person, type Session } from "@/lib/data";
import { LIMITS } from "@/lib/data-core";
import { jpegDataUrls } from "@/lib/image-form";
import { isUuid } from "@/lib/uuid";
import { resolveMentions } from "@/lib/mention";
import { effectsAfterRevert } from "@/lib/note-revert";

/** 화면에 보일 한 줄: "아내 · 요즘 마시는 것 · 바닐라라떼" */
export interface CaptureLine {
  who: string;
  /** 이번에 새로 더한 사람 */
  isNew: boolean;
  /** 더하기·바꾸기·지우기 */
  op: CaptureOp;
  /** 바뀐 게 없는 칸(더하기·바꾸기: 이미 그렇게 적혀 있다, 지우기: 이미 없다) */
  same?: boolean;
  /** 칸 이름(메모면 '메모') */
  field: string;
  value: string;
  /** 사람 화면 주소(나면 /me) */
  href: string;
}

/**
 * 되돌리기에 쓰는 것(적은 순서대로). 내 것만 고치므로 값은 화면에서 받아도 된다(RLS가 내 줄만 허락).
 * section의 after는 이 말이 적은 값: 되돌릴 때 지금 값이 그것과 다르면(그 뒤에 직접 고쳤다) 그 항목은 건드리지 않는다
 */
export type UndoOp =
  | { type: "section"; who: "me" | string; section: Section; before: unknown; after?: unknown }
  | { type: "note"; contactId: string; id: string }
  | { type: "contact"; contactId: string };

export interface CaptureState {
  lines: CaptureLine[];
  undo: UndoOp[];
  error: "ai_off" | "failed" | "nothing" | "limit" | null;
}

/**
 * 확인 화면의 한 줄(메모 가져오기): 화면에 보일 한 줄 + 그 줄이 된 항목(고친 값은 이 항목을 고쳐 저장 단계로 되돌려 보낸다)
 * target: 누구의 이야기로 정했나(같은 이름이 여럿이라 못 정했으면 pick). spoken: 말한 이름. candidates: 같은 이름 후보(contactId)
 * idx: 이 줄이 된 항목이 보낸 목록에서 몇 번째인가
 */
export interface CaptureDraftLine extends CaptureLine {
  item: CaptureItem;
  idx: number;
  target: CaptureTarget;
  spoken: string;
  candidates: string[];
}

/**
 * 항목 하나가 어떻게 됐나(진단용): 칸 이름·할 일·이유 코드뿐이다(값·이름·글은 담지 않는다)
 * - applied 적었다 · same 이미 그렇게 적혀 있다(지울 게 없다) · limit 한도(목록 20개·메모 수·사람 수…)에 막혀 못 들어갔다
 * - invalid_value 그 칸에 맞지 않는 값 · no_field 없는 칸 · not_known 내 사람이 아니다 · note_gone 그 사이 메모를 지웠다
 * - unresolved 아직 누구인지 못 정했다(저장은 건너뛴다) · skipped 이 길에서는 하지 않는 일(가져오기의 지우기·메모 고치기)
 */
export type OutcomeWhy = "applied" | "same" | "limit" | "invalid_value" | "no_field" | "not_known" | "note_gone" | "unresolved" | "skipped";
export interface CaptureOutcome {
  /** 칸 이름(taste.likes) 또는 memo */
  f: string;
  op: CaptureOp;
  why: OutcomeWhy;
}

const failed = (error: NonNullable<CaptureState["error"]>) => ({ error }) as const;

/**
 * 말(글)을 나눌 준비: 로그인·빈 말·AI 설정·하루 한도를 보고, 사람 목록과 @부름을 풀어 AI로 나눈다. 나눈 결과(items)와 이어서 쓸 것을 돌려준다
 * aboutId: 그 사람 화면에서 적었을 때. 다른 사람 이름이 없는 말은 그 사람 이야기로 본다
 * picked: 글로 적기에서 @로 고른 사람(글에 '@부름'이 남아 있는 것만 쓴다). 직접 적은 @낱말도 이름·태그로 찾는다.
 *   한 사람만 짚으면 그 사람 화면에서 적은 것처럼, 여럿이면 짚은 이름 뒤의 말을 그 사람 이야기로 본다
 */
const asCapture = (p: Person): CapturePerson => ({ id: p.contactId, name: p.name, nickname: p.nickname });

/** AI가 한 번에 읽는 메모 글 길이(메모는 1000자까지 저장하니 끝까지 읽는다) */
const MEMO_READ_MAX = 1000;

/** max는 읽을 글 전체 길이 한도: 메모 글(MEMO_READ_MAX) + 앞에 붙인 @이름 짚기가 잘리지 않게 부른 쪽이 더해서 준다 */
async function classify(raw: string, aboutId?: string, picked?: { id: string; label: string }[], given?: Session, max = MEMO_READ_MAX) {
  const s = given ?? (await requireSession());
  const { locale } = s.profile;
  const said = clip(String(raw ?? "").replace(/\s+/g, " ").trim(), max).trim();
  if (!said) return failed("nothing");
  if (!aiConfigured()) return failed("ai_off");
  // 사람 목록(이름만, 기록은 풀지 않는다)과 하루 한도(사람마다·서비스 전체)는 서로 상관없어 같이 확인한다. 한도에 막히면 OpenAI를 부르지 않는다
  const [people, gate] = await Promise.all([listPeopleLite(s), reserveAi({ id: s.user.id, demo: s.user.isAnonymous || s.profile.isDemo }, "capture")]);
  if (gate === "user_limit" || gate === "global_limit") return failed("limit");
  if (gate !== "ok") return failed("failed");
  const pickedOk = (Array.isArray(picked) ? picked : [])
    .filter((m) => m && typeof m.id === "string" && typeof m.label === "string")
    .map((m) => ({ id: m.id, label: clip(m.label, 40) }));
  const { text, ids } = resolveMentions(
    said,
    people.map((p) => ({ id: p.contactId, name: p.name, tag: p.nickname })),
    pickedOk,
  );
  const mentioned = ids.map((id) => people.find((p) => p.contactId === id)).filter((p): p is Person => !!p);
  const about = aboutId ? people.find((p) => p.contactId === aboutId) : mentioned.length === 1 ? mentioned[0] : undefined;
  let items;
  try {
    // 오늘은 그 사람 시간대로(메모에 '다음 주 토요일'이 있으면 그 오늘을 기준으로 날짜를 푼다)
    items = await classifyCapture(text, people.map(asCapture), locale, about ? asCapture(about) : null, mentioned.map(asCapture), todayFor(s.profile));
  } catch (e) {
    // 불러 보지도 못하고 실패했으니 하루 한도는 돌려준다
    await refundAi(s.user.id, "capture");
    // 글·이름은 남기지 않고 실패 이유(ai_http_401·시간 초과 등)만
    console.error("[classify] ai request failed", { message: e instanceof Error ? e.message : String(e) });
    return failed("failed");
  }
  if (!items.length) return failed("nothing");
  // 사람이 직접 짚은 사람(@부름·그 사람 화면)은 이름이 겹쳐도 그 사람으로 확정이다
  const certain = new Set([...(about ? [about.contactId] : []), ...mentioned.map((p) => p.contactId)]);
  return { s, people, items, certain, said };
}

/** 아직 없는 사람(초안의 새 사람·못 정한 줄)이라 contactId 자리에 쓰는 이름표 */
const ghost = (id: string) => id.startsWith("new:") || id.startsWith("pick:");

/**
 * 대상이 정해진 항목을 사람 기록·내 리드미·메모에 넣는다(write). 새 사람은 같은 이름당 한 명만 새로 더한다.
 * write가 false면 같은 길을 가되 아무것도 쓰지 않고(새 사람도 만들지 않는다) 어떻게 적힐지 줄만 돌려준다 — 확인 화면의 초안·미리 보기.
 * 대상이 내 사람이 아니거나(사람 목록에 없다) 저장인데 아직 못 정한 줄(pick)은 건너뛴다
 * importing이면 메모 가져오기: 더하기만 한다(바꾸기는 더하기로, 지우기는 건너뛴다). 이미 값이 있는 한 칸짜리는 건드리지 않는다(mergeImport)
 * noteOf(사람 contactId → 그 사람에게 남긴 메모 id)를 주면 메모를 정리하는 것: 그 메모가 아직 있는 사람에게만 적고(그 사이 지운 메모는 건너뛴다),
 * 실제로 바뀐 것을 그 메모의 암호화된 내용에 같이 남긴다(메모를 지울 때 같이 되돌릴 수 있게)
 * outcomes는 항목마다 어떻게 됐는지(칸·할 일·이유 코드, 값은 없다): 아무것도 못 적은 이유를 로그로 남기려고.
 * 합칠 게 없던 더하기·바꾸기 중 한도에 막혀 못 들어간 것은 '이미 알고 있어요'(same)로 보이지 않게 줄 없이 limit로 남긴다
 */
async function apply(s: Session, people: Person[], rows: ResolvedCapture[], write: boolean, importing = false, noteOf?: ReadonlyMap<string, string>): Promise<{ lines: CaptureDraftLine[]; undo: UndoOp[]; outcomes: CaptureOutcome[]; effects: Map<string, NoteEffect[]>; base: Map<string, number> }> {
  const { locale } = s.profile;
  const lines: CaptureDraftLine[] = [];
  const undo: UndoOp[] = [];
  const outcomes: CaptureOutcome[] = []; // 항목마다 하나씩(들어온 차례대로)
  const effects = new Map<string, NoteEffect[]>(); // 사람 contactId → 이 정리가 실제로 적은 일들(메모를 정리할 때만. 화면이 '더한 것'을 바로 보이는 데도 쓴다)
  const base = new Map<string, number>(); // 사람 contactId → 이 정리 앞에 그 메모에 이미 남아 있던 일의 수(되돌리기가 이번 것만 되돌리는 기준)
  const me = translate(locale, "voice.me");
  await s.tx(async (q) => {
    // 저장은 사람마다 한 번에 하나씩(같은 사람이 동시에 두 번 적어도 서로 덮어쓰지 않게), 저장하는 사람의 기록은 읽을 때 잠가서 그 사이 다른 저장이 못 끼어들게 한다
    if (write) await q("select pg_advisory_xact_lock(hashtext($1))", [`capture:${s.user.id}`]);
    const mine = (await readCard(q, s.user.id, write)).card;
    // 메모를 정리하는 중이면 그 메모들을 잠그고 읽는다: 정리가 끝나기 전에 지운 메모에는 아무것도 적지 않으려고. 지우는 쪽도 같은 차례(저장 잠금 → 메모 줄)로 잡아 서로 엇갈리지 않는다
    const live = new Map<string, { id: string; payload: unknown }>();
    if (write && noteOf?.size) {
      const held = await q<{ id: string; contact_id: string; payload: unknown }>("select id, contact_id, payload from notes where id = any($1::uuid[]) for update", [[...noteOf.values()]]);
      for (const r of held) if (noteOf.get(r.contact_id) === r.id) live.set(r.contact_id, r);
    }
    // 같은 말 안에서 같은 칸을 여러 번 고쳐도 차례로 합쳐지게 지금 값을 들고 다닌다. 사람의 기록은 처음 건드릴 때 읽는다(목록은 기록을 풀지 않은 것)
    const known = new Set(people.map((p) => p.contactId));
    const cards = new Map<string, PartialCard>([["me", { ...mine }]]);
    const names = new Map<string, string>([["me", me], ...people.map((p) => [p.contactId, displayName(p)] as [string, string])]);
    const cardOf = async (id: string): Promise<PartialCard> => {
      let card = cards.get(id);
      if (!card) cards.set(id, (card = await readContactCard(q, s.user.id, id, write)));
      return card;
    };
    const created = new Map<string, string>(); // 새 사람 이름(nameKey) → contactId(초안에서는 아직 없는 사람이라 이름표 new:이름)
    const touched = new Set<string>();
    // 사람 수 한도(LIMITS.people): 사람 더하기·물어보기와 같다. 처음 새 사람이 나올 때 한 번 세고 더할 때마다 올린다
    let total: number | null = null;
    // 사람마다 메모는 이 말 안에서 한 번만 읽고, 새로 남긴 것은 목록에 보탠다
    const notes = new Map<string, Note[]>();
    const notesOf = async (id: string): Promise<Note[]> => {
      let list = notes.get(id);
      if (!list) notes.set(id, (list = ghost(id) ? [] : await listNotes(q, s.user.id, id)));
      return list;
    };

    for (const row of rows) {
      const out = (why: OutcomeWhy) => outcomes.push({ f: row.item.target, op: row.item.op, why });
      if (importing && row.item.op === "remove") {
        out("skipped"); // 가져오기는 지우지 않는다
        continue;
      }
      const { target } = row;
      let who: string;
      if (target.kind === "me") who = "me";
      else if (target.kind === "person") {
        if (!known.has(target.id) || target.id === "me") {
          out("not_known"); // 내 사람이 아니면 어디에도 적지 않는다
          continue;
        }
        who = target.id;
      } else if (target.kind === "new") {
        const key = nameKey(target.name);
        const existing = created.get(key);
        if (existing) who = existing;
        else {
          if (write) {
            total ??= (await q.one<{ n: number }>("select count(*)::int as n from contacts where user_id = $1", [s.user.id]))?.n ?? 0;
            if (total >= LIMITS.people) {
              out("limit"); // 사람이 너무 많으면 새 사람은 더하지 않는다(사람 더하기와 같다)
              continue;
            }
            total++;
            const c = await q.one<{ id: string }>("insert into contacts (user_id, nickname) values ($1, $2) returning id", [s.user.id, target.name]);
            await q("insert into contact_cards (contact_id, author_id) values ($1, $2)", [c!.id, s.user.id]);
            who = c!.id;
            undo.push({ type: "contact", contactId: who });
          } else who = `new:${target.name}`;
          created.set(key, who);
          cards.set(who, {});
          notes.set(who, []);
          names.set(who, target.name);
        }
      } else {
        if (write) {
          out("unresolved"); // 못 정한 줄은 저장하지 않는다
          continue;
        }
        who = `pick:${row.idx}`;
        cards.set(who, {});
        notes.set(who, []);
        names.set(who, row.spoken);
      }
      if (noteOf && write && !live.has(who)) {
        out("note_gone"); // 그 사이 지운 메모
        continue;
      }
      // 화면이 줄과 함께 되돌려 받는 것: 대상까지 반영한 항목과 대상·말한 이름·후보
      const item = { ...row.item, who: whoOf(target, row.spoken), ...(importing ? { op: "add" as const } : {}) };
      const extra = { item, idx: row.idx, target, spoken: row.spoken, candidates: row.candidates };
      const isNew = [...created.values()].includes(who);
      const href = who === "me" ? "/me" : ghost(who) ? "" : `/people/${who}`;

      if (item.target === "memo") {
        if (item.op !== "add") {
          out("skipped"); // 메모를 고치거나 지우는 건 메모 칸에서
          continue;
        }
        const body = clip((item.text ?? "").trim(), 1000).trim();
        if (!body || who === "me") {
          out("invalid_value"); // 나에 대한 메모 칸은 없다
          continue;
        }
        // 같은 말을 또 하면 메모를 두 번 남기지 않는다
        const kept = await notesOf(who);
        if (kept.some((n) => n.body.trim() === body)) {
          out("same");
          continue;
        }
        if (write && kept.length >= LIMITS.notes) {
          out("limit"); // 메모가 너무 많으면 더하지 않는다(메모 더하기와 같다)
          continue;
        }
        if (write) {
          const n = await q.one<{ id: string }>("insert into notes (author_id, contact_id, label, payload) values ($1, $2, '', $3) returning id", [
            s.user.id,
            who,
            JSON.stringify(sealNote(s.user.id, who, body)),
          ]);
          kept.unshift({ id: n!.id, label: "", body, effects: [], createdAt: new Date().toISOString() });
          undo.push({ type: "note", contactId: who, id: n!.id });
        } else kept.unshift({ id: "", label: "", body, effects: [], createdAt: new Date().toISOString() });
        lines.push({ who: names.get(who)!, isNew, op: "add", field: translate(locale, "voice.memo"), value: body, href, ...extra });
        out("applied");
        continue;
      }

      const field = captureField(item.target);
      if (!field) {
        out("no_field");
        continue;
      }
      if (who === "me" && field.key === "safety.health") {
        out("invalid_value"); // 건강은 사람 기록에만 둔다(내 기록에는 칸이 없다)
        continue;
      }
      const card = await cardOf(who);
      const op = item.op;
      const merged = importing ? mergeImport(field, card[field.section], item) : mergeCapture(field, card[field.section], item, op);
      if (noteOf && write && !importing) {
        const e = recordEffect(field, item, op, card[field.section], merged);
        if (e) effects.set(who, [...(effects.get(who) ?? []), e]);
      }
      // 내 리드미의 선물 목록은 '받고 싶은 것', 다른 사람 기록에서는 '해주고 싶은 선물'
      const label = who === "me" && field.key === "gifts.wishlist" ? translate(locale, "gift.wishTitle") : field.label[locale];
      const line = { who: names.get(who)!, isNew, op, field: label, value: describeCapture(field, item, locale), href, ...extra };
      if (!merged) {
        // 이미 그대로 적혀 있으면 '이미 알고 있어요', 지울 게 없으면 '이미 없어요'(값이 틀린 더하기·바꾸기는 버린다. 한도에 막혀 못 들어간 것도 '이미 알고 있어요'가 아니라 버린다)
        const why = importing ? (op === "remove" || mergeImport(field, null, item) ? "same" : "invalid") : whyUnchanged(field, item, op, card[field.section]);
        if (why === "same") lines.push({ ...line, same: true });
        out(why === "same" ? "same" : why === "capped" ? "limit" : "invalid_value");
        continue;
      }
      const key = `${who}:${field.section}`;
      if (!touched.has(key)) {
        touched.add(key);
        undo.push({ type: "section", who, section: field.section, before: card[field.section] ?? null, after: merged });
      } else {
        // 같은 항목을 이 말에서 또 고쳤다: 되돌릴 때 비교할 '적은 값'을 마지막 값으로
        const first = undo.find((u) => u.type === "section" && u.who === who && u.section === field.section);
        if (first && first.type === "section") first.after = merged;
      }
      if (write) {
        if (who === "me") await writeSection(q, s.user.id, field.section, merged);
        else await writeContactSection(q, s.user.id, who, field.section, merged);
      }
      (card as Record<string, unknown>)[field.section] = merged;
      lines.push(line);
      out("applied");
    }
    for (const [who, list] of [...effects]) {
      const row = live.get(who);
      const note = row ? openNote(row.payload, s.user.id, who) : null;
      if (!row || !note) {
        effects.delete(who); // 풀 수 없는 메모는 덮어쓰지 않는다(적힌 일이 없다)
        continue;
      }
      base.set(who, note.effects.length);
      const kept = mergeNoteEffects(note.effects, list); // 일의 수 한도(NOTE_EFFECTS_MAX)를 넘거나 이미 있는 일은 들어가지 않는다
      effects.set(who, kept.slice(note.effects.length)); // 메모에 실제로 남은 일만(화면이 더한 것·되돌릴 것을 이것으로 센다)
      await q("update notes set payload = $2::jsonb where id = $1::uuid", [row.id, JSON.stringify(sealNote(s.user.id, who, note.body, kept))]);
    }
  });
  return { lines, undo, outcomes, effects, base };
}

/** 저장이 끝난 뒤 화면을 새로 그리게 하고 이용 기록을 남긴다 */
function committed(s: Session) {
  track("capture", { userId: s.user.id });
  revalidatePath("/people", "layout");
  revalidatePath("/home");
  revalidatePath("/calendar");
  revalidatePath("/me");
}

/** 확인 화면에 보일 줄(저장 단계가 쓰는 항목은 빼고 화면용 줄만) */
const plain = (l: CaptureDraftLine): CaptureLine => ({ who: l.who, isNew: l.isNew, op: l.op, same: l.same, field: l.field, value: l.value, href: l.href });

/** 메모 저장 결과 */
export interface MemoResult {
  ok: boolean;
  error: "nothing" | "failed" | null;
  /** 실제로 메모가 들어간 사람(contactId): 고른 사람이 고른 순서대로, 이번에 새로 더한 사람이 뒤에 */
  ids: string[];
  /** 이번에 새로 더한 사람(contactId와 이름) */
  created: { id: string; name: string }[];
  /** 사람마다 남긴 메모 id(ids와 같은 순서): 화면이 이어서 proposeSaved로 '이렇게 기억해 둘까요?'를 만든다 */
  notes: { contactId: string; noteId: string }[];
  /** 이 계정의 첫 메모다(이전에 쓴 메모가 하나도 없었다): 화면이 첫 메모 뒤 '알림 받기' 안내를 띄울 차례를 정한다 */
  first: boolean;
}

/**
 * 메모 글을 사람마다 한 건씩 넣는다(트랜잭션 안에서 부른다): 내 사람(wanted)은 고른 순서대로(RLS가 남의 줄은 안 보여 주고, 메모가 LIMITS.notes개인 사람은 건너뛴다),
 * 아직 없는 사람(names)은 사람 더하기와 같은 길로 만들어 그 사람 메모로 남긴다(사람 수 LIMITS.people를 지킨다). 메모 저장과 '기억해 두기' 확인이 같이 쓴다
 */
async function insertMemoNotes(q: Q, s: Session, text: string, wanted: string[], names: string[]): Promise<{ done: string[]; noteIds: Map<string, string>; created: { id: string; name: string }[] }> {
  const done: string[] = [];
  const noteIds = new Map<string, string>(); // 사람 contactId → 그 사람에게 남긴 메모 id
  const created: { id: string; name: string }[] = [];
  const mine = wanted.length ? new Set((await q<{ id: string }>("select id from contacts where user_id = $1 and id = any($2::uuid[])", [s.user.id, wanted])).map((r) => r.id)) : new Set<string>();
  for (const id of wanted.filter((x) => mine.has(x))) {
    // 한 사람에게 메모는 LIMITS.notes개까지(넘으면 그 사람은 건너뛴다)
    const n = await q.one<{ n: number }>("select count(*)::int as n from notes where contact_id = $1", [id]);
    if ((n?.n ?? 0) >= LIMITS.notes) continue;
    const n2 = await q.one<{ id: string }>("insert into notes (author_id, contact_id, label, payload) values ($1, $2, '', $3) returning id", [s.user.id, id, JSON.stringify(sealNote(s.user.id, id, text))]);
    noteIds.set(id, n2!.id);
    done.push(id);
  }
  if (names.length) {
    // 사람 수 한도(LIMITS.people)를 지키며 새 사람을 더한다(말로 적기·사람 더하기와 같다): 같은 사람이 동시에 두 번 적어도 한도가 어긋나지 않게 줄 세운다
    await q("select pg_advisory_xact_lock(hashtext($1))", [`capture:${s.user.id}`]);
    let total = (await q.one<{ n: number }>("select count(*)::int as n from contacts where user_id = $1", [s.user.id]))?.n ?? 0;
    for (const name of names) {
      if (total >= LIMITS.people) break;
      total++;
      const c = await q.one<{ id: string }>("insert into contacts (user_id, nickname) values ($1, $2) returning id", [s.user.id, name]);
      await q("insert into contact_cards (contact_id, author_id) values ($1, $2)", [c!.id, s.user.id]);
      const n2 = await q.one<{ id: string }>("insert into notes (author_id, contact_id, label, payload) values ($1, $2, '', $3) returning id", [s.user.id, c!.id, JSON.stringify(sealNote(s.user.id, c!.id, text))]);
      noteIds.set(c!.id, n2!.id);
      created.push({ id: c!.id, name });
      done.push(c!.id);
    }
  }
  return { done, noteIds, created };
}

/**
 * 메모 저장 본체(메모 쓰기와 온보딩의 첫 메모가 같이 쓴다): 글을 고른 사람마다 메모로 남기고, 아직 없는 사람(newNames)은 사람 더하기와 같은 길로 만들어 그 사람 메모로 남긴다 — 한 트랜잭션.
 * AI 정리는 여기서 하지 않는다: 메모만 빨리 저장해 돌려주고, 화면이 남긴 메모 id(notes)로 proposeSaved를 이어 불러 '이렇게 기억해 둘까요?'를 카드로 보인다.
 * extra는 같은 트랜잭션 안에서 메모가 하나라도 들어갔을 때만 한 번 더 부르는 일(온보딩 마침)
 */
async function commitMemo(s: Session, rawText: string, rawIds: string[], via: "voice" | "text", rawNames: string[], extra?: (q: Q) => Promise<void>): Promise<MemoResult> {
  const none: MemoResult = { ok: false, error: "nothing", ids: [], created: [], notes: [], first: false };
  const text = clip(String(rawText ?? "").trim(), 1000).trim();
  const wanted = [...new Set((Array.isArray(rawIds) ? rawIds : []).filter((id): id is string => typeof id === "string" && isUuid(id)))];
  // 새 사람 이름: 다듬고(길이 한도), 같은 이름은 한 명으로, 한 번에 NEW_PEOPLE_MAX명까지
  const seen = new Set<string>();
  const names = (Array.isArray(rawNames) ? rawNames : [])
    .filter((n): n is string => typeof n === "string")
    .map(tidyName)
    .filter((n) => {
      const key = nameKey(n);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, NEW_PEOPLE_MAX);
  if (!text || (!wanted.length && !names.length)) return none;
  let saved: string[] = [];
  let noteIds = new Map<string, string>(); // 사람 contactId → 그 사람에게 남긴 메모 id(기억해 둘 것 제안이 어느 메모의 일인지 알도록)
  let created: { id: string; name: string }[] = [];
  let first = false;
  try {
    saved = await s.tx(async (q) => {
      // 첫 메모인지: 메모를 넣기 전에 이 계정의 메모가 하나라도 있었나
      first = !(await q.one("select 1 as x from notes where author_id = $1 limit 1", [s.user.id]));
      const r = await insertMemoNotes(q, s, text, wanted, names);
      noteIds = r.noteIds;
      created = r.created;
      if (r.done.length) await extra?.(q);
      return r.done;
    });
  } catch {
    return { ok: false, error: "failed", ids: [], created: [], notes: [], first: false };
  }
  if (!saved.length) return { ok: false, error: "failed", ids: [], created: [], notes: [], first: false };
  track("note_add", { userId: s.user.id, source: via });
  for (let i = 0; i < created.length; i++) track("person_add", { userId: s.user.id, source: "memo" });
  revalidatePath("/people", "layout");
  if (created.length) revalidatePath("/home");
  return { ok: true, error: null, ids: saved, created, notes: saved.map((contactId) => ({ contactId, noteId: noteIds.get(contactId)! })), first };
}

/**
 * 메모 쓰기 화면의 저장: 적은 글을 고른 사람마다 메모로 바로 남기고(사람마다 한 건, 글은 그대로) 곧바로 돌려준다. 아직 없는 사람은 이름(newNames)으로 새로 더한다.
 * 기억해 둘 것은 이어서 화면이 proposeSaved로 묻는다(메모는 이미 저장됐으니 AI가 꺼져 있거나 하루 한도에 닿거나 실패하면 제안만 안 된다). 제안은 아무것도 적지 않고,
 * 사람이 확인(confirmRemember)한 줄만 적는다
 */
export async function saveMemo(rawText: string, rawIds: string[], via: "voice" | "text", newNames: string[] = []): Promise<MemoResult> {
  const s = await requireSession();
  return commitMemo(s, rawText, rawIds, via, newNames);
}

/**
 * 온보딩의 첫 메모 저장: saveMemo와 같고, 메모가 들어가면 같은 트랜잭션에서 온보딩을 마친다(markOnboarded: 아직 온보딩 전인 사람만 부를 수 있다).
 * AI가 꺼져 있어도 메모는 저장된다(정리만 건너뛴다). tz는 그 사람 기기의 시간대
 */
export async function saveFirstMemo(rawText: string, rawIds: string[], via: "voice" | "text", newNames: string[], tz: string): Promise<MemoResult> {
  const s = await requireSession({ onboarding: true });
  const first = !s.profile.onboardedAt;
  const r = await commitMemo(s, rawText, rawIds, via, newNames, (q) => markOnboarded(q, s.user.id, tz));
  if (r.ok && first) track("onboarding_done", { userId: s.user.id, source: via === "voice" ? "memo_voice" : "memo_text" });
  return r;
}

// ── 기억해 둘 것 제안·확인 ─────────────────────────────────────────────
// 메모를 저장한 뒤 AI가 '이렇게 기억해 둘까요?'를 내놓는다(proposeSaved: 아무것도 적지 않는다). 사람이 켜 둔 줄만 confirmRemember가 적는다.
// 메모 정리(예전 organizeSaved)처럼 바로 적지 않는 이유: 다른 사람·새 사람 이야기, 알레르기 지우기·바꾸기, 날짜 풀이를 사람이 보고 정하게 하려고

/** 한 번에 받는 메모 수 */
const SAVED_MAX = 50;
/** 제안·확인이 한 번에 다루는 줄 수 */
const PROPOSAL_MAX = 60;

/** 글에서 말을 찾을 때 쓰는 모양: 띄어쓰기를 없앤다 */
const squash = (v: string) => v.replace(/\s+/g, "");

/** 사람이 짚은 메모들(saveMemo가 돌려준 notes)을 DB에서 읽는다: 내가 쓴 메모만, 그 사람의 메모일 때만, 보낸 차례대로. 글은 화면이 보낸 것이 아니라 DB에 있는 것을 쓴다 */
async function readNotes(s: Session, raw: unknown): Promise<{ contactId: string; noteId: string; body: string }[]> {
  const wanted = new Map<string, string>(); // 메모 id → 그 사람 contactId
  for (const n of (Array.isArray(raw) ? raw : []).slice(0, SAVED_MAX)) {
    if (n && typeof n.contactId === "string" && typeof n.noteId === "string" && isUuid(n.contactId) && isUuid(n.noteId)) wanted.set(n.noteId, n.contactId);
  }
  if (!wanted.size) return [];
  const order = [...wanted.keys()];
  const rows = await s.tx(async (q) => {
    const got = await q<{ id: string; contact_id: string; payload: unknown }>("select id, contact_id, payload from notes where id = any($1::uuid[]) and author_id = $2", [order, s.user.id]);
    return got.flatMap((r) => {
      if (wanted.get(r.id) !== r.contact_id) return [];
      const body = openNote(r.payload, s.user.id, r.contact_id)?.body ?? "";
      return body.trim() ? [{ contactId: r.contact_id, noteId: r.id, body }] : [];
    });
  });
  return rows.sort((a, b) => order.indexOf(a.noteId) - order.indexOf(b.noteId));
}

/**
 * 저장한 메모를 AI가 읽어 '이렇게 기억해 둘까요?'의 줄들로 만든다(실패는 state로 알린다: 메모는 이미 저장됐다). 아무것도 적지 않는다(apply를 write 없이 돌린다).
 * 메모를 고른 사람뿐 아니라 메모에 나온 다른 내 사람·아직 없는 사람(새로)의 이야기도 그 사람 묶음으로 올린다. 올리지 않는 것(unfitForProposal): 나 · 누구인지 못 정한 줄 · 메모 칸(메모는 이미 통째로 저장했다).
 * 알레르기·못 먹는 것을 지우거나 바꾸는 줄도 올린다(예전처럼 조용히 버리지 않는다). 이미 그렇게 적혀 있는 줄(same)은 올리지 않는다.
 * noteOf가 null이면 아직 저장하지 않은 메모(사람을 못 골랐다): 메모를 읽지도 확인하지도 않고 글만 읽어 사람을 찾는다 — 글에 나온 사람(AI가 부름말로 찾은 내 사람·아직 없는 사람)이 글에 나온 차례대로 묶음이 되고, 한 줄도 없는 사람은 올리지 않는다.
 * heard는 글 안에 실제로 있는 말일 때만 남긴다. 화면에 흔적이 없는 때도 있어 실행마다 한 줄을 로그로 남긴다(Vercel 런타임 로그): 글·이름은 담지 않고 결과와 개수만
 */
async function proposeMemo(s: Session, text: string, ids: string[], noteOf: ReadonlyMap<string, string> | null): Promise<{ state: ProposeResult["state"]; groups: ProposalGroup[] }> {
  const t0 = Date.now();
  let state: ProposeResult["state"] = "nothing";
  const stat = { people: 0, items: 0, rows: 0, lines: 0, why: "" };
  try {
    const all = await listPeopleLite(s);
    const picked = ids.map((id) => all.find((p) => p.contactId === id)).filter((p): p is Person => !!p);
    stat.people = picked.length;
    if (noteOf) {
      if (!picked.length) return { state, groups: [] };
      // 응답을 보낸 뒤 AI가 끝나기 전에 메모를 모두 지웠으면 AI를 부르지도 않는다
      const alive = await s.tx((q) => q<{ id: string }>("select id from notes where id = any($1::uuid[])", [[...noteOf.values()]]));
      if (!alive.length) return { state, groups: [] };
    }
    const pickedIds = picked.map((p) => p.contactId);
    // 여러 사람이면 글 앞에 @이름을 붙여 누구 이야기인지 짚는다(한 사람이면 그 사람 화면에서 적은 것처럼, 아무도 안 골랐으면 글 그대로)
    const prefix = pickedIds.length <= 1 ? "" : `${picked.map((p) => `@${displayName(p)}`).join(" ")} `;
    const said = `${prefix}${text}`;
    // 글은 1000자까지 끝까지 읽고, 앞에 붙인 @이름 짚기는 그 한도 밖에 둔다
    const c = await classify(said, pickedIds.length === 1 ? pickedIds[0] : undefined, picked.map((p) => ({ id: p.contactId, label: displayName(p) })), s, prefix.length + MEMO_READ_MAX);
    if ("error" in c) {
      state = c.error;
      return { state, groups: [] };
    }
    stat.items = c.items.length;
    const resolved = resolveCapture(c.items, c.people.map(asCapture), { detect: true, certain: c.certain });
    const why = (f: string, op: CaptureOp, reason: string) => `${f}/${op}/${reason}`;
    const rows = resolved.filter((r) => !unfitForProposal(r));
    stat.rows = rows.length;
    const dropped = [
      ...c.items.flatMap((it, i) => (resolved.some((r) => r.idx === i) ? [] : [why(it.target, it.op, "no_target")])),
      ...resolved.flatMap((r) => {
        const reason = unfitForProposal(r);
        return reason ? [why(r.item.target, r.item.op, reason)] : [];
      }),
    ];
    stat.why = dropped.join(", ");
    if (!rows.length) return { state, groups: [] };
    const done = await apply(c.s, c.people, rows, false);
    stat.why = [...done.outcomes.map((o) => why(o.f, o.op, o.why)), ...dropped].join(", ");
    const groups: ProposalGroup[] = [];
    const byKey = new Map<string, ProposalGroup>();
    for (const l of done.lines) {
      if (l.same) continue;
      const field = captureField(l.item.target);
      const t = l.target;
      if (!field || (t.kind !== "person" && t.kind !== "new")) continue;
      const key = t.kind === "person" ? t.id : `new:${nameKey(t.name)}`;
      let g = byKey.get(key);
      if (!g) {
        g = { key, id: t.kind === "person" ? t.id : null, name: t.kind === "person" ? l.who : t.name, isNew: t.kind === "new", lines: [] };
        byKey.set(key, g);
        groups.push(g);
      }
      // 날짜 칸(양력 생일·기념일·챙길 날)은 날짜를 날짜 칸에 보이고 고칠 수 있게: 값에는 이름(집들이)만 남긴다
      const date = (field.kind === "date" || field.kind === "anniversary") && editableDate(l.item.date, l.op) ? l.item.date : null;
      const value = date ? (field.kind === "anniversary" ? (l.item.label ?? "").trim() : "") : l.value;
      const heard = l.item.heard && squash(text).includes(squash(l.item.heard)) ? l.item.heard : null;
      g.lines.push({ key: String(l.idx), op: l.op, section: field.section, label: l.field, value, date, heard, item: l.item });
    }
    // 메모를 고른 사람이 먼저(고른 차례대로), 그다음 다른 사람, 새 사람이 뒤에(저장 전 메모는 고른 사람이 없으니 글에 나온 차례 그대로)
    const rank = (g: ProposalGroup) => (!noteOf ? 0 : g.id ? (pickedIds.includes(g.id) ? pickedIds.indexOf(g.id) : 1000) : 2000);
    groups.sort((a, b) => rank(a) - rank(b));
    stat.lines = groups.reduce((n, g) => n + g.lines.length, 0);
    state = stat.lines ? "ok" : done.lines.length ? "known" : "nothing";
    return { state, groups };
  } catch (e) {
    state = "failed";
    console.error("[propose] failed", { message: e instanceof Error ? e.message : String(e) });
    return { state, groups: [] };
  } finally {
    // JSON 한 줄로(객체를 그대로 찍으면 길어질 때 여러 줄로 갈라진다)
    console.info("[propose]", JSON.stringify({ state, ...stat, ms: Date.now() - t0 }));
  }
}

/**
 * 방금 저장한(또는 고친) 메모의 '이렇게 기억해 둘까요?'를 만든다. 메모는 saveMemo·saveFirstMemo가 돌려준 notes(또는 사람 메모장의 한 건)이고,
 * 글은 DB에 있는 그 메모의 글을 읽어 쓴다(내가 쓴 메모만). 같은 글이 든 메모들은 한 번에 읽는다(저장 한 번이면 한 묶음: 첫 묶음만).
 * AI 하루 한도(reserveAi)·안전 규칙은 말로 적기와 같다. 실패·AI 꺼짐·한도는 state로 알리고 던지지 않는다. 아무것도 적지 않는다
 */
export async function proposeSaved(rawNotes: { contactId: string; noteId: string }[]): Promise<ProposeResult> {
  const s = await requireSession();
  const none: ProposeResult = { state: "failed", groups: [], notes: [] };
  let rows: Awaited<ReturnType<typeof readNotes>>;
  try {
    rows = await readNotes(s, rawNotes);
  } catch {
    return none;
  }
  if (!rows.length) return none;
  const body = rows[0]!.body;
  const group = rows.filter((r) => r.body === body);
  const done = await proposeMemo(s, body, group.map((r) => r.contactId), new Map(group.map((r) => [r.contactId, r.noteId])));
  return { ...done, notes: group.map((r) => ({ contactId: r.contactId, noteId: r.noteId })) };
}

/**
 * 사람을 하나도 못 고른 글(칩·@·등록한 이름이 없다)에서 AI가 먼저 사람을 찾아 '이렇게 기억해 둘까요?'의 줄들로 만든다. 아무것도 저장하지 않는다: 메모도, 사람도, 기록도.
 * 글에 나온 사람(AI가 부름말로 찾은 내 사람 · 아직 없는 사람 '새로')마다 묶음이 되고, 사람이 확인하면(confirmRemember · confirmFirstRemember의 unsaved) 그때 사람을 만들고 메모를 남기고 줄을 적는다.
 * AI 하루 한도(reserveAi)·안전 규칙·AI 호출 한 번은 저장한 메모의 제안(proposeSaved)과 같다. 줄이 하나도 없으면(아무도 못 찾았다·이미 아는 내용·AI 꺼짐·한도·실패) state로 알리고 던지지 않는다.
 * 온보딩 전 사람(첫 메모)도 부를 수 있다: 읽기만 하고 아무것도 적지 않는다
 */
export async function proposeUnsaved(rawText: string): Promise<ProposeResult> {
  const s = await requireSession({ onboarding: true });
  const text = clip(String(rawText ?? "").trim(), 1000).trim();
  if (!text) return { state: "nothing", groups: [], notes: [] };
  const done = await proposeMemo(s, text, [], null);
  return { ...done, notes: [] };
}

/**
 * '기억해 두기' 확인: 사람이 켜 둔 줄만 적는다. 화면이 보낸 줄은 믿지 않고 다시 확인한다 —
 * 메모는 DB에서 읽고(내가 쓴 메모만), 사람은 내 사람일 때만(아니면 줄째 버린다), 항목은 AI 응답과 같은 다듬기(칸·선택지·길이·날짜)를 다시 거치고 apply가 칸에 맞는 값인지 다시 본다.
 * 아직 없는 사람(이름)은 그 이름의 내 사람이 이미 있으면 그 사람으로, 없으면 새로 만들고(한 번에 NEW_PEOPLE_MAX명·LIMITS.people까지) 같은 메모 글을 그 사람 메모장에도 남긴다.
 * 다른 사람에게도 같은 글의 메모가 아직 없으면 남긴다. 적은 것은 그 메모의 암호화된 내용에 '더한 것'으로 같이 남아 메모를 지울 때 같이 되돌릴 수 있다.
 * 메모를 만드는 일과 적는 일은 따로 한 트랜잭션이다(적는 쪽은 같은 저장 잠금을 쓴다): 적다가 실패해도 메모는 남는다(화면은 실패로 알린다).
 * unsaved를 주면 아직 저장하지 않은 메모다(사람을 못 골라 proposeUnsaved가 사람을 찾았다): 읽을 메모가 없으니 글은 unsaved.text를 쓰고(저장과 같은 다듬기), 줄이 있는 사람마다 메모를 남기고 줄을 적는다.
 * 어느 사람의 메모도 남기지 못했으면 ok가 false다(아무것도 저장되지 않았다)
 */
export async function confirmRemember(rawNotes: { contactId: string; noteId: string }[], rawLines: ConfirmLine[], unsaved?: UnsavedMemo): Promise<ConfirmResult> {
  return confirmCore(await requireSession(), rawNotes, rawLines, unsaved);
}

/**
 * 온보딩의 첫 메모에서 사람을 못 골랐을 때의 '기억해 두기'(confirmRemember의 unsaved와 같고, 메모가 들어가면 같은 트랜잭션에서 온보딩을 마친다: saveFirstMemo와 같다).
 * tz는 그 사람 기기의 시간대
 */
export async function confirmFirstRemember(rawLines: ConfirmLine[], unsaved: UnsavedMemo, tz: string): Promise<ConfirmResult> {
  const s = await requireSession({ onboarding: true });
  const first = !s.profile.onboardedAt;
  const r = await confirmCore(s, [], rawLines, unsaved, (q) => markOnboarded(q, s.user.id, tz));
  if (r.ok && first) track("onboarding_done", { userId: s.user.id, source: unsaved?.via === "voice" ? "memo_voice" : "memo_text" });
  return r;
}

async function confirmCore(s: Session, rawNotes: { contactId: string; noteId: string }[], rawLines: ConfirmLine[], unsaved?: UnsavedMemo, extra?: (q: Q) => Promise<void>): Promise<ConfirmResult> {
  const none: ConfirmResult = { ok: false, people: [], created: 0, first: false };
  const { locale } = s.profile;
  // 저장 전 메모(memo)면 글은 화면이 보낸 것을 저장과 같게 다듬어 쓴다(메모를 쓴 사람이 정하는 글이라 믿지 않아도 될 것이 없다: 길이만 맞춘다)
  const memo = unsaved && typeof unsaved === "object" ? { text: clip(String(unsaved.text ?? "").trim(), 1000).trim(), via: unsaved.via === "voice" ? ("voice" as const) : ("text" as const) } : null;
  let saved: Awaited<ReturnType<typeof readNotes>> = [];
  if (memo) {
    if (!memo.text) return none;
  } else {
    try {
      saved = await readNotes(s, rawNotes);
    } catch {
      return none;
    }
    if (!saved.length) return none;
  }
  const body = memo ? memo.text : saved[0]!.body;
  const own = new Map(saved.filter((r) => r.body === body).map((r) => [r.contactId, r.noteId]));

  // 1. 줄 다듬기: 누구인지는 화면이 아니라 여기서 정한다(내 사람 id 또는 새 사람 이름)
  const given = (Array.isArray(rawLines) ? rawLines : []).slice(0, PROPOSAL_MAX).filter((l): l is ConfirmLine => !!l && typeof l === "object" && !!l.item && typeof l.item === "object");
  const entries = given.flatMap((l): CaptureItem[] => {
    if (l.id !== null && l.id !== undefined) return typeof l.id === "string" && isUuid(l.id) ? [{ ...l.item, who: { type: "existing", contactId: l.id, name: null } }] : [];
    const name = tidyName(typeof l.name === "string" ? l.name : "");
    return name ? [{ ...l.item, who: { type: "new", contactId: null, name } }] : [];
  });
  const clean = cleanCaptureItems(entries, new Date(), PROPOSAL_MAX, todayFor(s.profile)).filter((it) => it.target !== "memo");
  const people = await listPeopleLite(s);
  const known = people.map(asCapture);
  // 새 사람이라던 이름이 이미 내 사람이면 그 사람으로(같은 사람이 둘 생기지 않게), 같은 이름이 여럿이면 누구인지 모르니 버린다
  const items = clean.flatMap((it): CaptureItem[] => {
    if (it.who.type !== "new") return [it];
    const hit = matchPeople(it.who.name ?? "", known).exact;
    if (!hit.length) return [it];
    return hit.length === 1 ? [{ ...it, who: { type: "existing", contactId: hit[0]!.id, name: null } }] : [];
  });
  const rows = resolveSaved(items, known).filter((r) => r.target.kind === "person" || r.target.kind === "new");
  if (!rows.length) return memo ? none : { ok: true, people: [], created: 0, first: false };

  // 2. 메모 남기기: 줄이 있는 사람마다 그 메모가 있어야 한다(메모를 고른 사람은 이미 있고, 다른 사람·새 사람은 같은 글을 남긴다)
  const personIds = [...new Set(rows.flatMap((r) => (r.target.kind === "person" ? [r.target.id] : [])))];
  const newNames = [...new Map(rows.flatMap((r) => (r.target.kind === "new" ? [[nameKey(r.target.name), r.target.name] as const] : []))).values()].slice(0, NEW_PEOPLE_MAX);
  const noteOf = new Map<string, string>();
  for (const id of personIds) if (own.has(id)) noteOf.set(id, own.get(id)!);
  let created: { id: string; name: string }[] = [];
  let first = false;
  try {
    await s.tx(async (q) => {
      // 저장 전 메모면 첫 메모인지: 메모를 넣기 전에 이 계정의 메모가 하나라도 있었나
      if (memo) first = !(await q.one("select 1 as x from notes where author_id = $1 limit 1", [s.user.id]));
      const wanted: string[] = [];
      for (const id of personIds.filter((x) => !own.has(x))) {
        const kept = await listNotes(q, s.user.id, id);
        const same = kept.find((n) => n.body.trim() === body.trim());
        if (same) noteOf.set(id, same.id);
        else wanted.push(id);
      }
      if (wanted.length || newNames.length) {
        const r = await insertMemoNotes(q, s, body, wanted, newNames);
        for (const [id, noteId] of r.noteIds) noteOf.set(id, noteId);
        created = r.created;
      }
      // 저장 전 메모가 한 사람에게라도 들어갔으면 같은 트랜잭션에서 한 번 더 부르는 일(온보딩 마침)
      if (memo && noteOf.size) await extra?.(q);
    });
  } catch {
    return none;
  }
  // 저장 전 메모를 한 사람에게도 못 남겼다(메모 한도·사람 한도): 아무것도 저장되지 않았다
  if (memo && !noteOf.size) return none;
  for (let i = 0; i < created.length; i++) track("person_add", { userId: s.user.id, source: "memo" });
  if (memo) track("note_add", { userId: s.user.id, source: memo.via });

  // 3. 적기: 새로 만든 사람은 이제 내 사람이다(사람 목록은 이 요청에서 이미 읽어 새로 만든 사람은 여기서 보탠다)
  const madeBy = new Map(created.map((c) => [nameKey(c.name), c.id]));
  const fresh: Person[] = created.map((c) => ({ contactId: c.id, personId: null, name: c.name, nickname: c.name, avatar: null, card: {}, answered: {}, updatedAt: null, asking: null, folderIds: [], favorite: false, viewDays: 0, viewedOn: null }));
  const targeted = rows.flatMap((r): ResolvedCapture[] => {
    if (r.target.kind === "person") return [r];
    if (r.target.kind !== "new") return [];
    const id = madeBy.get(nameKey(r.target.name));
    return id ? [{ ...r, target: { kind: "person", id } }] : []; // 한도에 막혀 못 만든 사람의 줄은 버린다
  });
  let done: Awaited<ReturnType<typeof apply>>;
  try {
    done = await apply(s, [...people, ...fresh], targeted, true, false, noteOf);
  } catch (e) {
    console.error("[confirm] failed", { message: e instanceof Error ? e.message : String(e) });
    if (created.length) committed(s);
    return { ok: false, people: [], created: created.length, first: false };
  }
  const lines = new Map<string, EffectLine[]>();
  for (const l of done.lines) {
    const field = captureField(l.item.target);
    if (l.same || !field || l.target.kind !== "person") continue;
    lines.set(l.target.id, [...(lines.get(l.target.id) ?? []), { section: field.section, label: l.field, value: proposalValue(l.op, l.value, locale) }]);
  }
  const made = new Set(created.map((c) => c.id));
  // 사람마다 이번에 바뀐 칸(되돌리기가 쓴다: 더하기·바꾸기·빼기 모두). apply가 칸마다 옛 값·적은 값을 한 번씩 남긴다
  const steps = new Map<string, UndoStep[]>();
  for (const u of done.undo) {
    if (u.type !== "section" || u.who === "me" || u.after == null) continue;
    steps.set(u.who, [...(steps.get(u.who) ?? []), { section: u.section, before: u.before ?? null, after: u.after }]);
  }
  const result: AppliedPerson[] = [];
  for (const id of new Set(targeted.flatMap((r) => (r.target.kind === "person" ? [r.target.id] : [])))) {
    const noteId = noteOf.get(id);
    const person = [...people, ...fresh].find((p) => p.contactId === id);
    if (!noteId || !person) continue; // 메모를 못 남긴 사람(메모 한도 등)은 적지 않았다
    result.push({ contactId: id, noteId, name: displayName(person), isNew: made.has(id), lines: lines.get(id) ?? [], undo: steps.get(id) ?? [], from: done.base.get(id) ?? 0 });
  }
  if (done.lines.some((l) => !l.same) || created.length) committed(s);
  else revalidatePath("/people", "layout");
  // 저장 전 메모는 이번에 메모가 새로 생겼으니 홈의 최근 메모도 다시 그린다
  if (memo) revalidatePath("/home");
  return { ok: memo ? result.length > 0 : true, people: result, created: created.length, first: !!memo && first };
}

/**
 * 칸 하나 되돌리기: 지금 값이 그때 적은 값(after) 그대로일 때만 옛 값(before)으로 — 그 사이에 고친 내용을 옛 값으로 덮어쓰지 않으려고, 달라졌으면 그 항목은 그대로 둔다(false).
 * after가 없는 옛 요청은 예전처럼 되돌린다. mine은 이 트랜잭션에서 잠그고 읽은 내 기록(who가 me일 때만 쓴다)
 */
async function undoSection(q: Q, s: Session, op: Extract<UndoOp, { type: "section" }>, mine: PartialCard): Promise<boolean> {
  const section = op.section;
  if (op.after !== undefined) {
    const now = op.who === "me" ? mine[section] : (await readContactCard(q, s.user.id, op.who, true))[section];
    if (!sameSectionValue(section, now, op.after)) return false;
  }
  if (op.who === "me") {
    if (op.before == null) await q("delete from card_sections where owner_id = $1 and section = $2", [s.user.id, section]);
    else await writeSection(q, s.user.id, section, sanitizeSection(section, op.before) as CardData[Section]);
  } else if (op.before == null) {
    await q("update contact_cards set sections = sections - $2::text where contact_id = $1::uuid", [op.who, section]);
  } else {
    await writeContactSection(q, s.user.id, op.who, section, sanitizeSection(section, op.before));
  }
  return true;
}

/** 화면에서 받은 UndoOp 한 칸짜리가 모양이 맞나(내 것만 고치므로 값은 받아도 되지만 칸·사람은 확인한다) */
const validSectionOp = (op: UndoOp | undefined): op is Extract<UndoOp, { type: "section" }> =>
  op?.type === "section" && isSection(op.section) && typeof op.who === "string" && (op.who === "me" || isUuid(op.who));

/**
 * 방금 말로 적은 것 되돌리기(거꾸로). 항목은 그 뒤에 직접 고치지 않았을 때만 되돌린다(지금 값이 말로 적은 값 그대로일 때):
 * 그 사이에 고친 내용을 옛 값으로 덮어쓰지 않으려고, 달라졌으면 그 항목은 그대로 둔다
 */
export async function undoCapture(ops: UndoOp[]): Promise<{ ok: boolean }> {
  const s = await requireSession();
  if (!Array.isArray(ops)) return { ok: false };
  try {
    await s.tx(async (q) => {
      await q("select pg_advisory_xact_lock(hashtext($1))", [`capture:${s.user.id}`]);
      const mine = (await readCard(q, s.user.id, true)).card;
      for (const op of [...ops].reverse()) {
        if (op?.type === "note" && isUuid(op.id)) await q("delete from notes where id = $1::uuid", [op.id]);
        else if (op?.type === "contact" && isUuid(op.contactId)) await q("delete from contacts where id = $1::uuid", [op.contactId]);
        else if (validSectionOp(op)) await undoSection(q, s, op, mine);
      }
    });
  } catch {
    return { ok: false };
  }
  revalidatePath("/people", "layout");
  revalidatePath("/home");
  revalidatePath("/me");
  return { ok: true };
}

/**
 * '기억해 두기' 카드의 되돌리기: 이번 확인이 바꾼 칸을 사람마다 옛 값으로 되돌린다(더하기·바꾸기·빼기 모두. 메모·사람은 그대로).
 * 칸은 지금 값이 그때 적은 값 그대로일 때만 되돌린다(그 사이 직접 고친 칸은 건드리지 않는다). 한 사람의 칸을 모두 되돌렸으면 그 메모에 이번에 붙은 일(from 뒤)도 걷어 낸다.
 * restored는 실제로 되돌린 칸의 수: 0이면 아무것도 되돌리지 못한 것이니 화면은 '되돌렸어요'를 보이지 않는다
 */
export async function undoRemembered(raw: Pick<AppliedPerson, "contactId" | "noteId" | "from" | "undo">[]): Promise<{ ok: boolean; restored: number }> {
  const s = await requireSession();
  const people = (Array.isArray(raw) ? raw : []).slice(0, SAVED_MAX).filter((p) => !!p && isUuid(p.contactId) && isUuid(p.noteId) && Array.isArray(p.undo));
  if (!people.length) return { ok: false, restored: 0 };
  try {
    const restored = await s.tx(async (q) => {
      // 저장 잠금 → 메모 줄 → 사람 기록 차례(기억해 두기를 적는 apply와 같다)
      await q("select pg_advisory_xact_lock(hashtext($1))", [`capture:${s.user.id}`]);
      let total = 0;
      for (const p of people) {
        const steps = p.undo.slice(0, PROPOSAL_MAX).filter((u) => !!u && isSection(u.section) && u.after != null);
        if (!steps.length) continue;
        const row = await q.one<{ id: string; payload: unknown }>("select id, payload from notes where id = $1::uuid and contact_id = $2::uuid and author_id = $3 for update", [p.noteId, p.contactId, s.user.id]);
        let done = 0;
        for (const u of [...steps].reverse()) if (await undoSection(q, s, { type: "section", who: p.contactId, section: u.section, before: u.before ?? null, after: u.after }, {})) done++;
        total += done;
        // 칸을 모두 되돌렸으면 이 메모가 이번에 더한 일도 걷어 낸다(메모 글·그 전 일은 그대로)
        const note = row && done === steps.length ? openNote(row.payload, s.user.id, p.contactId) : null;
        if (row && note) {
          const start = Number.isInteger(p.from) && p.from > 0 ? p.from : 0;
          await q("update notes set payload = $2::jsonb where id = $1::uuid", [row.id, JSON.stringify(sealNote(s.user.id, p.contactId, note.body, [...note.effects.slice(0, start), ...effectsAfterRevert(note.effects.slice(start))]))]);
        }
      }
      return total;
    });
    if (restored) {
      revalidatePath("/people", "layout");
      revalidatePath("/home");
    }
    return { ok: true, restored };
  } catch {
    return { ok: false, restored: 0 };
  }
}

// ── 메모 지우기(같이 지우기) ─────────────────────────────────────────────
// 메모를 지울 때 그 메모가 사람 기록에 더한 것(AI 정리가 메모 안에 남겨 둔 일)을 같이 되돌릴 수 있다.
// 되돌리기는 지운 메모와 되돌린 칸을 화면이 들고 있다가(NoteRestore) 5초 안에 눌렀을 때 그대로 되살린다

/** 지운 메모를 되살리는 데 필요한 것(되돌린 칸은 UndoOp와 같은 뜻: 지금 값이 적힌 값 그대로일 때만 옛 값으로) */
export interface NoteRestore {
  id: string;
  contactId: string;
  label: string;
  body: string;
  /** ISO */
  createdAt: string;
  effects: NoteEffect[];
  ops: UndoOp[];
}

/**
 * 메모 지우기. revert면 그 메모가 더한 것도 같이 되돌린다: 지금도 그대로 남아 있고 다른 남는 메모가 뒷받침하지 않는 것만(revertEffects).
 * 한 트랜잭션(저장 잠금 → 메모 줄 → 사람 기록)이라, AI 정리가 아직 안 끝났어도 지운 메모에는 아무것도 적히지 않는다(apply가 같은 잠금·메모 줄을 본다).
 * 이미 지워졌으면 ok. 되살릴 것(restore)은 지운 메모를 풀 수 있었을 때 돌려준다(5초 되돌리기)
 */
export async function removeNote(contactId: string, noteId: string, revert: boolean): Promise<{ ok: boolean; restore: NoteRestore | null }> {
  const s = await requireSession();
  if (!isUuid(contactId) || !isUuid(noteId)) return { ok: false, restore: null };
  try {
    let existed = false;
    const restore = await s.tx(async (q) => {
      await q("select pg_advisory_xact_lock(hashtext($1))", [`capture:${s.user.id}`]);
      const row = await q.one<{ id: string; label: string; payload: unknown; created_at: Date }>("select id, label, payload, created_at from notes where id = $1::uuid and contact_id = $2::uuid for update", [noteId, contactId]);
      if (!row) return null; // 이미 없다
      existed = true;
      const note = openNote(row.payload, s.user.id, contactId);
      const ops: UndoOp[] = [];
      if (revert && note?.effects.length) {
        const rest = await q<{ payload: unknown }>("select payload from notes where contact_id = $1::uuid and id <> $2::uuid", [contactId, noteId]);
        const others = rest.flatMap((r) => openNote(r.payload, s.user.id, contactId)?.effects ?? []);
        const card = await readContactCard(q, s.user.id, contactId, true);
        const result = revertEffects(card, note.effects, others);
        for (const section of Object.keys(result.sections) as Section[]) {
          const data = result.sections[section]!;
          await writeContactSection(q, s.user.id, contactId, section, data);
          ops.push({ type: "section", who: contactId, section, before: card[section] ?? null, after: data });
        }
      }
      await q("delete from notes where id = $1::uuid", [noteId]);
      if (!note) return null; // 풀 수 없는 메모는 되살릴 내용이 없다
      return { id: row.id, contactId, label: row.label, body: note.body, createdAt: new Date(row.created_at).toISOString(), effects: note.effects, ops } satisfies NoteRestore;
    });
    // 지운 일을 센다(이용 기록: 같이 지우기를 켜고 지웠는지만, 글·이름은 없다)
    if (existed) track("note_delete", { userId: s.user.id, source: revert ? "with" : "only" });
    revalidatePath("/people", "layout");
    revalidatePath("/home");
    return { ok: true, restore };
  } catch {
    return { ok: false, restore: null };
  }
}

/** 지운 메모 되살리기(5초 안 되돌리기): 메모를 같은 id·날짜·더한 것 그대로 다시 넣고, 같이 되돌렸던 칸은 지금 값이 그때 되돌린 값 그대로일 때만 옛 값으로 */
export async function restoreNote(input: NoteRestore): Promise<{ ok: boolean }> {
  const s = await requireSession();
  const contactId = input?.contactId;
  const body = clip(String(input?.body ?? "").trim(), 1000).trim();
  const when = new Date(String(input?.createdAt ?? ""));
  if (!isUuid(input?.id) || !isUuid(contactId) || !body || Number.isNaN(when.getTime())) return { ok: false };
  const label = clip(String(input.label ?? "").trim(), 40);
  const ops = (Array.isArray(input.ops) ? input.ops : []).filter((op) => validSectionOp(op) && op.who === contactId);
  try {
    const ok = await s.tx(async (q) => {
      await q("select pg_advisory_xact_lock(hashtext($1))", [`capture:${s.user.id}`]);
      const n = await q.one<{ n: number }>("select count(*)::int as n from notes where contact_id = $1::uuid", [contactId]);
      if ((n?.n ?? 0) >= LIMITS.notes) return false;
      await q("insert into notes (id, author_id, contact_id, label, payload, created_at) values ($1::uuid, $2, $3::uuid, $4, $5::jsonb, $6::timestamptz) on conflict (id) do nothing", [
        input.id,
        s.user.id,
        contactId,
        label,
        JSON.stringify(sealNote(s.user.id, contactId, body, parseEffects(input.effects))),
        when.toISOString(),
      ]);
      for (const op of [...ops].reverse()) if (validSectionOp(op)) await undoSection(q, s, op, {});
      return true;
    });
    if (!ok) return { ok: false };
  } catch {
    return { ok: false };
  }
  revalidatePath("/people", "layout");
  revalidatePath("/home");
  return { ok: true };
}

// ── 메모 가져오기 ─────────────────────────────────────────────
// 사람들이 따로 적어 둔 메모(붙여넣은 글·받아쓴 글)를 긴 채로 읽어 새 사람을 더하거나 있는 사람에 없는 것만 더한다.
// 말로 적기와 같은 길(나누기 초안 → 확인 → 저장 → 되돌리기)을 쓰되: 글이 길어 조각으로 잘라 동시에 읽고(한 번 가져오기가 하루 한도 한 번),
// 더하기만 하고(이미 값이 있는 칸은 그대로), 범위를 정할 수 있다 — any: 메모에 여러 사람 / 내 사람 한 명(contactId): 그 사람 이야기뿐 / new: 아직 없는 한 사람.

/** 가져오기가 읽지 못한 이유(말로 적기와 같은 것 + 사진을 받지 않는 이유) */
export type ImportError = NonNullable<CaptureState["error"]> | "bad_image" | "not_memo" | "unreadable" | "sensitive";

/** 가져오기 초안: 말로 적기 초안 줄들. new 범위에서는 AI가 읽은 이름(없으면 빈 글), 사진이면 읽지 못해 건너뛴 사진 수를 같이 돌려준다 */
export interface ImportDraft {
  lines: CaptureDraftLine[];
  error: ImportError | null;
  name: string;
  skipped: number;
  /** 어느 줄에도 안 들어간 안전한 말(글 메모만. 사진은 글자가 없어 보지 않는다) */
  leftover?: string[];
}

/** 조각 사이를 이어 주는 앞 조각의 끝(누구 목록인지 알려 주는 용도) */
const PREVIOUS_CHARS = 200;

/** new 범위에서 메모가 한 사람을 부르는 이름: AI가 새 사람으로 읽은 이름 중 가장 많이 나온 것 */
function commonName(items: readonly CaptureItem[]): string {
  const count = new Map<string, { name: string; n: number }>();
  for (const it of items) {
    if (it.who.type !== "new") continue;
    const name = tidyName(it.who.name);
    if (!name) continue;
    const key = nameKey(name);
    const cur = count.get(key);
    if (cur) cur.n++;
    else count.set(key, { name, n: 1 });
  }
  return [...count.values()].sort((a, b) => b.n - a.n)[0]?.name ?? "";
}

/** 받지 않은 사진의 이유 중 사람에게 가장 알려 줄 것(신분증·카드 > 메모가 아님 > 글이 안 읽힘 > 적을 게 없음) */
const REJECT_ORDER: ImportError[] = ["sensitive", "not_memo", "unreadable", "nothing"];
const rejectReason = (kind: ImageKind): ImportError => (kind === "id_or_payment" || kind === "inappropriate" ? "sensitive" : kind === "other" ? "not_memo" : kind === "unreadable" ? "unreadable" : "nothing");

/** 가져올 것: 메모 글, 또는 서버가 이미 확인한 사진들(JPEG data URL, 저장하지 않고 AI에만 보낸다) */
type ImportInput = { kind: "text"; memo: string } | { kind: "images"; photos: string[] };

/**
 * 읽기 본체(글·사진 공통): 한도를 잡고 AI로 읽어 항목을 다듬고, 범위에 맞게 대상을 정해 초안 줄들로 돌려준다.
 * - 읽는 사진이 아니면(풍경·신분증·카드·안 읽힘) 아무것도 적지 않는다. 읽은 항목은 tidyImportItems로 쓸데없는 것(식별 정보·긴 메모·중복·메모뿐인 새 사람)을 걸러 낸다
 * - 한 조각·한 장이라도 불러 보지 못했으면 통째로 실패로 하고 한도를 돌려준다. 불러서 답을 받은 뒤의 거절(사진이 메모가 아님 등)은 비용이 났으니 돌려주지 않는다
 */
async function runImport(s: Session, scopeRaw: string, input: ImportInput): Promise<ImportDraft> {
  const none = (error: ImportError, skipped = 0): ImportDraft => ({ lines: [], error, name: "", skipped });
  const { locale } = s.profile;
  if (!aiConfigured()) return none("ai_off");
  const people = await listPeopleLite(s);
  let scope: ImportScope = { kind: "any" };
  let about: Person | undefined;
  if (scopeRaw === "new") scope = { kind: "new" };
  else if (isUuid(scopeRaw)) {
    about = people.find((p) => p.contactId === scopeRaw);
    if (!about) return none("failed");
    scope = { kind: "person", person: asCapture(about) };
  }
  const gate = await reserveAi({ id: s.user.id, demo: s.user.isAnonymous || s.profile.isDemo }, "import");
  if (gate === "user_limit" || gate === "global_limit") return none("limit");
  if (gate !== "ok") return none("failed");
  const known = people.map(asCapture);
  let items: CaptureItem[];
  let skipped = 0;
  if (input.kind === "images") {
    const settled = await Promise.allSettled(input.photos.map((url) => classifyImportImage(url, known, locale, scope)));
    if (settled.some((r) => r.status === "rejected")) {
      await refundAi(s.user.id, "import");
      return none("failed");
    }
    const readings = settled.map((r) => (r as PromiseFulfilledResult<ImageReading>).value);
    const accepted = readings.filter((r) => r.accepted);
    skipped = readings.length - accepted.length;
    track("import_draft", { userId: s.user.id, source: "image" });
    if (!accepted.length) {
      const why = readings.map((r) => rejectReason(r.kind)).sort((a, b) => REJECT_ORDER.indexOf(a) - REJECT_ORDER.indexOf(b))[0]!;
      return none(why, skipped);
    }
    items = accepted.flatMap((r) => r.items);
  } else {
    const chunks = splitMemo(input.memo);
    try {
      items = (await Promise.all(chunks.map((c, i) => classifyImport(c, i ? chunks[i - 1]!.slice(-PREVIOUS_CHARS) : "", known, locale, scope)))).flat();
    } catch {
      await refundAi(s.user.id, "import");
      return none("failed");
    }
    track("import_draft", { userId: s.user.id, source: scope.kind });
  }
  items = tidyImportItems(items);
  if (!items.length) return none("nothing", skipped);
  let name = "";
  let rows: ResolvedCapture[];
  if (scope.kind === "person") {
    // 그 사람 이야기뿐: 누구 이야기라고 했든 그 사람으로
    rows = resolveSaved(items.map((it) => ({ ...it, who: { type: "existing" as const, contactId: about!.contactId, name: null } })), known);
  } else if (scope.kind === "new") {
    name = commonName(items);
    const label = name || translate(locale, "import.unnamed");
    rows = resolveSaved(items.map((it) => ({ ...it, who: { type: "new" as const, contactId: null, name: label } })), known);
  } else {
    rows = resolveCapture(items, known, { detect: true });
  }
  let done;
  try {
    done = await apply(s, people, rows, false, true);
  } catch {
    return none("failed", skipped);
  }
  if (!done.lines.length) return none("nothing", skipped);
  const leftover = input.kind === "text" ? findLeftovers(input.memo, done.lines) : [];
  return { lines: done.lines, error: null, name, skipped, ...(leftover.length ? { leftover } : {}) };
}

/**
 * 메모 가져오기 1단계(글) — 읽기만 한다(아무것도 저장하지 않는다): 붙여 넣거나 말한 메모를 조각으로 잘라 동시에 읽어
 * 말로 적기 초안과 같은 줄들로 돌려준다. scope: "new" | "any"(그 밖의 값) | 내 사람의 contactId
 */
export async function draftImport(raw: string, scopeRaw: string): Promise<ImportDraft> {
  const s = await requireSession();
  const memo = cleanMemo(raw);
  if (!memo) return { lines: [], error: "nothing", name: "", skipped: 0 };
  return runImport(s, scopeRaw, { kind: "text", memo });
}

/**
 * 메모 가져오기 1단계(사진) — 읽기만 한다: 폰에서 줄여 JPEG로 다시 만든 사진 한 장 이상 세 장까지를 파일(FormData의 image, scope)로 받는다.
 * AI에 보내기 전에 서버가 사진마다 한 번 더 확인한다(파일 크기·JPEG 시작과 끝 표시·가로세로 범위, core checkJpegBytes). 하나라도 걸리면
 * 한도를 쓰지 않고 bad_image로 돌려보낸다. 사진은 저장하지 않고 AI에만 보낸다(store:false)
 */
export async function draftImportImages(form: FormData): Promise<ImportDraft> {
  const s = await requireSession();
  const photos = await jpegDataUrls(form);
  if (!photos) return { lines: [], error: "bad_image", name: "", skipped: 0 };
  return runImport(s, String(form.get("scope") ?? "any"), { kind: "images", photos });
}

/**
 * 메모 가져오기 2단계 — 저장: 초안에서 대상을 정하고 줄을 뺀 항목들을 더하기만으로 기록에 넣는다(AI는 부르지 않는다). 되돌리기 정보를 같이 돌려준다.
 * 항목의 who가 정해진 대상이다(내 사람 contactId 또는 새 사람 이름, 내 사람이 아닌 contactId는 줄째 버린다). 새 사람은 같은 이름당 한 명만 만든다
 */
export async function saveImport(raw: unknown): Promise<CaptureState> {
  const s = await requireSession();
  const items = cleanCaptureItems(raw, new Date(), 240);
  if (!items.length) return { lines: [], undo: [], error: "nothing" };
  let done;
  try {
    const people = await listPeopleLite(s);
    done = await apply(s, people, resolveSaved(items, people.map(asCapture)), true, true);
  } catch {
    return { lines: [], undo: [], error: "failed" };
  }
  if (!done.lines.length) return { lines: [], undo: [], error: "nothing" };
  track("import_save", { userId: s.user.id });
  revalidatePath("/people", "layout");
  revalidatePath("/home");
  revalidatePath("/me");
  return { lines: done.lines.map(plain), undo: done.undo, error: null };
}
