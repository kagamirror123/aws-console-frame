// 見た目を人と AI が確かめるための撮影。合否は判定しない。`task shots` で .output/shots に出す
import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, only, test, usesOregon } from "./harness";

const OUT = ".output/shots";

/** 名前と色を変え、足した区分 */
const CUSTOM = [
  { id: "prod", name: "お客様環境", color: "violet", highlight: true, words: ["prod", "customer"] },
  { id: "stg", name: "リハーサル", color: "orange", highlight: false, words: ["stg"] },
  { id: "dev", name: "開発", color: "green", highlight: false, words: ["dev", "test"] },
  { id: "a1", name: "共通基盤", color: "blue", highlight: false, words: ["billing", "main"] },
  { id: "a2", name: "個人の検証用", color: "teal", highlight: false, words: ["sandbox"] },
];
const prodIn = (color: string) => [
  { id: "prod", name: "本番", color, highlight: true, words: ["prod"] },
];

/** 名前とアイコンが出そろい、札が置かれるまで待つ */
async function settle(page: Page, text: string) {
  await expect(page.locator("button.tag")).toContainText(text);
  await expect(page.locator('link[href*="aws-console-frame-badge"]')).toBeAttached();
}

test.skip(process.env["SHOTS"] === undefined, "task shots のときだけ撮る");
test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

for (const dark of [true, false]) {
  const theme = dark ? "dark" : "light";
  for (const env of ["prod", "stg", "dev", "main"]) {
    test(`${env} ${theme}`, async ({ console }) => {
      const page = await console.open({ accountName: `shop-${env}`, dark });
      await settle(page, `shop-${env}`);
      await page.screenshot({ path: `${OUT}/${env}-${theme}.png` });
    });
  }
  test(`リージョン違いと付け替え ${theme}`, async ({ console }) => {
    await console.seed("local", usesOregon("shop-prod"));
    const page = await console.open({ region: "ap-northeast-1", dark });
    await settle(page, "今は東京");
    await page.screenshot({ path: `${OUT}/region-${theme}.png` });
    await page.locator("button.tag").click();
    await expect(page.locator("#panel")).toBeVisible();
    await page.screenshot({ path: `${OUT}/panel-${theme}.png` });
  });
  test(`設定画面 ${theme}`, async ({ console }) => {
    await console.seed("local", {
      ...usesOregon("shop-prod"),
      "name:444455556666": "shop-dev",
      "name:777788889999": "shop-main",
      "name:222233334444": "shop-stg",
      "name:555566667777": "shop-payment-gateway-integration-prod",
    });
    const page = await console.context.newPage();
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(console.optionsUrl);
    await expect(page.getByRole("rowheader", { name: "shop-prod" })).toBeVisible();
    await page.screenshot({ path: `${OUT}/options-${theme}.png`, fullPage: true });
    await console.seed("sync", {
      ...only("glow", "header", "watermark"),
      groups: CUSTOM,
      position: "top-center",
    });
    await expect(page.getByRole("checkbox", { name: "縁の光" })).toBeChecked();
    await page.getByRole("combobox", { name: /^shop-prod .*区分$/ }).click();
    await page.screenshot({ path: `${OUT}/options-custom-${theme}.png`, fullPage: true });
    await page.setViewportSize({ width: 520, height: 900 });
    await page.keyboard.press("Escape");
    // 幅を変えた直後に撮ると、前の幅の絵が混ざる
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/options-narrow-${theme}.png`, fullPage: true });
  });
}
for (const [name, look] of Object.entries({
  corners: { ...only("corners") },
  glow: { ...only("glow") },
  header: { ...only("header") },
  watermark: { ...only("watermark") },
  island: { ...only(), position: "top-center" },
  blue: { groups: prodIn("blue") },
  yellow: {
    ...only("glow", "header"),
    groups: prodIn("yellow"),
  },
  all: { ...only("corners", "glow", "header", "watermark"), position: "top-center" },
})) {
  for (const dark of [true, false]) {
    test(`見せ方 ${name} ${dark ? "dark" : "light"}`, async ({ console }) => {
      await console.seed("sync", look);
      const page = await console.open({ dark });
      await settle(page, "shop-prod");
      await page.screenshot({ path: `${OUT}/look-${name}-${dark ? "dark" : "light"}.png` });
    });
  }
}
test.describe("英語", () => {
  test.use({ language: "en" });
  test("英語の付け替えと設定画面", async ({ console }) => {
    await console.seed("local", usesOregon("shop-prod"));
    const page = await console.open();
    await page.locator("button.tag").click();
    await page.screenshot({ path: `${OUT}/panel-en.png` });
    await page.goto(console.optionsUrl);
    await expect(page.getByRole("rowheader", { name: "shop-prod" })).toBeVisible();
    await page.screenshot({ path: `${OUT}/options-en.png`, fullPage: true });
  });
});
test("狭い画面", async ({ console }) => {
  const page = await console.open({ dark: true });
  await page.setViewportSize({ width: 720, height: 600 });
  await settle(page, "shop-prod");
  await page.screenshot({ path: `${OUT}/narrow.png` });
});
