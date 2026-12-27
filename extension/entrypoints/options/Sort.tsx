// まだ分けていないアカウントの表。行がアカウント、列が区分で、交わる丸を押すとその区分に入る
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { groupColor } from "@/lib/colors";
import { likelyProduction, MAX_GROUPS, newGroup, type Group } from "@/lib/groups";
import { t } from "@/lib/i18n";
import { saveGroup, saveOverrides, updateGroups } from "@/lib/store";
import type { Row } from "@/lib/view";
import { NameField } from "./Groups";
import { Thumb } from "./Look";

/** 名前から分かるときに入る、最初の区分のうちの本番 */
const PRODUCTION = "prod";

interface SortRowProps {
  row: Row;
  groups: readonly Group[];
  /** 本番らしいので点線で示す区分 */
  likely: Group | undefined;
  /** この行から作っている途中の区分 */
  naming: string | undefined;
  onNew: () => void;
  moved: RefObject<string | null>;
}

function SortRow({ row, groups, likely, naming, onNew, moved }: SortRowProps) {
  const { accountId, view } = row;
  const line = useRef<HTMLTableRowElement>(null);
  // 設定の欄で「自動」に戻し、ここへ移ってきたとき
  useEffect(() => {
    if (moved.current !== accountId) return;
    moved.current = null;
    line.current?.querySelector("input")?.focus();
  }, [accountId, moved]);
  return (
    <tr ref={line}>
      <th scope="row" id={`sort-${accountId}`}>
        {view.label}
        {view.label !== accountId && <small> {accountId}</small>}
      </th>
      {groups.map((group) => (
        <td key={group.id} style={{ "--group": groupColor(group) } as CSSProperties}>
          <label data-likely={group === likely || undefined}>
            <input
              type="radio"
              name={`sort-${accountId}`}
              aria-labelledby={`sort-${accountId} column-${group.id}`}
              aria-describedby={group === likely ? "likely" : undefined}
              checked={(naming ?? view.group?.id) === group.id}
              onChange={() => void saveGroup(accountId, group.id)}
            />
            <span aria-hidden>{group.name}</span>
          </label>
        </td>
      ))}
      <td>
        <button
          type="button"
          className="plus"
          aria-label={`${view.label} ${t("sortNew")}`}
          title={t("sortNew")}
          disabled={groups.length >= MAX_GROUPS}
          onClick={onNew}
        />
      </td>
    </tr>
  );
}

export interface SortTableProps {
  /** 並べる順のアカウント。分けたものも、全部が済むまで残る */
  rows: readonly Row[];
  /** 知っているアカウント全部。本番らしいかを、名前を比べて決める */
  all: readonly Row[];
  groups: readonly Group[];
  moved: RefObject<string | null>;
}

export function SortTable({ rows, all, groups, moved }: SortTableProps) {
  /** 「＋」で作り、名前を書いている途中の区分と、そこへ入れるアカウント */
  const [naming, setNaming] = useState<{ groupId: string; accountId: string } | null>(null);
  const production = groups.find(({ id }) => id === PRODUCTION);
  const guessed = likelyProduction(all.map(({ view }) => view));
  const candidates = production ? rows.filter(({ accountId }) => guessed.has(accountId)) : [];
  const left = rows.filter(({ view }) => view.group === null).length;

  return (
    <section className="sort">
      <div className="title">
        <h3>
          {t("sortTitle")} <span className="count">{left}</span>
        </h3>
        <p>{t("sortHint")}</p>
        {production && candidates.length > 0 && (
          <div className="guess">
            <p>{t("likelyHint")}</p>
            <button
              type="button"
              onClick={() =>
                void saveOverrides(
                  candidates.map(({ accountId }) => ({ accountId, group: production.id })),
                )
              }
            >
              {t("likelyAll", production.name, String(candidates.length))}
            </button>
          </div>
        )}
      </div>
      <span id="likely" hidden>
        {t("likely")}
      </span>
      <table>
        <thead>
          <tr>
            <td />
            {groups.map((group) => (
              <th key={group.id} scope="col" id={`column-${group.id}`}>
                <Thumb look={group} name={group.name} />
                {group.id === naming?.groupId ? (
                  <NameField
                    group={group}
                    selectOnMount
                    onDone={() => {
                      setNaming(null);
                      // 名前を書き終えてから入れる。先に入れると、最後の1個では表ごと消えて名前を書けない
                      void saveGroup(naming.accountId, group.id);
                      // Enter で終えたときは、キー操作の続きを、入れた丸に移す
                      const name = `sort-${naming.accountId} column-${group.id}`;
                      requestAnimationFrame(() => {
                        if (document.activeElement === document.body)
                          document
                            .querySelector<HTMLElement>(`input[aria-labelledby="${name}"]`)
                            ?.focus();
                      });
                    }}
                  />
                ) : (
                  <span title={group.name}>{group.name}</span>
                )}
              </th>
            ))}
            <td />
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <SortRow
              key={row.accountId}
              row={row}
              groups={groups}
              likely={guessed.has(row.accountId) ? production : undefined}
              naming={naming?.accountId === row.accountId ? naming.groupId : undefined}
              onNew={() => {
                const group = newGroup(groups);
                setNaming({ groupId: group.id, accountId: row.accountId });
                void updateGroups((now) => (now.length < MAX_GROUPS ? [...now, group] : now));
              }}
              moved={moved}
            />
          ))}
        </tbody>
      </table>
    </section>
  );
}
