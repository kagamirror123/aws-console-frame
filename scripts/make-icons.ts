// assets/icon.svg から拡張用の PNG を作り直す。描画は e2e で使う Chromium に任せる
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const svg = await readFile(new URL("../assets/icon.svg", import.meta.url), "utf8");
const browser = await chromium.launch();
for (const size of [16, 32, 48, 128]) {
  // ストアに出る 128px だけは、案内どおり絵を 96px にして、まわりを 16px ずつ空ける
  const margin = size === 128 ? 16 : 0;
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>body{margin:0}svg{display:block;box-sizing:border-box;width:${size}px;height:${size}px;padding:${margin}px}</style>${svg}`,
  );
  await page.screenshot({
    path: `extension/public/icon/${size}.png`,
    omitBackground: true,
  });
  await page.close();
}
await browser.close();
