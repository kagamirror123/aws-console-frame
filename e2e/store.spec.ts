// ストアと README に載せる画像を作る。合否は判定しない。`task store` で assets/store に出す。
// アカウントの名前と番号は、すべて架空のもの
import { mkdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { FakePage, Lang } from "./fake-console";
import { expect, test, usesOregon, type Harness } from "./harness";
import { image, labels, looks, production, promo, region, tabs, type Capture } from "./store-art";

test.skip(process.env["STORE"] === undefined, "task store のときだけ作る");
test.use({ scale: 3 });

const TITLE = { en: "Functions | Lambda", ja: "関数 | Lambda" };

const CONFIRM = {
  en: [
    "Delete 3 functions?",
    "order-api, order-worker and stock-sync will be deleted permanently.",
    "Cancel",
    "Delete",
  ],
  ja: [
    "3個の関数を削除しますか？",
    "order-api、order-worker、stock-sync を完全に削除します。",
    "キャンセル",
    "削除",
  ],
};
const EMPTY = {
  en: ["Functions (0)", "There is no data to display."],
  ja: ["関数 (0)", "表示するデータがありません。"],
};

const dialog = ([title, text, cancel, ok]: readonly string[]) =>
  `<div class="ask"><h1>${title}</h1><p>${text}</p><div class="actions"><button>${cancel}</button><button>${ok}</button></div></div>`;
const empty = ([title, text]: readonly string[]) => `<h1>${title}</h1><p class="empty">${text}</p>`;

interface View extends FakePage {
  width: number;
  height: number;
}

async function capture(console: Harness, lang: Lang, { width, height, ...options }: View) {
  const tab = await console.context.newPage();
  await tab.setViewportSize({ width, height });
  await console.open({ lang, ...options }, tab);
  await expect(tab.locator("button.tag")).toContainText(String(options.accountName));
  const badge = tab.locator('link[href*="aws-console-frame-badge"]');
  await expect(badge).toBeAttached();
  // 札が置き場所へ動き終わるのを待つ
  await tab.waitForTimeout(600);
  const shot: Capture = {
    src: image(await tab.screenshot()),
    width,
    icon: (await badge.getAttribute("href")) ?? "",
    title: TITLE[lang],
  };
  return { tab, shot };
}

async function draw(page: Page, html: string, path: string, width = 1280, height = 800) {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path });
}

for (const lang of ["en", "ja"] as const) {
  const out = `assets/store/${lang}`;
  test.describe(lang, () => {
    test.use({ language: lang });
    test.beforeAll(() => mkdirSync(out, { recursive: true }));

    test("1 本番", async ({ console, page }) => {
      const view = { width: 500, height: 364, shortFooter: true, main: dialog(CONFIRM[lang]) };
      const dev = await capture(console, lang, {
        ...view,
        accountId: "444455556666",
        accountName: "shop-dev",
      });
      const prod = await capture(console, lang, { ...view, accountName: "shop-prod" });
      await draw(page, production(lang, dev.shot, prod.shot), `${out}/1-production.png`);
    });

    test("2 リージョン", async ({ console, page }) => {
      await console.seed(
        "local",
        usesOregon("shop-dev", lang === "en" ? "Oregon" : "オレゴン", "444455556666"),
      );
      const { tab, shot } = await capture(console, lang, {
        width: 1000,
        height: 470,
        accountId: "444455556666",
        accountName: "shop-dev",
        region: "ap-northeast-1",
        main: empty(EMPTY[lang]),
      });
      const tag = image(await tab.locator("button.tag").screenshot());
      await draw(page, region(lang, shot, { src: tag, width: 0 }), `${out}/2-region.png`);
    });

    test("3 タブ", async ({ console, page }) => {
      const icons: string[] = [];
      for (const name of ["dev", "stg", "dev", "dev", "prod", "stg", "dev"]) {
        const { tab, shot } = await capture(console, lang, {
          width: 900,
          height: 500,
          accountName: `shop-${name}`,
        });
        icons.push(shot.icon);
        await tab.close();
      }
      await draw(page, tabs(lang, icons), `${out}/3-tabs.png`);
    });

    test("4 見せ方", async ({ console, page }) => {
      const shots = [];
      for (const [mark, color] of [
        ["corners", "red"],
        ["glow", "violet"],
        ["header", "blue"],
        ["watermark", "pink"],
      ] as const) {
        const name = lang === "ja" ? "本番" : "Production";
        await console.seed("sync", {
          groups: [{ id: "prod", name, color, marks: [mark] }],
        });
        const { tab, shot } = await capture(console, lang, {
          width: 560,
          height: 196,
          shortFooter: true,
          accountName: "shop-prod",
        });
        shots.push(shot);
        await tab.close();
      }
      await draw(page, looks(lang, shots), `${out}/4-styles.png`);
    });

    test("5 区分", async ({ console, page }) => {
      const names =
        lang === "ja"
          ? ["本番", "お客様のデモ", "共通基盤", "開発", "個人の検証"]
          : ["Production", "Customer demo", "Shared", "Development", "Playground"];
      const groups = [
        ["prod", "red", "corners", "header"],
        ["a1", "violet", "corners"],
        ["a2", "blue"],
        ["dev", "green"],
        ["a3", "pink"],
      ] as const;
      await console.seed("sync", {
        groups: groups.map(([id, color, ...marks], index) => ({
          id,
          name: names[index],
          color,
          marks,
        })),
      });
      // 名前から決まる -dev は表に出ず、同じ名前の shop と shop-pay が本番らしいものになる
      const accounts = ["shop", "shop-pay", "Shop Billing", "shop-demo", "shop-lab"];
      await console.seed(
        "local",
        Object.fromEntries(
          [...accounts, "shop-dev", "shop-pay-dev"].map((name, index) => [
            `name:11112222000${index + 1}`,
            name,
          ]),
        ),
      );
      const tab = await console.context.newPage();
      await tab.setViewportSize({ width: 1036, height: 1000 });
      await tab.goto(console.optionsUrl);
      const table = tab.locator(".sort");
      for (const [account, column] of [
        ["Shop Billing", 2],
        ["shop-demo", 1],
        ["shop-lab", 4],
      ] as const) {
        const cell = table.getByRole("row", { name: account }).getByRole("radio").nth(column);
        await cell.click();
        await expect(cell).toBeChecked();
      }
      await tab.mouse.move(0, 0);
      // 台紙が枠になるので、画面の枠は二重にしない
      await table.evaluate((element) => {
        element.style.border = "none";
        element.style.borderRadius = "0";
      });
      const src = image(await table.screenshot());
      await draw(page, labels(lang, { src, width: 0 }), `${out}/5-labels.png`);
    });
  });
}

test("宣伝用のタイル", async ({ page }) => {
  mkdirSync("assets/store", { recursive: true });
  await draw(page, promo(440, 280), "assets/store/promo-440x280.png", 440, 280);
  await draw(page, promo(1400, 560), "assets/store/promo-1400x560.png", 1400, 560);
});
