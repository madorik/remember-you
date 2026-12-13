"use client";

import type { AvatarConfig, Locale } from "@readme/core";
import Link from "@/components/AppLink";
import { useEffect, useMemo, useState, useTransition } from "react";
import { addToFolder, removeContacts, setFolderMembers } from "@/app/actions/people";
import { Avatar } from "@/components/Avatar";
import { FaceStack, FOLDER_TILE, FolderMini } from "@/components/FolderArt";
import { FolderSheet } from "@/components/FolderSheet";
import { Icon } from "@/components/marks";
import { Mascot } from "@/components/Mascot";
import { HEAD_GAP, HeaderPeek, ListNotebook, ROW_LINE, RowBody, type PersonRow } from "@/components/PersonRow";
import { ROW_MENU_CLASS, usePersonRowMenu } from "@/components/PersonRowMenu";
import { Sheet } from "@/components/Sheet";
import { Pill } from "@/components/ui";
import type { FolderSheetLabels, FolderView } from "@/lib/folders";
import { matchesPerson } from "@/lib/search";
import { useDragToFolder } from "./useDragToFolder";

interface Labels {
  title: string;
  /** "{n}명 · 즐겨찾기 {f}명" */
  summary: string;
  bannerTitle: string;
  bannerCta: string;
  pick: string;
  /** 직접 적기(사람 더하기) 아이콘 버튼 */
  add: string;
  /** 사람이 몇 명 안 될 때 목록 끝의 '사람 추가하기' 줄 */
  addRow: string;
  cancel: string;
  withMe: string;
  meName: string;
  /** 고르는 중 머리 제목: "{n}명 선택" */
  pickedTitle: string;
  selectAll: string;
  selectNone: string;
  menu: string;
  /** 홈 기념일 카드에서 선물을 고르러 왔을 때만 메뉴 고르기 자리에 */
  gift: string;
  avatarOf: string;
  pickOne: string;
  empty: string;
  folders: string;
  /** 즐겨찾기 구역 제목(폴더 위, 접고 펴는) */
  favorites: string;
  /** 찾기 칸 밑 '최근 본 사람' 줄 제목 */
  recent: string;
  /** 아래 목록 제목: 폴더 없음 */
  unfiled: string;
  /** 찾기 칸: "이름이나 태그로 찾기" */
  search: string;
  searchEmpty: string;
  clear: string;
  newFolder: string;
  /** "{n}명" */
  count: string;
  /** 선택 중 폴더 칩: "{name} 모두 선택" */
  pickFolder: string;
  /** 찾는 사람이 없을 때 새로 적기: "“{name}” 새로 적기" */
  addNamed: string;
  sort: string;
  sortName: string;
  sortSoon: string;
  sortRecent: string;
  /** 고른 사람 폴더에 넣기 */
  put: string;
  /** "{n}명을 {name} 폴더에 넣었어요" */
  putDone: string;
  /** 고른 사람 지우기(막대 단추) */
  remove: string;
  /** "{n}명을 지울까요?" */
  removeTitle: string;
  /** 무엇이 사라지는지 */
  removeBody: string;
  /** "{n}명을 지웠어요" */
  removed: string;
  removeConfirm: string;
  removeCancel: string;
  error: string;
}

type Sort = "name" | "soon" | "recent";

/** 오늘부터 다음 M.D("11.21")까지 며칠(없으면 Infinity). 날짜가 든 줄만 새로 계산하는 값싼 셈 */
function daysToDotted(md: string): number {
  const [m, d] = md.split(".").map(Number);
  if (!m || !d) return Infinity;
  const now = new Date();
  const t0 = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let t = Date.UTC(now.getFullYear(), m - 1, d);
  if (t < t0) t = Date.UTC(now.getFullYear() + 1, m - 1, d);
  return Math.round((t - t0) / 86400000);
}

/** 즐겨찾기는 어느 정렬이든 맨 위. 같으면 추가한 순서. sort가 없으면 지금 순서(즐겨찾기 → 추가한 순서) 그대로 */
function sortRows(rows: PersonRow[], sort: Sort | null): PersonRow[] {
  if (!sort) return rows;
  const order = new Map(rows.map((r, i) => [r.contactId, i]));
  const at = (r: PersonRow) => order.get(r.contactId)!;
  const fav = (a: PersonRow, b: PersonRow) => Number(b.favorite) - Number(a.favorite);
  if (sort === "name") {
    const collator = new Intl.Collator("ko");
    return [...rows].sort((a, b) => fav(a, b) || collator.compare(a.name, b.name) || at(a) - at(b));
  }
  if (sort === "soon") {
    const days = new Map(rows.map((r) => [r.contactId, r.date ? daysToDotted(r.date) : Infinity]));
    const cmp = (x: number, y: number) => (x === y ? 0 : x < y ? -1 : 1);
    return [...rows].sort((a, b) => fav(a, b) || cmp(days.get(a.contactId)!, days.get(b.contactId)!) || at(a) - at(b));
  }
  return [...rows].sort((a, b) => fav(a, b) || at(b) - at(a));
}

/** 찾는 사람이 없을 때: 찾던 이름으로 새 사람 적기 */
function NewNamed({ href, label }: { href: string; label: string }) {
  return (
    <Pill href={href} tone="soft" icon={<Icon name="personAdd" size={18} strokeWidth={2} />} className="max-w-full self-start">
      <span className="min-w-0 truncate">{label}</span>
    </Pill>
  );
}

/** 목록이 길어도 화면 밖 줄은 그리지 않게(사람이 많고 얼굴 그림이 많을 때만) */
const LONG_LIST = 40;
/** 이 수 이하면 사람을 폴더 칸 위에 모두 보인다 */
const FEW_PEOPLE = 3;
const LAZY_ROW = "[content-visibility:auto] [contain-intrinsic-size:auto_57px]";
/** 구역 사이 점선(시안 P1: 위 12·아래 4) */
const DIVIDER = "mb-1 mt-3 border-t-[1.5px] border-dashed border-dash";

/**
 * 내 사람들: 맨 위에 즐겨찾기한 사람(어느 폴더에 있든 모아서, 제목을 눌러 접고 편다), 그 아래 폴더 칸(누르면 그 폴더, 맨 끝은 새 폴더), 아래에 아직 폴더에 없는 사람(즐겨찾기 먼저).
 * 아래 사람을 길게 눌러(마우스는 끌어) 위 폴더 칸에 놓으면 그 폴더에 들어간다.
 * "선택"을 누르면 사람을 고르는 모드가 되고(머리가 ✕ · N명 선택 · 전체 선택으로 바뀌고, 칩 한 줄로 나도 같이·폴더 사람을 한 번에, 줄 어디를 눌러도 체크),
 * 한 명이라도 고르면 탭 막대 자리에 동작 막대(지우기 · 폴더에 넣기 · 메뉴 고르기)가 들어선다.
 * 고른 상태는 주소(pick=1&with=…&me=…)로 오가서, 메뉴 화면에서 뒤로 와도 그대로다.
 */
export function PeopleBoard({
  locale,
  rows,
  recent,
  folders,
  meAvatar,
  initialPick,
  initial,
  initialMe,
  initialGift,
  initialXmas,
  labels,
  sheet,
}: {
  locale: Locale;
  rows: PersonRow[];
  /** 최근 본 사람 contactId(가장 최근이 앞, 본 사람이 2명 미만이면 비어 있다) */
  recent: string[];
  folders: FolderView[];
  meAvatar: AvatarConfig | null;
  initialPick: boolean;
  initial: string[];
  initialMe: boolean;
  initialGift: boolean;
  initialXmas: boolean;
  labels: Labels;
  sheet: FolderSheetLabels;
}) {
  const canPick = rows.length > 0;
  // 처음 상태: 주소에서 읽는다. 기기 뒤로가기로 돌아오면 Next가 예전 화면을 다시 쓰는데, 그때도 주소(고르던 체크)는 맞으므로
  const [start] = useState(() => {
    if (typeof window !== "undefined" && window.location.pathname === "/people") {
      const q = new URLSearchParams(window.location.search);
      return { pick: q.get("pick") === "1", ids: (q.get("with") ?? "").split(",").filter(Boolean), me: q.get("me") !== "0", gift: q.get("to") === "gift", xmas: q.get("xmas") === "1" };
    }
    return { pick: initialPick, ids: initial, me: initialMe, gift: initialGift, xmas: initialXmas };
  });
  const [pickOn, setPicking] = useState(start.pick && canPick);
  // 다 지워서 고를 사람이 없어지면 고르기도 같이 끝난다
  const picking = pickOn && canPick;
  const [picked, setPicked] = useState<string[]>(start.ids.filter((id) => rows.some((r) => r.contactId === id)));
  const [withMe, setWithMe] = useState(start.me);
  // 홈 기념일 카드의 '선물 고르기'로 들어온 경우(?to=gift): 동작 막대의 큰 단추가 메뉴 대신 선물 고르기
  const forGift = start.gift;
  // 고른 사람을 폴더에 넣은 결과(알림 줄에 잠깐)
  const [putMsg, setPutMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [putOpen, setPutOpen] = useState(false);
  // 고른 사람 지우기: 확인 시트를 거치고, 지우는 동안 지우기 단추는 눌림 막힘
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, startRemove] = useTransition();
  const toggle = (id: string) => {
    setPutMsg(null);
    setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : rows.map((r) => r.contactId).filter((x) => x === id || picked.includes(x)));
  };
  // 폴더 칩: 그 폴더 사람을 한 번에 넣고 뺀다
  const toggleMany = (ids: string[], on: boolean) => {
    setPutMsg(null);
    setPicked(on ? rows.map((r) => r.contactId).filter((x) => ids.includes(x) || picked.includes(x)) : picked.filter((x) => !ids.includes(x)));
  };
  // 목록 정렬: 처음엔 지금 순서(즐겨찾기 → 추가한 순서). 칩을 한 번 더 누르면 처음으로
  const [sort, setSort] = useState<Sort | null>(null);
  const ordered = useMemo(() => sortRows(rows, sort), [rows, sort]);
  const q = new URLSearchParams();
  if (picked.length) q.set("with", picked.join(","));
  q.set("me", withMe ? "1" : "0");
  const query = `?${q.toString()}`;
  // 지금 상태를 주소에 적어 둔다: 상세로 갔다가 뒤로(버튼·기기 뒤로가기) 와도 고르던 체크가 그대로다
  const here = picking ? `/people${query}&pick=1${forGift ? "&to=gift" : ""}${forGift && start.xmas ? "&xmas=1" : ""}` : "/people";
  useEffect(() => {
    if (window.location.pathname + window.location.search !== here) window.history.replaceState(window.history.state, "", here);
  }, [here]);
  const [making, setMaking] = useState(false);
  // 즐겨찾기 구역은 처음엔 펴져 있고, 제목을 누르면 접힌다
  const [favOpen, setFavOpen] = useState(true);
  // 찾기: 적는 동안은 폴더 칸 대신 찾은 사람(폴더와 상관없이 모두에서). 선택 중이면 고르는 목록을 줄인다
  const [find, setFind] = useState("");
  const searching = !!find.trim();
  const found = searching ? ordered.filter((r) => matchesPerson(find, r.name, r.tag)) : ordered;
  // 찾은 사람이 없으면 그 이름으로 새로 적으러 간다
  const newName = find.replace(/\s+/g, " ").trim().slice(0, 40);
  // 전체 선택: 지금 보이는 사람 모두(찾는 중이면 찾은 사람). 모두 골랐으면 같은 단추가 선택 해제
  const visibleIds = found.map((r) => r.contactId);
  const allOn = visibleIds.length > 0 && visibleIds.every((id) => picked.includes(id));
  const toggleAll = () => toggleMany(visibleIds, !allOn);
  // 머리 제목 "3명 선택": 첫 낱말(3명)에만 형광펜
  const [pickedHead = "", ...pickedTail] = labels.pickedTitle.replace("{n}", String(picked.length)).split(" ");
  const pickedRest = pickedTail.join(" ");

  // 끌어 놓기: 놓는 즉시 화면에서 넣고(서버가 다시 그리면 그 값으로), 실패하면 되돌린다
  // 화면에서 먼저 넣은 것은 서버가 새 목록(rows)을 주면 버린다
  const [local, setLocal] = useState<{ rows: PersonRow[]; added: Record<string, string[]> }>({ rows, added: {} });
  const added = local.rows === rows ? local.added : {};
  const [, startDrop] = useTransition();
  // 사람 줄을 꾹 누르면(마우스 오른쪽 단추·키보드 Shift+F10도) 뜨는 '지우기' 메뉴(선택 모드의 줄에는 없다)
  const rowMenu = usePersonRowMenu({ locale });
  const drag = useDragToFolder({
    enabled: !picking && !searching,
    onHold: (contactId, row, x) => {
      const r = rows.find((p) => p.contactId === contactId);
      if (r) rowMenu.openHold({ contactId, name: r.name }, row, x);
    },
    onDrop: (contactId, folderId) => {
      setLocal((l) => {
        const cur = l.rows === rows ? l.added : {};
        return { rows, added: { ...cur, [contactId]: [...(cur[contactId] ?? []), folderId] } };
      });
      startDrop(async () => {
        const r = await addToFolder(folderId, contactId);
        if (!r.ok)
          setLocal((l) => ({ rows, added: Object.fromEntries(Object.entries(l.rows === rows ? l.added : {}).filter(([id]) => id !== contactId)) }));
      });
    },
  });
  const membersOf = (f: FolderView) => [...f.memberIds, ...Object.keys(added).filter((id) => added[id]!.includes(f.id) && !f.memberIds.includes(id))];
  // 목록은 둘로 나눈다: 즐겨찾기(어느 폴더에 있든) / 폴더 없음(폴더에도 없고 즐겨찾기도 아닌 사람). 폴더에 넣은 사람은 폴더 안에서만 보인다
  const favRows = ordered.filter((r) => r.favorite);
  const unfiled = ordered.filter((r) => !r.favorite && !r.folderIds.length && !added[r.contactId]?.length);
  const lazyRow = rows.length > LONG_LIST ? LAZY_ROW : "";
  // 사람이 몇 명 안 될 때는 빈 기본 폴더 칸이 화면을 차지하지 않게, 사람(과 더하기)을 폴더 칸보다 먼저 보인다
  const few = rows.length > 0 && rows.length <= FEW_PEOPLE;

  const byId = new Map(rows.map((r) => [r.contactId, r]));
  // 찾기 칸 밑 '최근 본 사람'(폴더 안에 있어도 한 번에 간다): 고르는 중·찾는 중에는 숨긴다
  const recentRows = recent.map((id) => byId.get(id)).filter((r): r is PersonRow => !!r);
  const facesOf = (f: FolderView) =>
    membersOf(f)
      .map((id) => byId.get(id))
      .filter((r): r is PersonRow => !!r)
      .map((r) => ({ key: r.contactId, avatar: r.avatar, label: r.name }));
  const ready = picked.length > 0;
  // 사람을 고르면 하단 메뉴 자리에 동작 막대가 들어선다: 화면 틀의 하단 메뉴는 <html data-bar-swap>으로 숨긴다(globals.css)
  const swapBar = picking && ready;
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-bar-swap", swapBar);
    return () => root.removeAttribute("data-bar-swap");
  }, [swapBar]);
  // 고른 사람을 폴더 하나에 한꺼번에: 넣는 즉시 화면에서 넣고(서버가 다시 그리면 그 값으로), 실패하면 되돌린다
  const putIn = (f: FolderView) => {
    const current = membersOf(f);
    const ids = picked.filter((id) => byId.has(id) && !current.includes(id));
    setPutOpen(false);
    setPicked([]);
    setPutMsg({ text: labels.putDone.replace("{n}", String(picked.length)).replace("{name}", f.name), error: false });
    if (!ids.length) return;
    setLocal((l) => {
      const cur = l.rows === rows ? l.added : {};
      const next = { ...cur };
      for (const id of ids) next[id] = [...(next[id] ?? []), f.id];
      return { rows, added: next };
    });
    startDrop(async () => {
      const r = await setFolderMembers(f.id, [...current, ...ids]).catch(() => ({ ok: false }));
      if (r.ok) return;
      setPutMsg({ text: labels.error, error: true });
      setLocal((l) => {
        const cur = l.rows === rows ? l.added : {};
        const next = { ...cur };
        for (const id of ids) {
          const left = (next[id] ?? []).filter((x) => x !== f.id);
          if (left.length) next[id] = left;
          else delete next[id];
        }
        return { rows, added: next };
      });
    });
  };
  // 고른 사람을 한꺼번에 지운다. 서버가 새 목록을 주면 화면에서도 빠지고, 실패하면 고른 채로 두고 알린다
  const removePicked = () => {
    const ids = picked.filter((id) => byId.has(id));
    if (!ids.length) return;
    startRemove(async () => {
      const r = await removeContacts(ids).catch(() => ({ ok: false, removed: 0 }));
      setRemoveOpen(false);
      if (r.ok) {
        setPicked([]);
        setPutMsg({ text: labels.removed.replace("{n}", String(r.removed)), error: false });
      } else {
        setPutMsg({ text: labels.error, error: true });
      }
    });
  };
  // 같이 뭐할지(메뉴 고르기). 홈 기념일 카드에서 선물을 고르러 온 경우에만 선물 고르기가 그 자리에 온다
  // 선물 고르기에 한 명만(나는 빼고) 골랐으면 그 사람의 선물 고르기 화면으로(사람 화면의 '선물 고르기'와 같은 곳, 홈 연말 카드에서 왔으면 크리스마스용), 여럿이면 같이 고르기
  const onlyOne = forGift && !withMe && picked.length === 1 ? picked[0]! : null;
  const planHref = onlyOne ? `/people/${onlyOne}/reminder${start.xmas ? "?xmas=1" : ""}` : `${forGift ? "/plan/gift" : "/plan/menu"}${query}`;
  const planLabel = forGift ? labels.gift : labels.menu;
  const favCount = rows.filter((r) => r.favorite).length;
  // 정렬 칩(이름순 · 생일 가까운 순 · 최근 추가순). 즐겨찾기는 늘 맨 위
  const sortChips = (
    <div role="group" aria-label={labels.sort} className="flex flex-wrap gap-1.5 pb-2">
      {(
        [
          ["name", labels.sortName],
          ["soon", labels.sortSoon],
          ["recent", labels.sortRecent],
        ] as const
      ).map(([key, label]) => (
        <button key={key} type="button" aria-pressed={sort === key} onClick={() => setSort(sort === key ? null : key)} className="chip !min-h-[30px] !px-3 !text-[12.5px]">
          {label}
        </button>
      ))}
    </div>
  );
  const filled = folders.filter((f) => f.memberIds.some((id) => byId.has(id)));

  // 사람 한 줄(눌러 사람 화면, 꾹 눌러 끌면 폴더 칸에 넣고, 끌지 않고 가만히 꾹 누르면 지우기 메뉴)
  const dragRow = (r: PersonRow, hideHeart = false) => {
    const menu = rowMenu.rowProps({ contactId: r.contactId, name: r.name }, { press: false, ignore: () => !!drag.dragging });
    return (
      <li
        key={r.contactId}
        onPointerDown={(e) => drag.onPointerDown(e, r.contactId, r.name, "list")}
        onContextMenu={menu.onContextMenu}
        onKeyDown={menu.onKeyDown}
        className={`${ROW_MENU_CLASS} ${ROW_LINE} ${lazyRow} ${drag.dragging?.id === r.contactId ? "opacity-40" : ""}`}
      >
        <Link href={`/people/${r.contactId}`} draggable={false} className="flex min-h-14 items-center gap-[11px]">
          <RowBody row={r} hideHeart={hideHeart} />
        </Link>
      </li>
    );
  };
  // 구역 제목 한 줄(시안: 높이 40, 16/800 + 개수 13/700)
  const count = (n: number) => <span className="text-[13px] font-bold text-subtle">{n}</span>;

  // 최근 본 사람: 둥근 얼굴 + 짧은 이름 한 줄(가로로 밀린다). 누르면 그 사람 화면. 고르는 중·찾는 중에는 숨긴다
  const recentSection =
    picking || searching || recentRows.length < 2 ? null : (
      <section aria-label={labels.recent}>
        <h2 className="flex h-10 items-center text-[16px] font-extrabold">{labels.recent}</h2>
        <ul className="-mr-4 flex gap-1 overflow-x-auto pb-1 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {recentRows.map((r) => (
            <li key={r.contactId} className="w-14 shrink-0">
              <Link href={`/people/${r.contactId}`} className="flex min-h-[72px] flex-col items-center gap-1 pt-1 active:opacity-70">
                <Avatar config={r.avatar} size={44} label={r.name} decorative />
                <span className="w-full truncate text-center text-[12.5px] font-bold leading-[1.2]">{r.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  // 즐겨찾기: 어느 폴더에 있든 한곳에 모아 바로 본다. 제목을 누르면 접힌다
  const favSection = favRows.length ? (
    <section aria-label={labels.favorites}>
      <h2>
        <button type="button" aria-expanded={favOpen} aria-controls="people-fav" onClick={() => setFavOpen(!favOpen)} className="flex h-10 w-full items-center gap-1.5 text-left">
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="#E8627C" className="shrink-0">
            <path d="M12 21s-8-4.9-8-11a4.6 4.6 0 0 1 8-3.1A4.6 4.6 0 0 1 20 10c0 6.1-8 11-8 11z" />
          </svg>
          <span className="text-[16px] font-extrabold">{labels.favorites}</span>
          {count(favRows.length)}
          <Icon name="chevron" size={18} strokeWidth={2} className={`ml-auto text-faint transition-transform ${favOpen ? "rotate-90" : ""}`} />
        </button>
      </h2>
      {favOpen ? (
        <ul id="people-fav" className="flex flex-col">
          {favRows.map((r) => dragRow(r, true))}
        </ul>
      ) : null}
    </section>
  ) : null;
  // 폴더 없음: 폴더에도 없고 즐겨찾기도 아닌 사람. 다 넣었으면 이 칸은 없다. 몇 명 안 되면 끝에 사람 추가하기 줄
  const unfiledSection = unfiled.length ? (
    <section aria-label={labels.unfiled}>
      <h2 className="flex h-10 items-center gap-1.5">
        <span className="text-[16px] font-extrabold">{labels.unfiled}</span>
        {count(unfiled.length)}
      </h2>
      {unfiled.length > 1 && !few ? sortChips : null}
      <ul className="flex flex-col">
        {unfiled.map((r) => dragRow(r))}
        {few ? (
          <li className={ROW_LINE}>
            <Link href="/people/new" className="flex min-h-14 items-center gap-[11px] text-[15px] font-bold text-violet-ink">
              <span aria-hidden="true" className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-[#B9AFEE] text-violet">
                <Icon name="personAdd" size={20} strokeWidth={1.8} />
              </span>
              {labels.addRow}
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  ) : null;
  // 폴더: 칸마다 폴더 색 바탕에 든 사람 얼굴 겹침 + 이름·인원. 끄는 중 손가락 아래 칸은 보라 테두리로
  const foldersSection = (
    <section aria-label={labels.folders}>
      <div className="flex h-10 items-center gap-1.5">
        <h2 className="flex items-center gap-1.5">
          <span className="text-[16px] font-extrabold">{labels.folders}</span>
          {count(folders.length)}
        </h2>
        {/* 새 폴더: 글자 없이 아이콘만, 제목 줄 오른쪽 끝 */}
        <button
          type="button"
          aria-label={labels.newFolder}
          aria-haspopup="dialog"
          onClick={() => setMaking(true)}
          className="relative ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border-[1.5px] border-dashed border-[#B9AFEE] text-violet transition-transform before:absolute before:-inset-1 before:content-[''] active:scale-95"
        >
          <Icon name="plus" size={20} strokeWidth={2} />
        </button>
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {folders.map((f) => {
          const target = !!drag.dragging && drag.over === f.id;
          const tile = FOLDER_TILE[f.color];
          const n = membersOf(f).length;
          return (
            <Link
              key={f.id}
              href={`/people/folder/${f.id}`}
              data-drop={f.id}
              className={`flex h-[98px] min-w-0 flex-col items-center justify-center gap-[7px] rounded-[18px] px-1 transition-[transform,box-shadow] active:scale-[0.97] ${target ? "scale-[1.04]" : ""}`}
              style={{ background: tile.bg, boxShadow: target ? "inset 0 0 0 2px #5B4BD6" : `inset 0 0 0 1.5px ${tile.ring}` }}
            >
              <FaceStack faces={facesOf(f)} total={n} ring={tile.bg} />
              <span className="w-full truncate text-center">
                <span className="text-[14px] font-extrabold">{f.name}</span> <span aria-hidden="true" className="text-[12px] font-bold text-subtle">{n}</span>
                <span className="sr-only">{labels.count.replace("{n}", String(n))}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
  // 물어보기: 노트 맨 아래 한 줄(카드 전체를 누른다). 점선 카드 + 편지 든 캐릭터 + 한 줄 + 물어보기 알약. 찾는 중·선택 중에는 숨긴다
  const banner =
    picking || searching || !rows.length ? null : (
      <Link href="/request" className="mt-5 flex items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed border-dash bg-white py-2 pl-2.5 pr-3 transition-transform active:scale-[0.99]">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-end justify-center">
          <Mascot pose={6} size={36} />
        </span>
        <span className="min-w-0 flex-1 text-balance text-[14px] font-bold leading-[1.3]">{labels.bannerTitle}</span>
        <span className="inline-flex h-[34px] shrink-0 items-center gap-[5px] whitespace-nowrap rounded-full bg-violet-soft pl-2.5 pr-3.5 text-[13px] font-bold text-violet-ink">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <rect x="3" y="6" width="18" height="13" rx="2.5" />
            <path d="M3.8 7.5l8.2 6 8.2-6" />
          </svg>
          {labels.bannerCta}
        </span>
      </Link>
    );

  // 평소 화면: 최근 본 사람 · 즐겨찾기 · 폴더 · 폴더 없음(몇 명 안 되면 폴더 없음이 폴더 칸 위) 사이를 점선으로 나눈다
  const sections = [recentSection, favSection, few ? unfiledSection : null, foldersSection, few ? null : unfiledSection].filter((x): x is React.ReactElement => !!x);
  const emptyHint = rows.length ? null : (
    <section className="flex flex-col gap-3 pb-2 pt-3">
      <p className="text-[15px] font-medium leading-[1.5] text-muted">{labels.empty}</p>
      <div className="flex flex-wrap gap-2">
        <Pill href="/people/new" tone="soft">
          {labels.add}
        </Pill>
        <Pill href="/request">{labels.bannerCta}</Pill>
      </div>
    </section>
  );
  const notFound = (
    <div className="flex flex-col gap-3 pt-4">
      <p className="text-[14px] font-medium text-muted">{labels.searchEmpty}</p>
      {newName ? <NewNamed href={`/people/new?name=${encodeURIComponent(newName)}`} label={labels.addNamed.replace("{name}", newName)} /> : null}
    </div>
  );

  return (
    <>
      {picking ? (
        <header className="relative flex items-center gap-2.5 pl-3 pr-4 pt-[9px]">
          <button
            type="button"
            aria-label={labels.cancel}
            onClick={() => setPicking(false)}
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white shadow-soft transition-transform active:scale-95"
          >
            <Icon name="close" size={22} strokeWidth={2} />
          </button>
          <h1 aria-live="polite" className="min-w-0 flex-1 truncate text-[28px] font-extrabold leading-[1.15] tracking-[-0.045em]">
            <span className="hl">{pickedHead}</span>
            {pickedRest ? ` ${pickedRest}` : ""}
          </h1>
          <button type="button" onClick={toggleAll} className="pill relative shrink-0 !h-10 !px-[15px] before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']">
            {allOn ? labels.selectNone : labels.selectAll}
          </button>
        </header>
      ) : (
        <header className="relative flex items-end justify-between gap-2 pl-[22px] pr-4 pt-[9px]">
          <div className="flex min-w-0 flex-col">
            <h1 className="text-[28px] font-extrabold leading-[1.15] tracking-[-0.045em]">{labels.title}</h1>
            {rows.length ? <p className="mt-1 text-[13px] font-semibold leading-[1.2] text-muted">{labels.summary.replace("{n}", String(rows.length)).replace("{f}", String(favCount))}</p> : null}
          </div>
          {/* 캐릭터는 가운데 빈자리에서 아래 찾기 칸(사람이 없으면 노트) 윗선에 손을 얹고 내다본다: 자리를 따로 먹지 않는다 */}
          <HeaderPeek />
          <div className="flex shrink-0 items-center gap-2">
            {/* 직접 적기: 사람 아이콘 + */}
            <Link href="/people/new" aria-label={labels.add} className="relative grid h-11 w-11 place-items-center rounded-full bg-white shadow-soft transition-transform active:scale-95">
              <Icon name="personAdd" size={22} strokeWidth={1.8} />
            </Link>
            {canPick ? (
              <button type="button" onClick={() => setPicking(true)} className="pill relative shrink-0 !gap-[5px] !pl-3 !pr-[15px] before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']">
                <Icon name="check" size={16} strokeWidth={2.4} />
                {labels.pick}
              </button>
            ) : null}
          </div>
        </header>
      )}

      {rows.length ? (
        <div style={{ marginTop: HEAD_GAP }} className="mx-4 flex h-[46px] items-center gap-[9px] rounded-2xl bg-white pl-3.5 pr-1 shadow-[0_2px_8px_rgba(76,62,180,0.05)] focus-within:ring-2 focus-within:ring-violet">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none shrink-0 text-subtle">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder={labels.search}
            aria-label={labels.search}
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-medium outline-none placeholder:text-[#9A96B0] [&::-webkit-search-cancel-button]:appearance-none"
          />
          {find ? (
            <button type="button" aria-label={labels.clear} onClick={() => setFind("")} className="grid h-11 w-11 shrink-0 place-items-center text-subtle">
              <Icon name="close" size={18} strokeWidth={2} />
            </button>
          ) : null}
        </div>
      ) : null}

      <ListNotebook top={HEAD_GAP}>
        {picking ? (
          <div className="flex flex-col">
            {/* 빠른 고르기 칩 한 줄: 나도 같이(켜고 끈다) + 폴더 모두 선택. 정렬 칩은 고르는 동안 뺀다 */}
            <div role="group" aria-label={labels.folders} className="-mr-4 flex gap-2 overflow-x-auto py-3 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button type="button" aria-pressed={withMe} onClick={() => setWithMe(!withMe)} className="chip shrink-0 !pl-1.5 !pr-3.5 !text-[14px]">
                <Avatar config={meAvatar} size={24} label={labels.meName} decorative />
                {labels.withMe}
              </button>
              {filled.map((f) => {
                const ids = f.memberIds.filter((id) => byId.has(id));
                const all = ids.every((id) => picked.includes(id));
                return (
                  <button key={f.id} type="button" aria-pressed={all} aria-label={labels.pickFolder.replace("{name}", f.name)} onClick={() => toggleMany(ids, !all)} className="chip shrink-0 !pl-3 !pr-3.5 !text-[14px]">
                    <FolderMini color={f.color} size={18} />
                    {f.name}
                    <span className="text-[12.5px] opacity-70">{ids.length}</span>
                  </button>
                );
              })}
            </div>
            {searching && !found.length ? notFound : null}
            {/* 체크는 왼쪽 여백선 오른쪽 안(고리·여백선에 닿지 않게), 얼굴·이름은 그만큼 밀린다. 줄 어디를 눌러도 고른다. 고른 줄은 연보라 띠 */}
            <ul className={`flex flex-col ${found.length ? "" : "hidden"}`}>
              {found.map((r) => {
                const on = picked.includes(r.contactId);
                return (
                  <li key={r.contactId} className={`relative ${ROW_LINE} ${lazyRow}`}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={labels.pickOne.replace("{name}", r.tag ? `${r.name} ${r.tag}` : r.name)}
                      onClick={() => toggle(r.contactId)}
                      className={`-ml-6 -mr-4 flex min-h-14 w-[calc(100%+40px)] items-center gap-[11px] pl-[54px] pr-4 text-left transition-colors ${on ? "bg-violet/[0.07]" : ""}`}
                    >
                      <RowBody row={r} />
                    </button>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute left-0 top-1/2 z-[1] grid h-5 w-5 -translate-y-1/2 place-items-center rounded-md transition-colors ${
                        on ? "bg-violet text-white" : "border-[1.8px] border-edge-strong bg-white"
                      }`}
                    >
                      {on ? (
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : searching ? (
          found.length ? (
            <ul className="flex flex-col pt-1">
              {found.map((r) => (
                <li key={r.contactId} {...rowMenu.rowProps({ contactId: r.contactId, name: r.name })} className={`${ROW_MENU_CLASS} ${ROW_LINE} ${lazyRow}`}>
                  <Link href={`/people/${r.contactId}`} className="flex min-h-14 items-center gap-[11px]">
                    <RowBody row={r} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            notFound
          )
        ) : (
          <div onClickCapture={drag.onClickCapture}>
            {/* 아직 아무도 없으면 홈 빈 화면과 같은 두 가지로 시작한다 */}
            {emptyHint}
            {emptyHint ? <div aria-hidden="true" className={DIVIDER} /> : null}
            {sections.map((section, i) => (
              <div key={section.key ?? i}>
                {i > 0 ? <div aria-hidden="true" className={DIVIDER} /> : null}
                {section}
              </div>
            ))}
            {banner}
          </div>
        )}
      </ListNotebook>

      {/* 고른 사람을 폴더에 넣은 결과·오류(막대 위에 잠깐, 다음에 사람을 누르면 사라진다) */}
      {picking && putMsg ? (
        <div className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4" style={{ bottom: "calc(var(--nav-top) + 10px)" }}>
          <span role="status" className={`card pointer-events-auto px-4 py-2 text-[14px] font-semibold ${putMsg.error ? "text-red" : ""}`}>
            {putMsg.text}
          </span>
        </div>
      ) : null}
      {/* 한 명이라도 고르면 하단 메뉴(화면 틀에 있다)를 숨기고 같은 자리에 동작 막대가 들어선다: 지우기(빨간 알약) · 폴더에 넣기 · 메뉴 고르기(주). 아무도 안 골랐으면 하단 메뉴 그대로 */}
      {swapBar ? (
        <>
          <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-[29]" style={{ height: "calc(120px + var(--sab))", background: "linear-gradient(rgba(245,243,254,0), var(--color-bg) 58%)" }} />
          <div
            role="toolbar"
            aria-label={labels.pick}
            data-tabbar=""
            className="fixed z-30 flex h-[70px] items-center gap-2 rounded-[28px] bg-white px-3 shadow-nav"
            style={{ left: "max(12px, calc(50% - 204px))", right: "max(12px, calc(50% - 204px))", bottom: "var(--pb-tab)" }}
          >
            <button
              type="button"
              aria-label={labels.remove}
              aria-haspopup="dialog"
              onClick={() => setRemoveOpen(true)}
              className="flex h-[46px] w-14 shrink-0 items-center justify-center rounded-full bg-red-soft text-red transition-transform active:scale-[0.97]"
            >
              <Icon name="trash" size={22} strokeWidth={1.9} />
            </button>
            <button type="button" onClick={() => setPutOpen(true)} className="flex h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-violet-soft text-[15px] font-bold text-violet-ink transition-transform active:scale-[0.97]">
              <FolderMini color="mango" size={20} />
              {labels.put}
            </button>
            <Link href={planHref} className="flex h-[46px] min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-violet text-[15px] font-bold text-white transition-transform active:scale-[0.97]">
              {planLabel}
            </Link>
          </div>
        </>
      ) : null}
      {making ? <FolderSheet labels={sheet} onClose={() => setMaking(false)} /> : null}
      {rowMenu.node}
      {removeOpen ? (
        <Sheet
          id="people-remove-title"
          title={labels.removeTitle.replace("{n}", String(picked.length))}
          closeLabel={labels.clear}
          onClose={() => setRemoveOpen(false)}
          footer={
            <div className="grid grid-cols-2 gap-2">
              {/* 처음 포커스는 취소: 실수로 엔터를 쳐도 안 지워진다 */}
              <button type="button" autoFocus onClick={() => setRemoveOpen(false)} className="btn-soft">
                {labels.removeCancel}
              </button>
              <button type="button" disabled={removing} aria-busy={removing} onClick={removePicked} className="btn-soft !bg-red !text-white !shadow-none disabled:opacity-50 motion-safe:disabled:animate-pulse">
                {labels.removeConfirm}
              </button>
            </div>
          }
        >
          <p className="px-6 pb-3 pt-1 text-[15px] font-medium leading-[1.5]">{labels.removeBody.replace("{n}", String(picked.length))}</p>
        </Sheet>
      ) : null}
      {putOpen ? (
        <Sheet id="people-put-title" title={labels.put} closeLabel={labels.clear} onClose={() => setPutOpen(false)}>
          <ul className="flex flex-col px-6" style={{ paddingBottom: "max(var(--pb), 16px)" }}>
            {folders.map((f) => (
              <li key={f.id} className="border-t border-line first:border-t-0">
                <button type="button" onClick={() => putIn(f)} className="flex min-h-14 w-full items-center gap-3 text-left">
                  <FolderMini color={f.color} size={22} />
                  <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{f.name}</span>
                  <span className="text-[13px] font-bold text-subtle">{membersOf(f).length}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      ) : null}
      {drag.ghost}
    </>
  );
}
