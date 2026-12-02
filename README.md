# Que-Canus Inc. website

Static, dependency-free bilingual site (EN / FR). No build step: open `index.html` or deploy the folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages).

```
index.html        English page
fr/index.html     French page (same structure, relative paths point up one level)
styles.css        Design tokens, layout, components, motion
main.js           Progressive enhancement: menu, reveals, nav spy, form validation
assets/           Logo layers (webp), header logo, favicon, OG image
```

## The logo animation

The source logo is split into transparent layers: `logo-base.webp` (cab and wordmark) and three `logo-bar-*.webp` speed bars cut from the original artwork. On load, the bars arrive from the left with motion blur, overshoot slightly and settle. Then the headlamp turns on and a chrome glint passes over the logo every few seconds. Idle loops pause while the hero is off-screen, and `prefers-reduced-motion` shows the logo already in place.

The glint uses a CSS mask, which browsers block on `file://`. Preview the site over http (for example `npx serve .`) to see it.

## Before launch

- **Quote form**: no backend is connected yet. See the `TODO` in `main.js`. Point it at Formspree, Netlify Forms or an email relay.
- **Domain**: once it's known, add `<link rel="canonical">` and absolute `hreflang` and `og:image` URLs to both pages.
- **Photography**: the Approach panel ("40 years") and the "MM" monogram stand in for a truck photo and a portrait.
