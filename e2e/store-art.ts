// ストアの画像の版下。中に入る画面は、拡張を動かして撮ったものだけを使う（store.spec.ts）
import { readFileSync } from "node:fs";
import { PALETTE, type Color } from "../extension/lib/colors";
import type { Lang } from "./fake-console";

const FONT = readFileSync(
  "node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2",
).toString("base64");

export const image = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;

interface Shot {
  src: string;
  /** 撮ったときの画面の幅 */
  width: number;
}

/** 四隅の印。拡張が本番に付けるものと同じ形で、絵そのものも囲む */
const corners = (color: string, inset: number, size: number, stroke: number) =>
  ["left top", "right top", "left bottom", "right bottom"]
    .map((corner) => {
      const [x, y] = corner.split(" ");
      return `<i style="position:absolute;${x}:${inset}px;${y}:${inset}px;width:${size}px;height:${size}px;border-${x}:${stroke}px solid ${color};border-${y}:${stroke}px solid ${color};border-${y}-${x}-radius:${stroke * 1.6}px"></i>`;
    })
    .join("");

export const COPY = {
  en: {
    production: [
      "Same button. Different account.",
      "Production gets a frame. Everything else stays quiet.",
    ],
    region: [
      "Where did my functions go?",
      "Check the region. You are in Tokyo, but you usually work in Oregon.",
    ],
    tabs: ["Seven tabs. One is production.", "The dot on the icon tells you before you switch."],
    looks: ["As loud as you like.", "Four styles, eight colors. Mix them or turn them all off."],
    labels: [
      "Your accounts, your labels.",
      "Import the list from your AWS access portal. Sort each account with one click.",
    ],
    marks: ["Corners", "Edge glow", "Header color", "Watermark"],
    dots: ["Production", "Staging", "Development"],
  },
  ja: {
    production: [
      "同じボタン。違うアカウント。",
      "本番だけを、枠で知らせます。ほかは静かなままです。",
    ],
    region: ["関数が、全部消えた？", "ここは東京。いつも使っているのは、オレゴンです。"],
    tabs: ["7枚のタブ。本番は1枚。", "切り替える前に、アイコンの点で分かります。"],
    looks: ["目立たせ方は、好みで。", "4つの見せ方と8つの色。重ねても、全部外しても。"],
    labels: [
      "区分は、自分のことばで。",
      "アクセスポータルから一覧を取り込み、1回押すだけで分けられます。",
    ],
    marks: ["四隅", "縁の光", "ヘッダーの色", "透かし文字"],
    dots: ["本番", "検証", "開発"],
  },
} as const satisfies Record<Lang, unknown>;

const page = (lang: Lang, width: number, height: number, css: string, body: string) =>
  `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>
@font-face{font-family:Archivo;src:url(data:font/woff2;base64,${FONT});font-weight:100 900;font-stretch:62% 125%}
*{box-sizing:border-box;margin:0}
body{position:relative;width:${width}px;height:${height}px;overflow:hidden;font-family:Archivo,"Hiragino Sans",sans-serif;-webkit-font-smoothing:antialiased}
h1{font-size:${lang === "ja" ? 66 : 74}px;line-height:1.04;letter-spacing:${lang === "ja" ? "0" : "-.022em"};font-weight:800;font-stretch:${lang === "ja" ? 100 : 88}%;text-wrap:balance}
p{font-size:29px;line-height:1.4;font-weight:500;margin-top:16px}
.copy{position:absolute;left:72px;right:72px;top:64px}
.window{position:absolute;border-radius:14px;overflow:hidden;background:#dfe3e8;box-shadow:0 14px 34px #0006}
.window>div{display:flex;align-items:center;height:42px;padding:7px 10px 0}
.window>div span{display:flex;align-items:center;gap:9px;height:35px;padding:0 16px 0 12px;border-radius:9px 9px 0 0;background:#fff;color:#16191f;font:500 15px system-ui,"Hiragino Sans"}
.window>div img{width:19px;height:19px}.window>img{display:block;width:100%}
${css}</style>${body}</html>`;

const copy = ([title, text]: readonly [string, string]) =>
  `<div class="copy"><h1>${title}</h1><p>${text}</p></div>`;

const browser = (shot: Shot, icon: string, title: string, style: string) =>
  `<div class="window" style="${style}"><div><span><img src="${icon}">${title}</span></div><img src="${shot.src}"></div>`;

export interface Capture extends Shot {
  icon: string;
  title: string;
}

export function production(lang: Lang, dev: Capture, prod: Capture) {
  return page(
    lang,
    1280,
    800,
    `body{background:#1d0a0e;color:#fff}p{color:#e9bfc3}`,
    `${copy(COPY[lang].production)}
    ${browser(dev, dev.icon, dev.title, "left:72px;top:268px;width:556px")}
    ${browser(prod, prod.icon, prod.title, "left:652px;top:268px;width:556px")}
    ${corners(PALETTE.red, 22, 56, 8)}`,
  );
}

export function region(lang: Lang, shot: Capture, tag: Shot) {
  return page(
    lang,
    1280,
    800,
    `body{background:#ffb02e;color:#1a1203}p{color:#4a3407}
    .tag{position:absolute;left:112px;bottom:78px;width:1056px;border-radius:20px;box-shadow:0 0 0 9px #fff,0 30px 60px #0009;display:block}`,
    `${copy(COPY[lang].region)}
    ${browser(shot, shot.icon, shot.title, "left:190px;top:262px;width:900px")}
    <img class="tag" src="${tag.src}">
    ${corners("#1a1203", 22, 56, 8)}`,
  );
}

export function tabs(lang: Lang, icons: readonly string[]) {
  const dots = (["red", "orange", "green"] as const).map(
    (color, index) =>
      `<li><b style="background:${PALETTE[color]}"></b>${COPY[lang].dots[index]}</li>`,
  );
  return page(
    lang,
    1280,
    800,
    `body{background:#101822;color:#fff}p{color:#a9b6c6}
    .strip{position:absolute;left:-46px;top:280px;display:flex;gap:6px;height:280px;padding:26px 0 0;width:1372px;background:#2b3644}
    .strip span{flex:1;display:grid;place-items:center;border-radius:26px 26px 0 0;background:#3a4757}
    .strip span.on{background:#f4f6f8}.strip img{width:136px;height:136px}
    .bar{position:absolute;left:0;right:0;top:560px;height:22px;background:#f4f6f8}
    ul{position:absolute;left:72px;bottom:98px;display:flex;gap:54px;padding:0;list-style:none;font-size:32px;font-weight:600}
    li{display:flex;align-items:center;gap:16px}li b{width:28px;height:28px;border-radius:50%}`,
    `${copy(COPY[lang].tabs)}
    <div class="strip">${icons.map((icon, index) => `<span${index === 2 ? ' class="on"' : ""}><img src="${icon}"></span>`).join("")}</div><div class="bar"></div>
    <ul>${dots.join("")}</ul>${corners("#ff9900", 22, 56, 8)}`,
  );
}

export function looks(lang: Lang, shots: readonly Shot[]) {
  return page(
    lang,
    1280,
    800,
    `body{background:#1b1430;color:#fff}p{color:#c5b9e6}
    .grid{position:absolute;left:72px;right:72px;top:248px;display:grid;grid-template-columns:1fr 1fr;gap:18px 28px}
    figure img{width:100%;display:block;border-radius:12px;box-shadow:0 14px 34px #0007}
    figcaption{margin-top:10px;font-size:27px;font-weight:700;line-height:1.3}`,
    `${copy(COPY[lang].looks)}<div class="grid">${shots
      .map(
        (shot, index) =>
          `<figure><img src="${shot.src}"><figcaption>${COPY[lang].marks[index]}</figcaption></figure>`,
      )
      .join("")}</div>${corners(PALETTE.violet, 22, 56, 8)}`,
  );
}

export function labels(lang: Lang, table: Shot) {
  return page(
    lang,
    1280,
    800,
    `body{background:#dcebe4;color:#0f231a}p{color:#355546}
    .sheet{position:absolute;left:72px;top:246px;width:1136px;border-radius:18px;overflow:hidden;background:#fff;box-shadow:0 26px 60px #0f231a40}
    .sheet img{width:100%;display:block}`,
    `${copy(COPY[lang].labels)}<div class="sheet"><img src="${table.src}"></div>${corners("#1f8a57", 22, 56, 8)}`,
  );
}

/** 宣伝用のタイル。店頭では小さく出るので、字を入れずに形だけで見せる */
export function promo(width: number, height: number) {
  const wide = width > 1000;
  const card = (color: Color, x: number, y: number, unit: number) => {
    const framed = color === "red";
    const px = (value: number) => `${value * unit}px`;
    const bar = (w: number, tone = "#d3d9e0") =>
      `<b style="display:block;width:${px(w)};height:${px(5)};border-radius:9px;background:${tone}"></b>`;
    const rows = [62, 48, 70, 54]
      .map(
        (w) =>
          `<i style="display:flex;justify-content:space-between;padding:${px(7)} 0;border-top:${px(1)} solid #e3e7ec">${bar(w)}${bar(30)}${bar(22)}</i>`,
      )
      .join("");
    return `<div style="position:absolute;left:${x}px;top:${y}px;width:${px(240)};height:${px(160)};border-radius:${px(9)};background:#fff;overflow:hidden;box-shadow:0 ${px(8)} ${px(22)} #0007">
      <div style="height:${px(28)};background:${framed ? "linear-gradient(90deg,#8a1f2e,#4a1a26)" : "#232f3e"}"></div>
      <div style="padding:${px(13)} ${px(18)}">${bar(84, "#16191f")}<div style="height:${px(10)}"></div>${rows}</div>
      <div style="position:absolute;inset:auto 0 0;height:${px(26)};background:#161d26"></div>
      <div style="position:absolute;right:${px(framed ? 42 : 15)};bottom:${px(4)};display:flex;align-items:center;gap:${px(6)};height:${px(18)};padding:0 ${px(9)};border-radius:${px(5)};border:${px(1.4)} solid ${framed ? PALETTE[color] : "#4b5868"}">
        <b style="width:${px(8)};height:${px(8)};border-radius:50%;background:${PALETTE[color]}"></b>${bar(46, "#e8ebf0")}</div>
      ${framed ? corners(PALETTE.red, 0, 34 * unit, 7 * unit) : ""}</div>`;
  };
  /** 中心からのずれと大きさで置く */
  const at = (color: Color, dx: number, dy: number, unit: number) =>
    card(color, width / 2 + dx - 120 * unit, height / 2 + dy - 80 * unit, unit);
  return page(
    "en",
    width,
    height,
    `body{background:#ff9900}`,
    wide
      ? `${at("blue", -590, -20, 1.7)}${at("violet", 590, -20, 1.7)}${at("green", -330, 0, 2.1)}${at("orange", 330, 0, 2.1)}${at("red", 0, 6, 2.75)}`
      : `${at("green", -96, -20, 0.95)}${at("orange", 96, -20, 0.95)}${at("red", 0, 14, 1.2)}`,
  );
}
