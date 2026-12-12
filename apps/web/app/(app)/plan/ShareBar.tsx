"use client";

import { useState } from "react";
import { Icon } from "@/components/marks";
import { ShareTextButton } from "@/components/ShareButtons";

/** 메뉴 고르기·선물 고르기 아래 공유하기. named가 있으면 "이름도 같이" 칸을 보여 준다 */
export function ShareBar({ plain, named, label, doneLabel, namesLabel }: { plain: string; named?: string; label: string; doneLabel: string; namesLabel?: string }) {
  const [withNames, setWithNames] = useState(false);
  return (
    <div className="bottom-bar mt-auto flex items-center justify-between gap-3 bg-bg/95 px-4 pt-3 backdrop-blur">
      {named && namesLabel ? (
        <button type="button" aria-pressed={withNames} onClick={() => setWithNames(!withNames)} className="flex min-h-11 shrink-0 items-center gap-2 text-[14px] font-semibold">
          <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-md text-white transition-colors ${withNames ? "bg-violet" : "border-[1.8px] border-edge-strong bg-white"}`}>
            {withNames ? <Icon name="check" size={13} strokeWidth={3} /> : null}
          </span>
          {namesLabel}
        </button>
      ) : (
        <span />
      )}
      <ShareTextButton
        key={String(withNames)}
        text={withNames && named ? named : plain}
        label={label}
        doneLabel={doneLabel}
        icon={<Icon name="share" size={17} strokeWidth={1.8} />}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-violet pl-3.5 pr-4 text-[14px] font-bold text-white"
      />
    </div>
  );
}
