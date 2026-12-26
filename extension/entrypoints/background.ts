import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { OPEN_OPTIONS } from "@/lib/messages";

export default defineBackground(() => {
  browser.action.onClicked.addListener(() => void browser.runtime.openOptionsPage());
  // content script からは runtime.openOptionsPage を呼べないので、ここで肩代わりする
  browser.runtime.onMessage.addListener((message: unknown) => {
    if (message === OPEN_OPTIONS) void browser.runtime.openOptionsPage();
  });
});
