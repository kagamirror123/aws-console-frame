import { expect, test } from "vitest";
import { widestGap } from "./dock";

test("フッターの項目のあいだで、いちばん広い空きを選ぶ", () => {
  const items = [
    { left: 940, right: 1240 },
    { left: 16, right: 92 },
    { left: 37, right: 92 },
    { left: 117, right: 357 },
    { left: 1270, right: 1490 },
  ];
  expect(widestGap(items, { left: 0, right: 1500 })).toEqual({ left: 357, right: 940 });
});

test("項目が無ければ端から端まで空いている", () => {
  expect(widestGap([], { left: 0, right: 800 })).toEqual({ left: 0, right: 800 });
});
