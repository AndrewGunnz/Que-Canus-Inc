# Que-Canus Inc. — project guide for Claude

Static, bilingual (EN/FR) marketing site for a Québec general-freight carrier. No build step.
Deployed to Cloudflare Workers (static assets) from the `main` branch via `npx wrangler deploy`.

```
index.html      English page        fr/index.html   French page (same structure, ../ paths)
styles.css      tokens → base → layout → components → sections → motion
main.js         progressive enhancement only; the page must work without it
assets/         logo layers (webp), header logo, favicon, OG image
wrangler.jsonc  Cloudflare config    .assetsignore  files kept OUT of the deploy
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

- **EN/FR parity:** every content or markup change goes into both `index.html` and `fr/index.html`.
  The French uses Québec usage ("soumission", "cueillette", "courriel", "inc.").
  Edit `index.html`, add any new phrase's French to `pairs` in `tools/make-fr.py`, then run
  `python3 tools/make-fr.py && node tools/build-team.mjs` from the repo root.
- **Team section:** profiles live only in `content/team.json` (EN + FR, photo file or `null` for
  initials). `tools/build-team.mjs` writes the section between the `team:start`/`team:end` markers
  in both pages; Cloudflare also runs it on deploy (`build.command` in `wrangler.jsonc`). Never edit
  the generated block by hand. Headshots go in `assets/team/` (640×768 webp, 5:6).
- **Facts:** don't invent facts (fleet size, lanes, certifications, testimonials, street numbers).
  Only use what the client has supplied.
- **Verify in a browser:** render with Playwright before reporting a visual change done. The CSS logo
  mask needs http, not `file://`.
- **Deploy hygiene:** anything that isn't site content (tooling, docs, `.claude/`) must be listed in
  `.assetsignore` so it never deploys publicly.
- **Quote form:** it has no backend yet (see the TODO in `main.js`).
