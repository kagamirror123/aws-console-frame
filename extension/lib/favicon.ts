// タブのアイコンに区分の色の印を足す。元のアイコンは残し、どのサービスかも分かるようにする
const ICON = 'link[rel~="icon"]';
/** 印を付けた SVG の目印。同じ拡張が2つ入っていても、互いの印を包み合わない */
const MARK = "aws-console-frame-badge";
/** 取得に失敗したとき、同じアイコンを試す回数の上限 */
const MAX_ATTEMPTS = 5;

/** 読めなかったとき（アイコンが無い、取得に失敗した）は null */
async function toDataUrl(href: string): Promise<string | null> {
  if (href === "") return null;
  try {
    const response = await fetch(href);
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const type = response.headers.get("content-type") ?? "image/svg+xml";
    return `data:${type};base64,${bytes.toBase64()}`;
  } catch {
    return null;
  }
}

/** 右下を丸く抜いて点を置く。抜くのは、元のアイコンの色と点を混ざらせないため */
export function badgedIcon(original: string | null, color: string): string {
  const body =
    original === null
      ? `<rect x="2" y="2" width="28" height="28" rx="7" fill="${color}"/>`
      : `<mask id="m"><path fill="#fff" d="M0 0h32v32H0z"/><circle cx="25" cy="25" r="9"/></mask><image href="${original}" width="32" height="32" mask="url(#m)"/><circle cx="25" cy="25" r="6.5" fill="${color}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" id="${MARK}" viewBox="0 0 32 32">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * アイコンを今の区分の色に合わせる関数を作る。AWS が書き換えることがあるので、定期的に呼んで合わせ直す。
 * 取れたアイコンは覚えて使い回すので、書き換え合いになっても通信は増えない
 */
export function createFavicon(doc: Document): (color: string) => Promise<void> {
  /** 元のアイコンの href → 中身 */
  const images = new Map<string, Promise<string | null>>();
  /** 自分が書いた href → 元の href */
  const originals = new Map<string, string>();
  const attempts = new Map<string, number>();
  let wanted: string;

  const load = (href: string) => {
    const known = images.get(href);
    if (known) return known;
    const attempt = (attempts.get(href) ?? 0) + 1;
    attempts.set(href, attempt);
    const image = toDataUrl(href).then((data) => {
      // 失敗は覚えず、次に呼ばれたときに取り直す
      if (data === null && attempt < MAX_ATTEMPTS) images.delete(href);
      return data;
    });
    images.set(href, image);
    return image;
  };

  return async (color) => {
    wanted = color;
    let link = doc.querySelector<HTMLLinkElement>(ICON);
    if (!link) {
      link = doc.createElement("link");
      link.rel = "icon";
      doc.head.append(link);
    }
    const before = link.href;
    if (before.includes(MARK) && !originals.has(before)) return;
    const original = originals.get(before) ?? before;
    const next = badgedIcon(await load(original), color);
    // 取得を待つあいだに色やアイコンが変わっていたら、次の呼び出しに任せる
    if (wanted !== color || link.href !== before || next === before) return;
    originals.set(next, original);
    link.type = "image/svg+xml";
    link.href = next;
  };
}
