// 見た目の設定。見本が、選んだ内容にその場で変わる
import type { CSSProperties, ReactNode } from "react";
import { Marks } from "@/components/Marks";
import { TagContent } from "@/components/Tag";
import { groupColor } from "@/lib/colors";
import { badgedIcon } from "@/lib/favicon";
import type { Group } from "@/lib/groups";
import { t, type MessageKey } from "@/lib/i18n";
import { MARKS, type Mark } from "@/lib/marks";
import { POSITIONS, saveMark, savePosition, type Look, type Position } from "@/lib/store";

const POSITION_NAMES = {
  "top-left": "positionTopLeft",
  "top-center": "positionTopCenter",
  "top-right": "positionTopRight",
  "bottom-left": "positionBottomLeft",
  "bottom-right": "positionBottomRight",
} as const satisfies Record<Position, MessageKey>;

const MARK_NAMES = {
  corners: "markCorners",
  glow: "markGlow",
  header: "markHeader",
  watermark: "markWatermark",
} as const satisfies Record<Mark, MessageKey>;

/** 見本のタブに出す、架空のサービスのアイコン */
const SERVICE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#6b7787"/><path d="M8 11h16M8 17h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
)}`;

const colorOf = (group: Group | null) => ({ "--group": groupColor(group) }) as CSSProperties;

interface ScreenProps {
  group: Group | null;
  marks: readonly Mark[];
  children?: ReactNode;
}

/** 小さなコンソールの絵。本物と同じ部品を重ねる */
function Screen({ group, marks, children }: ScreenProps) {
  return (
    <div className="screen">
      <Marks marks={marks} name={group?.name ?? ""} />
      {children}
    </div>
  );
}

interface StageProps {
  look: Look;
  group: Group | null;
  onPreview: (id: string) => void;
}

function Stage({ look, group, onPreview }: StageProps) {
  return (
    <div className="stage" style={colorOf(group)}>
      <div className="tabs" role="group" aria-label={t("preview")}>
        {look.groups.map((value) => (
          <button
            key={value.id}
            type="button"
            aria-pressed={value === group}
            onClick={() => onPreview(value.id)}
          >
            <img src={badgedIcon(SERVICE, groupColor(value))} alt="" />
            <span>{value.name}</span>
          </button>
        ))}
      </div>
      <Screen group={group} marks={group?.highlight ? look.marks : []}>
        <div className="lines" />
        <fieldset>
          <legend className="sr-only">{t("optionsPosition")}</legend>
          {POSITIONS.map((position) => (
            <label key={position} data-position={position}>
              <input
                type="radio"
                name="position"
                checked={look.position === position}
                onChange={() => void savePosition(position)}
              />
              {look.position === position ? (
                <>
                  <span
                    className="tag"
                    data-highlight={group?.highlight}
                    data-position={position}
                    aria-hidden
                  >
                    <TagContent
                      group={group}
                      label={`shop-${group?.words[0] ?? "main"}`}
                      mismatch={null}
                    />
                  </span>
                  <span className="sr-only">{t(POSITION_NAMES[position])}</span>
                </>
              ) : (
                <span className="ghost">{t(POSITION_NAMES[position])}</span>
              )}
            </label>
          ))}
        </fieldset>
      </Screen>
    </div>
  );
}

function MarkPicker({ look, group }: { look: Look; group: Group | null }) {
  return (
    <div className="marks">
      {MARKS.map((mark) => (
        <label key={mark} style={colorOf(group)}>
          <Screen group={group} marks={[mark]} />
          <span>{t(MARK_NAMES[mark])}</span>
          <input
            type="checkbox"
            checked={look.marks.includes(mark)}
            onChange={({ target }) => void saveMark(mark, target.checked)}
          />
        </label>
      ))}
    </div>
  );
}

export interface LookSettingsProps {
  look: Look;
  previewed: string | null;
  onPreview: (id: string) => void;
}

export function LookSettings({ look, previewed, onPreview }: LookSettingsProps) {
  const highlighted = look.groups.find(({ highlight }) => highlight) ?? null;
  const group =
    look.groups.find(({ id }) => id === previewed) ?? highlighted ?? look.groups[0] ?? null;
  /** 見せ方の絵に使う区分。目立たせない区分を見ているあいだも、目立たせる区分の色で描く */
  const example = group?.highlight ? group : highlighted;
  return (
    <section>
      <h2>{t("optionsLook")}</h2>
      <div className="look">
        <div>
          <Stage look={look} group={group} onPreview={onPreview} />
          <p>{t("optionsPositionHint")}</p>
        </div>
        <div onChange={() => example && onPreview(example.id)}>
          <h3>{t("optionsMarks")}</h3>
          <MarkPicker look={look} group={example} />
          <p>{t("optionsMarksHint")}</p>
        </div>
      </div>
    </section>
  );
}
