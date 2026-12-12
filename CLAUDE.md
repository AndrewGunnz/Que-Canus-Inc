# Que-Canus Inc. — project guide for Claude

Static, bilingual (EN/FR) multi-page marketing site for a Québec general-freight carrier.
Deployed to Cloudflare Workers (static assets) from the `main` branch via `npx wrangler deploy`,
which first runs `node tools/build-site.mjs && node tools/build-team.mjs` (`wrangler.jsonc`).

| Page | English | French |
| --- | --- | --- |
| Home (hero + The Que-Canus Advantage) | `/` | `/fr/` |
| Services | `/services/` | `/fr/services/` |
| How we work (process + approach) | `/how-we-work/` | `/fr/notre-facon-de-faire/` |
| Meet the team (team + company) | `/about/` | `/fr/a-propos/` |
| Request a quote (12-question questionnaire) | `/quote/` | `/fr/soumission/` |
| Contact (first question picks: general inquiry, freight quote or carrier application; `#carrier` opens the carrier application) | `/contact/` | `/fr/contact/` |

```
src/layout.html          shared head, header, footer, cookie pop-up (placeholders {{…}})
src/pages/<key>.html     each page's content, English only
src/partials/cta.html    "Request a quote" band added to content pages
src/partials/quote-steps.html    the 12 quote questions, shared by /quote/ and /contact/
src/partials/carrier-steps.html  the 12 carrier application questions (inside /contact/)
content/translations.json  ordered [English, French] phrase pairs for the French pages
content/team.json        team profiles (EN + FR)
tools/build-site.mjs     builds all 12 pages plus sitemap.xml and robots.txt; page titles/descriptions/URLs
                         and the site address (SITE = https://quecanus.com) live here
questionnaire.js         the guided forms (quote on /quote/; contact, quote and carrier paths on /contact/): one question
                         at a time, review, submit; answers live only while the page is open (refresh = start over)
worker/index.js          Cloudflare Worker: POST /api/quote, /api/contact, /api/carrier, GET /api/turnstile-config
_redirects               301s for retired URLs (/process/, /approach/ and FR twins)
_headers                 security headers + CSP for every page; the inline "js" script is allowed by its
                         sha256 hash (update it if that line changes). See SECURITY-AUDIT.md
tools/build-team.mjs     writes the team section into the About pages
*/index.html             GENERATED: never edit by hand; edit src/ and rebuild
styles.css · main.js · assets/   shared by every page (root-relative URLs: /assets/…)
assets/home/             Home cinematic band: 6 truck photos (1774 and 960 wide) that crossfade every 6.5 s;
                         each img sets data-side (headline side on desktop) and --pos (phone crop). main.js
assets/work/             How we work: carrier handshake photo (1600 and 800 wide)
assets/services/         Services photos (hero truck, coverage map, loading docks), 2 widths each
assets/equipment/        8 trailer photos (768×240 webp, 16:5), one per equipment card; replace a
                         file with the same name to update a card
```

## Design skills — use them automatically

Project skills live in `.claude/skills/` (agents in `.claude/agents/`). For **any** website design,
redesign, UI, motion, typography, layout, copy-on-page or front-end polish work, load the relevant
skills below before writing code. They are meant to be used together, in this order:

| Phase | Skill(s) | Use for |
| --- | --- | --- |
| 1. Direction | `frontend-design` (Anthropic), `impeccable` → `shape` / `init` | Aesthetic point of view, palette, type pairing, what makes this client distinct. `impeccable init` writes PRODUCT.md / DESIGN.md context. |
| 2. Build (new pages/sites) | `design-taste-frontend` (Taste Skill) | Anti-slop system for whole company sites: plain copy, one system, real imagery, hero entrance + dealt moments, checker in a real browser. |
| 3. Motion | `animate`, `choreograph`, `emil-design-eng`, `animation-performance`, `gestures`, `apple-design` | Curves, durations, staggers, hero entrances, interruptibility, composite-only properties, reduced motion. |
| 4. Detail & polish | `impeccable` → `typeset` · `layout` · `colorize` · `bolder` · `quieter` · `delight` · `polish` | Refined typography, spacing rhythm, colour, restraint vs. impact. |
| 5. Harden | `impeccable` → `adapt` · `harden` · `optimize`, `mobile-native`, `break-ui` | Responsiveness, accessibility, performance, touch behaviour, worst-case content. |
| 6. Review | `impeccable` → `audit` · `critique`, `/review-animations`, `improve-animations`, `remove-animations`, `find-animation-opportunities` | Strict review before handing work over. |

User-invoked only (type the slash command): `/review-animations`, `/ask-emil`, `/learn-taste`,
`/prototype`, `/pick-ui-library`. `/impeccable <command> [target]` runs any Impeccable command.

### How the skills fit this project

- **This site already exists and is live.** Do not restart it from the Taste Skill starter or swap
  its system wholesale. For changes to the current site, apply Taste/Impeccable/Emil as a review
  lens and make targeted edits. Use the full `design-taste-frontend` pipeline (starter, dealt
  palette/layout, gate) only for a brand-new page or when the user explicitly asks for a redesign.
- **When skills disagree,** resolve in this order: the user's explicit request → this file's project
  rules → accessibility/performance → Emil (motion craft) → Impeccable (visual craft) → Taste
  (system rules) → frontend-design (direction).
- The Taste Skill's scripts need Node 22+ and Chromium. Chromium in cloud sessions is at
  `/opt/pw-browsers/chromium` (set `CHROME_PATH` if a script cannot find it). Its working state goes
  in `.taste-skill/` (gitignored).
- Impeccable's engine binary downloads on first use into `~/.impeccable/bin/`, checked against
  `engine-checksums.txt`.

### Hooks (`.claude/settings.json`, committed)

- **Impeccable design hook:** runs on session start, after every `Edit`/`Write`, and at turn end.
  After an edit it scans the changed UI file and returns findings (for example gradient text or
  low contrast). Triage every finding: fix real problems, and suppress deliberate design choices or
  false positives as the hook describes. Say in your reply what you fixed, suppressed or left.
- **Taste Skill finish gate:** a Stop hook running `design-taste-frontend/scripts/gate.mjs`. It only
  acts while a Taste build is armed (`.taste-skill/build.json`, written by its `start.mjs`). On the
  existing site it exits at once. During a Taste build it blocks finishing while fixable FAILs remain.
  The command matches the skill's own hook exactly, so Claude Code runs it once.

## Quality bar

Premium, distinctive, production quality. Never generic or "AI-made".

- **Visual identity:** the brand comes from the logo (brushed chrome, steel blue `#a9c3e3`, black). Michroma
  for display, Archivo for body, JetBrains Mono for labels. No new fonts or colours without reason;
  extend the tokens in `:root` instead of hard-coding values.
- **Motion:** cinematic but purposeful. Strong ease-out (`--ease-out`) for entrances, transform and
  opacity only, short UI timings (120–240 ms), `scale(0.97)` press feedback, hover effects only
  under `(hover: hover) and (pointer: fine)`. Every animation has a `prefers-reduced-motion` path.
  Pause idle loops off-screen.
- **Typography:** fluid `clamp()` scale, `text-wrap: balance` on headings and `pretty` on body,
  tabular numerals for figures, 16px+ inputs (no iOS zoom).
- **Responsive:** check at 1440, 1024, 768 and 390. No horizontal scroll. 16px+ gutters on phones.
- **Accessibility:** semantic landmarks, skip link, visible `:focus-visible`, labelled fields with
  inline errors, WCAG AA contrast, `aria-hidden` on decorative art.
- **Performance:** no frameworks, webp imagery with explicit dimensions, preload the hero art,
  no layout-thrashing animation.

## Project rules

- **EN/FR parity:** edit the English in `src/`, add each new phrase's French to
  `content/translations.json`, then run `node tools/build-site.mjs && node tools/build-team.mjs`.
  The build lists unused pairs and English it suspects is left on French pages: fix both.
  The French uses Québec usage ("soumission", "cueillette", "courriel", "inc.").
  New page: add it to `PAGES` in `tools/build-site.mjs`, create `src/pages/<key>.html`, add the
  nav link in `src/layout.html` (`{{CUR_<key>}}`), and add its old-anchor redirect in `main.js` if any.
- **Team section:** profiles live only in `content/team.json` (EN + FR, photo file or `null` for
  initials). `tools/build-team.mjs` writes the section between the `team:start`/`team:end` markers
  in `about/index.html` and `fr/a-propos/index.html`; Cloudflare also runs it on deploy (`build.command` in `wrangler.jsonc`). Never edit
  the generated block by hand. Headshots go in `assets/team/` (640×768 webp, 5:6).
- **Facts:** don't invent facts (fleet size, lanes, certifications, testimonials, street numbers).
  Only use what the client has supplied.
- **Verify in a browser:** render with Playwright before reporting a visual change done. Pages use
  root-relative URLs, so serve them over http (or route a fake origin to the files in Playwright);
  `file://` will not load the CSS or assets.
- **Deploy hygiene:** anything that isn't site content (tooling, docs, `.claude/`) must be listed in
  `.assetsignore` so it never deploys publicly.
- **Quote questionnaire and contact form:** both post to the Worker (`worker/index.js`), which checks
  same-origin, a honeypot, the rate limit and (when configured) Turnstile, validates every answer,
  drops duplicate submissions and emails the team through Resend. Urgent pickups (24 h / 48 h) are
  flagged in the subject. Sending only works once these are set in Cloudflare (Workers & Pages >
  que-canus-inc > Settings > Variables and Secrets): `RESEND_API_KEY` (secret), `QUOTE_FROM`,
  `QUOTE_TO`, optional `CONTACT_TO`, optional `CARRIER_TO` (carrier applications; PDFs up to 5 MB each are
  validated and attached to that email, never stored on the site), `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` (secret). Until then the
  forms say so honestly instead of pretending to send. Questionnaire JS strings (errors, progress,
  province/state names) live in `questionnaire.js` in EN and FR; all page text goes through `translations.json`.
