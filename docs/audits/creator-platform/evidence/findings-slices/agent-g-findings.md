# Agent G Findings Slice: Security, A11y, Performance, SEO, and Test Matrix (`SECURITY`, `A11Y`, `PERF`, `SEO`, `TEST`)

**Audit Date:** 2026-12-23
**Author:** Agent G (`qa-security`)
**Parent Specs:** [SECURITY-AND-DEPLOYMENT.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/SECURITY-AND-DEPLOYMENT.md), [TEST-MATRIX.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/TEST-MATRIX.md)
**Total Findings:** 22 (all 17 mandatory fields verified on every entry)

---

## SECURITY-001

- **ID:** `SECURITY-001`
- **Priority:** `P0`
- **Verification Status:** `Verified (live HTTP GET + code inspection)`
- **Evidence:** Live GET probes on 2026-12-23 (`evidence/qa-security/live-headers-seo.json`) confirmed `0/6` security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) across all 4 monorepo Cloudflare Workers (`hey-this-is-andrew` at `ae0a27b`, `netta-henna-and-feathered-soul`, `reelay`, `venomslab` at `32671c8`), plus missing `X-Robots-Tag: noindex` and `Cache-Control: no-store` on SSR `/api/contact`, `/api/youtube-webhook`, and `/api/search.json`. By contrast, live `https://beunconventionalhq.com/` (`30bf555`) sends all baseline headers via `public/_headers` and `src/middleware.ts` (`33e072e3`).
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`), `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (live `hey-this-is-andrew`), `32671c82849ac3b2b56b7dc5fba7d21771c431a0` (live sibling Workers), `33e072e3d357c4b68fba1f88ef2fc2cef9fc8e9d` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/public/_headers` (missing), `sites/hey-this-is-andrew/src/middleware.ts` (missing), `sites/netta-henna-and-feathered-soul/public/_headers` (missing), `sites/reelay/public/_headers` (missing), `sites/venomslab/public/_headers` (missing), `scripts/cloudflare.mjs`
- **Affected Routes:** All static and SSR routes across `hey-this-is-andrew`, `netta-henna-and-feathered-soul`, `reelay`, and `venomslab` (including `/api/contact`, `/api/youtube-webhook`, `/api/search.json`)
- **Existing Behavior:** Cloudflare Workers static asset responses and Astro SSR API responses ship without CSP, HSTS, MIME-sniffing protection, clickjacking protection, referrer policy, permissions policy, or API `X-Robots-Tag: noindex`.
- **Expected Behavior:** Every monorepo Cloudflare Worker ships baseline security headers on static assets via `public/_headers`, stamps the same baseline + `X-Robots-Tag: noindex` on SSR `/api/*` responses via shared Astro middleware (matching HQ `33e072e3`), and merges preview `X-Robots-Tag` inside the existing `/*` block rather than creating a duplicate `/*` block.
- **Root Cause:** No `public/_headers` file or `src/middleware.ts` was added to monorepo sites, and `scripts/cloudflare.mjs:343-346` naively appends a second `/*` rule for preview `X-Robots-Tag`, which on Cloudflare overwrites any earlier `/*` block.
- **Recommended Solution:** Add a shared security-headers generator/middleware in `@andrew/security` (or `@andrew/ui`), provision baseline `public/_headers` for every site (strict CSP without `'unsafe-eval'`), wire `src/middleware.ts` into SSR sites, and fix `scripts/cloudflare.mjs` to merge `X-Robots-Tag: noindex, nofollow` inside an existing `/*` block.
- **Dependencies:** None.
- **Migration Risks:** Overly restrictive CSP could block Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) or `youtube-nocookie.com` embeds; validate CSP against live console errors in Playwright before production rollout.
- **Acceptance Criteria:** Live GET on `/` and `/api/contact` across all deployed Workers returns `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, and `X-Robots-Tag: noindex` on `/api/*` with zero console CSP violations and zero duplicate headers.
- **Required Regression Tests:** Port HQ `headers-integrity.test.mjs` into `packages/test-harness/` and add unit test in `scripts/cloudflare.test.mjs` verifying preview `_headers` merge produces exactly one `/*` block containing both CSP/HSTS and `X-Robots-Tag`.
- **Required Owner Input:** None (standard security baseline already approved on HQ `33e072e3`).

---

## SECURITY-002

- **ID:** `SECURITY-002`
- **Priority:** `P0`
- **Verification Status:** `Verified (code inspection + live GET)`
- **Evidence:** Live `GET https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/contact` returns HTTP 200 `{"status":"ok","configured":true,...}` (`evidence/qa-security/live-headers-seo.json`). Source `sites/hey-this-is-andrew/src/pages/api/contact.ts:38-168` has zero Turnstile/bot check, zero rate limiting, zero Origin/CSRF validation, zero email format or payload length caps, and returns raw Resend response body (`details: errBody`, line 136) and raw `err?.message` (line 161) on HTTP 502. Compare HQ `5a48a8d5` (`human-cookie.ts`, `FORM_RATE_LIMITER`, retired relay).
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `5a48a8d5e9431d3b6e2cea6d33c2ee43b6d39cd2` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `sites/hey-this-is-andrew/wrangler.jsonc`, `sites/hey-this-is-andrew/src/components/ccc/CccInquiryModal.astro`
- **Affected Routes:** `/api/contact`, `/ccc/`
- **Existing Behavior:** Any unauthenticated script on the internet can send unlimited `POST /api/contact` requests triggering Resend emails to `heythisisandrewb@gmail.com` or `capturecreatecaffeinate@gmail.com` (exhausting Resend quota and flooding inboxes), and upstream provider errors are echoed verbatim in JSON responses.
- **Expected Behavior:** `POST /api/contact` enforces a Workers Rate Limiting binding (`FORM_RATE_LIMITER`, 5 requests per 60s per IP), Cloudflare Turnstile verification (with optional HMAC-SHA256 signed verification cookie ported from HQ `human-cookie.ts`), strict `Origin` check, Zod schema validation with bounded field lengths, and redacted generic error responses.
- **Root Cause:** `contact.ts` was implemented as a minimal Resend proxy without porting HQ's rate-limiting, Turnstile, or error-redaction controls.
- **Recommended Solution:** Add `ratelimits` (`FORM_RATE_LIMITER`, 5/60s) to `sites/hey-this-is-andrew/wrangler.jsonc`, integrate Turnstile + `human-cookie.ts` + `form-rate-limit.ts` into `contact.ts` and `CccInquiryModal.astro`, add Origin validation and strict length caps (`name <= 120`, `email <= 254`, `notes/message <= 4000`), and remove `details: errBody` and raw `err?.message` from client responses.
- **Dependencies:** `SECURITY-004` (preview kill-switch so preview submissions never send real Resend mail).
- **Migration Risks:** Turnstile production widget must include both custom domain and `heythisisandrewb.workers.dev` (or use Cloudflare test key `1x00000000000000000000AA` in CI E2E per HQ `e2e-harness.test.mjs`).
- **Acceptance Criteria:** 6th request within 60s returns HTTP 429; missing/invalid Turnstile returns HTTP 403; oversized/malformed JSON returns HTTP 400; upstream Resend 5xx returns opaque 502 with no `details` field.
- **Required Regression Tests:** Port HQ `scripts/human-cookie.test.mjs` and add `scripts/contact-api.test.mjs` covering rate limit, Turnstile failure, forged cookie, Origin mismatch, field length caps, and 502 error redaction.
- **Required Owner Input:** Confirm whether `/ccc/` should keep live Resend submission behind Turnstile + rate limit (requires Cloudflare Turnstile site/secret keys + verified Resend sending domain for CCC) or retire `POST /api/contact` to `410 Gone` + `mailto:` as HQ did in `5a48a8d5`.

---

## SECURITY-003

- **ID:** `SECURITY-003`
- **Priority:** `P0`
- **Verification Status:** `Verified (code inspection + live GET)`
- **Evidence:** Live `GET https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/youtube-webhook` returns HTTP 200 `OK` (`evidence/qa-security/live-headers-seo.json`). Source `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts:12-63` echoes any `hub.challenge` on `GET` without verifying `hub.topic` or `hub.verify_token`, performs zero `X-Hub-Signature` HMAC verification on `POST` (line 31 simply discards body via `await request.text()`), reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` (`getSecret`), echoes raw `err?.message` on HTTP 500 (line 59), and neither `WEBSUB_SECRET` nor `GITHUB_DISPATCH_TOKEN` appears in `sites/hey-this-is-andrew/package.json:17-20` `cloudflare.secrets` or `.github/workflows/cloudflare.yml:155-160`.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `33e072e3d357c4b68fba1f88ef2fc2cef9fc8e9d` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `sites/hey-this-is-andrew/package.json`, `.github/workflows/cloudflare.yml`, `.github/workflows/renew-websub.yml`
- **Affected Routes:** `/api/youtube-webhook`
- **Existing Behavior:** Once `GITHUB_DISPATCH_TOKEN` is provisioned, any unauthenticated attacker on the internet can send arbitrary `POST /api/youtube-webhook` requests to flood GitHub Actions `repository_dispatch` (`content-published`) runs; meanwhile, because secrets are missing from `cloudflare.secrets`, legitimate WebSub notifications silently no-op.
- **Expected Behavior:** `POST /api/youtube-webhook` verifies `X-Hub-Signature` using constant-time `crypto.subtle.verify('HMAC', SHA-1)` against `WEBSUB_SECRET` (matching HQ `33e072e3`), validates `<yt:videoId>` or `<at:deleted-entry` in payload, reads secrets via `getSecret()` / `cloudflare:workers`, returns generic `500` on error, validates `hub.topic` on `GET`, and receives `WEBSUB_SECRET` + `GITHUB_DISPATCH_TOKEN` via `cloudflare.secrets`.
- **Root Cause:** `youtube-webhook.ts` was scaffolded without HMAC verification and without wiring its required secrets into the Cloudflare deploy pipeline.
- **Recommended Solution:** Port `BeUnconventionalHQ/src/pages/api/youtube-webhook.ts` constant-time HMAC-SHA1 verification, add `hub.topic` exact channel ID validation on `GET`, switch secret reads to `astro:env/server`, add `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` to `package.json` `cloudflare.secrets` and `cloudflare.yml`, and make `renew-websub.yml` fail non-zero on non-202/204 responses.
- **Dependencies:** `SECURITY-004` (preview kill-switch so preview webhooks return `403 preview_blocked`).
- **Migration Risks:** Low; ensure the same `WEBSUB_SECRET` value is configured in GitHub Secrets for both `renew-websub.yml` and `cloudflare.yml`.
- **Acceptance Criteria:** Unsigned or tampered `POST /api/youtube-webhook` returns HTTP 403; `GET` with foreign `hub.topic` returns HTTP 400; valid signed payload with `<yt:videoId>` triggers `repository_dispatch` on production only.
- **Required Regression Tests:** Unit test `scripts/youtube-webhook.test.mjs` testing missing signature (403), invalid signature (403), valid HMAC-SHA1 signature with and without `<yt:videoId>` (200), foreign `hub.topic` GET (400), and preview kill-switch (403).
- **Required Owner Input:** Confirm fine-grained GitHub PAT (`GITHUB_DISPATCH_TOKEN`, scoped to `HeyThisIsAndrew/hey-this-is-andrew` Contents/Actions only) and `WEBSUB_SECRET` are set in GitHub Actions secrets.

---

## SECURITY-004

- **ID:** `SECURITY-004`
- **Priority:** `P0`
- **Verification Status:** `Verified (code + documentation inspection)`
- **Evidence:** `CLOUDFLARE.md:105-129`, `.github/workflows/cloudflare-preview.yml:20-24`, `scripts/cloudflare.mjs:341-388`, and `BeUnconventionalHQ/wrangler.jsonc:92-99` confirm two active preview hazards: (1) preview versions (`wrangler versions upload --preview-alias`) share production secrets and storage (`KV`, `SESSION`, `RESEND_API_KEY`, `KIT_API_KEY`) with zero runtime kill-switch; (2) uploading a preview makes it the Worker's newest version, so any Cloudflare dashboard variable/secret edit promotes the unmerged preview branch to production (2026-11-05 HQ incident); (3) `scripts/cloudflare.mjs:345` appends a second `/*` block to `_headers` on previews, which will wipe out a site's first `/*` security header block.
- **Relevant Repository:** `hey-this-is-andrew` and `BeUnconventionalHQ`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `30bf5551` (`BeUnconventionalHQ`)
- **Affected Files:** `scripts/cloudflare.mjs`, `.github/workflows/cloudflare-preview.yml`, `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `BeUnconventionalHQ/wrangler.jsonc`
- **Affected Routes:** All `https://<alias>-<worker>.heythisisandrewb.workers.dev/*` preview URLs
- **Existing Behavior:** Form submissions or webhook calls against PR preview URLs execute live production side effects (real emails, production KV writes), and dashboard secret edits silently deploy unmerged preview code to production.
- **Expected Behavior:** Preview runtimes automatically suppress all external/production side effects via a shared runtime kill-switch (`CF_PREVIEW=1` / preview hostname check), stateful previews use isolated preview KV namespaces (or dedicated `<slug>-preview` Workers for client sites), `_headers` merges preview `X-Robots-Tag` into the single `/*` block, and automation Workers disable `preview_urls`.
- **Root Cause:** Cloudflare Workers' shared version list and inherited secret bindings were relied on without a runtime preview guard or isolated preview bindings.
- **Recommended Solution:** Implement `@andrew/security/preview-guard.ts` checking `CF_PREVIEW === '1'` and preview hostname pattern in Astro middleware and every API endpoint (short-circuiting POST/webhooks to dry-run/403 unless `ALLOW_PREVIEW_SIDE_EFFECTS=true` on a staging Worker), fix `cloudflare.mjs` `_headers` merge, add `pnpm cf audit-versions <site>` pre-secret-rotation guard, and enforce `"preview_urls": false` on `social-blast` and `dispatch-kit` Workers.
- **Dependencies:** `SECURITY-001`.
- **Migration Risks:** Low; preview testers intentionally testing email/KV integration can use a dedicated staging Worker or local `wrangler dev`.
- **Acceptance Criteria:** `POST /api/contact` and `POST /api/youtube-webhook` on any preview build return dry-run / `403 preview_blocked` with zero outbound network calls; preview `_headers` contains exactly one `/*` block with both security headers and `X-Robots-Tag: noindex, nofollow`.
- **Required Regression Tests:** Unit tests for `isPreviewRuntime()` and preview kill-switch on `/api/contact` and `/api/youtube-webhook`; `scripts/cloudflare.test.mjs` test for `_headers` single `/*` merge.
- **Required Owner Input:** Decide whether future paying client sites with SSR forms should use separate `<slug>-preview` Workers (strongest isolation) or shared Workers with runtime kill-switches.

---

## SECURITY-005

- **ID:** `SECURITY-005`
- **Priority:** `P1`
- **Verification Status:** `Verified (code inspection)`
- **Evidence:** `.github/workflows/ci.yml`, `.github/workflows/refresh-token.yml`, and `.github/workflows/renew-websub.yml` lack explicit `permissions:` blocks; `.github/workflows/cloudflare.yml:159-160` passes `RESEND_API_KEY` and `RESEND_FROM_EMAIL` into the runner environment for ALL matrix sites; `.github/workflows/sync-instagram.yml:12-14` uses `concurrency: group: sync-instagram` instead of shared `content-sync-push`; `.github/workflows/renew-websub.yml:35-36` logs a warning and exits `0` on failed subscription renewal; `sites/hey-this-is-andrew/scripts/sync-instagram.mjs:73-75,209` strips `videoUrl` but retains signed expiring CDN `url` (`oe=`) in `instagram-feed.json`; `refresh-token.yml` runs only once monthly (`0 0 1 * *`) with no expiry alert if Meta rotates the token string.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `.github/workflows/ci.yml`, `.github/workflows/cloudflare.yml`, `.github/workflows/refresh-token.yml`, `.github/workflows/renew-websub.yml`, `.github/workflows/sync-instagram.yml`, `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `sites/hey-this-is-andrew/scripts/refresh-instagram-token.mjs`
- **Affected Routes:** CI/CD and content sync pipelines
- **Existing Behavior:** Over-privileged default workflow tokens, cross-site secret exposure in shared matrix jobs, silent WebSub renewal failure, push race risk between Instagram and YouTube/Substack syncs, and daily signed CDN URL commits.
- **Expected Behavior:** Every workflow declares minimum `permissions:` (`{}` or `contents: read`/`write`), per-site deploy jobs run inside per-site GitHub Environments (`prod-<slug>`) so each site only receives its own secrets, all push syncs share `concurrency: group: content-sync-push`, `renew-websub.yml` exits non-zero on failure, token refresh runs bi-weekly (`0 6 1,15 * *`) with alerting, and `sync-instagram.mjs` strips `row.url` once `localImage` is downloaded.
- **Root Cause:** Workflows were authored independently over time for a single personal site before multi-site monorepo scaling.
- **Recommended Solution:** Apply least-privilege `permissions:` blocks across all 10 workflows, migrate per-site Worker secrets to GitHub Deployment Environments (`prod-<slug>`), unify `content-sync-push` concurrency, add `timeout-minutes` on every job, fail loud on WebSub errors, and strip expiring `url` fields from `instagram-feed.json`.
- **Dependencies:** None.
- **Migration Risks:** Moving secrets to GitHub Environments requires copying existing repo secrets into `prod-hey-this-is-andrew` before removing them from the top-level repo secret store.
- **Acceptance Criteria:** Static workflow audit test verifies every `.github/workflows/*.yml` declares `permissions:` and `timeout-minutes`, no site matrix job receives another site's secrets, and `instagram-feed.json` contains zero `cdninstagram.com`/`fbcdn.net` URLs.
- **Required Regression Tests:** Add `scripts/workflows-security.test.mjs` validating YAML `permissions`, `timeout-minutes`, concurrency groups, and secret scoping; add `sync-instagram.test.mjs` asserting `row.url` is stripped after self-hosting.
- **Required Owner Input:** Create GitHub Environments (`prod-hey-this-is-andrew`, etc.) in repo settings and confirm preference for Meta Business System User tokens vs bi-weekly IG token refresh.

---

## SECURITY-006

- **ID:** `SECURITY-006`
- **Priority:** `P2`
- **Verification Status:** `Verified (live HTTP GET + code inspection)`
- **Evidence:** Live `GET https://hey-this-is-andrew.heythisisandrewb.workers.dev/kit/` returns HTTP `200 OK` (`evidence/qa-security/live-headers-seo.json`), exposing the internal `@andrew/ui` showroom publicly (unlike HQ `labs-gating.test.mjs` which strips internal labs from production builds). Additionally, `sites/hey-this-is-andrew/src/pages/privacy.astro:31-47` states "This site is a set of static pages... If you email me through a link on this site, your message opens in your own email client... Nothing is stored on a server in between," while live Cloudflare `/api/contact` actively processes form submissions server-side via Resend (`configured: true`).
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`), `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (live CF)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/kit.astro`, `sites/hey-this-is-andrew/astro.config.mjs`, `sites/hey-this-is-andrew/src/pages/privacy.astro`
- **Affected Routes:** `/kit/`, `/privacy/`
- **Existing Behavior:** Internal component showroom `/kit/` builds into production deployments, and `/privacy/` omits Cloudflare Workers and Resend as active request/email processors.
- **Expected Behavior:** Internal dev/showroom pages (`/kit/`, unlisted dev previews) are excluded from production builds via HQ's `labsEnabled()` / `src/dev-routes/` pattern (404 in production, enabled in dev and branch previews), and `/privacy/` accurately discloses Cloudflare Workers hosting and Resend email relay (if `/api/contact` remains active).
- **Root Cause:** `kit.astro` sits directly under `src/pages/` so Astro always prerenders it, and `privacy.astro` was written before Cloudflare Workers + Resend `/api/contact` went live.
- **Recommended Solution:** Move `kit.astro` to `src/dev-routes/kit.astro` injected via `astro.config.mjs` only when `labsEnabled()` is true (dev/preview), update `e2e/global-qa.spec.ts` / `e2e/viewports.spec.ts` to run `/kit/` tests with `PUBLIC_ENABLE_LABS=true` or target live production sections, and update `privacy.astro` to reflect Cloudflare Workers + Resend (or keep mailto-only if `/api/contact` is retired).
- **Dependencies:** `SECURITY-002` (owner decision on keeping vs retiring Resend `/api/contact`).
- **Migration Risks:** `e2e/global-qa.spec.ts:38` and `e2e/viewports.spec.ts:42` currently navigate to `./kit/`; update CI E2E build env (`PUBLIC_ENABLE_LABS=true`) or decouple those specs from `/kit/`.
- **Acceptance Criteria:** Production `dist/` contains no `kit/index.html` and live `/kit/` returns HTTP 404; `/privacy/` matches actual runtime data processors with zero contradictions.
- **Required Regression Tests:** Port HQ `labs-gating.test.mjs` and `labs-gating.dist.test.mjs` into `packages/test-harness/`.
- **Required Owner Input:** Confirm whether `/kit/` should be dev/preview-only (recommended) and approve updated plain-language `/privacy/` copy once `/api/contact` direction is finalized.

---

## SECURITY-007

- **ID:** `SECURITY-007`
- **Priority:** `P1`
- **Verification Status:** `Verified (code + visual asset inspection)`
- **Evidence:** Visual inspection of `packages/ui/src/assets/logo-mark.webp` (414 KB) confirms it is the **BE Unconventional** logo ("SOMETIMES UNCONVENTIONAL IS THE ONLY WAY FORWARD"), hardcoded as `CommandPalette.astro:24` default fallback thumbnail for EVERY site using `@andrew/ui`. Furthermore, `packages/ui/src/BrandAccordion.astro:405-415,692-711` hardcodes `[data-brand-id="sip-the-magic"]`, `be-red`, and `ccc-gold`; `packages/ui/src/PhotoElevator.astro:56-65` hardcodes CCC default lede ("The work behind Capture Create Caffeinate") and bar/cocktail category labels; `scripts/cloudflare.mjs:51` hardcodes `WORKERS_SUBDOMAIN = 'heythisisandrewb'`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/CommandPalette.astro`, `packages/ui/src/assets/logo-mark.webp`, `packages/ui/src/BrandAccordion.astro`, `packages/ui/src/PhotoElevator.astro`, `scripts/cloudflare.mjs`
- **Affected Routes:** All routes on any site using `@andrew/ui` `CommandPalette`, `BrandAccordion`, or `PhotoElevator`
- **Existing Behavior:** Shared `@andrew/ui` leaks BE Unconventional HQ's logo and Andrew's personal/CCC/STM brand identifiers into every creator site built from the monorepo, and Cloudflare deployment assumes a single operator subdomain.
- **Expected Behavior:** `@andrew/ui`, `@andrew/tokens`, `@andrew/content-pipeline`, and `@andrew/local-cms` contain zero creator-specific logos, copy, emails, brand IDs, or account IDs; all brand marks/copy are passed via props/config, and `scripts/cloudflare.mjs` supports per-site `workersSubdomain` and `accountId`.
- **Root Cause:** Components were extracted rapidly from `BeUnconventionalHQ` and `hey-this-is-andrew` without stripping source-brand assets and defaults.
- **Recommended Solution:** Remove `packages/ui/src/assets/logo-mark.webp` and require an optional `fallbackImage` prop (defaulting to a neutral monochrome SVG placeholder) in `CommandPalette.astro`; move brand-specific CSS accents (`be-red`, `ccc-gold`, `sip-the-magic`) into `sites/hey-this-is-andrew/src/styles/theme.css`; replace CCC default props in `PhotoElevator.astro` with neutral defaults; add per-site `workersSubdomain` / `accountId` support in `scripts/cloudflare.mjs`; add `scripts/client-isolation.test.mjs`.
- **Dependencies:** Shared architecture config contract (`ARCHITECTURE-TARGET.md`).
- **Migration Risks:** Low; pass existing `logo` / `lede` props explicitly from `sites/hey-this-is-andrew` so visual output on the personal site stays unchanged.
- **Acceptance Criteria:** `scripts/client-isolation.test.mjs` passes with zero brand-identity hits across `packages/*`, and a neutral site built with `@andrew/ui` renders zero BE Unconventional / CCC / Andrew branding.
- **Required Regression Tests:** `scripts/client-isolation.test.mjs` (offline) + `scripts/isolation.dist.test.mjs` (post-build).
- **Required Owner Input:** None.

---

## A11Y-001

- **ID:** `A11Y-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (Playwright Chromium 156 + WebKit 27.2 + visual screenshot)`
- **Evidence:** Interactive Playwright audit (`evidence/qa-security/playwright-9vp-audit.json`) on `390x844` in BOTH Chromium (`156.0.8078.4`) and WebKit (`27.2`) measured: `mobileDrawer: { mobileMenuVisible: true, bgInert: { mainInert: false, stageInert: false }, drawerClosedOnEsc: false }`. Visual screenshot [chromium-home-390-drawer.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-390-drawer.png) confirms the mobile drawer does not cover the full viewport height, leaving hero CTA buttons (`WORK WITH ME`) and carousel controls exposed and interactive underneath.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/Nav.astro`
- **Affected Routes:** All full-chrome routes on mobile viewports (`<= 860px`)
- **Existing Behavior:** Opening the mobile navigation menu neither closes on `Escape`, nor sets `inert` on `#site-camera-stage` / `<footer>`, nor traps focus inside `#mobile-menu`, nor fills the full viewport height cleanly.
- **Expected Behavior:** Opening `#mobile-menu` sets `inert` on background landmarks (`#site-camera-stage`, `.site-footer`, `.client-work-footer-contact`), moves focus into the drawer, traps `Tab` focus while open, closes on `Escape` and restores focus to `.menu-btn`, and covers `100dvh` cleanly without exposing page controls underneath.
- **Root Cause:** `Nav.astro` mobile menu script toggles `hidden`/`.open` without dialog/drawer focus management, `Escape` key handler, background `inert`, or `min-height: calc(100dvh - var(--nav-h))`.
- **Recommended Solution:** Update `packages/ui/src/Nav.astro` to bind `Escape` dismissal, apply `inert` to `#site-camera-stage` and `footer` while open, trap Tab focus, restore focus to `.menu-btn` on close, and set full-viewport drawer backdrop height (`height: calc(100dvh - var(--nav-bar-h))`).
- **Dependencies:** None.
- **Migration Risks:** Ensure Astro `ClientRouter` route transitions (`astro:before-preparation`) always clear `inert` when navigating from a mobile menu link.
- **Acceptance Criteria:** In both Chromium and WebKit at `390x844` and `320x568`, opening `.menu-btn` sets `inert` on `#site-camera-stage`, pressing `Escape` closes `#mobile-menu` and returns focus to `.menu-btn`, and zero hero controls peek underneath.
- **Required Regression Tests:** Add mobile drawer keyboard/inert/Escape/viewport-coverage assertions to `e2e/nav-consistency.spec.ts` (and shared `packages/test-harness/`).
- **Required Owner Input:** None.

---

## A11Y-002

- **ID:** `A11Y-002`
- **Priority:** `P1`
- **Verification Status:** `Verified (axe-core 4.14.0 on Chromium 156 at 390x844 and 1440x900)`
- **Evidence:** `evidence/qa-security/playwright-9vp-audit.json` recorded **21 serious `color-contrast` violations** (WCAG 1.4.3) at both `390x844` and `1440x900`: (1) `/brands/be-unconventional-hq/`: **16 nodes** (`#hq-coverage`, `#hq-standards`, `.sec-chip--kicker`, `.hq-step-title`, etc., using unadjusted BE red on dark `#080808` background); (2) `/about/`: **3 nodes** (`.stat-row > .stat-note` x2, `.stats-footnote`); (3) `/links/`: **2 nodes** (`footer > span` and `a[href$="privacy/"]` rendered in `#777` on `#080808` in `sites/hey-this-is-andrew/src/pages/links.astro:80`).
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ` commit `f101cbe0`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `f101cbe062d7612b13b3561a2e1dce657028714e` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`, `sites/hey-this-is-andrew/src/components/PressSection.astro`, `sites/hey-this-is-andrew/src/pages/links.astro`, `packages/tokens/themes/hq-red.css`
- **Affected Routes:** `/brands/be-unconventional-hq/`, `/about/`, `/links/`
- **Existing Behavior:** Small text labels, kickers, step titles, stat notes, and `/links/` footer text fall below the WCAG 2.2 AA `4.5:1` contrast minimum against `#080808` / `#111`.
- **Expected Behavior:** All body, caption, kicker, and footer text meets `>= 4.5:1` contrast (`>= 3:1` for large text) against its rendered background, adopting HQ's readable text-red token from `f101cbe0` (`a11y-tokens.test.mjs`).
- **Root Cause:** Brand accent red (`#e60000`) and muted gray (`#777` / low-alpha white) were used directly for small text without AA text-contrast tokens.
- **Recommended Solution:** Port HQ's AA-compliant readable red text token (`f101cbe0`) into `@andrew/tokens/themes/hq-red.css` for text/kickers on `/brands/be-unconventional-hq/`, lighten `.stat-note` / `.stats-footnote` on `/about/` to `var(--muted)` (`>= #9e9e9e`), and raise `.links-footer` color on `/links/` from `#777` to `#a0a0a0` (`>= 7:1` on `#080808`).
- **Dependencies:** None.
- **Migration Risks:** Minimal; preserves exact dark monochrome aesthetic and red accent identity while fixing readability.
- **Acceptance Criteria:** `axe-core` reports `0` `color-contrast` violations across all 16 routes at `390x844` and `1440x900`.
- **Required Regression Tests:** Port HQ `scripts/a11y-tokens.test.mjs` and add automated `axe-core` contrast assertions to `e2e/9-viewport-a11y.spec.ts`.
- **Required Owner Input:** None.

---

## A11Y-003

- **ID:** `A11Y-003`
- **Priority:** `P1`
- **Verification Status:** `Verified (axe-core 4.14.0 on Chromium 156 at 390x844 and 1440x900)`
- **Evidence:** `evidence/qa-security/playwright-9vp-audit.json` recorded two serious ARIA/WCAG 2.5.3 violation classes at both `390x844` and `1440x900`: (1) **`aria-prohibited-attr`** on `#ccc-pinned-stack` (`sites/hey-this-is-andrew/src/pages/ccc.astro:130`) and `#hq-pinned-stack` (`sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro:119`), both placing `aria-label="Quick return to top"` on a generic `<div>` with no ARIA role; (2) **`label-content-name-mismatch` (WCAG 2.5.3)** on `/brands/` (`a[aria-label="Explore BE Unconventional HQ"]` and `a[data-accent="ccc-gold"]`) and `/brands/be-unconventional-hq/` (`#hq-why-top` and `#hq-why-bottom` `.hq-why-link` cards whose `aria-label` does not contain their visible text).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/ccc.astro`, `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`, `sites/hey-this-is-andrew/src/pages/brands/index.astro`
- **Affected Routes:** `/ccc/`, `/brands/`, `/brands/be-unconventional-hq/`
- **Existing Behavior:** Generic `<div>` pinned stacks carry prohibited `aria-label` attributes, and card links override their visible text with mismatched `aria-label` strings that break speech-input activation (WCAG 2.5.3 Label in Name).
- **Expected Behavior:** Pinned return-to-top bars either omit `aria-label` on the wrapper `<div>` (keeping the accessible name on the inner `<button>`) or use `<nav aria-label="...">`, and every link's accessible name starts with or contains its visible label verbatim.
- **Root Cause:** Wrapper `<div>` elements received `aria-label` without a landmark role, and custom `aria-label` strings on card links diverged from the rendered inner text.
- **Recommended Solution:** Remove `aria-label="Quick return to top"` from `#ccc-pinned-stack` and `#hq-pinned-stack` `<div>` elements (the button inside already has `aria-label="Scroll back to top"`), and remove overriding `aria-label` attributes on `/brands/` and `/brands/be-unconventional-hq/` links (or ensure the accessible name includes the visible text).
- **Dependencies:** None.
- **Migration Risks:** None; improves screen-reader and voice-control accuracy with zero visual change.
- **Acceptance Criteria:** `axe-core` reports `0` `aria-prohibited-attr` and `0` `label-content-name-mismatch` violations across `/ccc/`, `/brands/`, and `/brands/be-unconventional-hq/`.
- **Required Regression Tests:** Add `axe-core` WCAG 2.2 AA check to Playwright E2E suite failing on any `critical` or `serious` violation.
- **Required Owner Input:** None.

---

## A11Y-004

- **ID:** `A11Y-004`
- **Priority:** `P2`
- **Verification Status:** `Verified (Playwright Chromium 156 + WebKit 27.2)`
- **Evidence:** Interactive Playwright audit (`evidence/qa-security/playwright-9vp-audit.json`) entered `"not-an-email"` into `#newsletter-email` and clicked `.newsletter-btn`: `#newsletter-error` became visible (`nlErrorVisible: true`), but `#newsletter-email` had `aria-invalid: null` (`sites/hey-this-is-andrew/src/components/NewsletterSignup.astro:55-60` toggles `error.hidden` without setting `aria-invalid="true"` or linking `aria-describedby` to `#newsletter-error`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/NewsletterSignup.astro`
- **Affected Routes:** `/` (and any route rendering `NewsletterSignup`)
- **Existing Behavior:** Invalid newsletter email submissions show a visual error message without exposing `aria-invalid="true"` or programmatic error association (`aria-errormessage` / `aria-describedby`) on the `<input>`.
- **Expected Behavior:** On invalid submission, `#newsletter-email` sets `aria-invalid="true"` and includes `#newsletter-error` in `aria-describedby`, clearing `aria-invalid` when valid input is entered.
- **Root Cause:** Client-side validation script only toggled `error.hidden` and called `input.focus()`.
- **Recommended Solution:** Update `NewsletterSignup.astro` validation handler to set/remove `aria-invalid="true"` and update `aria-describedby="newsletter-note newsletter-error"` when invalid (and clear on `input` event). Also replace `form.innerHTML = ...` template string injection with DOM node creation (`createElement` + `textContent`).
- **Dependencies:** None.
- **Migration Risks:** None.
- **Acceptance Criteria:** Submitting invalid email sets `aria-invalid="true"` on `#newsletter-email`; fixing the input clears `aria-invalid`.
- **Required Regression Tests:** Add form validation a11y test in `e2e/global-qa.spec.ts` (without submitting live data).
- **Required Owner Input:** None.

---

## A11Y-005

- **ID:** `A11Y-005`
- **Priority:** `P2`
- **Verification Status:** `Verified (Playwright Chromium 156 geometry sweep at 390x844 and 1440x900)`
- **Evidence:** `evidence/qa-security/playwright-9vp-audit.json` measured recurring interactive controls below WCAG 2.2 AA `24x24px` (SC 2.5.8) and mobile `44x44px` thresholds: (1) Across all full-chrome routes at `1440x900`, footer navigation links (`Home` `20.6x13px`, `Gear` `20x13px`, `About` `25.3x13px`, `Brands` `30.5x13px`, etc.) are `13px` tall (`< 24px`); (2) On `/brands/be-unconventional-hq/`, `press@beunconventionalhq.com` link is `13.6px` tall at `390x844` and `10.7px` tall at `1440x900`, and `.hq-flip-link` buttons are `36.1px` tall at `390x844` (`< 44px`); (3) On `/links/` at `390x844`, footer `Privacy` link is `42x44px` (`< 44px` width).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/Footer.astro`, `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`, `sites/hey-this-is-andrew/src/pages/links.astro`
- **Affected Routes:** All full-chrome routes (footer), `/brands/be-unconventional-hq/`, `/links/`
- **Existing Behavior:** Inline footer links and HQ brand-page links have vertical hit boxes of `10.7px-13.6px`, failing WCAG 2.2 SC 2.5.8 (`>= 24px`) and mobile ergonomic tap target sizing (`>= 44px`).
- **Expected Behavior:** Standalone navigation and action links meet `>= 24x24px` on desktop (`>= 44x44px` on mobile touch viewports `<= 430px`) using vertical padding / `min-height` / `min-width` without visually bloating the layout.
- **Root Cause:** Footer links in `Footer.astro` and `.hq-flip-link` / email links in `be-unconventional-hq.astro` render as bare inline `<a>` elements without `min-height` or hit-area padding.
- **Recommended Solution:** Add `display: inline-flex; align-items: center; min-height: 28px; min-width: 28px;` (and `min-height: 44px` on `@media (pointer: coarse)`) to footer links in `Footer.astro`, set `min-height: 44px` on `.hq-flip-link` and `press@` contact link on mobile, and set `min-width: 44px` on `.links-footer a` in `links.astro`.
- **Dependencies:** None.
- **Migration Risks:** Adding padding to `.site-footer` links must keep the mobile `/brands/` footer height under `140px` and single-row socials (`e2e/global-qa.spec.ts:236-258`).
- **Acceptance Criteria:** `0` non-inline-prose controls measure `< 24x24px` at `1440x900` or `< 44x44px` at `390x844`, and `e2e/global-qa.spec.ts` mobile footer checks pass.
- **Required Regression Tests:** Extend `e2e/9-viewport-a11y.spec.ts` target-size check across all routes (non-prose controls `>= 24px` desktop, `>= 44px` mobile).
- **Required Owner Input:** None.

---

## A11Y-006

- **ID:** `A11Y-006`
- **Priority:** `P2`
- **Verification Status:** `Verified (axe-core 4.14.0 + Playwright screenshots at 320, 390, 1440, 3840)`
- **Evidence:** (1) `axe-core` flagged moderate `region` violations on **13 of 16 routes** (both `390x844` and `1440x900`) because `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro:267-269` renders `<div class="client-work-footer-contact" aria-label="Contact Andrew">` outside `<main>` and `<footer>` without a landmark role; (2) Visual inspection of [chromium-home-1440-bacc-zoomed.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-1440-bacc-zoomed.png) confirms CCC's zoomed `BrandAccordion` headline truncates `"DOOR."` to `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR..."` via `-webkit-line-clamp: 3`; (3) Visual inspection of [chromium-home-320.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-320.png) and [chromium-home-390-hero.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-390-hero.png) confirms the hero tagline truncates awkwardly (`"COFFEE DRINKER...."`); (4) [chromium-home-3840.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-3840.png) shows undersized corner-pinned navbar links on 4K `3840x2160` vs HQ `8fa7a7e8`.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ` commit `8fa7a7e8`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `8fa7a7e8` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro`, `packages/ui/src/BrandAccordion.astro`, `packages/ui/src/Nav.astro`, `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro`
- **Affected Routes:** `/` and all full-chrome routes (`13/16` routes for landmark `region`)
- **Existing Behavior:** Footer contact strip sits outside landmarks; zoomed CCC accordion headline clips its final word; mobile hero tagline truncates with 4 dots; 4K navbar lacks centered/scaled masthead polish.
- **Expected Behavior:** `.client-work-footer-contact` uses `<aside aria-label="Contact Andrew">` (or sits inside `<main>`/`<footer>`), zoomed `BrandAccordion` headlines never clip mid-sentence, mobile hero tagline displays cleanly without awkward ellipsis, and 4K navbar adopts HQ `8fa7a7e8` centered scaling.
- **Root Cause:** Bare `<div>` used between `<main>` and `<footer>`; `-webkit-line-clamp: 3` applied to zoomed `BrandAccordion` headline even when full-screen caption has ample height; single-line truncation on mobile hero meta.
- **Recommended Solution:** Change `<div class="client-work-footer-contact" aria-label="Contact Andrew">` to `<aside class="client-work-footer-contact" aria-label="Contact Andrew">`, lift `-webkit-line-clamp` inside `.bacc-viewport.is-zoomed .bacc-headline`, wrap or shorten hero meta on narrow mobile (`<= 430px`), and integrate HQ `8fa7a7e8` 4K nav centering/scaling during Phase 3.
- **Dependencies:** `DESIGN-PRESERVATION.md` (bounded hero refinement + protected `BrandAccordion` rules).
- **Migration Risks:** Must preserve protected `BrandAccordion` resting-panel geometry and hover/zoom mechanics.
- **Acceptance Criteria:** `0` axe `region` violations sitewide; zoomed CCC headline renders `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR."` completely without ellipsis; `320px`/`390px` hero tagline has no `"...."` truncation; `3840px` nav centers cleanly.
- **Required Regression Tests:** `e2e/9-viewport-a11y.spec.ts` asserting `0` axe `region` violations and non-truncated zoomed `BrandAccordion` headline (`scrollHeight <= clientHeight`).
- **Required Owner Input:** None.

---

## PERF-001

- **ID:** `PERF-001`
- **Priority:** `P2`
- **Verification Status:** `Verified (Playwright Chromium 156 resource telemetry + code inspection)`
- **Evidence:** `evidence/qa-security/playwright-9vp-audit.json` and `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro:173-208` show `/` loads **4 separate render-blocking Google Fonts stylesheets** (`Barlow Condensed+Inter+JetBrains Mono`, `Saira Condensed`, `Fraunces`, `Cinzel`), **11 module JS scripts (`90 KB`)** without `fetchpriority="low"`, and `169 KB` CSS. By comparison, HQ (`b64b2c92`) marks module scripts `fetchpriority="low"` with low-priority `modulepreload` (`src/lib/low-priority-modules.mjs`) and self-hosts fonts so hero art and headline typography never compete with non-critical scripts.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ` commit `b64b2c92`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `b64b2c92741abbf443c3ce1aeeec081f554e6ebc` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro`, `sites/hey-this-is-andrew/astro.config.mjs`
- **Affected Routes:** `/` and all routes inheriting `BaseLayout.astro`
- **Existing Behavior:** Up to 4 separate external Google Fonts CSS requests block first paint on `/`, and 11 Astro module scripts contend at HIGH fetch priority against the hero LCP image on mobile connections.
- **Expected Behavior:** Google Fonts are self-hosted via `@fontsource` (or consolidated into a single non-blocking request with `font-display: swap`), and non-LCP module scripts carry `fetchpriority="low"` via HQ's `lowPriorityModules()` build transform (`b64b2c92`).
- **Root Cause:** Per-brand fonts were appended as separate `<link rel="stylesheet">` tags in `BaseLayout.astro`, and HQ's `low-priority-modules.mjs` post-build hook has not yet been shared into the monorepo.
- **Recommended Solution:** Consolidate/self-host core fonts (`Barlow Condensed`, `Inter`, `JetBrains Mono`) and lazy-load secondary brand fonts (`Saira Condensed`, `Fraunces`, `Cinzel`), and extract HQ's `src/lib/low-priority-modules.mjs` into a shared Astro integration enabled across monorepo sites.
- **Dependencies:** `SECURITY-001` (self-hosting fonts also lets CSP keep `font-src 'self'` without allowing `fonts.gstatic.com`).
- **Migration Risks:** Verify font weights and optical sizes (`Fraunces` `opsz`) match existing visual appearance via visual parity screenshots.
- **Acceptance Criteria:** Homepage makes `<= 1` external font CSS request (or `0` when self-hosted), all non-critical `<script type="module">` tags carry `fetchpriority="low"`, and Lighthouse mobile Performance >= 90.
- **Required Regression Tests:** Port HQ `scripts/home-lcp-budget.test.mjs` and `scripts/lcp-preload.test.mjs` to `packages/test-harness/`.
- **Required Owner Input:** None.

---

## PERF-002

- **ID:** `PERF-002`
- **Priority:** `P2`
- **Verification Status:** `Verified (Playwright Chromium 156 performance telemetry)`
- **Evidence:** `evidence/qa-security/playwright-9vp-audit.json` measured `/gear/` at **`301 KB` raw HTML** (2.1x homepage `143 KB`, 4.3x `/about/` `70 KB`) and **`CLS = 0.0755`** at `1440x900` (highest across all 16 routes, approaching Google's `0.10` "Needs Improvement" threshold, vs `0.0044` on `/` and `0.0029` on `/about/`), alongside `12` JS chunks (`67 KB`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/gear.astro`, `sites/hey-this-is-andrew/src/components/GearGrid.astro`, `sites/hey-this-is-andrew/src/components/GearCarousel.astro`
- **Affected Routes:** `/gear/`
- **Existing Behavior:** `/gear/` prerenders a heavy `301 KB` HTML document (rendering both carousel and show-all gear tiles simultaneously in DOM) and experiences `0.0755` layout shift during initial hydration/font settling.
- **Expected Behavior:** `/gear/` maintains `CLS < 0.03` on desktop and mobile with explicit image/container dimensions and reduced redundant DOM markup.
- **Root Cause:** Dual carousel + show-all gear item markup inflates HTML size and initial section geometry shifts before client JS sets active carousel panel heights and webfonts settle.
- **Recommended Solution:** Reserve explicit `min-height` / `aspect-ratio` on `#gear-monolith` carousel stage before hydration, audit `.reveal` and banner rotator heights for shift sources, and defer non-active show-all thumbnail decoding (`loading="lazy" decoding="async"`).
- **Dependencies:** `PERF-001` (font swap stability).
- **Migration Risks:** Preserve all existing `e2e/gear.spec.ts` and `e2e/gear-carousel.spec.ts` interactions (default carousel view, "Show all" toggle, search/category filter, `#item` deep-linking).
- **Acceptance Criteria:** `/gear/` measures `CLS <= 0.03` at `390x844` and `1440x900` in Playwright and passes Lighthouse mobile Performance >= 90.
- **Required Regression Tests:** Add CLS budget assertion (`<= 0.05`) per route in `e2e/9-viewport-a11y.spec.ts` and Lighthouse CI gate.
- **Required Owner Input:** None.

---

## PERF-003

- **ID:** `PERF-003`
- **Priority:** `P2`
- **Verification Status:** `Verified (live HTTP GET)`
- **Evidence:** Live GET probes (`evidence/qa-security/live-headers-seo.json`) show `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` and its static assets under `public/` (`og-image.png`, `favicon.*`, `social-thumbs/*`, `article-images/*`, `gear/*`) have no `public/_headers` cache policy, defaulting to `cache-control: public, max-age=0, must-revalidate` on Cloudflare Workers Static Assets. By comparison, HQ (`public/_headers:164-179`) explicitly sets `Cache-Control: public, max-age=2592000, stale-while-revalidate=86400` (30 days) on unhashed static media assets.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (live CF), `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`)
- **Affected Files:** `sites/hey-this-is-andrew/public/_headers` (missing), `sites/netta-henna-and-feathered-soul/public/_headers` (missing), `sites/reelay/public/_headers` (missing), `sites/venomslab/public/_headers` (missing)
- **Affected Routes:** `/og-image.png`, `/favicon.*`, `/article-images/*`, `/social-thumbs/*`, `/gear/*`, `/ccc/*`
- **Existing Behavior:** Repeat visitors re-validate unhashed static images and icons on every navigation because no `Cache-Control` rules are configured in `public/_headers`.
- **Expected Behavior:** Unhashed static media/icons in `public/` ship `Cache-Control: public, max-age=2592000, stale-while-revalidate=86400`, while HTML pages remain `max-age=0, must-revalidate` and API endpoints ship `Cache-Control: no-store`.
- **Root Cause:** Absence of `public/_headers` across monorepo Cloudflare sites.
- **Recommended Solution:** Include standard static-asset `Cache-Control` rules inside the new baseline `public/_headers` delivered under `SECURITY-001`.
- **Dependencies:** `SECURITY-001`.
- **Migration Risks:** Low; 30-day `max-age` with `stale-while-revalidate` matches HQ's production-proven policy.
- **Acceptance Criteria:** Live GET on `/og-image.png`, `/favicon.svg`, and `/article-images/*` returns `Cache-Control: public, max-age=2592000, stale-while-revalidate=86400`.
- **Required Regression Tests:** Verify cache rules in shared `headers-integrity.test.mjs`.
- **Required Owner Input:** None.

---

## SEO-001

- **ID:** `SEO-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (live HTTP GET on both origins)`
- **Evidence:** Live GET probes on 2026-12-23 (`evidence/qa-security/live-headers-seo.json`) confirm TWO competing public origins are simultaneously indexable (`robots.txt: Allow: /`) with conflicting self-canonicals and conflicting sitemaps: `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` emits `<link rel="canonical" href="https://hey-this-is-andrew.heythisisandrewb.workers.dev/">` and its own `sitemap-0.xml`, while `https://heythisisandrew.github.io/hey-this-is-andrew/` emits `<link rel="canonical" href="https://heythisisandrew.github.io/hey-this-is-andrew/">` and its own `sitemap-0.xml` (and serves stale static `/api/contact` as `application/octet-stream`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (live CF), `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`)
- **Affected Files:** `sites/hey-this-is-andrew/astro.config.mjs`, `sites/hey-this-is-andrew/package.json`, `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro`, `.github/workflows/deploy.yml`
- **Affected Routes:** All 21 sitemap routes across both GitHub Pages and Cloudflare Workers
- **Existing Behavior:** Search engines can index duplicate copies of every page across `heythisisandrew.github.io/hey-this-is-andrew/` and `hey-this-is-andrew.heythisisandrewb.workers.dev/`, splitting link equity and surfacing `.workers.dev` or `.github.io` URLs inconsistently.
- **Expected Behavior:** Exactly ONE canonical production origin (ideally a custom domain attached to the Cloudflare Worker via `cloudflare.siteUrl`, with `workers.dev` redirecting or sending `X-Robots-Tag: noindex`, and GitHub Pages either retired, `noindex`-ed, or canonicalizing/redirecting to the primary Cloudflare origin).
- **Root Cause:** Dual deployment workflows (`deploy.yml` for GitHub Pages and `cloudflare.yml` for Cloudflare Workers) both run in production with `SITE_URL` set to their respective hostnames.
- **Recommended Solution:** Designate Cloudflare (custom domain once purchased/attached, or `workers.dev` in the interim) as the sole canonical origin; set `PUBLIC_NOINDEX=1` (or cross-domain canonical + redirect) on GitHub Pages in `deploy.yml` and retire GitHub Pages once Cloudflare parity and security headers (`SECURITY-001`) are live.
- **Dependencies:** `SECURITY-001`, `SECURITY-002`.
- **Migration Risks:** Retiring GitHub Pages without redirecting breaks existing external links pointing to `heythisisandrew.github.io/hey-this-is-andrew/`; keep a lightweight redirect stub or cross-domain `<link rel="canonical">` on GitHub Pages during transition.
- **Acceptance Criteria:** Only one origin is indexable (`Allow: /` + self-canonical + XML sitemap); secondary origin either 301-redirects or emits `noindex, nofollow` + canonical pointing to the primary origin.
- **Required Regression Tests:** Add live/dist canonical origin check in `packages/test-harness/src/dist-sweep.mjs`.
- **Required Owner Input:** Confirm the target canonical custom domain for `hey-this-is-andrew` and timeline to deprecate GitHub Pages hosting.

---

## SEO-002

- **ID:** `SEO-002`
- **Priority:** `P2`
- **Verification Status:** `Verified (live HTTP GET + local Playwright audit + code inspection)`
- **Evidence:** (1) Live `GET https://hey-this-is-andrew.heythisisandrewb.workers.dev/nonexistent-audit-404` and local `/nonexistent-audit-404/` (`evidence/qa-security/live-headers-seo.json`, `playwright-9vp-audit.json`) return HTTP 404 while emitting `<link rel="canonical" href=".../404/">` and **zero `<meta name="robots" content="noindex">`** (`sites/hey-this-is-andrew/src/pages/404.astro:8` omits `noindex`); (2) Live `sitemap-0.xml` (`21` URLs) includes `/build/` (which is a meta-refresh redirect to `/writing/#goals`) and emits `0` `<lastmod>` elements.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`), `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (live CF)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/404.astro`, `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro`, `sites/hey-this-is-andrew/astro.config.mjs`
- **Affected Routes:** `/404`, `/sitemap-0.xml`, `/build/`
- **Existing Behavior:** 404 error responses omit `noindex` and declare a `/404/` canonical; the XML sitemap advertises the `/build/` redirect stub and omits `<lastmod>` freshness signals.
- **Expected Behavior:** `404.astro` renders `<meta name="robots" content="noindex, nofollow">` and omits `<link rel="canonical">`; `sitemap-0.xml` contains only canonical HTTP 200 indexable pages (excluding `/build/`) and includes accurate `<lastmod>` dates for articles and content-driven routes.
- **Root Cause:** `404.astro` did not pass `noindex={true}` to `BaseLayout`, `BaseLayout` unconditionally emits `<link rel="canonical">`, and `astro.config.mjs:58` `sitemap.filter` did not filter `/build/`.
- **Recommended Solution:** Pass `noindex={true}` and `omitCanonical={true}` in `404.astro` (supporting `omitCanonical` prop in `BaseLayout.astro`), add `!page.includes('/build/')` to `sitemap.filter` in `astro.config.mjs`, and wire `serialize` in `@astrojs/sitemap` to emit `<lastmod>` from article/content metadata.
- **Dependencies:** None.
- **Migration Risks:** Low; ensure `audit-dist.mjs:146` (`missing canonical`) exempts `404.html` when `omitCanonical` is added.
- **Acceptance Criteria:** `404.html` contains `<meta name="robots" content="noindex, nofollow">` and no `<link rel="canonical">`; `sitemap-0.xml` excludes `/build/`, returns HTTP 200 for 100% of listed URLs, and includes `<lastmod>`.
- **Required Regression Tests:** Add sitemap-integrity check (no redirect stubs, no `noindex` pages, valid `<lastmod>`) and 404 robots check to `packages/test-harness/src/dist-sweep.mjs`.
- **Required Owner Input:** Confirm whether `/links/` and `/sitemap/` should stay in `sitemap-0.xml` or be marked `noindex` like HQ's `/links`.

---

## SEO-003

- **ID:** `SEO-003`
- **Priority:** `P3`
- **Verification Status:** `Verified (Playwright audit + live HTTP GET)`
- **Evidence:** (1) `evidence/qa-security/playwright-9vp-audit.json` measured `/work-with-me/` `<meta name="description">` at **`372` characters** (over 2x the `155-160` char SERP snippet ceiling) because `sites/hey-this-is-andrew/src/pages/work-with-me.astro:69` passes the entire `CLIENT_WORK.paragraph` directly as `description`; (2) Live `GET https://netta-henna-and-feathered-soul.heythisisandrewb.workers.dev/` emits **two identical `<meta name="viewport" content="width=device-width, initial-scale=1">` tags** (`evidence/qa-security/live-headers-seo.json`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`), `32671c82849ac3b2b56b7dc5fba7d21771c431a0` (live `netta`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/work-with-me.astro`, `sites/netta-henna-and-feathered-soul/src/layouts/`
- **Affected Routes:** `/work-with-me/`, `netta-henna-and-feathered-soul` `/`
- **Existing Behavior:** `/work-with-me/` ships a 372-char meta description that search engines truncate mid-sentence, and Netta emits duplicate viewport meta tags.
- **Expected Behavior:** Every indexable page ships a concise `<= 160`-char meta description and exactly one `<meta name="viewport">` tag.
- **Root Cause:** Long body copy (`CLIENT_WORK.paragraph`) was reused verbatim as a meta description, and Netta's layout kept a manual viewport tag alongside `@andrew/ui/ChromeMeta`.
- **Recommended Solution:** Give `/work-with-me/` a dedicated `<= 155`-char meta description string (zero em dashes) and remove the duplicate `<meta name="viewport">` in `sites/netta-henna-and-feathered-soul`.
- **Dependencies:** None.
- **Migration Risks:** None.
- **Acceptance Criteria:** `/work-with-me/` meta description length is `<= 160` chars; all monorepo sites emit exactly one `<meta name="viewport">` tag per page.
- **Required Regression Tests:** Add meta length warning/check and single-viewport assertion in `packages/test-harness/src/dist-sweep.mjs`.
- **Required Owner Input:** None.

---

## TEST-001

- **ID:** `TEST-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (live GitHub Actions run 50007420726 log + code inspection)`
- **Evidence:** Live GitHub Actions run `50007420726` (`Deploy to GitHub Pages`) failed **4 Playwright E2E tests** (`e2e/hero.spec.ts:23` on desktop+mobile because line 29 asserts `expect(post).toHaveAttribute('href', /^https?:\/\//)` against an internal `/hey-this-is-andrew/writing/...` slide; `e2e/build-navigation.spec.ts:58` on desktop+mobile), yet `Deploy to GitHub Pages` still deployed to production because `.github/workflows/deploy.yml:97-100` runs `e2e` in parallel without gating `deploy`. Meanwhile, `.github/workflows/cloudflare.yml` does not run Playwright E2E at all, and `playwright.config.ts:26-29` runs only 2 Chromium projects (`1440` and `390`), omitting WebKit, Firefox, `axe-core`, and the remaining 7 viewports (`320, 430, 768, 1024, 1920, 2560, 3840`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `9af47b968223466776c42118f7bd1e3a6bb5c021` (CI run `50007420726`), `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`)
- **Affected Files:** `e2e/hero.spec.ts`, `e2e/build-navigation.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/workflows/cloudflare.yml`
- **Affected Routes:** `/`, `/build/`, `/writing/`
- **Existing Behavior:** Production deploys proceed while Playwright E2E is red in CI, and cross-browser/9-viewport/axe-core coverage is absent from automated CI.
- **Expected Behavior:** All Playwright E2E tests pass deterministically on `main`, E2E gates production deploys (or blocks merge to `main` via required CI checks), and `playwright.config.ts` covers Chromium + WebKit + Firefox plus 9-viewport responsive and `axe-core` WCAG 2.2 AA sweeps.
- **Root Cause:** `hero.spec.ts:29` assumed all hero post slides are external URLs before self-hosted `/writing/` articles entered the feed, and `deploy.yml` deliberately decoupled `e2e` from `deploy` for speed.
- **Recommended Solution:** Update `e2e/hero.spec.ts:29` to accept internal `BASE_PATH` article links or `https://` URLs, fix `e2e/build-navigation.spec.ts:58`, add `webkit` and `firefox` projects + `e2e/9-viewport-a11y.spec.ts` to `playwright.config.ts`, and gate deploys on green CI.
- **Dependencies:** None.
- **Migration Risks:** Adding WebKit and Firefox to CI adds ~1-2 minutes to PR runs; run Chromium + WebKit on every PR and full 3-engine + 9-viewport sweep on `main`/release.
- **Acceptance Criteria:** `pnpm exec playwright test` passes `100%` (0 failures) in CI across Chromium and WebKit, and red E2E blocks production release.
- **Required Regression Tests:** Self-enforced by CI E2E suite (`ci.yml` + `cloudflare.yml`).
- **Required Owner Input:** Enable GitHub branch protection on `main` requiring `CI Quality Gate` (`validate` + `e2e`) to pass before merge.

---

## TEST-002

- **ID:** `TEST-002`
- **Priority:** `P1`
- **Verification Status:** `Verified (executed node --test scripts/cloudflare.test.mjs read-only)`
- **Evidence:** Running `node --test scripts/cloudflare.test.mjs` on local `main` (`7f9b5919`) failed **`2` of `15` tests**: (1) line 34 (`the three Cloudflare sites are registered, and HQ is not`) failed because actual `allSites()` returned `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'reelay', 'venomslab']` vs hardcoded 3-site array; (2) line 71 (`packages/local-cms selects only the sites that use it`) failed because `venomslab` also uses `@andrew/local-cms`. Compare HQ commit `4bdebf49` ("no hard-coded content counts in tests").
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ` commit `4bdebf49`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `4bdebf497d2b2fa08b5f373a49ed39fc52151b6e` (`BeUnconventionalHQ`)
- **Affected Files:** `scripts/cloudflare.test.mjs`
- **Affected Routes:** CI/CD deploy planning (`pnpm check`)
- **Existing Behavior:** Onboarding any new site (such as `venomslab`, or any future client creator site via `pnpm new-site`) immediately breaks `scripts/cloudflare.test.mjs` and `pnpm check`.
- **Expected Behavior:** `scripts/cloudflare.test.mjs` derives expected Cloudflare sites and `@andrew/local-cms` consumers dynamically from `sites/*/package.json` (while still asserting `NEVER_DEPLOY` excludes `be-unconventional-hq` and core sites are present), following HQ's `4bdebf49` dynamic-assertion rule.
- **Root Cause:** Site inventory lists were hardcoded as static arrays inside `cloudflare.test.mjs` before `venomslab` opted into Cloudflare.
- **Recommended Solution:** Refactor `scripts/cloudflare.test.mjs:33-72` to compute expected site sets dynamically from workspace manifests (or test `changed()` against synthetic fixture graphs) so onboarding a new creator site never breaks unit tests.
- **Dependencies:** None.
- **Migration Risks:** None.
- **Acceptance Criteria:** `node --test scripts/cloudflare.test.mjs` passes `15/15` today AND continues passing when Milestone 8 fixture `nova-roast-films` is added and removed.
- **Required Regression Tests:** Verified directly by `scripts/cloudflare.test.mjs` and Milestone 8 gate `M8-10`.
- **Required Owner Input:** None.

---

## TEST-003

- **ID:** `TEST-003`
- **Priority:** `P2`
- **Verification Status:** `Verified (filesystem & package.json inspection)`
- **Evidence:** Inventory of all `*.test.mjs` files across `hey-this-is-andrew` (`7f9b5919`) confirmed: (1) `sites/venomslab/scripts/` contains **3 orphaned test files** (`sculptures.test.mjs`, `dna-navigation.test.mjs`, `entrance.test.mjs`) that NEVER execute because `sites/venomslab/package.json` has no `"test"` script; (2) `sites/netta-henna-and-feathered-soul/package.json` has zero test scripts; (3) the monorepo lacks HQ's `scripts/e2e-harness.test.mjs` self-test (`every test suite on disk is run by something` + `no suite in npm test reads build output`). By contrast, `BeUnconventionalHQ` (`30bf5551`) enforces zero orphaned test files across all `174` `*.test.mjs` suites.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `30bf5551` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/venomslab/package.json`, `sites/netta-henna-and-feathered-soul/package.json`, `package.json`, `packages/test-harness/` (proposed)
- **Affected Routes:** All monorepo sites and packages
- **Existing Behavior:** Test files committed to `sites/*/scripts/` can silently stop running or never run at all in `pnpm -r test`, and new sites (`netta`, `venomslab`, `pnpm new-site`) lack shared static/a11y/security checks.
- **Expected Behavior:** Every `*.test.mjs` file anywhere in `sites/`, `packages/`, or `scripts/` is guaranteed to execute via `pnpm test`, `pnpm test:dist`, or `pnpm test:e2e`, enforced by a shared `harness-integrity.test.mjs` ported from HQ, and `pnpm new-site` wires shared test scripts automatically.
- **Root Cause:** Each site maintains ad-hoc `"test"` scripts with no root-level orphan-test check or shared `packages/test-harness/` package.
- **Recommended Solution:** Create `packages/test-harness/` exporting shared `dist-sweep`, `security-headers`, `client-isolation`, `visual-parity`, `playwright-9vp`, and `harness-integrity` suites; wire `"test"` scripts in `sites/venomslab/package.json` and `sites/netta-henna-and-feathered-soul/package.json`; update `templates/site-starter/package.json` so every newly scaffolded creator site gets Tier 1-3 checks by default; preserve 100% of HQ's `174` suites when HQ consolidates into `sites/be-unconventional-hq/`.
- **Dependencies:** `TEST-001`, `TEST-002`, `SECURITY-007`.
- **Migration Risks:** Low; run existing `venomslab` tests once wired to confirm they pass on current `main` before turning on CI gating.
- **Acceptance Criteria:** `harness-integrity.test.mjs` passes with `0` orphaned `*.test.mjs` files across the entire monorepo, `pnpm -r test` executes all sites/packages including `venomslab` and `netta`, and Milestone 8 fictional creator acceptance suite passes all 10 gates (`M8-01`..`M8-10`).
- **Required Regression Tests:** `packages/test-harness/src/harness-integrity.test.mjs` + Milestone 8 fictional creator acceptance suite (`TEST-MATRIX.md` Section 5).
- **Required Owner Input:** None.
