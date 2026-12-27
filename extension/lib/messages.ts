// content script と background のあいだの合図

/** 設定画面を開いて */
export const OPEN_OPTIONS = "open-options";
/** このポータルを自動で取り込んでよいか（答えは真偽） */
export const IS_ALLOWED = "is-allowed";
/** このポータルを自動で取り込む許可を、Chrome に尋ねて（答えは真偽）。押した操作の中で送る */
export const ASK_ALLOWED = "ask-allowed";
/** background からポータルへ。拡張のアイコンが押されたので、今の一覧を取り込んで */
export const IMPORT = "import";
