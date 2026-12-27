import { defineConfig } from "wxt";

/** 札は translate で動かす。付け替えの画面が札に付いてくる（anchor positioning が translate を見る）のは 144 から */
const CHROME_VERSION = 144;
const CHROME = `chrome${CHROME_VERSION}`;

export default defineConfig({
  srcDir: "extension",
  // publicDir は root 基準で解決されるので、srcDir に合わせて明示する
  publicDir: "extension/public",
  modules: ["@wxt-dev/module-react"],
  // 変換せず、そのままの CSS を出す
  vite: () => ({ build: { target: CHROME, cssTarget: CHROME } }),
  manifest: {
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "en",
    minimum_chrome_version: String(CHROME_VERSION),
    // 常に動くのは content script の matches（AWS コンソール）だけ。
    // アクセスポータルは、アイコンを押したときにそのタブだけを読む（activeTab と scripting）。
    // 自動で取り込みたい人にだけ、そのポータル1つの許可を尋ねる。常設のホスト権限を足すと、更新した人が認めるまで拡張が止まる
    permissions: ["storage", "activeTab", "scripting"],
    optional_host_permissions: ["https://*.awsapps.com/*", "https://*.app.aws/*"],
    action: {},
  },
});
