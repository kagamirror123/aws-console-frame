// 見た目を選ぶ部品と、その見本。見本は本物と同じ部品を重ね、選んだ内容にその場で変わる
import type { CSSProperties, ReactNode } from "react";
import { Marks } from "@/components/Marks";
import { TagContent } from "@/components/Tag";
import { COLORS, groupColor, PALETTE, type Color } from "@/lib/colors";
import { badgedIcon } from "@/lib/favicon";
import type { Group } from "@/lib/groups";
import { t, type MessageKey } from "@/lib/i18n";
import { MARKS, type Mark } from "@/lib/marks";
import { POSITIONS, savePosition, type Position } from "@/lib/store";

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

/** 見本のタブに出す、架空のサービスのアイコン */
const SERVICE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#6b7787"/><path d="M8 11h16M8 17h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
)}`;

/** 実際に出る見た目。区分そのものと、アカウントごとに決まった結果のどちらも渡せる */
export interface Appearance {
  color: Color | null;
  marks: readonly Mark[];
}

const colorOf = (look: Appearance) => ({ "--group": groupColor(look) }) as CSSProperties;

/** 印の名前を並べる。印が無ければ「札だけ」 */
export const describeMarks = (marks: readonly Mark[]) =>
  marks.length === 0 ? t("tagOnly") : marks.map((mark) => t(MARK_NAMES[mark])).join(t("listJoin"));

interface ScreenProps {
  look: Appearance;
  /** 透かし文字に出す、区分の名前 */
  name: string;
  className?: string;
  children?: ReactNode;
}

/** 小さなコンソールの絵。本物と同じ部品を重ねる */
function Screen({ look, name, className = "", children }: ScreenProps) {
  return (
    <span className={`screen ${className}`} style={colorOf(look)}>
      <Marks marks={look.marks} name={name} />
      {children}
    </span>
  );
}

/** 一覧や表の見出しに添える、小さな見本。右下の点は札 */
export const Thumb = ({
  look,
  name,
  small,
}: Omit<ScreenProps, "children"> & { small?: boolean }) => (
  <Screen look={look} name={name} className={small ? "thumb small" : "thumb"} />
);

interface StageProps {
  look: Appearance;
  group: Group;
  /** 札に出すアカウントの名前 */
  label: string;
  position: Position;
}

/** 大きな見本。画面の中の札で、札の位置も選ぶ */
export function Stage({ look, group, label, position: chosen }: StageProps) {
  return (
    <div className="preview">
      <div className="stage" style={colorOf(look)}>
        <div className="tab" aria-hidden>
          <img src={badgedIcon(SERVICE, groupColor(look))} alt="" />
          {t("sampleTab")}
        </div>
        <Screen look={look} name={group.name}>
          <span className="lines" />
          <fieldset>
            <legend className="sr-only">{t("optionsPosition")}</legend>
            {POSITIONS.map((position) => (
              <label key={position} data-position={position}>
                <input
                  type="radio"
                  name="position"
                  checked={chosen === position}
                  onChange={() => void savePosition(position)}
                />
                {chosen === position ? (
                  <>
                    <span
                      className="tag"
                      data-highlight={look.marks.length > 0}
                      data-position={position}
                      aria-hidden
                    >
                      <TagContent group={group} label={label} mismatch={null} />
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
      <p>{t("optionsPositionHint")}</p>
    </div>
  );
}

export interface LookPickerProps {
  /** 欄の名前に添える、区分かアカウントの名前 */
  label: string;
  look: Appearance;
  group: Group;
  onColor: (color: Color) => void;
  /** 選び直したあとの印を返す関数を渡す。古い一覧で上書きしないよう、書くときの値から作る */
  onMarks: (change: (marks: readonly Mark[]) => Mark[]) => void;
}

/** 色と見せ方の欄。区分にもアカウントにも同じものを使う */
export function LookPicker({ label, look, group, onColor, onMarks }: LookPickerProps) {
  return (
    <>
      <fieldset aria-label={`${label} ${t("groupColor")}`}>
        <h4 aria-hidden>{t("groupColor")}</h4>
        <div className="colors">
          {COLORS.map((color) => (
            <input
              key={color}
              type="radio"
              name="color"
              aria-label={t(COLOR_NAMES[color])}
              title={t(COLOR_NAMES[color])}
              style={{ "--swatch": PALETTE[color] } as CSSProperties}
              checked={look.color === color}
              onChange={() => onColor(color)}
            />
          ))}
        </div>
      </fieldset>
      <fieldset aria-label={`${label} ${t("marks")}`}>
        <h4 aria-hidden>{t("marks")}</h4>
        <div className="marks">
          {MARKS.map((mark) => (
            <label key={mark}>
              <Screen look={{ ...look, marks: [mark] }} name={group.name} />
              <span>{t(MARK_NAMES[mark])}</span>
              <input
                type="checkbox"
                checked={look.marks.includes(mark)}
                onChange={({ target: { checked } }) =>
                  onMarks((marks) =>
                    MARKS.filter((other) => (other === mark ? checked : marks.includes(other))),
                  )
                }
              />
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
