// 画面から読んだ事実と、覚えていること・付け替えから、見せるものを1か所で決める
import type { Color } from "./colors";
import { classify, likelyProduction, type Group, type Verdict } from "./groups";
import type { Mark } from "./marks";
import { recentRegions, usualRegion, type Region, type RegionVisits } from "./region";

/** アカウントだけの見た目。変えた項目だけを持ち、残りは区分に従う */
export interface AccountLook {
  color?: Color;
  marks?: readonly Mark[];
}

/** 使う人が付け替えた内容。項目が無ければ「自動」 */
export interface Override {
  /** 区分の id。消された区分を指していれば「自動」とみなす */
  group?: string;
  /** リージョンのコード。off は知らせない */
  region?: Region | "off";
  look?: AccountLook;
}

/** 使っているうちに覚えたこと */
export interface Memory {
  /** 前に見たアカウント名。次に開いたとき、ヘッダーの描画を待たずに枠を出すために使う */
  name: string | null;
  /** 名前が分からないときは名前の代わりにし、名前から区分が決まらないときは手がかりにする */
  alias: string | null;
  visits: RegionVisits;
}

/** 今見ているリージョン。global はリージョンを選ばない画面、null はまだ読めていない */
export type CurrentRegion = Region | "global" | null;

export interface View {
  accountId: string;
  /** 名前が分からなければエイリアス、それも無ければ番号 */
  label: string;
  alias: string | null;
  /** 付け替えを反映した区分。null は決まっていない */
  group: Group | null;
  /** 実際に出す色と印。区分の決まっていないアカウントは、いつも灰色で印を付けない */
  color: Color | null;
  marks: readonly Mark[];
  auto: Verdict;
  autoRegion: Region | null;
  /** いつもと違うリージョンにいるときだけ入る */
  mismatch: { current: Region; usual: Region } | null;
}

export function resolveView(
  accountId: string,
  current: CurrentRegion,
  memory: Memory,
  override: Override,
  groups: readonly Group[],
): View {
  const auto = classify(memory.name, memory.alias, groups);
  const group = groups.find(({ id }) => id === override.group) ?? auto?.group ?? null;
  const autoRegion = usualRegion(memory.visits);
  const usual = override.region ?? autoRegion;
  const mismatch =
    usual !== null &&
    usual !== "off" &&
    current !== null &&
    current !== "global" &&
    current.code !== usual.code
      ? { current, usual }
      : null;

  return {
    accountId,
    label: memory.name ?? memory.alias ?? accountId,
    alias: memory.alias,
    group,
    color: group && (override.look?.color ?? group.color),
    marks: group ? (override.look?.marks ?? group.marks) : [],
    auto,
    autoRegion,
    mismatch,
  };
}

export interface KnownAccount {
  accountId: string;
  memory: Memory;
  override: Override;
}

export interface Row extends KnownAccount {
  view: View;
}

/** 知っているアカウントを、名前の順に */
export function resolveAll(accounts: readonly KnownAccount[], groups: readonly Group[]): Row[] {
  return accounts
    .map((account) => ({
      ...account,
      view: resolveView(account.accountId, null, account.memory, account.override, groups),
    }))
    .toSorted(
      (a, b) => a.view.label.localeCompare(b.view.label) || a.accountId.localeCompare(b.accountId),
    );
}

/**
 * 「まだ分けていない」表に並べるアカウント。分けた行もその場に残し、押した丸の位置が動かないようにする。
 * 新しく加わるものは後ろに、本番らしいものから並べる。全部に区分が付いたら空にする
 */
export function nextQueue(queue: readonly string[], rows: readonly Row[]): string[] {
  const unsorted = rows.filter(({ view }) => view.group === null).map(({ accountId }) => accountId);
  if (unsorted.length === 0) return [];
  const likely = likelyProduction(rows.map(({ view }) => view));
  const known = new Set(rows.map(({ accountId }) => accountId));
  const kept = queue.filter((accountId) => known.has(accountId));
  const added = unsorted.filter((accountId) => !kept.includes(accountId));
  return [
    ...kept,
    ...added.filter((accountId) => likely.has(accountId)),
    ...added.filter((accountId) => !likely.has(accountId)),
  ];
}

/**
 * 付け替えの選択肢に出すリージョン。
 * 選んだものを先頭へ動かすと、矢印キーで選ぶたびに並びが変わって先へ進めなくなるので、並びは変えない
 */
export function regionChoices(
  current: CurrentRegion,
  memory: Memory,
  override: Override,
  /** ほかのアカウントで使っているリージョン。まだ開いていないアカウントでも選べるようにする */
  others: readonly Region[] = [],
): Region[] {
  const recent = recentRegions(memory.visits);
  const known = new Set(recent.map(({ code }) => code));
  const extra = [current, override.region, ...others]
    .filter((region) => typeof region === "object" && region !== null)
    .filter(({ code }) => !known.has(code) && known.add(code))
    .toSorted((a, b) => a.code.localeCompare(b.code));
  return [...recent, ...extra];
}
