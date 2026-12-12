import { type AvatarConfig, sanitizeAvatar } from "@readme/core";
import Link from "next/link";
import type { T } from "@/lib/i18n";
import { Avatar } from "./Avatar";
import { Notebook } from "./Binder";
import { Icon } from "./marks";
import { Mascot } from "./Mascot";

// 로그인·시작 그림: 연보라 달 앞에 스프링 노트 한 장(꼭 기억할 것 세 줄, 데모 샘플 사람들과 같은 이야기), 노트 모서리에서 하트 든 캐릭터가 같이 본다

// 데모 샘플(lib/demo.ts)과 같은 얼굴
const MOM = sanitizeAvatar({ hair: "perm", face: "round", body: "cardigan", item: "earrings", bg: "rose", cloth: "#E7D3B0", hairColor: "#5A4334", skin: "#FFF1E6" });
const BESTIE = sanitizeAvatar({ hair: "pony", face: "oval", body: "zip", item: "cap", bg: "water", cloth: "#34B36A", hairColor: "#D9A15B" });
const WIFE = sanitizeAvatar({ hair: "wave", face: "vline", body: "turtle", item: "necklace", bg: "sky", cloth: "#FF9DB0", hairColor: "#1F2340" });

function Row({ face, who, children, first }: { face: AvatarConfig; who: string; children: React.ReactNode; first?: boolean }) {
  return (
    <div className={`flex items-center gap-3 py-2.5 ${first ? "" : "border-t border-line"}`}>
      <Avatar config={face} size={38} label={who} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-[12.5px] font-semibold leading-none text-muted">{who}</span>
        <span className="text-[16px] font-bold leading-[1.2] text-ink">{children}</span>
      </span>
    </div>
  );
}

/**
 * 로그인 그림: 연보라 달 앞에 스프링 노트 한 장(흰 종이 · 분홍 여백선 · 왼쪽 고리), 노트 오른쪽 위에서 하트 든 캐릭터.
 * 시작 화면(/)과 로그인 화면이 같이 쓴다
 */
export function LoginHero({ t }: { t: T }) {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[342px] select-none pb-1 pl-[15px] pt-9">
      <div className="login-sun absolute right-0 top-0 h-[128px] w-[128px] rounded-full bg-[#E6E1FC]" />

      <div className="hero-rise relative" style={{ animationDelay: "0.3s" }}>
        <Notebook ringsTop={28} ringsBottom={26} pageClassName="pb-2 pt-4">
          <p className="border-b-[1.5px] border-dashed border-dash pb-3 text-[17px] font-extrabold leading-none tracking-[-0.03em]">{t("login.paperTitle")}</p>
          <div className="flex flex-col pt-1.5">
            <Row face={MOM} who={t("login.noteMom")} first>
              {t("login.noteFlower")}
            </Row>
            <Row face={BESTIE} who={t("login.noteFriend")}>
              <span className="inline-flex items-center gap-1 rounded-full bg-red-soft px-2.5 py-1 text-[14.5px] text-red">
                <Icon name="alert" size={15} strokeWidth={2.4} className="shrink-0" />
                {t("login.noteAllergy")}
              </span>
            </Row>
            <Row face={WIFE} who={t("login.noteWife")}>
              {t("login.noteCake")}
            </Row>
          </div>
        </Notebook>
      </div>

      <div className="login-pop absolute right-0 top-0" style={{ animationDelay: "0.15s" }}>
        <Mascot pose={4} size={78} />
      </div>
    </div>
  );
}

/** 시작·로그인 화면 아래 약관 · 개인정보 처리방침 · 선물 가이드(작고 흐린 글, 가운데 점으로 이음) */
export function StartLegal({ className = "justify-center" }: { className?: string }) {
  const link = "inline-flex min-h-11 items-center";
  return (
    <p className={`flex flex-wrap items-center pt-1 text-[12.5px] font-medium text-subtle ${className}`}>
      <a href="/terms" className={link}>
        이용약관
      </a>
      <span aria-hidden="true" className="px-2">
        ·
      </span>
      <a href="/privacy-policy" className={link}>
        개인정보 처리방침
      </a>
      <span aria-hidden="true" className="px-2">
        ·
      </span>
      <Link href="/gifts" className={link}>
        선물 가이드
      </Link>
    </p>
  );
}

/** 시작·로그인 화면 제목: *별표* 사이 낱말에 형광펜. compact는 글이 긴 제목용(31px) */
export function HeroHeadline({ text, className = "", compact = false }: { text: string; className?: string; compact?: boolean }) {
  const parts = text.split("*");
  return (
    // H1은 투명에서 시작하지 않는다(hero-slide: 위치만 움직임). 투명하게 떠오르면 가장 큰 글이 늦게 그려진 것으로 잡혀 LCP가 느려진다
    <h1 className={`hero-slide whitespace-pre-line ${compact ? "text-[31px]" : "text-[34px]"} font-extrabold leading-[1.22] tracking-[-0.045em] ${className}`} style={{ animationDelay: "0.2s" }}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <span key={i} className="hl">
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </h1>
  );
}
