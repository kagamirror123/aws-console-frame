// 設定を AI エージェントに渡す道具（WebMCP）。人が画面で変えられることだけを、同じ保存の関数で行う。
// 道具は設定画面だけに置く。AWS の画面に置くと、ページのスクリプトからも本番の印を消せてしまう
import { COLORS } from "@/lib/colors";
import { MAX_GROUPS, MAX_NAME, MAX_WORDS, newGroup, parseWords, type Group } from "@/lib/groups";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { MARKS } from "@/lib/marks";
import {
  loadAll,
  POSITIONS,
  removeGroup,
  saveLanguage,
  saveMark,
  savePosition,
  saveOverrides,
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

function flag(field: string, value: unknown): boolean {
  if (typeof value !== "boolean") throw new Error(`${field} must be true or false.`);
  return value;
}

function list(field: string, value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${field} must be an array.`);
  return value;
}

function findGroup(groups: readonly Group[], id: unknown): Group {
  const group = groups.find((candidate) => candidate.id === id);
  if (!group)
    throw new Error(
      `No label has the id ${JSON.stringify(id)}. Existing ids: ${groups.map((g) => g.id).join(", ")}.`,
    );
  return group;
}

async function describe() {
  const { look, accounts } = await loadAll();
  const { language, position, marks, groups } = look;
  return {
    language,
    tagPosition: position,
    highlightStyles: marks,
    labels: groups,
    accounts: accounts.map(({ accountId, memory, override }) => {
      const { group, auto, autoRegion } = resolveView(accountId, null, memory, override, groups);
      const { region } = override;
      return {
        accountId,
        name: memory.name,
        alias: memory.alias,
        labelId: group?.id ?? null,
        labelSource: group === null ? null : group.id === override.group ? "manual" : auto?.from,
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
    "Read every setting of AWS Console Frame: the labels (such as Production) with their colors and matching words, the AWS accounts seen so far with the label each one has now, and the appearance. Call this first to get label ids and account ids.",
  inputSchema: { type: "object", properties: {} },
  // アカウント名とエイリアスは、使う人以外が付けたものもある
  annotations: { readOnlyHint: true, untrustedContentHint: true },
  execute: describe,
};

const saveLabel: Tool = {
  name: "save_label",
  description:
    "Create a label, or change one when id is given. An account gets a label automatically when its name (or, failing that, its alias) contains one of the label's words as a whole word: 'prod' matches shop-prod and prod01, not product. A name that matches two labels gets none, so don't reuse a word. Only the fields you pass change.",
  inputSchema: {
    type: "object",
    properties: {
      id: { type: "string", description: "Label to change. Omit to create a new one." },
      name: { type: "string", maxLength: MAX_NAME, description: "Shown on the tag, e.g. Shared." },
      color: { type: "string", enum: COLORS },
      words: {
        type: "array",
        items: { type: "string" },
        description: "Replaces the whole list. Letters matter; digits and symbols only separate.",
      },
      highlight: {
        type: "boolean",
        description:
          "true makes the whole console page stand out (corners, header color and so on) for accounts with this label. false shows only the small tag.",
      },
    },
  },
  async execute({ id, name, color, words, highlight }) {
    const change: Partial<Group> = {
      ...(name !== undefined && { name: text("name", name, MAX_NAME) }),
      ...(color !== undefined && { color: oneOf("color", color, COLORS) }),
      ...(highlight !== undefined && { highlight: flag("highlight", highlight) }),
    };
    if (words !== undefined) {
      const parsed = parseWords(list("words", words).join(" "));
      if (parsed.join(", ").length > MAX_WORDS)
        throw new Error(`words must be at most ${MAX_WORDS} characters in total.`);
      change.words = parsed;
    }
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
      saved,
      accountsWithThisLabel: accounts
        .filter(({ labelId }) => labelId === saved?.id)
        .map(({ accountId, name: accountName }) => ({ accountId, name: accountName })),
    };
  },
};

const deleteLabel: Tool = {
  name: "delete_label",
  description:
    "Delete a label. Accounts set to it by hand go back to automatic. Deleting a highlighted label removes the production warning from its accounts, so confirm with the user first.",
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

const setAccounts: Tool = {
  name: "set_accounts",
  description:
    "Set the label or the usual region of AWS accounts by hand. Prefer adding words to a label with save_label when several accounts share a naming pattern. The console shows a notice when the user is in a region other than the usual one.",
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
      const { accountId, labelId, usualRegion } = (entry ?? {}) as Input;
      const known = accounts.find((account) => account.accountId === accountId);
      if (!known)
        throw new Error(
          `Account ${JSON.stringify(accountId)} has not been opened yet. Use an accountId from get_settings.`,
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
    "Change how the extension looks for every account: the language, where the tag sits, and how highlighted labels mark the page. Only the fields you pass change.",
  inputSchema: {
    type: "object",
    properties: {
      language: { type: "string", enum: LANGUAGE_CODES },
      tagPosition: { type: "string", enum: POSITIONS },
      highlightStyles: {
        type: "array",
        items: { type: "string", enum: MARKS },
        description:
          "The full set to use. corners: bold corners. glow: glowing edge. header: tinted header. watermark: large faint label name. Empty keeps only the tag.",
      },
    },
  },
  async execute({ language, tagPosition, highlightStyles }) {
    const nextLanguage =
      language === undefined ? null : oneOf("language", language, LANGUAGE_CODES);
    const position =
      tagPosition === undefined ? null : oneOf("tagPosition", tagPosition, POSITIONS);
    const marks =
      highlightStyles === undefined
        ? null
        : list("highlightStyles", highlightStyles).map((mark) =>
            oneOf("highlightStyles", mark, MARKS),
          );
    if (nextLanguage) await saveLanguage(nextLanguage);
    if (position) await savePosition(position);
    if (marks) await Promise.all(MARKS.map((mark) => saveMark(mark, marks.includes(mark))));
    const { accounts: _accounts, labels: _labels, ...appearance } = await describe();
    return appearance;
  },
};

/** WebMCP の無い Chrome では何もしない */
export function offerTools(): void {
  for (const tool of [readSettings, saveLabel, deleteLabel, setAccounts, setAppearance])
    void document.modelContext?.registerTool(tool);
}
