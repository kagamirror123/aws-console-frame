// AWS コンソールの DOM から事実を読む。AWS の作りに依存するのはこのファイルと dock.ts・favicon.ts だけ
import type { CurrentRegion } from "./view";

const ACCOUNT_LABEL = '[data-testid="account-label"]';
const REGION_MENU = '[data-testid="awsc-nav-regions-menu-content"]';

function metaContent(doc: Document, name: string): string | null {
  return doc.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? null;
}

/**
 * この meta にはセッションのトークンも入っているので、JSON として読まず、要る値だけを抜き出す
 */
function sessionValue(doc: Document, key: "accountId" | "accountAlias"): string | null {
  const session = metaContent(doc, "awsc-session-data");
  return session?.match(new RegExp(`"${key}"\\s*:\\s*"([^"]+)"`))?.[1] ?? null;
}

export function readAccountId(doc: Document): string | null {
  const id = sessionValue(doc, "accountId");
  return id !== null && /^\d{12}$/.test(id) ? id : null;
}

/** アカウント名を付けていなくても、エイリアスがあれば名前の代わりにする */
export function readAccountAlias(doc: Document, accountId: string): string | null {
  const alias = sessionValue(doc, "accountAlias");
  return alias === accountId ? null : alias;
}

/**
 * ヘッダーに「名前 (番号)」と出ているときだけ、名前とみなす。読めなければ null。
 * 権限の無いロールでは番号しか出ず、描きかけの間はほかの文字が出ることもあるので、
 * null は「名前が無い」ではなく「今は分からない」として扱う。
 * 「ロール @ アカウント」のような形は、ロールの名前で区分を取り違えるので読まない
 */
export function readAccountName(doc: Document, accountId: string): string | null {
  const label = doc.querySelector(ACCOUNT_LABEL)?.textContent?.trim() ?? "";
  const [, name, digits] = label.match(/^(.+?)\s*\(([\d-]+)\)$/) ?? [];
  if (name === undefined || name.includes(" @ ")) return null;
  return digits?.replaceAll("-", "") === accountId ? name : null;
}

/**
 * リージョンを選べる画面では、ヘッダーのリージョン一覧の項目がリンクになる。
 * IAM や CloudFront のような画面では同じ一覧が押せない項目になるので、表示言語に頼らず見分けられる
 */
export function readRegion(doc: Document): CurrentRegion {
  const menu = doc.querySelector(REGION_MENU);
  if (!menu) return null;
  const links = [...menu.querySelectorAll<HTMLAnchorElement>("a[data-region-id]")];
  if (links.length === 0) return menu.querySelector("li [disabled]") ? "global" : null;

  const code = metaContent(doc, "awsc-mezz-region");
  if (code === null) return null;
  // 項目の中身は「名前」「コード」の順の span。
  // 管理者が一覧から隠したリージョンでも開けるので、見つからなければコードを名前にする
  const link = links.find((candidate) => candidate.dataset["regionId"] === code);
  const name = link?.querySelector("span span")?.textContent?.trim();
  return { code, name: name ? name : code };
}

export function readTheme(doc: Document): "light" | "dark" {
  return doc.body.classList.contains("awsui-polaris-dark-mode") ? "dark" : "light";
}
