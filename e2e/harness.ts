/// <reference types="chrome" />
import { resolve } from "node:path";
import {
  chromium,
  test as base,
  type BrowserContext,
  type Page,
  type Worker,
} from "@playwright/test";
import { MARKS, type Mark } from "../extension/lib/marks";
import { fakeConsole, SERVICE_ICON, type FakePage, type Lang } from "./fake-console";

const BUILD = resolve(".output/chrome-mv3");
const HOUR = Math.floor(Date.now() / 3_600_000);

/** 使っているうちに、オレゴンをいつものリージョンとして覚えた状態 */
export const usesOregon = (name: string, region = "オレゴン", accountId = "111122223333") => ({
  [`name:${accountId}`]: name,
  [`visit:${accountId}:us-west-2`]: { name: region, hours: [HOUR - 3, HOUR - 2, HOUR - 1] },
});

/** 本番の見せ方を、この組だけにする */
export const only = (...marks: readonly Mark[]) =>
  Object.fromEntries(MARKS.map((mark) => [`mark:${mark}`, marks.includes(mark)]));

export interface Harness {
  context: BrowserContext;
  worker: Worker;
  /** 架空のコンソールを開く。既存のタブを渡せば、そのタブで開き直す */
  open: (options?: FakePage, page?: Page) => Promise<Page>;
  /** 拡張の保存領域に直接書く */
  seed: (area: "local" | "sync", items: Record<string, unknown>) => Promise<void>;
  /** 変えて、同期に保存された内容 */
  synced: () => Promise<Record<string, unknown>>;
  optionsUrl: string;
}

export const test = base.extend<{
  console: Harness;
  language: Lang;
  webmcp: boolean;
  scale: number;
}>({
  language: ["ja", { option: true }],
  webmcp: [false, { option: true }],
  /** 撮影で、画面の画素を何倍にするか */
  scale: [1, { option: true }],
  console: async ({ language, webmcp, scale }, use) => {
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      viewport: { width: 1280, height: 760 },
      deviceScaleFactor: scale,
      args: [
        `--disable-extensions-except=${BUILD}`,
        `--load-extension=${BUILD}`,
        ...(webmcp ? ["--enable-features=WebMCP"] : []),
      ],
    });
    let html = "";
    // 実物の AWS には一切つながない
    await context.route(/^https:\/\//, (route) => {
      const { hostname } = new URL(route.request().url());
      if (hostname.endsWith("console.aws.amazon.com"))
        return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
      if (hostname.endsWith("awsstatic.com"))
        return route.fulfill({
          contentType: "image/svg+xml",
          headers: { "access-control-allow-origin": "*" },
          body: SERVICE_ICON,
        });
      return route.abort();
    });
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    // 既定は英語。日本語の試験では、選んだ状態から始める
    if (language === "ja") await worker.evaluate(() => chrome.storage.sync.set({ language: "ja" }));

    await use({
      context,
      worker,
      optionsUrl: new URL("/options.html", worker.url()).href,
      open: async (options = {}, existing) => {
        html = fakeConsole(options);
        const page = existing ?? (await context.newPage());
        const host = options.global ? "us-east-1" : (options.region ?? "us-west-2");
        await page.goto(`https://${host}.console.aws.amazon.com/lambda/home`);
        return page;
      },
      synced: async () => {
        const { language: _, ...items } = await worker.evaluate(() => chrome.storage.sync.get());
        return items;
      },
      seed: (area, items) =>
        worker.evaluate(([target, values]) => chrome.storage[target].set(values), [
          area,
          items,
        ] as const),
    });
    await context.close();
  },
});

export { expect } from "@playwright/test";
