# Que-Canus Inc. website

Static, bilingual (EN/FR) multi-page site deployed on Cloudflare Workers from `main`.

Pages: Home `/`, Services `/services/`, How we work `/how-we-work/`, About us `/about/`,
Contact `/contact/`, and their French twins under `/fr/` (`/fr/services/`,
`/fr/notre-facon-de-faire/`, `/fr/a-propos/`, `/fr/contact/`). Retired URLs redirect via `_redirects`.

## Editing

- Page content (English): `src/pages/<page>.html`. Header, footer, head: `src/layout.html`.
- French: add the French for any new English phrase to `content/translations.json`.
- Team: `content/team.json` (photos in `assets/team/`, 640×768 webp).
- Then rebuild:

```bash
node tools/build-site.mjs && node tools/build-team.mjs
```

The `index.html` files are generated, so don't edit them by hand. Cloudflare runs the same
build on every deploy, so an edit to `src/` or `content/` pushed to `main` goes live even if
nobody rebuilt locally.

## The logo animation

The source logo is split into transparent layers: `logo-base.webp` (cab and wordmark) and three `logo-bar-*.webp` speed bars cut from the original artwork. On load, the bars arrive from the left with motion blur, overshoot slightly and settle. Then the headlamp turns on and a chrome glint passes over the logo every few seconds. Idle loops pause while the hero is off-screen, and `prefers-reduced-motion` shows the logo already in place.

The glint uses a CSS mask, which browsers block on `file://`. Preview the site over http (for example `npx serve .`); pages use root-relative paths, so opening the files directly will not work.

## Before launch

- **Quote form**: no backend is connected yet. See the `TODO` in `main.js`. Point it at Formspree, Netlify Forms or an email relay.
- **Domain**: once it's known, add `<link rel="canonical">` and absolute `hreflang` and `og:image` URLs (in `src/layout.html`).
- **Photography**: the Approach panel ("40 years") stands in for a truck photo.
