import icon from "../../../assets/icon.svg";
import { useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import { defaultGroups, MAX_GROUPS, newGroup } from "@/lib/groups";
import { LANGUAGES, setLanguage, t, type Language } from "@/lib/i18n";
import { portalOrigin } from "@/lib/portal";
import {
  loadAll,
  resetGroups,
  saveLanguage,
  updateGroups,
  watchStorage,
  type Look,
} from "@/lib/store";
import { nextQueue, resolveAll, type Row } from "@/lib/view";
import type { Shared } from "./Accounts";
import { GroupList } from "./Groups";
import { Portals, type Portal } from "./Portals";
import { SortTable } from "./Sort";

function LanguagePicker({ language }: { language: Language }) {
  return (
    <fieldset className="language">
      <legend className="sr-only">{t("language")}</legend>
      {(Object.keys(LANGUAGES) as Language[]).map((value) => (
        <label key={value} lang={value}>
          <input
            type="radio"
            name="language"
            checked={language === value}
            onChange={() => void saveLanguage(value)}
          />
          <span>{LANGUAGES[value]}</span>
        </label>
      ))}
    </fieldset>
  );
}

interface State {
  look: Look;
  rows: Row[];
  /** 「まだ分けていない」表に並べるアカウント */
  queue: string[];
  portals: Portal[];
}

export function App() {
  const [state, setState] = useState<State | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const moved = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let latest = 0;
    const load = async () => {
      latest += 1;
      const turn = latest;
      const { look, accounts, portals } = await loadAll();
      const permitted = await Promise.all(
        portals.map(async (url) => ({
          url,
          allowed: await browser.permissions.contains({ origins: [portalOrigin(url)] }),
        })),
      );
      // 後から読み始めたものを、先に読み始めた古い内容で上書きしない
      if (turn !== latest) return;
      setLanguage(look.language);
      document.documentElement.lang = look.language;
      const rows = resolveAll(accounts, look.groups);
      setState((past) => ({
        look,
        rows,
        queue: nextQueue(past?.queue ?? [], rows),
        portals: permitted,
      }));
    };
    const reload = () => void load();
    reload();
    browser.permissions.onAdded.addListener(reload);
    browser.permissions.onRemoved.addListener(reload);
    // コンソール側で付け替えた内容も、開いたままの設定画面に出す
    const unwatch = watchStorage(reload);
    return () => {
      browser.permissions.onAdded.removeListener(reload);
      browser.permissions.onRemoved.removeListener(reload);
      unwatch();
    };
  }, []);

  const isSorting = (state?.queue.length ?? 0) > 0;
  const wasSorting = useRef(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (wasSorting.current && !isSorting) {
      setDone(true);
      // 押した丸ごと表が消えるので、キー操作と読み上げの続きを見出しに移す
      if (document.activeElement === document.body) heading.current?.focus();
    }
    wasSorting.current = isSorting;
  }, [isSorting]);

  if (state === null) return null;
  const { look, rows, queue, portals } = state;
  const { groups, language, position } = look;
  const byId = new Map(rows.map((row) => [row.accountId, row]));
  const regions = new Map(
    rows.flatMap(({ memory }) =>
      Object.entries(memory.visits).map(([code, { name }]) => [code, { code, name }] as const),
    ),
  );
  const shared: Shared = {
    groups,
    position,
    regions: [...regions.values()],
    open,
    onOpen: setOpen,
    moved,
  };
  const isDefault = JSON.stringify(groups) === JSON.stringify(defaultGroups(language));

  return (
    <main>
      <header>
        <h1>
          <img src={icon} alt="" />
          AWS Console Frame
        </h1>
        <LanguagePicker language={language} />
      </header>
      {portals.length === 0 && <Portals portals={portals} />}
      <section>
        <div className="title">
          <h2 ref={heading} tabIndex={-1}>
            {t("accounts")} <span className="count">{rows.length}</span>
          </h2>
          <span className="sr-only" role="status">
            {done && !isSorting && t("sortDone")}
          </span>
          <button
            ref={addButton}
            type="button"
            disabled={groups.length >= MAX_GROUPS}
            onClick={() => {
              const group = newGroup(groups);
              setAdded(group.id);
              setOpen(`group:${group.id}`);
              void updateGroups((now) => (now.length < MAX_GROUPS ? [...now, group] : now));
            }}
          >
            {t("groupAdd")}
          </button>
        </div>
        {isSorting && (
          <SortTable
            rows={queue.map((accountId) => byId.get(accountId)).filter((row) => row !== undefined)}
            all={rows}
            groups={groups}
            moved={moved}
          />
        )}
        <GroupList
          rows={rows}
          shared={shared}
          added={added}
          onRemoved={() => {
            setOpen(null);
            addButton.current?.focus();
          }}
        />
        {!isDefault && (
          <div className="actions">
            <button
              type="button"
              className="quiet"
              onClick={() => {
                if (confirm(t("groupResetConfirm"))) void resetGroups();
              }}
            >
              {t("groupReset")}
            </button>
          </div>
        )}
      </section>
      {portals.length > 0 && <Portals portals={portals} />}
      {"modelContext" in document && (
        <section>
          <h2>{t("optionsAgent")}</h2>
          <p>{t("optionsAgentHint")}</p>
        </section>
      )}
      <p>{t("optionsPrivacy")}</p>
    </main>
  );
}
