<img src="assets/icon.svg" width="72" alt="">

# AWS Console Frame

[日本語](README.ja.md)

A Chrome extension that makes it obvious when you are in production in the AWS console, and tells you when you are in a region you don't normally use.

**[Add to Chrome from the Chrome Web Store](https://chromewebstore.google.com/detail/aws-console-frame/kijicehmaonheamkhehgnnnnghoijpgk)** (Chrome 144 or later). Reload any AWS tabs that were already open.

![The same delete dialog in a development and a production account. Only production has red corners and a red header.](assets/store/en/1-production.png)

- **Works without setup.** An account named `shop-prod` is treated as production. If the name gives no clue, it checks the account alias; if that doesn't help either, the tag stays gray.
- **Notices the wrong region.** It learns the region you usually use in each account, and says so when you are somewhere else. Learning takes three different hours of use, or you can set it yourself by clicking the tag.
- **Marks the tab.** The service icon stays, with a dot in the color of the account.
- **Your account list in one click.** Click the extension icon on your AWS access portal (the IAM Identity Center sign-in page) to import the names and numbers of your accounts, then sort them into labels with one click each.
- **Yours to change.** Pick from four styles and eight colors for each label, or for a single account, and rename, add or delete labels.

<table>
<tr>
<td><img src="assets/store/en/2-region.png" alt="An empty function list, with the tag saying: Tokyo, usually Oregon."></td>
<td><img src="assets/store/en/3-tabs.png" alt="Seven tabs with the same icon. A red dot marks the production one."></td>
</tr>
<tr>
<td><img src="assets/store/en/4-styles.png" alt="Four highlight styles: corners, edge glow, header color and watermark."></td>
<td><img src="assets/store/en/5-labels.png" alt="A table of accounts not sorted yet. Each row is an account, each column a label, and a click on a circle sorts the account."></td>
</tr>
</table>

Click the extension icon on any page other than the access portal to open the settings. The interface is in English and Japanese; switch in the top right of that page.

## Privacy

It runs by itself only on `*.console.aws.amazon.com`. On your access portal it reads the account list when you click the extension icon, or each time you open the portal if you allow that for the portal.
Its permissions are `storage`, `activeTab` and `scripting`, plus optional access to the access portals you choose.
Nothing is sent to the developer. Account names, the regions you use and the address of your portal are kept on your computer; your own settings, including the numbers of accounts you change, use Chrome sync.
If you connect an AI agent yourself (see below), that agent can read all of this.
See [PRIVACY.md](PRIVACY.md).

## Try it from source

You need Chrome 144 or later and [mise](https://mise.jdx.dev), which installs the other tools.

```bash
mise install && mise exec -- task setup
```

Turn on Developer mode in `chrome://extensions`, choose **Load unpacked**, and select `.output/chrome-mv3`.
Reload any AWS tabs that were already open.

## Set it up with an AI agent (experimental)

The settings page offers its settings as [WebMCP](https://developer.chrome.com/docs/ai/webmcp) tools, so an agent can do things like
“Add a blue Shared label, highlight it, and put the billing and audit accounts in it.”
WebMCP is still an experiment in Chrome, so it takes some preparation:

1. Enable `chrome://flags/#enable-webmcp-testing` and restart Chrome.
2. Allow remote debugging in `chrome://inspect/#remote-debugging`.
3. Add [chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) to your agent. For Claude Code:

```bash
claude mcp add chrome -- npx -y chrome-devtools-mcp@latest --autoConnect --categoryExtensions --categoryExperimentalWebmcp
```

Then open the settings page and ask. An agent connected this way can also operate your other open tabs, including the AWS console, so connect only one you trust and disconnect it afterwards.

## Develop

| Command      | What it does                                                  |
| ------------ | ------------------------------------------------------------- |
| `task dev`   | Rebuild on change                                             |
| `task check` | Lint, formatting, types, tests, build and browser tests       |
| `task shots` | Capture every state of the interface into `.output/shots`     |
| `task store` | Redraw the images in `assets/store` (on a Mac, for its fonts) |

The tests and images use a mock console and a mock access portal with made-up accounts; they never connect to AWS.
Design decisions are in [docs/DESIGN.md](docs/DESIGN.md) and the store listing is in [docs/STORE.md](docs/STORE.md), both in Japanese.

## License

[MIT](LICENSE). This is an independent project, not affiliated with or endorsed by Amazon Web Services. AWS is a trademark of Amazon.com, Inc. or its affiliates.
