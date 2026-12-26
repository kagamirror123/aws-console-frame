// 付け替えは sync（ほかの Chrome にも効く）、覚えたことは local に置く。
//
// 項目は、同時に書かれても消し合わない大きさに分ける。区分とリージョンを1項目にまとめると、
// 札と設定画面で別々に変えたとき、後から書いたほうが先のものを消す。訪問もリージョンごとに分ける。
// 区分の一覧だけは、並びと中身が食い違わないよう1項目にまとめ、updateGroups で順番に書く。
// sync には別の版の拡張が書いた値も届くので、どの項目も読むときに形を確かめ、合わなければ既定に戻す
import { browser } from "wxt/browser";
import { COLORS } from "./colors";
import { defaultGroups, type Group } from "./groups";
import { LANGUAGES, type Language } from "./i18n";
import { MARKS, type Mark } from "./marks";
import { addHour, type Region, type RegionVisit, type RegionVisits } from "./region";
import type { Memory, Override } from "./view";

/** 札の位置。top-center は、ヘッダーの下の縁から吊るす */
export const POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-right",
] as const;
export type Position = (typeof POSITIONS)[number];

/** 見た目の設定。どのアカウントにも同じように効く */
export interface Look {
  language: Language;
  position: Position;
  marks: readonly Mark[];
  groups: readonly Group[];
}

export interface AccountSettings extends Look {
  override: Override;
}

const LANGUAGE = "language";
const POSITION = "position";
const GROUPS = "groups";
const markKey = (mark: Mark) => `mark:${mark}`;
const LOOK_KEYS = [LANGUAGE, POSITION, GROUPS, ...MARKS.map(markKey)];
const DEFAULT_MARKS: ReadonlySet<Mark> = new Set(["corners", "header"]);
const groupKey = (accountId: string) => `group:${accountId}`;
const regionKey = (accountId: string) => `region:${accountId}`;
const nameKey = (accountId: string) => `name:${accountId}`;
const aliasKey = (accountId: string) => `alias:${accountId}`;
const visitKey = (accountId: string, code: string) => `visit:${accountId}:${code}`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const parseLanguage = (raw: unknown): Language =>
  (Object.keys(LANGUAGES) as Language[]).find((language) => language === raw) ?? "en";

/** 名前を変えていない最初の区分は、名前を null で保存し、言語を変えたら付いてくるようにする */
const defaultName = (id: unknown, language: Language) =>
  defaultGroups(language).find((group) => group.id === id)?.name;

function parseGroup(raw: unknown, language: Language): Group | undefined {
  if (!isRecord(raw)) return undefined;
  const { id, highlight, words } = raw;
  const name = raw["name"] ?? defaultName(id, language);
  const color = COLORS.find((value) => value === raw["color"]);
  return typeof id === "string" &&
    typeof name === "string" &&
    color !== undefined &&
    typeof highlight === "boolean" &&
    Array.isArray(words)
    ? { id, name, color, highlight, words: words.filter((word) => typeof word === "string") }
    : undefined;
}

/** 1つでも読めなければ、最初の一覧に戻す。読めない区分だけを除くと、本番が黙って消えることがある */
function parseGroups(raw: unknown, language: Language): Group[] {
  if (!Array.isArray(raw)) return defaultGroups(language);
  const groups = raw
    .map((group) => parseGroup(group, language))
    .filter((group) => group !== undefined);
  return groups.length === raw.length ? groups : defaultGroups(language);
}

export function parseLook(sync: Record<string, unknown>): Look {
  const language = parseLanguage(sync[LANGUAGE]);
  return {
    language,
    position: POSITIONS.find((position) => position === sync[POSITION]) ?? "bottom-right",
    marks: MARKS.filter((mark) => {
      const chosen = sync[markKey(mark)];
      return typeof chosen === "boolean" ? chosen : DEFAULT_MARKS.has(mark);
    }),
    groups: parseGroups(sync[GROUPS], language),
  };
}

function parseRegion(raw: unknown): Region | "off" | undefined {
  if (raw === "off") return raw;
  if (!isRecord(raw)) return undefined;
  const { code, name } = raw;
  return typeof code === "string" && typeof name === "string" ? { code, name } : undefined;
}

export function parseOverride(sync: Record<string, unknown>, accountId: string): Override {
  const group = sync[groupKey(accountId)];
  const region = parseRegion(sync[regionKey(accountId)]);
  return { ...(typeof group === "string" && { group }), ...(region && { region }) };
}

function parseVisit(raw: unknown): RegionVisit | undefined {
  if (!isRecord(raw)) return undefined;
  const { name, hours } = raw;
  if (typeof name !== "string" || !Array.isArray(hours)) return undefined;
  return { name, hours: hours.filter((hour) => Number.isInteger(hour)) };
}

export function parseMemory(local: Record<string, unknown>, accountId: string): Memory {
  const text = (raw: unknown) => (typeof raw === "string" ? raw : null);
  const visits: RegionVisits = {};
  const prefix = visitKey(accountId, "");
  for (const [key, raw] of Object.entries(local)) {
    const visit = key.startsWith(prefix) ? parseVisit(raw) : undefined;
    if (visit) visits[key.slice(prefix.length)] = visit;
  }
  return {
    name: text(local[nameKey(accountId)]),
    alias: text(local[aliasKey(accountId)]),
    visits,
  };
}

export async function saveLanguage(language: Language): Promise<void> {
  await browser.storage.sync.set({ [LANGUAGE]: language });
}

export async function savePosition(position: Position): Promise<void> {
  await browser.storage.sync.set({ [POSITION]: position });
}

export async function saveMark(mark: Mark, chosen: boolean): Promise<void> {
  await browser.storage.sync.set({ [markKey(mark)]: chosen });
}

/** 名前を変えていない最初の区分は、名前を null にして保存する */
const packGroups = (groups: readonly Group[], language: Language) =>
  groups.map(({ id, name, color, highlight, words }) => ({
    id,
    name: name === defaultName(id, language) ? null : name,
    color,
    highlight,
    words,
  }));

/**
 * 今の一覧を読んでから書き換える。名前の欄から離れると同時に色を押したときや、
 * 設定画面を2枚開いているときに、古い一覧で上書きしないよう順番に行う
 */
export async function updateGroups(change: (groups: Group[]) => Group[]): Promise<void> {
  await navigator.locks.request(GROUPS, async () => {
    const { language, groups } = parseLook(await browser.storage.sync.get([GROUPS, LANGUAGE]));
    await browser.storage.sync.set({ [GROUPS]: packGroups(change([...groups]), language) });
  });
}

/**
 * その区分への付け替えも一緒に消す。残すと、あとで最初の一覧に戻したときに付け替えが生き返り、
 * 本番の印が知らないうちに消える
 */
export async function removeGroup(id: string): Promise<void> {
  await navigator.locks.request(GROUPS, async () => {
    const sync = await browser.storage.sync.get(null);
    const { language, groups } = parseLook(sync);
    const rest = groups.filter((group) => group.id !== id);
    await browser.storage.sync.set({ [GROUPS]: packGroups(rest, language) });
    const overrides = Object.keys(sync).filter(
      (key) => key.startsWith(groupKey("")) && sync[key] === id,
    );
    if (overrides.length > 0) await browser.storage.sync.remove(overrides);
  });
}

export async function resetGroups(): Promise<void> {
  await navigator.locks.request(GROUPS, () => browser.storage.sync.remove(GROUPS));
}

export async function loadSettings(accountId: string): Promise<AccountSettings> {
  const sync = await browser.storage.sync.get([
    ...LOOK_KEYS,
    groupKey(accountId),
    regionKey(accountId),
  ]);
  return { ...parseLook(sync), override: parseOverride(sync, accountId) };
}

/** 書いた項目だけを変える。undefined は「自動に戻す」 */
export interface OverrideChange {
  accountId: string;
  group?: Override["group"] | undefined;
  region?: Override["region"] | undefined;
}

/** 同期の書き込みは1分あたりの回数に上限があるので、何件でも1回にまとめる */
export async function saveOverrides(changes: readonly OverrideChange[]): Promise<void> {
  const values = new Map<string, unknown>();
  for (const change of changes) {
    if ("group" in change) values.set(groupKey(change.accountId), change.group);
    if ("region" in change) values.set(regionKey(change.accountId), change.region);
  }
  const chosen = [...values].filter(([, value]) => value !== undefined);
  const automatic = [...values].filter(([, value]) => value === undefined).map(([key]) => key);
  if (chosen.length > 0) await browser.storage.sync.set(Object.fromEntries(chosen));
  if (automatic.length > 0) await browser.storage.sync.remove(automatic);
}

export const saveGroup = (accountId: string, group: Override["group"]) =>
  saveOverrides([{ accountId, group }]);
export const saveRegion = (accountId: string, region: Override["region"]) =>
  saveOverrides([{ accountId, region }]);

export async function loadMemory(accountId: string): Promise<Memory> {
  return parseMemory(await browser.storage.local.get(null), accountId);
}

export async function saveName(accountId: string, name: string): Promise<void> {
  await browser.storage.local.set({ [nameKey(accountId)]: name });
}

/** null は「エイリアスが無い」。番号しか分からないアカウントも設定画面に並ぶよう、null のまま残す */
export async function saveAlias(accountId: string, alias: string | null): Promise<void> {
  await browser.storage.local.set({ [aliasKey(accountId)]: alias });
}

export async function recordVisit(accountId: string, region: Region, hour: number): Promise<void> {
  const key = visitKey(accountId, region.code);
  const past = parseVisit((await browser.storage.local.get(key))[key]);
  const visit: RegionVisit = { name: region.name, hours: addHour(past?.hours ?? [], hour) };
  await browser.storage.local.set({ [key]: visit });
}

/** 保存した内容が変わるたびに呼ぶ。戻り値で監視を解除する */
export function watchStorage(callback: () => void): () => void {
  browser.storage.onChanged.addListener(callback);
  return () => browser.storage.onChanged.removeListener(callback);
}

export interface KnownAccount {
  accountId: string;
  memory: Memory;
  override: Override;
}

/** 設定画面に出すもの全部 */
export async function loadAll(): Promise<{ look: Look; accounts: KnownAccount[] }> {
  const [local, sync] = await Promise.all([
    browser.storage.local.get(null),
    browser.storage.sync.get(null),
  ]);
  const ids = new Set(
    [...Object.keys(local), ...Object.keys(sync)]
      .map((key) => key.match(/^(?:name|alias|visit|group|region):(\d{12})/)?.[1])
      .filter((id) => id !== undefined),
  );
  const accounts = [...ids].map((accountId) => ({
    accountId,
    memory: parseMemory(local, accountId),
    override: parseOverride(sync, accountId),
  }));
  return { look: parseLook(sync), accounts };
}
