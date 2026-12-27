// 見た目を人と AI が確かめるための撮影。合否は判定しない。`task shots` で .output/shots に出す
import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { Color } from "../extension/lib/colors";
import type { Mark } from "../extension/lib/marks";
import { ACCOUNTS, imported, PORTAL } from "./fake-portal";
import { expect, only, test, usesOregon } from "./harness";

const OUT = ".output/shots";

const group = (id: string, name: string | null, color: Color, ...marks: Mark[]) => ({
  id,
  name,
  color,
  marks,
});
const prodIn = (color: Color, ...marks: Mark[]) => [group("prod", "本番", color, ...marks)];

/** 名前と色を変え、足した区分 */
const FOUR = [
  group("prod", "本番", "red", "corners", "header"),
  group("a1", "管理", "violet", "corners"),
  group("stg", "stg", "orange"),
  group("dev", "開発", "green"),
];
const EIGHT = [
  group("prod", "お客様環境", "violet", "glow", "header", "watermark"),
  group("a1", "お客様のデモ環境", "pink", "corners"),
  group("a2", "共通基盤", "blue", "header"),
  group("a3", "請求と監査", "yellow"),
  group("stg", "リハーサル", "orange"),
  group("dev", "開発", "green"),
  group("a4", "個人の検証用", "teal"),
  group("a5", "そのほか", "red"),
];

/** 残りの10個を分けた状態。shop-pay だけは、リージョンと見た目を変えてある */
const SORTED = {
  ...Object.fromEntries(
    ACCOUNTS.slice(0, 10).map(({ accountId }, i) => [
      `group:${accountId}`,
      i < 5 ? "prod" : i < 9 ? "a1" : "dev",
    ]),
  ),
  [`region:${ACCOUNTS[1]?.accountId}`]: { code: "ap-northeast-1", name: "東京" },
  [`look:${ACCOUNTS[1]?.accountId}`]: { color: "pink" },
};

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
    const page = await console.context.newPage();
    await page.emulateMedia({ colorScheme: theme });
    /** 幅を変えた直後に撮ると、前の幅の絵が混ざる */
    const shoot = async (name: string) => {
      for (const width of [480, 1036]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}/${name}-${width}-${theme}.png`, fullPage: true });
      }
    };
    await page.goto(console.optionsUrl);
    await expect(page.getByRole("button", { name: "区分を足す" })).toBeVisible();
    await shoot("options-empty");
    await console.seed("local", {
      ...imported(),
      [`portal:${PORTAL}`]: `${PORTAL}/start/`,
      "visit:111122220002:us-west-2": { name: "オレゴン", hours: [1, 2, 3] },
    });
    await expect(page.getByRole("table")).toBeVisible();
    await page.getByRole("radio", { name: /^Shop Billing .*検証$/ }).click();
    await shoot("options-sort-3");
    await console.seed("sync", { groups: FOUR });
    await expect(page.getByRole("columnheader", { name: "管理" })).toBeVisible();
    await shoot("options-sort-4");
    await console.seed("sync", { groups: EIGHT });
    await expect(page.getByRole("columnheader", { name: "共通基盤" })).toBeVisible();
    await shoot("options-sort-8");
    await console.seed("sync", { ...SORTED, groups: FOUR });
    await expect(page.getByRole("table")).toBeHidden();
    await shoot("options-sorted");
    await page.getByRole("button", { name: /^管理/ }).click();
    await shoot("options-group");
    await page.getByRole("button", { name: /^shop-pay 1111/ }).click();
    await shoot("options-account");
  });
  test(`ポータルの知らせ ${theme}`, async ({ console }) => {
    const page = await console.openPortal({ dark });
    await console.clickIcon(page);
    await expect(page.getByRole("status")).toBeVisible();
    await page.screenshot({ path: `${OUT}/portal-${theme}.png` });
    await console.openPortal({ accounts: [], dark }, page);
    await console.clickIcon(page);
    await expect(page.getByRole("status")).toBeVisible();
    await page.screenshot({ path: `${OUT}/portal-none-${theme}.png` });
  });
}
for (const [name, look] of Object.entries({
  corners: { ...only("corners") },
  glow: { ...only("glow") },
  header: { ...only("header") },
  watermark: { ...only("watermark") },
  island: { ...only(), position: "top-center" },
  blue: { groups: prodIn("blue", "corners", "header") },
  yellow: { groups: prodIn("yellow", "glow", "header") },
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
    await console.seed("local", { ...imported(), [`portal:${PORTAL}`]: `${PORTAL}/start/` });
    await page.goto(console.optionsUrl);
    for (const width of [1036, 480]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${OUT}/options-sort-en-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 1036, height: 900 });
    await console.seed("sync", {
      ...SORTED,
      groups: [
        group("prod", null, "red", "corners", "header"),
        group("a1", "Shared", "violet", "corners"),
        group("stg", null, "orange"),
        group("dev", null, "green"),
      ],
    });
    await page.getByRole("button", { name: /^shop-pay 1111/ }).click();
    await page.screenshot({ path: `${OUT}/options-account-en.png`, fullPage: true });
    await console.openPortal({ lang: "en" }, page);
    await console.clickIcon(page);
    await expect(page.getByRole("status")).toBeVisible();
    await page.screenshot({ path: `${OUT}/portal-en.png` });
  });
});
test("狭い画面", async ({ console }) => {
  const page = await console.open({ dark: true });
  await page.setViewportSize({ width: 720, height: 600 });
  await settle(page, "shop-prod");
  await page.screenshot({ path: `${OUT}/narrow.png` });
});
