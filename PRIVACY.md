# Privacy Policy / プライバシーポリシー

Last updated: 2026-12-27

**AWS Console Frame** runs only on `https://*.console.aws.amazon.com/*`.
Nothing it reads or stores is sent to the developer or sold. It leaves your computer only through
Chrome sync and through an AI agent that you connect yourself, both described below.

| What it handles                                                                                                                               | Why                                                     | Where it is kept                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Account number, account name and account alias, read from the console page                                                                    | To show which account you are in                        | `chrome.storage.local`, on this computer only                                        |
| The region you are in, and the last 20 hours in which you used it, for each account                                                           | To learn your usual region and tell you when it differs | `chrome.storage.local`, on this computer only                                        |
| Your own choices: labels, colors, appearance, language, and the label or usual region you set for an account (stored with its account number) | To apply your settings                                  | `chrome.storage.sync`. If Chrome sync is on, Google syncs it to your other computers |

- The extension never uses or stores passwords, access keys or session tokens. The account
  number sits in the same element of the page as a session token; only the account number and
  alias are taken out of it.
- Its only network request downloads the icon that the console page already uses for its tab, so that
  a colored dot can be added to it. There is no analytics and no tracking.
- The addresses of the pages you open and the names of your resources are never stored.
- If you connect an AI agent to the settings page through WebMCP, an experimental Chrome feature that
  you have to turn on yourself, that agent can read your settings, the account names, numbers and
  aliases, and the regions you have used. How the agent handles them is up to the agent you chose.
- Removing the extension from `chrome://extensions` removes what it stored.

The use of information received from Google APIs will adhere to the
[Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use),
including the Limited Use requirements.

Questions: https://github.com/kagamirror123/aws-console-frame/issues

---

最終更新: 2026-12-27

**AWS Console Frame** は、`https://*.console.aws.amazon.com/*` でだけ動きます。
読み取ったものも保存したものも、開発者に送らず、誰にも売りません。
パソコンの外に出るのは、下に書いた、Chrome の同期と、自分でつないだ AI エージェントを通るときだけです。

| 扱うもの                                                                                                   | 使いみち                                 | 置き場所                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| コンソールの画面から読む、アカウントの番号・名前・エイリアス                                               | どのアカウントにいるかを示す             | `chrome.storage.local`（このパソコンの中だけ）                                              |
| いまのリージョンと、それを使った時間帯（アカウントとリージョンごとに、直近の20時間分）                     | いつものリージョンを覚え、違うと知らせる | `chrome.storage.local`（このパソコンの中だけ）                                              |
| 自分で変えた設定（区分・色・見た目・言語と、アカウントごとに選んだ区分・リージョン。アカウント番号を含む） | 設定を反映する                           | `chrome.storage.sync`（Chrome の同期を使っていれば、Google を通じてほかのパソコンにも届く） |

- パスワード・アクセスキー・セッションのトークンは、保存も利用もしません。
  アカウントの番号は、画面の中でセッションのトークンと同じ要素に入っているので、番号とエイリアスだけを抜き出します。
- 通信は、コンソールのタブに使われているアイコンの画像を読み込むときだけです。色の点を足すために使います。
  解析や追跡はしません。
- 開いたページのアドレスや、リソースの名前は保存しません。
- WebMCP（自分で有効にする、Chrome の試験中の機能）で AI エージェントを設定画面につなぐと、
  そのエージェントは、設定と、アカウントの名前・番号・エイリアス、使ったリージョンを読めます。
  その先の扱いは、つないだエージェントによります。
- `chrome://extensions` から拡張を削除すると、保存したものも消えます。

Google の API から受け取った情報は、Limited Use（限定的な使用）の要件を含む
[Chrome ウェブストアのユーザーデータポリシー](https://developer.chrome.com/docs/webstore/program-policies/limited-use)に従って扱います。

問い合わせ: https://github.com/kagamirror123/aws-console-frame/issues
