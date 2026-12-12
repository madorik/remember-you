"use client";

import { BRAND } from "@readme/core";
import { ErrorScreen } from "@/components/ErrorScreen";
// 루트 레이아웃까지 무너졌을 때는 이 파일이 문서 전체를 대신한다. 레이아웃이 넣던 글꼴·스타일을 여기서 다시
import "./fonts.css";
import "./globals.css";

export default function GlobalError({ reset, retry }: { error: Error & { digest?: string }; reset: () => void; retry?: () => void }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body>
        <title>{BRAND.ko.name}</title>
        <ErrorScreen retry={retry ?? reset} wrap />
      </body>
    </html>
  );
}
