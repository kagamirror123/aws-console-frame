// 区分といつものリージョンの付け替え。札から開く画面と、設定画面のアカウントの欄で使う
import { useId, type CSSProperties, type ReactNode } from "react";
import { groupColor } from "@/lib/colors";
import type { Group, Verdict } from "@/lib/groups";
import { t } from "@/lib/i18n";
import type { Region } from "@/lib/region";
import type { Override } from "@/lib/view";

interface ChoiceProps {
  name: string;
  checked: boolean;
  onSelect: () => void;
  /** 区分の選択肢には、その色の点を添える */
  group?: Group;
  children: ReactNode;
}

export function Choice({ name, checked, onSelect, group, children }: ChoiceProps) {
  return (
    <label className="choice">
      <input type="radio" name={name} checked={checked} onChange={onSelect} />
      <span
        className={group && "dotted"}
        style={group && ({ "--group": groupColor(group) } as CSSProperties)}
      >
        {children}
      </span>
    </label>
  );
}

export interface AccountControlsProps {
  auto: Verdict;
  alias: string | null;
  groups: readonly Group[];
  autoRegion: Region | null;
  /** 「自動」以外に選べるリージョン */
  regions: readonly Region[];
  override: Override;
  /** undefined は「自動」に戻す */
  onGroup: (next: Override["group"]) => void;
  onRegion: (next: Override["region"]) => void;
}

/** 「自動」が何を根拠に、どの区分にするか */
function reason(auto: Verdict, alias: string | null): string {
  if (auto === null) return t("autoUnknown");
  return auto.from === "name"
    ? t("autoFromName", auto.group.name)
    : t("autoFromAlias", auto.group.name, alias ?? "");
}

export function AccountControls(props: AccountControlsProps) {
  const { auto, alias, groups, autoRegion, regions, override, onGroup, onRegion } = props;
  const id = useId();
  const { region } = override;
  // 消された区分を指しているときは「自動」に戻っている
  const chosen = groups.find(({ id: value }) => value === override.group);

  return (
    <>
      <fieldset>
        <legend>
          <span>{t("group")}</span>
          <small>{reason(auto, alias)}</small>
        </legend>
        <div className="choices">
          <Choice
            name={`${id}group`}
            checked={chosen === undefined}
            onSelect={() => onGroup(undefined)}
          >
            {t("auto")}
          </Choice>
          {groups.map((group) => (
            <Choice
              key={group.id}
              name={`${id}group`}
              checked={chosen === group}
              onSelect={() => onGroup(group.id)}
              group={group}
            >
              {group.name}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>
          <span>{t("usualRegion")}</span>
          <small>{autoRegion ? t("oftenUsed", autoRegion.name) : t("learning")}</small>
        </legend>
        <div className="choices">
          <Choice
            name={`${id}region`}
            checked={region === undefined}
            onSelect={() => onRegion(undefined)}
          >
            {t("auto")}
          </Choice>
          {regions.map((value) => (
            <Choice
              key={value.code}
              name={`${id}region`}
              checked={region !== "off" && region?.code === value.code}
              onSelect={() => onRegion(value)}
            >
              {value.name}
            </Choice>
          ))}
          <Choice name={`${id}region`} checked={region === "off"} onSelect={() => onRegion("off")}>
            {t("off")}
          </Choice>
        </div>
      </fieldset>
    </>
  );
}
