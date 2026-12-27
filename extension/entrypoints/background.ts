import { browser, type Browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { ASK_ALLOWED, IMPORT, IS_ALLOWED, OPEN_OPTIONS } from "@/lib/messages";
import { isPortal, isPortalOrigin, portalOrigin } from "@/lib/portal";

const ID = "portal";
const FILE = "/content-scripts/portal.js";

/** ポータルで押したら表示中の一覧を取り込み、ほかのページでは設定画面を開く */
async function onIconClick({ id, url }: Browser.tabs.Tab): Promise<void> {
  if (id === undefined || !isPortal(url)) {
    await browser.runtime.openOptionsPage();
    return;
  }
  const request = () => browser.tabs.sendMessage(id, IMPORT);
  try {
    // 自動の取り込みを許したポータルや、2度目に押したときは、もう入っている
    await request();
  } catch {
    await browser.scripting.executeScript({ target: { tabId: id }, files: [FILE] });
    await request();
  }
}

/**
 * 自動の取り込みの登録を、許可の有無に合わせる。登録は拡張の更新で消え、許可は Chrome の画面からも取り消せる。
 * 重なって呼ばれても同じ登録を2度作らないよう、順番に行う
 */
async function syncAutoImport(): Promise<void> {
  await navigator.locks.request(ID, async () => {
    const { origins = [] } = await browser.permissions.getAll();
    const matches = origins.filter(isPortalOrigin);
    const ids = [ID];
    const script = { id: ID, js: [FILE], matches };
    const registered = await browser.scripting.getRegisteredContentScripts({ ids });
    if (matches.length === 0) {
      if (registered.length > 0) await browser.scripting.unregisterContentScripts({ ids });
    } else if (registered.length > 0) {
      await browser.scripting.updateContentScripts([script]);
    } else {
      await browser.scripting.registerContentScripts([script]);
    }
  });
}

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => void onIconClick(tab));

  // content script からは runtime.openOptionsPage も permissions も呼べないので、ここで肩代わりする
  browser.runtime.onMessage.addListener(
    (message: unknown, sender, reply: (ok: boolean) => void) => {
      if (message === OPEN_OPTIONS) void browser.runtime.openOptionsPage();
      if (message !== IS_ALLOWED && message !== ASK_ALLOWED) return false;
      if (sender.url === undefined) return false;
      const origins = [portalOrigin(sender.url)];
      // 許可を求められるのは、利用者の操作が続いているあいだだけ。何かを待つと切れるので、すぐに呼ぶ
      const answer =
        message === ASK_ALLOWED
          ? browser.permissions.request({ origins })
          : browser.permissions.contains({ origins });
      void answer.catch(() => false).then(reply);
      return true;
    },
  );

  const sync = () => void syncAutoImport();
  browser.runtime.onInstalled.addListener(sync);
  browser.runtime.onStartup.addListener(sync);
  browser.permissions.onAdded.addListener(sync);
  browser.permissions.onRemoved.addListener(sync);
});
