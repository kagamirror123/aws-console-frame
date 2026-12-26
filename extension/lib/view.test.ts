import { expect, test } from "vitest";
import { defaultGroups } from "./groups";
import { regionChoices, resolveView, type Memory } from "./view";

const groups = defaultGroups("en");

const oregon = { code: "us-west-2", name: "オレゴン" };
const tokyo = { code: "ap-northeast-1", name: "東京" };
const ID = "111122223333";
const known = (name: string | null, alias: string | null = null): Memory => ({
  name,
  alias,
  visits: {},
});
const usesOregon: Memory = {
  ...known("shop-prod"),
  visits: { "us-west-2": { name: "オレゴン", hours: [1, 2, 3] } },
};

test("付け替えが、名前からの判断より優先される", () => {
  const view = resolveView(ID, null, known("shop-prod"), { group: "dev" }, groups);
  expect(view).toMatchObject({ group: { id: "dev" }, auto: { group: { id: "prod" } } });
});

test("付け替えた先の区分が消されていたら、自動に戻る", () => {
  const view = resolveView(ID, null, known("shop-prod"), { group: "gone" }, groups);
  expect(view.group?.id).toBe("prod");
});

test("名前が分からなければエイリアスを、それも無ければ番号を出す", () => {
  const label = (memory: Memory) => resolveView(ID, null, memory, {}, groups).label;
  expect(label(known("shop-stg", "shop-prod"))).toBe("shop-stg");
  expect(label(known(null, "shop-prod"))).toBe("shop-prod");
  expect(label(known(null))).toBe(ID);
});

test("いつもと違うリージョンのときだけ知らせる", () => {
  const mismatch = (current: Parameters<typeof resolveView>[1], memory = usesOregon) =>
    resolveView(ID, current, memory, {}, groups).mismatch;
  expect(mismatch(tokyo)).toEqual({ current: tokyo, usual: oregon });
  expect(mismatch(oregon)).toBeNull();
  expect(mismatch("global")).toBeNull();
  expect(mismatch(null)).toBeNull();
  expect(mismatch(tokyo, known("shop-prod"))).toBeNull();
});

test("リージョンの付け替えと、知らせない設定", () => {
  const mismatch = (region: typeof tokyo | "off", current: typeof tokyo) =>
    resolveView(ID, current, usesOregon, { region }, groups).mismatch;
  expect(mismatch(tokyo, tokyo)).toBeNull();
  expect(mismatch(tokyo, oregon)).toEqual({ current: oregon, usual: tokyo });
  expect(mismatch("off", tokyo)).toBeNull();
});

test("リージョンの選択肢の並びは、どれを選んでも変わらない", () => {
  const codes = (region?: typeof tokyo) =>
    regionChoices(tokyo, usesOregon, region ? { region } : {}).map(({ code }) => code);
  expect(codes()).toEqual(["us-west-2", "ap-northeast-1"]);
  expect(codes(oregon)).toEqual(codes());
  expect(codes(tokyo)).toEqual(codes());
});
