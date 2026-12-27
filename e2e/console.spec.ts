import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { REGIONS } from "./fake-console";
import { imported, PORTAL } from "./fake-portal";
import { expect, only, test, usesOregon, type Harness } from "./harness";

/** 本番の印。最初は四隅とヘッダーの色の2つ */
const marks = (page: Page) => page.locator(".mark");
const frame = (page: Page) => page.locator(".mark.corners");
const tag = (page: Page) => page.locator("button.tag");
const badge = (page: Page) => page.locator('link[href*="aws-console-frame-badge"]');
const favicon = (page: Page) =>
  page.evaluate(() =>
    decodeURIComponent(document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? ""),
  );

/** 拡張を更新したことにして、開いたままのページが気づくまで待つ */
async function update(console: Harness, page: Page) {
  await console.worker.evaluate(() => void setTimeout(() => chrome.runtime.reload(), 50));
  await expect(page.locator("aws-console-frame")).toHaveAttribute("data-stale", "");
}

/** 画面の一部を撮り、画素の [赤, 緑, 青] を並べて返す。読むのは CSP の無い別のタブで行う */
async function pixels(
  { context }: Harness,
  page: Page,
  clip: { x: number; y: number; width: number; height: number },
): Promise<number[][]> {
  const png = (await page.screenshot({ clip })).toString("base64");
  const reader = await context.newPage();
  const data = await reader.evaluate(async (base64) => {
    const bytes = Uint8Array.fromBase64(base64);
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const drawing = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    drawing?.drawImage(bitmap, 0, 0);
    return [...(drawing?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? [])];
  }, png);
  await reader.close();
  return Array.from({ length: data.length / 4 }, (_, i) => data.slice(i * 4, i * 4 + 3));
}
const isRed = ([r = 0, g = 0, b = 0]: number[]) => r > g + 20 && r > b + 20;

/** 設定画面を開く。押した区分やアカウントの設定も開いておける */
async function openOptions(console: Harness, ...open: RegExp[]): Promise<Page> {
  const page = await console.context.newPage();
  await page.goto(console.optionsUrl);
  for (const name of open) await page.getByRole("button", { name }).click();
  return page;
}

const hour = Math.floor(Date.now() / 3_600_000);

test("本番だけ枠で囲み、ほかの環境は札だけにする", async ({ console }) => {
  const page = await console.open({ accountName: "shop-prod" });
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await expect(frame(page)).toBeVisible();
  expect(await favicon(page)).toContain("#f2394b");
  expect(await favicon(page)).toContain("data:image/svg+xml;base64,");

  for (const [accountName, text] of [
    ["shop-stg", "検証 shop-stg"],
    ["shop-dev", "開発 shop-dev"],
    ["shop-main", "shop-main"],
  ] as const) {
    await console.open({ accountName }, page);
    await expect(tag(page)).toHaveText(text);
    await expect(marks(page)).toHaveCount(0);
  }
});

test("札は、名前を途中で切らずに読み上げる", async ({ console }) => {
  await console.seed("local", usesOregon("shop-prod"));
  const page = await console.open({ region: "ap-northeast-1" });
  await expect(tag(page)).toContainText("今は東京");
  await expect(tag(page)).toHaveAccessibleName("今は東京。いつもはオレゴン 本番 shop-prod");
});

test("ログイン前の画面には何も出さない", async ({ console }) => {
  const page = await console.open({ signedOut: true });
  await page.waitForTimeout(1500);
  await expect(page.locator("aws-console-frame")).toHaveCount(0);
});

test("アカウントの情報が遅れて入っても、本番の印が出る", async ({ console }) => {
  const page = await console.open({ signedOut: true });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const meta = document.createElement("meta");
    meta.name = "awsc-session-data";
    meta.content = JSON.stringify({ accountId: "111122223333", accountAlias: "shop-prod" });
    document.head.append(meta);
  });
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await expect(marks(page)).toHaveCount(2);
});

test("目立たせる区分は、確かめてから消す", async ({ console }) => {
  const page = await console.open();
  const options = await openOptions(console, /^本番/);
  const remove = options.getByRole("button", { name: "本番 消す" });
  options.once("dialog", (dialog) => dialog.dismiss());
  await remove.click();
  expect(await console.synced()).toEqual({});
  options.once("dialog", (dialog) => dialog.accept());
  await remove.click();
  await expect(tag(page)).toHaveText("shop-prod");
  await expect(marks(page)).toHaveCount(0);
});

test("2回目からは、ヘッダーが描かれる前に枠が出る", async ({ console }) => {
  await console.seed("local", usesOregon("shop-prod"));
  const page = await console.open({ headerDelay: 60_000 });
  await expect(frame(page)).toBeVisible();
});

test("枠は下の操作を遮らず、札は表とボタンに重ならない", async ({ console }) => {
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await page.locator("#next").click({ timeout: 2000 });
  const box = await tag(page).boundingBox();
  const footer = await page.locator("#awsc-nav-footer-content").boundingBox();
  expect(box?.y).toBeGreaterThanOrEqual(footer?.y ?? Infinity);
});

test("いつもと違うリージョンのときだけ知らせる", async ({ console }) => {
  await console.seed("local", usesOregon("shop-dev"));
  const page = await console.open({ accountName: "shop-dev", region: "ap-northeast-1" });
  await expect(tag(page)).toContainText("今は東京。いつもはオレゴン");

  await console.open({ accountName: "shop-dev", region: "us-west-2" }, page);
  await expect(tag(page)).toHaveText("開発 shop-dev");
  await console.open({ accountName: "shop-dev", global: true }, page);
  await expect(page.getByRole("button", { name: "グローバル" })).toBeVisible();
  await page.waitForTimeout(1300);
  await expect(tag(page)).toHaveText("開発 shop-dev");
  await console.open({ region: "ap-northeast-1", hiddenRegion: "ap-northeast-1" }, page);
  await expect(tag(page)).toContainText("今はap-northeast-1。いつもはオレゴン");
});

test("使っているうちに、いつものリージョンを覚える", async ({ console }) => {
  const page = await console.open({ accountName: "shop-dev" });
  await expect
    .poll(() => console.worker.evaluate(() => chrome.storage.local.get(null)))
    .toEqual({
      "alias:111122223333": null,
      "name:111122223333": "shop-dev",
      "visit:111122223333:us-west-2": { name: REGIONS["us-west-2"], hours: [hour] },
    });
  await page.close();
});

test("札から付け替えると、その場で変わり、開き直しても残り、自動に戻せる", async ({ console }) => {
  const page = await console.open({ accountName: "shop-main" });
  await tag(page).click();
  const panel = page.locator("#panel");
  await expect(panel).toBeVisible();
  await panel.getByRole("radio", { name: "本番" }).click({ force: true });
  await expect(frame(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await console.open({ accountName: "shop-main" }, page);
  await expect(frame(page)).toBeVisible();
  await tag(page).click();
  await panel.getByRole("radio", { name: "自動" }).first().click({ force: true });
  await expect(marks(page)).toHaveCount(0);
});

test("ヘッダーを染める色は、ヘッダーの高さに合い、文字と操作を邪魔しない", async ({ console }) => {
  const page = await console.open();
  const header = page.locator("#awsc-nav-header");
  await expect
    .poll(async () => (await page.locator(".mark.header").boundingBox())?.height)
    .toBe(86); // ヘッダーの 85px と、下の線の 1px
  await header.evaluate((element) => (element.style.height = "50px"));
  await expect
    .poll(async () => (await page.locator(".mark.header").boundingBox())?.height)
    .toBe(51);
  await page.getByRole("button", { name: "オレゴン" }).click({ timeout: 2000 });
});

test("本番の見せ方を設定で切り替えると、開いている画面にも効く", async ({ console }) => {
  const page = await console.open();
  await expect(marks(page)).toHaveCount(2);
  const options = await openOptions(console, /^本番/);
  const toggle = (name: string) => options.getByRole("checkbox", { name }).click();

  await toggle("縁の光");
  await toggle("透かし文字");
  await expect(marks(page)).toHaveCount(4);
  for (const name of ["四隅", "縁の光", "ヘッダーの色", "透かし文字"]) {
    await expect(options.getByRole("checkbox", { name })).toBeChecked();
    await toggle(name);
    await expect(options.getByRole("checkbox", { name })).not.toBeChecked();
  }
  // 全部外しても、札は本番のまま残る。開き直しても既定に戻らない
  await expect(marks(page)).toHaveCount(0);
  await console.open({}, page);
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await expect(marks(page)).toHaveCount(0);
});

test("環境の色を選ぶと、札・タブのアイコン・本番の印が、開いている画面でも変わる", async ({
  console,
}) => {
  const page = await console.open();
  await expect.poll(() => favicon(page)).toContain("#f2394b");
  const options = await openOptions(console, /^本番/);
  const prod = options.getByRole("group", { name: "本番 色" });
  await expect(prod.getByRole("radio", { name: "赤" })).toBeChecked();
  await prod.getByRole("radio", { name: "紫" }).click();

  await expect.poll(() => favicon(page)).toContain("#9a74f0");
  await expect(page.locator("aws-console-frame .root")).toHaveCSS("--group", "#9a74f0");
  await expect(frame(page)).toHaveCSS(
    "border-top-color",
    /0\.6039\d* 0\.4549\d* 0\.9411\d* \/ 0\.6/,
  );

  // ほかの環境の色は変わらない
  await console.open({ accountName: "shop-stg" }, page);
  await expect.poll(() => favicon(page)).toContain("#e98a2e");
});

test("設定画面でいつものリージョンを変えて、自動に戻せる", async ({ console }) => {
  await console.seed("local", usesOregon("shop-dev"));
  const page = await console.open({ accountName: "shop-dev", region: "ap-northeast-1" });
  await expect(tag(page)).toContainText("今は東京");
  const options = await openOptions(console, /^shop-dev /);
  const region = options.getByRole("group", { name: "いつものリージョン" });
  await region.getByRole("radio", { name: "東京" }).click({ force: true });
  await expect(tag(page)).toHaveText("開発 shop-dev");
  // 区分と違う所として、行にも出る
  await expect(options.getByRole("button", { name: /^shop-dev / })).toContainText("東京");
  await region.getByRole("radio", { name: "自動" }).click({ force: true });
  await expect(tag(page)).toContainText("今は東京。いつもはオレゴン");
});

test("札を上の中央にすると、ヘッダーの下の縁から吊るす", async ({ console }) => {
  await console.seed("sync", { position: "top-center" });
  const page = await console.open();
  await expect.poll(async () => (await tag(page).boundingBox())?.y).toBe(85);
  const box = await tag(page).boundingBox();
  expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - 640)).toBeLessThanOrEqual(1);
  await tag(page).click();
  await expect(page.locator("#panel")).toBeInViewport({ ratio: 1 });
});

test("AWS がアイコンを書き換えても、印を付け直す", async ({ console }) => {
  const page = await console.open();
  await expect.poll(() => favicon(page)).toContain("#f2394b");
  await page.evaluate(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link) link.href = "https://a.b.cdn.console.awsstatic.com/icon/other.svg";
  });
  await expect.poll(() => favicon(page)).toContain("#f2394b");
});

test("AWS が body の中身を入れ替えても、枠と札が残る", async ({ console }) => {
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await page.evaluate(() => document.body.replaceChildren());
  await expect(frame(page)).toBeVisible();
  await expect(tag(page)).toBeInViewport();
});

test("札の位置を設定で変えると、開いている画面にも効く", async ({ console }) => {
  const page = await console.open();
  await expect(tag(page)).toBeVisible();
  const options = await openOptions(console, /^開発/);
  await options.getByRole("radio", { name: "左上" }).click({ force: true });
  await expect.poll(async () => (await tag(page).boundingBox())?.x).toBeLessThan(40);
  await expect.poll(async () => (await tag(page).boundingBox())?.y).toBeLessThan(120);
});

test("付け替えの画面と設定画面に、アクセシビリティの違反が無い", async ({ console }) => {
  const page = await console.open({ region: "ap-northeast-1" });
  await tag(page).click();
  const inConsole = await new AxeBuilder({ page }).include("aws-console-frame").analyze();
  expect(inConsole.violations).toEqual([]);

  const options = await openOptions(console);
  const check = async () => {
    // 明るい表示と暗い表示では、文字の濃さの組み合わせが違う
    for (const colorScheme of ["light", "dark"] as const) {
      await options.emulateMedia({ colorScheme });
      expect((await new AxeBuilder({ page: options }).analyze()).violations).toEqual([]);
    }
  };
  // まだ取り込んでいないとき、分けている途中、区分の設定、アカウントの設定
  await check();
  await console.seed("local", { ...imported(), [`portal:${PORTAL}`]: `${PORTAL}/start/` });
  await expect(options.getByRole("table")).toBeVisible();
  await check();
  await options.getByRole("button", { name: /^開発/ }).click();
  await check();
  await console.seed("sync", { "look:111122220013": { color: "pink" } });
  await options.getByRole("button", { name: /^shop-dev / }).click();
  await expect(options.getByRole("group", { name: "shop-dev 色" })).toBeVisible();
  await check();
});

test("狭い画面でも、札が「次へ」に重ならない", async ({ console }) => {
  const page = await console.open();
  await page.setViewportSize({ width: 720, height: 600 });
  await expect(tag(page)).toBeInViewport();
  await page.locator("main").evaluate((main) => main.scrollTo(0, main.scrollHeight));
  await page.locator("#next").click({ timeout: 2000 });
});

test("ページ本体が手前に描かれていても、枠と札が見えて押せる", async ({ console }) => {
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await page.evaluate(() => {
    Object.assign(document.body.style, { position: "relative", zIndex: "10000" });
  });
  await tag(page).click({ timeout: 2000 });
  await expect(page.locator("#panel")).toBeVisible();
});

test("ページのスクリプトからは、付け替えを保存させない", async ({ console }) => {
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await page.evaluate(() => {
    const root = document.querySelector("aws-console-frame")?.shadowRoot;
    for (const input of root?.querySelectorAll("input") ?? []) input.click();
  });
  await page.waitForTimeout(500);
  await expect(frame(page)).toBeVisible();
  expect(await console.synced()).toEqual({});
});

test("ヘッダーに途中で別の表示が出ても、正しい名前とリージョンに落ち着く", async ({ console }) => {
  await console.seed("local", usesOregon("shop-prod"));
  const page = await console.open({ region: "ap-northeast-1" });
  const label = page.getByTestId("account-label");
  await expect(tag(page)).toContainText("今は東京");

  await label.evaluate((element) => (element.textContent = "shop-dev (444455556666)"));
  await page.waitForTimeout(1300);
  await expect(tag(page)).toContainText("本番 shop-prod");
  await label.evaluate((element) => (element.textContent = "deploy-dev @ 1111-2222-3333"));
  await page.waitForTimeout(1300);
  await expect(tag(page)).toContainText("本番 shop-prod");
  await label.evaluate((element) => (element.textContent = "shop-prod (111122223333)"));
  await expect(tag(page)).toContainText("本番 shop-prod");
  await expect(frame(page)).toBeVisible();
});

test("壊れた値が同期で届いても、本番の枠と設定画面は出る", async ({ console }) => {
  await console.seed("local", {
    "name:111122223333": "shop-prod",
    "visit:111122223333:us-west-2": "オレゴン",
  });
  await console.seed("sync", {
    position: { value: "top-left" },
    "mark:corners": "on",
    "look:111122223333": { color: "gold" },
    groups: [{ id: "prod", color: "blue" }],
    "group:111122223333": 3,
    "region:111122223333": { code: "us-west-2", name: { ja: "オレゴン" } },
  });
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await expect(tag(page)).toBeInViewport();
  await page.goto(console.optionsUrl);
  await expect(page.getByRole("button", { name: /^shop-prod / })).toBeVisible();
});

test("同時に開いたタブが、互いの記録を消さない", async ({ console }) => {
  const [oregon, tokyo, iam] = await Promise.all([0, 1, 2].map(() => console.context.newPage()));
  await console.open({ region: "us-west-2", headerDelay: 1500 }, oregon);
  await console.open({ region: "ap-northeast-1", headerDelay: 1000 }, tokyo);
  await console.open({ global: true, headerDelay: 500 }, iam);
  await expect
    .poll(() => console.worker.evaluate(async () => Object.keys(await chrome.storage.local.get())))
    .toEqual(
      expect.arrayContaining(["visit:111122223333:us-west-2", "visit:111122223333:ap-northeast-1"]),
    );
});

test("矢印キーだけで、「知らせない」まで進める", async ({ console }) => {
  await console.seed("local", usesOregon("shop-prod"));
  const page = await console.open({ region: "ap-northeast-1" });
  await expect(tag(page)).toContainText("今は東京");
  await tag(page).press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  for (const name of ["オレゴン", "東京", "知らせない"]) {
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#panel").getByRole("radio", { name, exact: true })).toBeChecked();
  }
  await expect(tag(page)).not.toContainText("今は東京");
});

test("コンソールの明暗を切り替えると、付け替えの画面も変わる", async ({ console }) => {
  const page = await console.open();
  const host = page.locator("aws-console-frame .root");
  await expect(host).toHaveAttribute("data-theme", "light");
  await page.evaluate(() => document.body.classList.add("awsui-polaris-dark-mode"));
  await expect(host).toHaveAttribute("data-theme", "dark");
});

test("名前の見えないロールで開いても、前に見た名前で枠を出す", async ({ console }) => {
  const page = await console.open({ accountName: "shop-prod" });
  await expect(frame(page)).toBeVisible();
  await console.open({ accountName: null }, page);
  await page.waitForTimeout(1300);
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await expect(frame(page)).toBeVisible();
});

test("名前の無いアカウントでは、エイリアスか番号を出す", async ({ console }) => {
  const page = await console.open({ accountName: null });
  await expect(tag(page)).toHaveText("111122223333");
  await console.open({ accountName: null, accountAlias: "shop-stg" }, page);
  await expect(tag(page)).toHaveText("検証 shop-stg");
});

test("いつものリージョンを付け替えて、知らせを止めて、自動に戻せる", async ({ console }) => {
  await console.seed("local", usesOregon("shop-dev"));
  const page = await console.open({ accountName: "shop-dev", region: "ap-northeast-1" });
  await expect(tag(page)).toContainText("今は東京");
  await tag(page).click();
  const choose = (name: string) =>
    page
      .locator("#panel")
      .getByRole("group", { name: "いつものリージョン" })
      .getByRole("radio", { name, exact: true })
      .click({ force: true });

  for (const [name, notified] of [
    ["東京", false],
    ["オレゴン", true],
    ["知らせない", false],
    ["自動", true],
  ] as const) {
    await choose(name);
    if (notified) await expect(tag(page)).toContainText("今は東京。いつもはオレゴン");
    else await expect(tag(page)).toHaveText("開発 shop-dev");
  }
});

test("設定画面から付け替えると、開いている画面にも効く", async ({ console }) => {
  const page = await console.open({ accountName: "shop-main" });
  await expect(tag(page)).toHaveText("shop-main");
  await tag(page).click();
  const opened = console.context.waitForEvent("page");
  await page.getByRole("button", { name: "設定", exact: true }).click();
  const options = await opened;
  await options.getByRole("radio", { name: /^shop-main .*本番$/ }).click();
  await expect(frame(page)).toBeVisible();
});

test("付け替えの画面のキー操作を、AWS のショートカットに渡さない", async ({ console }) => {
  const page = await console.open();
  await page.evaluate(() => {
    document.addEventListener("keydown", ({ key }) => (document.title += `[${key}]`));
  });
  await tag(page).press("Enter");
  await expect(page.locator("#panel")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("s");
  expect(await page.title()).not.toContain("[");
});

test("Escape で閉じると、フォーカスが札に戻る", async ({ console }) => {
  const page = await console.open();
  await tag(page).press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(page.locator("#panel")).toBeHidden();
  await expect(tag(page)).toBeFocused();
});

test("拡張が更新されても、開いたままの画面の枠は残り、読み直しを促す", async ({ console }) => {
  await console.seed("local", usesOregon("shop-prod"));
  const page = await console.open({ headerDelay: 60_000 });
  await expect(frame(page)).toBeVisible();
  await update(console, page);
  await expect(frame(page)).toBeVisible();
  await tag(page).click();
  await expect(page.getByRole("button", { name: "ページを読み直す" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "本番", exact: true })).toBeHidden();
});

test("同じ印を付ける拡張がもう1つあっても、包み合わない", async ({ console }) => {
  const page = await console.open();
  await expect.poll(() => favicon(page)).toContain("aws-console-frame-badge");
  const other = await page.evaluate(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link) link.href += "%20";
    return link?.href;
  });
  await page.waitForTimeout(2300);
  expect(await page.evaluate(() => document.querySelector<HTMLLinkElement>("link")?.href)).toBe(
    other,
  );
});

test("本番の印は、手前に描かれた AWS の要素の上に見える", async ({ console }) => {
  const page = await console.open();
  await expect(page.locator(".mark.corners")).toBeVisible();
  await page.evaluate(() => {
    Object.assign(document.body.style, { position: "relative", zIndex: "10000" });
  });
  expect((await pixels(console, page, { x: 5, y: 1, width: 10, height: 1 })).every(isRed)).toBe(
    true,
  );
});

test("ヘッダーを染めても、白い文字は白いまま読める", async ({ console }) => {
  const page = await console.open();
  await expect(page.locator(".mark.header")).toBeVisible();
  const label = await page.getByTestId("account-label").boundingBox();
  if (!label) throw new Error("アカウント名が無い");
  const brightest = Math.max(
    ...(await pixels(console, page, label)).map((rgb) => Math.min(...rgb)),
  );
  expect(brightest).toBeGreaterThan(200);
});

for (const [mark, clip] of [
  ["glow", { x: 2, y: 400, width: 4, height: 1 }],
  ["watermark", { x: 980, y: 620, width: 200, height: 40 }],
] as const) {
  test(`${mark} を選ぶと、明るい画面に色が付く`, async ({ console }) => {
    await console.seed("sync", only(mark));
    const page = await console.open();
    await expect(page.locator(`.mark.${mark}`)).toBeAttached();
    const tinted = (await pixels(console, page, clip)).filter(([r = 0, g = 0]) => r > g + 8);
    expect(tinted.length).toBeGreaterThan(0);
  });
}

test("判断できないアカウントのアイコンの点は灰色", async ({ console }) => {
  const page = await console.open({ accountName: "shop-main" });
  await expect(badge(page)).toBeAttached();
  expect(await page.locator('link[rel="icon"]').getAttribute("href")).toContain("%238b97a6");
});

for (const [position, atLeft] of [
  ["bottom-left", true],
  ["top-right", false],
] as const) {
  test(`札は ${position} に出て、付け替えの画面はその隣に開く`, async ({ console }) => {
    await console.seed("sync", { position });
    await console.seed("local", usesOregon("shop-prod"));
    const page = await console.open();
    await expect(tag(page)).toBeVisible();
    await page.waitForTimeout(1200);
    const box = await tag(page).boundingBox();
    expect((box?.x ?? Number.NaN) < 640).toBe(atLeft);
    await tag(page).click();
    const panel = await page.locator("#panel").boundingBox();
    if (!box || !panel) throw new Error("見えない");
    const gap = Math.max(box.y - panel.y - panel.height, panel.y - box.y - box.height);
    expect(Math.round(gap)).toBe(8);
  });
}

test("見本は、開いた区分の色と印になり、その区分のアカウントの名前を出す", async ({ console }) => {
  await console.seed("local", usesOregon("shop-stg"));
  const page = await openOptions(console, /^本番/);
  const shown = page.locator(".stage .mark");
  await expect(shown).toHaveCount(2);
  await expect(page.locator(".stage .tag")).toHaveText("本番 shop-main");
  // 設定は1つだけ開く
  await page.getByRole("button", { name: /^検証/ }).click();
  await expect(page.locator(".stage")).toHaveCount(1);
  await expect(shown).toHaveCount(0);
  await expect(page.locator(".stage .tag")).toHaveText("検証 shop-stg");
  await page.getByRole("group", { name: "検証 色" }).getByRole("radio", { name: "桃" }).click();
  await page.getByRole("checkbox", { name: "縁の光" }).click();
  await expect(shown).toHaveCount(1);
  await expect(page.locator(".stage")).toHaveCSS("--group", "#e95fa8");
  await page.getByRole("button", { name: /^検証 1/ }).click();
  await expect(page.locator(".stage")).toHaveCount(0);
});

test("エイリアスだけのアカウントが、設定画面でもコンソールと同じ環境になる", async ({
  console,
}) => {
  const page = await console.open({ accountName: null, accountAlias: "shop-prod" });
  await expect(tag(page)).toHaveText("本番 shop-prod");
  const options = await console.context.newPage();
  await options.goto(console.optionsUrl);
  await expect(options.getByRole("button", { name: /^shop-prod 111122223333/ })).toBeVisible({
    timeout: 2000,
  });
  await expect(options.getByRole("button", { name: /^本番 1/ })).toBeVisible();
});

test("拡張の更新のあとに AWS がアイコンを書き換えても、点が残る", async ({ console }) => {
  const page = await console.open();
  await expect(badge(page)).toBeAttached();
  await update(console, page);
  await page.evaluate(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link) link.href = "https://a.b.cdn.console.awsstatic.com/icon/other.svg";
  });
  await page.waitForTimeout(2300);
  await expect(badge(page)).toBeAttached({ timeout: 500 });
});

test("拡張の更新のあとも、ヘッダーの色が高さに合う", async ({ console }) => {
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await update(console, page);
  await page.locator("#awsc-nav-header").evaluate((header) => (header.style.height = "50px"));
  await expect
    .poll(async () => (await page.locator(".mark.header").boundingBox())?.height)
    .toBe(51);
});

for (const [name, detach] of [
  [
    "html の中身を入れ替えられて",
    "document.documentElement.replaceChildren(document.head, document.body)",
  ],
  ["要素ごと外されて", "document.querySelector('aws-console-frame').remove()"],
] as const) {
  test(`${name}も、本番の枠が戻る`, async ({ console }) => {
    const page = await console.open();
    await expect(frame(page)).toBeVisible();
    await page.evaluate(detach);
    await expect(frame(page)).toBeVisible({ timeout: 3000 });
  });
}

test("アイコンの取得に1度失敗しても、あとで元のアイコンに戻る", async ({ console }) => {
  let fail = true;
  await console.context.route("https://a.b.cdn.console.awsstatic.com/icon/lambda.svg", (route) =>
    fail ? route.abort() : route.fallback(),
  );
  const page = await console.open();
  await expect(badge(page)).toBeAttached();
  fail = false;
  await expect.poll(() => badge(page).getAttribute("href")).toContain("base64");
});

test("ほかのタブで分かった名前が、名前の見えないタブにも効く", async ({ console }) => {
  const nameless = await console.open({ accountName: null });
  await expect(tag(nameless)).toHaveText("111122223333");
  await console.open({ accountName: "shop-prod" }, await console.context.newPage());
  await expect(tag(nameless)).toHaveText("本番 shop-prod", { timeout: 3000 });
});

test("ヘッダーの名前にロールが混ざっても、ロールの名前で環境を決めない", async ({ console }) => {
  const page = await console.open();
  await expect(frame(page)).toBeVisible();
  await page
    .getByTestId("account-label")
    .evaluate((label) => (label.textContent = "deploy-dev @ shop-prod (111122223333)"));
  await page.waitForTimeout(1500);
  await expect(frame(page)).toBeVisible({ timeout: 500 });
});

const setting = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const groupsOf = async (console: Harness) =>
  ((await console.synced())["groups"] ?? []) as Record<string, unknown>[];

test("区分を足して名前を付け、印を付けると、入れたアカウントの画面にも効く", async ({
  console,
}) => {
  const page = await console.open({ accountName: "shop-billing" });
  await expect(tag(page)).toHaveText("shop-billing");
  const options = await openOptions(console, /^区分を足す/);
  await expect(setting(options, "新しい区分 区分の名前")).toBeFocused();
  await options.keyboard.type("請求");
  // 欄を離れるのと同時に別の項目を押しても、書いた名前が消えない
  await options.getByRole("checkbox", { name: "四隅" }).click();
  await expect(options.getByRole("button", { name: /^請求 0/ })).toBeVisible();
  await options.getByRole("radio", { name: "shop-billing 111122223333 請求" }).click();
  await expect(tag(page)).toHaveText("請求 shop-billing");
  await expect(marks(page)).toHaveCount(1);
  await expect(page.locator("aws-console-frame .root")).toHaveCSS("--group", "#d3b11f");

  // 空の名前にはできず、元に戻る
  await setting(options, "請求 区分の名前").fill("  ");
  await options.keyboard.press("Tab");
  await expect(setting(options, "請求 区分の名前")).toHaveValue("請求");

  // 透かし文字も、区分の名前になる
  await options.getByRole("checkbox", { name: "透かし文字" }).click();
  await expect(page.locator(".mark.watermark")).toHaveAttribute("data-name", "請求");
});

test("区分の並び順を変えると、一覧も、札の付け替えの画面も変わる", async ({ console }) => {
  const page = await console.open();
  const options = await openOptions(console, /^開発/);
  const up = options.getByRole("button", { name: "開発 上へ" });
  await up.click();
  await up.click();
  await expect(up).toHaveAttribute("aria-disabled", "true");
  // 端に着いても、キー操作の続きができる
  await expect(up).toBeFocused();
  await expect(options.getByRole("heading", { level: 3, name: /札だけ|四隅/ })).toHaveText([
    /^開発/,
    /^本番/,
    /^検証/,
  ]);
  await tag(page).click();
  await expect(
    page.locator("#panel").getByRole("group", { name: "区分" }).locator(".choice"),
  ).toHaveText(["自動", "開発", "本番", "検証"]);
});

test("区分を消すと、そこへ付け替えたアカウントは自動に戻り、最初の一覧にも戻せる", async ({
  console,
}) => {
  await console.seed("sync", { "group:111122223333": "stg" });
  const page = await console.open();
  await expect(tag(page)).toHaveText("検証 shop-prod");
  const options = await openOptions(console, /^検証/);
  options.once("dialog", (dialog) => dialog.accept());
  await options.getByRole("button", { name: "検証 消す" }).click();
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await expect(options.getByRole("button", { name: "区分を足す" })).toBeFocused();
  await tag(page).click();
  const panel = page.locator("#panel").getByRole("group", { name: "区分" });
  await expect(panel.getByRole("radio", { name: "自動" })).toBeChecked();
  await expect(panel).toContainText("名前から「本番」と判断");

  options.once("dialog", (dialog) => dialog.accept());
  await options.getByRole("button", { name: "区分を最初に戻す" }).click();
  await expect(options.getByRole("button", { name: /^検証/ })).toBeVisible();
  // 消した付け替えが生き返って、本番の印が消えることはない
  await expect(tag(page)).toHaveText("本番 shop-prod");
  expect(await console.synced()).toEqual({});
});

test("2枚の設定画面で別々の区分を同時に変えても、両方残る", async ({ console }) => {
  const pages = [await openOptions(console, /^検証/), await openOptions(console, /^開発/)];
  await Promise.all(pages.map((page) => page.getByRole("checkbox", { name: "四隅" }).click()));
  await expect
    .poll(async () => (await groupsOf(console)).map(({ marks: chosen }) => chosen))
    .toEqual([["corners", "header"], ["corners"], ["corners"]]);
});

test("2枚の設定画面で同じ区分の見せ方を同時に選んでも、両方残る", async ({ console }) => {
  const pages = [await openOptions(console, /^本番/), await openOptions(console, /^本番/)];
  await Promise.all(
    ["縁の光", "透かし文字"].map((name, i) => pages[i]?.getByRole("checkbox", { name }).click()),
  );
  await expect
    .poll(async () => (await groupsOf(console))[0]?.["marks"])
    .toEqual(["corners", "glow", "header", "watermark"]);
});

test("名前から決まらないときはエイリアスで決め、その根拠を出す", async ({ console }) => {
  const page = await console.open({ accountName: "Acme Shop", accountAlias: "acme-shop-prod" });
  await expect(tag(page)).toHaveText("本番 Acme Shop");
  await expect(frame(page)).toBeVisible();
  await tag(page).click();
  await expect(page.locator("#panel")).toContainText(
    "エイリアス acme-shop-prod から「本番」と判断",
  );
});

test("全部を最大の長さにしても、同期に保存できる", async ({ console }) => {
  const full = Array.from({ length: 12 }, (_, i) => ({
    id: `group-${i}`,
    name: "あ".repeat(20),
    color: "violet",
    marks: ["corners", "glow", "header", "watermark"],
  }));
  await console.seed("sync", { groups: full });
  expect(await groupsOf(console)).toHaveLength(12);
  const options = await console.context.newPage();
  await options.goto(console.optionsUrl);
  await expect(options.getByRole("button", { name: "区分を足す" })).toBeDisabled();
});

test("設定画面が狭くても、横にはみ出さない", async ({ console }) => {
  await console.seed("local", {
    ...imported(),
    "name:111122220099": "shop-payment-gateway-integration-platform-dev",
    [`portal:${PORTAL}`]: `${PORTAL}/start/`,
  });
  const page = await openOptions(console, /^開発/);
  const overflow: Record<string, number> = {};
  for (const [name, state] of [
    [/^開発/, "区分"],
    [/^shop-payment/, "アカウント"],
  ] as const) {
    if (state === "アカウント") await page.getByRole("button", { name }).click();
    for (const width of [1036, 720, 480, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      overflow[`${state} ${width}`] =
        (await page.evaluate(() => document.documentElement.scrollWidth)) - width;
    }
  }
  expect(
    Object.values(overflow).every((value) => value <= 0),
    JSON.stringify(overflow),
  ).toBe(true);
});

test("無くなったエイリアスで、環境を決め続けない", async ({ console }) => {
  const page = await console.open({ accountName: null, accountAlias: "shop-prod" });
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await console.open({ accountName: null }, page);
  await expect(tag(page)).toHaveText("111122223333");
  await expect
    .poll(() => console.worker.evaluate(() => chrome.storage.local.get("alias:111122223333")))
    .toEqual({ "alias:111122223333": null });
});

test("開いたままアカウントが替わったら、環境も保存先も替わる", async ({ console }) => {
  const page = await console.open({ accountName: "shop-dev" });
  await expect(tag(page)).toHaveText("開発 shop-dev");
  await page.evaluate(() => {
    const session = document.querySelector<HTMLMetaElement>('meta[name="awsc-session-data"]');
    if (session) session.content = JSON.stringify({ accountId: "444455556666" });
    const label = document.querySelector('[data-testid="account-label"]');
    if (label) label.textContent = "shop-prod (444455556666)";
  });
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await expect(frame(page)).toBeVisible();
  await tag(page).click();
  await page.locator("#panel").getByRole("radio", { name: "検証" }).click({ force: true });
  await expect(tag(page)).toHaveText("検証 shop-prod");
  expect(await console.synced()).toEqual({
    "group:444455556666": "stg",
  });
});

test("画面の中で移動しても、直前までの使い方でリージョン違いを知らせる", async ({ console }) => {
  await console.seed("local", {
    "visit:111122223333:us-west-2": { name: "オレゴン", hours: [hour - 2, hour - 1] },
  });
  const page = await console.open();
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await page.evaluate(() => {
    const region = document.querySelector<HTMLMetaElement>('meta[name="awsc-mezz-region"]');
    if (region) region.content = "ap-northeast-1";
  });
  await expect(tag(page)).toContainText("今は東京。いつもはオレゴン");
});

test("ほかのタブで使ったリージョンとエイリアスが、開いたままのタブにも出る", async ({
  console,
}) => {
  const page = await console.open({ accountName: null });
  await expect(tag(page)).toHaveText("111122223333");
  await console.open({ accountName: null, accountAlias: "shop-prod", region: "ap-northeast-1" });
  await expect(tag(page)).toHaveText("本番 shop-prod");
  await tag(page).click();
  await expect(page.getByRole("radio", { name: "東京", exact: true })).toBeAttached();
});

for (const [name, group] of [
  ["shop-prod", "本番"],
  ["shop-payment-gateway-integration-prod", "本番"],
  ["shop-prod", "お客様向けの本番環境"],
] as const) {
  test(`どの幅でも、区分が読めて「次へ」を隠さない（${group} ${name}）`, async ({ console }) => {
    await console.seed("sync", {
      groups: [{ id: "prod", name: group, color: "red", marks: ["corners", "header"] }],
    });
    await console.seed("local", usesOregon(name));
    const page = await console.open({ accountName: name, region: "ap-northeast-1" });
    await expect(tag(page)).toContainText("今は東京");
    for (const width of [1280, 1024, 900, 820, 720, 620, 520, 390, 320]) {
      await page.setViewportSize({ width, height: 600 });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
      await page.locator("main").evaluate((main) => main.scrollTo(0, main.scrollHeight));
      await page.locator("#next").click({ timeout: 1000 });
      const [box, env] = await Promise.all([
        tag(page).boundingBox(),
        tag(page).locator(".group").boundingBox(),
      ]);
      if (!box || !env) throw new Error("見えない");
      expect(env.x, `幅 ${width}`).toBeGreaterThanOrEqual(box.x);
      expect(env.x + env.width, `幅 ${width}`).toBeLessThanOrEqual(box.x + box.width);
      expect(box.x + box.width, `幅 ${width}`).toBeLessThanOrEqual(width);
    }
    // 広げ直すと、縮めた札が元の幅に戻る
    await page.setViewportSize({ width: 1700, height: 600 });
    await expect
      .poll(() =>
        tag(page)
          .locator(".name")
          .evaluate((element) => element.scrollWidth - element.clientWidth),
      )
      .toBe(0);
  });
}

test("番号しか分からないアカウントも、設定画面に並び、番号で聞き分けられる", async ({
  console,
}) => {
  const page = await console.open({ global: true, accountName: null });
  await expect(tag(page)).toHaveText("111122223333");
  await console.seed("local", {
    "name:444455556666": "shop-prod",
    "name:777788889999": "shop-prod",
  });
  await page.goto(console.optionsUrl);
  await expect(page.getByRole("radio", { name: "111122223333 本番" })).toBeVisible();
  for (const name of [/^shop-prod 444455556666/, /^shop-prod 777788889999/])
    await expect(page.getByRole("button", { name })).toBeVisible();
});

test("強制カラーでも、環境の色を選べる", async ({ console }) => {
  const page = await openOptions(console, /^本番/);
  await page.emulateMedia({ forcedColors: "active" });
  const red = page.locator(".colors input").first();
  await expect(red).toHaveCSS("background-color", "rgb(242, 57, 75)");
  await expect(red).not.toHaveCSS("box-shadow", "none");
});

test.describe("英語", () => {
  test.use({ language: "en" });
  test("何も選ばなければ英語で、日本語に切り替えると、開いている画面と区分の名前も替わる", async ({
    console,
  }) => {
    const page = await console.open();
    await expect(tag(page)).toHaveText("Production shop-prod");
    const options = await openOptions(console, /^Staging/);
    // 色を変えて区分の一覧が保存されたあとでも、名前は言語に付いてくる
    await options.getByRole("group", { name: "Staging Color" }).getByTitle("Blue").click();
    await options.getByRole("button", { name: /^Development/ }).click();
    await setting(options, "Development Label").fill("Playground");
    await options.keyboard.press("Enter");
    await options.getByRole("radio", { name: "日本語" }).click();
    await expect(tag(page)).toHaveText("本番 shop-prod");
    await expect(options.getByRole("heading", { name: "アカウント" })).toBeVisible();
    await expect(options.locator("html")).toHaveAttribute("lang", "ja");
    await expect(options.getByRole("button", { name: /^検証/ })).toBeVisible();
    await expect(setting(options, "Playground 区分の名前")).toHaveValue("Playground");
  });
  test("札と付け替えの画面を英語で出す", async ({ console }) => {
    await console.seed("local", usesOregon("shop-prod"));
    const page = await console.open({ region: "ap-northeast-1" });
    await expect(tag(page)).toHaveText("東京, usually オレゴンProduction shop-prod");
    await tag(page).click();
    await expect(page.getByRole("radio", { name: "Don't notify" })).toBeAttached();
  });
  test("狭い見本でも、札の位置の選択肢が重ならない", async ({ console }) => {
    await console.seed("local", usesOregon("shop-payment-gateway-integration-prod"));
    const page = await openOptions(console, /^shop-payment/);
    for (const width of [1036, 520, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const name of ["Top center", "Top left", "Top right", "Bottom left", "Bottom right"]) {
        const position = page.getByRole("radio", { name });
        await position.click({ timeout: 1500 });
        await expect(position).toBeChecked();
      }
    }
  });
});

test.describe("AI エージェント（WebMCP）", () => {
  test.use({ webmcp: true, language: "en" });

  /** エージェントと同じ入口から道具を呼ぶ。断られたら、その文を返す */
  const call = (page: Page, name: string, input: object = {}) =>
    page.evaluate(
      async ([toolName, args]) => {
        const context = document.modelContext as unknown as {
          getTools: () => Promise<{ name: string }[]>;
          executeTool: (tool: object, args: object) => Promise<unknown>;
        };
        const tool = (await context.getTools()).find((candidate) => candidate.name === toolName);
        if (!tool) throw new Error(`${toolName} が無い`);
        const result = await context.executeTool(tool, args);
        return (typeof result === "string" ? JSON.parse(result) : result) as Record<
          string,
          unknown
        >;
      },
      [name, input] as const,
    );

  test("区分を作り、アカウントと見た目を変えると、画面にも出る", async ({ console }) => {
    await console.seed("local", usesOregon("shop-billing"));
    const page = await console.open({ accountName: "shop-billing" });
    await expect(tag(page)).toHaveText("shop-billing");
    const options = await console.context.newPage();
    await options.goto(console.optionsUrl);
    await expect(options.getByRole("heading", { name: "Set up with an AI agent" })).toBeVisible();

    expect(await call(options, "get_settings")).toMatchObject({
      labels: [{ id: "prod" }, { id: "stg" }, { id: "dev" }],
      accounts: [{ accountId: "111122223333", labelId: null, usualRegion: "us-west-2" }],
    });
    const { saved } = await call(options, "save_label", {
      name: "Shared",
      color: "blue",
      highlightStyles: ["corners", "header"],
    });
    const { id } = saved as { id: string };
    const accountId = "111122223333";
    const set = (change: object) =>
      call(options, "set_accounts", { accounts: [{ accountId, ...change }] });
    await set({ labelId: id });
    await expect(tag(page)).toHaveText("Shared shop-billing");
    await expect(marks(page)).toHaveCount(2);
    await expect(options.getByRole("button", { name: /^Shared 1/ })).toBeVisible();
    expect(await call(options, "save_label", { id, highlightStyles: ["glow"] })).toMatchObject({
      accountsWithThisLabel: [{ accountId }],
    });
    await expect(page.locator(".mark.glow")).toBeVisible();
    await expect(marks(page)).toHaveCount(1);

    // アカウントだけの見た目。渡した項目だけが変わり、label で区分に従う形へ戻る
    await set({ color: "pink" });
    await expect(page.locator("aws-console-frame .root")).toHaveCSS("--group", "#e95fa8");
    expect(await set({ highlightStyles: [] })).toMatchObject({
      accounts: [{ color: "pink", highlightStyles: [], ownLook: ["color", "highlightStyles"] }],
    });
    await expect(marks(page)).toHaveCount(0);
    await set({ color: "label", highlightStyles: "label" });
    await expect(marks(page)).toHaveCount(1);
    expect(Object.keys(await console.synced())).not.toContain(`look:${accountId}`);

    await call(options, "set_appearance", { language: "ja", tagPosition: "top-left" });
    await set({ labelId: "stg", usualRegion: "ap-northeast-1" });
    await expect(tag(page)).toHaveText("今はオレゴン。いつもはap-northeast-1検証 shop-billing");
    await set({ labelId: id, usualRegion: "off" });
    await expect(tag(page)).toHaveText("Shared shop-billing");
    await call(options, "delete_label", { id });
    await expect(tag(page)).toHaveText("shop-billing");
  });

  test("合わない入力は、何も変えずに断る", async ({ console }) => {
    await console.seed("local", usesOregon("shop-prod"));
    const options = await console.context.newPage();
    await options.goto(console.optionsUrl);
    await expect(options.getByRole("button", { name: /^shop-prod / })).toBeVisible();
    for (const [name, input] of [
      ["save_label", {}],
      ["save_label", { id: "gone", color: "red" }],
      ["save_label", { id: "prod", color: "gold" }],
      ["save_label", { id: "prod", name: " " }],
      ["save_label", { id: "prod", highlightStyles: "corners" }],
      ["save_label", { id: "prod", highlightStyles: ["frame"] }],
      ["delete_label", {}],
      ["set_accounts", { accounts: [{ accountId: "444455556666", labelId: "prod" }] }],
      [
        "set_accounts",
        {
          accounts: [
            { accountId: "111122223333", labelId: "dev" },
            { accountId: "111122223333", usualRegion: "Tokyo" },
          ],
        },
      ],
      [
        "set_accounts",
        { accounts: [{ accountId: "111122223333", labelId: "dev", color: "gold" }] },
      ],
      ["set_appearance", { language: "ja", tagPosition: "center" }],
    ] as const)
      await expect(
        call(options, name, input),
        `${name} ${JSON.stringify(input)}`,
      ).rejects.toThrow();
    expect(await console.synced()).toEqual({});
  });

  test("AWS の画面には道具を出さない", async ({ console }) => {
    const page = await console.open();
    await expect(tag(page)).toBeVisible();
    expect(
      await page.evaluate(async () => {
        const context = document.modelContext as unknown as { getTools: () => Promise<unknown[]> };
        return (await context.getTools()).length;
      }),
    ).toBe(0);
  });
});
