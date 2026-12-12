# Security audit — Que-Canus Inc. website

Date: 12 December 2026 · Scope: this repository, the Cloudflare Worker (`worker/index.js`), the deploy
configuration (`wrangler.jsonc`, `.assetsignore`, `_headers`, `_redirects`), the client scripts, git history,
GitHub repository settings readable through the API, and the Resend and Turnstile integrations as seen from the code.
Recovery point: commit `a2bc839` (the state before this audit). Revert the audit commit to return to it.

**This audit does not certify the site as "secure".** It records what was checked, what was changed and how
each change was verified. Anything that depends on the Cloudflare dashboard, Resend, DNS or GitHub settings
that are not readable from this session is marked as such and was **not** verified.

## Architecture (what the attack surface actually is)

- A static, bilingual marketing site (HTML, CSS, two vanilla JS files). No framework, no npm dependencies,
  no build-time packages: the two build scripts in `tools/` import only Node built-ins.
- One Cloudflare Worker that runs only for `/api/*` (`run_worker_first`). It exposes
  `GET /api/turnstile-config` and `POST /api/quote`, `/api/contact`, `/api/carrier`. Each POST validates the
  form, checks spam protection and sends one email to the team through Resend. Nothing is stored.
- **No** user accounts, logins, sessions, cookies (consent is stored in `localStorage`), database, GraphQL,
  WebSockets, XML parsing, SAML/OAuth/JWT, 2FA, or server-side template engine.
- Hosted at **https://quecanus.com** (custom domain on the Cloudflare zone, attached to the Worker) and still reachable at `que-canus-inc.andrewgunn-cd5.workers.dev`. Canonical URLs point to quecanus.com.

## Summary

| Status | Count |
| --- | --- |
| Fixed (code change, verified by test) | 9 |
| Verified already protected (no change needed) | 21 |
| Requires manual action (dashboard, DNS, GitHub settings) | 10 |
| Not applicable to this architecture | 17 |
| Unverified | 3 |

## Fixed in this audit

| # | Vulnerability | Severity | Affected | Issue | Remediation | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | Missing security headers on all pages (XSS impact, clickjacking, MIME sniffing) | Medium | all static pages, new `_headers` | Pages were served with no CSP, no `X-Frame-Options`/`frame-ancestors`, no `nosniff`, no HSTS, no Referrer- or Permissions-Policy. Any page could be framed (clickjacking of the forms). | Added `_headers` with a strict CSP (scripts: self, one inline script by SHA-256 hash, Turnstile; styles: self + Google Fonts; `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`), HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`. | Playwright loaded all 13 page variants (EN/FR, contact `#carrier`) at 1440 px and iPhone 13 with the headers applied: 0 CSP violations, fonts and JS working. Negative test: an injected inline script and a foreign script were both blocked. | Fixed |
| F2 | Prototype-key validation bypass (prototype pollution class) | Low | `worker/index.js` `choice()`, `pickList()`, route table | Allowed-value checks used `v in allowed`, which is true for inherited names. `service=toString`, `timing=hasOwnProperty`, `contact_pref=valueOf`, `pickup_region=constructor` were accepted, and the old Worker wrote `function hasOwnProperty() { [native code] }` into the team's email. | Own-property checks (`Object.prototype.hasOwnProperty.call`). Form fields are now read into prototype-free objects (`Object.create(null)`). The checkbox list length is capped. | Old code accepted all four (re-run against commit `a2bc839`); new code rejects them. A posted `__proto__`/`constructor` field is now just a key. | Fixed |
| F3 | Unicode spoofing in emails (bidi override, zero-width, normalization) | Low | `worker/index.js` `text()` | A name such as `Jane‮gnp.exe` (right-to-left override) or one with zero-width characters was accepted and shown in email subjects to the team. Strings were not normalized. | Text fields are NFC-normalized and rejected if they contain bidi controls, zero-width or other invisible format characters. Accented French names still pass. | Tests: bidi, ZWSP and ZWJ rejected; `René` → `René`; `Éloïse Côté-Bélanger` accepted. | Fixed |
| F4 | Turnstile token accepted for a different form, or without an action | Low | `worker/index.js` `verifyTurnstile()` | The action was checked only when present: a token without an action, or reused across forms, was not bound to the form. | Action must equal the form (`quote`, `contact`, `carrier`). The hostname check is unchanged. | Mocked siteverify: wrong hostname, wrong action, missing action all → 403; correct → 200. | Fixed |
| F5 | Turnstile test secret usable in production (CAPTCHA bypass by misconfiguration) | Medium | `worker/index.js` | Cloudflare's public always-pass test secrets skip the hostname/action checks. If one were set in production, every bot would pass. | A test secret is refused on any hostname other than `localhost`/`127.0.0.1` (503 `not-configured`, so the form honestly says sending is not set up). | Test: test secret on a public hostname → 503. | Fixed |
| F6 | Rate limit split per form | Low | `worker/index.js` | Each IP had 5 submissions/minute **per form** (15 in total). | One shared budget per IP across all three forms (`form:<cf-connecting-ip>`). | Test: contact and quote use the same key. Spoofed `X-Forwarded-For`/`X-Real-IP`/`True-Client-IP` are ignored. | Fixed |
| F7 | API responses lacked HSTS / noindex | Low | `worker/index.js` `SECURITY_HEADERS` | API JSON had `no-store`, CSP, `nosniff`, `DENY`, but no HSTS and could be indexed. | Added `Strict-Transport-Security` and `X-Robots-Tag: noindex`. | Test asserts the headers. | Fixed |
| F8 | Predictable fallback identifier (`Math.random`) | Low | `questionnaire.js` `uid()` | The submission id (used for duplicate suppression) fell back to `Math.random()` when `crypto.randomUUID` is unavailable (non-secure contexts, older browsers). A predictable id could let someone pre-claim another visitor's id and suppress that email. | Fallback now uses `crypto.getRandomValues` (128 bits). | Browser test on an http origin (where `randomUUID` is unavailable) produced a 32-hex-character id; forms submit normally. | Fixed |
| F9 | Local secrets / Wrangler work files not ignored | Medium (preventive) | `.gitignore`, `.assetsignore` | `.wrangler/` existed locally and was in neither file; `.dev.vars` and `.env` were not git-ignored. A local secret file could be committed, or Wrangler temp files deployed publicly. | `.gitignore`: `.dev.vars*`, `.env*`, `.wrangler/`. `.assetsignore`: `.wrangler`, `.env*`, `SECURITY-AUDIT.md`. | Deployable file list reviewed: only pages, CSS, JS, images, `_headers`, `_redirects`. | Fixed |
| — | Hash-redirect lookup on inherited keys | Low | `main.js` legacy anchor redirect | `/#constructor` or `/#__proto__` made the page navigate to a junk relative URL (not an open redirect: targets are a fixed map). | Own-property check. | `/#constructor` stays put; `/#services` → `/services/`, `/#team` → `/about/#team` still work. | Fixed (part of F2) |

## Verified already protected (no change needed)

| Area | Severity if absent | Evidence | Status |
| --- | --- | --- | --- |
| CSRF / cross-site form posts | High | `sameOrigin()` requires a matching `Origin`, else `Sec-Fetch-Site: same-origin`, else a same-origin `Referer`; no header → rejected. Tests: foreign origin, `null` origin, no headers, `cross-site` → 403. | Verified |
| CORS | Medium | No `Access-Control-*` headers are ever sent; preflight gets none. | Verified |
| Email header injection | High | Single-line fields reject CR/LF/U+2028/2029 and control characters; Resend is called with JSON (no raw headers); `reply_to` is a validated address. Tests pass. | Verified |
| HTML injection / XSS in emails | High | Every user value is escaped (`esc()`) before entering the HTML body. Tests with `<script>`/`<img onerror>`. | Verified |
| XSS in the browser | High | User input is only ever rendered with `textContent`; the two `innerHTML` uses are static strings. No `eval`, `document.write` or string timers. | Verified |
| Server-side input validation | High | Every field: allow-lists, lengths, formats, numeric ranges, dates, postal codes by country; unknown/duplicate fields → 400 (parameter pollution test). | Verified |
| Request size / upload DoS | Medium | Body counted while streaming (64 KB; carrier 12 MB + 128 KB) even if `Content-Length` lies (test); unsupported content types → 415. | Verified |
| Malicious file uploads | High | Only 3 named PDF fields on the carrier route; magic bytes `%PDF-` checked; 5 MB each, 12 MB total; filename stripped to `[A-Za-z0-9 ._-]`; files are attached to email and never stored or served. Files on other routes → 400. | Verified (see residual risk R4) |
| Path traversal | High | No filesystem access in the Worker; static files are served by Cloudflare's asset binding; attachment names sanitised. | Verified |
| SSRF | High | The Worker only fetches two fixed URLs (Resend, Turnstile siteverify). The submitted website URL is never fetched. | Verified |
| Spoofed IP / forwarding headers | Medium | Only `CF-Connecting-IP` (set by Cloudflare's edge) is used, for rate limiting and Turnstile `remoteip`. | Verified |
| Turnstile validated server-side | High | Siteverify call with secret, token length cap, 8 s timeout, `success`, hostname and action checks; idempotency key; tokens are single-use at Cloudflare. | Verified (when configured, see M1) |
| Bot / spam protection | Medium | Honeypot field (silent 200, nothing sent), rate limit (Workers Rate Limiting, 5/min), Turnstile, duplicate suppression (15 min). | Verified |
| No confirmation emails to submitters | Medium | The Worker only emails the team; it never sends to the address a visitor types, so it cannot be used to spam third parties. | Verified |
| Secrets never in frontend | Critical | `RESEND_API_KEY` and `TURNSTILE_SECRET_KEY` are read only from Worker `env`; only the public site key is returned by `/api/turnstile-config`. | Verified |
| Secrets in repository and history | Critical | All 63 commits (full, non-shallow history) scanned for Resend, Turnstile, AWS, GitHub, Slack, OpenAI-style keys, private keys and `*_KEY=` assignments: 0 matches. No `.env`, `.dev.vars`, `.pem` or key files were ever committed. Values were never printed. | Verified |
| Sensitive information disclosure | Medium | Errors return short codes only, no stack traces; tooling, docs, `content/`, `src/`, `worker/`, `.claude/` are excluded from deployment. | Verified |
| Cache poisoning / sensitive caching | Medium | API responses are `no-store`; the Worker never caches by request headers; duplicate keys use a private synthetic hostname. | Verified |
| Open redirects | Medium | `_redirects` and the in-page legacy map have fixed targets only. | Verified |
| ReDoS | Medium | All regexes reviewed (linear or bounded alternation) and run on max-length worst cases: 0.1 ms total. Inputs are length-capped before matching. | Verified |
| Supply chain | Medium | No npm dependencies or lockfile in the deployed site or Worker; no GitHub Actions workflows. Third-party runtime code: Google Fonts CSS and Turnstile only, both pinned by CSP. | Verified |

## Requires manual action (exact steps)

Ordered by priority. These need the Cloudflare/Resend/GitHub dashboards or DNS, which this session cannot reach.

| # | Item | Severity | Where and what to do |
| --- | --- | --- | --- |
| M1 | Make sure Turnstile is actually on | High | Cloudflare dashboard → **Turnstile** → add a widget for the site's hostname (Managed mode). Then **Workers & Pages → que-canus-inc → Settings → Variables and Secrets**: set `TURNSTILE_SITE_KEY` (text) **and** `TURNSTILE_SECRET_KEY` (secret, the real key, not a `1x000…` test key). If the secret is missing, the Worker skips CAPTCHA and relies on the honeypot and rate limit only. |
| M2 | Email authentication (SPF, DKIM, DMARC) | High | Resend → **Domains** → verify the sending domain used in `QUOTE_FROM`; add the SPF (`include:amazonses.com` on the `send` subdomain) and DKIM (`resend._domainkey`) records Resend shows. Add DMARC at `_dmarc.<domain>`: start with `v=DMARC1; p=quarantine; rua=mailto:<your reporting address>`, move to `p=reject` once reports are clean. Not verifiable here: the session's DNS could not resolve the domain names tried. |
| M3 | Least-privilege Resend key | Medium | Resend → **API Keys** → create a key with **Sending access** only, restricted to your domain; put it in `RESEND_API_KEY`; delete any full-access key. |
| M4 | Zone protections on quecanus.com | Medium | The custom domain is in place (quecanus.com, proxied to the Worker). Zone-level WAF, rate-limiting rules, "Always Use HTTPS" and TLS minimums apply to it but **not to `*.workers.dev`**. On the quecanus.com zone: **SSL/TLS → Overview**: Full (strict); **Edge Certificates**: Always Use HTTPS on, Minimum TLS 1.2, HSTS on; **Security → WAF → Managed rules**: Cloudflare Free Managed Ruleset on (OWASP Core Ruleset on Pro+); **Security → WAF → Rate limiting rules**: "URI Path starts with `/api/` and Method = POST", 10 requests per 10 s per IP, action Block for 10 s. **Security → Bots**: Bot Fight Mode on. Then disable the workers.dev route (Domains & Routes → workers.dev → Disable) so the protections can't be bypassed. |
| M5 | Preview URLs | Low | Workers & Pages → que-canus-inc → Settings → Domains & Routes → **Preview URLs: Disable** unless you use them, so older versions are not publicly reachable. |
| M6 | Cloudflare API tokens | Medium | **My Profile → API Tokens** (and the account's tokens): keep only the token Workers Builds created, scoped to *Workers Scripts: Edit* on this account; remove unused tokens; set expiry on personal tokens. Not visible from here. |
| M7 | GitHub branch protection and default branch | Medium | Repo is **public** and `main` (the production branch) is **not protected**. Settings → Branches → add a rule for `main`: block force pushes and deletion (and require pull requests if you want review before deploy). Consider making `main` the default branch (currently the Claude working branch). |
| M8 | GitHub dependency and secret monitoring | Low | Secret scanning and push protection are **on** (verified). Settings → Code security: turn on **Dependabot alerts** (no dependencies today, but free insurance) and optionally "non-provider patterns" for secret scanning. |
| M9 | Old email address in public git history | Low | The address removed from the site earlier still appears in older commits (112 lines). Removing it needs a history rewrite and force-push to `main`, which is destructive and needs your approval; it cannot remove copies already cloned or cached. Recommended only if the address attracts spam. |
| M10 | `security.txt` | Low | Add `/.well-known/security.txt` with a contact for vulnerability reports. Skipped because it needs an email address and you asked that none be published; supply a dedicated address if wanted. |

## Not applicable to this architecture

| Item | Why |
| --- | --- |
| HTTP/2 Rapid Reset (CVE-2023-44487) | HTTP/2 is terminated by Cloudflare's edge, which was patched in 2023; the Worker never sees frames. Platform-managed, not testable here (and must not be tested against production). |
| HTTP request smuggling | No origin server or proxy chain: Cloudflare terminates HTTP and invokes the Worker with a parsed request. Platform-managed. |
| Identifier truncation, username length and 52-character collisions | No accounts or usernames. Text fields are rejected (not truncated) when over length. |
| SAML bypass / assertion forgery | No SAML. |
| nOAuth / OAuth account takeover | No OAuth or identity provider. |
| GraphQL alias abuse / batching | No GraphQL. |
| 2FA code replay | No authentication. |
| JWT algorithm / key confusion | No JWTs. |
| RLS bypass through views; SQL/NoSQL injection | No database. |
| Token timing attacks, expiry weaknesses | No tokens are issued or compared by the Worker (Turnstile tokens are verified by Cloudflare). |
| Padding oracle | No encryption or decryption in the app. |
| Server-side template injection | No template engine. Emails are built with escaped values in fixed JS template strings; page templating happens at build time from repository files only. |
| XXE | No XML parsing. |
| WebSocket hijacking | No WebSockets. |
| Homoglyph identity collision | No identities to collide; invisible/bidi characters are now rejected (F3). |
| Broken access control, IDOR, privilege escalation, session hijacking, password reset, brute force, credential stuffing, secure cookies | No accounts, sessions, roles, records or cookies. |
| Remote code execution | No `eval`, shell, deserialisation of code or dynamic imports in the Worker. |

## Unverified

| Item | Why |
| --- | --- |
| Turnstile under the new CSP in a real browser | The session's network blocks `challenges.cloudflare.com`, so the widget could not load here. The CSP follows Cloudflare's documented requirements (`script-src` and `frame-src https://challenges.cloudflare.com`). After deploy, open `/contact/` with Turnstile configured and confirm the widget appears and a test message sends. |
| Live headers on production | The live site is blocked from this session. After deploy, check with `curl -sI https://quecanus.com/ | grep -i -E 'content-security|strict-transport|x-frame'`. |
| Cloudflare DDoS protection and WAF state | Not readable without dashboard access. L3/4 and HTTP DDoS mitigation is on by default for all Cloudflare traffic, including workers.dev. |

## Residual risks and limitations

- **R1. Rate limiter fails open:** if the Workers Rate Limiting binding errors, requests are allowed rather than blocking real customers. Turnstile is the backstop (M1).
- **R2. Duplicate suppression is per data centre:** it stops double clicks and retries, not a determined replay through different locations. Each replay still costs a Turnstile solve.
- **R3. Turnstile is optional in code:** without `TURNSTILE_SECRET_KEY` the forms rely on the honeypot and rate limit only. It was kept this way so the live forms are not broken by a missing setting (M1).
- **R4. PDF contents are not scanned:** the type is verified, but a PDF can still carry malicious JavaScript or embedded files. Blocking those would reject many legitimate fillable carrier packages. Rely on your email provider's attachment scanning and open documents in an up-to-date viewer.
- **R5. Google Fonts:** each visitor's browser contacts Google to load fonts, which is a privacy consideration under Québec Law 25. Self-hosting the three fonts would remove it without changing the design.
- **R6. CSP allows inline `style` attributes** (`style-src-attr 'unsafe-inline'`), needed for the per-item animation delays. Scripts stay fully locked down.
- **R7. Testing scope:** all tests ran locally (Node, and Playwright against the built files). No tests were run against production.

## Files changed

| File | Change |
| --- | --- |
| `_headers` (new) | Security headers and CSP for every static page and asset |
| `worker/index.js` | Own-property checks, prototype-free form maps, Unicode normalization and invisible-character rejection, strict Turnstile action, test-secret refusal outside localhost, shared rate-limit key, HSTS/noindex on API, `contactEmail` exported for tests |
| `questionnaire.js` | Cryptographically secure fallback for the submission id |
| `main.js` | Own-property check on the legacy hash redirect |
| `.gitignore` | `.dev.vars*`, `.env*`, `.wrangler/` |
| `.assetsignore` | `.wrangler`, `.env*`, `SECURITY-AUDIT.md` |
| `SECURITY-AUDIT.md` (new) | This report (not deployed) |

No page content, design, animation, copy or question changed. Generated pages were rebuilt and are identical.

## Verification run

| Check | Result |
| --- | --- |
| New Worker security regression suite (41 cases: prototype keys, Unicode, header/HTML injection, ReDoS, CSRF/origin, content type, size limits, methods, CORS, headers, parameter pollution, spoofed IP headers, rate limiting, Turnstile hostname/action/test secret) | 41 passed, 0 failed |
| Existing Worker tests: quote/contact (`wt`), carrier with PDF attachments (`wc`) | All expected results (valid sends 200; fake PDF, oversize, missing docs, missing consent, honeypot, cross-site, no keys behave as before) |
| CSP in a real browser, 13 page variants × desktop and iPhone | 0 violations; negative test blocked injected scripts |
| Site checks (links, redirects, EN/FR parity, overflow) | ALL CHECKS PASSED |
| Questionnaire flows (quote, contact gate, contact, carrier, registration logic, reset on reload) | Pass, no JS errors. The old reset script `rs.js` is outdated (it predates the three-option first question and fails identically on the pre-audit code); reset was re-verified with a new test. |
| Build (`node tools/build-site.mjs && node tools/build-team.mjs`) | Succeeds |
| Dependency vulnerability scan | Nothing to scan: no `package.json`/lockfile; build scripts use Node built-ins only |
