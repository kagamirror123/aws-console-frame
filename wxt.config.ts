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
    // ホスト権限は content script の matches（AWS コンソール）だけで足りる
    permissions: ["storage"],
    action: {},
  },
});
