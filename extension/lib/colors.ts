// 区分の色。塗りつぶさず、点・線・薄い色にだけ使う

/** 選べる色。暗い札の上でも、明るい画面の縁でも見分けられる明るさに揃える */
export const PALETTE = {
  red: "#f2394b",
  orange: "#e98a2e",
  yellow: "#d3b11f",
  green: "#45b37a",
  teal: "#22b0b8",
  blue: "#4a8df6",
  violet: "#9a74f0",
  pink: "#e95fa8",
} as const;

export type Color = keyof typeof PALETTE;
export const COLORS = Object.keys(PALETTE) as Color[];

/** 区分の決まっていないアカウント。どの区分とも紛れないよう、選べる色には入れない */
const UNGROUPED = "#8b97a6";

export function groupColor(group: { color: Color } | null): string {
  return group === null ? UNGROUPED : PALETTE[group.color];
}
