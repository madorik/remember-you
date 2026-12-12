"use client";

import { useEffect } from "react";
import { noteView } from "@/app/actions/people";

/** 사람 화면이 실제로 열렸다고 알린다(하루에 한 번만 센다). 사람들 화면의 '최근 본 사람'과 홈 연말 카드가 쓴다. 미리 불러오기에는 세지 않으려고 화면에서 부른다 */
export function ViewBeacon({ contactId }: { contactId: string }) {
  useEffect(() => {
    void noteView(contactId).catch(() => {});
  }, [contactId]);
  return null;
}
