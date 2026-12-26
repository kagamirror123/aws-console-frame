import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { Marks } from "@/components/Marks";
import { TagContent } from "@/components/Tag";
import { groupColor } from "@/lib/colors";
import { placeTag } from "@/lib/dock";
import { t } from "@/lib/i18n";
import type { Region } from "@/lib/region";
import type { Look } from "@/lib/store";
import type { Override, View } from "@/lib/view";
import { AccountControls } from "./AccountControls";

export interface OverlayProps extends Look {
  theme: "light" | "dark";
  view: View;
  regions: readonly Region[];
  override: Override;
  onGroup: (next: Override["group"]) => void;
  onRegion: (next: Override["region"]) => void;
  onOpenSettings: () => void;
}

export function Overlay(props: OverlayProps) {
  const {
    theme,
    language,
    view,
    position,
    marks,
    groups,
    regions,
    override,
    onGroup,
    onRegion,
    onOpenSettings,
  } = props;
  const tag = useRef<HTMLButtonElement>(null);
  const focusLeaving = useRef(false);
  // 描き直すと札の幅が変わるので、画面に出る前に置き直す
  useLayoutEffect(() => {
    if (tag.current) placeTag(tag.current, position);
  });

  return (
    <div
      className="root"
      lang={language}
      data-theme={theme}
      style={{ "--group": groupColor(view.group) } as CSSProperties}
    >
      {view.group?.highlight && <Marks marks={marks} name={view.group.name} />}
      <button
        ref={tag}
        type="button"
        className="tag"
        popoverTarget="panel"
        // 名前は真ん中を省けるよう2つに分けて描くので、読み上げには分けないものを渡す
        aria-label={[
          view.mismatch && t("mismatch", view.mismatch.current.name, view.mismatch.usual.name),
          view.group?.name,
          view.label,
        ]
          .filter(Boolean)
          .join(" ")}
        title={t("tagHint")}
        data-highlight={view.group?.highlight}
        data-position={position}
      >
        <TagContent group={view.group} label={view.label} mismatch={view.mismatch} />
      </button>
      <section
        id="panel"
        className="panel"
        popover="auto"
        aria-label={view.label}
        // shadow root の中の popover は、閉じても Chrome がフォーカスを戻さない
        onBeforeToggle={(event) => {
          focusLeaving.current =
            event.newState === "closed" && event.currentTarget.matches(":focus-within");
        }}
        onToggle={() => {
          if (focusLeaving.current) tag.current?.focus();
          focusLeaving.current = false;
        }}
      >
        <header>
          <h2>{view.label}</h2>
          {view.label !== view.accountId && <span>{view.accountId}</span>}
        </header>
        <div className="live">
          <AccountControls
            auto={view.auto}
            alias={view.alias}
            groups={groups}
            autoRegion={view.autoRegion}
            regions={regions}
            override={override}
            onGroup={onGroup}
            onRegion={onRegion}
          />
          <button type="button" className="link" onClick={onOpenSettings}>
            {t("openSettings")}
          </button>
        </div>
        <div className="stale">
          <p>{t("stale")}</p>
          <button type="button" className="link" onClick={() => location.reload()}>
            {t("reload")}
          </button>
        </div>
      </section>
    </div>
  );
}
