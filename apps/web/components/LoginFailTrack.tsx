"use client";

import { useEffect, useRef } from "react";
import { signal } from "./beacon";

/**
 * 구글·Apple 로그인이 오류로 돌아온 화면(/login?failed=1&error=…)을 열었을 때 한 번 남긴다(login_fail, source = 오류 이름).
 * Better Auth가 오류 주소 뒤에 붙이는 error 코드(access_denied·invalid_code 등)만 영문 소문자·밑줄 20자로 줄여 쓴다. 설명 글(error_description)·이름·메일은 남기지 않는다
 */
export function LoginFailTrack({ code }: { code?: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    signal("login_fail", (typeof code === "string" ? code : "").toLowerCase().replace(/[^a-z_]/g, "_").slice(0, 20) || "unknown");
  }, [code]);
  return null;
}
