// アクセスポータルからの取り込みと、取り込んだアカウントを分けて設定するまで
import type { Page } from "@playwright/test";
import { ACCOUNTS, imported, PORTAL } from "./fake-portal";
import { expect, test, type Harness } from "./harness";

const notice = (page: Page) => page.locator("aws-console-frame-import .notice");
const idOf = (name: string) => ACCOUNTS.find((account) => account.name === name)?.accountId ?? "";
const circle = (page: Page, account: string, group: string) =>
  page.getByRole("radio", { name: `${account} ${idOf(account)} ${group}`, exact: true });
const names = async ({ worker }: Harness) =>
  Object.fromEntries(
    Object.entries(await worker.evaluate(() => chrome.storage.local.get())).filter(([key]) =>
      key.startsWith("name:"),
    ),
  );
const options = async (console: Harness) => {
  const page = await console.context.newPage();
  await page.goto(console.optionsUrl);
  return page;
};

test("21個を取り込み、分けて、区分とアカウントの見た目を変えるまで", async ({ console }) => {
  const portal = await console.openPortal();
  await console.clickIcon(portal);
  await expect(notice(portal)).toContainText("21個を取り込みました");
  await expect(notice(portal)).toContainText("残りは10個です");
  expect(await names(console)).toEqual(imported());
  // 番号と名前のほかに残すのは、ポータルの URL だけ。メールアドレスも、# から後ろも残さない
  const saved = JSON.stringify(await console.worker.evaluate(() => chrome.storage.local.get()));
  expect(saved).toContain(`"${PORTAL}/start/"`);
  expect(saved).not.toMatch(/@|tab=accounts/);
  expect(await console.synced()).toEqual({});

  const opened = console.context.waitForEvent("page");
  await notice(portal).getByRole("button", { name: "残りを分ける" }).click();
  const page = await opened;
  const rows = page.getByRole("rowheader");
  await expect(rows).toHaveCount(10);
  await expect(page.getByRole("heading", { name: "まだ分けていない 10" })).toBeVisible();

  // 本番のようなものは、押すまで入れず、まとめて入れられる
  await expect(page.locator("[data-likely]")).toHaveCount(5);
  await page.getByRole("button", { name: "本番に入れる（5個）" }).click();
  await expect(circle(page, "shop-pay", "本番")).toBeChecked();
  await expect(page.locator("[data-likely]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^本番 6/ })).toBeVisible();

  // 押した行はその場に残り、同じ行で選び直せる
  const before = await rows.allTextContents();
  await circle(page, "shop-network", "本番").click();
  await circle(page, "shop-network", "検証").click();
  await expect(circle(page, "shop-network", "検証")).toBeChecked();
  await expect(circle(page, "shop-network", "本番")).not.toBeChecked();
  expect(await rows.allTextContents()).toEqual(before);

  // 「＋」で、区分を作りながら入れる
  await page.getByRole("button", { name: "Shop Billing 新しい区分" }).click();
  await expect(page.getByRole("textbox", { name: "新しい区分 区分の名前" })).toBeFocused();
  await page.keyboard.type("管理");
  await page.keyboard.press("Enter");
  await expect(circle(page, "Shop Billing", "管理")).toBeChecked();
  await expect(circle(page, "Shop Billing", "管理")).toBeFocused();
  for (const name of ["Shop Audit", "shop-network", "shop-backup"])
    await circle(page, name, "管理").click();
  await expect(page.getByRole("heading", { name: "まだ分けていない 1" })).toBeVisible();

  // 全部に区分が付いたら、一覧だけになる
  await circle(page, "shop-partner", "開発").click();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("全部のアカウントに区分が付きました。");
  await expect(page.getByRole("heading", { name: "アカウント 21" })).toBeFocused();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    /^本番 6/,
    /^検証 1/,
    /^開発 10/,
    /^管理 4/,
  ]);

  // 区分の見た目
  await page.getByRole("button", { name: /^管理/ }).click();
  await page.getByRole("checkbox", { name: "四隅" }).click();
  const shop = await console.open({
    accountId: idOf("Shop Audit"),
    accountName: "Shop Audit",
  });
  await expect(shop.locator("button.tag")).toHaveText("管理 Shop Audit");
  await expect(shop.locator(".mark")).toHaveCount(1);

  // アカウントだけの見た目。変えた項目だけを持ち、残りは区分に従う
  await page.getByRole("button", { name: /^Shop Audit/ }).click();
  await page.getByRole("radio", { name: "このアカウントだけ変える" }).click({ force: true });
  await page.getByRole("radio", { name: "桃" }).click();
  await expect(shop.locator("aws-console-frame .root")).toHaveCSS("--group", "#e95fa8");
  await expect(page.getByRole("button", { name: /^Shop Audit/ })).toContainText("個別の見た目");
  expect((await console.synced())[`look:${idOf("Shop Audit")}`]).toEqual({ color: "pink" });
  await page.getByRole("button", { name: /^管理/ }).click();
  await page.getByRole("checkbox", { name: "縁の光" }).click();
  await expect(shop.locator(".mark")).toHaveCount(2);
  await expect(shop.locator("aws-console-frame .root")).toHaveCSS("--group", "#e95fa8");

  // 区分と同じに戻す
  await page.getByRole("button", { name: /^Shop Audit/ }).click();
  await page.getByRole("radio", { name: "区分と同じ" }).click({ force: true });
  await expect(shop.locator("aws-console-frame .root")).toHaveCSS("--group", "#d3b11f");
  expect(await console.synced()).not.toHaveProperty([`look:${idOf("Shop Audit")}`]);
});

test("キー操作だけで分けられる", async ({ console }) => {
  await console.seed("local", imported(ACCOUNTS.slice(5, 8)));
  const page = await options(console);
  await expect(page.getByRole("rowheader")).toHaveCount(3);
  await circle(page, "Shop Audit", "本番").focus();
  await page.keyboard.press("Space");
  await expect(circle(page, "Shop Audit", "本番")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(circle(page, "Shop Audit", "検証")).toBeChecked();
  // 次の Tab は「＋」、その次は隣の行
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Shop Audit 新しい区分" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(circle(page, "Shop Billing", "本番")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.keyboard.type("管理");
  await page.keyboard.press("Enter");
  await expect(circle(page, "Shop Billing", "管理")).toBeFocused();
  await circle(page, "shop-network", "本番").focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "アカウント 3" })).toBeFocused();

  // 一覧から設定を開き、区分を替えると、行が移っても続きができる
  await page.getByRole("button", { name: /^shop-network/ }).press("Enter");
  const groups = page.getByRole("group", { name: "shop-network" }).getByRole("group");
  await groups.getByRole("radio", { name: "本番", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(groups.getByRole("radio", { name: "検証", exact: true })).toBeFocused();
  await expect(groups.getByRole("radio", { name: "検証", exact: true })).toBeChecked();
});

test("最後の1個を「＋」で入れても、区分に名前を付けられる", async ({ console }) => {
  await console.seed("local", imported(ACCOUNTS.slice(5, 6)));
  const page = await options(console);
  await page.getByRole("button", { name: "Shop Billing 新しい区分" }).click();
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.keyboard.type("管理");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^管理 1/ })).toBeVisible();
});

test("狭い画面では、区分の名前を添えて並べ、「＋」でも作れる", async ({ console }) => {
  await console.seed("local", imported());
  const page = await options(console);
  await page.setViewportSize({ width: 480, height: 900 });
  await page
    .getByRole("row", { name: /shop-partner/ })
    .getByText("開発")
    .click();
  await expect(circle(page, "shop-partner", "開発")).toBeChecked();
  await page.getByRole("button", { name: "Shop Billing 新しい区分" }).click();
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.keyboard.type("管理");
  await page.keyboard.press("Enter");
  await expect(circle(page, "Shop Billing", "管理")).toBeChecked();
});

test("決めた区分・リージョン・見た目は、もう一度取り込んでも変わらない", async ({ console }) => {
  const accountId = idOf("shop-pay");
  const chosen = {
    [`group:${accountId}`]: "dev",
    [`region:${accountId}`]: { code: "us-west-2", name: "オレゴン" },
    [`look:${accountId}`]: { marks: ["glow"] },
  };
  await console.seed("sync", chosen);
  await console.seed("local", { [`name:${accountId}`]: "old-name", [`alias:${accountId}`]: "x" });
  const portal = await console.openPortal();
  for (let i = 0; i < 2; i += 1) {
    await console.clickIcon(portal);
    await expect(notice(portal)).toContainText("21個を取り込みました");
  }
  await expect(notice(portal)).toHaveCount(1);
  expect(await console.synced()).toEqual(chosen);
  expect(await names(console)).toEqual(imported());
  expect(
    await console.worker.evaluate((key) => chrome.storage.local.get(key), `alias:${accountId}`),
  ).toEqual({ [`alias:${accountId}`]: "x" });
});

test("目印の data-testid が無くなっても読める", async ({ console }) => {
  const portal = await console.openPortal({ bare: true });
  await console.clickIcon(portal);
  await expect(notice(portal)).toContainText("21個を取り込みました");
  expect(await names(console)).toEqual(imported());
});

test("1つも読めないときは、そう知らせ、何も残さない", async ({ console }) => {
  const portal = await console.openPortal({ accounts: [] });
  await console.clickIcon(portal);
  await expect(notice(portal)).toContainText("アカウントを読めませんでした");
  expect(await console.worker.evaluate(() => chrome.storage.local.get())).toEqual({});
  await notice(portal).getByRole("button", { name: "閉じる" }).click();
  await expect(notice(portal)).toHaveCount(0);
});

test("ポータルのほかで押すと、設定画面が開く", async ({ console }) => {
  const page = await console.open();
  const opened = console.context.waitForEvent("page");
  await console.clickIcon(page);
  await (await opened).waitForURL(console.optionsUrl);
});

test("自動を許していないポータルでは、押すまで読まない", async ({ console }) => {
  const portal = await console.openPortal();
  await expect(portal.getByRole("table")).toBeVisible();
  await portal.waitForTimeout(1500);
  expect(await names(console)).toEqual({});
  // 押したあとも、次のページは押すまで読まない
  await console.clickIcon(portal);
  await expect(notice(portal)).toBeVisible();
  await portal.evaluate(() => {
    const cells = document.querySelectorAll("tr:first-child td");
    if (cells[0]) cells[0].textContent = "999988887777";
  });
  await portal.waitForTimeout(1500);
  expect(await names(console)).toEqual(imported());
});

test("知らせのボタンで、そのポータル1つの許可を尋ねる", async ({ console }) => {
  // 許可を尋ねる窓は試験から押せないので、呼んだことと、操作なしだと断られていないことを見る
  await console.worker.evaluate(() => {
    const log: unknown[] = [];
    Object.assign(globalThis, { log });
    const request = chrome.permissions.request.bind(chrome.permissions);
    chrome.permissions.request = ((permissions: chrome.permissions.Permissions) => {
      log.push(permissions);
      const answer = request(permissions);
      answer.catch((error: unknown) => log.push(String(error)));
      return answer;
    }) as typeof chrome.permissions.request;
  });
  const portal = await console.openPortal();
  await console.clickIcon(portal);
  const auto = notice(portal).getByRole("button", { name: "次から自動で取り込む" });
  await expect(auto).toBeVisible();
  // ページのスクリプトから押したことにされても、尋ねない
  await portal.evaluate(() => {
    const root = document.querySelector("aws-console-frame-import")?.shadowRoot;
    root?.querySelector<HTMLButtonElement>(".quiet")?.click();
  });
  // アイコンを押した操作の効き目（5秒）が切れても、ボタンの操作だけで通る
  await portal.waitForTimeout(5500);
  await auto.click();
  await portal.waitForTimeout(1000);
  expect(
    await console.worker.evaluate(() => (globalThis as unknown as { log: unknown[] }).log),
  ).toEqual([{ origins: [`${PORTAL}/*`] }]);
});

test("知らせに、アクセシビリティの違反が無い", async ({ console }) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const dark of [false, true]) {
    const portal = await console.openPortal({ dark });
    await console.clickIcon(portal);
    await expect(notice(portal)).toBeVisible();
    const result = await new AxeBuilder({ page: portal })
      .include("aws-console-frame-import")
      .analyze();
    expect(result.violations).toEqual([]);
  }
});

test.describe("自動の取り込みを許したとき", () => {
  test.use({ portalAllowed: true });

  const registered = ({ worker }: Harness) =>
    worker.evaluate(async () =>
      (await chrome.scripting.getRegisteredContentScripts()).map(({ matches }) => matches),
    );

  test("開くだけで取り込み、新しいアカウントがあったときだけ知らせる", async ({ console }) => {
    await expect.poll(() => registered(console)).toEqual([[`${PORTAL}/*`]]);
    const portal = await console.openPortal({ accounts: ACCOUNTS.slice(0, 20), delay: 1200 });
    await expect(notice(portal)).toContainText("新しいアカウントを20個取り込みました");
    await expect(notice(portal).getByRole("button", { name: "自動" })).toHaveCount(0);
    await console.openPortal({ accounts: ACCOUNTS.slice(0, 20) }, portal);
    await portal.waitForTimeout(2000);
    await expect(notice(portal)).toHaveCount(0);
    await console.openPortal({}, portal);
    await expect(notice(portal)).toContainText("新しいアカウントを1個取り込みました");
    expect(await names(console)).toEqual(imported());
    // 自動のときも、押せば今の一覧を取り込む
    await console.clickIcon(portal);
    await expect(notice(portal)).toContainText("21個を取り込みました");
    await expect(notice(portal)).toHaveCount(1);

    const page = await options(console);
    await expect(page.getByRole("checkbox", { name: /開くたびに取り込む/ })).toBeChecked();
    await expect(page.getByRole("link", { name: /ポータルを開く/ })).toHaveAttribute(
      "href",
      `${PORTAL}/start/`,
    );
  });

  test("Chrome の画面で許可を取り消すと止まり、戻すとまた動く", async ({ console }) => {
    await expect.poll(() => registered(console)).toHaveLength(1);
    const settings = await console.context.newPage();
    await settings.goto("chrome://extensions");
    const access = (hostAccess: string) =>
      settings.evaluate(
        ([extensionId, value]) => {
          const { developerPrivate } = chrome as unknown as {
            developerPrivate: { updateExtensionConfiguration: (update: object) => Promise<void> };
          };
          return developerPrivate.updateExtensionConfiguration({ extensionId, hostAccess: value });
        },
        [new URL(console.worker.url()).host, hostAccess] as const,
      );
    await access("ON_CLICK");
    await expect.poll(() => registered(console)).toEqual([]);
    const portal = await console.openPortal();
    await portal.waitForTimeout(1500);
    expect(await names(console)).toEqual({});
    await access("ON_ALL_SITES");
    await expect.poll(() => registered(console)).toHaveLength(1);
    await console.openPortal({}, portal);
    await expect(notice(portal)).toBeVisible();
  });
});

test("1.0.0 の保存内容を引き継ぎ、足した語だけを捨てる", async ({ console }) => {
  const [first] = ACCOUNTS;
  await console.seed("local", {
    ...imported(ACCOUNTS.slice(0, 1)),
    "name:444455556666": "shop-prod",
    "name:777788889999": "shop-billing",
  });
  await console.seed("sync", {
    "mark:corners": false,
    "mark:glow": true,
    groups: [
      { id: "prod", name: null, color: "violet", highlight: true, words: ["prod", "live"] },
      { id: "stg", name: "リハーサル", color: "orange", highlight: false, words: ["stg"] },
      { id: "a1b2c3d4", name: "請求", color: "blue", highlight: true, words: ["billing"] },
    ],
    [`group:${first?.accountId}`]: "a1b2c3d4",
    [`region:${first?.accountId}`]: { code: "us-west-2", name: "オレゴン" },
  });
  const shop = await console.open({ accountId: "444455556666", accountName: "shop-prod" });
  await expect(shop.locator("button.tag")).toHaveText("本番 shop-prod");
  await expect(shop.locator(".mark.glow")).toBeVisible();
  await expect(shop.locator(".mark.header")).toBeVisible();
  await expect(shop.locator(".mark")).toHaveCount(2);

  const page = await options(console);
  await expect(page.getByRole("heading", { level: 3, name: /札だけ|縁の光/ })).toHaveText(
    [/^本番 1縁の光・ヘッダーの色$/, /^リハーサル 0札だけ$/, /^請求 1縁の光・ヘッダーの色$/].map(
      (pattern) => new RegExp(pattern.source.replace(/(\d)/, "$1 ?")),
    ),
  );
  await expect(page.getByRole("button", { name: /^shop 111122220001/ })).toContainText("オレゴン");
  // 足した語（billing）で入っていたものは、分け直しになる
  await expect(page.getByRole("rowheader")).toHaveText(["shop-billing 777788889999"]);

  // 次に変えたときに新しい形で保存し、古い項目を片付ける
  await page.getByRole("button", { name: /^リハーサル/ }).click();
  await page.getByRole("checkbox", { name: "四隅" }).click();
  await expect
    .poll(async () => (await console.synced())["groups"])
    .toEqual([
      { id: "prod", name: null, color: "violet", marks: ["glow", "header"] },
      { id: "stg", name: "リハーサル", color: "orange", marks: ["corners"] },
      { id: "a1b2c3d4", name: "請求", color: "blue", marks: ["glow", "header"] },
    ]);
  await expect.poll(async () => Object.keys(await console.synced())).not.toContain("mark:glow");
  await expect(shop.locator(".mark")).toHaveCount(2);
});
