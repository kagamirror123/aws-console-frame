// AWS アクセスポータルのまね。2026-12-28 に実物で確かめた作りのうち、拡張が頼っている所だけを写す。
// 名前と番号はすべて架空のもの
import type { Lang } from "./fake-console";

/** 21個のうち11個は名前で決まり、10個が残る。先頭の5個は、同じ名前の -dev などがあるので本番らしい */
export const ACCOUNTS = [
  "shop",
  "shop-pay",
  "shop-mail",
  "shop-stock",
  "shop-search",
  "Shop Billing",
  "Shop Audit",
  "shop-network",
  "shop-backup",
  "shop-partner",
  "shop-map-prod",
  "shop-pay-stg",
  "shop-dev",
  "shop-pay-dev",
  "shop-mail-dev",
  "shop-stock-dev",
  "shop-search-dev",
  "shop-map-dev",
  "shop-report-dev",
  "shop-app-dev-load",
  "shop-lab-sandbox",
].map((name, i) => ({ accountId: `11112222${String(i + 1).padStart(4, "0")}`, name }));

/** ポータルで取り込んだあとの保存内容 */
export const imported = (accounts: readonly { accountId: string; name: string }[] = ACCOUNTS) =>
  Object.fromEntries(accounts.map(({ accountId, name }) => [`name:${accountId}`, name]));

export const PORTAL = "https://d-1234567890.awsapps.com";

export interface FakePortal {
  accounts?: readonly { accountId: string; name: string }[];
  /** 一覧が描かれるまでの時間 */
  delay?: number;
  /** AWS が目印の data-testid を外したとき */
  bare?: boolean;
  dark?: boolean;
  lang?: Lang;
}

export function fakePortal(options: FakePortal): string {
  const { accounts = ACCOUNTS, delay = 300, bare = false, dark = false, lang = "ja" } = options;
  const title = lang === "ja" ? "AWS アカウント" : "AWS accounts";
  const id = (value: string) => (bare ? "" : ` data-testid="${value}"`);
  const rows = accounts
    .map(
      ({ accountId, name }) =>
        `<tr><th scope="row"><div${id("account-list-cell")} role="button" tabindex="0">\n${name}\n</div></th><td><a${id("account-federation-link")} href="#">${accountId}</a></td><td>${name.toLowerCase().replaceAll(" ", "-")}@example.com</td></tr>`,
    )
    .join("");
  const list = `<h1>${title} (${accounts.length})</h1><table><tbody>${rows}</tbody></table>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-t'; style-src 'nonce-t'">
<title>AWS access portal</title><style nonce="t">
:root{--bg:#fff;--fg:#16191f;--ln:#d9dee4}.awsui-polaris-dark-mode{--bg:#161d26;--fg:#e6eaef;--ln:#333f4d}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui}
header{background:#161d26;color:#eef1f5;padding:14px 32px}main{padding:24px 32px}h1{font-size:22px}
table{width:100%;border-collapse:collapse}th,td{padding:9px 12px;border-bottom:1px solid var(--ln);text-align:left;font-weight:400}
</style></head><body class="${dark ? "awsui-polaris-dark-mode" : ""}"><header>AWS access portal</header><main></main>
<script nonce="t">setTimeout(()=>{document.querySelector("main").innerHTML=${JSON.stringify(list)}},${delay})</script></body></html>`;
}
