// いつものリージョンを、使い方から覚える

/** 1つのリージョンを見ていた時間帯（エポックからの時間数）と、その表示名 */
export interface RegionVisit {
  name: string;
  hours: number[];
}

export type RegionVisits = Record<string, RegionVisit>;

export interface Region {
  code: string;
  /** コンソールに出ている名前（表示言語どおり） */
  name: string;
}

/** 直近のこの数だけを見る。古い習慣はここから落ちて忘れる */
const WINDOW = 20;
/** これより少ないうちは「いつもの」と言わない */
const MIN_HOURS = 3;
/** 直近のうち、この割合を占めていれば「いつもの」とみなす。2つを行き来する人には出ない */
const MIN_SHARE = 2 / 3;

export function hourOf(epochMs: number): number {
  return Math.floor(epochMs / 3_600_000);
}

/**
 * 1時間の枠で数える。続けて何枚もタブを開いても1回にしかならず、
 * 複数のタブが同じリージョンを同時に書いても結果が変わらない
 */
export function addHour(hours: readonly number[], hour: number): number[] {
  return [...new Set(hours).add(hour)].toSorted((x, y) => x - y).slice(-WINDOW);
}

/** 新しい順に、直近の枠のぶんだけ */
function recentVisits(visits: RegionVisits): { code: string; hour: number }[] {
  return Object.entries(visits)
    .flatMap(([code, { hours }]) => hours.map((hour) => ({ code, hour })))
    .toSorted((x, y) => y.hour - x.hour)
    .slice(0, WINDOW);
}

/** 直近に使ったリージョンを、よく使う順に。同じ回数ならコードの順で、並びを固定する */
export function recentRegions(visits: RegionVisits): Region[] {
  const counts = new Map<string, number>();
  for (const { code } of recentVisits(visits)) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts]
    .toSorted(([x, m], [y, n]) => n - m || x.localeCompare(y))
    .map(([code]) => ({ code, name: visits[code]?.name ?? code }));
}

export function usualRegion(visits: RegionVisits): Region | null {
  const [top] = recentRegions(visits);
  if (top === undefined) return null;
  const recent = recentVisits(visits);
  const count = recent.filter(({ code }) => code === top.code).length;
  return count >= MIN_HOURS && count / recent.length >= MIN_SHARE ? top : null;
}
