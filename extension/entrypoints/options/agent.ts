// 設定を AI エージェントに渡す道具（WebMCP）。人が画面で変えられることだけを、同じ保存の関数で行う。
// 道具は設定画面だけに置く。AWS の画面に置くと、ページのスクリプトからも本番の印を消せてしまう
import { COLORS } from "@/lib/colors";
import { MAX_GROUPS, MAX_NAME, newGroup, type Group } from "@/lib/groups";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { MARKS, type Mark } from "@/lib/marks";
import {
  loadAll,
  POSITIONS,
  removeGroup,
  saveLanguage,
  savePosition,
  saveOverrides,
  type LookChange,
  type OverrideChange,
  updateGroups,
} from "@/lib/store";
import { resolveView } from "@/lib/view";

type Input = Record<string, unknown>;

/** https://developer.chrome.com/docs/ai/webmcp/imperative-api のうち、使う所だけ */
interface Tool {
  name: string;
  description: string;
  inputSchema: object;
  annotations?: {
    readOnlyHint?: boolean;
    untrustedContentHint?: boolean;
    consequentialHint?: boolean;
  };
  execute: (input: Input) => Promise<unknown>;
}

declare global {
  interface Document {
    /** WebMCP が使える Chrome にだけある */
    modelContext?: { registerTool: (tool: Tool) => Promise<void> };
  }
}

const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[];

// 入力は、inputSchema どおりとは限らない。合わなければ、直し方が分かる文で断る

function oneOf<T extends string>(field: string, value: unknown, choices: readonly T[]): T {
  const found = choices.find((choice) => choice === value);
  if (found === undefined) throw new Error(`${field} must be one of: ${choices.join(", ")}.`);
  return found;
}

function text(field: string, value: unknown, max: number): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim().length > max)
    throw new Error(`${field} must be a string of 1 to ${max} characters.`);
  return value.trim();
}

function list(field: string, value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${field} must be an array.`);
  return value;
}

const markList = (value: unknown): Mark[] =>
  list("highlightStyles", value).map((mark) => oneOf("highlightStyles", mark, MARKS));

function findGroup(groups: readonly Group[], id: unknown): Group {
  const group = groups.find((candidate) => candidate.id === id);
  if (!group)
    throw new Error(
      `No label has the id ${JSON.stringify(id)}. Existing ids: ${groups.map((g) => g.id).join(", ")}.`,
    );
  return group;
}

const describeLabel = ({ id, name, color, marks }: Group) => ({
  id,
  name,
  color,
  highlightStyles: marks,
});

async function describe() {
  const { look, accounts } = await loadAll();
  const { language, position, groups } = look;
  return {
    language,
    tagPosition: position,
    labels: groups.map(describeLabel),
    accounts: accounts.map(({ accountId, memory, override }) => {
      const view = resolveView(accountId, null, memory, override, groups);
      const { group, auto, autoRegion } = view;
      const { region, look: own } = override;
      return {
        accountId,
        name: memory.name,
        alias: memory.alias,
        labelId: group?.id ?? null,
        labelSource: group === null ? null : group.id === override.group ? "manual" : auto?.from,
        color: view.color,
        highlightStyles: view.marks,
        ownLook: Object.keys(own ?? {}).map((key) => (key === "marks" ? "highlightStyles" : key)),
        usualRegion: region === "off" ? region : ((region ?? autoRegion)?.code ?? null),
        usualRegionSource: region ? "manual" : autoRegion ? "learned" : null,
        regionsSeen: Object.keys(memory.visits),
      };
    }),
  };
}

const readSettings: Tool = {
  name: "get_settings",
  description:
    "Read every setting of AWS Console Frame: the labels (such as Production) with their colors and highlight styles, the known AWS accounts with the label and look each one has now, and the appearance. ownLook lists what an account overrides instead of following its label. Call this first to get label ids and account ids.",
  inputSchema: { type: "object", properties: {} },
  // アカウント名とエイリアスは、使う人以外が付けたものもある
  annotations: { readOnlyHint: true, untrustedContentHint: true },
  execute: describe,
};

const HIGHLIGHT_STYLES = {
  type: "array",
  items: { type: "string", enum: MARKS },
  description:
    "The full set of marks on the console page. corners: bold corners. glow: glowing edge. header: tinted header. watermark: large faint label name. Empty shows only the small tag.",
};

const saveLabel: Tool = {
  name: "save_label",
  description:
    "Create a label, or change one when id is given. Accounts whose names contain words such as prod, stg or dev go into the original labels prod, stg and dev by themselves; put accounts into any other label with set_accounts. Only the fields you pass change.",
  inputSchema: {
    type: "object",
    properties: {
      id: { type: "string", description: "Label to change. Omit to create a new one." },
      name: { type: "string", maxLength: MAX_NAME, description: "Shown on the tag, e.g. Shared." },
      color: { type: "string", enum: COLORS },
      highlightStyles: HIGHLIGHT_STYLES,
    },
  },
  async execute({ id, name, color, highlightStyles }) {
    const change: Partial<Group> = {
      ...(name !== undefined && { name: text("name", name, MAX_NAME) }),
      ...(color !== undefined && { color: oneOf("color", color, COLORS) }),
      ...(highlightStyles !== undefined && { marks: markList(highlightStyles) }),
    };
    if (id === undefined && change.name === undefined)
      throw new Error("name is required to create a label.");
    let saved: Group | undefined;
    await updateGroups((groups) => {
      if (id === undefined) {
        if (groups.length >= MAX_GROUPS)
          throw new Error(`There can be at most ${MAX_GROUPS} labels.`);
        saved = { ...newGroup(groups), ...change };
        return [...groups, saved];
      }
      const target = findGroup(groups, id);
      saved = { ...target, ...change };
      return groups.map((group) => (group === target ? { ...group, ...change } : group));
    });
    const { accounts } = await describe();
    return {
      saved: saved && describeLabel(saved),
      accountsWithThisLabel: accounts
        .filter(({ labelId }) => labelId === saved?.id)
        .map(({ accountId, name: accountName }) => ({ accountId, name: accountName })),
    };
  },
};

const deleteLabel: Tool = {
  name: "delete_label",
  description:
    "Delete a label. Accounts set to it by hand go back to automatic, which may leave them without a label. Deleting a label with highlight styles removes the warning from its accounts, so confirm with the user first.",
  inputSchema: {
    type: "object",
    properties: { id: { type: "string" } },
    required: ["id"],
  },
  annotations: { consequentialHint: true },
  async execute({ id }) {
    const target = findGroup((await loadAll()).look.groups, id);
    await removeGroup(target.id);
    return { deleted: target.id };
  },
};

/** アカウントの見た目を、区分に従う形へ戻す値 */
const FOLLOW = "label";

const setAccounts: Tool = {
  name: "set_accounts",
  description:
    "Set the label, the look or the usual region of AWS accounts by hand. Prefer changing the label with save_label when all of its accounts should look the same. An account's own look applies only while it has a label. The console shows a notice when the user is in a region other than the usual one.",
  inputSchema: {
    type: "object",
    properties: {
      accounts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            accountId: { type: "string", pattern: "^\\d{12}$" },
            labelId: { type: "string", description: "A label id, or auto to decide by name." },
            color: {
              type: "string",
              enum: [...COLORS, FOLLOW],
              description: "A color for this account only, or label to follow its label.",
            },
            highlightStyles: {
              anyOf: [HIGHLIGHT_STYLES, { type: "string", enum: [FOLLOW] }],
              description: "Highlight styles for this account only, or label to follow its label.",
            },
            usualRegion: {
              type: "string",
              description:
                "A region code such as us-west-2, auto to learn it, or off for no notice.",
            },
          },
          required: ["accountId"],
        },
      },
    },
    required: ["accounts"],
  },
  async execute(input) {
    const { look, accounts } = await loadAll();
    const names = new Map(
      accounts.flatMap(({ memory }) =>
        Object.entries(memory.visits).map(([code, { name }]) => [code, name] as const),
      ),
    );
    // 途中で止まって半分だけ変わらないよう、全部を確かめてから書く
    const changes = list("accounts", input["accounts"]).map((entry): OverrideChange => {
      const { accountId, labelId, usualRegion, color, highlightStyles } = (entry ?? {}) as Input;
      const known = accounts.find((account) => account.accountId === accountId);
      if (!known)
        throw new Error(
          `Account ${JSON.stringify(accountId)} is not known yet. Use an accountId from get_settings.`,
        );
      const label =
        labelId === undefined || labelId === "auto"
          ? undefined
          : findGroup(look.groups, labelId).id;
      if (
        usualRegion !== undefined &&
        !/^(?:auto|off|[a-z]{2,4}(?:-[a-z]+)+-\d+)$/.test(String(usualRegion))
      )
        throw new Error("usualRegion must be a region code such as us-west-2, auto, or off.");
      const code = String(usualRegion);
      const region =
        code === "auto"
          ? undefined
          : code === "off"
            ? code
            : { code, name: names.get(code) ?? code };
      const change: OverrideChange = { accountId: known.accountId };
      if (labelId !== undefined) change.group = label;
      if (usualRegion !== undefined) change.region = region;
      const own: LookChange = {};
      if (color !== undefined)
        own.color = color === FOLLOW ? undefined : oneOf("color", color, COLORS);
      if (highlightStyles !== undefined)
        own.marks = highlightStyles === FOLLOW ? undefined : markList(highlightStyles);
      if (Object.keys(own).length > 0) change.look = own;
      return change;
    });
    await saveOverrides(changes);
    const changed = new Set(changes.map(({ accountId }) => accountId));
    return {
      accounts: (await describe()).accounts.filter(({ accountId }) => changed.has(accountId)),
    };
  },
};

const setAppearance: Tool = {
  name: "set_appearance",
  description:
    "Change how the extension looks for every account: the language and where the tag sits. Colors and highlight styles belong to labels (save_label) and accounts (set_accounts). Only the fields you pass change.",
  inputSchema: {
    type: "object",
    properties: {
      language: { type: "string", enum: LANGUAGE_CODES },
      tagPosition: { type: "string", enum: POSITIONS },
    },
  },
  async execute({ language, tagPosition }) {
    const nextLanguage =
      language === undefined ? null : oneOf("language", language, LANGUAGE_CODES);
    const position =
      tagPosition === undefined ? null : oneOf("tagPosition", tagPosition, POSITIONS);
    if (nextLanguage) await saveLanguage(nextLanguage);
    if (position) await savePosition(position);
    const { accounts: _accounts, labels: _labels, ...appearance } = await describe();
    return appearance;
  },
};

/** WebMCP の無い Chrome では何もしない */
export function offerTools(): void {
  for (const tool of [readSettings, saveLabel, deleteLabel, setAccounts, setAppearance])
    void document.modelContext?.registerTool(tool);
}
