# Japan Post & Mercari Shipping (`jp-post-size`)

A fast, offline-first shipping rate & size finder for **Japan domestic parcels** (**Region: `JP`**). Enter package `L × W × H` (cm) in any order and weight (g) to instantly rank the cheapest eligible **Japan Post** and **Mercari anonymous** (`らくらくメルカリ便` / `ゆうゆうメルカリ便`) shipping tiers.

- **Live App:** <https://peterkuo.github.io/jp-post-size/>
- **More Tools:** <https://peterkuo.github.io/webApps/>

## Features & Rate Basis

- **Rotation-invariant sizing:** Automatically sorts the three dimensions (`longest × middle × thickness`) and computes the 3-side sum (`L + W + H`).
- **Up-to-date Japan rates (Oct 2026 basis):**
  - Japan Post Standard Mail (`定形郵便`), Smart Letter (`スマートレター`), Non-standard (`規格内` / `規格外`), Click Post (`クリックポスト` ¥240 / 2 kg, Oct 2026 revision), Yu-Packet (`ゆうパケット` ¥360, Oct 2026 revision), Letter Pack Light / Plus.
  - Mercari Anonymous Shipping: `ゆうパケットポストmini`, `ネコポス` (Nov 2025 expanded 34 cm / 60 cm sum rules), `ゆうパケットポスト`, `ゆうパケット`, `ゆうパケットプラス`, `宅急便コンパクト`, `宅急便` (60–160), and `ゆうパック` (60–170).
- **Material cost toggle:** Compare postage + required box/seal fees (`¥160 + ¥20` for Post mini, `¥450 + ¥65` for Plus, `¥450 + ¥70` for Compact) or postage only.
- **Ineligible breakdown:** Expandable list showing the exact dimension or weight constraint that disqualified cheaper options.
- **Shareable state URLs & 100% local privacy:** Runs entirely offline in the browser with zero uploads.
- **Disclaimer:** For local estimation only; not formal legal, tax, or carrier acceptance advice. Verify official carrier rules before shipping.

## Languages & Offline Use

- **Region-restricted (Class A — `JP`):** During Beta, the in-app UI supports **Japanese (`ja`)** and **English (`en`)**; other primary browser languages fall back safely to English.
- **Offline HTML:** Press `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone single-file copy (`offline.html`).
- **Installed PWA updates:** Browser visits auto-check for updates on load; installed home-screen apps update only when you tap **? → Check for updates and install**.

## Page Views

On the official GitHub Pages URL, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page views under `/jp-post-size/` without URL parameters, fragments, or user input. Local previews, `file://` offline files, and installed/offline launches skip counting.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
