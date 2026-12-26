import { expect, test } from "vitest";
import { addHour, recentRegions, usualRegion, type Region, type RegionVisits } from "./region";

const oregon: Region = { code: "us-west-2", name: "オレゴン" };
const tokyo: Region = { code: "ap-northeast-1", name: "東京" };

/** 1時間に1回ずつ、渡した順に開いたことにする */
function visit(...regions: Region[]): RegionVisits {
  const visits: RegionVisits = {};
  for (const [hour, { code, name }] of regions.entries()) {
    visits[code] = { name, hours: addHour(visits[code]?.hours ?? [], hour) };
  }
  return visits;
}
const times = (region: Region, n: number) => Array.from({ length: n }, () => region);

test("3つの時間帯で開くと、いつものリージョンになる", () => {
  expect(usualRegion(visit(oregon, oregon))).toBeNull();
  expect(usualRegion(visit(oregon, oregon, oregon))).toEqual(oregon);
});

test("同じ時間帯に何度開いても1回と数える", () => {
  expect(addHour(addHour([4], 5), 5)).toEqual([4, 5]);
});

test("たまに別のリージョンを見ても変わらない", () => {
  expect(usualRegion(visit(...times(oregon, 8), tokyo, tokyo))).toEqual(oregon);
});

test("2つを同じくらい使う人には、いつものリージョンを決めない", () => {
  expect(usualRegion(visit(...times(oregon, 5), ...times(tokyo, 5)))).toBeNull();
});

test("使うリージョンを移すと、覚え直す", () => {
  expect(usualRegion(visit(...times(oregon, 20), ...times(tokyo, 14)))).toEqual(tokyo);
});

test("直近に入らない古い訪問は、選択肢からも消える", () => {
  expect(recentRegions(visit(tokyo, ...times(oregon, 20)))).toEqual([oregon]);
});
