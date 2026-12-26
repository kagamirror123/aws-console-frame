// 目立たせる区分の見せ方。コンソールの上と、設定画面の見本の両方で使う
import type { CSSProperties } from "react";
import type { Mark } from "@/lib/marks";

/** 文字の並びの、おおよその幅（em）。長い名前の透かしを画面の幅に収めるために使う */
const widthOf = (text: string) =>
  [...text].reduce((width, char) => width + (char > "\u2e80" ? 1 : 0.7), 0);

export function Marks({ marks, name }: { marks: readonly Mark[]; name: string }) {
  return marks.map((mark) => (
    <div
      key={mark}
      className={`mark ${mark}`}
      data-name={name}
      style={{ "--name-width": widthOf(name) } as CSSProperties}
    />
  ));
}
