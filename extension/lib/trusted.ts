/** ページのスクリプトが拡張のボタンを押したことにして、設定を変えたり許可を求めたりするのを防ぐ */
export function trustedClicksOnly(container: HTMLElement): void {
  container.addEventListener(
    "click",
    (event) => {
      if (event.isTrusted) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
}
