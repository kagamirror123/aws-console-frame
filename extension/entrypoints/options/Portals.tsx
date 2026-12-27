// AWS アクセスポータルからの取り込みの案内と、自動の入り切り
import icon from "../../../assets/icon.svg";
import { browser } from "wxt/browser";
import { t } from "@/lib/i18n";
import { portalOrigin } from "@/lib/portal";

export interface Portal {
  url: string;
  /** 開くたびに取り込む許可があるか */
  allowed: boolean;
}

/** まだ1度も取り込んでいないとき */
function Guide() {
  return (
    <section className="guide">
      <h2>{t("portalTitle")}</h2>
      <ol>
        <li>
          <strong>{t("portalStep1")}</strong>
          <p>{t("portalStep1Hint")}</p>
        </li>
        <li>
          <strong>
            {t("portalStep2")} <img src={icon} alt="" />
          </strong>
          <p>{t("portalStep2Hint")}</p>
        </li>
      </ol>
      <p>{t("portalElse")}</p>
    </section>
  );
}

function PortalRow({ portal: { url, allowed } }: { portal: Portal }) {
  const origins = [portalOrigin(url)];
  const { host } = new URL(url);
  return (
    <li>
      <span className="host">{host}</span>
      <label>
        <input
          type="checkbox"
          aria-label={`${host} ${t("portalAuto")}`}
          checked={allowed}
          // 許可は、押した操作の中でしか求められない。断られたら印は付かない
          onChange={({ target: { checked } }) =>
            void (checked
              ? browser.permissions.request({ origins })
              : browser.permissions.remove({ origins }))
          }
        />
        <span aria-hidden>{t("portalAuto")}</span>
      </label>
      <a href={url} target="_blank" rel="noreferrer" aria-label={`${host} ${t("portalOpen")}`}>
        {t("portalOpen")}
      </a>
    </li>
  );
}

export function Portals({ portals }: { portals: readonly Portal[] }) {
  if (portals.length === 0) return <Guide />;
  return (
    <section className="portals">
      <p>{t("portalAgain")}</p>
      <ul>
        {portals.map((portal) => (
          <PortalRow key={portal.url} portal={portal} />
        ))}
      </ul>
    </section>
  );
}
