import Link from "@/components/AppLink";
import { Avatar } from "@/components/Avatar";
import { Notebook, Ring } from "@/components/Binder";
import { Mascot } from "@/components/Mascot";
import { Icon } from "@/components/marks";
import { FIRST_PEOPLE, FIRST_SPEC } from "@/lib/first-people";
import type { T } from "@/lib/t";

// 처음 쓰는 사람의 빈 홈을 채우는 초대(서버·클라이언트 어디서나, 훅 없음). 단계가 끝나면 홈이 알아서 걷어 낸다(components/pages/HomeView.tsx):
// - 아무도 없을 때: '다가오는 날' 빈 상자 자리에 '누구부터 챙겨 볼까요?' + 사람 칩(엄마·아빠·연인·친구·형제자매·직접 추가). 누르면 사람 추가하기가 그 이름·폴더·얼굴로 열린다
// - 메모가 하나도 없을 때: '첫 메모 써 볼까요?' + 스프링 노트 모양 카드. 누르면 메모 쓰기

const CHIP = "flex h-[44px] min-w-0 items-center gap-[5px] rounded-full bg-violet-pale pl-[6px] pr-2 text-[14px] font-bold leading-none tracking-[-0.02em] transition-transform active:scale-[0.97]";

/**
 * 사람 칩 카드('다가오는 날이 없어요' 빈 상자 자리): 한 줄 제목 + 칩 격자(3열 × 2줄, 폭이 380px보다 좁은 폰은 2열 × 3줄). 칩의 얼굴은 사람 추가하기가 처음 보여 주는 얼굴과 같다.
 * 위의 '다가오는 날 · 달력' 머리는 그대로 두니 달력으로 가는 길도 그대로다
 */
export function FirstPeopleCard({ t }: { t: T }) {
  return (
    <div className="mx-4 mt-2.5 shrink-0 rounded-[24px] bg-white px-3.5 pb-3.5 pt-4">
      <h3 className="px-1 text-[15px] font-extrabold leading-[1.2] tracking-[-0.02em]">{t("home.startWho")}</h3>
      <ul className="mt-3 grid grid-cols-2 gap-2 min-[380px]:grid-cols-3">
        {FIRST_PEOPLE.map((id) => {
          const spec = FIRST_SPEC[id];
          return (
            <li key={id} className="min-w-0">
              <Link href={`/people/new?first=${id}`} className={CHIP}>
                <Avatar config={spec.avatar} size={30} label={t(spec.label)} decorative />
                <span className="truncate">{t(spec.label)}</span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0">
          <Link href="/people/new" className={`${CHIP} text-violet-ink`}>
            <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-white">
              <Icon name="plus" size={15} strokeWidth={2.4} />
            </span>
            <span className="truncate">{t("home.startOther")}</span>
          </Link>
        </li>
      </ul>
    </div>
  );
}

/**
 * 첫 메모 카드: 메모 쓰기와 같은 스프링 노트 속지(분홍 여백선·가로 줄·왼쪽 고리). 줄 위에 흐린 예시 한 줄과 '첫 메모 쓰기' 알약, 오른쪽에 별 든 캐릭터.
 * 카드 전체가 링크다. href는 /voice(사람이 딱 한 명이면 그 사람을 붙인 /voice?to=…)
 */
export function FirstMemoCard({ href, t }: { href: string; t: T }) {
  return (
    <Link href={href} aria-label={t("home.startMemoGo")} className="relative ml-6 mr-4 mt-2.5 block shrink-0 transition-transform active:scale-[0.99]">
      <Notebook rings={false} lines={45} ruleHeight={36} left={40} right={12} pageClassName="min-h-[98px]">
        <p className="mt-[10px] flex h-9 items-center pr-24 text-[18px] font-medium tracking-[-0.025em] text-faint">
          {t("home.startMemoSample")}
          <span aria-hidden="true" className="ml-px h-[22px] w-[2px] shrink-0 rounded-full bg-violet" />
        </p>
        <span className="mt-px inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-full bg-violet px-3.5 text-[13px] font-bold text-white">
          <Icon name="pencil" size={15} strokeWidth={1.9} />
          {t("home.startMemoGo")}
        </span>
        <Mascot pose={11} size={70} className="absolute bottom-3 right-3.5" />
      </Notebook>
      {[12, 45, 78].map((top) => (
        <Ring key={top} top={top} />
      ))}
    </Link>
  );
}
