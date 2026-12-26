import { createRoot, type Root } from "react-dom/client";
import { browser } from "wxt/browser";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";
import {
  readAccountAlias,
  readAccountId,
  readAccountName,
  readRegion,
  readTheme,
} from "@/lib/console";
import { groupColor } from "@/lib/colors";
import { headerBottom, placeTag } from "@/lib/dock";
import { createFavicon } from "@/lib/favicon";
import { setLanguage } from "@/lib/i18n";
import { OPEN_OPTIONS } from "@/lib/messages";
import { hourOf } from "@/lib/region";
import {
  loadMemory,
  loadSettings,
  parseMemory,
  recordVisit,
  saveAlias,
  saveGroup,
  saveName,
  saveRegion,
  watchStorage,
} from "@/lib/store";
import { regionChoices, resolveView, type CurrentRegion } from "@/lib/view";
import { Overlay } from "./Overlay";
import css from "./style.css?inline";

/** 画面を読み直す間隔。1回に数か所しか見ないので軽く、裏のタブでは Chrome がさらに間引く */
const READ_INTERVAL = 1000;

/**
 * アカウントの情報は、ふつうは最初の HTML にある。遅れて入る画面でも本番の印を出せるよう、出るまで待つ。
 * ログイン前の画面では、待ち続けるだけで何も出さない
 */
async function waitForAccount(): Promise<string | null> {
  for (;;) {
    const accountId = readAccountId(document);
    if (accountId !== null) return accountId;
    await new Promise((resolve) => setTimeout(resolve, READ_INTERVAL));
    // 待つあいだに拡張が更新されていたら、もう保存を読めない
    if (browser.runtime?.id === undefined) return null;
  }
}

export default defineContentScript({
  matches: ["https://*.console.aws.amazon.com/*"],
  runAt: "document_end",
  cssInjectionMode: "manual",
  async main(ctx) {
    const firstId = await waitForAccount();
    if (firstId === null) return;
    let accountId = firstId;

    // 読んでいる間に付け替えられても取りこぼさないよう、先に見張ってから読む
    let refresh = () => {};
    ctx.onInvalidated(watchStorage(() => refresh()));
    await saveAlias(accountId, readAccountAlias(document, accountId));
    // 前に見た名前で先に枠を出し、ヘッダーが描かれたら読み直す
    let memory = await loadMemory(accountId);
    let settings = await loadSettings(accountId);
    let headerName: string | null = null;
    let region: CurrentRegion = null;

    let root: Root | null = null;
    let drawn = "";
    let color = "";
    const setFavicon = createFavicon(document);

    /** ヘッダーとフッターの今の位置に、色と札を合わせる */
    const place = () => {
      // AWS が <html> の中身を入れ替えて外されても、つなぎ直す
      if (!ui.shadowHost.isConnected) document.documentElement.append(ui.shadowHost);
      ui.shadowHost.style.setProperty("--header-height", `${headerBottom(document)}px`);
      const tag = ui.shadow.querySelector<HTMLElement>(".tag");
      if (tag) placeTag(tag, settings.position);
    };

    /** 今の画面に、表示を合わせる。変わっていなければ描き直さない */
    const sync = () => {
      const { override, ...look } = settings;
      setLanguage(look.language);
      const theme = readTheme(document);
      const view = resolveView(accountId, region, memory, override, look.groups);
      color = groupColor(view.group);
      void setFavicon(color);

      const regions = regionChoices(region, memory, override);
      const next = JSON.stringify([theme, view, settings, regions]);
      if (next !== drawn) {
        drawn = next;
        root?.render(
          <Overlay
            theme={theme}
            view={view}
            {...look}
            regions={regions}
            override={override}
            onGroup={(group) => void saveGroup(accountId, group)}
            onRegion={(value) => void saveRegion(accountId, value)}
            onOpenSettings={() => void browser.runtime.sendMessage(OPEN_OPTIONS)}
          />,
        );
      }
      place();
    };

    /**
     * ヘッダーは後から描かれ、描きかけの値が出ることも、画面の中の移動で変わることもある。
     * どこかで読むのをやめると間違えたまま残るので、読み続けて直す
     */
    const read = () => {
      const nextId = readAccountId(document);
      if (nextId !== null && nextId !== accountId) {
        // 画面を開いたままアカウントが替わったら、前のアカウントの名前と付け替えを捨てて読み直す
        accountId = nextId;
        headerName = null;
        region = null;
        memory = parseMemory({}, accountId);
        settings = { ...settings, override: {} };
        void saveAlias(accountId, readAccountAlias(document, accountId)).then(() => refresh());
      }
      const nextName = readAccountName(document, accountId);
      // 名前の見えないロールで開いても、前に見た名前は忘れない
      if (nextName !== null && nextName !== headerName) {
        headerName = nextName;
        if (nextName !== memory.name) void saveName(accountId, nextName);
        memory = { ...memory, name: nextName };
      }
      const nextRegion = readRegion(document);
      if (nextRegion !== null) {
        const from = typeof region === "object" ? region : null;
        region = nextRegion;
        // 一覧が描きかけのあいだはコードが名前の代わりになるので、名前が分かったら書き直す
        if (region !== "global" && (region.code !== from?.code || region.name !== from.name)) {
          void recordVisit(accountId, region, hourOf(Date.now()));
        }
      }
      sync();
    };

    const ui = await createShadowRootUi(ctx, {
      name: "aws-console-frame",
      css,
      position: "inline",
      // AWS は画面を描き直すとき body の中身を入れ替えることがあるので、その外に置く
      anchor: "html",
      append: "last",
      // 付け替えの画面でのキー操作を、AWS のショートカットに渡さない
      isolateEvents: true,
      onMount(container) {
        // ページのスクリプトが札や付け替えを押したことにして、付け替えを保存させない
        container.addEventListener(
          "click",
          (event) => {
            if (event.isTrusted) return;
            event.preventDefault();
            event.stopImmediatePropagation();
          },
          { capture: true },
        );
        root = createRoot(container);
      },
      onRemove() {
        root?.unmount();
        root = null;
      },
    });
    ui.mount();
    read();
    refresh = async () => {
      const id = accountId;
      const [nextSettings, nextMemory] = await Promise.all([loadSettings(id), loadMemory(id)]);
      if (id !== accountId) return;
      settings = nextSettings;
      // ほかのタブで分かったことも使う。名前は、このタブのヘッダーで読めていれば、そちらを優先する
      memory = { ...nextMemory, name: headerName ?? nextMemory.name };
      sync();
    };
    // 見張り始めてからここまでに届いた変更を拾う
    refresh();

    // ctx.setInterval は、拡張が更新されると画面ごと片付ける。
    // 開いたままのページで本番の枠が消えてしまうので、使わずに枠を残す
    const timer = setInterval(() => {
      if (browser.runtime?.id !== undefined) {
        read();
        return;
      }
      ui.shadowHost.dataset["stale"] = "";
      place();
      void setFavicon(color);
    }, READ_INTERVAL);
    window.addEventListener("resize", place, { signal: ctx.signal });
    ctx.onInvalidated(() => clearInterval(timer));
  },
});
