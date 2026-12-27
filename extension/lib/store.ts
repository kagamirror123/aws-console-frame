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
import { isPortal } from "./portal";
import { addHour, type Region, type RegionVisit, type RegionVisits } from "./region";
import type { AccountLook, KnownAccount, Memory, Override } from "./view";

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
  groups: readonly Group[];
}

export interface AccountSettings extends Look {
  override: Override;
}

const LANGUAGE = "language";
const POSITION = "position";
const GROUPS = "groups";
/** 1.0.0 は、印の見せ方を区分ごとではなく全体で1組だけ持っていた。読むだけで、もう書かない */
const oldMarkKey = (mark: Mark) => `mark:${mark}`;
const OLD_MARK_KEYS = MARKS.map(oldMarkKey);
const LOOK_KEYS = [LANGUAGE, POSITION, GROUPS, ...OLD_MARK_KEYS];
const groupKey = (accountId: string) => `group:${accountId}`;
const regionKey = (accountId: string) => `region:${accountId}`;
const lookKey = (accountId: string) => `look:${accountId}`;
const nameKey = (accountId: string) => `name:${accountId}`;
const PORTAL = "portal:";
const portalKey = (url: string) => PORTAL + new URL(url).origin;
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

const parseMarks = (raw: readonly unknown[]): Mark[] => MARKS.filter((mark) => raw.includes(mark));

/** 1.0.0 の設定で目立たせていた区分に、付いていた印 */
const parseOldMarks = (sync: Record<string, unknown>): Mark[] =>
  MARKS.filter((mark) => {
    const chosen = sync[oldMarkKey(mark)];
    return typeof chosen === "boolean" ? chosen : mark === "corners" || mark === "header";
  });

function parseGroup(
  raw: unknown,
  language: Language,
  oldMarks: readonly Mark[],
): Group | undefined {
  if (!isRecord(raw)) return undefined;
  const { id, highlight } = raw;
  const name = raw["name"] ?? defaultName(id, language);
  const color = COLORS.find((value) => value === raw["color"]);
  // 1.0.0 の区分は、目立たせるかどうかだけを持つ
  const old = typeof highlight === "boolean" ? (highlight ? oldMarks : []) : undefined;
  const marks = Array.isArray(raw["marks"]) ? parseMarks(raw["marks"]) : old;
  return typeof id === "string" &&
    typeof name === "string" &&
    color !== undefined &&
    marks !== undefined
    ? { id, name, color, marks }
    : undefined;
}

/** 1つでも読めなければ、最初の一覧に戻す。読めない区分だけを除くと、本番が黙って消えることがある */
function parseGroups(raw: unknown, language: Language, oldMarks: readonly Mark[]): Group[] {
  const groups = Array.isArray(raw)
    ? raw.map((group) => parseGroup(group, language, oldMarks))
    : [undefined];
  if (groups.every((group) => group !== undefined)) return groups;
  return defaultGroups(language, oldMarks);
}

export function parseLook(sync: Record<string, unknown>): Look {
  const language = parseLanguage(sync[LANGUAGE]);
  return {
    language,
    position: POSITIONS.find((position) => position === sync[POSITION]) ?? "bottom-right",
    groups: parseGroups(sync[GROUPS], language, parseOldMarks(sync)),
  };
}

function parseAccountLook(raw: unknown): AccountLook | undefined {
  if (!isRecord(raw)) return undefined;
  const color = COLORS.find((value) => value === raw["color"]);
  const look: AccountLook = {
    ...(color && { color }),
    ...(Array.isArray(raw["marks"]) && { marks: parseMarks(raw["marks"]) }),
  };
  return Object.keys(look).length > 0 ? look : undefined;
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
  const look = parseAccountLook(sync[lookKey(accountId)]);
  return {
    ...(typeof group === "string" && { group }),
    ...(region && { region }),
    ...(look && { look }),
  };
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

/** 名前を変えていない最初の区分は、名前を null にして保存する */
const packGroups = (groups: readonly Group[], language: Language) =>
  groups.map(({ id, name, color, marks }) => ({
    id,
    name: name === defaultName(id, language) ? null : name,
    color,
    marks,
  }));

/** 新しい形で書いたあとは、1.0.0 の印の見せ方は要らない */
async function writeGroups(groups: readonly Group[], language: Language): Promise<void> {
  await browser.storage.sync.set({ [GROUPS]: packGroups(groups, language) });
  await browser.storage.sync.remove(OLD_MARK_KEYS);
}

/**
 * 今の一覧を読んでから書き換える。名前の欄から離れると同時に色を押したときや、
 * 設定画面を2枚開いているときに、古い一覧で上書きしないよう順番に行う
 */
export async function updateGroups(change: (groups: Group[]) => Group[]): Promise<void> {
  await navigator.locks.request(GROUPS, async () => {
    const { language, groups } = parseLook(await browser.storage.sync.get(LOOK_KEYS));
    await writeGroups(change([...groups]), language);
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
    await writeGroups(
      groups.filter((group) => group.id !== id),
      language,
    );
    const overrides = Object.keys(sync).filter(
      (key) => key.startsWith(groupKey("")) && sync[key] === id,
    );
    if (overrides.length > 0) await browser.storage.sync.remove(overrides);
  });
}

export async function resetGroups(): Promise<void> {
  await navigator.locks.request(GROUPS, () =>
    browser.storage.sync.remove([GROUPS, ...OLD_MARK_KEYS]),
  );
}

export async function loadSettings(accountId: string): Promise<AccountSettings> {
  const sync = await browser.storage.sync.get([
    ...LOOK_KEYS,
    groupKey(accountId),
    regionKey(accountId),
    lookKey(accountId),
  ]);
  return { ...parseLook(sync), override: parseOverride(sync, accountId) };
}

/** アカウントだけの見た目の変更。書いた項目だけを変え、undefined は「区分に従う」 */
export interface LookChange {
  color?: AccountLook["color"] | undefined;
  marks?: AccountLook["marks"] | undefined;
}

/** 書いた項目だけを変える。undefined は「自動に戻す」（見た目では「区分と同じ」） */
export interface OverrideChange {
  accountId: string;
  group?: Override["group"] | undefined;
  region?: Override["region"] | undefined;
  look?: LookChange | undefined;
}

/** 同期の書き込みは1分あたりの回数に上限があるので、何件でも1回にまとめる */
export async function saveOverrides(changes: readonly OverrideChange[]): Promise<void> {
  const write = async () => {
    const values = new Map<string, unknown>();
    const past = await browser.storage.sync.get(changes.map(({ accountId }) => lookKey(accountId)));
    for (const change of changes) {
      const { accountId, look } = change;
      if ("group" in change) values.set(groupKey(accountId), change.group);
      if ("region" in change) values.set(regionKey(accountId), change.region);
      if ("look" in change) {
        const key = lookKey(accountId);
        const before = parseAccountLook(values.has(key) ? values.get(key) : past[key]);
        // 「区分に従う」にした項目は落とす。1つも残らなければ、項目ごと消える
        values.set(key, look && parseAccountLook({ ...before, ...look }));
      }
    }
    const chosen = [...values].filter(([, value]) => value !== undefined);
    const automatic = [...values].filter(([, value]) => value === undefined).map(([key]) => key);
    if (chosen.length > 0) await browser.storage.sync.set(Object.fromEntries(chosen));
    if (automatic.length > 0) await browser.storage.sync.remove(automatic);
  };
  // 色と見せ方は1項目にあるので、読んでから書くあいだに割り込ませない。
  // 札からの付け替えは見た目に触らない。ページと共有するロックは、握られると保存が止まるので使わない
  if (changes.some((change) => "look" in change)) await navigator.locks.request("look", write);
  else await write();
}

export const saveGroup = (accountId: string, group: Override["group"]) =>
  saveOverrides([{ accountId, group }]);
export const saveRegion = (accountId: string, region: Override["region"]) =>
  saveOverrides([{ accountId, region }]);
export const saveAccountLook = (accountId: string, look: LookChange | undefined) =>
  saveOverrides([{ accountId, look }]);

export async function loadMemory(accountId: string): Promise<Memory> {
  return parseMemory(await browser.storage.local.get(null), accountId);
}

/** ポータルから読んだ名前。書くのは名前だけで、区分や見た目には触らない。初めて名前の分かった数を返す */
export async function saveNames(
  accounts: readonly { accountId: string; name: string }[],
): Promise<number> {
  const past = await browser.storage.local.get(accounts.map(({ accountId }) => nameKey(accountId)));
  const changed = accounts.filter(({ accountId, name }) => past[nameKey(accountId)] !== name);
  if (changed.length > 0)
    await browser.storage.local.set(
      Object.fromEntries(changed.map(({ accountId, name }) => [nameKey(accountId), name])),
    );
  return changed.filter(({ accountId }) => past[nameKey(accountId)] === undefined).length;
}

/** 取り込んだポータルを、設定画面から開けるように覚える。会社ごとに違うので、オリジンごとに1つ置く */
export async function savePortal(url: string): Promise<void> {
  await browser.storage.local.set({ [portalKey(url)]: url });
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

/** 設定画面に出すもの全部 */
export interface Saved {
  look: Look;
  accounts: KnownAccount[];
  /** 取り込んだことのあるポータルの URL */
  portals: string[];
}

export async function loadAll(): Promise<Saved> {
  const [local, sync] = await Promise.all([
    browser.storage.local.get(null),
    browser.storage.sync.get(null),
  ]);
  const ids = new Set(
    [...Object.keys(local), ...Object.keys(sync)]
      .map((key) => key.match(/^(?:name|alias|visit|group|region|look):(\d{12})/)?.[1])
      .filter((id) => id !== undefined),
  );
  const accounts = [...ids].map((accountId) => ({
    accountId,
    memory: parseMemory(local, accountId),
    override: parseOverride(sync, accountId),
  }));
  const portals = Object.entries(local)
    .filter(([key]) => key.startsWith(PORTAL))
    .map(([, url]) => url)
    .filter((url) => typeof url === "string")
    .filter(isPortal);
  return { look: parseLook(sync), accounts, portals };
}
