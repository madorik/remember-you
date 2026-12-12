"use client";

import { beacon } from "@/components/beacon";
import { Icon } from "@/components/marks";

// 선물 가이드의 가격대별 목록: 검색에 다 보이도록 가격대를 칩으로 숨기지 않고 모두 펼친다. 누르면 쿠팡 상품 페이지(파트너스 링크), 누른 것은 이용 기록(source: guide)

export interface GuideBand {
  band: string;
  title: string;
  items: { id: string; title: string; name: string; url: string; image: string }[];
}

// 가격대마다 돌아가며 제목 앞 알약 색(연보라 · 분홍 · 초록 · 파랑)
const TONES = ["bg-violet-soft text-violet-ink", "bg-chip-pink text-red", "bg-chip-green text-ok", "bg-chip-blue text-sat"];

export function GuideList({ bands }: { bands: GuideBand[] }) {
  return (
    <div className="flex flex-col gap-5">
      {bands.map((b, bi) => (
        <section key={b.band} aria-labelledby={`band-${b.band}`} className="card relative flex flex-col px-5 pb-1 pt-5">
          <h2 id={`band-${b.band}`} className={`mb-1 self-start rounded-full px-3 py-1.5 text-[15px] font-extrabold leading-[1.2] ${TONES[bi % TONES.length]}`}>
            {b.title}
          </h2>
          <ol className="flex flex-col">
            {b.items.map((it) => (
              <li key={it.id} className="border-t border-line first:border-t-0">
                <a
                  href={it.url}
                  target="_blank"
                  rel="sponsored noopener noreferrer"
                  onClick={() => beacon("gift_click", { i: it.id, b: b.band, s: "guide" })}
                  className="flex items-center gap-3.5 py-3 active:opacity-70"
                >
                  <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-violet-wash">
                    {it.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full bg-white object-contain" />
                    ) : (
                      <Icon name="gift" size={24} strokeWidth={1.8} className="text-violet" />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-[16px] font-bold leading-[1.3]">{it.title}</span>
                      <Icon name="external" size={15} strokeWidth={2} className="shrink-0 text-subtle" />
                    </span>
                    {it.name ? <span className="line-clamp-2 text-[12.5px] font-medium leading-[1.4] text-muted">{it.name}</span> : null}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
