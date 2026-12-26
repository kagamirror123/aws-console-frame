import { expect, test } from "vitest";
import { classify, defaultGroups, newGroup, parseWords, type Group } from "./groups";

const groups = defaultGroups("en");
const idOf = (name: string | null, alias: string | null = null, among: readonly Group[] = groups) =>
  classify(name, alias, among)?.group.id ?? null;
const add = (...words: string[]): Group[] => [...groups, { ...newGroup(groups), id: "x", words }];

test.each([
  ["shop-prod", "prod"],
  ["shop_production", "prod"],
  ["PRD shop", "prod"],
  ["shopProd", "prod"],
  ["shop-prod01", "prod"],
  ["MyPRODAccount", "prod"],
  ["DevOps-Prod", "prod"],
  ["shop-stg", "stg"],
  ["staging-shop", "stg"],
  ["shop-dev", "dev"],
  ["shop-sandbox", "dev"],
])("%s は %s と読む", (name, id) => {
  expect(idOf(name)).toBe(id);
});

test.each([
  ["shop-main", "区分の語が無い"],
  ["product-catalog", "prod で始まるだけの別の語"],
  ["DevOps", "職種の名前で、開発環境ではない"],
  ["device-hub", "dev で始まるだけの別の語"],
  ["shop-non-prod", "打ち消しが付く"],
  ["shop-nonprod", "打ち消しがつながっている"],
  ["shop-pre-prod", "本番の手前"],
  ["shopPreProduction", "本番の手前が大文字で始まる"],
  ["shop-prod-dev", "語が混ざる"],
  ["", "空"],
])("%s は判断しない（%s）", (name) => {
  expect(idOf(name)).toBeNull();
});

test("名前に手がかりが無いときだけ、エイリアスで決める", () => {
  expect(classify("Acme Shop", "acme-shop-prod", groups)).toMatchObject({
    group: { id: "prod" },
    from: "alias",
  });
  expect(classify("shop-stg", "shop-prod", groups)).toMatchObject({
    group: { id: "stg" },
    from: "name",
  });
  expect(idOf("shop-non-prod", "shop-prod")).toBeNull();
  expect(idOf("shop-nonprod", "shop-prod")).toBeNull();
  expect(idOf("shop-preprod", "shop-prod")).toBeNull();
  expect(idOf(null, "shop-prod")).toBe("prod");
  expect(idOf(null, null)).toBeNull();
});

test("足した語で決まる", () => {
  expect(idOf("shop-billing", null, add("billing"))).toBe("x");
  expect(idOf("MyDevOpsTools", null, add("DevOps"))).toBe("x");
  expect(idOf("shop-qa2", null, add("QA"))).toBe("x");
  expect(idOf("shop-billing-prod", null, add("billing"))).toBeNull();
});

test("長い語が、その中に含まれる短い語より優先される", () => {
  expect(idOf("shop-non-prod", null, add("non-prod"))).toBe("x");
  expect(idOf("shop-pre-prod", null, add("pre-prod"))).toBe("x");
  expect(idOf("shop-nonprod", null, add("nonprod"))).toBe("x");
  expect(idOf("shop-prod", null, add("non-prod"))).toBe("prod");
});

test("同じ語が2つの区分にあれば決めず、区分が無ければ何も決めない", () => {
  expect(idOf("shop-prod", null, add("prod"))).toBeNull();
  expect(idOf("shop-prod", null, [])).toBeNull();
});

test("語は空白と読点で区切り、重なりと空を除く", () => {
  expect(parseWords(" prod, prd、prod　 qa ")).toEqual(["prod", "prd", "qa"]);
  expect(parseWords("  ")).toEqual([]);
});

test("足した区分には、まだ使っていない色を選ぶ", () => {
  expect(newGroup(groups).color).toBe("yellow");
  expect(newGroup([])).toMatchObject({ color: "red", highlight: false, words: [] });
});
