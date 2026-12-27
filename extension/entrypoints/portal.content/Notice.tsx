// 取り込んだ結果の知らせ。ポータルの右上に出す
import { useState } from "react";
import icon from "../../../assets/icon.svg?raw";
import { t, type Language } from "@/lib/i18n";

export interface NoticeProps {
  language: Language;
  theme: "light" | "dark";
  /** count は、アイコンを押したときは読めた数、自動のときは新しく見つかった数 */
  found: { count: number; automatic: boolean };
  /** まだ分けていない数 */
  left: number;
  /** このポータルを自動で取り込む許可が、もうあるか */
  allowed: boolean;
  onAllow: () => Promise<boolean>;
  onOpenSettings: () => void;
  onClose: () => void;
}

export function Notice(props: NoticeProps) {
  const { language, theme, found, left, allowed, onAllow, onOpenSettings, onClose } = props;
  /** この知らせから許したか */
  const [justAllowed, setJustAllowed] = useState(false);
  const failed = found.count === 0;
  const title = failed
    ? t("importNone")
    : t(found.automatic ? "importNew" : "importDone", String(found.count));

  return (
    <section
      className="root notice"
      lang={language}
      data-theme={theme}
      aria-label="AWS Console Frame"
    >
      {/* 画像として読むと、ポータルの CSP に止められることがある */}
      <span className="icon" aria-hidden dangerouslySetInnerHTML={{ __html: icon }} />
      <div role="status">
        <h2>{title}</h2>
        <p>
          {failed
            ? t("importNoneHint")
            : left > 0
              ? t("importLeft", String(left))
              : t("importAllSorted")}
        </p>
        {justAllowed && <p>{t("importAllowed")}</p>}
      </div>
      <button type="button" className="close" aria-label={t("close")} onClick={onClose} />
      {!failed && (
        <div className="actions">
          <button type="button" onClick={onOpenSettings}>
            {left > 0 ? t("importSort") : t("openSettings")}
          </button>
          {!allowed && !justAllowed && (
            <button
              type="button"
              className="quiet"
              onClick={() => {
                void onAllow().then(setJustAllowed, () => {
                  // 尋ねているあいだに background が休むと答えが返らない。許可は Chrome に残るので、もう一度押せば通る
                });
              }}
            >
              {t("importAuto")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
