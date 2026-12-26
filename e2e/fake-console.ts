// AWS コンソールのまね。2026-12-26 に実物で確かめた作りのうち、拡張が頼っている所だけを写す。
// 名前と番号はすべて架空のもの
export interface FakePage {
  accountId?: string;
  /** null は、名前の無いアカウント（ヘッダーに番号だけが出る） */
  accountName?: string | null;
  region?: string;
  /** IAM や CloudFront のように、リージョンを選ばない画面 */
  global?: boolean;
  dark?: boolean;
  /** 名前の無いアカウントに付いているエイリアス */
  accountAlias?: string;
  /** 管理者が一覧から隠したリージョン */
  hiddenRegion?: string;
  /** ヘッダーが描かれるまでの時間 */
  headerDelay?: number;
  signedOut?: boolean;
  lang?: Lang;
  /** 本文の差し替え。無ければ関数の一覧を出す */
  main?: string;
  /** 狭い画面で撮るとき、フッターの右側の文字を省く */
  shortFooter?: boolean;
}

export type Lang = "ja" | "en";

type Settled = Required<FakePage>;

export const REGIONS = {
  "us-west-2": "オレゴン",
  "ap-northeast-1": "東京",
  "us-east-1": "バージニア北部",
} as const;

const WORDS = {
  ja: {
    regions: REGIONS,
    global: "グローバル",
    search: "検索",
    title: "関数",
    columns: ["関数名", "ランタイム", "メモリ", "最終更新"],
    updated: "2 日前",
    actions: ["キャンセル", "次へ"],
    feedback: "フィードバック",
    links: ["プライバシー", "規約", "Cookie の設定"],
  },
  en: {
    regions: { "us-west-2": "Oregon", "ap-northeast-1": "Tokyo", "us-east-1": "N. Virginia" },
    global: "Global",
    search: "Search",
    title: "Functions",
    columns: ["Function name", "Runtime", "Memory", "Last modified"],
    updated: "2 days ago",
    actions: ["Cancel", "Next"],
    feedback: "Feedback",
    links: ["Privacy", "Terms", "Cookie preferences"],
  },
} as const;

/** 架空のサービスのアイコン。AWS の公式のアイコンに似せない */
export const SERVICE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#7b8aa0"/><path d="M8 11h16M8 17h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
const ICON_URL = "https://a.b.cdn.console.awsstatic.com/icon/lambda.svg";

function header({ accountId, accountName, region, global, hiddenRegion, lang }: Settled): string {
  const words = WORDS[lang];
  const id = accountId.replace(/(\d{4})(\d{4})(\d{4})/, "$1-$2-$3");
  const label = accountName === null ? id : `${accountName} (${accountId})`;
  const items = Object.entries(words.regions)
    .filter(([code]) => code !== hiddenRegion)
    .map(([code, name]) => {
      const text = `<span><span>${name}</span><span>${code}</span></span>`;
      return global
        ? `<li><span disabled>${text}</span></li>`
        : `<li><a href="#" data-region-id="${code}">${text}</a></li>`;
    })
    .join("");
  const current = global ? words.global : words.regions[region as keyof typeof REGIONS];
  return `<nav><b>aws</b><span class="search">${words.search}</span><button>${current}</button>
    <button id="nav-usernameMenu"><span data-testid="account-label">${label}</span></button></nav>
    <div data-testid="awsc-nav-regions-menu-content" hidden><ul id="menu--regions">${items}</ul></div>
    <div class="favorites">Lambda　CloudWatch　S3　DynamoDB</div>`;
}

export function fakeConsole(options: FakePage): string {
  const page: Settled = {
    accountId: "111122223333",
    accountName: "shop-prod",
    region: "us-west-2",
    global: false,
    dark: false,
    accountAlias: options.accountId ?? "111122223333",
    hiddenRegion: "",
    headerDelay: 0,
    signedOut: false,
    lang: "ja",
    main: "",
    shortFooter: false,
    ...options,
  };
  const words = WORDS[page.lang];
  const session = JSON.stringify({
    infrastructureRegion: page.region,
    accountId: page.accountId,
    identityToken: "fake-token",
    accountAlias: page.accountAlias,
  }).replaceAll('"', "&quot;");
  const rows = ["order-api", "order-worker", "stock-sync", "mail-sender", "report-daily"]
    .flatMap((name) => [name, `${name}-v2`, `${name}-retry`])
    .map(
      (name) =>
        `<tr><td>${name}</td><td>Node.js 26</td><td>128 MB</td><td>${words.updated}</td></tr>`,
    )
    .join("");

  const list = `<h1>${words.title} (15)</h1><table><tr>${words.columns.map((name) => `<th>${name}</th>`).join("")}</tr>${rows}</table>
<div class="actions"><button>${words.actions[0]}</button><button id="next">${words.actions[1]}</button></div>`;

  const links = `<span>© 2026, Amazon Web Services, Inc.</span><a>${words.links[0]}</a><a>${words.links[1]}</a><button>${words.links[2]}</button>`;

  return `<!doctype html><html lang="${page.lang}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-t'; style-src 'nonce-t'; img-src 'self' data: https://*.awsstatic.com; connect-src 'self'">
${page.signedOut ? "" : `<meta name="awsc-session-data" content="${session}">`}
<meta name="awsc-mezz-region" content="${page.global ? "us-east-1" : page.region}">
<link rel="icon" href="${ICON_URL}"><title>${words.title} | Lambda</title>
<style nonce="t">
:root{--bg:#fff;--fg:#16191f;--sub:#5f6b7a;--ln:#d9dee4}
.awsui-polaris-dark-mode{--bg:#161d26;--fg:#e6eaef;--sub:#9aa7b5;--ln:#333f4d}
*{box-sizing:border-box}body{margin:0;font:14px/1.5 system-ui;background:var(--bg);color:var(--fg);height:100vh;display:flex;flex-direction:column}
#awsc-nav-header{background:#161d26;color:#eef1f5;height:85px}nav{height:50px;display:flex;gap:16px;align-items:center;padding:0 16px}
nav button{all:unset}.search{flex:1;border:1px solid #687789;border-radius:8px;padding:4px 12px;color:#9aa7b5;max-width:460px;margin-right:auto}
.favorites{padding:5px 16px;font-size:13px}main{flex:1;overflow:auto;padding:20px 28px}h1{font-size:22px;margin:0 0 14px}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:9px 12px;border-bottom:1px solid var(--ln)}
.actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.ask p{margin:0;color:var(--sub);font-size:15px}.ask .actions{margin-top:26px}.ask .actions button{font:600 15px system-ui;padding:8px 24px;border-radius:20px}.ask .actions button:last-child{background:#ff9900;border-color:#ff9900;color:#16191f}
.empty{border-top:1px solid var(--ln);padding-top:44px;text-align:center;color:var(--sub);font-size:17px}
.actions button{border-radius:16px;border:1px solid #1668d8;padding:5px 18px;background:none;color:#4c9aff}
#awsc-nav-footer-content{height:34px;background:#161d26;color:#d5dbe3;display:flex;align-items:center;gap:24px;padding:0 16px;font-size:12px;white-space:nowrap}
#awsc-nav-footer-content>span{margin-left:auto}#awsc-nav-footer-content button{all:unset}
</style></head>
<body class="${page.dark ? "awsui-polaris-dark-mode" : ""}">
<div id="awsc-nav-header"></div>
<main id="app">${page.main || list}</main>
<div id="awsc-nav-footer-content"><button>CloudShell</button><button>${words.feedback}</button>${page.shortFooter ? "" : links}</div>
<script nonce="t">setTimeout(()=>{document.querySelector("#awsc-nav-header").innerHTML=${JSON.stringify(page.signedOut ? "" : header(page))}},${page.headerDelay})</script>
</body></html>`;
}
