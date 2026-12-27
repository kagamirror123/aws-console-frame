// AWS アクセスポータル（SSO の最初の画面）から、アカウントの名前と番号を読む。ポータルの作りに依存するのはこのファイルだけ

/** 会社ごとの <id>.awsapps.com/start と、新しい <id>.portal.<リージョン>.app.aws */
export function isPortal(url: string | undefined): boolean {
  const { protocol, hostname, pathname } = URL.parse(url ?? "") ?? {};
  if (protocol !== "https:" || hostname === undefined) return false;
  // awsapps.com には、WorkMail など別のサービスの画面もある
  if (hostname.endsWith(".awsapps.com")) return /^\/start(?:\/|$)/.test(pathname ?? "");
  return /\.portal\.[a-z\d-]+\.app\.aws$/.test(hostname);
}

/** 読む許可を求める範囲。そのポータル1つだけにする */
export const portalOrigin = (url: string) => `${new URL(url).origin}/*`;

/** 許可の範囲がポータルのものか。manifest の optional_host_permissions と同じ2つの下だけを見る */
export const isPortalOrigin = (pattern: string) =>
  /^https:\/\/[^/]+\.(?:awsapps\.com|app\.aws)\/\*$/.test(pattern);

const textOf = (element: Element | null | undefined) =>
  element?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/**
 * 表示中の一覧。1行に1アカウントで、先頭のセルが名前、12桁の番号だけの入ったセルが番号。
 * 目印の data-testid が無くなっても読めるよう、番号のセルは中身の形で見つける。メールアドレスは返さない
 */
export function readPortal(doc: Document): { accountId: string; name: string }[] {
  const names = new Map<string, string>();
  for (const row of doc.querySelectorAll('tr, [role="row"]')) {
    const [first, ...rest] = row.children;
    const accountId = rest.map(textOf).find((text) => /^\d{12}$/.test(text));
    const name = textOf(row.querySelector('[data-testid="account-list-cell"]') ?? first);
    if (accountId !== undefined && name !== "") names.set(accountId, name);
  }
  return [...names].map(([accountId, name]) => ({ accountId, name }));
}
