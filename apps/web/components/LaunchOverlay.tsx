"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Mascot } from "@/components/Mascot";
import { LAUNCH_SEEN_KEY } from "@/lib/launch-boot";
import { UI } from "@/lib/ui-scale";

// 앱(Capacitor 웹뷰)을 처음 켜서 웹을 불러오는 동안 보이는 로딩 화면(새 디자인: 라벤더 바탕 · 보라 물결선 · 연보라·노랑·분홍 별빛, 한 줄 소개는 Pretendard, 로고 글자만 손글씨). 네이티브 실행 화면(기억해U 로고 정지판)과
// 같은 자리·크기의 로고는 그대로 두고(움직이지 않는다), 그 둘레에서 장면이 펼쳐진다(CSS만. 모양·시간표는 app/globals.css의 .ry-*):
//   0.15초 위에서 우주 캐릭터가 별을 안고 통 튀어 나오고 → 둥실둥실 떠 있으며 작은 분홍 하트가 가끔 올라가고,
//   0.35초 물결선 밑에 한 줄 소개('소울메이트 컨닝페이퍼')가 스르륵 나타나고, 둘레에서 별빛 몇 개가 반짝인다.
//   로고의 U 다시 그리기는 1.8초부터라(웹이 늦을 때만 보인다) 보통은 정지한 로고 위로 장면만 지나간다.
// 서버가 첫 HTML에 그려서 JS 없이 바로 보이고(캐릭터 그림은 layout.tsx가 미리 받는다), 앱이 hydrate되면 사라진다.
// 단, 장면이 눈에 들어오도록 처음 그려진 때부터 MIN_SHOW_MS(움직임 줄이기는 MIN_SHOW_REDUCED_MS)는 두고 0.4초 동안 걷는다.
// 글자는 로고와 한 줄 소개뿐(둘 다 화면 장식이라 스크린리더에는 '불러오는 중'만 읽힌다).
// 로고 그림이 바뀌면 apps/mobile/scripts/make-assets.mjs(네이티브 실행 화면)도 같이 고친다
const noop = () => () => {};
/** 이 앱 실행에서 이미 보여 줬는지(lib/launch-boot.ts 스크립트가 html에 ry-seen을 붙인다). 서버·hydrate 첫 그리기는 false */
const seenBefore = () => document.documentElement.classList.contains("ry-seen");

/** 처음 그려진 때부터 최소로 보이는 시간(ms): 캐릭터가 튀어 나와 자리 잡고 하트 하나가 올라갈 만큼 */
const MIN_SHOW_MS = 1100;
/** 움직임 줄이기: 움직임이 없으니 소개 문구를 읽을 만큼만 */
const MIN_SHOW_REDUCED_MS = 500;
/** 어떤 이유로든 화면이 안 그려져 걷는 신호가 안 올 때 덮개가 멈춰 있지 않게 하는 상한(ms). hydrate된 뒤부터 센다 */
const SAFETY_MS = 2500;
/** 걷는 데 걸리는 시간(ms, globals.css .ry-boot의 transition과 같게) */
const FADE_MS = 400;

/** 캐릭터 동작 11: 눈 감고 웃으며 별을 든 모습(분홍 하트가 곁에 있다) */
const MASCOT_POSE = 11;
/** 캐릭터 그림 높이(px, 화면 90% 배율 UI를 거꾸로 곱해 이 값 그대로 나오게) */
const MASCOT_HEIGHT = 96;

const SPARKLE = "M12 2 C12.9 8.2 15.8 11.1 22 12 C15.8 12.9 12.9 15.8 12 22 C11.1 15.8 8.2 12.9 2 12 C8.2 11.1 11.1 8.2 12 2 Z";
const HEART = "M12 20 C4 14 2 9 5.5 6.5 C8 4.7 11 6 12 8.5 C13 6 16 4.7 18.5 6.5 C22 9 20 14 12 20 Z";
// 별빛: 로고 덩어리(왼쪽 위가 원점, 가로 200 × 세로 93) 기준 자리와 크기·색, 반짝이는 박자(지연·주기)
const SPARKLES = [
  { x: 16, y: -100, size: 16, color: "#FFCB47", delay: 0.35, dur: 2.2 },
  { x: 174, y: -108, size: 12, color: "#A99CF3", delay: 0.55, dur: 2.6 },
  { x: -6, y: -46, size: 10, color: "#F59BAE", delay: 0.75, dur: 2.0 },
  { x: 228, y: -64, size: 9, color: "#F59BAE", delay: 0.45, dur: 2.4 },
  { x: 12, y: 142, size: 13, color: "#A99CF3", delay: 0.65, dur: 2.3 },
  { x: 176, y: 140, size: 11, color: "#FFCB47", delay: 0.85, dur: 2.1 },
];

export function LaunchOverlay({ word, label, tagline, os }: { word: string; label: string; tagline: string; os: "ios" | "android" }) {
  // on: 보이는 중 → out: 사라지는 중(눌러도 아래로 통과) → gone: 걷음
  const [phase, setPhase] = useState<"on" | "out" | "gone">("on");
  // 전체 새로고침이면 처음부터 CSS로 숨겨져 있고, hydrate되면 아예 걷는다
  const seen = useSyncExternalStore(noop, seenBefore, () => false);

  useEffect(() => {
    if (seen) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minShow = reduced ? MIN_SHOW_REDUCED_MS : MIN_SHOW_MS;
    // 처음 그려진 때: lib/launch-boot.ts 스크립트가 덮개가 문서에 들어온 첫 프레임에 적어 둔다(없으면 지금부터 센다)
    const painted = (window as unknown as { __ryT0?: number }).__ryT0 ?? performance.now();
    let out = false;
    let gone: ReturnType<typeof setTimeout> | undefined;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const fade = () => {
      if (out) return;
      out = true;
      setPhase("out");
      try {
        sessionStorage.setItem(LAUNCH_SEEN_KEY, "1");
      } catch {
        // 저장을 못 해도 덮개는 걷힌다(다음 전체 새로고침에 한 번 더 보일 뿐)
      }
      gone = setTimeout(() => setPhase("gone"), FADE_MS + 50);
    };
    // hydrate가 끝난 화면이 한 프레임 그려진 뒤, 최소 시간이 아직 남았으면 그만큼 더 기다렸다가 걷는다.
    // 화면이 안 그려지는 상태(백그라운드 등)에서 멈추지 않게 타이머도 건다
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const left = minShow - (performance.now() - painted);
        if (left <= 0) fade();
        else wait = setTimeout(fade, left);
      }),
    );
    const safety = setTimeout(fade, SAFETY_MS);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(wait);
      clearTimeout(safety);
      clearTimeout(gone);
    };
  }, [seen]);

  if (seen || phase === "gone") return null;
  return (
    <div role="status" aria-label={label} data-os={os} className={phase === "out" ? "ry-boot ry-out" : "ry-boot"}>
      <div className="ry-stage">
        <div className="ry-stack">
          <span aria-hidden="true" className="ry-word">
            {word}
            <svg className="ry-u" viewBox="0 0 26 34" width="44" height="58">
              <circle className="ry-d1" cx="4.4" cy="3.6" r="2.4" fill="currentColor" />
              <circle className="ry-d2" cx="22.3" cy="3.6" r="2.4" fill="currentColor" />
              <path
                className="ry-up"
                d="M4.2 10.6 C3.8 18.5 4.3 24 6.6 27.6 C8.6 30.6 11 31.8 13.4 31.8 C15.8 31.8 18.2 30.6 20.2 27.6 C22.5 24 22.9 18.5 22.5 10.2"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <svg aria-hidden="true" viewBox="0 0 200 14" width="200" height="14" fill="none" stroke="#5B4BD6" strokeWidth="3" strokeLinecap="round" style={{ display: "block" }}>
            <path className="ry-w" d="M3 8 C 15 1, 27 14, 40 7 S 65 1, 78 8 S 103 14, 116 7 S 141 1, 154 8 S 179 14, 197 6" />
          </svg>
          <svg aria-hidden="true" className="ry-deco" viewBox="0 0 24 24" width="26" height="26" fill="#FFCB47" stroke="#FFCB47" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ right: -30, top: -34, transform: "rotate(14deg)" }}>
            <path d="M12 3 L14.2 9 L20.5 9.3 L15.5 13.2 L17.3 19.5 L12 15.8 L6.7 19.5 L8.5 13.2 L3.5 9.3 L9.8 9 Z" />
          </svg>
          <svg aria-hidden="true" className="ry-deco" viewBox="0 0 24 24" width="28" height="28" fill="#F59BAE" stroke="#F59BAE" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ left: -34, bottom: -14, transform: "rotate(-14deg)" }}>
            <path d="M12 20 C4 14 2 9 5.5 6.5 C8 4.7 11 6 12 8.5 C13 6 16 4.7 18.5 6.5 C22 9 20 14 12 20 Z" />
          </svg>
          <svg aria-hidden="true" className="ry-deco" viewBox="0 0 24 24" width="18" height="18" fill="#A99CF3" stroke="#A99CF3" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ right: -24, bottom: -10, transform: "rotate(10deg)" }}>
            <path d="M12 3 L14.2 9 L20.5 9.3 L15.5 13.2 L17.3 19.5 L12 15.8 L6.7 19.5 L8.5 13.2 L3.5 9.3 L9.8 9 Z" />
          </svg>
        </div>
        {/* 로고는 그 자리 그대로 두고, 캐릭터·한 줄 소개·별빛은 로고 덩어리 밖(위·아래·둘레)에 따로 얹는다 */}
        <div aria-hidden="true" className="ry-mascot">
          <div className="ry-float">
            <Mascot pose={MASCOT_POSE} size={MASCOT_HEIGHT / UI} />
            <svg className="ry-heart ry-heart-a" viewBox="0 0 24 24" width="13" height="13" fill="#F59BAE">
              <path d={HEART} />
            </svg>
            <svg className="ry-heart ry-heart-b" viewBox="0 0 24 24" width="10" height="10" fill="#F59BAE">
              <path d={HEART} />
            </svg>
          </div>
        </div>
        {/* 한 줄 소개는 앱 글꼴(Pretendard)로: 로고 덩어리의 손글씨 글꼴은 로고 글자에만 쓴다 */}
        <p aria-hidden="true" className="ry-tag" style={{ fontFamily: "var(--font-sans)", fontWeight: 600, fontSize: 16, letterSpacing: "-0.02em", color: "var(--color-muted)" }}>
          {tagline}
        </p>
        {SPARKLES.map((s, i) => (
          <svg
            key={i}
            aria-hidden="true"
            className="ry-spark"
            viewBox="0 0 24 24"
            width={s.size}
            height={s.size}
            fill={s.color}
            style={{ left: s.x, top: s.y, "--ry-delay": `${s.delay}s`, "--ry-dur": `${s.dur}s` } as React.CSSProperties}
          >
            <path d={SPARKLE} />
          </svg>
        ))}
      </div>
    </div>
  );
}
