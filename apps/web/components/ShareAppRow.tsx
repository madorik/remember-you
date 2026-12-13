"use client";

import type { Locale } from "@readme/core";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/components/editors/shared";
import { ShareButtons } from "@/components/ShareButtons";
import { Sheet } from "@/components/Sheet";
import type { QrShape } from "@/lib/qr";

/**
 * 설정의 '앱 공유하기' 줄: 누르면 시트가 올라와 다운로드 QR(옆 사람이 휴대폰 카메라로 찍는 용)과 보내기·링크 복사 단추를 보여 준다(링크 글자는 보이지 않는다).
 * 링크 하나(/get?from=share)가 보는 사람 기기에 맞는 스토어(아이폰 App Store, 안드로이드 Play)로 이어 준다.
 * 이 줄은 노트 종이(Binder, z-index 1이 만드는 쌓임 층) 안에 있어서 시트를 그 안에 그리면 하단 메뉴(z 30) 뒤에 깔려 보내기 단추가 가려진다 → 눌렀을 때만 body에 바로 그린다
 */
export function ShareAppRow({ locale, url, qr }: { locale: Locale; url: string; qr: QrShape }) {
  const t = useT(locale);
  const [open, setOpen] = useState(false);
  const pad = 2;
  const span = qr.size + pad * 2;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-[52px] w-full items-center gap-[11px] border-b border-line text-left">
        <span className="flex-1 text-[15.5px] font-semibold">{t("privacy.shareApp")}</span>
        <span className="flex items-center gap-1.5 text-violet">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="4" width="6" height="6" rx="1" />
            <rect x="14" y="4" width="6" height="6" rx="1" />
            <rect x="4" y="14" width="6" height="6" rx="1" />
            <path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" />
          </svg>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B9B5CC" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </button>
      {open
        ? createPortal(
            <Sheet id="share-app-sheet" title={t("privacy.shareApp")} closeLabel={t("common.close")} onClose={() => setOpen(false)} footer={<ShareButtons locale={locale} url={url} text={t("privacy.shareAppText")} />}>
              <div className="flex flex-col gap-4 px-6 pb-3 pt-2">
                {/* QR은 밝은 바탕에 어두운 점이어야 잘 읽혀서 흰 바탕 카드 안에 둔다 */}
                <div className="mx-auto mt-2 rounded-[20px] bg-white p-3.5 shadow-card">
                  <svg role="img" aria-label={t("privacy.shareAppQr")} viewBox={`${-pad} ${-pad} ${span} ${span}`} width="208" height="208" shapeRendering="crispEdges" className="block">
                    <rect x={-pad} y={-pad} width={span} height={span} fill="#fff" />
                    <path d={qr.d} fill="#25233A" />
                  </svg>
                </div>
              </div>
            </Sheet>,
            document.body,
          )
        : null}
    </>
  );
}
