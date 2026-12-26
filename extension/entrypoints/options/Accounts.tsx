// アカウントの一覧。1アカウント1行で、区分といつものリージョンを付け替える
import type { CSSProperties } from "react";
import { groupColor } from "@/lib/colors";
import type { Group } from "@/lib/groups";
import { t } from "@/lib/i18n";
import { saveGroup, saveRegion, type KnownAccount } from "@/lib/store";
import { regionChoices, resolveView, type View } from "@/lib/view";

/** 選択欄の名前は、行と列の見出しをつなげて作る。同じ名前のアカウントも番号で聞き分けられる */
const GROUP_HEADING = "heading-group";
const REGION_HEADING = "heading-region";

interface Row extends KnownAccount {
  view: View;
}

function AccountRow({ row, groups }: { row: Row; groups: readonly Group[] }) {
  const { accountId, memory, override, view } = row;
  const regions = regionChoices(null, memory, override);
  const { region } = override;
  const number = `${accountId}-number`;
  return (
    <tr>
      <th scope="row" id={accountId} style={{ "--group": groupColor(view.group) } as CSSProperties}>
        {view.label}
      </th>
      <td id={number} className="account-number">
        {view.label !== accountId && accountId}
      </td>
      <td>
        <select
          aria-labelledby={`${accountId} ${number} ${GROUP_HEADING}`}
          value={groups.find(({ id }) => id === override.group)?.id ?? "auto"}
          onChange={({ target }) =>
            void saveGroup(accountId, target.value === "auto" ? undefined : target.value)
          }
        >
          <option value="auto">{t("autoWith", view.auto?.group.name ?? t("noGroup"))}</option>
          {groups.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </td>
      <td>
        <select
          aria-labelledby={`${accountId} ${number} ${REGION_HEADING}`}
          value={region === "off" ? region : (region?.code ?? "auto")}
          onChange={({ target }) =>
            void saveRegion(
              accountId,
              target.value === "off" ? "off" : regions.find(({ code }) => code === target.value),
            )
          }
        >
          <option value="auto">{t("autoWith", view.autoRegion?.name ?? t("learning"))}</option>
          {regions.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
          <option value="off">{t("off")}</option>
        </select>
      </td>
    </tr>
  );
}

/**
 * 付け替えの要る、自動では区分の決まらないものを先に並べる。
 * 付け替えたとたんに行が動かないよう、順番は付け替えに左右させない
 */
function toRows(accounts: KnownAccount[], groups: readonly Group[]): Row[] {
  const needsChoice = ({ view }: Row) => Number(view.auto === null);
  return accounts
    .map((account) => ({
      ...account,
      view: resolveView(account.accountId, null, account.memory, account.override, groups),
    }))
    .toSorted(
      (a, b) => needsChoice(b) - needsChoice(a) || a.view.label.localeCompare(b.view.label),
    );
}

export interface AccountsProps {
  accounts: KnownAccount[];
  groups: readonly Group[];
}

export function Accounts({ accounts, groups }: AccountsProps) {
  const rows = toRows(accounts, groups);
  return (
    <section>
      <h2>{t("optionsAccounts")}</h2>
      {rows.some(({ view }) => view.group === null) && <p>{t("optionsUnknownHint")}</p>}
      {rows.length === 0 ? (
        <p>{t("optionsAccountsEmpty")}</p>
      ) : (
        <table className="accounts">
          <thead>
            <tr>
              <th scope="col">{t("accountName")}</th>
              <th scope="col">{t("accountId")}</th>
              <th scope="col" id={GROUP_HEADING}>
                {t("group")}
              </th>
              <th scope="col" id={REGION_HEADING}>
                {t("usualRegion")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <AccountRow key={row.accountId} row={row} groups={groups} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
