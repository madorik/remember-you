"use client";

import { useFormStatus } from "react-dom";

/** 머리 줄 오른쪽 '저장' 알약: 보라 바탕 흰 글자 34px. 감싼 form을 보낸다 */
export function SaveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="flex h-[34px] items-center rounded-full bg-violet px-4 text-[14px] font-bold text-white active:scale-[0.97] disabled:opacity-60">
      {label}
    </button>
  );
}
