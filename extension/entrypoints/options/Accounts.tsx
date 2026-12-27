// 区分の中のアカウントの行。押すと、すぐ下に設定が開く
import { useEffect, useRef, useState, type RefObject } from "react";
import { AccountControls, Choice } from "@/components/AccountControls";
import type { Group } from "@/lib/groups";
import { t } from "@/lib/i18n";
import type { Region } from "@/lib/region";
import { saveAccountLook, saveGroup, saveRegion, type Position } from "@/lib/store";
import { regionChoices, type Row } from "@/lib/view";
import { LookPicker, Stage, Thumb } from "./Look";

/** 一覧のどの行にも同じように渡すもの */
export interface Shared {
  groups: readonly Group[];
  position: Position;
  /** どれかのアカウントで使っているリージョン */
  regions: readonly Region[];
  /** 設定を開いているもの。1つだけ */
  open: string | null;
  onOpen: (key: string | null) => void;
  /** 区分を替えて行が別の所へ移ったアカウント。移った先で、キー操作の続きができるようにする */
  moved: RefObject<string | null>;
}

const isSame = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

function AccountPanel({ row, group, shared }: { row: Row; group: Group; shared: Shared }) {
  const { accountId, memory, override, view } = row;
  const { groups, regions, position, moved, onOpen } = shared;
  const [own, setOwn] = useState(override.look !== undefined);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (moved.current !== accountId) return;
    moved.current = null;
    // 見本の中にも選ぶ欄（札の位置）があるので、区分の欄を名指しする
    panel.current?.querySelector<HTMLInputElement>(".choices input:checked")?.focus();
  }, [accountId, moved]);

  return (
    <div className="panel" ref={panel} role="group" aria-label={view.label}>
      <Stage look={view} group={group} label={view.label} position={position} />
      <div className="fields">
        <AccountControls
          auto={view.auto}
          alias={view.alias}
          groups={groups}
          autoRegion={view.autoRegion}
          regions={regionChoices(null, memory, override, regions)}
          override={override}
          onGroup={(next) => {
            moved.current = accountId;
            // 決まらない名前を自動に戻すと、この行は「まだ分けていない」表へ移る
            if (next === undefined && view.auto === null) onOpen(null);
            void saveGroup(accountId, next);
          }}
          onRegion={(next) => void saveRegion(accountId, next)}
        />
        <fieldset>
          <legend>{t("look")}</legend>
          <div className="choices">
            <Choice
              name="own"
              checked={!own}
              onSelect={() => {
                setOwn(false);
                void saveAccountLook(accountId, undefined);
              }}
            >
              {t("lookSame")}
            </Choice>
            <Choice name="own" checked={own} onSelect={() => setOwn(true)}>
              {t("lookOwn")}
            </Choice>
          </div>
        </fieldset>
        {own && (
          // 区分と同じものを選んだら、その項目は区分に従う形へ戻す
          <LookPicker
            label={view.label}
            look={view}
            group={group}
            onColor={(color) =>
              void saveAccountLook(accountId, { color: color === group.color ? undefined : color })
            }
            onMarks={(change) => {
              const marks = change(view.marks);
              void saveAccountLook(accountId, {
                marks: isSame(marks, group.marks) ? undefined : marks,
              });
            }}
          />
        )}
      </div>
    </div>
  );
}

export function AccountRow({ row, group, shared }: { row: Row; group: Group; shared: Shared }) {
  const { accountId, override, view } = row;
  const key = `account:${accountId}`;
  const isOpen = shared.open === key;
  const item = useRef<HTMLLIElement>(null);
  // 上で開いていた設定が閉じると行がずれるので、押した行を画面の中に戻す
  useEffect(() => {
    if (isOpen) item.current?.scrollIntoView({ block: "nearest" });
  }, [isOpen]);
  const { region } = override;
  const isOwn = view.color !== group.color || !isSame(view.marks, group.marks);
  return (
    <li ref={item}>
      <button
        type="button"
        className="account"
        aria-expanded={isOpen}
        onClick={() => shared.onOpen(isOpen ? null : key)}
      >
        <span className="account-name">{view.label}</span>{" "}
        <span className="account-number">{view.label !== accountId && accountId}</span>{" "}
        <span className="differences">
          {region && (
            <span
              className="region"
              title={region === "off" ? t("off") : t("pinnedRegion", region.name)}
            >
              {region === "off" ? t("off") : region.name}
            </span>
          )}{" "}
          {isOwn && (
            <span title={t("custom")}>
              <Thumb look={view} name={group.name} small />
              <span className="sr-only">{t("custom")}</span>
            </span>
          )}
        </span>
      </button>
      {isOpen && <AccountPanel row={row} group={group} shared={shared} />}
    </li>
  );
}
