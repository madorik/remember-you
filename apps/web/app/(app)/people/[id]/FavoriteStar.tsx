"use client";

import { useState, useTransition } from "react";
import { setFavorite } from "@/app/actions/people";

// 시안 V1 위쪽 줄의 하트(23px, 선 1.8): 켜면 분홍(#E8627C)으로 채운다
const HEART = "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z";

/** 사람 화면 오른쪽 위 하트(··· 왼쪽): 누르면 즐겨찾기(사람들 즐겨찾기 칸에 모인다, 켜면 분홍으로 채움). 프로필(얼굴·이름) 쪽에는 두지 않는다 */
export function FavoriteStar({ contactId, initial, label }: { contactId: string; initial: boolean; label: string }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      disabled={pending}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          const r = await setFavorite(contactId, next);
          if (!r.ok) setOn(!next);
        });
      }}
      className="flex h-11 w-11 shrink-0 items-center justify-center active:scale-95"
    >
      <svg aria-hidden="true" width={23} height={23} viewBox="0 0 24 24">
        <path d={HEART} fill={on ? "#E8627C" : "none"} stroke={on ? "#E8627C" : "#25233A"} strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
