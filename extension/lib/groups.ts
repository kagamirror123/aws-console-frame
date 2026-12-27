// アカウントの区分と、名前からの決め方。最初の語の表は docs/DESIGN.md の「区分の決め方」と同じにする
import { COLORS, type Color } from "./colors";
import { t, translate, type Language } from "./i18n";
import type { Mark } from "./marks";

/** アカウントの区分。本番・検証・開発で始まり、使う人が名前を変えたり足したりできる */
export interface Group {
  /** アカウントの付け替えが指す。名前を変えても替わらない */
  id: string;
  name: string;
  color: Color;
  /** 画面に付ける印。空なら札だけを出す。最初は本番だけに付ける */
  marks: readonly Mark[];
}

/**
 * 名前にこの語があれば、その id の区分とみなす。
 * 利用者には変えさせず、最初の3区分だけに結び付ける（区分の名前を変えても続き、区分を消せば効かなくなる）
 */
const WORDS = new Map<string, readonly string[]>([
  ["prod", ["prod", "production", "prd"]],
  ["stg", ["stg", "stage", "staging"]],
  ["dev", ["dev", "develop", "development", "test", "sandbox"]],
]);
const NONPROD_WORDS = new Set([...(WORDS.get("stg") ?? []), ...(WORDS.get("dev") ?? [])]);
const ALL_WORDS = new Set([...WORDS.values()].flat());

/** 全部を同期の1項目（8KB まで）に収めるための上限 */
export const MAX_GROUPS = 12;
export const MAX_NAME = 20;

/** 本番に付ける印は、1.0.0 で見せ方を選んでいた人では、それを引き継ぐ */
export function defaultGroups(
  language: Language,
  marks: readonly Mark[] = ["corners", "header"],
): Group[] {
  return [
    {
      id: "prod",
      name: translate(language, "groupProd"),
      color: "red",
      marks,
    },
    {
      id: "stg",
      name: translate(language, "groupStg"),
      color: "orange",
      marks: [],
    },
    {
      id: "dev",
      name: translate(language, "groupDev"),
      color: "green",
      marks: [],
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
    marks: [],
  };
}

/** 語の直前にあると意味が裏返る語（non-prod、pre-prod など） */
const NEGATIONS = new Set(["non", "not", "no", "pre"]);

/** 打ち消す語が本番の語につながったもの（nonprod、preproduction など） */
const JOINED = /^(non|pre)(prod|production|prd)$/;

/** 部署や職種の名前で、dev とは別の1語として扱う */
const DEVOPS = /dev[-_ ]?(?:sec[-_ ]?)?ops/gi;

/** 大文字の始まりで分け、小文字にする */
const spaced = (text: string) =>
  text
    .replace(DEVOPS, " devops ")
    .replace(/(\p{Ll}|\d)(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .toLowerCase();

/** 記号・大文字の始まり・数字の境目で区切る。shopProd も prod01 も MyPRODAccount も prod と読める */
function tokenize(text: string): string[] {
  return spaced(text)
    .split(/[^\p{L}]+/u)
    .flatMap((token) => JOINED.exec(token)?.slice(1) ?? token)
    .filter((token) => token !== "");
}

/** 当てはまる区分。どの語も無ければ null、打ち消されているか複数にまたがれば "unclear" */
function judge(name: string, groups: readonly Group[]): Group | "unclear" | null {
  const tokens = tokenize(name);
  const found = new Set<Group>();
  for (const [i, token] of tokens.entries()) {
    const group = groups.find(({ id }) => WORDS.get(id)?.includes(token));
    if (group === undefined) continue;
    if (NEGATIONS.has(tokens[i - 1] ?? "")) return "unclear";
    found.add(group);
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

/**
 * 名前から、検証や開発を表す語（と、続く番号）を除いたもの。shop-pay-dev2 も shop_pay も shop pay になる。
 * shop1 と shop2 を取り違えないよう、ほかの番号は残す
 */
function stem(name: string): string {
  const parts = spaced(name).match(/\p{L}+|\p{N}+/gu) ?? [];
  return parts
    .filter(
      (part, i) =>
        !NONPROD_WORDS.has(part) &&
        !(/^\p{N}/u.test(part) && NONPROD_WORDS.has(parts[i - 1] ?? "")),
    )
    .join(" ");
}

/**
 * 本番らしいもの。自分の名前に -dev や -stg などの語を足した名前がほかにあり、自分は決まっていない。
 * shop-non-prod のように、名前に語はあるが決められなかったものは入れない
 */
export function likelyProduction(
  accounts: readonly { accountId: string; label: string; group: Group | null }[],
): Set<string> {
  const siblings = new Set(
    accounts
      .filter(({ label }) => tokenize(label).some((token) => NONPROD_WORDS.has(token)))
      .map(({ label }) => stem(label)),
  );
  return new Set(
    accounts
      .filter(
        ({ label, group }) =>
          group === null &&
          !tokenize(label).some((token) => ALL_WORDS.has(token)) &&
          siblings.has(stem(label)),
      )
      .map(({ accountId }) => accountId),
  );
}
