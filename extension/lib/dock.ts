// 札の置き場所を決める。AWS のフッターに空きがあればそこへ収め、表やボタンに重ねない
import type { Position } from "./store";

const HEADER = "#awsc-nav-header";
const FOOTER = "#awsc-nav-footer-content";
const MARGIN = 12;
/** 札を縮めても残す、区分の名前のまわりの幅（枠・余白と、押せることを示す山形） */
const CHROME_WIDTH = 54;
/** これより狭い空きには、区分の名前を省いても入れない */
const LEAST_WIDTH = 80;

interface Span {
  left: number;
  right: number;
}

/** 並んでいる項目のあいだで、いちばん広い空き */
export function widestGap(items: readonly Span[], bounds: Span): Span {
  let edge = bounds.left;
  let best: Span = { left: edge, right: edge };
  const consider = (right: number) => {
    if (right - edge > best.right - best.left) best = { left: edge, right };
  };
  for (const item of items.toSorted((a, b) => a.left - b.left)) {
    consider(item.left);
    edge = Math.max(edge, item.right);
  }
  consider(bounds.right);
  return best;
}

/** 画面に見えている項目だけ。狭い画面では、項目が右の外へはみ出している */
function spans(parent: Element, selector: string, width: number): Span[] {
  return [...parent.querySelectorAll(selector)]
    .map((item) => item.getBoundingClientRect())
    .filter((item) => item.width > 0 && item.left < width);
}

/** ヘッダーの下の縁。まだ描かれていないときや、スクロールで隠れているときは 0 */
export function headerBottom(doc: Document): number {
  return Math.max(0, doc.querySelector(HEADER)?.getBoundingClientRect().bottom ?? 0);
}

interface Place {
  x: number;
  y: number;
  /** 空きに収めるために、札をこの幅まで縮める */
  maxWidth?: number;
}

/** 札の左上の座標。画面の左上が原点。minWidth は、札を縮めてよい下限 */
export function dockPosition(
  doc: Document,
  position: Position,
  tag: DOMRect,
  minWidth: number,
): Place {
  const { clientWidth: width, clientHeight: height } = doc.documentElement;
  const atRight = position.endsWith("right");
  const x = atRight ? width - tag.width - MARGIN : MARGIN;

  if (position === "top-center") return { x: (width - tag.width) / 2, y: headerBottom(doc) };
  if (position.startsWith("top")) return { x, y: headerBottom(doc) + MARGIN };

  const footer = doc.querySelector(FOOTER);
  const box = footer?.getBoundingClientRect();
  if (!footer || !box || box.height === 0 || box.top >= height) {
    return { x, y: height - tag.height - MARGIN };
  }
  if (box.height >= tag.height) {
    const visible = { left: Math.max(0, box.left), right: Math.min(width, box.right) };
    // まず何も無い所を探し、狭ければ、押せない文字（著作権表示）の上までは使う。
    // それでも足りなければ、アカウント名、長い区分の名前の順に縮める。フッターの上に出すと、表の「次へ」のようなボタンを隠す
    for (const [selector, minimum] of [
      ["a, button, span", tag.width],
      ["a, button", Math.min(tag.width, minWidth)],
      ["a, button", LEAST_WIDTH],
    ] as const) {
      const gap = widestGap(spans(footer, selector, width), visible);
      const room = gap.right - gap.left - MARGIN * 2;
      if (room < minimum) continue;
      const maxWidth = Math.min(tag.width, room);
      return {
        x: atRight ? gap.right - maxWidth - MARGIN : gap.left + MARGIN,
        y: box.top + (box.height - tag.height) / 2,
        ...(maxWidth < tag.width && { maxWidth }),
      };
    }
  }
  return { x, y: box.top - tag.height - MARGIN };
}

/** 札を今の画面に合わせて置く。何度呼んでも同じ所に落ち着く */
export function placeTag(tag: HTMLElement, position: Position): void {
  // 縮めていない幅で測り直し、画面が広がったら元の幅に戻す
  tag.style.maxInlineSize = "";
  const group = tag.querySelector(".group")?.getBoundingClientRect().width ?? 0;
  const { x, y, maxWidth } = dockPosition(
    tag.ownerDocument,
    position,
    tag.getBoundingClientRect(),
    group + CHROME_WIDTH,
  );
  if (maxWidth !== undefined) tag.style.maxInlineSize = `${Math.floor(maxWidth)}px`;
  const translate = `${Math.round(x)}px ${Math.round(y)}px`;
  if (tag.style.translate !== translate) tag.style.translate = translate;
}
