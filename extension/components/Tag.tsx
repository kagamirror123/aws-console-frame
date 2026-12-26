// 札の中身。コンソールの札と、設定画面の見本の両方で使う
import type { Group } from "@/lib/groups";
import { t } from "@/lib/i18n";
import type { View } from "@/lib/view";

export interface TagContentProps {
  group: Group | null;
  label: string;
  mismatch: View["mismatch"];
}

/** 狭いときに真ん中を省けるよう、最後の区切りから後ろ（-prod など）を分ける */
function splitLabel(label: string): [string, string] {
  const tail = label.match(/.[-_. ][^-_. ]{1,12}$/u)?.[0].slice(1) ?? "";
  return [label.slice(0, label.length - tail.length), tail];
}

export function TagContent({ group, label, mismatch }: TagContentProps) {
  const [head, tail] = splitLabel(label);
  return (
    <>
      {mismatch && (
        <span className="mismatch">
          {t("mismatch", mismatch.current.name, mismatch.usual.name)}
        </span>
      )}
      <span className="group">{group?.name}</span>{" "}
      <span className="name">
        <span className="head">{head}</span>
        {tail}
      </span>
    </>
  );
}
