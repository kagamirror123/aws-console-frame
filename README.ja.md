<img src="assets/icon.svg" width="72" alt="">

# AWS Console Frame

[English](README.md)

AWS コンソールで、本番にいることをひと目で分かるように示し、いつもと違うリージョンにいると知らせる Chrome 拡張です。

**[Chrome ウェブストアから入れる](https://chromewebstore.google.com/detail/aws-console-frame/kijicehmaonheamkhehgnnnnghoijpgk)**（Chrome 144 以上）。
入れる前から開いていた AWS のタブは、読み直してください。

![開発と本番で、同じ削除の確認画面を並べたところ。本番だけに、赤い四隅と赤いヘッダーが付く。](assets/store/ja/1-production.png)

- **設定なしで動く。** `shop-prod` のような名前なら、本番と見分けます。名前に手がかりがなければエイリアスも見て、それでも判断できなければ、札を灰色のままにします。
- **リージョンの間違いに気づく。** アカウントごとにいつものリージョンを覚え、違う所にいると知らせます。覚えるには別々の時間帯で3回使う必要があり、札を押して自分で決めることもできます。
- **タブでも見分けられる。** サービスのアイコンは残したまま、アカウントの色の点を足します。
- **アカウントの一覧を取り込める。** AWS アクセスポータル（IAM Identity Center の最初の画面）で拡張のアイコンを押すと、アカウントの名前と番号を取り込みます。あとは、1つずつ1回押すだけで区分に分けられます。
- **好みに変えられる。** 4つの見せ方と8つの色を、区分ごとにもアカウントごとにも選べます。区分の名前を変えることも、足すことも、消すこともできます。

<table>
<tr>
<td><img src="assets/store/ja/2-region.png" alt="空の関数一覧と、「今は東京。いつもはオレゴン」と出た札。"></td>
<td><img src="assets/store/ja/3-tabs.png" alt="同じアイコンのタブが7枚。本番のタブにだけ赤い点が付く。"></td>
</tr>
<tr>
<td><img src="assets/store/ja/4-styles.png" alt="4つの見せ方。四隅、縁の光、ヘッダーの色、透かし文字。"></td>
<td><img src="assets/store/ja/5-labels.png" alt="まだ分けていないアカウントの表。行がアカウント、列が区分で、丸を押すとその区分に入る。"></td>
</tr>
</table>

アクセスポータルのほかで拡張のアイコンを押すと、設定画面が開きます。
画面は英語で始まり、設定画面の右上で日本語に切り替えられます。

## プライバシー

いつも動くのは `*.console.aws.amazon.com` だけです。
アクセスポータルでは、拡張のアイコンを押したときにだけ一覧を読みます。そのポータルを読むことを許すと、開くたびに読みます。
権限は `storage`・`activeTab`・`scripting` と、自分で選んだポータルを読む任意の権限です。
開発者には何も送りません。
アカウントの名前・使ったリージョン・ポータルのアドレスはパソコンの中に置き、自分で変えた設定（変えたアカウントの番号を含む）は Chrome の同期に置きます。
自分で AI エージェントをつないだとき（下の節）は、そのエージェントがこれらを読めます。
詳しくは [PRIVACY.md](PRIVACY.md) にあります。

## ソースから試す

Chrome 144 以上と [mise](https://mise.jdx.dev) が要ります。
ほかの道具は mise が入れます。

```bash
mise install && mise exec -- task setup
```

`chrome://extensions` でデベロッパーモードを入れ、「パッケージ化されていない拡張機能を読み込む」から `.output/chrome-mv3` を選びます。
開いていた AWS のタブは、読み直してください。

## AI エージェントに設定してもらう（試験中）

設定画面は、[WebMCP](https://developer.chrome.com/docs/ai/webmcp) の道具を出しています。
「青の『共通』という区分を作って目立たせ、billing と audit のアカウントを入れて」のように、エージェントに頼めます。
WebMCP は Chrome の試験中の機能なので、使うには準備が要ります。

1. `chrome://flags/#enable-webmcp-testing` を有効にして、Chrome を開き直す。
2. `chrome://inspect/#remote-debugging` で、リモートデバッグを許可する。
3. エージェントに [chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) を足す。Claude Code なら次のとおり。

```bash
claude mcp add chrome -- npx -y chrome-devtools-mcp@latest --autoConnect --categoryExtensions --categoryExperimentalWebmcp
```

設定画面を開いて頼みます。
この方法でつないだエージェントは、AWS コンソールを含む、開いているほかのタブも操作できます。
信頼できるものだけをつなぎ、終わったら外してください。

## 開発

| コマンド     | すること                                                         |
| ------------ | ---------------------------------------------------------------- |
| `task dev`   | 変更のたびにビルドする                                           |
| `task check` | lint・整形・型・テスト・ビルド・ブラウザでの試験を流す           |
| `task shots` | 画面の各状態を `.output/shots` に撮る                            |
| `task store` | `assets/store` の画像を作り直す（日本語の字体が要るので Mac で） |

試験と画像は、架空のアカウントを入れた偽のコンソールとポータルで行い、AWS にはつなぎません。
設計で決めたことは [docs/DESIGN.md](docs/DESIGN.md)、ストアの掲載内容は [docs/STORE.md](docs/STORE.md) にあります。

## ライセンス

[MIT](LICENSE)。個人が作った独立の拡張で、Amazon Web Services とは関係がなく、推奨も受けていません。
AWS は Amazon.com, Inc. またはその関連会社の商標です。
