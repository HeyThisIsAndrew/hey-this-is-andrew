# Security, Deployment Safeguards, and Multi-Creator Client Isolation

**Audit Date:** 2026-12-23
**Author:** Agent G (`qa-security`)
**Scope:** Monorepo `hey-this-is-andrew` (local `main` `7f9b5919`, live Cloudflare `ae0a27b8`, live GitHub Pages `2026-12-23T18:02:38Z`, sibling Workers `netta-henna-and-feathered-soul`, `reelay`, `venomslab` at `32671c82`, `andrew-substack-relay`) benchmarked against `BeUnconventionalHQ` (`origin/main` `30bf5551`, PRs #322-#327, including security commits `5a48a8d5`, `33e072e3`, `01e64a44`, `f101cbe0`, `b64b2c92`).
**Posture:** Strictly read-only audit and architecture planning. Zero app code, config, CMS, or live form mutations performed. Zero secret values printed or collected.
**Evidence Index:** [live-headers-seo.json](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/live-headers-seo.json), [playwright-9vp-audit.json](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/playwright-9vp-audit.json), [agent-g-findings.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/findings-slices/agent-g-findings.md).

---

## 1. Executive Security Summary

`BeUnconventionalHQ` (`30bf5551`) completed a comprehensive production security hardening pass across PRs #322-#327: signed HMAC-SHA256 Turnstile verification cookies (`5a48a8d5`), Workers Rate Limiting bindings (`FORM_RATE_LIMITER`, 5/60s), retired open contact relay (`410 Gone`), SSR security header middleware (`33e072e3`), duplicate CORS/robots header removal (`headers-integrity.test.mjs`), image-only non-redirecting proxy (`33e072e3`), constant-time WebSub HMAC verification (`33e072e3`), privacy/Clarity input masking (`01e64a44`), visitor-delayed tracker loading (`f101cbe0`), and build-time gating of internal lab routes (`labs-gating.test.mjs`).

By contrast, the `hey-this-is-andrew` monorepo has **not** ported those controls. Live read-only HTTP GET verification on 2026-12-23 confirmed:

1. **Zero HTTP security headers across all four monorepo Cloudflare Workers** (`hey-this-is-andrew`, `netta-henna-and-feathered-soul`, `reelay`, `venomslab`): no `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, or `/api/*` `X-Robots-Tag: noindex`.
2. **Unprotected public mail relay (`POST /api/contact`) on live Cloudflare (`configured: true`)**: zero Turnstile/bot check, zero rate limiting, zero Origin check, zero input validation/length caps, and raw Resend upstream error leakage (`details: errBody`) plus raw exception `err?.message` on HTTP 502.
3. **Unauthenticated WebSub webhook (`POST /api/youtube-webhook`)**: zero HMAC signature verification (`X-Hub-Signature`), open `GET` `hub.challenge` reflection without topic/token validation, wrong secret lookup (`process.env.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` / `cloudflare:workers`), and both `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` omitted from `package.json` `cloudflare.secrets` and `.github/workflows/cloudflare.yml`.
4. **Live Cloudflare Preview Environment Hazard (`CLOUDFLARE.md`)**: branch/PR previews share production secrets and storage (submitting a form on a preview sends real production email), and Cloudflare's single Worker version list causes dashboard secret/variable edits made while a preview is the newest version to deploy unmerged preview code directly to production (observed on HQ 2026-11-05).
5. **Active Multi-Creator Brand Leakage in `@andrew/ui`**: `packages/ui/src/assets/logo-mark.webp` embeds BE Unconventional HQ's logo as the default fallback thumbnail in `CommandPalette.astro`, `BrandAccordion.astro` hardcodes `[data-brand-id="sip-the-magic"]` and HQ/CCC accents, `PhotoElevator.astro` defaults to CCC copy, and `scripts/cloudflare.mjs` hardcodes `WORKERS_SUBDOMAIN = 'heythisisandrewb'`.
6. **Publicly exposed internal showroom (`/kit/`)**: live at `200 OK` on Cloudflare (`ae0a27b8`) instead of being build-gated out of production like HQ's `labsEnabled()` routes.

---

## 2. OAuth Scopes, Token Storage, and Credential Rotation Audit

### 2.1 Current Credential Inventory and Storage Posture

| Credential / Secret | Repository / Consumer | Storage Mechanism | Scope / Capability | Rotation Mechanism | Identified Gaps |
| --- | --- | --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Monorepo (`cloudflare.yml`, `cloudflare-preview.yml`, `deploy-substack-relay.yml`) | GitHub Repo Secret | `Edit Cloudflare Workers` + `All zones` (per `CLOUDFLARE.md:133-143`) | Manual ("No expiration" or 1 yr) | Over-broad account-wide token shared by all sites and previews; no per-creator token or GitHub Environment scoping; no expiry alerting. |
| `CLOUDFLARE_ACCOUNT_ID` | Monorepo (`cloudflare*.yml`, `deploy-substack-relay.yml`) | GitHub Repo Secret (HQ hardcodes `b10b7bc3...` in `wrangler.jsonc`) | Account identifier | Static | Acceptable, but multi-creator client-owned accounts require per-site/per-environment account IDs. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Monorepo (`cloudflare.yml` -> `hey-this-is-andrew` Worker via `--secrets-file`) | GitHub Repo Secret + CF Worker Secret | Sending access, **All domains** (`CLOUDFLARE.md:150`) | Manual | Over-broad ("All domains"); shared by preview versions; no per-creator key or domain restriction. |
| `CCC_INSTAGRAM_ACCESS_TOKEN`, `CCC_INSTAGRAM_USER_ID` | Monorepo (`sync-instagram.yml`, `deploy.yml`, `refresh-token.yml`) | GitHub Repo Secret | Instagram Graph API (`me/media` read for CCC) | Monthly cron (`refresh-token.yml`, 1st of month `0 0 1 * *`) | `refresh-instagram-token.mjs` passes token in URL query string; fails hard if Meta rotates token string (`data.access_token !== token`) because GitHub Secrets are not auto-updated; no proactive expiry warning; `sync-instagram.mjs` still writes expiring CDN `url` into `instagram-feed.json`. |
| `HEY_INSTAGRAM_ACCESS_TOKEN` | Monorepo (`refresh-token.yml` only) | GitHub Repo Secret | Personal IG read (unused in `sync-instagram.yml`) | Monthly cron (`refresh-token.yml`) | Refreshed if set, not wired to any sync; no `STM_INSTAGRAM_ACCESS_TOKEN` exists yet. |
| `WEBSUB_SECRET` | Monorepo (`renew-websub.yml` only; **missing** from `cloudflare.yml` & `package.json` `cloudflare.secrets`) | GitHub Repo Secret | YouTube PubSubHubbub HMAC secret | Manual | Sent to `pubsubhubbub.appspot.com/subscribe` in `renew-websub.yml`, yet never uploaded to `hey-this-is-andrew` Worker and never verified in `youtube-webhook.ts`! |
| `GITHUB_DISPATCH_TOKEN` | Monorepo (`youtube-webhook.ts:34` expects `process.env.GITHUB_DISPATCH_TOKEN`) | Undocumented / unprovisioned on CF | GitHub `repository_dispatch` (`contents: write` or fine-grained Actions/Contents) | Manual | Missing from `cloudflare.secrets` and `cloudflare.yml`; `process.env` lookup does not read CF Worker bindings cleanly under Astro 7 + Cloudflare adapter. |
| `SUBSTACK_RELAY_URL` | Monorepo (`sync-substack.yml:52`) | Optional Secret (defaults to public `andrew-substack-relay`) | Public read-only Substack JSON relay | N/A | Relay itself is unauthenticated (safe because publication list is hardcoded to public feeds in `substack-relay.mjs:9-11`), but adding client publications requires allowlist governance and abuse rate-limiting. |
| `META_ACCESS_TOKEN` | HQ (`sync-instagram.yml`, `sync-media-kit.yml`) | GitHub Repo Secret | Meta Graph API (`me/accounts` -> Page -> `instagram_business_account`) | Manual / System User token | HQ's model avoids 60-day Basic Display/IG Login expiry when backed by a non-expiring Meta Business System User token, unlike monorepo's 60-day IG Login refresh loop. |
| `THREADS_ACCESS_TOKEN`, `BLUESKY_APP_PASSWORD`, `FB_PAGE_ACCESS_TOKEN`, `IG_ACCESS_TOKEN`, `BUFFER_API_KEY`, `KIT_API_KEY` | HQ (`social-blast-worker`, `dispatch-kit-worker`) | GitHub Repo Secrets -> CF Worker Secrets via deploy workflow | Outbound publishing + newsletter drafts | Threads auto-refreshed daily inside `BlastState` Durable Object (`worker.mjs:138-162`) | HQ's DO-based Threads refresh + `scrub()` secret redaction + `verifyAutomationRequest()` domain-separated HMAC (`automation-auth.mjs`) is the target standard to extract for optional creator automation Workers. |

### 2.2 Detailed Token Hygiene Findings

1. **`refresh-token.yml` and `refresh-instagram-token.mjs` (`SECURITY-005`):**
   - `refresh-token.yml` omits a top-level `permissions:` block (inheriting repository default token permissions instead of `permissions: {}`).
   - Running on `0 0 1 * *` (once per month) gives only a single retry window before a 60-day token expires; if Meta suffers a transient outage on the 1st, the next scheduled run is 30-31 days later. Moving to bi-weekly (`0 6 1,15 * *`) with a failure alert (email or GitHub issue) eliminates silent expiry risk.
   - If Meta returns a rotated token string (`data.access_token !== token`), `refresh-instagram-token.mjs` correctly avoids printing the token (which would leak unmasked in Actions logs), and fails with `::error::`. For multi-creator operations, each creator's IG sync should prefer a **Meta Business System User token** scoped strictly to that creator's Page/IG Business Account (or, where IG Login is unavoidable, a dedicated encrypted DO/KV refresh state patterned after HQ's `social-blast-worker` `refreshThreads()`).
2. **`sync-instagram.mjs` signed URL persistence (`SECURITY-005`):**
   - `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` deletes `row.videoUrl` (line 209) so signed expiring URLs are not committed, but leaves `row.url` (signed Instagram CDN URL containing `oe=` expiry tokens) inside `src/data/instagram-feed.json`. Every daily run re-writes `instagram-feed.json` with rotating signatures. Stripping `row.url` once `localImage` is downloaded eliminates both signature churn and unnecessary CDN token commits.
3. **Over-broad Resend & Cloudflare API Tokens:**
   - `CLOUDFLARE.md:150` instructs creating `RESEND_API_KEY` with `Domain: All domains`. Once a custom domain is verified, each creator must have a **domain-scoped Resend key** restricted exclusively to that creator's verified sending domain (`notifications@<creator-domain>`), preventing one compromised Worker from spoofing another creator's domain.
   - For multi-creator scaling, scope `CLOUDFLARE_API_TOKEN` per GitHub Environment (or per client Cloudflare account) rather than one repo-wide `All zones` token.

---

## 3. GitHub Actions Permissions and Workflow Security Audit

| Workflow (`.github/workflows/`) | Explicit `permissions:` | Trigger & Fork Risk | Secret Exposure | Findings & Hardening Required |
| --- | --- | --- | --- | --- |
| `ci.yml` | **MISSING** (defaults to repo default!) | `pull_request`, `workflow_dispatch` | None | Add `permissions: { contents: read }`. Pin third-party actions (`actions/checkout`, `pnpm/action-setup`, `actions/setup-node`, `actions/cache`) to full commit SHAs or verified major tags with Dependabot. |
| `cloudflare.yml` | `contents: read` (Good) | `push` (main), `workflow_run`, `workflow_dispatch` | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Good least-privilege `contents: read` and `--secrets-file` atomic upload. **Gap:** does not pass `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, or `TURNSTILE_SECRET_KEY`/`TURNSTILE_COOKIE_SECRET` needed by hardened `hey-this-is-andrew` API routes. Move per-creator secrets into GitHub Environments (`production-<slug>`). |
| `cloudflare-preview.yml` | `contents: read`, `pull-requests: write`, `issues: write` | `pull_request` (main), `workflow_dispatch` | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (skipped on fork PRs) | Safely skips fork PRs (`HAS_TOKEN != true`). **Gap:** `issues: write` is redundant if using `pull-requests: write` for PR comments; more importantly, uploaded preview version shares production Worker secrets and becomes the Worker's newest version (Section 4). |
| `deploy.yml` | `contents: read`, `pages: write`, `id-token: write` | `push`, `workflow_run`, `workflow_dispatch` | `CCC_INSTAGRAM_ACCESS_TOKEN`, `CCC_INSTAGRAM_USER_ID` | **Gap 1:** Runs `sync:instagram` inside the GitHub Pages build job with `continue-on-error: true`, meaning GitHub Pages can drift from Git and Cloudflare. **Gap 2:** `e2e` job runs in parallel and does NOT gate `deploy` (live run `50007420726` failed E2E 4 tests while still deploying to GitHub Pages). |
| `deploy-substack-relay.yml` | `contents: read` (Good) | `push` (paths), `workflow_dispatch` | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Clean least-privilege workflow with test gate and post-deploy verification. |
| `refresh-token.yml` | **MISSING** | `schedule`, `workflow_dispatch` | `CCC_INSTAGRAM_ACCESS_TOKEN`, `HEY_INSTAGRAM_ACCESS_TOKEN` | Add `permissions: {}` (zero GitHub token permissions needed!) and `timeout-minutes: 5`. |
| `renew-websub.yml` | **MISSING** | `schedule`, `workflow_dispatch` | `WEBSUB_SECRET` | Add `permissions: {}`, `timeout-minutes: 5`. **Bug:** curl passes `-d "hub.secret=$WEBSUB_SECRET"` (fine in env, never echoed), but on non-202/204 it only prints `Warning` and exits `0` (silent failure!). Change to non-zero exit + alert. |
| `sync-instagram.yml` | `contents: write` | `schedule`, `workflow_dispatch` | `CCC_INSTAGRAM_ACCESS_TOKEN`, `CCC_INSTAGRAM_USER_ID` | Missing `timeout-minutes: 15`; uses `concurrency: group: sync-instagram` instead of shared `content-sync-push` group used by `sync-youtube.yml` and `sync-substack.yml`, risking push race conflicts on `main`. |
| `sync-substack.yml` | `contents: write` | `schedule`, `workflow_dispatch`, `repository_dispatch` | `SUBSTACK_RELAY_URL` | Shares `content-sync-push` concurrency group; `timeout-minutes: 15`. Good. |
| `sync-youtube.yml` | `contents: write` | `schedule`, `workflow_dispatch`, `repository_dispatch` | None currently (needs `YOUTUBE_API_KEY` after Phase 3 upgrade) | Shares `content-sync-push` concurrency group; `timeout-minutes: 10`. Good. |

**Note on GitHub Actions Node 20 Deprecation:** Live CI run `50007420726` emitted annotations warning that `actions/checkout@v4`, `actions/setup-node@v4`, `actions/cache@v4`, `actions/upload-pages-artifact@v3`, `actions/deploy-pages@v4`, and `pnpm/action-setup@v4` target Node.js 20 and are being forced onto Node.js 24. Track upgrading action major versions during platform consolidation.

---

## 4. Cloudflare Preview Environment Hazard and Runtime Safeguards

### 4.1 Root Cause of the Two Documented Hazards (`CLOUDFLARE.md:105-129`)

1. **Hazard A (Shared Production Secrets and Storage in Previews):**
   Cloudflare Worker preview URLs (`wrangler versions upload --preview-alias <alias>`, serving `https://<alias>-<worker>.heythisisandrewb.workers.dev`) run inside the **same Worker** as production. Unless overridden with separate preview bindings, every preview version inherits:
   - Production secrets (`RESEND_API_KEY`, `KIT_API_KEY`, `TURNSTILE_SECRET_KEY`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`).
   - Production KV namespaces (`SESSION`, `KV`) and Durable Objects (`BLAST_STATE`, `KIT_STATE`).
   Consequently, submitting `/api/contact` on a PR preview sends a real Resend email to Andrew or CCC; submitting a newsletter form on an HQ preview writes real records into production KV and Kit; invoking a webhook on a preview can dispatch production GitHub Actions!

2. **Hazard B (Dashboard Secret Edits Promoting Unmerged Previews to Production):**
   Cloudflare Workers maintains a single ordered list of versions per Worker. When `cloudflare-preview.yml` runs `wrangler versions upload --preview-alias`, the unmerged branch preview becomes the **newest version** (while production traffic remains pinned to the older `main` version). Any plain-text variable or secret edited in the **Cloudflare Dashboard** creates a new deployment based on the **newest version**, immediately promoting the unmerged preview branch to live production (the exact incident that hit BE Unconventional HQ on 2026-11-05).

### 4.2 Defense-in-Depth Architecture: Runtime Kill-Switches and Deployment Safeguards

```mermaid
flowchart TD
  Req["Incoming HTTP Request"] --> Detect["Runtime Preview Detector (CF_PREVIEW=1 OR preview hostname)"]
  Detect -->|"Production origin"| Prod["Normal Handler (Turnstile + Rate Limit + Production Bindings)"]
  Detect -->|"Preview origin"| Method{"Mutating / Side-Effect Route? (/api/*, /_actions/*, cron)"}
  Method -->|"GET static page"| Static["Serve with X-Robots-Tag: noindex, nofollow + X-Preview-Mode: active"]
  Method -->|"POST / Webhook / Cron"| Allow{"ALLOW_PREVIEW_SIDE_EFFECTS === 'true'?"}
  Allow -->|"No (Default)"| Kill["Preview Kill-Switch: HTTP 200 Dry-Run Mock or 403 preview_blocked (Zero email / KV write / dispatch / blast)"]
  Allow -->|"Yes (Explicit Staging)"| Staging["Isolated Staging Bindings Only (never production KV/Kit/Resend)"]
```

**Five Mandatory Controls:**

1. **Shared Runtime Preview Kill-Switch (`@andrew/security/preview-guard.ts`):**
   - Build-time: `scripts/cloudflare.mjs` already sets `CF_PREVIEW=1` and `PUBLIC_NOINDEX=1` during preview builds. Expose `PUBLIC_CF_PREVIEW=1` (and bake `IS_PREVIEW_BUILD` into Astro env) AND perform a runtime hostname check (`url.hostname.endsWith('.workers.dev') && url.hostname !== canonicalWorkersHost`).
   - Runtime guard in Astro middleware (`src/middleware.ts`) and every SSR endpoint (`/api/contact`, `/api/youtube-webhook`, `/api/subscribe`, `/_actions/*`):
     - Always stamp `X-Robots-Tag: noindex, nofollow` and `X-Preview-Mode: active` on preview responses (covering Worker SSR routes that bypass static `public/_headers`).
     - On any `POST`/`PUT`/`DELETE` to a side-effecting route when `isPreviewRuntime(request, env)` is true: **short-circuit before calling Resend, Kit, GitHub API, social APIs, or writing production KV/DO**. Return `{ ok: true, previewDryRun: true, message: 'Preview mode: side effect suppressed.' }` (for UX testing of forms without sending real email) or `403 { error: 'preview_blocked' }` for webhooks (`/api/youtube-webhook`), unless an isolated staging Worker explicitly opts in.
2. **Never Use Preview Versions on Automation Workers (`social-blast`, `dispatch-kit`):**
   - Automation Workers (`social-blast-worker`, `dispatch-kit-worker`) must set `"preview_urls": false` in `wrangler.jsonc` and NEVER run `wrangler versions upload`. Test them locally with `FEED_ORIGIN` + `dryRun: true` / `inspect: true` or on a dedicated staging Worker name (`<slug>-social-blast-staging`).
3. **Separate Preview Workers for Multi-Creator Production Sites (Optional Tier / Stateful Sites):**
   - For static sites with no secrets/KV (`netta`, `reelay`, `venomslab`), `wrangler versions upload --preview-alias` is safe once Hazard B is mitigated.
   - For stateful/SSR sites with secrets and KV/DO (`hey-this-is-andrew`, `be-unconventional-hq`, future creator sites with forms/newsletters), either:
     - **Option 1 (Immediate, zero extra Worker clutter):** Keep `versions upload` with the mandatory runtime preview kill-switch above + separate `previews.kv_namespaces` pointing to a dedicated disposable `<slug>-preview-kv` namespace (NEVER production KV IDs, fixing HQ's `wrangler.jsonc:95-98` which currently reuses production KV IDs inside `"previews"`!).
     - **Option 2 (Strictest isolation for paying clients):** Deploy PR previews to a separate Worker `<slug>-preview` with zero production secrets and zero production bindings, completely eliminating both Hazard A and Hazard B.
4. **Prohibit Dashboard Secret Edits + CI Secret-Sync Guard:**
   - All Worker secrets MUST be managed in GitHub Secrets/Environments and deployed atomically via `wrangler deploy --secrets-file` (`scripts/cloudflare.mjs:359-373`) or `wrangler versions secret put` (never `wrangler secret put` or Dashboard edits).
   - Add a `pnpm cf audit-versions <site>` check (and pre-secret-rotation helper) using Cloudflare API / `wrangler deployments list` to verify that the active production deployment SHA matches the latest uploaded version SHA; if a preview is newer, CI/CLI refuses secret edits and instructs running `Deploy to Cloudflare` with `force: true` first.
5. **Production Rollback & Drift Detection:**
   - Every `cloudflare.yml` deploy verifies `<meta name="build-sha">` on `workers.dev` matches `main` HEAD (`scripts/cloudflare.mjs:444-463`). Add a scheduled daily drift check (`pnpm cf live-sha all`) to detect if an accidental dashboard edit ever promoted a non-`main` preview commit to production.

---

## 5. Monorepo vs. HQ Security Parity Comparison (`5a48a8d5`, `33e072e3`, `01e64a44`, `30bf5551`)

| Security Surface | BeUnconventionalHQ (`30bf5551`, Live) | Monorepo `hey-this-is-andrew` (`7f9b591` / Live `ae0a27b`) | Gap Severity | Remediation Target |
| --- | --- | --- | :---: | --- |
| **Static HTTP Security Headers (`public/_headers`)** | Full baseline (`CSP`, `HSTS max-age=31536000`, `nosniff`, `XFO: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`) + single `ACAO`/`X-Robots-Tag` rules (`33e072e3`, `headers-integrity.test.mjs`). | **MISSING across all 4 Workers** (`hey-this-is-andrew`, `netta`, `reelay`, `venomslab`). Live GET confirms `0/6` headers on every route. | **P0 (`SECURITY-001`)** | Ship shared baseline `public/_headers` generator/template for all sites (strict CSP without `'unsafe-eval'`, HSTS `max-age=31536000`, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `/api/*` `X-Robots-Tag: noindex`) + port `headers-integrity.test.mjs`. |
| **Worker SSR Security Headers (`src/middleware.ts`)** | `src/middleware.ts` (`33e072e3`) stamps `nosniff`, `Referrer-Policy`, `XFO`, `Permissions-Policy`, `HSTS`, and `/api/*` + `/_actions/*` `X-Robots-Tag: noindex` on all non-prerendered responses. | **MISSING.** `/api/contact` and `/api/youtube-webhook` return zero security headers, zero `X-Robots-Tag`, and zero `Cache-Control: no-store`. | **P0 (`SECURITY-001`)** | Create shared `@andrew/ui` / `@andrew/security` Astro middleware (`applySecurityHeaders` + preview kill-switch) wired into every SSR Astro site (`sites/hey-this-is-andrew/src/middleware.ts`). |
| **CORS & Duplicate Header Hygiene** | `33e072e3` fixed doubled `ACAO: *, *` on `/.well-known/agent-skills/*` and doubled `X-Robots-Tag: noindex, noindex` on `/api/latest-posts.json`, guarded by `headers-integrity.test.mjs`. | Static `scripts/cloudflare.mjs:345` appends `/*\n  X-Robots-Tag: noindex, nofollow` to `_headers` during preview builds. **CRITICAL BUG waiting to happen:** once a site adds its own `/*` security block in `public/_headers`, appending a SECOND `/*` block in `cloudflare.mjs:345` will **wipe out the entire first `/*` security block** (Cloudflare replaces duplicate `/*` blocks, the exact HQ incident documented in `BeUnconventionalHQ/public/_headers:24-35`!). | **P1 (`SECURITY-001` / `SECURITY-004`)** | Fix `scripts/cloudflare.mjs:343-346` to merge `X-Robots-Tag: noindex, nofollow` INSIDE an existing `/*` block rather than appending a second `/*` block, and add a unit test in `scripts/cloudflare.test.mjs`. |
| **`/api/contact` Bot Protection & Rate Limiting** | `5a48a8d5` retired open `POST /api/contact` (`410 Gone`), added HMAC-SHA256 signed `hq_verified` cookie (`src/lib/human-cookie.ts`), and added Workers Rate Limiting binding `FORM_RATE_LIMITER` (5 req / 60s per action & IP) running before Turnstile `siteverify`. | **OPEN MAIL RELAY.** Live `POST /api/contact` (`configured: true`) has zero Turnstile, zero rate limit, zero Origin/CSRF check, zero email regex validation, zero body size/field length caps, and allows unlimited unauthenticated spam into `heythisisandrewb@gmail.com` and `capturecreatecaffeinate@gmail.com`. | **P0 (`SECURITY-002`)** | Add `FORM_RATE_LIMITER` Workers Rate Limiting binding (5/60s per IP) in `wrangler.jsonc`, Cloudflare Turnstile verification (or signed HMAC cookie ported from `human-cookie.ts`), strict `Origin`/`Referer` allowlist, Zod input validation + field length caps (`name <= 120`, `email <= 254`, `message/notes <= 4000`), and preview kill-switch. |
| **Error Redaction** | `5a48a8d5`, `33e072e3`, and `social-blast-worker` `scrub()` return generic client error messages while logging details server-side. | `sites/hey-this-is-andrew/src/pages/api/contact.ts:136` returns raw Resend response text (`details: errBody`) to unauthenticated callers on HTTP 502; line 161 echoes raw `err?.message`; `youtube-webhook.ts:59` echoes `Error: ${err?.message}` on HTTP 500; `substack-relay.mjs:278` returns concatenated upstream `failures.join('; ')` on HTTP 502. | **P1 (`SECURITY-002`)** | Strip `details` and raw `err?.message` from all HTTP responses; log redacted diagnostics to Cloudflare Worker observability logs only; return stable opaque error codes (`send_failed`, `service_unavailable`, `internal_error`). |
| **WebSub Webhook Signature Verification (`/api/youtube-webhook`)** | `33e072e3` uses `crypto.subtle.verify('HMAC', key, given, bodyBuffer)` (constant-time HMAC-SHA1) against `env.WEBSUB_SECRET`, validates `<yt:videoId>`/`<at:deleted-entry>`, and returns `403` on missing/invalid signature. | **ZERO AUTHENTICATION.** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` ignores `X-Hub-Signature` completely, echoes any `hub.challenge` on GET without verifying `hub.topic` or `hub.verify_token`, reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `getSecret()`, and omits `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` from `cloudflare.secrets`. | **P0 (`SECURITY-003`)** | Port HQ's `crypto.subtle.verify` HMAC-SHA1 check (plus `hub.topic` exact channel match on GET), read secrets via `astro:env/server` (`getSecret`) / `cloudflare:workers`, add `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` to `package.json` `cloudflare.secrets` + `cloudflare.yml`, and enforce preview kill-switch. |
| **Privacy Surface, Trackers, and Internal Route Gating** | `01e64a44` enforced `youtube-nocookie.com`, `data-clarity-mask="true"`, and Privacy Policy link beside forms. `f101cbe0` delayed GTM/trackers until user interaction or 12s idle. `labs-gating.test.mjs` excluded `/design-lab/*` and `/lab/*` from production builds. | Personal site already uses `youtube-nocookie.com` and has zero ad/analytics trackers (a strong privacy baseline!). **Two gaps:** (1) `privacy.astro:44-47` claims "Nothing is stored on a server in between" / mailto-only, contradicting live Resend server relay on `/api/contact`; (2) `/kit/` UI showroom ships publicly at `200 OK` on production instead of being build-gated like HQ's labs. | **P2 (`SECURITY-006`)** | Update `privacy.astro` to accurately disclose Cloudflare Workers hosting and Resend email relay for the `/ccc/` inquiry form (when active); build-gate `/kit/` (and `/brands/sip-the-magic/` while unlisted) via `labsEnabled()` pattern so dev/preview pages return 404 in production. |

---

## 6. Multi-Creator Client Isolation Architecture

To evolve the monorepo into a safe multi-creator platform (serving Andrew's brands plus future client creators like Netta, Venom's Lab, and commercial clients) without cross-tenant contamination or credential leakage, **six strict isolation boundaries** must be enforced:

### 6.1 Six-Layer Isolation Model

| Isolation Layer | Current Monorepo Defect | Target Multi-Creator Standard |
| --- | --- | --- |
| **1. Shared Package Neutrality (`packages/*`)** | `packages/ui/src/assets/logo-mark.webp` embeds BE Unconventional HQ's logo as `CommandPalette`'s default fallback; `BrandAccordion.astro` hardcodes `[data-brand-id="sip-the-magic"]`, `be-red`, `ccc-gold`; `PhotoElevator.astro` defaults to CCC photography copy; `packages/content-pipeline/worker/substack-relay.mjs` hardcodes `thisiscoffeetalk`. | Zero creator names, logos, emails, domains, account IDs, or brand-specific selectors in `packages/*`. Fallback images and copy must be passed as required props or neutral monochrome geometric placeholders. |
| **2. Per-Creator Site & Config Boundary (`sites/<slug>/`)** | Sites share root `.env` (`hey-this-is-andrew/.env`) and root workflow files. | Each creator lives under `sites/<creator-slug>/` with a validated `creator.config.ts` (strictly public config; zero secrets). `scripts/cloudflare.mjs` enforces `assetsDirFor()` stays strictly inside `sites/<slug>/dist/`. |
| **3. Cloudflare Runtime & Storage Isolation** | Single `WORKERS_SUBDOMAIN = 'heythisisandrewb'` hardcoded in `scripts/cloudflare.mjs:51`; HQ shares production KV IDs inside `previews.kv_namespaces`. | **1 creator = 1 isolated site Worker** + dedicated KV namespaces (`<slug>-session`, `<slug>-kv`) + dedicated Rate Limiter `namespace_id` + optional dedicated automation Workers (`<slug>-social-blast`, `<slug>-dispatch-kit`) with their own Durable Objects. Zero shared KV/DO/R2 buckets across creators. Support per-site `cloudflare.accountId` and `cloudflare.workersSubdomain` so client-owned Cloudflare accounts are first-class. |
| **4. Secret & CI Environment Isolation** | All secrets live in one flat GitHub Repository Secrets namespace; `deploy.yml` injects CCC IG secrets into Pages builds; `cloudflare.yml` passes `RESEND_API_KEY` to every matrix deploy job regardless of site! | **CRITICAL FIX:** In `cloudflare.yml:159-160`, `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are passed in `env:` to ALL matrix sites (mitigated only because `scripts/cloudflare.mjs` filters by `site.secrets`). Move to **GitHub Deployment Environments** (`prod-<creator-slug>`) with branch protection (`main` only) so `netta` or `client-a`'s deploy job NEVER even receives `hey-this-is-andrew` or `client-b`'s secrets in runner memory. |
| **5. External Provider Isolation** | Single Resend key (`All domains`); single Meta app/token pattern. | Each creator gets isolated provider credentials: domain-scoped Resend key (or client's own Resend/Kit/Buffer/Sanity/Meta accounts), explicit `creatorId` + `brandId` tagging in normalized content snapshots, and strict account-to-brand binding (e.g., `CCC_INSTAGRAM_*` NEVER readable by `STM` sync or vice versa). |
| **6. Substack Relay / Shared Service Governance** | `andrew-substack-relay` serves an open allowlist without caller authentication or rate limiting. | Keep allowlist explicit and public-only; add per-IP edge rate limiting (`RELAY_RATE_LIMITER`) and optional bearer token if private/client-exclusive feeds are added; add `X-Robots-Tag: noindex` and HSTS. |

### 6.2 Client Offboarding and Verifiable Data Deletion Procedure

When a creator client leaves the platform (either taking ownership of their site or sunsetting it), execute and record this verifiable offboarding checklist:

1. **Export & Handover (if client retains ownership):**
   - Export `sites/<slug>/` (source code, CMS JSON, self-hosted images/assets) into a clean standalone tarball or client-owned Git repository with zero other creators' assets or `@andrew/*` private credentials.
   - Provide export of any subscriber/form data stored in client KV or Kit (if managed by Andrew).
2. **Domain & DNS Detachment:**
   - Remove custom domain routes from Cloudflare Worker (`Workers & Pages > <worker> > Settings > Domains & Routes`) and confirm DNS cutover or parked state before deleting the Worker.
3. **Cloudflare Infrastructure Destruction:**
   - Delete `<slug>` site Worker, `<slug>-social-blast` Worker (if provisioned), `<slug>-dispatch-kit` Worker (if provisioned), and any `<slug>-preview` Worker.
   - Delete all creator-scoped KV namespaces (`<slug>-session`, `<slug>-kv`, `<slug>-preview-kv`) and Durable Object namespaces (confirming deletion of SQLite DO storage including dedup state and refreshed OAuth tokens).
   - Delete creator-scoped Turnstile widget(s) and Rate Limit namespace references.
4. **GitHub & CI Secret Revocation:**
   - Delete the GitHub Environment `prod-<slug>` (and `preview-<slug>`), automatically purging all environment-scoped secrets.
   - Remove `<slug>` from scheduled sync workflows (`sync-*.yml`), `cloudflare.yml` `workflow_run` triggers, and `substack-relay.mjs` `PUBLICATIONS` allowlist (redeploying relay).
5. **External Provider Token Revocation:**
   - Revoke creator-scoped API keys and OAuth tokens at source: Resend API key, Meta Business System User / Instagram token, YouTube API key / WebSub lease (send `hub.mode=unsubscribe` to `pubsubhubbub.appspot.com`), Bluesky App Password, Buffer API key, Kit API key, Sanity write/read tokens.
6. **Repository Removal & Verification Proof:**
   - Remove `sites/<slug>/` via dedicated PR (`chore(offboard): remove <slug>`).
   - Run automated post-offboarding check verifying: `404`/NXDOMAIN on `<slug>.workers.dev`, `0` grep hits for `<slug>` secrets/emails/IDs in repo & workflows, and archive a dated offboarding completion record (no secrets logged).

### 6.3 Automated Client Isolation Regression Tests

Add two mandatory automated suites to the monorepo CI quality gate (`pnpm test` and `pnpm test:dist`):

1. **`scripts/client-isolation.test.mjs` (Offline, runs in `pnpm test`):**
   - Scans `packages/ui/**`, `packages/tokens/**`, `packages/content-pipeline/src/**`, and `packages/local-cms/**` (excluding `*.test.*` and comments) and fails if any creator-specific identifier appears: `beunconventional`, `heythisisandrew`, `capturecreatecaffeinate`, `sipthemagic`, `netta`, `venomslab`, `thisiscoffeetalk`, `b10b7bc3`, or `logo-mark.webp` (BE logo).
   - Verifies every `sites/*/package.json` with a `cloudflare` block has a unique `worker` name, unique `wrangler.jsonc` `name`, unique KV namespace IDs (no two sites share a KV `id`, and no site's `previews.kv_namespaces` reuses its production KV `id`), unique `ratelimits[].namespace_id`, and `NEVER_DEPLOY` still blocks `be-unconventional-hq` until Milestone 0 cutover is explicitly approved.
   - Verifies no workflow file passes another creator's secrets into a different site's job and no `creator.config.*` contains secret patterns (`re_`, `sk_`, `ghp_`, `EAA`, `IGQV`, `IGAA`, `pat_`).
2. **`scripts/isolation.dist.test.mjs` (Post-build, runs in `pnpm test:dist` per site):**
   - Scans a site's built `dist/` and asserts zero references to other sites' domains, emails (`press@beunconventionalhq.com` on a non-Andrew site, `capturecreatecaffeinate@gmail.com` on a non-CCC site), brand logos (`be-logo`, `ccc-logo`), or unallowed `cdninstagram.com`/`fbcdn.net` hotlinks.
   - Verifies built `public/_headers` has zero duplicate path blocks (especially no duplicate `/*` block) and includes all 6 mandatory baseline security headers.
   - Verifies preview builds (`CF_PREVIEW=1`) emit `X-Robots-Tag: noindex, nofollow` inside the merged `/*` block, `Disallow: /` in `robots.txt`, and `<meta name="robots" content="noindex, nofollow">` in HTML.

---

## 7. Prioritized Security Action Plan (Phase 3 Ready)

| Priority | Action | Finding IDs | Target Files |
| :---: | --- | --- | --- |
| **P0** | Add baseline `public/_headers` + SSR `src/middleware.ts` security headers across all monorepo Cloudflare Workers, and fix `scripts/cloudflare.mjs` preview `_headers` merge so `/*` is never duplicated. | `SECURITY-001`, `SECURITY-004` | `sites/*/public/_headers`, `sites/hey-this-is-andrew/src/middleware.ts`, `scripts/cloudflare.mjs`, `scripts/cloudflare.test.mjs` |
| **P0** | Harden `POST /api/contact`: add `FORM_RATE_LIMITER` binding (`5/60s`), Turnstile verification + signed `human-cookie.ts`, Origin check, input/length validation, error redaction (remove `details: errBody` & `err?.message`), and runtime preview kill-switch. | `SECURITY-002`, `SECURITY-004` | `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `sites/hey-this-is-andrew/wrangler.jsonc`, `packages/security/` |
| **P0** | Harden `/api/youtube-webhook`: enforce constant-time `crypto.subtle.verify` HMAC-SHA1, validate `hub.topic` on GET, read secrets via `astro:env/server`, add `WEBSUB_SECRET` & `GITHUB_DISPATCH_TOKEN` to `cloudflare.secrets` + `cloudflare.yml`, add preview kill-switch. | `SECURITY-003` | `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `sites/hey-this-is-andrew/package.json`, `.github/workflows/cloudflare.yml` |
| **P1** | Fix multi-creator isolation leaks: remove BE logo (`logo-mark.webp`) from `@andrew/ui/CommandPalette.astro`, remove hardcoded brand IDs/copy from `BrandAccordion.astro` and `PhotoElevator.astro`, support per-site Cloudflare account/subdomain, add `client-isolation.test.mjs`. | `SECURITY-007` | `packages/ui/src/{CommandPalette,BrandAccordion,PhotoElevator}.astro`, `scripts/cloudflare.mjs`, `scripts/client-isolation.test.mjs` |
| **P1** | Harden GitHub Actions permissions (`permissions: {}` on `refresh-token.yml` & `renew-websub.yml`; `contents: read` on `ci.yml`), move per-site deploy secrets to GitHub Environments, unify `content-sync-push` concurrency on `sync-instagram.yml`, make `renew-websub.yml` fail loud on error, and bi-weekly token refresh with failure alert. | `SECURITY-005` | `.github/workflows/{ci,cloudflare,refresh-token,renew-websub,sync-instagram}.yml`, `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` |
| **P2** | Build-gate `/kit/` (and unlisted previews) out of production via HQ's `labsEnabled()` pattern, and update `privacy.astro` to accurately disclose Cloudflare Workers + Resend relay on `/ccc/`. | `SECURITY-006` | `sites/hey-this-is-andrew/astro.config.mjs`, `sites/hey-this-is-andrew/src/pages/privacy.astro` |
