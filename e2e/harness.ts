/// <reference types="chrome" />
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  chromium,
  test as base,
  type BrowserContext,
  type Page,
  type Worker,
} from "@playwright/test";
import type { Mark } from "../extension/lib/marks";
import { fakeConsole, SERVICE_ICON, type FakePage, type Lang } from "./fake-console";
import { fakePortal, PORTAL, type FakePortal } from "./fake-portal";

const BUILD = resolve(".output/chrome-mv3");
const HOUR = Math.floor(Date.now() / 3_600_000);

/** 使っているうちに、オレゴンをいつものリージョンとして覚えた状態 */
export const usesOregon = (name: string, region = "オレゴン", accountId = "111122223333") => ({
  [`name:${accountId}`]: name,
  [`visit:${accountId}:us-west-2`]: { name: region, hours: [HOUR - 3, HOUR - 2, HOUR - 1] },
});

/** 本番の見せ方を、この組だけにする */
export const only = (...marks: readonly Mark[]) => ({
  // 名前の null は、言語に合わせた最初の名前
  groups: [
    { id: "prod", name: null, color: "red", marks },
    { id: "stg", name: null, color: "orange", marks: [] },
    { id: "dev", name: null, color: "green", marks: [] },
  ],
});

/**
 * ポータルの自動の取り込みを許したのと同じ状態の拡張。
 * 許可を尋ねる Chrome の窓は試験から押せないので、初めから許可のある写しを作る
 */
function allowedBuild(): string {
  const dir = mkdtempSync(join(tmpdir(), "aws-console-frame-"));
  cpSync(BUILD, dir, { recursive: true });
  const path = join(dir, "manifest.json");
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  writeFileSync(path, JSON.stringify({ ...manifest, host_permissions: [`${PORTAL}/*`] }));
  return dir;
}

export interface Harness {
  context: BrowserContext;
  worker: Worker;
  /** 架空のコンソールを開く。既存のタブを渡せば、そのタブで開き直す */
  open: (options?: FakePage, page?: Page) => Promise<Page>;
  /** 架空のアクセスポータルを開く */
  openPortal: (options?: FakePortal, page?: Page) => Promise<Page>;
  /** そのタブで、ツールバーの拡張のアイコンを押す */
  clickIcon: (page: Page) => Promise<void>;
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
  portalAllowed: boolean;
}>({
  language: ["ja", { option: true }],
  webmcp: [false, { option: true }],
  /** 撮影で、画面の画素を何倍にするか */
  scale: [1, { option: true }],
  /** ポータルの自動の取り込みを、許した状態で始める */
  portalAllowed: [false, { option: true }],
  console: async ({ language, webmcp, scale, portalAllowed }, use) => {
    const build = portalAllowed ? allowedBuild() : BUILD;
    const context = await chromium.launchPersistentContext("", {
      channel: "chromium",
      viewport: { width: 1280, height: 760 },
      deviceScaleFactor: scale,
      args: [
        `--disable-extensions-except=${build}`,
        `--load-extension=${build}`,
        // clickIcon が使う Extensions.triggerAction に要る
        "--enable-unsafe-extension-debugging",
        ...(webmcp ? ["--enable-features=WebMCP"] : []),
      ],
    });
    let html = "";
    let portal = "";
    // 実物の AWS には一切つながない
    await context.route(/^https:\/\//, (route) => {
      const { hostname } = new URL(route.request().url());
      if (hostname.endsWith("console.aws.amazon.com"))
        return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
      if (/\.(?:awsapps\.com|app\.aws)$/.test(hostname))
        return route.fulfill({ contentType: "text/html; charset=utf-8", body: portal });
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
      openPortal: async (options = {}, existing) => {
        portal = fakePortal(options);
        const page = existing ?? (await context.newPage());
        // 同じ URL へは画面の中の移動になり、読み直されない
        await page.goto("about:blank");
        await page.goto(`${PORTAL}/start/#/?tab=accounts`);
        return page;
      },
      clickIcon: async (page) => {
        await page.bringToFront();
        // 休んでいる background は、起きるまで押したことを受け取れない
        await worker.evaluate(() => chrome.action.isEnabled());
        const session = await context.browser()?.newBrowserCDPSession();
        if (!session) throw new Error("ブラウザにつなげない");
        const { targetInfos } = await session.send("Target.getTargets", {
          filter: [{ type: "tab" }],
        });
        const target = targetInfos.find(({ url }) => url === page.url());
        if (!target) throw new Error("タブが無い");
        await session.send("Extensions.triggerAction", {
          id: new URL(worker.url()).host,
          targetId: target.targetId,
        });
        await session.detach();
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
    if (portalAllowed) rmSync(build, { recursive: true });
  },
});

export { expect } from "@playwright/test";
