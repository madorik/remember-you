import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/chrome";
import { FaqList } from "@/components/Faq";
import { JsonLd } from "@/components/JsonLd";
import { LunarConverter } from "@/components/LunarConverter";
import { StoreLink } from "@/components/StoreLink";
import { koDate } from "@/lib/guides";
import {
  allRows,
  CONVERTER_YEARS,
  GUIDE_YEAR,
  LEAP_YEARS,
  LUNAR_DESCRIPTION,
  LUNAR_GUIDE_PUBLISHED,
  LUNAR_GUIDE_UPDATED,
  LUNAR_SOURCES,
  LUNAR_TITLE,
  lunarFacts,
  lunarFaq,
  mdText,
  solarOf,
  ymdText,
} from "@/lib/lunar-guide";
import { addDaysTo, WEEKDAY_LONG } from "@/lib/lunar-convert";
import { publicMetadata } from "@/lib/og";
import { articleImage, breadcrumbLd, faqLd, publisherLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { playPublic } from "@/lib/store";

// 음력 생일 가이드(2026-12-12 소유자가 고른 첫 그로스 페이지): 음력 생일 알림 + 2027년 부모님 음력 생신 양력 변환.
// 키워드: 음력 생일 알림 / 음력 생일 양력 변환 / 2027 음력 생일. 쿠팡 링크는 없다(그래서 대가성 고지도 없다). 표의 날짜는 모두 앱이 쓰는 음력 변환 코드로 만든다(lib/lunar-guide.ts).
// 빌드 때 한 번 그려 CDN에 둔다(force-static): 변환기는 표를 받아 브라우저에서 날짜만 더한다
export const dynamic = "force-static";

export const metadata: Metadata = publicMetadata({
  title: `${LUNAR_TITLE} | 기억해유 앱`,
  description: LUNAR_DESCRIPTION,
  path: "/lunar-birthday",
  keywords: ["음력 생일 알림", "음력 생일 양력 변환", "2027 음력 생일", "부모님 음력 생신", "음력 생일 계산기", "음력 생일 앱", "기억해유 앱"],
  article: { published: LUNAR_GUIDE_PUBLISHED, modified: LUNAR_GUIDE_UPDATED },
});

const H2 = "ml-1 text-[17px] leading-[1.3] tracking-[-0.035em]";
const P = "text-[14.5px] font-medium leading-[1.7] text-ink-2";
const CELL = "whitespace-nowrap px-1.5 py-2 text-[13px] font-semibold";

export default function LunarBirthday() {
  const facts = lunarFacts();
  const faq = lunarFaq(facts);
  const rows = allRows();
  const url = absoluteUrl("/lunar-birthday");
  const mon = (m: number, d: number) => solarOf(facts.rows, m, d)!;
  // 예: 음력 3월 12일 = 음력 3월 1일 + 11일
  const ex = { month: 3, day: 12 };
  const exStart = mon(ex.month, 1);
  const exDay = mon(ex.month, ex.day);
  const shift = facts.seollalShift;
  const shiftMin = Math.min(...shift.map((s) => s.days));
  const shiftMax = Math.max(...shift.map((s) => s.days));
  const leapOf = (y: number) => facts.leapMonths.find((l) => l.year === y);
  const sol = (y: number) => facts.chuseokByYear.find((c) => c.year === y)!.solar;
  return (
    <main className="screen" lang="ko">
      <JsonLd
        data={[
          breadcrumbLd([
            ["기억해유 앱", "/"],
            ["음력 생일 가이드", "/lunar-birthday"],
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: LUNAR_TITLE,
            description: LUNAR_DESCRIPTION,
            inLanguage: "ko",
            mainEntityOfPage: url,
            image: articleImage(),
            datePublished: LUNAR_GUIDE_PUBLISHED,
            dateModified: LUNAR_GUIDE_UPDATED,
            author: publisherLd(),
            publisher: publisherLd(),
          },
          faqLd(faq),
        ]}
      />
      <nav aria-label="위치" className="flex min-h-12 items-center gap-1.5 px-5 text-[13px] font-semibold text-muted">
        <Link href="/">
          <Wordmark size={24} locale="ko" />
        </Link>
        <span aria-hidden="true">›</span>
        <span>음력 생일 가이드</span>
      </nav>

      <article className="flex flex-col">
        <header className="relative px-5 pt-5">
          <h1 className="text-[28px] leading-[1.22] tracking-[-0.045em]">
            <span className="hl">음력 생일</span>, 해마다
            <br />
            양력으로 며칠일까요?
          </h1>
          <p className="mt-3 text-[12.5px] font-medium text-subtle">
            <time dateTime={LUNAR_GUIDE_UPDATED}>{koDate(LUNAR_GUIDE_UPDATED)} 업데이트</time> · {GUIDE_YEAR}년 기준
          </p>
          <p className="mt-4 rounded-[20px] bg-violet-soft px-4 py-3.5 text-[14px] font-medium leading-[1.6] text-ink-2">
            음력 생일은 해마다 양력 날짜가 달라져요. 예를 들어 음력 8월 15일은 {ymdText(sol(2026))}, {ymdText(sol(2027))}, {ymdText(sol(2028))}이에요. 아래 변환기와 {GUIDE_YEAR}년 표로 부모님 음력 생신이 양력으로 며칠인지 바로 확인하고, 기억해유 앱에 한 번만 적어 두면 해마다 그 해의 양력 날짜로 바꿔 알려 드려요.
          </p>
        </header>

        <section aria-labelledby="converter" className="flex flex-col gap-3 px-4 pt-9">
          <h2 id="converter" className={H2}>
            음력 생일 양력 변환기
          </h2>
          <p className={`${P} px-1`}>음력 연도·월·일을 고르면 그 해의 양력 날짜와 요일이 나와요. 윤달 생일은 윤달을 눌러 주세요.</p>
          <LunarConverter rows={rows} years={CONVERTER_YEARS} initial={{ year: GUIDE_YEAR, month: 8, day: 15 }} />
        </section>

        <section aria-labelledby="table" className="flex flex-col gap-3 px-4 pt-10">
          <h2 id="table" className={H2}>
            {GUIDE_YEAR}년 음력 → 양력 변환표
          </h2>
          <p className={`${P} px-1`}>
            음력 달마다 1일·15일·마지막 날이 양력으로 며칠인지 정리했어요. 음력 달 이름 아래 숫자는 그 달의 날수예요. 다른 날은 그 달 1일의 양력 날짜에 (음력 날짜 − 1)일을 더하면 돼요. 예를 들어 {GUIDE_YEAR}년 음력 {ex.month}월 {ex.day}일은 음력 {ex.month}월 1일({mdText(exStart)})에 {ex.day - 1}일을 더한 {mdText(exDay)}이에요.
          </p>
          <div className="card overflow-x-auto px-2 py-2">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">{GUIDE_YEAR}년 음력 월별 1일·15일·마지막 날의 양력 날짜</caption>
              <thead>
                <tr className="text-[12.5px] font-bold text-muted">
                  <th scope="col" className={CELL}>
                    음력
                  </th>
                  <th scope="col" className={CELL}>
                    1일
                  </th>
                  <th scope="col" className={CELL}>
                    15일
                  </th>
                  <th scope="col" className={CELL}>
                    마지막 날
                  </th>
                </tr>
              </thead>
              <tbody>
                {facts.rows.map((r) => {
                  const f = addDaysTo(r.start, 0);
                  const mid = addDaysTo(r.start, 14);
                  const last = addDaysTo(r.start, r.days - 1);
                  const w = (s: { m: number; d: number; weekday: number }) => `${mdText(s)}(${WEEKDAY_LONG[s.weekday]![0]})`;
                  return (
                    <tr key={`${r.month}${r.leap ? "l" : ""}`} className="border-t border-line">
                      <th scope="row" className={`${CELL} text-ink`}>
                        {r.leap ? "윤" : ""}
                        {r.month}월
                        <span className="block text-[11px] font-medium text-muted">{r.days}일</span>
                      </th>
                      <td className={`${CELL} ${r.month === 1 && !r.leap ? "text-violet-ink" : ""}`}>
                        {w(f)}
                        {r.month === 1 && !r.leap ? <span className="block text-[11px] font-bold">설날</span> : null}
                      </td>
                      <td className={CELL}>
                        {w(mid)}
                        {r.month === 8 && !r.leap ? <span className="block text-[11px] font-bold text-violet-ink">추석</span> : null}
                      </td>
                      <td className={`${CELL} text-muted`}>{w(last)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={`${P} px-1`}>
            {GUIDE_YEAR}년 설날(음력 1월 1일)은 {ymdText(facts.seollal)} {WEEKDAY_LONG[facts.seollal.weekday]}, 추석(음력 8월 15일)은 {ymdText(facts.chuseok)} {WEEKDAY_LONG[facts.chuseok.weekday]}이에요. {GUIDE_YEAR}년에는 윤달이 없어요.
          </p>
          <details className="card group overflow-hidden px-5">
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 py-3 text-[15px] font-bold leading-[1.4] tracking-[-0.025em] [&::-webkit-details-marker]:hidden">
              <span>{GUIDE_YEAR}년 음력 월·일 전체 표 보기</span>
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-soft text-violet-ink">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-open:rotate-180">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </span>
            </summary>
            <div className="-mx-5 overflow-x-auto px-3 pb-4">
              <table className="w-full min-w-[640px] border-collapse text-center">
                <caption className="sr-only">{GUIDE_YEAR}년 음력 월·일별 양력 날짜(월/일)</caption>
                <thead>
                  <tr className="text-[12px] font-bold text-muted">
                    <th scope="col" className="sticky left-0 bg-white px-2 py-1.5 text-left">
                      음력 일
                    </th>
                    {facts.rows.map((r) => (
                      <th key={`${r.month}${r.leap ? "l" : ""}`} scope="col" className="px-1.5 py-1.5">
                        {r.leap ? "윤" : ""}
                        {r.month}월
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                    <tr key={d} className="border-t border-line text-[12.5px] font-semibold">
                      <th scope="row" className="sticky left-0 bg-white px-2 py-1.5 text-left text-[12px] font-bold text-muted">
                        {d}일
                      </th>
                      {facts.rows.map((r) => {
                        const s = d <= r.days ? addDaysTo(r.start, d - 1) : null;
                        return (
                          <td key={`${r.month}${r.leap ? "l" : ""}`} className={`px-1.5 py-1.5 ${(r.month === 1 && d === 1) || (r.month === 8 && d === 15) ? "rounded-md bg-violet-soft text-violet-ink" : ""} ${s ? "" : "text-faint"}`}>
                            {s ? `${s.m}/${s.d}` : "–"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section aria-labelledby="why" className="flex flex-col gap-3 px-4 pt-10">
          <h2 id="why" className={H2}>
            음력 생일은 왜 해마다 달라지나요?
          </h2>
          <div className="card flex flex-col gap-3 px-5 py-5">
            <p className={P}>
              음력은 달이 차고 기우는 주기로 날짜를 세요. 한 달은 29일(소월)이나 30일(대월)이라, 열두 달을 더해도 양력 1년(365일)보다 짧아요. {shift[0]!.from}년 설날에서 {shift[0]!.to}년 설날까지는 {shift[0]!.between}일, {shift[1]!.from}년 설날에서 {shift[1]!.to}년 설날까지는 {shift[1]!.between}일이에요.
            </p>
            <p className={P}>
              그래서 윤달이 끼지 않은 해끼리는 같은 음력 날짜가 양력으로 {shiftMin}~{shiftMax}일씩 앞당겨져요. 설날만 해도 {facts.seollalByYear.map((s) => ymdText(s.solar)).join(", ")}처럼 옮겨 가요. 이 차이가 쌓이면 계절과 어긋나서, 몇 해에 한 번씩 한 달을 더 끼운 윤달이 있는 해가 와요.
            </p>
            <p className={P}>
              윤달은 {LEAP_YEARS.map((y) => `${y}년 ${leapOf(y) ? `윤${leapOf(y)!.month}월` : "없음"}`).join(", ")}이에요. 양력 날짜로 ‘매년 반복’을 걸어 두면 이런 이동을 따라가지 못해서, 음력 생일은 해마다 그 해의 양력 날짜로 바꿔 알려 주는 방법이 필요해요.
            </p>
          </div>
        </section>

        <section aria-labelledby="ways" className="flex flex-col gap-3 px-4 pt-10">
          <h2 id="ways" className={H2}>
            음력 생일 알림을 받는 방법 세 가지
          </h2>
          <ol className="flex flex-col gap-3">
            <li className="card flex flex-col gap-1.5 px-5 py-4">
              <span className="text-[15px] font-extrabold leading-[1.35] tracking-[-0.03em]">1. 해마다 양력 날짜로 바꿔 직접 등록하기</span>
              <span className={P}>이 페이지의 변환기와 표로 그 해의 양력 날짜를 알아내 캘린더에 넣어요. 가장 단순하지만 해마다 다시 해야 해요.</span>
            </li>
            <li className="card flex flex-col gap-1.5 px-5 py-4">
              <span className="text-[15px] font-extrabold leading-[1.35] tracking-[-0.03em]">2. 캘린더 앱의 음력 반복 쓰기</span>
              <span className={P}>음력 일정 반복을 지원하는 캘린더 앱이라면 그 기능을 쓰면 돼요. 지원 여부와 설정 방법은 기기·앱 버전마다 달라서 쓰는 앱의 안내를 먼저 확인하세요. 양력 날짜에 ‘매년 반복’만 건 일정은 위 설명처럼 해마다 날짜가 어긋나요.</span>
            </li>
            <li className="card flex flex-col gap-1.5 px-5 py-4">
              <span className="text-[15px] font-extrabold leading-[1.35] tracking-[-0.03em]">3. 기억해유 앱에 음력 그대로 한 번만 적기</span>
              <span className={P}>음력 생일을 음력 날짜 그대로 적어 두면 앱이 해마다 그 해의 양력 날짜를 계산해서 알려 줘요. 윤달 생일은 윤달이 있는 해에는 윤달 날짜로, 없는 해에는 같은 달의 평달 날짜로 계산해요.</span>
            </li>
          </ol>
        </section>

        <section aria-labelledby="app" className="flex flex-col gap-3 px-4 pt-10">
          <h2 id="app" className={H2}>
            기억해유 앱에서 음력 생일 알림 받기
          </h2>
          <div className="card flex flex-col gap-4 px-5 py-5">
            <ol className="flex flex-col gap-3">
              {[
                "기억해유 앱에서 사람을 추가해요.",
                "그 사람의 생일을 ‘음력’으로 골라 월·일을 적어요(윤달이면 윤달 표시). 올해 양력 날짜가 바로 보여요. 메모에 ‘엄마 생신 음력 3월 12일’처럼 말이나 글로 적어도 생일로 정리해 줘요.",
                "설정에서 알림 받기를 켜요.",
                "알림 시점을 2주 전·1주일 전·3일 전·당일 중에서 골라요. 처음에는 1주일 전과 당일이에요.",
              ].map((text, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-violet-soft text-[12.5px] font-extrabold text-violet-ink">
                    {i + 1}
                  </span>
                  <span className={P}>{text}</span>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-2">
              <StoreLink from="seo_lunar" primary playPublic={playPublic()} />
              <Link href="/gifts/parents" className="inline-flex h-[38px] items-center rounded-full bg-violet-soft px-4 text-[14px] font-bold text-violet-ink">
                부모님 선물 가이드
              </Link>
            </div>
            <p className="text-[12.5px] font-medium leading-[1.6] text-muted">기억해유 앱은 무료 iPhone 앱이에요. 안드로이드 앱은 준비 중이에요.</p>
          </div>
        </section>

        <FaqList id="faq" title="자주 묻는 질문" items={faq} lang="ko" />

        <section aria-labelledby="sources" className="flex flex-col gap-2 px-5 pt-10">
          <h2 id="sources" className="text-[15px] leading-[1.3] tracking-[-0.03em]">
            출처와 계산 방식
          </h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[13px] font-medium leading-[1.6] text-muted">
            {LUNAR_SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {s.label}
                </a>
              </li>
            ))}
            <li>표와 변환기의 날짜는 기억해유 앱이 음력 생일을 양력으로 바꿀 때 쓰는 음력 변환 계산(1000~2050년)으로 만들었고, 위 설날·추석 날짜와 같은 결과가 나오는지 확인했어요.</li>
          </ul>
        </section>

        <nav aria-label="다른 가이드" className="flex flex-col gap-3 px-4 pt-9">
          <h2 className="ml-1 text-[17px] tracking-[-0.035em]">함께 보면 좋은 글</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/gifts/parents" className="chip">
              부모님 선물
            </Link>
            <Link href="/gifts" className="chip">
              선물 가이드 모아 보기
            </Link>
            <Link href="/" className="chip">
              기억해유 앱 소개
            </Link>
          </div>
        </nav>
      </article>
      <div className="page-end" />
    </main>
  );
}
