// 区分の一覧。1区分1行で、名前・色・語・目立たせるかを変える
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { COLORS, PALETTE, type Color } from "@/lib/colors";
import {
  defaultGroups,
  MAX_GROUPS,
  MAX_NAME,
  MAX_WORDS,
  newGroup,
  parseWords,
  type Group,
} from "@/lib/groups";
import { t, type MessageKey } from "@/lib/i18n";
import { removeGroup, resetGroups, updateGroups, type Look } from "@/lib/store";

const COLOR_NAMES = {
  red: "colorRed",
  orange: "colorOrange",
  yellow: "colorYellow",
  green: "colorGreen",
  teal: "colorTeal",
  blue: "colorBlue",
  violet: "colorViolet",
  pink: "colorPink",
} as const satisfies Record<Color, MessageKey>;

interface TextFieldProps {
  label: string;
  value: string;
  maxLength: number;
  selectOnMount?: boolean;
  onCommit: (value: string) => void;
}

/** 書き終えたとき（欄を離れるか Enter）にだけ保存する。1字ごとだと、同期の書き込みの上限に当たる */
function TextField({ label, value, maxLength, selectOnMount, onCommit }: TextFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current) input.current.value = value;
  }, [value]);
  useEffect(() => {
    if (selectOnMount) input.current?.select();
  }, [selectOnMount]);
  const commit = () => {
    const text = input.current?.value.trim() ?? "";
    if (text !== value) onCommit(text);
  };
  return (
    <input
      ref={input}
      type="text"
      aria-label={label}
      defaultValue={value}
      maxLength={maxLength}
      autoComplete="off"
      spellCheck={false}
      onBlur={commit}
      onKeyDown={({ key, nativeEvent }) => {
        // 変換を決める Enter では保存しない
        if (key === "Enter" && !nativeEvent.isComposing) commit();
      }}
    />
  );
}

interface GroupRowProps {
  group: Group;
  isNew: boolean;
  onChange: (change: Partial<Group>) => void;
  onRemove: () => void;
}

function GroupRow({ group, isNew, onChange, onRemove }: GroupRowProps) {
  const { id, name, color, highlight, words } = group;
  const text = words.join(", ");
  /** 欄の名前に区分の名前を添え、どの行のものか聞き分けられるようにする */
  const labelled = (key: MessageKey) => `${name} ${t(key)}`;
  /** 空の名前では保存せず、元の名前に戻す */
  const [attempt, setAttempt] = useState(0);
  return (
    <tr>
      <td className="group-name">
        <TextField
          key={attempt}
          label={labelled("groupName")}
          value={name}
          maxLength={MAX_NAME}
          selectOnMount={isNew}
          onCommit={(next) => (next === "" ? setAttempt(attempt + 1) : onChange({ name: next }))}
        />
      </td>
      <td>
        <fieldset className="colors">
          <legend className="sr-only">{labelled("groupColor")}</legend>
          {COLORS.map((value) => (
            <input
              key={value}
              type="radio"
              name={`color-${id}`}
              aria-label={t(COLOR_NAMES[value])}
              title={t(COLOR_NAMES[value])}
              style={{ "--swatch": PALETTE[value] } as CSSProperties}
              checked={color === value}
              onChange={() => onChange({ color: value })}
            />
          ))}
        </fieldset>
      </td>
      <td className="group-words">
        <TextField
          label={labelled("groupWords")}
          value={text}
          maxLength={MAX_WORDS}
          onCommit={(next) => onChange({ words: parseWords(next) })}
        />
      </td>
      <td className="group-highlight">
        <label>
          <input
            type="checkbox"
            aria-label={labelled("groupHighlight")}
            checked={highlight}
            onChange={({ target }) => onChange({ highlight: target.checked })}
          />
          <span aria-hidden>{t("groupHighlight")}</span>
        </label>
      </td>
      <td className="group-remove">
        <button
          type="button"
          aria-label={`${name} ${t("groupRemove")}`}
          title={t("groupRemove")}
          onClick={onRemove}
        />
      </td>
    </tr>
  );
}

export interface GroupsProps {
  look: Look;
  /** 触れた区分を見本に出す */
  onTouch: (id: string) => void;
}

export function Groups({ look, onTouch }: GroupsProps) {
  const { groups, language } = look;
  const [added, setAdded] = useState<string | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const isDefault = JSON.stringify(groups) === JSON.stringify(defaultGroups(language));

  const add = () => {
    const group = newGroup(groups);
    setAdded(group.id);
    onTouch(group.id);
    void updateGroups((now) => (now.length < MAX_GROUPS ? [...now, group] : now));
  };
  return (
    <section>
      <h2>{t("optionsGroups")}</h2>
      <p>{t("optionsGroupsHint")}</p>
      <table className="groups">
        <thead>
          <tr>
            {(["groupName", "groupColor", "groupWords", "groupHighlight"] as const).map((key) => (
              <th key={key} scope="col">
                {t(key)}
              </th>
            ))}
            <td />
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <GroupRow
              key={group.id}
              group={group}
              isNew={group.id === added}
              onChange={(change) => {
                onTouch(group.id);
                void updateGroups((now) =>
                  now.map((other) => (other.id === group.id ? { ...other, ...change } : other)),
                );
              }}
              onRemove={() => {
                // 目立たせる区分が消えると、開いている画面の印もその場で消える
                if (group.highlight && !confirm(t("groupRemoveConfirm", group.name))) return;
                void removeGroup(group.id);
                // 押したボタンごと消えるので、キー操作の続きを近くに移す
                addButton.current?.focus();
              }}
            />
          ))}
        </tbody>
      </table>
      <div className="actions">
        <button ref={addButton} type="button" disabled={groups.length >= MAX_GROUPS} onClick={add}>
          {t("groupAdd")}
        </button>
        {!isDefault && (
          <button
            type="button"
            className="quiet"
            onClick={() => {
              if (confirm(t("groupResetConfirm"))) void resetGroups();
            }}
          >
            {t("groupReset")}
          </button>
        )}
      </div>
    </section>
  );
}
