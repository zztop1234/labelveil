# LabelVeil v1.1: launch guide

LabelVeil hides or blurs content that is **labeled or listed** as AI-generated. It works in Chrome, Edge,
Brave, Opera, Firefox, and on phones through Firefox for Android. Every feature below was tested in a real browser.

## What competitors' users complained about, and how LabelVeil handles it

| Complaint (from public store reviews) | LabelVeil's answer |
|---|---|
| "Obnoxious advertising for PRO", Pro pushed right away | No upgrade pop-ups, ever. The welcome page explains the product, not the price. Pro is a quiet link. |
| Subscription only, "no one-time payment" | **Lifetime $39 one-time**, or $24/year. No monthly plan. |
| Not open source; "open-source alternatives are free and better" | MIT open source. Pro sells *data and upkeep* (community list, image scanning, rule updates), not locked code. |
| Blocked videos that only *mention* AI; missed real AI | Exact platform labels only, never keyword matching. Tested: a video titled "Is this AI-generated?" stays visible. |
| Blocked real channels, "no options" to allowlist | Every filtered item has **"Not AI, always show [channel]"**, plus an editable Trusted list. |
| Broke when Google changed its page | Rules update remotely from a hosted `rules.json` (data only, so no store review needed). Fixes reach users within ~6 hours. |
| Missed AI Overviews below the first result and in "People also ask" | Catches AI boxes anywhere in results, and hides just the single PAA answer, not the whole block. Also catches "Researched with AI". |
| Wanted the knowledge panel kept | The knowledge-panel column is never touched. |
| "Works on my laptop but not my phone" | Firefox for Android build included. (Chrome and Safari on phones don't allow extensions, so the listing says so.) |
| Disabling globally to use per-site broke it | Two modes: everywhere-except, or **only on sites I choose**. The toolbar toggle works in both. |
| "Literally doesn't do anything, I still see AI images" | Honest expectations from day one: the welcome page, popup and listing all say unlabeled AI can slip through. A visible counter and a "Something slipped through?" report link turn misses into rule updates. |

**The one thing never to do:** claim it "blocks all AI" or quote an accuracy %. The FTC ordered an AI-detector
company to stop making accuracy claims it couldn't back up. LabelVeil's pitch is *trust*: "Filters what's labeled AI. No guessing."

## Revenue

- **Free:** AI answer boxes, platform labels, your own site list, pasted-AI-text filter, blur or hide.
- **Pro:** Lifetime **$39** one-time, or **$24/year**. Adds image Content Credentials (C2PA) scanning and the community AI-farm list.
- **Later:** a team/classroom plan (managed shared lists for schools, libraries, newsrooms, about $5 per seat per year), and licensing the curated list to other blockers.
- Payments run through ExtensionPay + Stripe. No ads, no data sales. Trust is the product.

## Launch checklist (only you can do these: they need your accounts, ID and payment)

1. **Name check:** search USPTO (tmsearch.uspto.gov) and both extension stores for "LabelVeil". If it's taken, rename it in `manifest.json` and the HTML files.
2. **Host the site files** — DONE in repo layout: `docs/` is served by GitHub Pages at labelveil.app
   (`docs/rules.json`, `docs/ai-domains.json`, `docs/privacy.html`, landing `docs/index.html`, report page `docs/report/`).
   URLs in `background.js`/`popup.js` and the Firefox gecko ID (`labelveil@labelveil.app`) already point at labelveil.app.
   Still TODO: replace the report page's email fallback with a real form (Tally/Google Form) if desired.
3. **Payments:** create an account at extensionpay.com and register the extension as `labelveil`. Connect Stripe under your business entity.
   Create two plans: $39 one-time and $24/year. Download `dist/ExtPay.js` from github.com/Glench/ExtPay into `lib/ExtPay.js`.
4. **Build:** run `./build.sh`. It produces `dist/labelveil-chrome.zip` and `dist/labelveil-firefox.zip`.
5. **Test:** open chrome://extensions, turn on Developer mode, click "Load unpacked" and pick this folder. Try YouTube, Google, Facebook and Instagram.
6. **Chrome Web Store:** register as a developer (one-time $5 fee plus identity verification), upload `labelveil-chrome.zip`, paste in the listing below,
   and link the privacy policy. For the `<all_urls>` justification, use: "Reads page text on sites the user visits to find platform AI labels; all processing is on-device."
   Review usually takes a few days.
7. **Edge Add-ons** (free): upload the same Chrome zip.
8. **Firefox Add-ons** (free): upload `labelveil-firefox.zip`. It covers desktop and Android. On Firefox, users grant "access all sites" when they install.
9. **Make it public:** put the code on GitHub (open source is part of the pitch).
10. **Announce:** reply to viral "I don't know what's real anymore" posts with a 15-second clip of AI Overviews disappearing.
   Then post to Product Hunt, Show HN, r/chrome_extensions and r/firefox, and pitch reporters who've covered "AI slop".

## Keeping it working (about 30 minutes a week)

When a site changes its layout, add the new label text or container to `site/rules.json` and re-publish it. Every user picks up the fix automatically.
Review reports weekly and add confirmed AI-farm domains to `ai-domains.json`.

## Store listing copy

**Name:** LabelVeil: Filter AI-Generated Content
**Summary:** Hides Google AI Overviews and posts platforms label as AI-generated. No guessing, no tracking.
**Description:**
Tired of not knowing what's real? LabelVeil filters content that's labeled or listed as AI-generated, and leaves everything else alone.
• Hides Google AI Overviews (top, mid-page and in "People also ask") and AI Mode, plus Bing and DuckDuckGo AI answers
• Filters posts that YouTube, Facebook, Instagram, TikTok and others mark as AI-generated
• Exact labels only: videos that just *talk about* AI aren't touched
• Wrongly filtered? One click: "Not AI, always show this channel"
• Run it everywhere, or only on the sites you choose
• Your own list of AI content-farm sites (right-click to add)
• Blur with "Show", or hide completely
• Open source, runs on your device, no account, no tracking
Optional Pro (lifetime $39 or $24/yr): image Content Credentials (C2PA) scanning and a shared, regularly updated list of AI content farms.
Honest note: LabelVeil relies on labels and metadata, so unlabeled AI content can still get through. When you spot some, tell us and we'll add it.
