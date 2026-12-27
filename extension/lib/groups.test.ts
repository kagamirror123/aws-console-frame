import { expect, test } from "vitest";
import { classify, defaultGroups, likelyProduction, newGroup, type Group } from "./groups";

const groups = defaultGroups("en");
const idOf = (name: string | null, alias: string | null = null, among: readonly Group[] = groups) =>
  classify(name, alias, among)?.group.id ?? null;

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

test("語は最初の3区分の id に付き、名前を変えても続き、区分を消せば効かない", () => {
  const [prod, stg] = groups as [Group, Group];
  expect(idOf("shop-prod", null, [{ ...prod, name: "お客様環境" }])).toBe("prod");
  expect(idOf("shop-dev", null, [prod, stg])).toBeNull();
  expect(idOf("shop-prod", null, [])).toBeNull();
  // 足した区分は、名前が語と同じでも、自動では入らない
  expect(idOf("shop-qa", null, [...groups, { ...newGroup(groups), name: "qa" }])).toBeNull();
});

const likely = (...labels: string[]) => {
  const accounts = labels.map((label) => ({
    accountId: label,
    label,
    group: classify(label, null, groups)?.group ?? null,
  }));
  return [...likelyProduction(accounts)];
};

test("同じ名前に -dev や -stg を足したものがあれば、本番らしいとみなす", () => {
  expect(likely("shop-pay", "shop-pay-dev", "shop-mail", "shop-mail-stg")).toEqual([
    "shop-pay",
    "shop-mail",
  ]);
  expect(likely("SHOP", "shop-dev2", "shop_data", "shop-data-sandbox")).toEqual([
    "SHOP",
    "shop_data",
  ]);
  expect(likely("ShopPay", "shop-pay-dev")).toEqual(["ShopPay"]);
});

test("本番らしいとは限らないものは、候補にしない", () => {
  expect(likely("shop-billing", "shop-dev")).toEqual([]);
  // 決まっているもの、名前が本番でないと言っているもの、番号だけが違うもの
  expect(likely("shop-prod", "shop-prod-dev", "shop-dev")).toEqual([]);
  expect(likely("shop-nonprod", "shop-nonprod-dev")).toEqual([]);
  expect(likely("shop1", "shop2-dev")).toEqual([]);
  const [, , dev] = groups;
  expect(
    likelyProduction([
      { accountId: "1", label: "shop", group: dev ?? null },
      { accountId: "2", label: "shop-dev", group: dev ?? null },
    ]),
  ).toEqual(new Set());
});

test("足した区分には、まだ使っていない色を選ぶ", () => {
  expect(newGroup(groups).color).toBe("yellow");
  expect(newGroup([])).toMatchObject({ color: "red", marks: [] });
});
