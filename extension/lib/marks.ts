/** 画面に付ける印の見せ方。いくつでも重ねられる */
export const MARKS = ["corners", "glow", "header", "watermark"] as const;
export type Mark = (typeof MARKS)[number];
