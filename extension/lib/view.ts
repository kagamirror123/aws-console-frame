// 画面から読んだ事実と、覚えていること・付け替えから、見せるものを1か所で決める
import { classify, type Group, type Verdict } from "./groups";
import { recentRegions, usualRegion, type Region, type RegionVisits } from "./region";

/** 使う人が付け替えた内容。項目が無ければ「自動」 */
export interface Override {
  /** 区分の id。消された区分を指していれば「自動」とみなす */
  group?: string;
  /** リージョンのコード。off は知らせない */
  region?: Region | "off";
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
  /** 付け替えを反映した区分。null は決まっていない。目立たせない */
  group: Group | null;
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
  const chosen = groups.find(({ id }) => id === override.group);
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
    group: chosen ?? auto?.group ?? null,
    auto,
    autoRegion,
    mismatch,
  };
}

/**
 * 付け替えの選択肢に出すリージョン。
 * 選んだものを先頭へ動かすと、矢印キーで選ぶたびに並びが変わって先へ進めなくなるので、並びは変えない
 */
export function regionChoices(
  current: CurrentRegion,
  memory: Memory,
  override: Override,
): Region[] {
  const recent = recentRegions(memory.visits);
  const known = new Set(recent.map(({ code }) => code));
  const extra = [current, override.region]
    .filter((region) => typeof region === "object" && region !== null)
    .filter(({ code }) => !known.has(code) && known.add(code))
    .toSorted((a, b) => a.code.localeCompare(b.code));
  return [...recent, ...extra];
}
