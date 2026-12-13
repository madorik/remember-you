"use client";

import { useEffect, useRef } from "react";
import { loginFailCode } from "@/lib/usage";
import { signal } from "./beacon";

/**
 * 구글·Apple 로그인이 오류로 돌아온 화면(/login?failed=1&error=…)을 열었을 때 한 번 남긴다(login_fail, source = 오류 이름).
 * Better Auth·구글·Apple이 오류 주소 뒤에 붙이는 error 코드(access_denied·invalid_code 등) 중 아는 것만 남기고 그 밖의 값은 'other'로 남긴다
 * (주소에 아무 글이나 붙여 기록을 어지럽힐 수 없게: lib/usage.ts loginFailCode). 설명 글(error_description)·이름·메일은 남기지 않는다
 */
export function LoginFailTrack({ code }: { code?: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    signal("login_fail", loginFailCode(code));
  }, [code]);
  return null;
}
