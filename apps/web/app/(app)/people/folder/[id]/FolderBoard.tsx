"use client";

import type { AvatarConfig, Locale } from "@readme/core";
import Link from "@/components/AppLink";
import { useOptimistic, useRef, useState, useTransition } from "react";
import { addToFolder, removeFromFolder } from "@/app/actions/people";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/marks";
import { ROW_LINE, RowBody, type PersonRow } from "@/components/PersonRow";
import { ROW_MENU_CLASS, usePersonRowMenu } from "@/components/PersonRowMenu";
import { useUndoToast } from "@/components/UndoToast";

interface Labels {
  /** "{name} 폴더에서 빼기"(이름 자리는 "{name}") */
  remove: string;
  /** 뺀 뒤 토스트 글 */
  removed: string;
  /** "{name} 폴더에 넣기"(이름 자리는 "{name}") */
  add: string;
  /** 넣은 뒤 토스트 글 "{name}에 넣었어요"(폴더 이름 자리는 "{name}") */
  added: string;
  /** "{n}명"(자리는 "{n}") */
  count: string;
  emptyWho: string;
  /** 빈 폴더 칩 맨 끝 '직접 추가' */
  addOther: string;
  others: string;
  more: string;
  newPerson: string;
  sortSoon: string;
  sortName: string;
  error: string;
}

/** 빈 폴더에 보일 처음 사람 칩(서버가 폴더 종류에 맞게 고르고, 이미 같은 이름이 있는 사람은 뺀 것) */
export interface FolderChip {
  key: string;
  label: string;
  avatar: AvatarConfig;
}

/** 폴더에 든 사람 ids와, 지금 막 지워서 '적어 둔 사람'에도 보이면 안 되는 ids */
interface State {
  ids: string[];
  gone: string[];
}
type Op = { type: "put" | "take" | "gone"; id: string };

/** '적어 둔 사람'에 한 번에 보이는 사람 수. 이보다 많으면 7명 + 더 보기 */
const OTHERS_MAX = 8;

const OUTLINE = "border-[#B9AFEE]";
/** 칩: 홈 '누구부터 챙겨 볼까요?' 칩(HomeStart)과 같은 연보라 알약. 높이 48, 얼굴 38. 390px 폭 3열의 칸(102px)에 '형제자매'·'직접 추가' 네 글자가 안 잘리도록 안쪽 여백을 좁게 잡았다 */
const CHIP = "flex h-12 min-w-0 items-center gap-[5px] rounded-full pl-[5px] pr-1 text-[14px] font-bold leading-none tracking-[-0.02em] transition-transform active:scale-[0.97]";

/** 머리의 얼굴 겹침(꾸밈): 든 사람 앞에서 셋까지 10px씩 겹치고 흰 테두리, 더 있으면 +N. 비어 있으면 점선 동그라미 셋에 첫 번째만 + */
function FaceStack({ faces, count }: { faces: { key: string; avatar: AvatarConfig | null; label: string }[]; count: number }) {
  const ring = "shadow-[0_0_0_2px_#fff]";
  const more = count - 3;
  return (
    <span aria-hidden="true" className="isolate flex items-center">
      {faces.length ? (
        <>
          {faces.slice(0, 3).map((f, i) => (
            <span key={f.key} className={`relative block h-[34px] w-[34px] shrink-0 rounded-full ${ring}`} style={{ marginLeft: i ? -10 : 0, zIndex: 5 - i }}>
              <Avatar config={f.avatar} size={34} label={f.label} decorative />
            </span>
          ))}
          {more > 0 ? (
            <span className={`relative -ml-2.5 grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-violet-soft text-[12px] font-extrabold text-violet-ink ${ring}`} style={{ zIndex: 1 }}>
              +{more}
            </span>
          ) : null}
        </>
      ) : (
        [0, 1, 2].map((i) => (
          <span
            key={i}
            className={`relative grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border-2 border-dashed bg-violet-wash text-violet ${OUTLINE}`}
            style={{ marginLeft: i ? -10 : 0, zIndex: 5 - i }}
          >
            {i === 0 ? <Icon name="plus" size={16} strokeWidth={2.4} /> : null}
          </span>
        ))
      )}
    </span>
  );
}

/** 적어 둔 사람 한 칸의 동그라미 얼굴(56) + 오른쪽 아래 작은 보라 + 배지 */
function TileFace({ row }: { row: PersonRow }) {
  return (
    <span className="relative">
      <Avatar config={row.avatar} size={56} label={row.name} decorative />
      <span aria-hidden="true" className="absolute -bottom-0.5 -right-1 grid h-[22px] w-[22px] place-items-center rounded-full bg-violet shadow-[0_0_0_2.5px_#fff]">
        <Icon name="plus" size={13} strokeWidth={2.8} />
      </span>
    </span>
  );
}

const TILE = "flex min-h-11 w-full min-w-0 flex-col items-center gap-1.5 rounded-xl py-0.5 active:opacity-60";
const TILE_NAME = "max-w-full truncate px-0.5 text-[13px] font-semibold leading-[1.3]";

/**
 * 폴더 하얀 카드 안(머리 · 든 사람 · 적어 둔 사람)을 한 곳에서 들고 있다. 든 사람과 '적어 둔 사람'은 같은 사람들을 둘로 가른 것이라 따로 두면 어긋난다:
 * - 든 사람 줄: 줄을 누르면 그 사람 화면, 줄 오른쪽 끝 '−'를 누르면 이 폴더에서만 뺀다(사람은 그대로). 빼면 바로 사라지고(서버에도 바로 반영) 5초 동안 '되돌리기'를 누르면 제자리에 돌아온다.
 *   줄을 꾹 누르면(마우스 오른쪽 단추·Shift+F10도) '지우기' 메뉴가 떠서, 확인을 거쳐 그 사람을 사람들에서 아예 지운다
 * - 적어 둔 사람(이 폴더에 안 든 내 사람): 누르면 바로 이 폴더에 들어가 든 사람 줄이 되고(되돌리기 토스트), 뺀 사람은 여기로 돌아온다. 빈 폴더에서 넣으면 카드가 든 모습으로 바뀐다
 * 서버 호출은 넣기·빼기·되돌리기가 서로 앞서지 않게 하나씩 차례로 보낸다
 */
export function FolderBoard({
  folderId,
  folderName,
  all,
  memberIds,
  chips,
  byName,
  here,
  locale,
  labels,
}: {
  folderId: string;
  folderName: string;
  /** 내 사람 모두의 줄(고른 순서). 든 사람은 memberIds로 가른다 */
  all: PersonRow[];
  memberIds: string[];
  /** 빈 폴더에 보일 처음 사람 칩(직접 만든 폴더는 없다) */
  chips: FolderChip[];
  /** 주소 ?sort=name: 이름순(아니면 생일 가까운 순) */
  byName: boolean;
  /** 사람 화면에서 돌아올 이 폴더 주소(정렬 유지) */
  here: string;
  locale: Locale;
  labels: Labels;
}) {
  const [state, apply] = useOptimistic({ ids: memberIds, gone: [] as string[] }, (cur: State, op: Op): State => {
    const ids = cur.ids.filter((id) => id !== op.id);
    if (op.type === "put") return { ids: [...ids, op.id], gone: cur.gone.filter((id) => id !== op.id) };
    if (op.type === "take") return { ids, gone: cur.gone };
    return { ids, gone: [...cur.gone, op.id] };
  });
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const undo = useUndoToast(locale);
  const rowMenu = usePersonRowMenu({ locale, optimistic: (id) => apply({ type: "gone", id }) });
  // 넣기·빼기·되돌리기가 서로 앞서지 않게 하나씩 차례로 보낸다
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const send = (job: () => Promise<{ ok: boolean }>) => {
    const p = queue.current.then(job).catch(() => ({ ok: false }));
    queue.current = p;
    return p;
  };

  // 줄은 서버가 이미 고른 순서(all)대로라, 넣어도 빼도 알아서 제자리에 앉는다
  const inFolder = new Set(state.ids);
  const gone = new Set(state.gone);
  const members = all.filter((r) => inFolder.has(r.contactId));
  const others = all.filter((r) => !inFolder.has(r.contactId) && !gone.has(r.contactId));
  const faces = members.map((r) => ({ key: r.contactId, avatar: r.avatar, label: r.name }));

  /** 바로 넣고(서버에도 바로 반영) 실패하면 서버 목록 그대로 돌아온다 */
  const put = (id: string) => {
    setFailed(false);
    start(async () => {
      apply({ type: "put", id });
      const r = await send(() => addToFolder(folderId, id));
      if (!r.ok) setFailed(true);
    });
  };
  const take = (id: string) => {
    setFailed(false);
    start(async () => {
      apply({ type: "take", id });
      const r = await send(() => removeFromFolder(folderId, id));
      if (!r.ok) setFailed(true);
    });
  };
  const addOne = (row: PersonRow) => {
    put(row.contactId);
    undo.show({ text: labels.added.replace("{name}", folderName), onUndo: () => take(row.contactId) });
  };
  const removeOne = (row: PersonRow) => {
    take(row.contactId);
    undo.show({ text: labels.removed, onUndo: () => put(row.contactId) });
  };

  const addSheet = `${here}${here.includes("?") ? "&" : "?"}add=1`;
  const tiles = others.length > OTHERS_MAX ? others.slice(0, OTHERS_MAX - 1) : others;
  const rest = others.length - tiles.length;
  const filled = members.length > 0;
  // 정렬 토글(든 사람이 둘 이상일 때): 고른 쪽은 보라
  const seg = (on: boolean) => `flex h-[34px] flex-1 items-center justify-center whitespace-nowrap rounded-full text-[13px] font-bold ${on ? "bg-violet" : "text-violet-ink"}`;

  return (
    <>
      {/* 머리: 얼굴 겹침 · 폴더 이름 · 몇 명. 오른쪽 캐릭터(카드 모서리)가 이름을 덮지 않게 오른쪽을 비운다 */}
      <div className="pr-[120px]">
        <FaceStack faces={faces} count={members.length} />
        <div className="mt-3.5 flex flex-wrap items-baseline gap-x-2">
          <h1 className="line-clamp-2 min-w-0 max-w-full break-words text-[30px] font-extrabold leading-[1.15] tracking-[-0.045em]">{folderName}</h1>
          <span className="shrink-0 whitespace-nowrap text-[15px] font-bold text-muted">{labels.count.replace("{n}", String(members.length))}</span>
        </div>
      </div>

      {filled ? (
        <>
          {members.length > 1 ? (
            <div className="mb-1 mt-5 flex gap-1 rounded-full bg-violet-pale p-1">
              <Link href={`/people/folder/${folderId}`} replace scroll={false} aria-current={!byName ? "true" : undefined} className={seg(!byName)}>
                {labels.sortSoon}
              </Link>
              <Link href={`/people/folder/${folderId}?sort=name`} replace scroll={false} aria-current={byName ? "true" : undefined} className={seg(byName)}>
                {labels.sortName}
              </Link>
            </div>
          ) : (
            <div className="h-3" />
          )}
          <ul className="flex flex-col">
            {members.map((r) => (
              <li key={r.contactId} {...rowMenu.rowProps({ contactId: r.contactId, name: r.name })} className={`${ROW_MENU_CLASS} ${ROW_LINE} flex items-center last:border-b-0`}>
                <Link href={`/people/${r.contactId}?back=${encodeURIComponent(here)}`} className="flex min-h-14 min-w-0 flex-1 items-center gap-[11px]">
                  <RowBody row={r} />
                </Link>
                <button
                  type="button"
                  aria-label={labels.remove.replace("{name}", r.name)}
                  onClick={() => removeOne(r)}
                  // 보이는 동그라미는 22px, 누르는 자리는 44×44(카드 안쪽 오른쪽 여백만큼 내밀어 동그라미는 줄 오른쪽 끝에 맞고, 날짜 알약과는 11px 떨어진다)
                  className="-mr-3 flex h-[44px] w-[44px] shrink-0 items-center justify-center text-subtle active:opacity-60"
                >
                  <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-violet-pale">
                    <Icon name="close" size={11} strokeWidth={2.4} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <h2 className="mt-6 text-[16px] font-extrabold leading-[1.3] tracking-[-0.02em]">{labels.emptyWho}</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-1.5 gap-y-2 min-[390px]:grid-cols-3">
            {chips.map((c) => (
              <li key={c.key} className="min-w-0">
                <Link href={`/people/new?first=${c.key}&folder=${folderId}`} className={`${CHIP} bg-violet-pale`}>
                  <Avatar config={c.avatar} size={38} label={c.label} decorative />
                  <span className="truncate">{c.label}</span>
                </Link>
              </li>
            ))}
            <li className="min-w-0">
              <Link href={`/people/new?folder=${folderId}`} className={`${CHIP} border-[1.5px] border-dashed ${OUTLINE} text-violet-ink`}>
                <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-pale text-violet">
                  <Icon name="plus" size={17} strokeWidth={2.4} />
                </span>
                <span className="truncate">{labels.addOther}</span>
              </Link>
            </li>
          </ul>
        </>
      )}

      {tiles.length || filled ? (
        <div className="mt-5 border-t-[1.5px] border-dashed border-dash pt-3">
          <h2 className="flex h-10 items-center gap-1.5 text-[16px] font-extrabold tracking-[-0.02em]">
            {labels.others}
            <span className="text-[13px] font-bold text-muted">{others.length}</span>
          </h2>
          <ul className="mt-2 grid grid-cols-4 gap-x-1 gap-y-3.5">
            {tiles.map((r) => (
              <li key={r.contactId} className="min-w-0">
                <button type="button" aria-label={labels.add.replace("{name}", r.name)} onClick={() => addOne(r)} className={TILE}>
                  <TileFace row={r} />
                  <span className={TILE_NAME}>{r.name}</span>
                </button>
              </li>
            ))}
            {rest > 0 ? (
              <li className="min-w-0">
                <Link href={addSheet} scroll={false} className={TILE}>
                  <span aria-hidden="true" className="grid h-14 w-14 place-items-center rounded-full bg-violet-pale text-[16px] font-extrabold text-violet-ink">
                    +{rest}
                  </span>
                  <span className={TILE_NAME}>{labels.more}</span>
                </Link>
              </li>
            ) : null}
            {filled ? (
              <li className="min-w-0">
                <Link href={`/people/new?folder=${folderId}`} className={TILE}>
                  <span aria-hidden="true" className={`grid h-14 w-14 place-items-center rounded-full border-2 border-dashed bg-violet-wash text-violet ${OUTLINE}`}>
                    <Icon name="personAdd" size={24} strokeWidth={1.8} />
                  </span>
                  <span className={TILE_NAME}>{labels.newPerson}</span>
                </Link>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}

      {failed ? (
        <p role="alert" className="pb-1 pt-3 text-[14px] font-semibold text-red">
          {labels.error}
        </p>
      ) : null}
      {/* 카드는 화면 바닥까지 가고 아래 메뉴가 그 앞에 떠 있으니, 마지막 내용이 메뉴에 가리지 않게 끝을 비운다 */}
      <div className="page-end" />
      {undo.toast}
      {rowMenu.node}
    </>
  );
}
