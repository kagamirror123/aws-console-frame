// AWS アクセスポータルから、アカウントの名前と番号を取り込む。
// アイコンを押したときに差し込まれ、自動の取り込みを許したポータルでは開くたびに動く
import { createRoot, type Root } from "react-dom/client";
import { browser } from "wxt/browser";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";
import { readTheme } from "@/lib/console";
import { setLanguage } from "@/lib/i18n";
import { ASK_ALLOWED, IMPORT, IS_ALLOWED, OPEN_OPTIONS } from "@/lib/messages";
import { isPortal, readPortal } from "@/lib/portal";
import { loadAll, saveNames, savePortal } from "@/lib/store";
import { trustedClicksOnly } from "@/lib/trusted";
import { resolveAll } from "@/lib/view";
import { Notice, type NoticeProps } from "./Notice";
import css from "./style.css?inline";

/** 一覧はログインのあとに遅れて描かれ、ページを送ると替わるので、読み直す間隔 */
const READ_INTERVAL = 1000;
/** 押したときに一覧がまだ無ければ、これだけ待ってから「読めない」と知らせる */
const PATIENCE = 2000;

const isAllowed = async (): Promise<boolean> =>
  (await browser.runtime.sendMessage(IS_ALLOWED)) === true;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default defineContentScript({
  registration: "runtime",
  cssInjectionMode: "manual",
  async main(ctx) {
    let root: Root | null = null;
    const ui = createShadowRootUi(ctx, {
      name: "aws-console-frame-import",
      css,
      position: "inline",
      anchor: "html",
      append: "last",
      isolateEvents: true,
      onMount(container) {
        trustedClicksOnly(container);
        root = createRoot(container);
      },
      onRemove() {
        root?.unmount();
        root = null;
      },
    });

    const notify = async (found: NoticeProps["found"]) => {
      const { look, accounts } = await loadAll();
      const allowed = await isAllowed();
      setLanguage(look.language);
      const notice = await ui;
      if (root === null) notice.mount();
      root?.render(
        <Notice
          // 続けて押しても、前の知らせの状態を引き継がない
          key={Date.now()}
          language={look.language}
          theme={readTheme(document)}
          found={found}
          left={resolveAll(accounts, look.groups).filter(({ view }) => view.group === null).length}
          allowed={allowed}
          onAllow={async () => (await browser.runtime.sendMessage(ASK_ALLOWED)) === true}
          onOpenSettings={() => void browser.runtime.sendMessage(OPEN_OPTIONS)}
          onClose={() => notice.remove()}
        />,
      );
    };

    /** 取り込んで、初めて名前の分かった数を返す */
    const save = async (accounts: ReturnType<typeof readPortal>) => {
      // ? や # から後ろには、一覧の表示の状態などが入るので残さない
      await savePortal(location.origin + location.pathname);
      return saveNames(accounts);
    };

    const onIcon = async () => {
      let accounts = readPortal(document);
      for (let waited = 0; accounts.length === 0 && waited < PATIENCE; waited += 250) {
        await pause(250);
        accounts = readPortal(document);
      }
      if (accounts.length > 0) await save(accounts);
      await notify({ count: accounts.length, automatic: false });
    };
    const onMessage = (message: unknown) => {
      if (message === IMPORT) void onIcon();
    };
    browser.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => browser.runtime.onMessage.removeListener(onMessage));

    // 押して差し込まれただけのポータルでは、押したときにしか読まない
    if (!(await isAllowed())) return;
    let seen = "";
    const read = async () => {
      // 許可はオリジンの単位なので、同じ所にある WorkMail などの画面でも動く
      if (!isPortal(location.href)) return;
      const accounts = readPortal(document);
      const now = JSON.stringify(accounts);
      if (accounts.length === 0 || now === seen) return;
      seen = now;
      // 開いているあいだに許可が取り消されたら、もう取り込まない
      if (!(await isAllowed())) return;
      const count = await save(accounts);
      if (count > 0) await notify({ count, automatic: true });
    };
    void read();
    ctx.setInterval(() => void read(), READ_INTERVAL);
  },
});
