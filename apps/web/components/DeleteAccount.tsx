"use client";

import type { Locale } from "@readme/core";
import { useState } from "react";
import { deleteAccount } from "@/app/actions/account";
import { useT } from "@/components/editors/shared";
import { Pill } from "@/components/ui";

/** 계정 삭제: 한 번 더 묻고 지운다(설정 맨 아래 '계정' 구역) */
export function DeleteAccount({ locale }: { locale: Locale }) {
  const t = useT(locale);
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <button type="button" onClick={() => setAsk(true)} className="flex min-h-[52px] w-full items-center text-left text-[15.5px] font-semibold text-danger">
        {t("privacy.delete")}
      </button>
    );
  }
  return (
    <form action={deleteAccount} role="alertdialog" aria-label={t("privacy.delete")} className="my-3.5 flex w-full flex-col gap-3.5 rounded-[20px] bg-red-soft p-4">
      <input type="hidden" name="confirm" value="1" />
      <p className="text-[14px] font-medium leading-[1.55]">{t("privacy.deleteConfirm")}</p>
      <div className="flex justify-end gap-2">
        <Pill tone="soft" size="sm" onClick={() => setAsk(false)}>
          {t("common.cancel")}
        </Pill>
        <Pill type="submit" size="sm" className="!bg-danger !text-white">
          {t("privacy.deleteYes")}
        </Pill>
      </div>
    </form>
  );
}
