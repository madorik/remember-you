// 앱 화면이 서버에서 올 동안 보이는 뼈대: 글자 없이 모양만(제목 줄 + 보라 카드 하나 + 흰 카드 둘).
// 화면마다 아래 여백을 스스로 갖는 틀이라 여기서도 .page-end로 끝이 가려지지 않게
export default function AppLoading() {
  const block = "motion-safe:animate-pulse";
  return (
    <div aria-busy="true" className="page-end flex flex-1 flex-col gap-4 px-4 pt-4">
      <div className={`${block} h-8 w-40 rounded-xl bg-violet-soft`} />
      <div className={`${block} h-44 rounded-[28px] bg-[#E6E1FC]`} />
      <div className={`${block} h-28 rounded-3xl bg-white shadow-card`} />
      <div className={`${block} h-28 rounded-3xl bg-white shadow-card`} />
    </div>
  );
}
