// 区分ごとの一覧。区分を押すと、すぐ下に名前・色・見せ方・並び順の設定が開く
import { useEffect, useRef } from "react";
import { MAX_NAME, type Group } from "@/lib/groups";
import { t } from "@/lib/i18n";
import { removeGroup, updateGroups } from "@/lib/store";
import type { Row } from "@/lib/view";
import { AccountRow, type Shared } from "./Accounts";
import { describeMarks, LookPicker, Stage, Thumb } from "./Look";

export interface NameFieldProps {
  group: Group;
  selectOnMount?: boolean;
  /** 書き終えたとき。変えていなくても呼ぶ */
  onDone?: () => void;
}

/**
 * 書き終えたとき（欄を離れるか Enter）にだけ保存する。1字ごとだと、同期の書き込みの上限に当たる。
 * 空の名前では保存せず、元の名前に戻す
 */
export function NameField({ group, selectOnMount, onDone }: NameFieldProps) {
  const { id, name } = group;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current) input.current.value = name;
  }, [name]);
  useEffect(() => {
    if (selectOnMount) input.current?.select();
  }, [selectOnMount]);
  const commit = () => {
    if (!input.current) return;
    const text = input.current.value.trim();
    if (text === "") input.current.value = name;
    else if (text !== name)
      void updateGroups((now) =>
        now.map((other) => (other.id === id ? { ...other, name: text } : other)),
      );
  };
  return (
    <input
      ref={input}
      type="text"
      aria-label={`${name} ${t("groupName")}`}
      defaultValue={name}
      maxLength={MAX_NAME}
      autoComplete="off"
      spellCheck={false}
      onBlur={() => {
        commit();
        onDone?.();
      }}
      onKeyDown={({ key, nativeEvent, currentTarget }) => {
        // 変換を決める Enter では保存しない
        if (key !== "Enter" || nativeEvent.isComposing) return;
        if (onDone) currentTarget.blur();
        else commit();
      }}
    />
  );
}

/** 隣と入れ替える。端なら何もしない */
const move = (id: string, step: -1 | 1) => (now: Group[]) => {
  const from = now.findIndex((group) => group.id === id);
  const [group, other] = [now[from], now[from + step]];
  return group && other ? now.with(from, other).with(from + step, group) : now;
};

interface GroupPanelProps {
  group: Group;
  rows: readonly Row[];
  isNew: boolean;
  shared: Shared;
  /** 消すと、押したボタンごと消えるので、キー操作の続きを近くに移す */
  onRemoved: () => void;
}

function GroupPanel({ group, rows, isNew, shared, onRemoved }: GroupPanelProps) {
  const { id, name } = group;
  const { groups, position } = shared;
  const update = (change: (now: Group) => Partial<Group>) =>
    void updateGroups((now) =>
      now.map((other) => (other.id === id ? { ...other, ...change(other) } : other)),
    );
  return (
    <div className="panel" role="group" aria-label={name}>
      <Stage
        look={group}
        group={group}
        label={rows[0]?.view.label ?? "shop-main"}
        position={position}
      />
      <div className="fields">
        <div>
          <h4 aria-hidden>{t("groupName")}</h4>
          <NameField group={group} selectOnMount={isNew} />
        </div>
        <LookPicker
          label={name}
          look={group}
          group={group}
          onColor={(color) => update(() => ({ color }))}
          onMarks={(change) => update(({ marks }) => ({ marks: change(marks) }))}
        />
        <div className="actions">
          {(
            [
              [-1, "moveUp", groups[0]?.id],
              [1, "moveDown", groups.at(-1)?.id],
            ] as const
          ).map(([step, key, end]) => (
            <button
              key={key}
              type="button"
              className="quiet"
              // disabled にすると、端に着いたときにキー操作の続きが失われる
              aria-disabled={id === end}
              aria-label={`${name} ${t(key)}`}
              onClick={() => id !== end && void updateGroups(move(id, step))}
            >
              {t(key)}
            </button>
          ))}
          <button
            type="button"
            className="quiet remove"
            aria-label={`${name} ${t("groupRemove")}`}
            onClick={() => {
              // 目立たせる区分が消えると、開いている画面の印もその場で消える
              if (
                (group.marks.length > 0 || rows.length > 0) &&
                !confirm(t("groupRemoveConfirm", name))
              )
                return;
              void removeGroup(id);
              onRemoved();
            }}
          >
            {t("groupRemove")}
          </button>
        </div>
      </div>
    </div>
  );
}

function GroupSection(props: GroupPanelProps) {
  const { group, rows, shared } = props;
  const key = `group:${group.id}`;
  const isOpen = shared.open === key;
  const head = useRef<HTMLHeadingElement>(null);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    // 長い一覧の途中へ送らず、見出しと設定だけを見せる
    section.current?.querySelector(".panel")?.scrollIntoView({ block: "nearest" });
    head.current?.scrollIntoView({ block: "nearest" });
  }, [isOpen]);
  return (
    <section className="group-section" data-open={isOpen} ref={section}>
      <h3 ref={head}>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => shared.onOpen(isOpen ? null : key)}
        >
          <Thumb look={group} name={group.name} />
          <span className="group-title">
            <span className="group-label">{group.name}</span>{" "}
            <span className="count">{rows.length}</span>
          </span>{" "}
          <span className="group-marks">{describeMarks(group.marks)}</span>
        </button>
      </h3>
      {isOpen && <GroupPanel {...props} />}
      {rows.length === 0 ? (
        <p className="empty">{t("groupEmpty")}</p>
      ) : (
        <ul>
          {rows.map((row) => (
            <AccountRow key={row.accountId} row={row} group={group} shared={shared} />
          ))}
        </ul>
      )}
    </section>
  );
}

export interface GroupListProps {
  rows: readonly Row[];
  shared: Shared;
  /** 足したばかりの区分。名前をすぐ書けるようにする */
  added: string | null;
  onRemoved: () => void;
}

export function GroupList({ rows, shared, added, onRemoved }: GroupListProps) {
  return shared.groups.map((group) => (
    <GroupSection
      key={group.id}
      group={group}
      rows={rows.filter(({ view }) => view.group?.id === group.id)}
      isNew={group.id === added}
      shared={shared}
      onRemoved={onRemoved}
    />
  ));
}
