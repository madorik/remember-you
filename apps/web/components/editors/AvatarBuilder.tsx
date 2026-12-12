"use client";

import {
  AVATAR_BG_FILLS,
  AVATAR_BGS,
  AVATAR_BODIES,
  AVATAR_CLOTHS,
  AVATAR_FACES,
  AVATAR_GLASSES,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIRS,
  AVATAR_ITEMS,
  AVATAR_SKINS,
  type AvatarConfig,
  type Locale,
} from "@readme/core";
import { useState } from "react";
import { Avatar, AvatarArt, avatarBackground } from "../Avatar";
import { useT } from "./shared";

type Tab = "hair" | "face" | "body" | "item" | "glasses" | "color";
const TABS: Tab[] = ["hair", "face", "body", "item", "glasses", "color"];
const TAB_KEY = { hair: "avatar.hair", face: "avatar.face", body: "avatar.body", item: "avatar.item", glasses: "avatar.glasses", color: "avatar.colors" } as const;

const CLOTH_LABELS = {
  ko: ["흰색", "남색", "노랑", "잎", "분홍", "하늘", "보라", "주황", "빨강", "회색", "베이지", "갈색"],
};
const HAIR_COLOR_LABELS = {
  ko: ["검정", "갈색", "회색", "밝은 갈색", "흰머리", "금발", "적갈색", "분홍", "파랑"],
};
const SKIN_LABELS = { ko: ["하양", "아주 밝게", "밝게", "중간", "진하게", "아주 진하게"] };

const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** 색 동그라미: 누르는 칸은 40×38, 동그라미는 28. 골랐을 땐 흰 틈을 두고 보라 테두리 */
function Swatch({ fill, on, label, ringBg, onPick }: { fill: string; on: boolean; label: string; ringBg: string; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onPick} className="flex h-[38px] w-10 items-center justify-center">
      <span
        className="h-7 w-7 rounded-full transition-shadow"
        style={{ background: fill, boxShadow: on ? `inset 0 0 0 1.5px rgba(37,35,58,0.14), 0 0 0 2.5px ${ringBg}, 0 0 0 4.5px var(--color-violet)` : "inset 0 0 0 1.5px rgba(37,35,58,0.14)" }}
      />
    </button>
  );
}

/** 이름 칸(폼 필드 name="name"): 미리보기 오른쪽 위. 위에 작은 라벨, 칸은 연보라 밑줄 + 굵은 이름 글자 */
export function NameField({
  label,
  value,
  required = true,
  placeholder,
  autoFocus = false,
  invalid = false,
}: {
  label: string;
  value: string;
  required?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  invalid?: boolean;
}) {
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-[12.5px] font-semibold text-subtle">{label}</span>
      <input
        name="name"
        defaultValue={value}
        required={required}
        maxLength={40}
        autoFocus={autoFocus}
        placeholder={placeholder ?? label}
        aria-invalid={invalid || undefined}
        className="h-10 w-full min-w-0 rounded-none border-0 border-b-[1.5px] border-dash bg-transparent p-0 text-[22px] font-extrabold tracking-[-0.04em] outline-none placeholder:text-[16px] placeholder:font-medium placeholder:text-subtle focus:border-violet aria-invalid:border-red"
      />
    </label>
  );
}

/**
 * 캐릭터 만들기(흰 카드 하나): 동그란 큰 미리보기(오른쪽 아래에 보라 주사위 단추 '아무거나') + 오른쪽에 이름 칸 → 머리·얼굴·옷·소품·안경·색깔 알약 탭 → 3열 고르기 칸
 */
export function AvatarBuilder({
  value,
  onChange,
  locale,
  side,
}: {
  value: AvatarConfig;
  onChange: (v: AvatarConfig) => void;
  locale: Locale;
  /** 미리보기 오른쪽에 놓는 칸들(NameField, 사람 추가는 폴더 칸까지) */
  side: React.ReactNode;
  /** 예전 호출 호환용(테이프 색은 시안대로 정해져 있다) */
  tape?: unknown;
}) {
  const t = useT(locale);
  const [tab, setTab] = useState<Tab>("hair");
  const set = (patch: Partial<AvatarConfig>) => onChange({ ...value, ...patch });
  const ringBg = "#ffffff";
  const shuffle = () =>
    onChange({
      hair: any(AVATAR_HAIRS),
      face: any(AVATAR_FACES),
      body: any(AVATAR_BODIES),
      item: any(AVATAR_ITEMS),
      glasses: any(AVATAR_GLASSES),
      bg: any(AVATAR_BGS),
      cloth: any(AVATAR_CLOTHS),
      hairColor: any(AVATAR_HAIR_COLORS),
      skin: any(AVATAR_SKINS),
    });

  const options: { key: Exclude<Tab, "color">; list: readonly string[] } | null =
    tab === "hair"
      ? { key: "hair", list: AVATAR_HAIRS }
      : tab === "face"
        ? { key: "face", list: AVATAR_FACES }
        : tab === "body"
          ? { key: "body", list: AVATAR_BODIES }
          : tab === "item"
            ? { key: "item", list: AVATAR_ITEMS }
            : tab === "glasses"
              ? { key: "glasses", list: AVATAR_GLASSES }
              : null;

  const groups = [
    { title: t("avatar.bg"), swatches: AVATAR_BGS.map((bg) => { const [a, b] = AVATAR_BG_FILLS[bg]; return { id: bg, fill: a === b ? a : `linear-gradient(140deg, ${a}, ${b})`, on: value.bg === bg, label: t(`avatar.bg.${bg}` as "avatar.bg.sky"), pick: () => set({ bg }) }; }) },
    { title: t("avatar.cloth"), swatches: AVATAR_CLOTHS.map((c, i) => ({ id: c, fill: c, on: value.cloth === c, label: CLOTH_LABELS.ko[i]!, pick: () => set({ cloth: c }) })) },
    { title: t("avatar.hairColor"), swatches: AVATAR_HAIR_COLORS.map((c, i) => ({ id: c, fill: c, on: value.hairColor === c, label: HAIR_COLOR_LABELS.ko[i]!, pick: () => set({ hairColor: c }) })) },
    { title: t("avatar.skin"), swatches: AVATAR_SKINS.map((c, i) => ({ id: c, fill: c, on: value.skin === c, label: SKIN_LABELS.ko[i]!, pick: () => set({ skin: c }) })) },
  ];

  return (
    <div className="card relative flex flex-col p-4">
      <div className="flex items-center gap-4 pt-1">
        <div className="relative shrink-0">
          <span className="block h-[136px] w-[136px] overflow-hidden rounded-full shadow-[0_0_0_4px_#EEEBFF]" style={{ background: avatarBackground(value) }}>
            <AvatarArt config={value} size={150} />
          </span>
          {/* 아무거나: 보라 동그라미 주사위. 누르면 머리·옷·색을 아무렇게나 바꾼다 */}
          <button
            type="button"
            aria-label={t("avatar.shuffle")}
            onClick={shuffle}
            className="absolute -bottom-1 -right-2 flex h-10 w-10 items-center justify-center rounded-full bg-violet text-white shadow-[0_6px_14px_rgba(91,75,214,0.38)] before:absolute before:-inset-1 active:scale-95"
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="3.5" />
              <circle cx="9" cy="9" r="1.2" fill="currentColor" />
              <circle cx="15" cy="15" r="1.2" fill="currentColor" />
              <circle cx="15" cy="9" r="1.2" fill="currentColor" />
              <circle cx="9" cy="15" r="1.2" fill="currentColor" />
            </svg>
          </button>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">{side}</div>
      </div>

      {/* 여섯 칸: 알약 탭, 고른 탭은 보라 바탕 + 흰 글자 */}
      <div role="tablist" aria-label={t("avatar.parts")} className="mt-4 grid grid-cols-[repeat(6,minmax(0,1fr))] rounded-full bg-violet-soft p-[3px]">
        {TABS.map((k) => {
          const on = tab === k;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(k)}
              className={`flex h-[34px] items-center justify-center whitespace-nowrap rounded-full text-[13px] font-bold ${on ? "bg-violet text-white" : "text-violet-ink"}`}
            >
              {t(TAB_KEY[k])}
            </button>
          );
        })}
      </div>

      {/* 칸 높이를 고정해 탭을 옮겨도 아래 단추·메뉴가 흔들리지 않게(가장 많은 머리·소품 13개 = 한 줄에 3개씩 5줄, 색깔은 7줄) */}
      <div role="tabpanel" className="mt-3 min-h-[540px]">
        {options ? (
          <div className="grid grid-cols-3 content-start gap-2.5">
            {options.list.map((id) => {
              const on = value[options.key] === id;
              const label = t(`avatar.${options.key}.${id}` as "avatar.hair.bob");
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  aria-label={label}
                  onClick={() => set({ [options.key]: id } as Partial<AvatarConfig>)}
                  className={`flex h-[100px] flex-col items-center gap-1 overflow-hidden rounded-2xl pt-2 text-[12.5px] font-semibold transition-colors ${on ? "bg-violet-soft text-violet-ink shadow-[inset_0_0_0_2px_var(--color-violet)]" : "bg-violet-wash text-muted"}`}
                >
                  <Avatar config={{ ...value, [options.key]: id } as AvatarConfig} size={64} label={label} decorative />
                  <span className="max-w-full truncate px-1 leading-[1.2]">{label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          // 이름표 + 색 동그라미를 한 줄에(배경 10·옷 12·머리 9·피부 6개가 7줄로 들어간다)
          <div className="flex flex-col gap-1">
            {groups.map((g) => (
              <div key={g.title} className="flex items-start gap-1">
                <span className="w-[50px] shrink-0 pt-3 text-[12.5px] font-bold text-subtle">{g.title}</span>
                <div className="flex min-w-0 flex-1 flex-wrap">
                  {g.swatches.map((s) => (
                    <Swatch key={s.id} fill={s.fill} on={s.on} label={s.label} ringBg={ringBg} onPick={s.pick} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
