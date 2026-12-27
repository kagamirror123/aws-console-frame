# Chrome ウェブストアの掲載内容

ダッシュボードに入れる文の原本。
変えるときは、ここを直してからダッシュボードに写す。
拡張の ID は `kijicehmaonheamkhehgnnnnghoijpgk`。
掲載ページは https://chromewebstore.google.com/detail/aws-console-frame/kijicehmaonheamkhehgnnnnghoijpgk 。

## 掲載情報

| 欄             | 内容                                                              |
| -------------- | ----------------------------------------------------------------- |
| 名前・概要     | `extension/public/_locales/{en,ja}/messages.json`（zip から入る） |
| カテゴリ       | デベロッパー ツール                                               |
| 言語           | 英語（既定）と日本語                                              |
| ホームページ   | https://github.com/kagamirror123/aws-console-frame                |
| サポート       | https://github.com/kagamirror123/aws-console-frame/issues         |
| 成人向け       | いいえ                                                            |
| アイコン       | `extension/public/icon/128.png`                                   |
| 画像           | `assets/store/{en,ja}/1〜5`（1280×800。この順）                   |
| 小さいタイル   | `assets/store/promo-440x280.png`                                  |
| マーキータイル | `assets/store/promo-1400x560.png`                                 |

### 説明（英語）

```
Two browser tabs, the same AWS page, the same Delete button. One of them is production. AWS Console Frame makes sure you know which.

KNOW WHEN YOU ARE IN PRODUCTION
Production accounts get red corners and a red header. Every account gets a small tag with its label and name, and a colored dot on the tab icon. Everything outside production stays quiet.

NOTICE THE WRONG REGION
An empty list can simply mean you are in the wrong region. The extension learns which region you normally use in each account and tells you when you are somewhere else, for example "Tokyo, usually Oregon". It needs at least three different hours of use to learn, or you can set the region yourself by clicking the tag.

NO SETUP NEEDED
Accounts are recognized by name: shop-prod is production, shop-stg is staging, shop-dev is development. If the name gives no clue, the account alias is checked too. If that doesn't help either, the tag stays gray instead of guessing.

SORT ALL YOUR ACCOUNTS AT ONCE
Do you sign in through an AWS access portal (IAM Identity Center)? Click the extension icon there to import the names and numbers of your accounts, then put each one in a label with a single click. If you like, let it import new accounts each time you open the portal.

CHANGE WHAT YOU LIKE
• Four highlight styles: corners, edge glow, header color and watermark. Combine them or turn them off, for each label or for a single account.
• Rename, recolor, add or delete labels. They don't have to be production, staging and development.
• Click the tag to change the label or the usual region of an account.
• Put the tag where it suits you.
• Click the extension icon on any other page to open the settings, in English or Japanese.

After installing, reload any AWS tabs that are already open.

YOUR DATA
The extension reads the account number, name, alias and region from the AWS console page to show them to you. On an AWS access portal, it reads account names and numbers when you click the extension icon, or each time you open the portal if you allow that. Account names, the regions you used with the hours you used them, and the address of your portal are kept on your computer. Other page addresses, email addresses and resource names are never saved. Your own settings, including the numbers of the accounts you change, are stored in Chrome sync. Nothing is sent to the developer, and there is no analytics or tracking. If you connect an AI agent to the settings page through WebMCP, an experimental Chrome feature that is off by default, that agent can read these settings and accounts. It runs by itself only on the AWS console. Access to a portal is optional, asked for one portal at a time, and can be turned off in the settings.

Open source (MIT): https://github.com/kagamirror123/aws-console-frame

This is an independent project, not affiliated with or endorsed by Amazon Web Services. AWS is a trademark of Amazon.com, Inc. or its affiliates.
```

### 説明（日本語）

```
2枚のタブに、同じ AWS の画面と、同じ「削除」ボタン。片方は本番です。
AWS Console Frame は、どちらが本番なのかをひと目で分かるようにします。

■ 本番にいることが分かる
本番のアカウントでは、画面の四隅とヘッダーが赤くなります。
どのアカウントでも、区分と名前を書いた小さな札が出て、タブのアイコンに色の点が付きます。
本番のほかは、静かなままです。

■ リージョンの間違いに気づく
一覧が空なのは、リージョンが違うだけかもしれません。
アカウントごとにいつものリージョンを覚え、違う所にいると「今は東京。いつもはオレゴン」のように知らせます。
覚えるまでに、別々の時間帯で3回以上使う必要があります。札を押して、自分で決めることもできます。

■ 設定はいらない
アカウントの名前で見分けます。shop-prod は本番、shop-stg は検証、shop-dev は開発です。
名前に手がかりがなければエイリアスも見て、それでも判断できなければ、決めつけずに灰色の札を出します。

■ たくさんのアカウントも、まとめて分けられる
AWS アクセスポータル（IAM Identity Center）から入っているなら、そこで拡張のアイコンを押すと、アカウントの名前と番号を取り込みます。
あとは、1つずつ1回押すだけで区分に分けられます。
ポータルを開くたびに、新しいアカウントを取り込ませることもできます。

■ 気に入らない所だけ変えられる
・見せ方は、四隅・縁の光・ヘッダーの色・透かし文字の4つ。重ねることも、全部外すこともでき、区分ごとにもアカウントごとにも選べます。
・区分は、名前や色を変えることも、足すことも、消すこともできます。本番・検証・開発でなくても構いません。
・札を押すと、そのアカウントの区分と、いつものリージョンを変えられます。
・札の位置を選べます。
・ポータルのほかで拡張のアイコンを押すと、設定画面が開きます。英語で始まり、右上で日本語に切り替えられます。

入れる前から開いていた AWS のタブは、読み直してください。

■ データの扱い
AWS コンソールの画面から、アカウントの番号・名前・エイリアスと、リージョンを読み取って表示します。
アクセスポータルでは、拡張のアイコンを押したとき（許した場合は、開くたび）に、アカウントの名前と番号を読み取ります。
アカウントの名前、使ったリージョンとその時間帯、ポータルのアドレスは、パソコンの中に置きます。ほかのページのアドレス、メールアドレス、リソースの名前は残しません。
自分で変えた設定（変えたアカウントの番号を含む）は、Chrome の同期に置きます。
開発者には何も送らず、解析や追跡もしません。
WebMCP（最初は無効になっている、Chrome の試験中の機能）で AI エージェントを設定画面につなぐと、そのエージェントは、設定とアカウントの情報を読めます。
いつも動くのは AWS コンソールの画面だけです。ポータルを読む権限は任意で、1つずつ尋ね、設定画面で取り消せます。

オープンソース（MIT）: https://github.com/kagamirror123/aws-console-frame

個人が作った独立の拡張で、Amazon Web Services とは関係がなく、推奨も受けていません。
AWS は Amazon.com, Inc. またはその関連会社の商標です。
```

## プライバシー

### 単一用途

```
Show which AWS account and region you are in while you use the AWS console, so that you notice when you are in production or in a region you don't normally use. Importing the account list from the AWS access portal serves this purpose: it tells the extension which accounts are production.
```

### storage が必要な理由

```
Saves the user's settings (labels, colors, appearance, language, and the label, usual region and look chosen for an account) and what the extension needs to work without setup (the numbers, names and aliases of accounts already seen, the hours in which each region was used, to learn the usual region, and the address of the AWS access portal the user imported from). Nothing is sent to the developer.
```

### activeTab が必要な理由

```
When the user clicks the extension icon on their AWS access portal, the extension reads the account names and numbers listed on that tab and adds them to its settings page. activeTab gives access to that one tab, only after the click, so no access to the portal is needed in advance. On any other page, the click opens the settings page.
```

### scripting が必要な理由

```
Used for one bundled script, which reads the account list on the AWS access portal and shows how many accounts were imported. It is injected into the current tab when the user clicks the extension icon (with activeTab). If the user allows automatic import for a portal, it is registered for that portal only.
```

### ホスト権限が必要な理由

```
The content script runs only on https://*.console.aws.amazon.com/*, the AWS console. It reads the account number, name, alias and region shown there, and draws the tag, the frame and the dot on the tab icon on top of that page. The subdomain is a wildcard because every AWS region and service has its own.

The optional host permissions, https://*.awsapps.com/* and https://*.app.aws/*, are where AWS access portals live. Each company has its own subdomain, so the exact host is not known in advance. They are not granted at install. When the user turns on automatic import, the extension asks for the origin of that one portal, and reads the account names and numbers listed there each time it is opened. The user can turn it off in the settings page.
```

### リモートコード

使わない。
すべて zip に入っている。

### データ使用

[User Data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) は、パソコンの中だけで扱うデータも申告するよう求め、口座番号のような識別番号も利用者のデータに数えている。
外へは送らないが、次の2つを申告する。

| 申告する項目             | 理由                                                           |
| ------------------------ | -------------------------------------------------------------- |
| 個人を特定できる情報     | AWS のアカウント番号を、コンソールとポータルから読み、保存する |
| ウェブサイトのコンテンツ | アカウントの名前・エイリアス・リージョンをページから読み取る   |

「ウェブ履歴」は申告しない。
残すのはリージョンごとの使った時間帯と、取り込みに使ったポータルの URL だけで、開いたページの一覧は残さない。
ポータルの URL は、設定画面から開くために、押した人のものを1つずつ覚えるだけで、いつ開いたかは残さない。
「位置情報」も申告しない。
リージョンは AWS のもので、利用者の居場所ではない。

3つの表明（売らない、目的の外で使わない、信用の判断に使わない）には、すべてチェックを入れる。

プライバシーポリシーの URL は https://github.com/kagamirror123/aws-console-frame/blob/main/PRIVACY.md 。

## テスト手順（審査する人向け。500字まで）

```
Settings need no sign-in: click the extension icon.

Console: sign in to https://console.aws.amazon.com and reload. A tag appears at the bottom right. Click it:
1. Set Label to Production. Red corners, a red header and a red dot on the tab icon appear.
2. Switch region, then set Usual region to the first one. The tag says you are elsewhere.

Import (needs an IAM Identity Center portal, https://<id>.awsapps.com/start): click the icon there. A notice shows how many accounts were imported.
```

## 配布

無料で、一般公開、すべての地域。

## 画像

`task store` で作り直す。
中の画面は、拡張を偽のコンソールと設定画面で動かして撮ったもので、アカウントの名前と番号はすべて架空。
実物の AWS の画面と、AWS の公式のロゴ・アイコンは使わない。
字体は [Archivo](https://github.com/Omnibus-Type/Archivo)（OFL）と、Mac のヒラギノ。

## 更新を出す

1. `package.json` の `version` を上げてコミットし、`v<version>` のタグを付けて push する。同じ番号は上げ直せない。
2. CI の `release` が作った zip を、ダッシュボードの「パッケージ」から上げる。
3. 権限や扱うデータが変わったら、上の文と [PRIVACY.md](../PRIVACY.md) も直す。
4. 「審査のため送信」を押す。

公開したあとで前のものには戻せない。
直したものを、番号を上げて出す。
