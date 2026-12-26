// アカウントの区分と、名前からの決め方。最初の語の表は docs/DESIGN.md の「区分の決め方」と同じにする
import { COLORS, type Color } from "./colors";
import { t, translate, type Language } from "./i18n";

/** アカウントの区分。本番・検証・開発で始まり、使う人が名前を変えたり足したりできる */
export interface Group {
  /** アカウントの付け替えが指す。名前を変えても替わらない */
  id: string;
  name: string;
  color: Color;
  /** 画面に印を出すか。最初は本番だけ */
  highlight: boolean;
  /** アカウント名にこの語があれば、この区分とみなす */
  words: readonly string[];
}

/** 全部を同期の1項目（8KB まで）に収めるための上限 */
export const MAX_GROUPS = 12;
export const MAX_NAME = 20;
export const MAX_WORDS = 120;

export function defaultGroups(language: Language): Group[] {
  return [
    {
      id: "prod",
      name: translate(language, "groupProd"),
      color: "red",
      highlight: true,
      words: ["prod", "production", "prd"],
    },
    {
      id: "stg",
      name: translate(language, "groupStg"),
      color: "orange",
      highlight: false,
      words: ["stg", "stage", "staging"],
    },
    {
      id: "dev",
      name: translate(language, "groupDev"),
      color: "green",
      highlight: false,
      words: ["dev", "develop", "development", "test", "sandbox"],
    },
  ];
}

/** 足したばかりの区分。まだ使っていない色を選んでおく */
export function newGroup(groups: readonly Group[]): Group {
  const used = new Set(groups.map(({ color }) => color));
  return {
    id: crypto.randomUUID().slice(0, 8),
    name: t("groupNew"),
    color: COLORS.find((color) => !used.has(color)) ?? "blue",
    highlight: false,
    words: [],
  };
}

export function parseWords(text: string): string[] {
  return [...new Set(text.split(/[\s,、]+/u).filter((word) => word !== ""))];
}

/** 語の直前にあると意味が裏返る語（non-prod、pre-prod など） */
const NEGATIONS = new Set(["non", "not", "no", "pre"]);

/** 打ち消す語が本番の語につながったもの（nonprod、preproduction など） */
const JOINED = /^(non|pre)(prod|production|prd)$/;

/** 部署や職種の名前で、dev とは別の1語として扱う */
const DEVOPS = /dev[-_ ]?(?:sec[-_ ]?)?ops/gi;

/** 記号・大文字の始まり・数字の境目で区切る。shopProd も prod01 も MyPRODAccount も prod と読める */
function tokenize(text: string): string[] {
  return text
    .replace(DEVOPS, " devops ")
    .replace(/(\p{Ll}|\d)(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .flatMap((token) => JOINED.exec(token)?.slice(1) ?? token)
    .filter((token) => token !== "");
}

/** 当てはまる区分。どの語も無ければ null、打ち消されているか複数にまたがれば "unclear" */
function judge(name: string, groups: readonly Group[]): Group | "unclear" | null {
  const tokens = tokenize(name);
  // 長い語を先に見る。non-prod を語に入れた区分があれば、本番の prod より優先する
  const entries = groups
    .flatMap((group) => group.words.map((word) => ({ group, word: tokenize(word) })))
    .filter(({ word }) => word.length > 0)
    .toSorted((a, b) => b.word.length - a.word.length);
  const found = new Set<Group>();
  for (let i = 0; i < tokens.length;) {
    const matches = entries.filter(({ word }) => word.every((part, n) => tokens[i + n] === part));
    const length = matches[0]?.word.length;
    if (length === undefined) {
      i += 1;
      continue;
    }
    if (NEGATIONS.has(tokens[i - 1] ?? "")) return "unclear";
    for (const { group, word } of matches) if (word.length === length) found.add(group);
    i += length;
  }
  const [only] = found;
  if (only === undefined) return null;
  return found.size === 1 ? only : "unclear";
}

/** 自動で決めた区分と、その根拠 */
export type Verdict = { group: Group; from: "name" | "alias" } | null;

/**
 * 名前から決め、名前に手がかりが無いときだけエイリアスを見る。
 * shop-non-prod のように名前が本番でないと言っているものを、エイリアスで本番にはしない
 */
export function classify(
  name: string | null,
  alias: string | null,
  groups: readonly Group[],
): Verdict {
  for (const [from, text] of [
    ["name", name],
    ["alias", alias],
  ] as const) {
    const group = text === null ? null : judge(text, groups);
    if (group === "unclear") return null;
    if (group !== null) return { group, from };
  }
  return null;
}
