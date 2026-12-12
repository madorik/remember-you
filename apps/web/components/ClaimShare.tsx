"use client";

import type { AvatarConfig } from "@readme/core";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { claimSharedRecord, type ClaimResult } from "@/app/actions/share";
import type { SharePart } from "@/lib/share-record";
import { Avatar } from "./Avatar";
import { Icon } from "./marks";
import { Mascot } from "./Mascot";
import { SectionIcon } from "./SectionIcon";
import { Pill, VioletCard } from "./ui";

export interface ClaimPerson {
  id: string;
  name: string;
  avatar: AvatarConfig | null;
  /** 이 사람에 합치면 '유지'와 '덮어쓰기'가 달라지나(= 이미 적어 둔 같은 칸이 있다) */
  conflict: boolean;
}

type FailReason = Extract<ClaimResult, { ok: false }>["reason"];

/** 하나만 고르는 칸의 동그라미(22px: 흰 바탕 + 3:1 테두리, 고르면 보라 바탕에 흰 점) */
function RadioMark({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full ${on ? "bg-violet" : "border-[1.8px] border-edge-strong bg-white"}`}>
      {on ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
    </span>
  );
}

/**
 * 링크로 받은 기록을 내 사람들에 저장하는 화면(로그인한 사람만). 받은 내용을 보여 주고, 어디에 저장할지(새 사람 / 이미 있는 사람)를 고르고,
 * 이미 적어 둔 값이 있는 사람이면 있던 값을 유지할지 덮어쓸지 한 번 묻는다
 */
export function ClaimShare({
  token,
  from,
  avatar,
  parts,
  people,
  suggestedId,
  labels,
}: {
  token: string;
  from: string;
  avatar: AvatarConfig | null;
  parts: SharePart[];
  people: ClaimPerson[];
  suggestedId: string | null;
  labels: {
    title: string;
    where: string;
    newPerson: string;
    people: string;
    conflict: string;
    keep: string;
    overwrite: string;
    save: string;
    errors: Record<FailReason, string>;
    avatarOf: string;
  };
}) {
  const router = useRouter();
  const [target, setTarget] = useState<string>(suggestedId ?? "new");
  const [mode, setMode] = useState<"keep" | "overwrite">("keep");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<FailReason | null>(null);
  const chosen = people.find((p) => p.id === target);
  const asks = !!chosen?.conflict;

  const save = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const r = await claimSharedRecord(token, target, asks ? mode : "keep");
      if (r.ok) {
        router.push(`/people/${r.contactId}`);
        return;
      }
      setError(r.reason);
    } catch {
      setError("error");
    }
    setPending(false);
  };

  const row = (key: string, on: boolean, onPick: () => void, content: React.ReactNode) => (
    <button key={key} type="button" role="radio" aria-checked={on} onClick={onPick} className="flex min-h-[56px] w-full items-center gap-3 border-t border-line py-2 text-left first:border-t-0">
      <RadioMark on={on} />
      {content}
    </button>
  );

  // 제목은 첫 낱말(누가)을 윗줄에, 나머지는 다음 줄로
  const [lead, ...rest] = labels.title.split(" ");
  return (
    <>
      <VioletCard className="mx-4 mt-3" mascot={<Mascot pose={9} size={86} />} mascotClassName="right-4 top-5" bubble={false}>
        <div className="flex flex-col items-start gap-3 pb-1">
          <span className="rounded-full border-[3px] border-white">
            <Avatar config={avatar} size={52} label={labels.avatarOf.replace("{name}", from)} />
          </span>
          <h1 className="text-[26px] font-extrabold leading-[1.25] tracking-[-0.045em] text-white">
            {lead}
            {rest.length ? (
              <>
                <br />
                {rest.join(" ")}
              </>
            ) : null}
          </h1>
        </div>
      </VioletCard>

      {/* 받은 내용(로그인한 사람에게만 보인다) */}
      <section className="card relative mx-4 mt-4 px-5 py-1">
        <ul className="flex flex-col">
          {parts.map((p) => (
            <li key={p.section} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0">
              <SectionIcon section={p.section as Parameters<typeof SectionIcon>[0]["section"]} size={36} outline />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {p.lines.map((line, i) => (
                  <span key={i} className={`break-words text-[16px] font-bold leading-[1.35] ${p.section === "safety" ? "text-red" : ""}`}>
                    {line}
                  </span>
                ))}
                <span className="text-[12.5px] font-semibold text-muted">{p.title}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* 어디에 저장할까요 */}
      <section className="card relative mx-4 mb-4 mt-4 px-5 pb-1 pt-5">
        <h2 id="claim-where" className="text-[17px] leading-none">
          {labels.where}
        </h2>
        <div role="radiogroup" aria-labelledby="claim-where" className="relative mt-3">
          {row("new", target === "new", () => setTarget("new"), <span className="min-w-0 flex-1 truncate text-[15.5px] font-bold">{labels.newPerson}</span>)}
          {people.length ? <p className="border-t border-line pb-1 pt-3 text-[12.5px] font-semibold text-muted">{labels.people}</p> : null}
          {people.map((p) =>
            row(
              p.id,
              target === p.id,
              () => setTarget(p.id),
              <>
                <Avatar config={p.avatar} size={36} label={labels.avatarOf.replace("{name}", p.name)} decorative />
                <span className="min-w-0 flex-1 truncate text-[16px] font-bold leading-[1.2]">{p.name}</span>
              </>,
            ),
          )}
        </div>
      </section>

      {/* 이미 적어 둔 값이 있으면 */}
      {asks ? (
        <section className="card relative mx-4 mb-4 mt-4 px-5 pb-1 pt-5">
          <h2 id="claim-conflict" className="text-[17px] leading-none">
            {labels.conflict}
          </h2>
          <div role="radiogroup" aria-labelledby="claim-conflict" className="relative mt-3">
            {row("keep", mode === "keep", () => setMode("keep"), <span className="min-w-0 flex-1 text-[15px] font-bold leading-[1.4]">{labels.keep}</span>)}
            {row("overwrite", mode === "overwrite", () => setMode("overwrite"), <span className="min-w-0 flex-1 text-[15px] font-bold leading-[1.4]">{labels.overwrite}</span>)}
          </div>
        </section>
      ) : null}

      <div className="bottom-bar mt-auto flex flex-col items-end gap-2 bg-bg px-4 pt-4">
        {error ? (
          <p role="alert" className="w-full px-1 text-[13px] font-semibold text-red">
            {labels.errors[error]}
          </p>
        ) : null}
        <Pill onClick={save} disabled={pending} icon={<Icon name="check" size={16} strokeWidth={2.6} />}>
          {labels.save}
        </Pill>
      </div>
    </>
  );
}
