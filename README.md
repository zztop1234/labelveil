# LabelVeil — Filter AI-Generated Content

**See what's real.** LabelVeil hides Google AI Overviews and posts platforms label as
AI-generated. No guessing, no tracking.

Website: https://labelveil.app · Privacy: https://labelveil.app/privacy.html

## What it does

LabelVeil doesn't try to detect AI. It acts only on signals that can be checked:

- **Platform labels** — posts YouTube, Meta, TikTok and others mark as AI-generated get blurred or hidden
- **AI answer boxes** — Google AI Overviews (top, mid-page, and in "People also ask"), AI Mode,
  Bing and DuckDuckGo AI answers
- **Your list** — right-click any site to add it to your personal AI-content list; search results
  from it get filtered
- **Your call** — every filtered item has a "Show" button, and "Not AI, always show this channel"
  for mistakes
- **Your scope** — run it everywhere, or only on sites you choose

Exact labels only, never keywords: a video that merely *talks about* AI stays visible.

## Honest note

LabelVeil relies on labels and metadata, so unlabeled AI content can still get through.
We'd rather say that up front than sell a detection percentage we can't back up.
Spotted something that slipped through? Report it at https://labelveil.app/report/ —
rules update for everyone, usually within hours, no reinstall.

## Privacy

Everything runs on your device. No account, no tracking, no data sales.
The extension downloads a public rules file (`https://labelveil.app/rules.json`);
Pro also downloads a public domain list (`https://labelveil.app/ai-domains.json`).
Payments are handled by Stripe via ExtensionPay. See the
[privacy policy](https://labelveil.app/privacy.html).

## Pricing

- **Free forever:** AI answer boxes, platform labels, your own site list, blur or hide.
- **Pro — $39 once, or $24/year:** image Content Credentials (C2PA) scanning, the shared
  community AI-farm list updated weekly, and funding for rule updates as platforms change
  their pages. No subscription required, no upgrade pop-ups, ever.

## Install

Store listings coming soon (Chrome Web Store, Edge Add-ons, Firefox Add-ons including
Firefox for Android). Chrome and Safari on phones don't allow extensions.

To try it from source: open `chrome://extensions`, enable Developer mode, "Load unpacked",
and pick this folder. Firefox: `about:debugging` → "Load Temporary Add-on" → `manifest.json`.

## Build

```sh
./build.sh   # produces dist/labelveil-chrome.zip and dist/labelveil-firefox.zip
```

Payments need `lib/ExtPay.js` (from https://github.com/Glench/ExtPay) dropped in before
building; without it everything runs as Free. ExtensionPay ID: `labelveil`.

## Repository layout

- Extension source in the repo root (`manifest.json`, `content.js`, `background.js`, popup/options)
- `docs/` — GitHub Pages site for labelveil.app: landing page, `privacy.html`,
  `rules.json`, `ai-domains.json`, `report/`
- `store-assets/` — store screenshots and promo tiles
- `LAUNCH.md` — launch checklist and store listing copy

## License

MIT — read it, audit it, fork it. See [LICENSE](LICENSE).
