"use client";

import { useEffect, useRef, useState } from "react";
import { beacon } from "@/components/beacon";
import { CheckGlyph, Icon } from "@/components/marks";

// 이런 선물은 어때요(목록 방식): 가격대 칩을 누르거나 목록을 좌우로 밀면 그 가격대에서 고른 선물들(시안 G2).
// 맨 위 1순위는 연보라 큰 카드(사진·강력추천·상품명·쿠팡에서 보기·고른 까닭), 나머지는 사진 · 이름 · 근거 · 까닭 줄.
// 칸마다 그 상품 사진과 '왜'. 누르면 쿠팡 상품 페이지(파트너스 링크)로, 누른 것은 이용 기록으로(source: reminder·plan·card)

export interface LinkBand {
  band: string;
  label: string;
  /** basis: 이 사람의 어떤 점을 보고 골랐는지(등산, 60대 아빠). 가족 카드에는 없다 */
  items: { id: string; title: string; reason: string; url: string; image: string; name?: string; basis?: string[]; badge?: "pick" | "top" }[];
}

const SWIPE = 56;

export interface BadgeLabels {
  pick: string;
  top: string;
  /** 1순위 카드의 단추('쿠팡에서 보기') */
  see: string;
}

type Item = LinkBand["items"][number];

/** 사진 칸: 흰 바탕에 연보라 안쪽 테두리, 쿠팡 이미지 주소를 그대로(이미지 최적화 서버를 거치지 않게). alt는 상품 이름. 사진이 없으면 선물 상자 */
function Photo({ src, alt, box, img, radius }: { src: string; alt: string; box: number; img: number; radius: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden bg-white shadow-[inset_0_0_0_1.5px_#EEEBFA]" style={{ width: box, height: box, borderRadius: radius }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={img} height={img} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} className="object-contain" style={{ width: img, height: img }} />
      ) : (
        <Icon name="gift" size={26} strokeWidth={1.7} className="text-violet-ink" />
      )}
    </span>
  );
}

/** 강력추천(연분홍 + 하트) · 추천(연보라 테두리) 알약 */
function Badge({ kind, labels }: { kind: "pick" | "top"; labels: BadgeLabels }) {
  return kind === "top" ? (
    <span data-badge="top" className="inline-flex h-6 shrink-0 items-center gap-[3px] whitespace-nowrap rounded-full bg-[#FFE6EE] pl-[7px] pr-[9px] text-[12px] font-extrabold text-[#B8336A]">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="#E8627C">
        <path d="M12 21s-8-4.9-8-11a4.6 4.6 0 0 1 8-3.1A4.6 4.6 0 0 1 20 10c0 6.1-8 11-8 11z" />
      </svg>
      {labels.top}
    </span>
  ) : (
    <span data-badge="pick" className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full px-[9px] text-[12px] font-extrabold text-violet-ink shadow-[inset_0_0_0_1.5px_#DCD6FF]">
      {labels.pick}
    </span>
  );
}

/** 고른 근거 꼬리표(이 사람 기록의 어느 부분 때문인지) */
export function BasisTags({ words }: { words: string[] }) {
  return (
    <>
      {words.map((w) => (
        <span key={w} className="inline-flex h-[22px] shrink-0 items-center rounded-full bg-violet-soft px-2 text-[12px] font-bold text-violet-ink">
          {w}
        </span>
      ))}
    </>
  );
}

/**
 * badges: 주면 고른 선물의 라벨(추천·강력추천)이 보인다(글자는 화면 언어로)
 * look="paper": 가족 카드(/g)처럼 한 칸씩 같은 줄 모양으로(1순위 큰 카드 없이), 흰 카드 안에
 * pad: 목록의 가로 안쪽 여백 클래스(노트 안에서는 노트가 정하니 비운다)
 */
export function GiftLinkTabs({ bands, initial, pad = "", label, badges, source, look = "list" }: { bands: LinkBand[]; initial: string; pad?: string; label: string; badges?: BadgeLabels; source: "reminder" | "plan" | "card"; look?: "list" | "paper" }) {
  const paper = look === "paper";
  const [index, setIndex] = useState(() => Math.max(0, bands.findIndex((b) => b.band === initial)));
  const [enter, setEnter] = useState<"left" | "right" | null>(null);
  const [dx, setDx] = useState(0);
  const drag = useRef<{ x: number; y: number; lock: "x" | "y" | null } | null>(null);
  const chips = useRef<(HTMLButtonElement | null)[]>([]);
  const cur = bands[index] ?? bands[0];

  useEffect(() => {
    chips.current[index]?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  }, [index]);

  if (!cur) return null;
  const go = (to: number) => {
    if (to < 0 || to >= bands.length || to === index) return;
    setEnter(to > index ? "right" : "left");
    setIndex(to);
  };

  const click = (it: Item) => () => beacon("gift_click", { i: it.id, b: cur.band, s: source });
  const link = { target: "_blank", rel: "sponsored noopener noreferrer", draggable: false } as const;

  /** 1순위: 연보라 큰 카드 */
  const featured = (it: Item) => (
    <a href={it.url} {...link} onClick={click(it)} className="mt-3 block rounded-[20px] bg-violet-wash p-3.5 active:bg-violet-soft">
      <span className="flex items-center gap-3">
        <Photo src={it.image} alt={it.name || it.title} box={96} img={86} radius={18} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          {(it.badge && badges) || it.basis?.length ? (
            <span className="flex flex-wrap items-center gap-1.5">
              {it.badge && badges ? <Badge kind={it.badge} labels={badges} /> : null}
              {it.basis?.length ? <BasisTags words={it.basis} /> : null}
            </span>
          ) : null}
          <span className="text-[19px] font-extrabold leading-[1.25] tracking-[-0.035em]">{it.title}</span>
          <span className="inline-flex h-[30px] items-center gap-1 self-start rounded-full bg-violet px-[11px] text-[12.5px] font-bold text-white">
            {badges?.see}
            <Icon name="external" size={14} strokeWidth={2.2} />
          </span>
        </span>
      </span>
      {it.reason ? <span className="mt-2.5 block text-[14px] font-medium leading-[1.55] text-ink-2">{it.reason}</span> : null}
    </a>
  );

  /** 나머지: 사진 · 이름 + 근거 · 까닭(없으면 상품명) 줄 */
  const row = (it: Item, last: boolean) => (
    <a href={it.url} {...link} onClick={click(it)} className={`flex gap-3 py-3 active:bg-violet-pale ${last ? "" : "border-b border-line"}`}>
      <Photo src={it.image} alt={it.name || it.title} box={60} img={50} radius={16} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-start gap-1.5">
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[16px] font-bold leading-[1.3]">{it.title}</span>
            {it.basis?.length ? <BasisTags words={it.basis} /> : null}
          </span>
          {it.badge && badges ? <Badge kind={it.badge} labels={badges} /> : null}
        </span>
        {it.reason || it.name ? <span className="line-clamp-2 text-[13.5px] font-medium leading-[1.5] text-muted">{it.reason || it.name}</span> : null}
      </span>
    </a>
  );

  const items = cur.items;
  const body = (
    <>
      {/* 가격대 칩 넷은 한 줄에 다 들어온다(칸이 남으면 고르게 나눠 가진다). 390보다 좁은 화면(360·375)에서는 글자(13)·안쪽 여백을 한 단계 줄이고, 그래도 넘치면 옆으로 밀린다 */}
      <div role="tablist" aria-label={label} className={`flex gap-1 overflow-x-auto pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${paper ? "px-3.5 pb-1" : "-mr-2 pb-0.5"}`}>
        {bands.map((b, i) => {
          const on = i === index;
          return (
            <button
              key={b.band}
              ref={(el) => {
                chips.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => go(i)}
              className={`inline-flex h-9 flex-auto shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full text-[13.5px] font-bold max-[390px]:gap-[3px] max-[390px]:text-[13px] ${on ? "bg-violet pl-1.5 pr-2 text-white max-[390px]:pl-1 max-[390px]:pr-1.5" : "bg-violet-pale px-2 text-violet-ink max-[390px]:px-1.5"}`}
            >
              {on ? <CheckGlyph size={14} /> : null}
              {b.label}
            </button>
          );
        })}
      </div>
      <div
        data-no-swipe
        className="touch-pan-y overflow-hidden"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) drag.current = { x: t.clientX, y: t.clientY, lock: null };
        }}
        onTouchMove={(e) => {
          const d = drag.current;
          const t = e.touches[0];
          if (!d || !t) return;
          const mx = t.clientX - d.x;
          const my = t.clientY - d.y;
          if (!d.lock) {
            if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) d.lock = "x";
            else if (Math.abs(my) > 8) d.lock = "y";
          }
          // 끝 가격대에서는 고무줄처럼 덜 밀린다
          if (d.lock === "x") setDx((mx < 0 && index === bands.length - 1) || (mx > 0 && index === 0) ? mx / 4 : mx);
        }}
        onTouchEnd={() => {
          const d = drag.current;
          drag.current = null;
          if (d?.lock === "x" && Math.abs(dx) > SWIPE) go(index + (dx < 0 ? 1 : -1));
          setDx(0);
        }}
      >
        <ul
          key={cur.band}
          role="tabpanel"
          aria-label={cur.label}
          style={dx ? { transform: `translateX(${dx}px)` } : undefined}
          className={`flex flex-col ${paper ? "px-3.5 pt-1" : "pt-1"} ${dx ? "" : "transition-transform duration-200"} ${enter === "right" ? "motion-safe:animate-[picks-in-right_240ms_ease-out]" : enter === "left" ? "motion-safe:animate-[picks-in-left_240ms_ease-out]" : ""}`}
        >
          {items.map((it, n) => (
            <li key={it.id}>{!paper && n === 0 ? featured(it) : row(it, n === items.length - 1)}</li>
          ))}
        </ul>
      </div>
    </>
  );

  return <div className={paper ? "card relative mx-4 mt-6 flex flex-col pb-2 pt-1" : `flex flex-col ${pad}`}>{body}</div>;
}
