// 画面の言語。Chrome や OS の言語とは別に選べるよう、browser.i18n は使わない（使うのはストアに出る名前と説明だけ）
import en from "../locales/en.json";
import ja from "../locales/ja.json";

export type MessageKey = keyof typeof en;

/** 選べる言語と、その言語での呼び名 */
export const LANGUAGES = { en: "English", ja: "日本語" } as const;
export type Language = keyof typeof LANGUAGES;

const MESSAGES: Record<Language, Record<MessageKey, string>> = { en, ja };

export function translate(language: Language, key: MessageKey, ...values: string[]): string {
  return MESSAGES[language][key].replace(/\{(\d)\}/g, (_, i: string) => values[Number(i)] ?? "");
}

let current: Language = "en";

/** これから描く画面の言語。設定を読むたび、描く前に呼ぶ */
export function setLanguage(language: Language): void {
  current = language;
}

export function t(key: MessageKey, ...values: string[]): string {
  return translate(current, key, ...values);
}
