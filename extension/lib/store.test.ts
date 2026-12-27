import { expect, test } from "vitest";
import { defaultGroups } from "./groups";
import { parseLook, parseMemory, parseOverride } from "./store";

const ID = "111122223333";
const oregon = { code: "us-west-2", name: "オレゴン" };

test("正しい値はそのまま読む", () => {
  expect(parseOverride({ [`group:${ID}`]: "prod", [`region:${ID}`]: oregon }, ID)).toEqual({
    group: "prod",
    region: oregon,
  });
  expect(parseOverride({ [`region:${ID}`]: "off" }, ID)).toEqual({ region: "off" });
});

test("壊れた項目だけを自動に戻し、ほかの項目は生かす", () => {
  const broken = { code: "us-west-2", name: { ja: "オレゴン" } };
  expect(parseOverride({ [`group:${ID}`]: "prod", [`region:${ID}`]: broken }, ID)).toEqual({
    group: "prod",
  });
  expect(parseOverride({ [`group:${ID}`]: 3 }, ID)).toEqual({});
});

test("覚えたことが壊れていても、読める部分は残す", () => {
  expect(parseMemory({}, ID)).toEqual({ name: null, alias: null, visits: {} });
  expect(
    parseMemory(
      {
        [`name:${ID}`]: "shop-prod",
        [`alias:${ID}`]: 3,
        [`visit:${ID}:us-west-2`]: { name: "オレゴン", hours: [1, "2"] },
        [`visit:${ID}:us-east-1`]: { hours: 3 },
        "name:444455556666": "shop-dev",
        "visit:444455556666:eu-west-1": { name: "アイルランド", hours: [1] },
      },
      ID,
    ),
  ).toEqual({
    name: "shop-prod",
    alias: null,
    visits: { "us-west-2": { name: "オレゴン", hours: [1] } },
  });
});

test("見た目は、選んでいない項目と壊れた項目だけを既定にする", () => {
  expect(parseLook({ language: "fr" }).language).toBe("en");
  expect(parseLook({ position: "center" }).position).toBe("bottom-right");
  expect(parseLook({})).toEqual({
    language: "en",
    position: "bottom-right",
    groups: defaultGroups("en"),
  });
});

test("アカウントだけの見た目は、変えた項目だけを持ち、読めない項目は区分に従う", () => {
  const read = (look: unknown) => parseOverride({ [`look:${ID}`]: look }, ID);
  expect(read({ color: "pink" })).toEqual({ look: { color: "pink" } });
  expect(read({ marks: [] })).toEqual({ look: { marks: [] } });
  expect(read({ color: "gold", marks: ["glow", "frame"] })).toEqual({ look: { marks: ["glow"] } });
  for (const broken of [{}, { color: 3 }, "pink", null]) expect(read(broken)).toEqual({});
});

test("1.0.0 の区分は、目立たせていたものに当時の見せ方を引き継ぎ、足した語は捨てる", () => {
  const groups = [
    { id: "prod", name: null, color: "violet", highlight: true, words: ["prod", "live"] },
    { id: "a1", name: "請求", color: "blue", highlight: false, words: ["billing"] },
  ];
  const marksOf = (sync: Record<string, unknown>) =>
    parseLook(sync).groups.map(({ marks }) => marks);
  expect(parseLook({ language: "ja", groups }).groups).toEqual([
    { id: "prod", name: "本番", color: "violet", marks: ["corners", "header"] },
    { id: "a1", name: "請求", color: "blue", marks: [] },
  ]);
  expect(
    marksOf({ groups, "mark:corners": false, "mark:glow": true, "mark:header": "on" }),
  ).toEqual([["glow", "header"], []]);
  // 区分には触れず、見せ方だけを選んでいた人
  expect(marksOf({ "mark:corners": false, "mark:watermark": true })).toEqual([
    ["header", "watermark"],
    [],
    [],
  ]);
  // 新しい形で保存したあとは、残っている古い見せ方を見ない
  expect(marksOf({ groups: defaultGroups("en"), "mark:corners": false })[0]).toEqual([
    "corners",
    "header",
  ]);
});

test("名前を変えていない最初の区分だけ、言語に合わせた名前になる", () => {
  const [prod, stg] = defaultGroups("en");
  const names = (language: string) =>
    parseLook({
      language,
      groups: [
        { ...prod, name: null },
        { ...stg, name: "Rehearsal" },
      ],
    }).groups.map(({ name }) => name);
  expect(names("en")).toEqual(["Production", "Rehearsal"]);
  expect(names("ja")).toEqual(["本番", "Rehearsal"]);
  expect(parseLook({ groups: [{ ...prod, id: "x", name: null }] }).groups).toHaveLength(3);
});

test("区分の一覧は、1つでも読めなければ最初に戻し、本番を黙って落とさない", () => {
  const billing = {
    id: "a1",
    name: "請求",
    color: "blue",
    marks: ["glow"],
  };
  const read = (groups: unknown) => parseLook({ groups }).groups;
  expect(read([billing])).toEqual([billing]);
  expect(read([])).toEqual([]);
  expect(read([{ ...billing, marks: ["glow", "frame", 3] }])).toEqual([billing]);
  for (const broken of [{ color: "gold" }, { name: null }, { marks: "glow" }, { marks: undefined }])
    expect(read([billing, { ...billing, ...broken }])).toEqual(defaultGroups("en"));
  expect(read({ prod: billing })).toEqual(defaultGroups("en"));
});
