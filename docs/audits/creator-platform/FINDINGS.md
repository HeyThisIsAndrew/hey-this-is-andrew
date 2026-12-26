# Master Consolidated Findings Register (Doc #12)

- **Audit Program:** Personal Website Elevation (`HEY_THISISANDREW`) & Multi-Creator Website Platform Consolidation
- **Synthesis Date:** `2026-12-23`
- **Author:** `lead-synthesizer` (consolidating verified slices from Agents A through G; verified by `verifier-arch` and `verifier-site`)
- **Total Cataloged Findings:** **104** (100% original IDs preserved across all 7 domain slices; consolidated into **19 multi-agent overlap clusters + 48 standalone findings = 67 distinct root issues**)
- **Schema Compliance:** All **17 mandatory fields** preserved per finding, sorted strictly by Priority (`P0` -> `P1` -> `P2` -> `P3`), then Category ID.
- **Canonical Harmonization Notes:**
  - **Creator Config Filename:** `site.config.ts` is the canonical filename across Docs #1, #2, #3, #12, and #13 (reconciling the `creator.config.ts` alias referenced in Docs #9, #10, and #11; references inside this register are normalized to `site.config.ts`).
  - **Authoritative Baseline SHAs (`2026-12-23`):**
    - `hey-this-is-andrew` monorepo local `HEAD` (`main`): `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`[ahead 6, behind 52]` vs local `origin/main`)
    - `hey-this-is-andrew` monorepo local `origin/main` tracking ref: `32671c82849ac3b2b56b7dc5fba7d21771c431a0` (`32671c8`, also live on sibling Workers `netta-henna-and-feathered-soul`, `reelay`, `venomslab`)
    - `hey-this-is-andrew` live remote GitHub `main` & live Cloudflare Worker (`https://hey-this-is-andrew.heythisisandrewb.workers.dev/`) + live GitHub Pages (`https://heythisisandrew.github.io/hey-this-is-andrew/`): `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (`ae0a27b8`)
    - `BeUnconventionalHQ` `origin/main` & live `https://beunconventionalhq.com/`: `30bf55518e2681ca158e3a15c804ec0d3de14f15` (`30bf5551`, `<meta name="build-date-la" content="2026-12-23">`, PRs `#322`-`#327` merged & live; local `feat/newsletter-banner` has 3 dirty WIP paths; local `main` at `a1cdaafd` behind 24)
    - `hey-this-is-andrew/sites/be-unconventional-hq/` (outdated monorepo copy, deploy-blocked via `NEVER_DEPLOY`): `69aaa28`
- **Companion Documents:** [EXECUTIVE-SUMMARY.md](./EXECUTIVE-SUMMARY.md) (Doc #1) | [CLAUDE-HANDOFF.md](./CLAUDE-HANDOFF.md) (Doc #13) | Domain Docs #2-#11 in `./` | Raw Slices in `./evidence/findings-slices/`

---

## 1. Executive Summary Tables

### 1.1 Findings by Priority

| Priority | Count | % of Total | Meaning & Remediation Policy |
| :---: | :---: | :---: | :--- |
| **P0** | **9** | 8.7% | Critical security exposure, unauthenticated endpoint, preview/prod safety hazard, or unsafe-by-default outbound/cross-brand risk. Must be fixed before production exposure or activation. |
| **P1** | **53** | 51.0% | High-impact functional, accessibility (WCAG 2.2 AA), SEO canonical, CI gate, brand-isolation, or UX defect. Required for Personal Website Launch (M5) or HQ Consolidation (M6). |
| **P2** | **41** | 39.4% | Medium-priority polish, performance optimization, operational hardening, archive/lifecycle completeness, or secondary documentation/redirect cleanup. |
| **P3** | **1** | 1.0% | Low-severity metadata polish (meta description length, duplicate viewport tag cleanup). |
| **Total** | **104** | **100.0%** | **67 distinct root issues after grouping 19 multi-agent overlap clusters (Section 2)** |

### 1.2 Findings by Category

| Category | P0 | P1 | P2 | P3 | Total | Source Agent / Domain Doc |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `A11Y` | 0 | 3 | 3 | 0 | **6** | Agent G (`qa-security`) / Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`) |
| `CAROUSEL` | 0 | 1 | 0 | 0 | **1** | Agent D (`personal-ux`) / Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`) |
| `CCC` | 0 | 1 | 3 | 0 | **4** | Agent E (`brand-integrations`) / Doc #7 (`BRAND-INTEGRATIONS.md`) |
| `CONFIG` | 0 | 2 | 1 | 0 | **3** | Agent B (`platform-arch`) / Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`) |
| `CONTENT` | 1 | 2 | 2 | 0 | **5** | Agent C (`automation-hub`) / Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`) |
| `DEPLOY` | 0 | 4 | 1 | 0 | **5** | Agent F (`onboarding-ops`) / Doc #9 (`CREATOR-ONBOARDING.md`) |
| `DESIGN` | 0 | 1 | 1 | 0 | **2** | Agent D (`personal-ux`) / Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`) |
| `ELEVATOR` | 0 | 1 | 0 | 0 | **1** | Agent D (`personal-ux`) / Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`) |
| `HQ-MIGRATION` | 0 | 3 | 2 | 0 | **5** | Agent A (`hq-baseline`) / Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`) |
| `HQ-XSITE` | 0 | 1 | 2 | 0 | **3** | Agent E (`brand-integrations`) / Doc #7 (`BRAND-INTEGRATIONS.md`) |
| `INSTAGRAM` | 1 | 1 | 1 | 0 | **3** | Agent E (`brand-integrations`) / Doc #7 (`BRAND-INTEGRATIONS.md`) |
| `LIFECYCLE` | 0 | 2 | 1 | 0 | **3** | Agent C (`automation-hub`) / Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`) |
| `MONITORING` | 0 | 1 | 1 | 0 | **2** | Agent F (`onboarding-ops`) / Doc #9 (`CREATOR-ONBOARDING.md`) |
| `MONOREPO` | 0 | 2 | 4 | 0 | **6** | Agent A (`hq-baseline`) / Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`) |
| `NEWSLETTER` | 0 | 2 | 1 | 0 | **3** | Agent C (`automation-hub`) / Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`) |
| `ONBOARDING` | 0 | 2 | 2 | 0 | **4** | Agent F (`onboarding-ops`) / Doc #9 (`CREATOR-ONBOARDING.md`) |
| `PERF` | 0 | 0 | 3 | 0 | **3** | Agent G (`qa-security`) / Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`) |
| `PERSONAL` | 0 | 6 | 4 | 0 | **10** | Agent D (`personal-ux`) / Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`) |
| `PUBLISHING` | 1 | 1 | 2 | 0 | **4** | Agent C (`automation-hub`) / Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`) |
| `SECURITY` | 4 | 2 | 1 | 0 | **7** | Agent G (`qa-security`) / Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`) |
| `SEO` | 0 | 1 | 1 | 1 | **3** | Agent G (`qa-security`) / Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`) |
| `SHARED` | 1 | 6 | 1 | 0 | **8** | Agent B (`platform-arch`) / Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`) |
| `STM` | 1 | 2 | 1 | 0 | **4** | Agent E (`brand-integrations`) / Doc #7 (`BRAND-INTEGRATIONS.md`) |
| `TEST` | 0 | 2 | 1 | 0 | **3** | Agent G (`qa-security`) / Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`) |
| `YOUTUBE` | 0 | 4 | 2 | 0 | **6** | Agent E (`brand-integrations`) / Doc #7 (`BRAND-INTEGRATIONS.md`) |
| **Total** | **9** | **53** | **41** | **1** | **104** | **All 7 Audit Tracks** |

### 1.3 Findings by Verification Status

| Verification Method / Status Category | Count | % of Total | Notes |
| :--- | :---: | :---: | :--- |
| **Verified Live (HTTP / Production)** | **21** | 20.2% | Confirmed directly against live `beunconventionalhq.com`, `workers.dev`, and `github.io` HTTP responses on 2026-12-23. |
| **Verified via Playwright / axe-core** | **11** | 10.6% | Confirmed via headless Chromium 156 (144 viewport cells + axe-core 4.14.0) and WebKit 27.2 (22 cells). Firefox explicitly UNVERIFIED. |
| **Verified via CI Logs / Local Test Execution** | **7** | 6.7% | Reproduced directly via `gh run view` logs or read-only `node --test` execution. |
| **Confirmed Defect (Code / Git Inspection)** | **60** | 57.7% | Verified directly in source code, git history/diffs, workflow YAML, or filesystem layout. |
| **Confirmed Gap (Code / Config Inspection)** | **4** | 3.8% | Verified missing capability/guardrail compared against target architecture or HQ `30bf5551` baseline. |
| **Confirmed Risk / Constraint** | **1** | 1.0% | Verified external Cloudflare/SaaS state dependency constraining cutover sequencing. |
| **Total** | **104** | **100.0%** | **0 speculative findings; 0 invented analytics or pricing** |

### 1.4 Findings by Target Milestone

| Milestone | P0 | P1 | P2 | P3 | Total | Phase 3 / Handoff Boundary |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Milestone 0: Authoritative HQ Baseline Closure & Branch Reconciliation** | 0 | 4 | 6 | 0 | **10** | Pre-cutover HQ gates (`BeUnconventionalHQ` read-only in Phase 3) + local monorepo branch sync before Phase 3 PRs. |
| **Milestone 1: Shared Package Foundations, `site.config.ts` & Client Isolation** | 0 | 10 | 4 | 0 | **14** | Foundational `@andrew/site-config`, `@andrew/ui` cleanup, `cloudflare.test.mjs` & `ci.yml` fixes (select safe items queued in Phase 3; full rollout in Claude handoff). |
| **Milestone 2: Security Hardening, Preview Kill-Switch, A11y (WCAG 2.2 AA), SEO, Perf & CI E2E** | 4 | 8 | 10 | 1 | **23** | **Primary Phase 3 immediate queue** (security headers, preview `_headers` merge, A11y WCAG 2.2 AA fixes, E2E spec fixes, SEO/perf); secret-gated Turnstile/WebSub secrets remain for Claude + Andrew. |
| **Milestone 3: Content Pipeline Consolidation & Brand Integrations (YouTube, STM, CCC, HQ Cross-Site)** | 4 | 13 | 11 | 0 | **28** | Code-level YouTube/IG/STM/CCC/HQ cross-site fixes queued in Phase 3; live secret-dependent sync activations (`YOUTUBE_API_KEY`, `STM_INSTAGRAM_*`, Resend custom domain) remain for Claude + Andrew. |
| **Milestone 4: Personal Website A2 UX Elevation & Protected Component Fixes** | 0 | 7 | 3 | 0 | **10** | **Primary Phase 3 immediate queue** (approved A2 elevation: `VideoCard`, `ShortsOverlay`, 4K nav/footer polish, bounded Hero Refinement, `"Latest from Andrew"`, `CAROUSEL-001`, `ELEVATOR-001`, `/links/` QR & disclosures). |
| **Milestone 5: Personal Website Production Launch (Independent of HQ Cutover)** | 0 | 2 | 0 | 0 | **2** | Owner-gated Personal Website Production Launch (custom domain DNS, GH Pages retirement). **Explicitly unblocked by M6 HQ cutover.** |
| **Milestone 6: Authoritative HQ Repository Consolidation & Production Ownership Cutover** | 0 | 5 | 3 | 0 | **8** | Owner-gated HQ Repository Consolidation & 4-Worker Atomic Cutover (runs after M0 exits; never blocks M5). |
| **Milestone 7: Multi-Creator Automation Packaging, Onboarding CLI & Fleet Monitoring** | 1 | 4 | 4 | 0 | **9** | Multi-creator automation packaging (`@andrew/automation`), starter overhaul, `pnpm cf provision` / `pnpm site status`, commercial terms. |
| **Milestone 8: Fictional Test Creator Acceptance Suite (`nova-roast-films`)** | - | - | - | - | *(Validates M1-M7)* | End-to-end verification suite (`M8-01`..`M8-10`) validating `CONFIG-*`, `SECURITY-*`, `ONBOARDING-*`, `TEST-*`, and `PUBLISHING-001` before commercial onboarding. |
| **Total** | **9** | **53** | **41** | **1** | **104** | **Zero findings unassigned** |

### 1.5 Findings by Required Owner Input

| Owner Input Requirement | Finding Count | % of Total | Execution Implication |
| :--- | :---: | :---: | :--- |
| **No Owner Input Required (`None`)** | **39** | 37.5% | Immediately actionable in code/tests/CI without waiting on owner credentials or copy sign-off. |
| **Owner Decision, Asset, Copy Approval, or Secret Provisioning Required** | **65** | 62.5% | Consolidated into the actionable **Owner Decisions and Credentials Checklist** in [EXECUTIVE-SUMMARY.md](./EXECUTIVE-SUMMARY.md#5-consolidated-owner-decisions-and-credentials-checklist). Code foundations can ship behind safe defaults while secrets/approvals are pending. |
| **Total** | **104** | **100.0%** | **All 65 owner-gated items mapped cleanly to concrete decisions/secrets** |

---

## 2. Deduplication & Multi-Agent Overlap Consolidation Matrix

Because seven specialist agents audited overlapping platform surfaces from distinct perspectives (Security, Architecture, Automation, Personal UX, Brand Integrations, Onboarding/Ops, and QA), **56 of the 104 findings belong to 19 multi-agent overlap clusters**, while **48 findings are standalone**. Every original ID is preserved below with all 17 mandatory fields so zero evidence, line numbers, or regression criteria are lost; implementers should execute each cluster once under its Primary Anchor ID while satisfying all linked IDs.

| Cluster | Primary Anchor | Cross-Referenced Related IDs | Shared Root Issue & Distinct Slice Scope |
| :---: | :--- | :--- | :--- |
| **C-01** | `SECURITY-003` | `SHARED-004`, `CONTENT-001`, `YOUTUBE-003`, `DEPLOY-004` | Unauthenticated `/api/youtube-webhook` (missing HMAC-SHA1, broken `process.env` lookup, missing `cloudflare.secrets`, unchecked `renew-websub.yml`, dispatch source filtering) |
| **C-02** | `SECURITY-002` | `CCC-001`, `MONITORING-002` | Unprotected `/api/contact` mail relay (missing Turnstile/rate-limit, raw Resend error leak, Resend custom domain verification, `CccInquiryModal` button copy, `verify` health probe) |
| **C-03** | `SECURITY-004` | `NEWSLETTER-003`, `MONOREPO-005` | Cloudflare Preview Environment Hazard (shared production secrets/KV, `KIT_SYNC_SIGNUPS` in previews, dashboard version-promotion hazard, duplicate `/*` `_headers` collision) |
| **C-04** | `PERSONAL-001` | `SEO-001`, `PERSONAL-003` | Dual production origins (`github.io` vs `workers.dev`) splitting canonical SEO indexing and leaking GitHub Pages URLs into `/links/` QR codes |
| **C-05** | `TEST-001` | `PERSONAL-002`, `YOUTUBE-006`, `DEPLOY-003` | Continuous `Deploy to GitHub Pages` CI failures on every content sync (`e2e/hero.spec.ts:29` internal `/writing/` URLs + `build-navigation.spec.ts` hardcoded count + non-gating E2E) |
| **C-06** | `DEPLOY-001` | `TEST-002` | Broken `scripts/cloudflare.test.mjs` (2/15 failing) due to hardcoded 3-site array omitting `venomslab` (needs HQ `4bdebf49` dynamic discovery) |
| **C-07** | `SECURITY-007` | `SHARED-001`, `SHARED-002`, `SHARED-003`, `CONFIG-002` | Multi-creator brand leakage in shared packages (`CommandPalette` HQ `logo-mark.webp`, `PhotoElevator` CCC defaults, `BrandAccordion` brand IDs, 14 Venomslab components in `@andrew/ui`, hardcoded `WORKERS_SUBDOMAIN`/emails/relay) |
| **C-08** | `YOUTUBE-002` | `CONTENT-003`, `YOUTUBE-001`, `YOUTUBE-004` | Personal YouTube sync gaps (15-item Atom-only window, zero deleted/private pruning, missing Shorts/API v3 classification, `videos.json` vs `social-latest.json` split, missing ETag `?v=<hex>` thumbnail versioning) |
| **C-09** | `INSTAGRAM-001` | `INSTAGRAM-002`, `INSTAGRAM-003`, `CONTENT-002`, `CONTENT-004`, `SECURITY-005`, `MONITORING-001` | Multi-account Instagram isolation, daily CDN signature-churn commits, carousel slide flattening, `sync-instagram.yml` missing `content-sync-push` concurrency/rebase, workflow least-privilege `permissions:` & token refresh |
| **C-10** | `STM-002` | `STM-001`, `PERSONAL-010`, `STM-003` | Sip the Magic readiness (unconfirmed `@sipthemagic` Instagram handle/credentials, missing 4 starter assets, unlisted `noindex` gate, optional `PhotoElevator` date/carousel/permalink props) |
| **C-11** | `CAROUSEL-001` | `A11Y-006`, `DESIGN-001`, `DESIGN-002`, `SHARED-008`, `YOUTUBE-005` | Personal UX & A2 elevation (`BrandAccordion` zoomed CCC headline truncation, bounded Hero Refinement & mobile tagline clip, 4K nav/footer polish, `@andrew/ui` `VideoCard`/`ShortsOverlay` + compact YouTube tile row, 13-route `region` landmark) |
| **C-12** | `PERSONAL-005` | `SECURITY-006` | Outdated `/privacy/` static-only claims contradicting live Resend `/api/contact` on Cloudflare + publicly exposed `/kit/` showroom |
| **C-13** | `PERSONAL-004` | `HQ-XSITE-003` | Stale `/brands/be-unconventional-hq/` Press CTA pointing to `/collaborations` (`301` -> `/press`) plus personal Substack bleed on HQ platform card |
| **C-14** | `MONOREPO-006` | `PERSONAL-007` | Local `hey-this-is-andrew` `main` divergence (`7f9b5919` `[ahead 6, behind 52]` vs `origin/main` `32671c8`, behind live `ae0a27b8`) leaving production `social-latest.json` 22 days stale |
| **C-15** | `LIFECYCLE-001` | `DEPLOY-005` | Monorepo `cloudflare.yml` missing HQ `4d4b63db` DST-safe timezone-aware dual-cron midnight rebuilds and `<meta name="build-date-local">` |
| **C-16** | `SHARED-007` | `MONOREPO-004` | Astro `7.5.3` / `@astrojs/cloudflare` `14.4.11` (v14 pin) alignment across monorepo while keeping React/Tailwind/Sanity strictly out of simple sites |
| **C-17** | `SEO-002` | `PERSONAL-006` | Missing `noindex` on `/404` and `/press/`, relative canonical on `/press/`, and `/build/` redirect stub included in `sitemap-0.xml` |
| **C-18** | `SHARED-006` | `SEO-003` | Duplicate `<meta name="viewport">` on `netta-henna-and-feathered-soul`, dead `SiteSearch.astro`, and 372-char `/work-with-me/` meta description |
| **C-19** | `HQ-MIGRATION-001` | `LIFECYCLE-002` | Uncommitted `feat/newsletter-banner` WIP (`HomeSpotlightBar.astro`, `articles.json`, `yt-vb4YjO1vWw8.webp`) on `BeUnconventionalHQ` `30bf5551` & lifecycle module extraction prep |

---

## 3. Priority P0 Findings (Critical Security, Safety & Isolation Blockers) (9 Findings)

### CONTENT-001
> **Target Milestone:** `M3` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-01` (Related to primary `SECURITY-003`; cross-references `SECURITY-003`, `SHARED-004`, `YOUTUBE-003`, `DEPLOY-004`)

- **ID:** CONTENT-001
- **Priority:** P0
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts:12-63` accepts any unauthenticated `POST` request without checking `x-hub-signature` or `WEBSUB_SECRET`, reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `cloudflare:workers` `env`, ignores XML body contents (`await request.text()` discarded), and returns `200 OK` even when GitHub dispatch fails. Contrast with `BeUnconventionalHQ/src/pages/api/youtube-webhook.ts:22-98` (live on `30bf5551`), which verifies HMAC-SHA1 via `crypto.subtle.verify`, validates `<yt:videoId>` / `<at:deleted-entry`, and returns `500` on dispatch errors.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `.github/workflows/renew-websub.yml`
- **Affected Routes:** `/api/youtube-webhook`
- **Existing Behavior:** Any external caller can `POST /api/youtube-webhook` with an arbitrary body and trigger `repository_dispatch` (`content-published`) if `GITHUB_DISPATCH_TOKEN` is populated; conversely, under Cloudflare Workers runtime where secrets live on `cloudflare:workers` `env` rather than `process.env`, legitimate YouTube WebSub pings silently no-op and return `200`. `renew-websub.yml:35-38` logs only a warning instead of failing when the hub rejects renewal.
- **Expected Behavior:** `POST /api/youtube-webhook` verifies `x-hub-signature` (`sha1=<40-hex>`) using constant-time `crypto.subtle.verify('HMAC', SHA-1)` against `env.WEBSUB_SECRET` from `cloudflare:workers`, filters payloads for `<yt:videoId>` or `<at:deleted-entry`, returns `403` on missing/invalid signatures and `500` on GitHub API failures (enabling hub retry), and `GET` returns `400` unless `hub.mode` and `hub.challenge` are valid. `renew-websub.yml` exits non-zero (`--fail-with-body`) on subscription failure.
- **Root Cause:** Initial monorepo webhook scaffold omitted HQ's `SECURITY-008` constant-time HMAC verification (`33e072e3`, merged in PR #322) and Workers runtime `env` binding pattern.
- **Recommended Solution:** Extract a shared, parameterized WebSub handler factory into `@andrew/content-pipeline` (taking `repo`, `workflowOrDispatch`, `sourceTag`) using HQ's constant-time `crypto.subtle.verify` implementation, wire `cloudflare:workers` `env` in `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, and update `.github/workflows/renew-websub.yml` to use `curl --fail-with-body --retry 3`.
- **Dependencies:** `@andrew/content-pipeline`, `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` Worker secrets.
- **Migration Risks:** Low; adding strict HMAC verification requires confirming `WEBSUB_SECRET` in GitHub Actions (`renew-websub.yml`) matches the Cloudflare Worker secret before enabling, or valid YouTube pings will receive `403`.
- **Acceptance Criteria:** Unsigned or wrongly signed `POST /api/youtube-webhook` returns `403`; validly signed payload without `<yt:videoId>` returns `200` without calling GitHub; validly signed payload with `<yt:videoId>` triggers targeted GitHub dispatch; GitHub non-2xx returns `500`; `renew-websub.yml` fails red on HTTP 4xx/5xx.
- **Required Regression Tests:** Unit test covering missing signature (`403`), bad signature (`403`), valid HMAC-SHA1 with non-video XML (`200`, zero dispatch), valid HMAC-SHA1 with `<yt:videoId>` (`200`, dispatch called), valid HMAC-SHA1 with GitHub 502 (`500`), and `GET` challenge handshake (`200` / `400`).
- **Required Owner Input:** Confirm `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` are provisioned on the `hey-this-is-andrew` Cloudflare Worker and GitHub repo secrets.

---

### INSTAGRAM-001
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-09` (Primary Anchor; cross-references `INSTAGRAM-002`, `INSTAGRAM-003`, `CONTENT-002`, `CONTENT-004`, `SECURITY-005`, `MONITORING-001`)

- **ID:** `INSTAGRAM-001`
- **Priority:** `P0`
- **Verification Status:** `Verified (code + workflow inspection)`
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` lines 33-44 hardcode `FEED = src/data/instagram-feed.json`, `OUT_DIR = src/assets/instagram`, `REEL_DIR = public/reels`, and `process.env.CCC_INSTAGRAM_ACCESS_TOKEN`. `.github/workflows/sync-instagram.yml` lines 38-40 pass only `CCC_INSTAGRAM_*`. `.github/workflows/refresh-token.yml` lines 24-26 and `scripts/refresh-instagram-token.mjs` lines 22-25 handle only `CCC_INSTAGRAM_ACCESS_TOKEN` and `HEY_INSTAGRAM_ACCESS_TOKEN`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `sites/hey-this-is-andrew/scripts/refresh-instagram-token.mjs`, `.github/workflows/sync-instagram.yml`, `.github/workflows/refresh-token.yml`
- **Affected Routes:** `/`, `/brands/sip-the-magic/`
- **Existing Behavior:** Instagram ingestion and token refresh cannot support multiple independent brand accounts; adding STM without refactoring risks cross-brand media or credential contamination.
- **Expected Behavior:** Profile-driven Instagram sync (`--profile ccc` and `--profile stm`) enforces strict isolation of secrets, JSON snapshots, asset directories, Reel directories, and loader modules, with `refresh-instagram-token.mjs` monitoring every active account token.
- **Root Cause:** Script and workflows were originally built exclusively for Capture Create Caffeinate's "Shot on the Job" feed.
- **Recommended Solution:** Parameterize `sync-instagram.mjs` (or extract to `packages/content-pipeline/src/instagram/sync.ts`) by profile config (`ccc` vs `stm`), update `sync-instagram.yml` to run each configured profile independently (skipping profiles whose token secret is unset) inside shared concurrency group `content-sync-push`, and add optional `STM_INSTAGRAM_ACCESS_TOKEN` to `refresh-instagram-token.mjs` and `refresh-token.yml`.
- **Dependencies:** `STM-002` for enabling STM secrets.
- **Migration Risks:** Medium; misconfigured profile paths could overwrite CCC's existing `src/assets/instagram/` files. Mitigate with explicit path assertions and dry-run default.
- **Acceptance Criteria:** Running `--profile ccc` touches only CCC paths and reads only `CCC_INSTAGRAM_*`; running `--profile stm` touches only STM paths, reads only `STM_INSTAGRAM_*`, and no-ops safely when STM secrets are absent.
- **Required Regression Tests:** Unit test asserting strict path/env isolation between `ccc` and `stm` profiles, zero fallback from `stm` to `ccc` token, and token refresh script handling of missing optional `STM_INSTAGRAM_ACCESS_TOKEN`.
- **Required Owner Input:** Provide `STM_INSTAGRAM_ACCESS_TOKEN` and `STM_INSTAGRAM_USER_ID` when ready to activate the `stm` profile.

---

### PUBLISHING-001
> **Target Milestone:** `M7` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** PUBLISHING-001
- **Priority:** P0
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/scripts/automation-portability.md:1-22` (last touched in `cbfd882c`, Nov 2026) claims cloning `social-blast-worker/` and `dispatch-kit-worker/` only requires changing 9 table rows and setting `BLUESKY_*`, `THREADS_*`, `FB_*`, and `KIT_API_KEY`. Line-by-line inspection at `30bf5551` proves: (1) `social-blast-worker/wrangler.jsonc:24` has `"LIVE_PLATFORMS": "bluesky,threads,facebook,instagram,x,substack,linkedin"` (switched on in `16bc5aeb`) and `dispatch-kit-worker/wrangler.jsonc:18` has `"CREATE_DRAFTS": "true"`; (2) `social-blast-worker/worker.mjs:20,42` and `report.mjs:9` import `../src/lib/automation-auth.mjs` and `../src/lib/automation-email.mjs` and hardcode `env.HQ_SITE`; (3) `dispatch-kit-worker/kit-draft.mjs:25-26` imports `../src/lib/issue-week.ts` and `../src/lib/dispatch-fyc.ts`; (4) `automation-portability.md` omits Instagram (`IG_*`), Buffer (`BUFFER_*`), `LAYOUT`, `PERSONALIZE`, `NEWSLETTER_TIMEZONE`, PR #327's `story-type.ts` + `paused` templates + v4 Instagram cards (`INSTAGRAM_CARD_DESIGN = 4`), and the expanded `/dispatch.json` contract (`featuredHtml`, `latestHtml`, `workTitle`, `instagramImageUrl`, `noSocial`, `upcomingEvent`, `fyc`).
- **Relevant Repository:** `BeUnconventionalHQ` (and target `hey-this-is-andrew` monorepo)
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15` (drift accumulated across `803438d3`..`30bf5551`)
- **Affected Files:** `BeUnconventionalHQ/scripts/automation-portability.md`, `BeUnconventionalHQ/social-blast-worker/{worker.mjs,copy-engine.mjs,report.mjs,templates.json,wrangler.jsonc}`, `BeUnconventionalHQ/dispatch-kit-worker/{worker.mjs,kit-draft.mjs,wrangler.jsonc}`
- **Affected Routes:** `POST /blast`, `POST /draft`, `/dispatch.json`
- **Existing Behavior:** Following `automation-portability.md` verbatim to onboard a second creator either fails Wrangler bundling (missing relative `../src/lib/*` imports), fails at runtime (broken `env.HQ_SITE` binding or missing `/dispatch.json` box fields), or dangerously deploys with `LIVE_PLATFORMS` and `CREATE_DRAFTS` already enabled.
- **Expected Behavior:** Shared Worker engine lives in an installable workspace package (`@andrew/automation-engine`) with zero relative `../src/lib/` escapes and generic `env.SITE_WORKER` binding; every scaffolded creator Worker defaults strictly to `"LIVE_PLATFORMS": ""`, `"CREATE_DRAFTS": "false"`, and `"approved": false` templates; portability guide/CLI matches all 12 Mandatory Publishing Safeguards.
- **Root Cause:** Rapid HQ feature additions across PRs #314-#327 (Instagram v4 cards, Buffer channels, LinkedIn copy sharing, channel-original opt-out, FYC module, ISO week numbering, unified `story-type.ts`, `paused` templates) evolved the Workers after `automation-portability.md` was written in `#296`.
- **Recommended Solution:** Extract `blast.mjs`, `copy-engine.mjs` (including `paused` and repeat fallback), `platforms.mjs`, `report.mjs`, `kit-draft.mjs`, `automation-auth.mjs`, and `automation-email.mjs` into `@andrew/automation-engine`; scaffold per-creator Worker wrappers with safe-by-default flags and explicit config validation on startup.
- **Dependencies:** Monorepo consolidation of HQ, creator configuration contract (`ARCHITECTURE-TARGET.md`).
- **Migration Risks:** High if HQ's live Worker is replaced carelessly: must preserve HQ's `BlastState` Durable Object class name (`BlastState`), object name (`social-blast-v1`), and Worker name (`hq-social-blast`) during extraction so zero dedup state is lost.
- **Acceptance Criteria:** New creator Worker scaffold compiles cleanly with zero external relative imports, boots with `LIVE_PLATFORMS=""` and `CREATE_DRAFTS="false"`, passes all 12 publishing safeguard tests, and rejects unapproved templates on live runs.
- **Required Regression Tests:** Port and extend `BeUnconventionalHQ/scripts/social-blast.test.mjs` and `scripts/dispatch-kit.test.mjs` into `@andrew/automation-engine` plus a scaffold safety test asserting default `LIVE_PLATFORMS === ""`, `CREATE_DRAFTS === "false"`, and zero `approved: true` starter templates.
- **Required Owner Input:** Confirm whether `hey-this-is-andrew` personal site wants social-blast enabled at all (default recommendation: keep disabled / dry-run only until explicitly requested).

---

### SECURITY-001
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### SECURITY-002
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-02` (Primary Anchor; cross-references `CCC-001`, `MONITORING-002`)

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

### SECURITY-003
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-01` (Primary Anchor; cross-references `SHARED-004`, `CONTENT-001`, `YOUTUBE-003`, `DEPLOY-004`)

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

### SECURITY-004
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-03` (Primary Anchor; cross-references `NEWSLETTER-003`, `MONOREPO-005`)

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

### SHARED-004
> **Target Milestone:** `M3` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-01` (Related to primary `SECURITY-003`; cross-references `SECURITY-003`, `CONTENT-001`, `YOUTUBE-003`, `DEPLOY-004`)

- **ID:** `SHARED-004`
- **Priority:** `P0`
- **Verification Status:** Verified (direct side-by-side inspection of `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` vs `BeUnconventionalHQ/src/pages/api/youtube-webhook.ts`)
- **Evidence:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` lines 29-52 accept any unauthenticated `POST` without validating `x-hub-signature`, read `process.env?.GITHUB_DISPATCH_TOKEN` (unavailable in Cloudflare Workers runtime in Astro 6/7, whereas `src/pages/api/contact.ts` uses `astro:env/server` and HQ uses `cloudflare:workers`), and hardcode `https://api.github.com/repos/heythisisandrew/hey-this-is-andrew/dispatches`. By contrast, `BeUnconventionalHQ/src/pages/api/youtube-webhook.ts` lines 22-58 use `cloudflare:workers` `env` and constant-time `crypto.subtle.verify('HMAC', ...)` on `x-hub-signature` (SHA-1).
- **Relevant Repository:** `hey-this-is-andrew` (reference implementation in `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `sites/hey-this-is-andrew/package.json` (`cloudflare.secrets` omits `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN`)
- **Affected Routes:** `GET /api/youtube-webhook`, `POST /api/youtube-webhook` on `hey-this-is-andrew` Cloudflare Worker
- **Existing Behavior:** Any external caller can trigger unverified `POST /api/youtube-webhook` requests; simultaneously, because `process.env?.GITHUB_DISPATCH_TOKEN` does not read Cloudflare Worker bindings and neither `WEBSUB_SECRET` nor `GITHUB_DISPATCH_TOKEN` is declared in `cloudflare.secrets`, real YouTube WebSub notifications cannot dispatch GitHub Actions syncs on Cloudflare.
- **Expected Behavior:** A shared `@andrew/automation/server/youtube-webhook` handler reads secrets from `cloudflare:workers` / `astro:env/server`, verifies `x-hub-signature` (`sha1=<40-hex>`) using constant-time `crypto.subtle.verify`, rejects unsigned/invalid requests with `403`, and dispatches to the configured `githubRepo` from `CreatorSiteConfigV1`.
- **Root Cause:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` was written as a minimal stub rather than extracted from HQ's hardened WebSub handler (`SECURITY-008`).
- **Recommended Solution:** Extract HQ's hardened `youtube-webhook.ts` into `@andrew/automation/server/youtube-webhook`, parameterize the target GitHub repo and workflow/event type via config, declare `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` in `site.config.ts` `secretRefs` / `cloudflare.secrets`, and replace HTIA's route with a thin adapter calling the shared handler.
- **Dependencies:** `@andrew/automation` package extraction (`ARCHITECTURE-TARGET.md` Section 1.1) and GitHub/Cloudflare secret provisioning (`WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`)
- **Migration Risks:** Medium; requires matching `WEBSUB_SECRET` between `.github/workflows/renew-websub.yml` and the Cloudflare Worker secret before enabling real-time WebSub triggers.
- **Acceptance Criteria:** (1) `POST /api/youtube-webhook` without `x-hub-signature` returns `403`; (2) `POST` with forged signature returns `403`; (3) `POST` with valid HMAC-SHA1 signature reads `GITHUB_DISPATCH_TOKEN` from Worker bindings and triggers `repository_dispatch` (with `workflow_dispatch` fallback per HQ's `automation-gateway.ts`).
- **Required Regression Tests:** Automated unit test suite covering missing secret (`500`), missing signature (`403`), invalid signature (`403`), valid HMAC-SHA1 dispatch (`200`), and `GET hub.mode=subscribe` challenge echo (`200`).
- **Required Owner Input:** Provision `WEBSUB_SECRET` and a least-privilege `GITHUB_DISPATCH_TOKEN` in GitHub Actions secrets for `hey-this-is-andrew`.

---

### STM-002
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-10` (Primary Anchor; cross-references `STM-001`, `PERSONAL-010`, `STM-003`)

- **ID:** `STM-002`
- **Priority:** `P0`
- **Verification Status:** `Verified (repo-wide grep across all branches, configs, workflows, docs)`
- **Evidence:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro` line 87 lists `{ label: 'Instagram', href: 'https://www.instagram.com/sipthemagic/' }`, but repo-wide `git grep` across all branches and `.github/workflows/` confirms zero `STM_INSTAGRAM_ACCESS_TOKEN`, zero `STM_INSTAGRAM_USER_ID`, and zero Meta Graph API confirmation that `@sipthemagic` is an active, authorized Instagram Professional (Business/Creator) account.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro`, `.github/workflows/sync-instagram.yml`, `.github/workflows/refresh-token.yml`
- **Affected Routes:** `/brands/sip-the-magic/`
- **Existing Behavior:** No verified Meta Graph API account ID or token exists for Sip the Magic; `@sipthemagic` appears only as an unverified static link in an unlisted draft page.
- **Expected Behavior:** Automated STM Instagram ingestion uses an owner-confirmed Professional (Business/Creator) Instagram account handle, verified numeric `STM_INSTAGRAM_USER_ID`, and dedicated `STM_INSTAGRAM_ACCESS_TOKEN` secret with `instagram_business_basic` scope, never guessing a handle or falling back to CCC credentials.
- **Root Cause:** Sip the Magic Instagram API onboarding has not been completed in Meta Developer Dashboard or GitHub Actions secrets.
- **Recommended Solution:** Block activation of live STM Instagram sync on explicit owner confirmation of the live handle/account type and provisioning of `STM_INSTAGRAM_ACCESS_TOKEN` + `STM_INSTAGRAM_USER_ID` repository secrets; ensure `--profile stm` exits cleanly (no-op) when secrets are absent.
- **Dependencies:** `INSTAGRAM-001` (multi-account isolated sync script).
- **Migration Risks:** High if guessed or misconfigured: pointing STM sync at the wrong handle or defaulting to `CCC_INSTAGRAM_ACCESS_TOKEN` would contaminate Sip the Magic with Capture Create Caffeinate bar/restaurant photos.
- **Acceptance Criteria:** STM sync verifies token identity against expected `STM_INSTAGRAM_USER_ID`, skips cleanly when `STM_INSTAGRAM_ACCESS_TOKEN` is unset, and fails closed if credentials match CCC.
- **Required Regression Tests:** Unit test asserting `--profile stm` with only `CCC_INSTAGRAM_ACCESS_TOKEN` set performs zero API calls and writes zero files.
- **Required Owner Input:** Andrew must confirm whether `@sipthemagic` is the live Instagram Professional (Creator/Business) account, generate a long-lived `instagram_business_basic` token, and add `STM_INSTAGRAM_ACCESS_TOKEN` and `STM_INSTAGRAM_USER_ID` to GitHub repository secrets.

---

## 4. Priority P1 Findings (High-Impact Functional, A11y, SEO, Brand & CI Defects) (53 Findings)

### A11Y-001
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### A11Y-002
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### A11Y-003
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### CAROUSEL-001
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-11` (Primary Anchor; cross-references `A11Y-006`, `DESIGN-001`, `DESIGN-002`, `SHARED-008`, `YOUTUBE-005`)

- **ID:** CAROUSEL-001
- **Priority:** P1
- **Verification Status:** Verified via Playwright Baseline Screenshot (`bacc-expanded-desktop-1440.png`)
- **Evidence:** In `docs/audits/creator-platform/evidence/personal-site/bacc-switched-ccc-desktop-1440.png` (resting open panel), Capture Create Caffeinate's headline renders completely on 2 lines: `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR"`. When clicked to expand into fullscreen brand view (`bacc-expanded-desktop-1440.png`), the headline scales larger inside `.bacc-caption` / `.bacc-content` and hits a 3-line clamp, truncating to **`"CONTENT THAT BRINGS PEOPLE THROUGH YOUR..."`** and cutting off the word `"DOOR"`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/BrandAccordion.astro`
- **Affected Routes:** `/` (`#directory` fullscreen brand view)
- **Existing Behavior:** Clicking into the expanded fullscreen view for Capture Create Caffeinate cuts off the final word of its primary headline with an ellipsis at `1440x900`.
- **Expected Behavior:** The complete headline `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR"` renders unclipped in both resting open-panel mode and click-to-expand fullscreen brand view across desktop and mobile viewports, without breaking the camera dolly or button alignment.
- **Root Cause:** `.bacc-headline` in fullscreen fill view applies a narrower `max-width` or larger font-size combined with `-webkit-line-clamp: 3` / `overflow: hidden`.
- **Recommended Solution:** In `packages/ui/src/BrandAccordion.astro`, widen `.bacc-caption .bacc-headline` `max-width` (or remove `-webkit-line-clamp` / reduce upper clamp font-size slightly inside `.bacc-viewport.is-zoomed`) while preserving all switching, hover-peek, active-edge, and camera-dolly animations.
- **Dependencies:** None.
- **Migration Risks:** Must verify that un-clamping does not push `.bacc-actions` below the viewport edge on short laptop/tablet screens (`1280x720`, `1024x768`).
- **Acceptance Criteria:** Playwright verifies `el.scrollHeight <= el.clientHeight` and zero text truncation on `.bacc-headline` for BE, CCC, and STM in both resting open state and expanded fullscreen view at `390px`, `1024px`, `1440px`, and `1920px`.
- **Required Regression Tests:** Add fullscreen brand-view headline overflow assertion to Playwright `BrandAccordion` regression suite.
- **Required Owner Input:** None.

---

### CCC-001
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-02` (Related to primary `SECURITY-002`; cross-references `SECURITY-002`, `MONITORING-002`)

- **ID:** `CCC-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (code + live HTTP GET on Cloudflare and GitHub Pages)`
- **Evidence:** Live `GET https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/contact` returns `{"status":"ok","configured":true,...}` while `GET https://heythisisandrew.github.io/hey-this-is-andrew/api/contact` returns `{"error":"not_configured","configured":false,...}`. `sites/hey-this-is-andrew/src/pages/api/contact.ts` line 78 strictly routes `capturecreatecaffeinate@gmail.com`, but line 108 falls back to `HEY_THISISANDREW <onboarding@resend.dev>` if `RESEND_FROM_EMAIL` is unset (Resend sandbox restricts recipients to the account owner's email). Meanwhile, `sites/hey-this-is-andrew/src/components/ccc/CccInquiryModal.astro` line 104 always labels the submit button `"Open email draft"` even on Cloudflare where `/api/contact` sends via Resend.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` / `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `sites/hey-this-is-andrew/src/components/ccc/CccInquiryModal.astro`, `.github/workflows/cloudflare.yml`
- **Affected Routes:** `/ccc/`, `/api/contact`
- **Existing Behavior:** On Cloudflare Workers, CCC inquiry submissions POST to `/api/contact` targeting `capturecreatecaffeinate@gmail.com` while the button says `"Open email draft"`; if `RESEND_FROM_EMAIL` is unset or on an unverified Resend domain, Resend rejects delivery to `capturecreatecaffeinate@gmail.com` with 403/502, forcing fallback to `mailto:`.
- **Expected Behavior:** Cloudflare Worker sends from a verified custom domain (`RESEND_FROM_EMAIL`) so CCC inquiries reliably arrive at `capturecreatecaffeinate@gmail.com`, `/api/contact` health check reports whether a verified custom sender is configured (without leaking secrets), and `CccInquiryModal` labels the button accurately (`Send inquiry` when API active, `Open email draft` on static hosts).
- **Root Cause:** `CccInquiryModal` copy was changed for GitHub Pages static-only compliance (`CCC-07` in `docs/ccc-regression-report.md`), and `contact.ts` kept the Resend onboarding sandbox default.
- **Recommended Solution:** Verify/set `RESEND_FROM_EMAIL` to a verified custom domain in GitHub Actions secrets and Cloudflare Worker, add non-sensitive `senderMode: 'custom_domain' | 'sandbox'` boolean/enum to `GET /api/contact` (never printing the address/key), and hydrate `CccInquiryModal`'s submit button label based on `GET /api/contact` capability.
- **Dependencies:** Owner verification of a custom sending domain in Resend.
- **Migration Risks:** Low; fallback to `mailto:` + Copy composed text remains intact whenever `/api/contact` returns an error or runs on GitHub Pages.
- **Acceptance Criteria:** `GET /api/contact` on Cloudflare confirms custom sender configured; controlled owner-approved test inquiry delivers to `capturecreatecaffeinate@gmail.com` (and non-CCC inquiry delivers only to `heythisisandrewb@gmail.com`); submit button copy matches actual transport on both Cloudflare and GitHub Pages.
- **Required Regression Tests:** Unit test for `contact.ts` routing (`capturecreatecaffeinate@gmail.com` vs default `heythisisandrewb@gmail.com`, rejection of arbitrary third-party `recipient` strings); Playwright test verifying modal success path (mocked 200) and static fallback path (mocked `not_configured`).
- **Required Owner Input:** Confirm whether `RESEND_FROM_EMAIL` is set to a verified custom domain in Resend (e.g., `heythisisandrew.com` or `beunconventionalhq.com`) and verify DNS SPF/DKIM records in Resend dashboard.

---

### CONFIG-001
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`))

- **ID:** `CONFIG-001`
- **Priority:** `P1`
- **Verification Status:** Verified (direct inspection of `templates/site-starter`, all 5 `sites/*`, `scripts/cloudflare.mjs`, and `BeUnconventionalHQ/{wrangler.jsonc,astro.config.mjs}`)
- **Evidence:** Site configuration is fragmented across five unvalidated, inconsistent files per site: `package.json` (`cloudflare.worker`, `routes`, `secrets`, `siteUrl`), `astro.config.mjs` (redirects, base path, adapter), `wrangler.jsonc` (worker name, `html_handling`, `vars`, KV/rate-limit bindings), `local-cms.config.mjs` (collections, `imageHost`), and site-specific `src/data/site.ts` or `src/data/site.json` (which differs in shape across `site-starter`, `hey-this-is-andrew`, `netta`, `venomslab`, and `reelay`). No shared Zod schema validates site config or rejects embedded secret tokens.
- **Relevant Repository:** `hey-this-is-andrew` and `BeUnconventionalHQ`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ)
- **Affected Files:** `templates/site-starter/src/data/site.ts`, `sites/hey-this-is-andrew/src/data/site.json`, `sites/netta-henna-and-feathered-soul/src/data/site.ts`, `sites/venomslab/src/data/site.ts`, `sites/reelay/src/data/site.ts`, `scripts/cloudflare.mjs`, `scripts/new-site.mjs`
- **Affected Routes:** All sites and CLI onboarding/deploy workflows (`pnpm new-site`, `pnpm cf`)
- **Existing Behavior:** Onboarding a new creator requires hand-editing 5+ disparate files with no schema validation, no automated check preventing secrets from entering public config, and no standard way to toggle opt-in modules (`articles`, `videos`, `newsletter`, `publishing`, `contact`).
- **Expected Behavior:** A lightweight `@andrew/site-config` package exports `CreatorSiteConfigV1Schema` (defined in `ARCHITECTURE-TARGET.md` Section 2.2), validating identity, logos, typography, theme, opt-in modules, social profiles, domain, contact routing, content sources, publishing guardrails (OFF by default), brand voice/banned words, newsletter, CMS mode, analytics, and deployment settings while explicitly rejecting secret token patterns in public config.
- **Root Cause:** The monorepo evolved organically from two hand-crafted sites without an explicit schema contract governing new client sites.
- **Recommended Solution:** Create `packages/site-config` using `astro/zod` (zero heavy dependencies), add `site.config.ts` to `templates/site-starter` and `sites/hey-this-is-andrew` first, and have `scripts/cloudflare.mjs` and `scripts/new-site.mjs` validate `site.config.ts` automatically.
- **Dependencies:** None (foundational package for Phase 3+)
- **Migration Risks:** Low when rolled out incrementally (existing `package.json` `cloudflare` blocks remain supported as fallback until each site adopts `site.config.ts`).
- **Acceptance Criteria:** (1) `CreatorSiteConfigV1Schema` validates valid configs and fails loudly on missing required fields, incompatible combinations (e.g., `contact.mode="resend-api"` without `ssrAdapter: true`), or embedded secret patterns (`re_*`, `ghp_*`, `EAAG*`, `AIza*`); (2) `templates/site-starter` ships with a valid `site.config.ts`.
- **Required Regression Tests:** Comprehensive unit test suite `packages/site-config/scripts/schema.test.mjs` testing valid minimal/full configs, secret-pattern rejection, cross-field `.superRefine()` rules, and fictional creator onboarding fixture.
- **Required Owner Input:** Confirm whether `schemaVersion: 1` should enforce `avoidEmDashes: true` as the platform-wide default for all new creator sites.

---

### CONFIG-002
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-07` (Related to primary `SECURITY-007`; cross-references `SECURITY-007`, `SHARED-001`, `SHARED-002`, `SHARED-003`)

- **ID:** `CONFIG-002`
- **Priority:** `P1`
- **Verification Status:** Verified (direct grep & file reads across `scripts/`, `packages/`, `sites/hey-this-is-andrew/`, and `BeUnconventionalHQ/`)
- **Evidence:** Verified hardcoded creator/domain/account literals in shared or reusable modules:
  1. `scripts/cloudflare.mjs:51`: `export const WORKERS_SUBDOMAIN = 'heythisisandrewb';` and `scripts/new-site.mjs:67-68` hardcoding `heythisisandrewb.workers.dev`.
  2. `packages/content-pipeline/worker/substack-relay.mjs:9-11`: `PUBLICATIONS = { thisiscoffeetalk: 'https://thisiscoffeetalk.substack.com' }` and `wrangler.jsonc:2` (`"name": "andrew-substack-relay"`).
  3. `sites/hey-this-is-andrew/src/pages/api/contact.ts:4-5,108`: hardcoded `CCC_EMAIL = 'capturecreatecaffeinate@gmail.com'`, `DEFAULT_EMAIL = 'heythisisandrewb@gmail.com'`, and `'HEY_THISISANDREW <onboarding@resend.dev>'`.
  4. `BeUnconventionalHQ/src/lib/newsletter-prefs.ts:24`: hardcoded `LINK_FROM = 'noreply@beunconventionalhq.com'`, and `BeUnconventionalHQ/src/lib/dispatch-topics.ts:20,23`: hardcoded `['film','tv','games','events']` & `SANITY_PROJECT` (`38nhxsib`).
  5. `BeUnconventionalHQ/src/lib/automation-notifications.mjs:11-13` & `automation-gateway.ts:22,30,43,64,76`: hardcoded `beunconventionalhq.substack.com`, `HeyThisIsAndrew/BeUnconventionalHQ`, and `andrew@beunconventionalhq.com`.
- **Relevant Repository:** `hey-this-is-andrew` and `BeUnconventionalHQ`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ)
- **Affected Files:** `scripts/cloudflare.mjs`, `scripts/new-site.mjs`, `packages/content-pipeline/worker/{substack-relay.mjs,wrangler.jsonc}`, `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `BeUnconventionalHQ/src/lib/{newsletter-prefs.ts,dispatch-topics.ts,automation-notifications.mjs,automation-gateway.ts,sanity-project.ts}`
- **Affected Routes:** All deploy scripts, Substack relay (`/posts/:handle`), `/api/contact`, `/newsletter`, `/api/automation`
- **Existing Behavior:** Deploying a client site to a client's own Cloudflare account or reusing the Substack relay, contact API, or newsletter/automation gateway requires editing shared source code rather than changing site configuration.
- **Expected Behavior:** Zero hardcoded creator names, personal Gmail addresses, Cloudflare subdomains, Substack handles, Sanity project IDs, or GitHub repo slugs exist inside `packages/*` or root `scripts/*`; all values flow from `CreatorSiteConfigV1`, root `platform.config.json`, or Wrangler `vars`.
- **Root Cause:** Shared scripts and workers were originally written for Andrew's personal Cloudflare account and two flagship brands before multi-creator onboarding was scoped.
- **Recommended Solution:** Read `workersSubdomain` from `site.config.ts` (falling back to root `platform.config.json` or `CF_WORKERS_SUBDOMAIN` env var), load Substack relay `PUBLICATIONS` from Wrangler `vars.PUBLICATIONS_JSON`, extract config-driven `@andrew/automation/server/contact` accepting `CreatorSiteConfigV1.contact.routes`, and parameterize `LINK_FROM`, `topics`, `githubRepo`, and `alertEmail` when extracting HQ's automation modules.
- **Dependencies:** `CONFIG-001` (`@andrew/site-config`)
- **Migration Risks:** Medium; ensure default fallbacks preserve current `heythisisandrewb` Workers URLs and `thisiscoffeetalk` relay route with zero downtime during rollout.
- **Acceptance Criteria:** (1) Automated CI test verifies zero occurrences of `heythisisandrewb`, `thisiscoffeetalk`, `beunconventionalhq`, `capturecreatecaffeinate`, `38nhxsib`, or `@gmail.com` inside `packages/*`; (2) `pnpm cf info` resolves per-site `workersSubdomain` when overridden in config; (3) contact API routes strictly from config allowlist.
- **Required Regression Tests:** `scripts/cloudflare.test.mjs` (custom `workersSubdomain` case), `packages/content-pipeline/scripts/substack-relay.test.mjs` (dynamic `PUBLICATIONS_JSON` env var case), contact route allowlist unit tests, and CI hardcoded-identifier scan.
- **Required Owner Input:** Confirm whether client sites initially deploy under Andrew's managed Cloudflare subdomain (`heythisisandrewb.workers.dev` + client custom domain) or into separate client Cloudflare accounts from day one.

---

### CONTENT-002
> **Target Milestone:** `M3` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-09` (Related to primary `INSTAGRAM-001`; cross-references `INSTAGRAM-001`, `INSTAGRAM-002`, `INSTAGRAM-003`, `CONTENT-004`, `SECURITY-005`, `MONITORING-001`)

- **ID:** CONTENT-002
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `.github/workflows/sync-substack.yml:13-27` and `.github/workflows/sync-youtube.yml:13-27` both subscribe to `repository_dispatch: types: [content-published]` without an `if:` filter on `github.event.client_payload.source`. Meanwhile `.github/workflows/sync-instagram.yml:12-14` uses `concurrency: group: sync-instagram` instead of `content-sync-push`, risking non-fast-forward push collisions on `main`. Contrast with `BeUnconventionalHQ/.github/workflows/sync-articles.yml:23`, `sync-youtube.yml:69`, and `sync-instagram.yml:77` (`30bf5551`) which filter `source` and share `concurrency: content-sync-push`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `.github/workflows/sync-substack.yml`, `.github/workflows/sync-youtube.yml`, `.github/workflows/sync-instagram.yml`
- **Affected Routes:** N/A (CI/CD sync workflows)
- **Existing Behavior:** A `content-published` dispatch with `source: 'youtube-websub'` triggers both `sync-youtube.yml` and `sync-substack.yml`. `sync-instagram.yml` runs outside `content-sync-push` and pushes without `git pull --rebase`, risking push failures when overlapping with hourly YouTube/Substack syncs.
- **Expected Behavior:** Each `repository_dispatch` sync workflow filters on its own `client_payload.source` (and target `site`), and all workflows committing to `main` share `concurrency: { group: content-sync-push, cancel-in-progress: false }` with `ref: main` checkout and `git pull --rebase`.
- **Root Cause:** Monorepo sync workflows were added incrementally without adopting HQ's unified `content-sync-push` concurrency contract and `source` dispatch guards.
- **Recommended Solution:** Add `if: github.event_name != 'repository_dispatch' || github.event.client_payload.source == '<source>'` (plus optional `site` filter) to monorepo sync workflows, move `sync-instagram.yml` into `concurrency: group: content-sync-push`, and standardize `ref: main` checkout + `git pull --rebase`.
- **Dependencies:** `CONTENT-001` (`youtube-webhook.ts` payload `source` field).
- **Migration Risks:** Minimal; ensure `client_payload.source` values emitted by webhooks match the workflow `if:` expressions exactly.
- **Acceptance Criteria:** Dispatching `source: 'youtube-websub'` runs only YouTube sync; overlapping scheduled Instagram and YouTube runs serialize cleanly under `content-sync-push` with zero non-fast-forward push errors.
- **Required Regression Tests:** Static workflow lint test (mirroring `BeUnconventionalHQ/scripts/sync-wiring.test.mjs`) asserting shared concurrency group, `ref: main`, `cancel-in-progress: false`, and `source` dispatch filters across all sync workflows.
- **Required Owner Input:** None.

---

### CONTENT-003
> **Target Milestone:** `M3` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-08` (Related to primary `YOUTUBE-002`; cross-references `YOUTUBE-002`, `YOUTUBE-001`, `YOUTUBE-004`)

- **ID:** CONTENT-003
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs:129-148` (`mergeVideos`) is strictly append/update-only over the rolling 15-item public Atom feed (`UULFNn5badDO7pbspeS6noInCw`), never retires videos deleted or set private on YouTube, lacks file locking (`withFileLock`), lacks atomic temp-file writes, and stores un-namespaced flat records without `creatorId`/`brandId`/`visibility`/`syncState`. Contrast with `BeUnconventionalHQ/scripts/sync-youtube.mjs:396-425` (`30bf5551`), which uses YouTube Data API v3 pagination + 50% completeness safety floor to flip disappeared videos to `contentStatus: 'retired'` with `retiredAt`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs`, `packages/content-pipeline/src/`
- **Affected Routes:** `/`, `/latest/`, `/brands/`
- **Existing Behavior:** If a long-form video is deleted or made private on `@HeyThisIsAndrew`, it stays in `sites/hey-this-is-andrew/src/data/videos.json` permanently as a broken card; non-atomic `fs.writeFileSync` without `withFileLock` can corrupt JSON on concurrent runs.
- **Expected Behavior:** Consolidated YouTube ingestion in `@andrew/content-pipeline` supports both API-backed full-channel sync (with 50%-floor retirement + `thumbnailVersion` ETag + Shorts/live classification) and Atom-feed fallback, writes atomically under `withFileLock`, validates `expectedChannelId`, and emits the normalized content envelope (`creatorId`, `brandId`, `source`, `externalId`, `visibility`, `syncState`).
- **Root Cause:** Personal site YouTube sync was written as a lightweight standalone Atom script before `@andrew/content-pipeline` existed.
- **Recommended Solution:** Port HQ's battle-tested YouTube client (`src/lib/platforms/youtube.ts`), thumbnail versioning (`src/lib/thumbnail-version.ts`), and safety-floored retirement logic into `@andrew/content-pipeline/src/youtube/`, parameterized by creator config (`channelId`, `includeShorts`, `retirementFloor`).
- **Dependencies:** `@andrew/content-pipeline`, `YOUTUBE_API_KEY` (optional if staying on Atom fallback, required for full pagination + retirement).
- **Migration Risks:** Medium; transitioning from Atom-only to API-backed sync changes the record shape unless a migration adapter preserves existing `videos.json` fields consumed by personal site templates.
- **Acceptance Criteria:** Synced video removed/privated on YouTube transitions to `visibility: 'retired'` when fetch returns `>= 50%` of known items; simulated `< 50%` partial API outage preserves all published videos loudly; atomic write + file lock used on every `--execute`.
- **Required Regression Tests:** Offline unit tests for safety-floored retirement (`>=50%` vs `<50%`), channel ID mismatch rejection, Shorts/live detection, `_live.jpg` normalization, and atomic snapshot merge.
- **Required Owner Input:** Confirm whether `@HeyThisIsAndrew` should use `YOUTUBE_API_KEY` (same GCP project quota or separate key) for full upload pagination and retirement.

---

### DEPLOY-001
> **Target Milestone:** `M1` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`)) | **Overlap Cluster:** `C-06` (Primary Anchor; cross-references `TEST-002`)

- **ID:** `DEPLOY-001`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (reproduced locally via `node --test scripts/cloudflare.test.mjs`)
- **Evidence:** Running `node --test /Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/scripts/cloudflare.test.mjs` exited with code 1 (13 pass, 2 fail): line 34 expected `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'reelay']` but received `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'reelay', 'venomslab']`; line 71 expected `['hey-this-is-andrew', 'netta-henna-and-feathered-soul']` but received `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'venomslab']`. Recorded in `evidence/onboarding-ops/test-and-workflow-audit.txt`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `scripts/cloudflare.test.mjs` (`lines 33-37, 68-72`), `scripts/site.mjs` (`line 117`)
- **Affected Routes:** None (CLI/CI build and deploy gate)
- **Existing Behavior:** `scripts/cloudflare.test.mjs` hardcodes an exact array of 3 registered sites and 2 `local-cms` consumers, causing `pnpm check` (`node scripts/site.mjs check`) to fail whenever any new site (such as `venomslab` or a newly scaffolded `pnpm new-site` client) is added to `sites/`.
- **Expected Behavior:** `scripts/cloudflare.test.mjs` dynamically validates that every opted-in `sites/*/package.json` with a `cloudflare.worker` field (excluding `NEVER_DEPLOY`) is discovered, that `be-unconventional-hq` is always excluded, and that `changed()` selects exactly the sites whose workspace dependency graph includes `@andrew/local-cms`.
- **Root Cause:** Unit tests asserted static site-name arrays written before `sites/venomslab` was added rather than asserting graph invariants against `allSites()` and `workspaceGraph()` (or an isolated synthetic fixture graph).
- **Recommended Solution:** Refactor tests at `scripts/cloudflare.test.mjs:33-37` and `68-72` to test invariants dynamically against `realGraph` (for example asserting `ALL.includes('hey-this-is-andrew')`, `!ALL.includes('be-unconventional-hq')`, and `changed(['packages/local-cms/src/index.ts'])` equals `sites.filter(s => workspaceDepsOf(s.pkgName, realGraph).has('@andrew/local-cms'))`), plus keep deterministic assertions on a synthetic fixture graph.
- **Dependencies:** None.
- **Migration Risks:** Low; purely test-suite refactoring with zero runtime impact.
- **Acceptance Criteria:** `node --test scripts/cloudflare.test.mjs` passes 100% on `main` with `venomslab` present AND continues to pass after scaffolding a temporary site via `pnpm new-site` without editing the test file.
- **Required Regression Tests:** Add a test case in `scripts/cloudflare.test.mjs` using a synthetic 4th/5th site in `sites` and `graph` verifying both inclusion and `NEVER_DEPLOY` exclusion.
- **Required Owner Input:** None.

---

### DEPLOY-002
> **Target Milestone:** `M1` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`))

- **ID:** `DEPLOY-002`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (verified by reading `.github/workflows/ci.yml` and `gh run list`)
- **Evidence:** `.github/workflows/ci.yml:29-49` only runs `pnpm --filter hey-this-is-andrew check`, `pnpm --filter reelay build`, `pnpm -r --if-present test`, and `pnpm --filter hey-this-is-andrew build` + `audit-dist.mjs`. Neither `sites/netta-henna-and-feathered-soul` nor `sites/venomslab` is built or checked in `ci.yml`, and `node --test scripts/cloudflare.test.mjs` is not invoked by `ci.yml` (allowing `DEPLOY-001` to land undetected).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `.github/workflows/ci.yml` (`lines 12-88`)
- **Affected Routes:** All routes on `netta-henna-and-feathered-soul`, `venomslab`, and all future client sites under `sites/*`
- **Existing Behavior:** Pull requests modifying `netta-henna-and-feathered-soul`, `venomslab`, or any newly created client site skip `astro check` and `astro build` in `ci.yml`, while every PR unconditionally builds `hey-this-is-andrew` and `reelay` and runs full Playwright E2E for `hey-this-is-andrew`.
- **Expected Behavior:** `ci.yml` uses `node scripts/cloudflare.mjs changed <merge-base> HEAD` (plus always running root deploy-script tests `node --test scripts/cloudflare.test.mjs` and `@andrew/local-cms` / `@andrew/content-pipeline` tests) to run a dependency-aware matrix covering every affected site (`astro check`, unit tests, `pnpm cf build`, and built-site audit).
- **Root Cause:** `ci.yml` was authored when only `hey-this-is-andrew` and `reelay` existed and was not updated when `scripts/cloudflare.mjs changed` and additional sites (`netta`, `venomslab`) were introduced.
- **Recommended Solution:** Add a `plan` job to `ci.yml` using `pnpm cf changed` (mirroring `cloudflare-preview.yml:44-80`), add a root `tooling-tests` job running `node --test scripts/cloudflare.test.mjs` and workspace package tests, and make the site build/check job a matrix over affected sites (keeping Playwright E2E gated to PRs affecting `hey-this-is-andrew` or shared `@andrew/ui`/`@andrew/tokens`).
- **Dependencies:** `DEPLOY-001` (so `scripts/cloudflare.test.mjs` passes in CI).
- **Migration Risks:** Low; ensure `workflow_dispatch` supports `site: all` to validate the full monorepo on demand.
- **Acceptance Criteria:** A PR touching `sites/venomslab/**` or a new `sites/<client>/**` runs `astro check` and `pnpm cf build` for that site automatically in `ci.yml`, and a PR touching `packages/ui/**` validates all dependent sites.
- **Required Regression Tests:** Test `ci.yml` matrix selection via `scripts/cloudflare.test.mjs` covering single-site edits, shared-package edits, and `scripts/cloudflare.mjs` edits.
- **Required Owner Input:** None.

---

### DEPLOY-003
> **Target Milestone:** `M2` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`)) | **Overlap Cluster:** `C-05` (Related to primary `TEST-001`; cross-references `TEST-001`, `PERSONAL-002`, `YOUTUBE-006`)

- **ID:** `DEPLOY-003`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (reproduced in live GitHub Actions logs on `HeyThisIsAndrew/hey-this-is-andrew`)
- **Evidence:** `gh run list -R HeyThisIsAndrew/hey-this-is-andrew` shows `Deploy to GitHub Pages` (`deploy.yml`) failing continuously on every `workflow_run` trigger (verified Dec 16-17 runs `50007420726`, `50000828335`, `49955406239`, `49946394418`, `49910826520`, `49879163746`, `49853005691`, `49802491675` and refreshed Dec 23 runs `51401265882`, `51377698624`, `51344233896`, `51310661578`) while `Deploy to Cloudflare` succeeded on every corresponding run (`51401265903`, `51377698982`, `51344234054`). `gh run view 50007420726 --log-failed` confirms `Playwright E2E smoke` failed 4 tests (`e2e/build-navigation.spec.ts:58` and `e2e/hero.spec.ts:23` desktop & mobile, where `hero.spec.ts:29` asserts `href` matches `/^https?:\/\//` but receives `"/hey-this-is-andrew/writing/how-my-ugc-journey-is-going-and-how/"`). Recorded in `evidence/onboarding-ops/test-and-workflow-audit.txt` and `git-and-live-baseline.txt`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (remote `main`, 2026-12-23) / `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`)
- **Affected Files:** `.github/workflows/deploy.yml` (`lines 97-135`), `e2e/hero.spec.ts` (`line 29`), `e2e/build-navigation.spec.ts` (`line 58`)
- **Affected Routes:** `/`, `/writing/`, `/build/` (GitHub Pages subpath `/hey-this-is-andrew/`)
- **Existing Behavior:** Every hourly YouTube/Substack sync and daily Instagram sync triggers `Deploy to GitHub Pages`, which runs a 3+ minute Playwright suite that fails every time on hosted internal `/writing/` links in the hero carousel, flooding the operator with continuous red workflow failure alerts while GitHub Pages still deploys.
- **Expected Behavior:** Content sync deploys should not trigger noisy red E2E regressions; E2E assertions should reflect current hosted `/writing/` article URLs, and post-merge code E2E should live in `ci.yml` (or scheduled health checks) rather than failing every automated content sync deploy (matching HQ's `deploy.yml:37-39` rule: "WHY NO TESTS HERE. Code changes are gated by CI before they merge").
- **Root Cause:** `e2e/hero.spec.ts:29` still asserts external Substack URLs (`/^https?:\/\//`) after Coffee Talk articles migrated to self-hosted `/writing/<slug>/` routes, and `deploy.yml` runs the full Playwright suite on every `workflow_run` content sync.
- **Recommended Solution:** Update `e2e/hero.spec.ts:29` and `e2e/build-navigation.spec.ts:58` to match hosted `/writing/` paths (coordinate with Agent D/G), and remove the redundant `e2e` job from `deploy.yml` (or restrict `e2e` to `push` / `workflow_dispatch`, and retire GitHub Pages `deploy.yml` once Cloudflare custom domain cutover is approved).
- **Dependencies:** Owner decision on retiring GitHub Pages vs keeping it as a secondary mirror; alignment with Agent G (`TEST-MATRIX.md`).
- **Migration Risks:** Low; removing `e2e` from content-sync `workflow_run` does not reduce PR gating in `ci.yml`.
- **Acceptance Criteria:** Scheduled YouTube/Substack/Instagram syncs result in green deploy runs with zero false-positive red workflow emails, and `e2e/hero.spec.ts` + `e2e/build-navigation.spec.ts` pass in `ci.yml`.
- **Required Regression Tests:** Run full Playwright suite in `ci.yml` after updating the 2 stale specs; verify 2 consecutive scheduled syncs produce green workflow runs.
- **Required Owner Input:** Confirm whether GitHub Pages (`deploy.yml`) should be retired once the personal site moves to a custom domain on Cloudflare Workers.

---

### DEPLOY-004
> **Target Milestone:** `M3` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`)) | **Overlap Cluster:** `C-01` (Related to primary `SECURITY-003`; cross-references `SECURITY-003`, `SHARED-004`, `CONTENT-001`, `YOUTUBE-003`)

- **ID:** `DEPLOY-004`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (verified via code inspection and `gh secret list`)
- **Evidence:** 1. `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts:34` reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` `getSecret()` (even though `contact.ts:7-16` explicitly documents using `getSecret()` on Cloudflare Workers), AND `youtube-webhook.ts:29-58` performs zero `X-Hub-Signature` HMAC verification against `WEBSUB_SECRET`.
  2. `sites/hey-this-is-andrew/package.json:17-20` lists only `["RESEND_API_KEY", "RESEND_FROM_EMAIL"]` in `cloudflare.secrets`, and `.github/workflows/cloudflare.yml:156-160` passes only those two secrets; neither `GITHUB_DISPATCH_TOKEN` nor `WEBSUB_SECRET` is configured in `HeyThisIsAndrew/hey-this-is-andrew` GitHub secrets (`gh secret list`, recorded in `evidence/onboarding-ops/test-and-workflow-audit.txt`).
  3. `.github/workflows/deploy.yml:61-66` runs `sync:instagram` inline during GitHub Pages builds, while `.github/workflows/cloudflare.yml` does not, creating build-input drift between GitHub Pages and Cloudflare Workers.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` (`lines 12-64`), `sites/hey-this-is-andrew/package.json` (`lines 15-21`), `.github/workflows/cloudflare.yml` (`lines 153-161`), `.github/workflows/deploy.yml` (`lines 61-66`), `.github/workflows/renew-websub.yml` (`lines 13-39`)
- **Affected Routes:** `/api/youtube-webhook` (Cloudflare Worker)
- **Existing Behavior:** `POST /api/youtube-webhook` is inert in production (because `GITHUB_DISPATCH_TOKEN` is neither uploaded nor read via `getSecret()`), and if `GITHUB_DISPATCH_TOKEN` were ever set on the Worker, any unauthenticated third party could POST to `/api/youtube-webhook` to spam GitHub `repository_dispatch` runs because `X-Hub-Signature` is never checked. Meanwhile, `renew-websub.yml` silently skips because `WEBSUB_SECRET` is unset.
- **Expected Behavior:** `youtube-webhook.ts` reads `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` via `astro:env/server` `getSecret()`, verifies WebSub `X-Hub-Signature` (SHA-1/SHA-256 HMAC with constant-time compare, returning 403 on mismatch), declares those secrets in `cloudflare.secrets` + `cloudflare.yml` (or per-site GitHub Environment), and both deployment targets build strictly from committed git snapshots rather than running inline `sync:instagram` mutations.
- **Root Cause:** `youtube-webhook.ts` was scaffolded without porting HQ's HMAC verification (`BeUnconventionalHQ/src/lib/automation-auth.mjs`) or wiring its required secrets into `cloudflare.mjs` / GitHub Secrets.
- **Recommended Solution:** Port constant-time WebSub HMAC verification into `youtube-webhook.ts` (rejecting requests when `WEBSUB_SECRET` is missing or signature fails), switch env reads to `getSecret()`, declare required secrets in `package.json` + GitHub Environment, and remove inline `sync:instagram` from `deploy.yml` (relying solely on `sync-instagram.yml` committing snapshots to `main`).
- **Dependencies:** Alignment with Agent G (`SECURITY-AND-DEPLOYMENT.md`) and Agent E (`BRAND-INTEGRATIONS.md`).
- **Migration Risks:** Moderate; enabling `GITHUB_DISPATCH_TOKEN` without HMAC verification first would expose an unauthenticated workflow trigger, so HMAC verification MUST land before setting the secret.
- **Acceptance Criteria:** Unauthenticated POST to `/api/youtube-webhook` returns HTTP 403; validly signed WebSub POST with `WEBSUB_SECRET` triggers `repository_dispatch` and returns HTTP 200; Cloudflare and GitHub Pages build from identical committed snapshots.
- **Required Regression Tests:** Unit tests for `youtube-webhook.ts` covering GET challenge echo, missing signature (403), forged signature (403), valid HMAC signature (200 + mocked GitHub dispatch), and missing `WEBSUB_SECRET` (503).
- **Required Owner Input:** Decide whether near-real-time YouTube WebSub is desired for `hey-this-is-andrew` (if yes, generate `WEBSUB_SECRET` and fine-grained `GITHUB_DISPATCH_TOKEN`).

---

### DESIGN-001
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-11` (Related to primary `CAROUSEL-001`; cross-references `CAROUSEL-001`, `A11Y-006`, `DESIGN-002`, `SHARED-008`, `YOUTUBE-005`)

- **ID:** DESIGN-001
- **Priority:** P1
- **Verification Status:** Verified via Playwright Baselines (`1440x900` & `390x844`, `evidence/personal-site/baseline-metrics.json`)
- **Evidence:** Baseline captures `hero-desktop-1440.png` (`heroH = 816.19px`, `navH = 70px`, `directoryTop = 886.19px`, `ctaToControlsGap = 18px`) and `hero-mobile-390.png` (`heroH = 750.59px`, `directoryTop = 828.59px`, meta line visibly truncated to `"CREATOR, PHOTOGRAPHER, COFFEE DRINKER...."`). `src/components/hero/HeroStatement.astro:111-118` renders only wordmark + `Brands ↓` + `Work With Me`, with zero intro sentence and zero direct `@HeyThisIsAndrew` YouTube CTA.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro`, `sites/hey-this-is-andrew/src/pages/index.astro`, `e2e/hero.spec.ts`
- **Affected Routes:** `/`
- **Existing Behavior:** Full-viewport hero hides `BrandAccordion` completely below the fold on desktop and mobile, truncates the personal tagline in the mobile SpotlightBar meta line, leaves only `2px` margin above the `16px` CTA-to-controls clearance floor at 1440px, and provides no YouTube Watch/Subscribe CTA.
- **Expected Behavior:** Modest, bounded Hero Refinement (documented in `DESIGN-PRESERVATION.md` Section 4): trims hero height via `peek` geometry (`~590–630px` desktop) so `BrandAccordion` peeks visibly above the fold, places one concise zero-em-dash intro line under the protected PNG wordmark, offers balanced YouTube + Work With Me + Explore Brands CTAs, increases CTA-to-controls clearance to `>= 24px`, and eliminates mobile meta truncation.
- **Root Cause:** `HeroStatement.astro` defaults `peek = false` (`100svh - var(--nav-h)`), puts the only positioning line inside the single-line `SpotlightBar` meta strip, and never added a primary YouTube CTA.
- **Recommended Solution:** Apply the bounded Hero Refinement spec in `DESIGN-PRESERVATION.md` Section 4 without modifying `portrait.jpg`, `hey-thisisandrew.png`, monochrome square tokens, or `BrandAccordion` mechanics.
- **Dependencies:** Owner sign-off on proposed intro wording and CTA order.
- **Migration Risks:** Tightening hero height on short landscape screens (`max-height: 520px`) or 13" iPad Pro zoom states could crowd `.hs-cta` against `.ui-spotlight-controls` if `--hs-pad` and media queries are not verified across all viewports.
- **Acceptance Criteria:** At `1440x900`, `BrandAccordion` top edge is visible above the fold (`>= 120px` peek), full intro line reads cleanly with zero truncation at `390px` and `1440px`, `Watch on YouTube` and `Work With Me` CTAs are visible above the fold, and `ctaToControlsGap >= 20px` across all viewports including iPad Pro zoom matrix.
- **Required Regression Tests:** Updated `e2e/hero.spec.ts` (including 13" iPad Pro 5-viewport clearance matrix) + Playwright visual diff against `hero-desktop-1440.png` and `hero-mobile-390.png`.
- **Required Owner Input:** Approve proposed 1-line hero intro copy (`"Creator, photographer, and coffee drinker building media brands in public."`) and 3-CTA order (`Watch on YouTube`, `Work With Me`, `Explore Brands`).

---

### ELEVATOR-001
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`))

- **ID:** ELEVATOR-001
- **Priority:** P1
- **Verification Status:** Verified via Playwright Baseline Screenshot (`elevator-desktop-1440.png`) + Source Verified
- **Evidence:** In `docs/audits/creator-platform/evidence/personal-site/elevator-desktop-1440.png`, scrolling directly to `.work-elevator` at `1440x900` shows columns 0 and 3 populated with photos while middle columns 1 and 2 render completely blank dark-gray boxes. `packages/ui/src/PhotoElevator.astro:162` sets `loading="lazy"` on every `<Image>` inside `.photo-track`, including downward-moving columns (`data-direction="down"`, `columns[1]` and `columns[3]`) whose WAAPI loop translates from `-50%` downward into the viewport, delaying browser lazy-load intersection triggers.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/PhotoElevator.astro`
- **Affected Routes:** `/` (`#services .work-elevator`), `/kit/`, `/brands/sip-the-magic/`
- **Existing Behavior:** When a visitor scrolls quickly or jumps via anchor/PageNav to the `PhotoElevator` section, downward-moving or off-offset reel columns initially show empty dark gray boxes instead of photographs until further scrolling triggers native lazy loading.
- **Expected Behavior:** All 4 desktop columns (and 2 mobile columns) display decoded photography immediately when the `PhotoElevator` section approaches the viewport, with zero blank placeholder columns, while keeping the WAAPI infinite vertical loop, alternating directions, natural aspect ratios, and camera zoom intact.
- **Root Cause:** `loading="lazy"` on `<img>` elements positioned via GPU `transform: translateY(-50%)` inside `overflow: hidden` tracks causes Chromium/WebKit to defer fetching images whose layout box is outside the root viewport even when transformed into view.
- **Recommended Solution:** In `packages/ui/src/PhotoElevator.astro`, attach an `IntersectionObserver` with generous `rootMargin: '400px 0px'` on `[data-photo-root]` that switches visible-column `.photo-item img[loading="lazy"]` to `loading="eager"` (or renders the first 3 tiles of each column's active set with `loading="eager"` when near viewport), preserving fast initial above-the-fold LCP while eliminating blank middle columns on scroll-in.
- **Dependencies:** None.
- **Migration Risks:** Eager-loading all 52 duplicate tiles immediately on page load could bloat homepage network weight; using a `400px` `IntersectionObserver` pre-warm on `[data-photo-root]` avoids any above-the-fold LCP penalty.
- **Acceptance Criteria:** Scrolling directly to `.work-elevator` at `1440x900` and `390x844` yields `naturalWidth > 0` and `complete === true` on all currently intersecting tiles across all 4 visible desktop columns (and 2 mobile columns) within `500ms`, with zero blank dark boxes.
- **Required Regression Tests:** Playwright test scrolling directly to `.work-elevator`, waiting `500ms`, and asserting every visible `.photo-item img` in columns `0..3` has `complete && naturalWidth > 0`.
- **Required Owner Input:** None.

---

### HQ-MIGRATION-002: Remaining Milestone 0 Functional, Legal & Rollover Gaps on `BeUnconventionalHQ` (`30bf5551`)
> **Target Milestone:** `M0` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `HQ-MIGRATION-002`
- **Priority:** `P1`
- **Verification Status:** Confirmed Defect (verified via `src/lib/fyc.ts:322`, `src/styles/global.css`, `CLAUDE-HANDOFF.md`, and live `2026-12-23` probes)
- **Evidence:** Although PRs `#322-#327` resolved both P0s (`SECURITY-001`, `EVENTS-001`), Kit JSON-LD (`SEO-001`), labs gating (`SECURITY-009`), HSTS `includeSubDomains`, SSR security headers (`SECURITY-004`), and deferred trackers/scripts (`f101cbe0`, `b64b2c92`), four Milestone 0 gaps remain in `30bf5551`: (1) `src/lib/fyc.ts:322` still defines 4-state `SeasonState = 'tbd' | 'upcoming' | 'active' | 'ended'` without a 5th `'concluded'` state, `archiveDate`, or `awardsBody` concurrent Oscars/Emmys rollover (`FYC-005`/`FYC-006`); (2) `SECURITY-002` legal counsel review on CMP / Consent Mode v2 / `/privacy` subprocessor text; (3) `src/styles/global.css` remains monolithic (`49` `@import` lines, `PERF-001`) pending post-`f101cbe0` mobile Lighthouse verification; (4) owner-supplied Media Kit real analytics (`PRESS-003`) & 2026 event `coverageMode` (`EVENTS-002`).
- **Relevant Repository:** `HeyThisIsAndrew/BeUnconventionalHQ`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `src/lib/fyc.ts`, `src/pages/fyc/[season].astro`, `src/pages/privacy.astro`, `src/pages/media-kit.astro`, `src/styles/global.css`, `src/data/videos.json`, `public/_headers`
- **Affected Routes:** `/fyc/*`, `/privacy`, `/media-kit`, `/events/*`, `/`
- **Existing Behavior:** FYC lacks a `'concluded'` post-ceremony window and concurrent Oscars/Emmys state; privacy policy / CMP legal sign-off and real Media Kit metrics remain pending; `global.css` remains a single import monolith.
- **Expected Behavior:** 5-state FYC rollover passes automated multi-season tests prior to March 14, 2027, privacy/CMP decisions are settled with counsel, and mobile CWV is re-baselined on `30bf5551`.
- **Root Cause:** PRs `#322-#327` prioritized immediate P0/P1 audit defects, Titles, Masthead, and social/content systems while deferring founder/legal-gated items and multi-season FYC refactoring.
- **Recommended Solution:** Complete `FYC-005` 5-state rollover + `awardsBody`, capture fresh mobile Lighthouse telemetry on `30bf5551` (splitting `global.css` if mobile Perf remains below target), and resolve remaining owner/legal gates before or during cutover.
- **Dependencies:** Owner legal review (`SECURITY-002`), Media Kit real GA4/Kit data (`PRESS-003`), and 2026 event `coverageMode` confirmation (`EVENTS-002`).
- **Migration Risks:** Leaving `FYC-005` unresolved risks post-ceremony promotion dropoff on March 15, 2027 and Oscars/Emmys collision in summer 2027.
- **Acceptance Criteria:** `src/lib/fyc.ts` supports 5 states + concurrent Oscars/Emmys with 26-scenario lifecycle tests green; privacy/CMP posture is signed off; live mobile Lighthouse meets target thresholds.
- **Required Regression Tests:** `scripts/fyc-lifecycle.test.mjs` (5-state + concurrent Oscars/Emmys), `scripts/privacy-surfaces.test.mjs`, and live mobile/desktop Lighthouse on `/`, `/fyc/oscars-2026`, `/featured/dc-comics`, `/titles`, `/events`, `/media-kit`.
- **Required Owner Input:** Counsel sign-off on CMP/cookies (`SECURITY-002`), real GA4/Kit numbers (`PRESS-003`), `coverageMode` for 10 past 2026 events (`EVENTS-002`), and FYC synopses (`FYC-010`).

---

### HQ-MIGRATION-003: Dual-Authority Split & Severely Outdated Monorepo Copy (`sites/be-unconventional-hq/`)
> **Target Milestone:** `M6` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `HQ-MIGRATION-003`
- **Priority:** `P1`
- **Verification Status:** Confirmed Defect (verified via `git diff --shortstat 4b73b18f..30bf5551`, `diff -rq`, `git log -- sites/be-unconventional-hq/`, and `scripts/cloudflare.mjs:56`)
- **Evidence:** `sites/be-unconventional-hq/` (frozen at `326da6c` + 9 monorepo commits through `69aaa28`) now lags `BeUnconventionalHQ` `30bf5551` by `532+` files (on top of Oct-Dec divergence): it lacks FYC (`/fyc/*`), Titles (`/titles`), `/press` & `/press/kit`, `dispatch-kit-worker/`, `social-blast-worker/`, unified content labels, Letterboxd scores, Masthead/4K nav, Shorts overlay, `src/middleware.ts`, `Astro 7.5.3` / `React adapter 7`, and **78 test files** (`96` vs `174` `*.test.mjs`). `AGENTS.md`, `ARCHITECTURE.md`, `CLOUDFLARE.md`, `workflows-parked/README.md`, and `scripts/cloudflare.mjs:56` (`NEVER_DEPLOY = new Set(['be-unconventional-hq'])`) explicitly block monorepo HQ deploys.
- **Relevant Repository:** Both (`HeyThisIsAndrew/BeUnconventionalHQ` & `HeyThisIsAndrew/hey-this-is-andrew`)
- **Commit SHA:** `69aaa28` (`hey-this-is-andrew`) vs `30bf55518e2681ca158e3a15c804ec0d3de14f15` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/be-unconventional-hq/**`, `scripts/cloudflare.mjs:56`, `AGENTS.md`, `ARCHITECTURE.md`, `CLOUDFLARE.md`, `sites/be-unconventional-hq/workflows-parked/**`
- **Affected Routes:** All `beunconventionalhq.com/*` routes
- **Existing Behavior:** Two widely diverging HQ copies exist across two repositories; monorepo `sites/be-unconventional-hq/` is outdated and deploy-blocked.
- **Expected Behavior:** Single source of truth: standalone `BeUnconventionalHQ` remains sole authority until Milestone 0 exits, then a controlled Strategy 3 import with `PROVENANCE.json` replaces `sites/be-unconventional-hq/` cleanly and archives standalone `BeUnconventionalHQ` read-only.
- **Root Cause:** Early monorepo scaffolding (`326da6c`) copied HQ prior to FYC, Titles, Workers, Masthead, and Production Audit work in `BeUnconventionalHQ`.
- **Recommended Solution:** Execute Strategy 3 (Controlled Source Import with `PROVENANCE.json`) after reconciling monorepo `main` (`7f9b591` vs `32671c8`) and closing the 5 Milestone 0 exit gates; audit the 9 monorepo-only commits (`69aaa28..326da6c`) so no shared `@andrew/ui` fix (`FlipCard`, `icons`) is lost.
- **Dependencies:** `HQ-MIGRATION-001`, `HQ-MIGRATION-002`, `MONOREPO-001`, `MONOREPO-006`.
- **Migration Risks:** Overwriting monorepo `@andrew/ui` links without checking `about.astro` / `icons.js`; accidental dual-deploy race if standalone workflows are not disabled atomically.
- **Acceptance Criteria:** `sites/be-unconventional-hq/` matches Milestone 0 `BeUnconventionalHQ` `origin/main` cleanly, `PROVENANCE.json` records exact source SHA, and standalone `BeUnconventionalHQ` workflows are disabled/archived.
- **Required Regression Tests:** Full `pnpm --filter beunconventionalhq test` (`174+` files), `build`, `test:dist` (`8` suites), `test:e2e`, and `scripts/cloudflare.test.mjs`.
- **Required Owner Input:** Explicit approval to start Milestone 1 cutover and archive `HeyThisIsAndrew/BeUnconventionalHQ` after 7-day soak.

---

### HQ-MIGRATION-004: Multi-Worker Bindings, Durable Objects & External SaaS State Require Atomic Cutover
> **Target Milestone:** `M6` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `HQ-MIGRATION-004`
- **Priority:** `P1`
- **Verification Status:** Confirmed Risk / Architectural Constraint (verified via `wrangler.jsonc`, `social-blast-worker/wrangler.jsonc`, `dispatch-kit-worker/wrangler.jsonc`, `markdown-for-agents-worker/wrangler.toml`, and `.github/workflows/*.yml`)
- **Evidence:** HQ production depends on 4 Cloudflare Workers (`beunconventionalhq`, `hq-social-blast`, `hq-dispatch-kit`, `markdown-for-agents`), 2 KV namespaces (`SESSION`: `c50225e13ddf4dbbaa6711c7b275bc21`, `KV`: `39a5bcb599264b7b8cfffcd6c867bf16`), 2 SQLite Durable Objects (`BlastState`, `KitDraftState`), Rate Limit binding `FORM_RATE_LIMITER` (`namespace_id: 4101`), service binding `HQ_SITE -> beunconventionalhq`, 22+ GitHub/Worker secrets, Turnstile (`0x4AAAAAAElijhmIA5xTA1CM`), Sanity (`38nhxsib`), Kit (`9953749`/`5554176`), Buffer channels, Letterboxd sync, and 3-day YouTube WebSub leases.
- **Relevant Repository:** Both (`BeUnconventionalHQ` -> `hey-this-is-andrew`)
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15` (`BeUnconventionalHQ`)
- **Affected Files:** `wrangler.jsonc`, `social-blast-worker/wrangler.jsonc`, `dispatch-kit-worker/wrangler.jsonc`, `markdown-for-agents-worker/wrangler.toml`, `.github/workflows/deploy*.yml`, `.github/workflows/sync-*.yml`, `.github/workflows/renew-websub.yml`, `.github/workflows/notify-indexing-api.yml`
- **Affected Routes:** `beunconventionalhq.com/*`, `/api/*`, `/_actions/*`, `POST /blast`, `POST /draft`
- **Existing Behavior:** External KV, Durable Object SQLite dedup history, secrets, and cron schedules are bound to Worker names deployed from `BeUnconventionalHQ`.
- **Expected Behavior:** Monorepo cutover deploys the exact same Worker names, KV IDs, Durable Object class names/migrations, service bindings, and secrets without losing dedup state or creating orphaned Workers.
- **Root Cause:** Stateful Cloudflare storage (KV + DO SQLite) and external OAuth/API leases reside outside Git and bind to Worker names + account `b10b7bc3e6a0fd361ba0956c8aa7d307`.
- **Recommended Solution:** Follow the atomic cutover runbook in `HQ-BASELINE-AND-MIGRATION.md` Section 7: provision all 22+ secrets in `hey-this-is-andrew`, preserve exact `wrangler.jsonc` names/IDs/migrations, disable standalone workflows before enabling monorepo `hq-*.yml`, and verify `HQ_SITE` + DO bindings + dry-run blasts/drafts immediately post-deploy.
- **Dependencies:** `HQ-MIGRATION-003`.
- **Migration Risks:** Renaming a Worker or Durable Object class (`BlastState`/`KitDraftState`) wipes dedup history and causes duplicate social blasts or Kit broadcast drafts; concurrent crons across two repos cause git conflicts and deployment races.
- **Acceptance Criteria:** All 4 Workers answer health/dry-run checks from monorepo deploy, KV subscriber preferences remain intact, `BlastState`/`KitDraftState` DO continuity is preserved, and zero duplicate social/Kit runs occur.
- **Required Regression Tests:** `POST /blast {"inspect":true}`, `POST /draft {"dryRun":true}`, `scripts/dispatch-kit.test.mjs`, `scripts/social-blast.test.mjs`, `scripts/human-cookie.test.mjs`.
- **Required Owner Input:** Provision/verify all HQ repository secrets in `HeyThisIsAndrew/hey-this-is-andrew` and approve cutover maintenance window.

---

### HQ-XSITE-001
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`))

- **ID:** `HQ-XSITE-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (live HTTP probe Dec 17 & Dec 23 + code inspection)`
- **Evidence:** Live `https://beunconventionalhq.com/api/latest-posts.json` returns HTTP 200 with `Access-Control-Allow-Origin: *` and `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`. On Dec 17 (`9af47b9`), live `https://hey-this-is-andrew.heythisisandrewb.workers.dev/brands/be-unconventional-hq/` served stale HQ video `yVA4_YMuFgI` instead of HQ's published `vb4YjO1vWw8`. It only refreshed on Dec 23 (`ae0a27b`) because the daily Instagram signature-churn bug (`INSTAGRAM-002`) forced daily HTIA rebuilds. `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro` calls `getLatestPostsForBuild()` only at build time and has zero client-side revalidation. Additionally, `sites/hey-this-is-andrew/src/lib/hq-latest.ts` lines 3-4 still fall back to stale dev worker `HQ_LATEST_DEV_URL`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`), `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (`origin/main`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`, `sites/hey-this-is-andrew/src/lib/hq-latest.ts`, `sites/hey-this-is-andrew/scripts/hq-latest.test.mjs`
- **Affected Routes:** `/brands/be-unconventional-hq/`
- **Existing Behavior:** HQ latest cards on `/brands/be-unconventional-hq/` freeze at the moment HTIA last built; once `INSTAGRAM-002` eliminates daily noisy rebuilds, HQ headlines on HTIA will drift days behind `beunconventionalhq.com`.
- **Expected Behavior:** `/brands/be-unconventional-hq/` renders crawlable build-time cards from `https://beunconventionalhq.com/api/latest-posts.json` and performs one non-blocking client-side revalidation when the section approaches view, updating card titles/links/thumbnails in place (zero CLS, skipping hovered/focused cards, retaining build-time cards on error/timeout) without duplicating HQ articles or breaking either site.
- **Root Cause:** Consumer runtime revalidation specified in `docs/branded-pages-design-motion-plan.md` Section P1.3 was never implemented after HQ shipped CORS-enabled `/api/latest-posts.json`.
- **Recommended Solution:** Remove obsolete `HQ_LATEST_DEV_URL` fallback from `hq-latest.ts`, keep build-time `getLatestPostsForBuild()` with non-fatal timeout + fallback to hero artwork/feed CTA, and add a single lightweight client-side `fetch(HQ_LATEST_URL, { credentials: 'omit' })` hydration script on `/brands/be-unconventional-hq/`.
- **Dependencies:** Live `https://beunconventionalhq.com/api/latest-posts.json` (already verified live with `Access-Control-Allow-Origin: *`).
- **Migration Risks:** Low; strict `parseLatestPosts()` validation ensures malformed payloads or network failures never blank or corrupt the build-time cards.
- **Acceptance Criteria:** Publishing a newer item on HQ (or mocking `/api/latest-posts.json` in Playwright) updates the visible cards on `/brands/be-unconventional-hq/` without rebuilding HTIA; failed/timed-out/malformed fetches retain build-time cards with zero console errors or layout shift; valid empty `items: []` gracefully shows the HQ feed link.
- **Required Regression Tests:** Offline unit tests in `hq-latest.test.mjs` (removing live dependency on `HQ_LATEST_DEV_URL`) + Playwright test mocking `/api/latest-posts.json` (newer video swap, HTTP 500 fallback, timeout fallback, malformed JSON, empty `items: []`).
- **Required Owner Input:** None.

---

### INSTAGRAM-002
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-09` (Related to primary `INSTAGRAM-001`; cross-references `INSTAGRAM-001`, `INSTAGRAM-003`, `CONTENT-002`, `CONTENT-004`, `SECURITY-005`, `MONITORING-001`)

- **ID:** `INSTAGRAM-002`
- **Priority:** `P1`
- **Verification Status:** `Verified (git commit history + code comparison with HQ)`
- **Evidence:** `gh api repos/HeyThisIsAndrew/hey-this-is-andrew/commits` shows 6 consecutive daily automated commits (`cdfdff7` Dec 18, `4a71cd9` Dec 19, `613ab4f` Dec 20, `206b905` Dec 21, `7a29096` Dec 22, `ae0a27b` Dec 23), all `chore(instagram): sync latest self-hosted photos`. `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` lacks `--execute` dry-run default, lacks signature-churn suppression (overwriting `url` in `instagram-feed.json` every day), lacks `pruneOrphanedMedia`, lacks `--refresh-media`, and has zero unit tests (unlike `BeUnconventionalHQ/scripts/sync-instagram.mjs` and `instagram-local-media.test.mjs`, 15/15 passing). Also `.github/workflows/sync-instagram.yml` uses concurrency group `sync-instagram` instead of `content-sync-push`, risking push races with `sync-youtube.yml` and `sync-substack.yml`.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (`origin/main`), `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`)
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `.github/workflows/sync-instagram.yml`, `.github/workflows/deploy.yml`
- **Affected Routes:** `/`, `/brands/sip-the-magic/`
- **Existing Behavior:** Every daily Instagram cron run rewrites `instagram-feed.json` with newly signed CDN URLs (`oh=`/`oe=`), pushes a noisy commit to `main`, and triggers unnecessary Cloudflare + GitHub Pages rebuilds even when zero posts changed. Unreferenced WebPs accumulate without pruning.
- **Expected Behavior:** Instagram sync is dry-run by default (`--execute` to write), suppresses CDN signature-only diffs (zero commits when no post/caption/image changed), prunes orphaned media safely per profile, supports `--refresh-media` for updated Reel covers, shares the `content-sync-push` concurrency group with `ref: main` checkout, and is protected by unit tests.
- **Root Cause:** HTIA `sync-instagram.mjs` stores raw signed `url` fields verbatim and writes unconditionally without content-equality diffing.
- **Recommended Solution:** Port HQ's signature-churn suppression, `--execute` dry-run default, `pruneOrphanedMedia`, `--refresh-media`, and `instagram-local-media.test.mjs` test patterns into HTIA/shared `@andrew/content-pipeline` Instagram sync; switch `sync-instagram.yml` concurrency group to `content-sync-push` with `ref: main` and `git pull --rebase --autostash`.
- **Dependencies:** `HQ-XSITE-001` (once noisy daily Instagram rebuilds stop, `/brands/be-unconventional-hq/` MUST have client-side refresh so HQ headlines stay fresh).
- **Migration Risks:** Low; stopping daily unnecessary rebuilds will expose any route that secretly relied on accidental daily rebuilds (specifically `/brands/be-unconventional-hq/`, addressed in `HQ-XSITE-001`).
- **Acceptance Criteria:** Two consecutive runs of `sync-instagram.mjs --profile ccc --execute` with identical posts and rotated CDN `oe=` signatures produce zero git diff and zero commit; dry-run writes nothing; orphan files outside the active feed window are pruned cleanly.
- **Required Regression Tests:** Port HQ's `instagram-local-media.test.mjs` contract assertions (15+ checks) plus signature-churn idempotency test and cross-profile isolation test.
- **Required Owner Input:** None.

---

### LIFECYCLE-001
> **Target Milestone:** `M6` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-15` (Primary Anchor; cross-references `DEPLOY-005`)

- **ID:** LIFECYCLE-001
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `hey-this-is-andrew/.github/workflows/cloudflare.yml:30-50` and `scripts/cloudflare.mjs:405-437` (`needsDeploy`) only trigger on `push`, `workflow_run`, and `workflow_dispatch`, and only compare `<meta name="build-sha">`. There is no `schedule:` cron and no `<meta name="build-date-<tz>">` freshness check. Contrast with `BeUnconventionalHQ/.github/workflows/deploy.yml:65-67,115-153` (live on `30bf5551` since PR #322), which runs DST-safe dual crons (`5 7 * * *` and `5 8 * * *` gated by `TZ=America/Los_Angeles date +%H == 00`) and rebuilds whenever `LIVE != SHA || LIVE_DATE_LA != TODAY_LA`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `.github/workflows/cloudflare.yml`, `scripts/cloudflare.mjs`, `packages/ui/src/components/ChromeMeta.astro`
- **Affected Routes:** All static routes on date-driven creator sites (once HQ or event/promo-enabled creators deploy from monorepo)
- **Existing Behavior:** If a creator site has time-bound promotions, upcoming/live/concluded events, or awards seasons and no Git commit lands on a given day, production stays frozen on yesterday's static build indefinitely.
- **Expected Behavior:** Opt-in sites declaring `cloudflare.scheduledRebuildTz` (e.g., `"America/Los_Angeles"`) emit `<meta name="build-date" content="YYYY-MM-DD">` in that timezone, trigger DST-safe dual UTC crons in `cloudflare.yml` (skipping sites without `scheduledRebuildTz` and skipping the off-DST UTC hour), and force rebuild when `LIVE_DATE !== TODAY_IN_TZ`.
- **Root Cause:** Monorepo `cloudflare.yml` was authored before HQ's `CMS-003` DST-safe midnight rebuild fix (`4d4b63db`, merged in PR #322) existed.
- **Recommended Solution:** Extend `scripts/cloudflare.mjs` (`needsDeploy`, `verify`, `scheduled-sites`) and `cloudflare.yml` to support per-site `scheduledRebuildTz` + `<meta name="build-date">`, keeping zero-schedule evergreen sites (`hey-this-is-andrew`, `netta`, `venomslab`) exempt to avoid wasting Actions minutes.
- **Dependencies:** `HQ-BASELINE-AND-MIGRATION.md` (required before HQ deploys from monorepo).
- **Migration Risks:** Low; adding optional `scheduledRebuildTz` does not affect existing monorepo sites until a site opts in.
- **Acceptance Criteria:** A site with `scheduledRebuildTz: "America/Los_Angeles"` rebuilds exactly once per day at `00:05` local time across both PST and PDT even when `LIVE_SHA === HEAD`, and self-heals on any subsequent `workflow_run` sync if a midnight cron is delayed; sites without `scheduledRebuildTz` execute zero scheduled rebuilds.
- **Required Regression Tests:** Port `BeUnconventionalHQ/scripts/deploy-lifecycle.test.mjs` logic into `scripts/cloudflare.test.mjs` covering PST (`08:05 UTC`), PDT (`07:05 UTC`), quiet-day `LIVE_DATE !== TODAY` rebuilds, and opt-in site filtering.
- **Required Owner Input:** Confirm target reference timezone per creator site that uses time-bound promotions or events (HQ: `America/Los_Angeles`).

---

### LIFECYCLE-002
> **Target Milestone:** `M0` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-19` (Related to primary `HQ-MIGRATION-001`; cross-references `HQ-MIGRATION-001`)

- **ID:** LIFECYCLE-002
- **Priority:** P1
- **Verification Status:** Verified (Git & Code Inspection)
- **Evidence:** HQ PRs #322-#327 are now merged on `BeUnconventionalHQ` `origin/main` (`30bf5551`), shipping `src/lib/promotion.ts` (`resolvePromotionEligibility`), `src/lib/events.ts` (`resolveEventTimeZone`, `partitionEvents`), `src/lib/story-type.ts`, `src/pages/fyc/index.ts` (`302`), and `deploy.yml` DST-safe midnight rebuilds; meanwhile `BeUnconventionalHQ` local branch `feat/newsletter-banner` still has uncommitted WIP (`src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, `?? yt-vb4YjO1vWw8.webp`), AND the monorepo copy at `sites/be-unconventional-hq/` is months stale (Oct 2026) while `packages/content-pipeline/` lacks all lifecycle resolvers (`promotion.ts`, `events.ts`, `issue-week.ts`).
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** HQ `30bf55518e2681ca158e3a15c804ec0d3de14f15` / Monorepo `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `BeUnconventionalHQ/src/components/HomeSpotlightBar.astro`, `BeUnconventionalHQ/src/lib/{promotion,events,story-type,issue-week}.ts`, `sites/be-unconventional-hq/**`, `packages/content-pipeline/**`
- **Affected Routes:** `/`, `/events`, `/events/[slug]`, `/events/archive`, `/fyc`, `/fyc/[season]`, `/intel`, `/feed`, `/newsletter`
- **Existing Behavior:** Lifecycle, promotion retirement, and venue-timezone event helpers exist only inside standalone `BeUnconventionalHQ` (`30bf5551`), unavailable to other monorepo sites, and `feat/newsletter-banner` local WIP is uncommitted.
- **Expected Behavior:** Resolve or merge `feat/newsletter-banner` WIP in `BeUnconventionalHQ` as part of Milestone 0, then extract the pure lifecycle modules (`promotion.ts`, `events.ts`, `issue-week.ts`, `story-type.ts`) into `@andrew/content-pipeline` (or `@andrew/lifecycle`) before importing HQ `30bf5551+` into the monorepo so every creator site can opt into "RETIRE PROMOTIONS, NOT CONTENT" without duplicating code.
- **Root Cause:** Standalone HQ continued rapid production iteration through PRs #322-#327 while monorepo `sites/be-unconventional-hq/` remained frozen under the `NEVER_DEPLOY` boundary.
- **Recommended Solution:** Keep `NEVER_DEPLOY` active on `sites/be-unconventional-hq/` until Milestone 0 resolves `feat/newsletter-banner` WIP and HQ `30bf5551+` is consolidated with full parity; extract pure store-free resolvers (`promotion.ts`, `events.ts`, `issue-week.ts`) into shared monorepo packages with 100% test port.
- **Dependencies:** `HQ-BASELINE-AND-MIGRATION.md` Milestone 0 gate, `LIFECYCLE-001`.
- **Migration Risks:** High if monorepo consolidation imports an older HQ snapshot or drops uncommitted `feat/newsletter-banner` / PR #322-#327 fixes.
- **Acceptance Criteria:** HQ `feat/newsletter-banner` WIP is cleanly resolved in HQ; shared lifecycle resolvers compile and pass 100% of HQ's `promotion.test.mjs`, `events.test.mjs`, and `issue-week.test.mjs` inside the monorepo with zero HQ brand coupling.
- **Required Regression Tests:** Port HQ `scripts/promotion.test.mjs`, `scripts/events.test.mjs`, `scripts/issue-week.test.mjs`, and `scripts/fyc-lifecycle.test.mjs` into the monorepo CI suite.
- **Required Owner Input:** Decide whether to finish and merge `feat/newsletter-banner` (`HomeSpotlightBar.astro` newsletter slide -> `/newsletter`) in `BeUnconventionalHQ` before repository consolidation.

---

### MONITORING-001
> **Target Milestone:** `M7` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`)) | **Overlap Cluster:** `C-09` (Related to primary `INSTAGRAM-001`; cross-references `INSTAGRAM-001`, `INSTAGRAM-002`, `INSTAGRAM-003`, `CONTENT-002`, `CONTENT-004`, `SECURITY-005`)

- **ID:** `MONITORING-001`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Gap` (verified via inspection of `.github/workflows/*.yml`, `scripts/site.mjs`, and comparison with `BeUnconventionalHQ`)
- **Evidence:** 1. `hey-this-is-andrew/scripts/site.mjs:128` supports only `review, dev, photos, clean, check` (no `status` health check across sites).
  2. `.github/workflows/sync-instagram.yml:12-14, 42-51` uses its own concurrency group (`sync-instagram`) instead of `content-sync-push` (used by `sync-youtube.yml:17` and `sync-substack.yml:17`), runs a full unfiltered `pnpm install --frozen-lockfile`, and runs bare `git push` without `git pull --rebase`, risking push race failures when overlapping with hourly YouTube/Substack syncs.
  3. `.github/workflows/refresh-token.yml` and `renew-websub.yml` emit no deduplicated Resend failure alert (relying solely on raw GitHub run emails), and no workflow checks sync staleness, broken media (`instagram-media-todo.md`), or deploy SHA drift across all sites in `sites/*`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `scripts/site.mjs`, `.github/workflows/sync-instagram.yml`, `.github/workflows/refresh-token.yml`, `.github/workflows/renew-websub.yml`
- **Affected Routes:** All monorepo sites and sync pipelines
- **Existing Behavior:** Single operator has no consolidated view of fleet health (`pnpm site status`), Instagram sync can race with YouTube/Substack pushes, and silent sync degradation or approaching 60-day token expiry goes unnoticed until a manual check or hard outage.
- **Expected Behavior:** 1. `pnpm site status [--site <slug>|all] [--json]` checks deploy SHA/date drift, sync staleness, token age/validity, health endpoints, broken media (`instagram-media-todo.md`), and recent CI/cron conclusions in one command.
  2. A lightweight scheduled workflow (`monitor-fleet.yml`, every 6h) runs `pnpm site status --json`, applies 1-hour / 2-consecutive-failure hysteresis + SHA-256 incident-ID deduplication (mirroring HQ's `substack-watcher.mjs` + `automation-email.mjs`), and alerts once per incident via Resend (with a deduplicated GitHub Issue fallback).
  3. `sync-instagram.yml` joins `concurrency: { group: content-sync-push, cancel-in-progress: false }`, uses filtered `pnpm install`, checks out current `main`, and rebases before push.
- **Root Cause:** Sync workflows were added incrementally without porting HQ's unified `content-sync-push` lock (`BeUnconventionalHQ/.github/workflows/sync-instagram.yml:62-78`) or HQ's hysteresis/deduplicated alerting pattern (`BeUnconventionalHQ/scripts/substack-watcher.mjs:16, 90-119`).
- **Recommended Solution:** Standardize `sync-instagram.yml` on HQ's concurrency/rebase pattern, implement `scripts/site-status.mjs` wired into `pnpm site status`, and add `monitor-fleet.yml` with Resend `Idempotency-Key` deduplication and secret scrubbing.
- **Dependencies:** `DEPLOY-003` (stop false-positive GitHub Pages failures so signal-to-noise is clean).
- **Migration Risks:** Low; purely additive monitoring and concurrency safety fix.
- **Acceptance Criteria:** `pnpm site status` exits 0 when all sites are healthy and returns actionable structured output on simulated stale sync, SHA drift, or missing media; `sync-instagram.yml` shares `content-sync-push` and rebases cleanly; repeated identical failures send at most 1 alert per 6h window.
- **Required Regression Tests:** Offline unit tests for `site-status.mjs` covering SHA drift, staleness thresholds, token-age warnings, incident-ID deduplication, hysteresis suppression on tick 1, and secret scrubbing.
- **Required Owner Input:** Confirm operator `ALERT_EMAIL` and whether alerts should deliver via Resend email, deduplicated GitHub Issues, or both.

---

### MONOREPO-001: Parked HQ Workflows in `sites/be-unconventional-hq/workflows-parked/` Fail on pnpm & Miss Newer HQ Automation
> **Target Milestone:** `M6` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `MONOREPO-001`
- **Priority:** `P1`
- **Verification Status:** Confirmed Defect (verified via `sites/be-unconventional-hq/workflows-parked/README.md` & `hq-*.yml` vs `BeUnconventionalHQ/.github/workflows/`)
- **Evidence:** `sites/be-unconventional-hq/workflows-parked/README.md:18-21` records that every parked workflow failed at `pnpm/action-setup` (`"No pnpm version is specified"`). Furthermore, `workflows-parked/` holds only 10 stale Oct 12 files, omitting 4 active HQ workflows (`deploy-dispatch-kit.yml`, `deploy-social-blast.yml`, `deploy-substack-relay.yml`, `automation-alert.yml`) and missing `CMS-003` DST dual-cron logic in `hq-deploy.yml`.
- **Relevant Repository:** `HeyThisIsAndrew/hey-this-is-andrew`
- **Commit SHA:** `a787dd8`, `449f092` (`hey-this-is-andrew`)
- **Affected Files:** `sites/be-unconventional-hq/workflows-parked/*.yml`, `.github/workflows/*.yml`
- **Affected Routes:** N/A (CI/CD automation)
- **Existing Behavior:** Parked workflows are stale, fail `pnpm/action-setup`, target root paths, and omit Worker deploy and DST-safe midnight rebuild workflows.
- **Expected Behavior:** At Milestone 1 cutover, newly authored `.github/workflows/hq-*.yml` files install `pnpm@10.18.3` via root `package.json` `packageManager`, scope triggers to `sites/be-unconventional-hq/**`, cover all 14 HQ workflows, and stagger sync crons away from personal-site crons.
- **Root Cause:** Workflows were copied directly from `BeUnconventionalHQ` in `326da6c` and parked in `a787dd8` after failing monorepo `pnpm` CI.
- **Recommended Solution:** Replace `workflows-parked/` with newly authored `.github/workflows/hq-*.yml` derived from Milestone 0 `BeUnconventionalHQ/.github/workflows/*.yml` (`>= 30bf5551`) using `pnpm/action-setup@v4`, `--filter beunconventionalhq...`, path filters, and an `HQ_MONOREPO_ACTIVE` gate.
- **Dependencies:** `HQ-MIGRATION-003`, `MONOREPO-002`.
- **Migration Risks:** Unfiltered workflows could trigger unintended cross-site builds, or `GITHUB_TOKEN` sync pushes could skip `hq-deploy.yml` unless wired via `workflow_run`.
- **Acceptance Criteria:** All monorepo `hq-*.yml` workflows validate on PRs, skip cleanly when HQ files are unchanged, and pass `workflow_dispatch` dry-runs.
- **Required Regression Tests:** GitHub Actions dry-run tests for `hq-ci.yml`, `hq-sync-*.yml`, and `hq-deploy.yml` (including `deploy-lifecycle.test.mjs`).
- **Required Owner Input:** Approve unified vs dedicated `CLOUDFLARE_API_TOKEN` and HQ secret naming in `hey-this-is-andrew`.

---

### MONOREPO-006: Local `hey-this-is-andrew` `main` Diverged (`[ahead 6, behind 52]`) From `origin/main` (`32671c8`)
> **Target Milestone:** `M0` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`)) | **Overlap Cluster:** `C-14` (Primary Anchor; cross-references `PERSONAL-007`)

- **ID:** `MONOREPO-006`
- **Priority:** `P1`
- **Verification Status:** Confirmed Defect (verified via `git branch -vv`, `git rev-list --left-right --count HEAD...origin/main`, and `git status --short` on `2026-12-23`)
- **Evidence:** Local `hey-this-is-andrew` `main` sits at `7f9b591` (`[ahead 6, behind 52]` relative to `origin/main` `32671c8`, which merged `feat/venomslab-v5` and automated Instagram syncs), AND the local working tree contains dirty/untracked `sites/hey-this-is-andrew/src/data/social-latest.json`, deleted/added `sites/hey-this-is-andrew/public/social-thumbs/*.jpg`, and untracked `sites/venomslab/scripts/Deploy-Test-Preview.command`.
- **Relevant Repository:** `HeyThisIsAndrew/hey-this-is-andrew`
- **Commit SHA:** `7f9b591` (local `main`) vs `32671c8` (`origin/main`)
- **Affected Files:** `sites/hey-this-is-andrew/src/data/social-latest.json`, `sites/hey-this-is-andrew/public/social-thumbs/*`, `sites/venomslab/**`
- **Affected Routes:** All monorepo sites (branch divergence affects Phase 3 PR branching & Milestone 1 HQ import)
- **Existing Behavior:** Local `main` is 52 commits behind `origin/main` with 6 local snapshot commits and uncommitted local social-thumb churn.
- **Expected Behavior:** Before Phase 3 code edits or Milestone 1 HQ consolidation, local `main` is cleanly reconciled with `origin/main` (`32671c8+`) so feature/cutover branches never carry 52-commit rebase conflicts against `venomslab-v5` or `social-latest.json`.
- **Root Cause:** Automated remote syncs and `feat/venomslab-v5` merged on GitHub `origin/main` while local `main` accumulated 6 local `social-latest` commits and working-tree thumb updates.
- **Recommended Solution:** Create Phase 3 and Milestone 1 branches directly from freshly fetched `origin/main` (`32671c8+`) after Andrew reconciles or drops the redundant local `social-latest` commits/dirty thumbs (never overwriting remote `venomslab-v5` work).
- **Dependencies:** Owner confirmation on local `social-latest.json` / `Deploy-Test-Preview.command` disposition.
- **Migration Risks:** Branching Phase 3 or HQ import from stale local `7f9b591` would cause 52-commit conflicts with `origin/main` (`32671c8`).
- **Acceptance Criteria:** Local `hey-this-is-andrew` `main` tracks `origin/main` cleanly with `0` ahead/behind drift before Phase 3 / Milestone 1 PRs are opened.
- **Required Regression Tests:** `pnpm check`, `pnpm test`, and `pnpm build` after reconciling `main` with `origin/main`.
- **Required Owner Input:** Confirm whether the 6 local `social-latest` commits and untracked `Deploy-Test-Preview.command` should be discarded/rebased onto `origin/main` (`32671c8`).

---

### NEWSLETTER-001
> **Target Milestone:** `M7` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** NEWSLETTER-001
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** Several newsletter modules in `BeUnconventionalHQ` (`30bf5551`) hardcode HQ brand identity: (1) `src/lib/newsletter-prefs.ts:24,25,144` hardcodes `LINK_FROM = 'noreply@beunconventionalhq.com'`, `DOMAIN = 'HQ_NEWSLETTER_PREFS_V1'`, and `newsletterName = 'THE HQ DISPATCH'`; (2) `dispatch-kit-worker/kit-draft.mjs:180` and `src/lib/dispatch-topics.ts:23` hardcode `TOPICS = ['film', 'tv', 'games', 'events']`; (3) `email/hq-dispatch/template.html:11,204,234,246-252,304-368` and `fyc-module.liquid.html:23,51` hardcode HQ URLs, motto, social links, `"Next on the road to the Oscars"`, and `"Anaheim, CA 92805"`; (4) `src/lib/dispatch-feed.ts:52-55` hardcodes HQ static image paths (`header-v3`, `fallback-v2`, `crown-a1`).
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/src/lib/newsletter-prefs.ts`, `BeUnconventionalHQ/src/lib/dispatch-topics.ts`, `BeUnconventionalHQ/dispatch-kit-worker/kit-draft.mjs`, `BeUnconventionalHQ/email/hq-dispatch/{template.html,fyc-module.liquid.html}`
- **Affected Routes:** `/newsletter`, `/dispatch.json`, `/dispatch.xml`, `POST /draft`
- **Existing Behavior:** Reusing the newsletter engine for another creator would send preference links from `noreply@beunconventionalhq.com` titled `"Your THE HQ DISPATCH topics"`, force the 4 HQ topics (`film, tv, games, events`), and leak HQ footer links/address if templates are not manually edited in every file.
- **Expected Behavior:** Newsletter logic accepts a validated `NewsletterConfig` (`newsletterName`, `senderEmail`, `hmacDomain`, `topics[]`, `timeZone`, `kitFormId`, `kitTopicsField`, `postalAddress`, `fycEnabled`) so zero HQ strings exist in shared code; creator-specific Liquid templates live under each site's `email/` folder.
- **Root Cause:** Built first for HQ's launch (`#266`, `#272`, `#273`, `#296`) with partial parameterization in `wrangler.jsonc` vars.
- **Recommended Solution:** Parameterize `newsletter-prefs.ts`, `dispatch-topics.ts`, `dispatch-boxes.ts`, and `kit-draft.mjs` from creator config; enforce a CI check failing if any non-HQ site's built `/dispatch.json` or email template contains `beunconventionalhq.com` or `THE HQ DISPATCH`.
- **Dependencies:** Creator Configuration Contract (`ARCHITECTURE-TARGET.md`), `PUBLISHING-001`.
- **Migration Risks:** Low for HQ if HQ's config passes its exact current defaults (`noreply@beunconventionalhq.com`, `HQ_NEWSLETTER_PREFS_V1`, `['film','tv','games','events']`) so existing 48-hour signed preference links remain valid across deploy.
- **Acceptance Criteria:** Two distinct creator configs render independent `/dispatch.json` feeds, preference emails, and Kit drafts with zero cross-brand strings or hardcoded topics; HQ's existing `hq-dispatch-email.test.mjs` and `dispatch-kit.test.mjs` remain 100% green.
- **Required Regression Tests:** Cross-brand isolation test verifying Creator B's `prefsEmail()`, `signPrefsToken()` (rejected by Creator A's verifier), `fillSlots()` with custom topics, and rendered email HTML contain zero HQ identifiers.
- **Required Owner Input:** Confirm which additional sites (if any) will opt into the Kit newsletter module; keep strictly optional (off by default).

---

### NEWSLETTER-003
> **Target Milestone:** `M0` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-03` (Related to primary `SECURITY-004`; cross-references `SECURITY-004`, `MONOREPO-005`)

- **ID:** NEWSLETTER-003
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/wrangler.jsonc:80-99` binds the production `KV` namespace (`39a5bcb599264b7b8cfffcd6c867bf16`, holding `subscriber:<email>` and `prefslink:<email>` keys) identically into both production and `previews`, and `src/actions/index.ts:294-324` writes directly to `KV` and Kit (`KIT_SYNC_SIGNUPS: "true"`) with no preview-environment write guard. Similarly, `scripts/kv-subscribers-to-kit.mjs:27-28` hardcodes HQ's account ID and KV namespace ID.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/wrangler.jsonc`, `BeUnconventionalHQ/src/actions/index.ts`, `BeUnconventionalHQ/scripts/kv-subscribers-to-kit.mjs`
- **Affected Routes:** `/_actions/subscribe`, `/_actions/newsletterLink`, `/_actions/newsletterPrefs`, `/api/subscribe`
- **Existing Behavior:** Submitting a newsletter form on a Cloudflare preview deployment writes into production's `KV` namespace and syncs to HQ's production Kit form (`9953749`), sending real confirmation emails. In a multi-creator platform, sharing a KV namespace or Kit API key across sites would cause direct subscriber leakage.
- **Expected Behavior:** Every newsletter-enabled creator has a dedicated Cloudflare KV namespace, dedicated Kit API key / form ID / custom field, and dedicated `NEWSLETTER_LINK_SECRET`. Preview builds set `CF_PREVIEW=1` (or check preview origin) and block/mock writes to production KV and Kit (`KIT_SYNC_SIGNUPS` forced off on preview hosts).
- **Root Cause:** Cloudflare Workers `previews` inherits production secrets and `wrangler.jsonc:95-98` explicitly points preview `KV` at the production namespace ID.
- **Recommended Solution:** Provision isolated KV namespaces per creator (plus separate preview KV or runtime preview kill-switch in `actions.subscribe` / `newsletterLink` / `newsletterPrefs`), never hardcode KV namespace IDs in migration scripts (read from CLI flag / creator config), and enforce creator-isolated secrets in CI.
- **Dependencies:** `SECURITY-AND-DEPLOYMENT.md` preview kill-switch policy, `CREATOR-ONBOARDING.md` provisioning automation.
- **Migration Risks:** Medium; adding a preview guard must still allow intentional local `astro dev` and CI Playwright tests (using Turnstile test keys) to exercise form validation cleanly.
- **Acceptance Criteria:** Submitting `/newsletter` on a `*.workers.dev` preview alias never writes to production `KV` or calls Kit API; no two creators share a KV namespace ID, Kit API key, or `NEWSLETTER_LINK_SECRET`.
- **Required Regression Tests:** Unit tests verifying preview runtime flag blocks Kit/Resend/production-KV writes; static config audit test verifying unique KV namespace IDs and secret names across all `sites/*/wrangler.jsonc`.
- **Required Owner Input:** Confirm whether HQ preview environments should mock newsletter submits (recommended) or use a dedicated staging KV namespace.

---

### ONBOARDING-001
> **Target Milestone:** `M7` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`))

- **ID:** `ONBOARDING-001`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (verified by reading `templates/site-starter/**` and `scripts/new-site.mjs`)
- **Evidence:** 1. `templates/site-starter/wrangler.jsonc:11` sets `"not_found_handling": "404-page"`, but `templates/site-starter/src/pages/` contains only `index.astro`, `about/index.astro`, and `gallery/index.astro` (no `404.astro`).
  2. `templates/site-starter/src/pages/gallery/index.astro:6-15` defines an unused dummy `photos` array with empty `src: ''` and renders `<PhotoElevator photos={[]} />`.
  3. `templates/site-starter/src/pages/about/index.astro:5` and `gallery/index.astro:10` hardcode `NEW_SITE` instead of importing `SITE.name`.
  4. `templates/site-starter/src/layouts/BaseLayout.astro:57` sets `privacyHref={homeUrl}` (no `/privacy/` page) and omits `og:image`, `twitter:card`, and full favicon set.
  5. `templates/site-starter/deploy/github-pages.yml` and `scripts/new-site.mjs:51-52` still scaffold a legacy GitHub Pages workflow instructing manual copying, contradicting the monorepo's Cloudflare Workers default.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `templates/site-starter/src/pages/gallery/index.astro`, `templates/site-starter/src/pages/about/index.astro`, `templates/site-starter/src/layouts/BaseLayout.astro`, `templates/site-starter/deploy/github-pages.yml`, `scripts/new-site.mjs`
- **Affected Routes:** `/404`, `/about/`, `/gallery/`, `/privacy/` on every newly scaffolded site
- **Existing Behavior:** Running `pnpm new-site <slug>` creates a starter site with broken 404 handling (missing `404.html`), an empty `PhotoElevator` component, hardcoded `NEW_SITE` titles on subpages, a privacy link pointing to `/`, and outdated GitHub Pages deploy scaffolding.
- **Expected Behavior:** `pnpm new-site <slug>` immediately produces a launch-ready baseline site with `404.astro`, `/privacy/` template, real placeholder asset wired into `PhotoElevator`, dynamic `SITE.name` titles across all pages, complete OG/favicon metadata, and Cloudflare Workers configuration without stale GitHub Pages files.
- **Root Cause:** `templates/site-starter/` was created early in the monorepo transition and only partially updated when `scripts/cloudflare.mjs` replaced GitHub Pages as the multi-site host.
- **Recommended Solution:** Add `404.astro` and `privacy/index.astro` to `templates/site-starter/src/pages/`, wire `src/assets/panel-art.jpg` into `gallery/index.astro` (or make gallery data-driven via `local-cms.config.mjs`), replace hardcoded `NEW_SITE` strings with `SITE.name`, add `og:image`/`twitter:card` defaults to `BaseLayout.astro`, and remove `deploy/github-pages.yml` from `site-starter` and `scripts/new-site.mjs`.
- **Dependencies:** Alignment with Agent B (`ARCHITECTURE-TARGET.md`) on the canonical `site.config.ts` structure.
- **Migration Risks:** Low; changes only affect `templates/site-starter/` and newly created sites (existing sites in `sites/*` are untouched).
- **Acceptance Criteria:** Running `pnpm new-site test-creator && pnpm cf build test-creator` succeeds with zero warnings, outputs `dist/404.html`, renders non-empty `PhotoElevator`, has zero occurrences of `NEW_SITE` in built HTML, and passes shared `audit-dist` checks.
- **Required Regression Tests:** Add an automated starter smoke test (in CI or `scripts/new-site.test.mjs`) that builds `templates/site-starter` and runs shared HTML/meta/404/link checks against its `dist/`.
- **Required Owner Input:** None.

---

### ONBOARDING-002
> **Target Milestone:** `M7` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`))

- **ID:** `ONBOARDING-002`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Gap` (verified via inspection of `scripts/new-site.mjs`, `scripts/site.mjs`, `scripts/cloudflare.mjs`, and `CLOUDFLARE.md`)
- **Evidence:** Creating and launching a new creator site today requires manual edits across 6+ disconnected files (`src/data/site.ts`, `src/styles/theme.css`, `local-cms.config.mjs`, `package.json`, `wrangler.jsonc`, `astro.config.mjs`), manual Cloudflare Dashboard domain/Turnstile steps, manual GitHub secret entry (with no per-site secret scoping in `cloudflare.yml:156-160`), and manual verification. `scripts/site.mjs:77` also prints `http://localhost:3000` even though `templates/site-starter` runs Astro's default port `4321` (`scripts/new-site.mjs:63`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `scripts/new-site.mjs`, `scripts/site.mjs`, `scripts/cloudflare.mjs`, `.github/workflows/cloudflare.yml`
- **Affected Routes:** All new creator sites (`sites/<slug>/**`)
- **Existing Behavior:** No schema-validated creator config contract, no idempotent `pnpm cf provision <site>` command, no `pnpm site doctor <site>` preflight validator, no per-site GitHub Environment secret isolation in `cloudflare.yml`, and inconsistent dev-server port messaging in `scripts/site.mjs`.
- **Expected Behavior:** Operators onboard a creator by editing one validated `site.config.ts` (public config only, strictly separated from secrets), running `pnpm site doctor <slug>` to check assets/config/DNS/secrets readiness, running `pnpm cf provision <slug>` to idempotently create isolated Worker/KV/R2 bindings, and deploying via per-site GitHub Environments (`prod-<slug>`).
- **Root Cause:** Tooling evolved organically to support 3-4 internal sites (`hey-this-is-andrew`, `netta`, `reelay`, `venomslab`) without a unified commercial onboarding CLI or multi-client secret isolation boundary.
- **Recommended Solution:** Implement the `site.config.ts` contract (specified by Agent B), extend `scripts/new-site.mjs` with `--preset` flags, add `pnpm site doctor <slug>` and `pnpm cf provision <slug>`, fix `scripts/site.mjs` port reporting, and update `cloudflare.yml` to use per-site GitHub Environments (`environment: prod-${{ matrix.site }}`) so each site's `RESEND_API_KEY`, `KIT_API_KEY`, and social tokens are strictly isolated.
- **Dependencies:** Agent B's `site.config.ts` Zod schema (`ARCHITECTURE-TARGET.md`) and Agent G's isolation rules (`SECURITY-AND-DEPLOYMENT.md`).
- **Migration Risks:** Moderate; transitioning `cloudflare.yml` to GitHub Environments requires copying existing `hey-this-is-andrew` secrets into `prod-hey-this-is-andrew` before removing repository-wide secret lookups.
- **Acceptance Criteria:** A fictional creator site (Milestone 8 acceptance test) can be scaffolded, configured via `site.config.ts`, validated with `pnpm site doctor`, provisioned with `pnpm cf provision`, previewed on a PR, and deployed to production without editing shared workflow YAML.
- **Required Regression Tests:** Unit tests for `site.config.ts` schema validation (rejecting secrets in public config, invalid URLs, invalid worker slugs >40 chars) and `scripts/cloudflare.mjs` provisioning dry-run tests.
- **Required Owner Input:** Confirm preference for per-site GitHub Environments (`prod-<slug>`) inside the monorepo vs separate client-owned GitHub repos for commercial clients.

---

### PERSONAL-001
> **Target Milestone:** `M5` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-04` (Primary Anchor; cross-references `SEO-001`, `PERSONAL-003`)

- **ID:** PERSONAL-001
- **Priority:** P1
- **Verification Status:** Verified Live (HTTP GET on both origins, 2026-12-23) + Source Verified
- **Evidence:** Live probes of `https://heythisisandrew.github.io/hey-this-is-andrew/` (`Cache-Control: max-age=600`, no `<meta name="build-sha">`, `/api/contact` returns HTTP 200 `application/octet-stream` `{"error":"not_configured","configured":false,...}`, `robots.txt` `Allow: /`, self-referencing canonical) vs. `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` (`Cache-Control: public, max-age=0, must-revalidate`, `<meta name="build-sha" content="ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e">`, `/api/contact` returns HTTP 200 `application/json` `{"status":"ok","configured":true,...}`, `robots.txt` `Allow: /`, self-referencing canonical).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `.github/workflows/deploy.yml`, `.github/workflows/cloudflare.yml`, `sites/hey-this-is-andrew/astro.config.mjs`, `sites/hey-this-is-andrew/package.json`, `sites/hey-this-is-andrew/public/robots.txt`
- **Affected Routes:** All personal-site routes (`/`, `/brands/*`, `/ccc/`, `/writing/*`, `/about/`, `/gear/`, `/work-with-me/`, `/links/`, `/api/contact`, `/api/youtube-webhook`, `/robots.txt`, `/sitemap-index.xml`)
- **Existing Behavior:** Two public origins simultaneously publish crawlable, self-canonicalized copies of the personal site; GitHub Pages lacks `PUBLIC_BUILD_SHA` stamping and cannot execute SSR routes (`/api/contact`, `/api/youtube-webhook`), while Cloudflare has no custom domain attached yet and cannot deliver CCC Resend emails without a verified sending domain (`CLOUDFLARE.md:173-175`).
- **Expected Behavior:** One canonical Cloudflare Workers production origin (ideally a custom domain with a verified Resend sending domain), with `PUBLIC_BUILD_SHA` stamped on all deploys and GitHub Pages either redirected or marked `noindex` with cross-origin canonicals during transition.
- **Root Cause:** Dual deployment workflows (`deploy.yml` and `cloudflare.yml`) were kept active in parallel during Cloudflare onboarding without consolidating canonical authority or attaching a custom domain.
- **Recommended Solution:** Attach Andrew's chosen custom domain to the `hey-this-is-andrew` Cloudflare Worker via `"siteUrl"` in `sites/hey-this-is-andrew/package.json`, verify the domain in Resend for `RESEND_FROM_EMAIL`, stamp `PUBLIC_BUILD_SHA` in `deploy.yml` while GH Pages remains online, and transition GitHub Pages to a canonical redirect stub while decoupling Reelay/Netta previews onto their dedicated Workers.
- **Dependencies:** Domain ownership/DNS access in Cloudflare, Resend domain verification, Agent F deployment runbook.
- **Migration Risks:** Dropping GitHub Pages before setting up redirects could break existing external links pointing to `heythisisandrew.github.io/hey-this-is-andrew/`; premature `noindex` on Cloudflare would deindex the target host.
- **Acceptance Criteria:** Single canonical origin returns 200 with matching `<link rel="canonical">`, `robots.txt` sitemap, `<meta name="build-sha">`, and working `/api/contact` JSON endpoint; secondary host redirects or carries `noindex` + cross-origin canonical.
- **Required Regression Tests:** Automated HTTP probe verifying `build-sha`, `canonical` host, `robots.txt`, and `GET /api/contact` JSON `configured: true` on production Worker.
- **Required Owner Input:** Confirm target custom domain (e.g., `heythisisandrew.com`) vs. keeping `workers.dev` interim canonical, and approve GitHub Pages redirect/retirement timeline.

---

### PERSONAL-002
> **Target Milestone:** `M2` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-05` (Related to primary `TEST-001`; cross-references `TEST-001`, `YOUTUBE-006`, `DEPLOY-003`)

- **ID:** PERSONAL-002
- **Priority:** P1
- **Verification Status:** Verified via GitHub CLI (`gh run list` / `gh run view 51401265882` / `50007420726`) + Source Verified
- **Evidence:** All 10+ recent `Deploy to GitHub Pages` workflow runs (`51401265882`, `51377698624`, `51344233896`, `50007420726`, etc.) show overall `conclusion: failure` because `Playwright E2E smoke` fails 4 tests (`e2e/hero.spec.ts:29` expecting `/^https?:\/\//` when receiving `/hey-this-is-andrew/writing/how-my-ugc-journey-is-going-and-how/`, and `e2e/build-navigation.spec.ts:74` hard-coding `.toHaveCount(1)` after a 6th Substack article made `remainingArticles` length 2), even though `Build site` and `Deploy to GitHub Pages` jobs succeed.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `e2e/hero.spec.ts`, `e2e/build-navigation.spec.ts`, `.github/workflows/deploy.yml`
- **Affected Routes:** `/`, `/writing/`, `/build/`
- **Existing Behavior:** Every scheduled content sync triggers a red `Deploy to GitHub Pages` failure alert, creating alert fatigue and masking real regressions.
- **Expected Behavior:** E2E smoke assertions accept both valid external `https://` links and internal hosted `/writing/<slug>/` links on hero post slides, and assert dynamic/minimum article card counts rather than hard-coded counts (matching HQ commit `4bdebf49`).
- **Root Cause:** Local Substack article hosting (`@andrew/content-pipeline`) changed `articleHref()` from external Substack URLs to internal `/writing/<slug>/` routes, and syncing a 6th article incremented `#articles .writing-card-link` from 1 to 2.
- **Recommended Solution:** Update `e2e/hero.spec.ts:29` to match `/^(https?:\/\/|\/.*\/writing\/)/` (or non-empty valid URL pattern) and update `e2e/build-navigation.spec.ts:74` to verify `count >= 1` (or read `articles.json.length - 4` dynamically).
- **Dependencies:** None.
- **Migration Risks:** Low; test-only update that restores trustworthy CI signal.
- **Acceptance Criteria:** `pnpm exec playwright test` passes 100% on desktop and mobile Chromium against a build containing 6+ Substack articles.
- **Required Regression Tests:** `e2e/hero.spec.ts` and `e2e/build-navigation.spec.ts` executed in CI on `ci.yml` and `deploy.yml`.
- **Required Owner Input:** None.

---

### PERSONAL-003
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-04` (Related to primary `PERSONAL-001`; cross-references `PERSONAL-001`, `SEO-001`)

- **ID:** PERSONAL-003
- **Priority:** P1
- **Verification Status:** Verified Live + Source Verified
- **Evidence:** `sites/hey-this-is-andrew/src/data/site.json:4` hardcodes `"url": "https://heythisisandrew.github.io/hey-this-is-andrew"`. `src/data/brand.ts:7-8` computes `PERSONAL_BRAND.linksUrl = "${site.url}/links/"`, and `src/pages/links.astro:48` passes `PERSONAL_BRAND.linksUrl` to `<QrDialog>`. On Cloudflare (`https://hey-this-is-andrew.heythisisandrewb.workers.dev/links/`), the QR code still encodes the GitHub Pages URL.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/data/site.json`, `sites/hey-this-is-andrew/src/data/brand.ts`, `sites/hey-this-is-andrew/src/pages/links.astro`
- **Affected Routes:** `/links/`
- **Existing Behavior:** Scanning the QR code on `/links/` on Cloudflare sends mobile visitors back to `https://heythisisandrew.github.io/hey-this-is-andrew/links/`.
- **Expected Behavior:** The `/links/` QR code encodes the active build's canonical origin (`new URL(Astro.url.pathname, Astro.site).href`), matching `BaseLayout`'s canonical URL logic.
- **Root Cause:** `brand.ts` reads static `site.json` instead of computing URLs from `Astro.site` + `import.meta.env.BASE_URL`.
- **Recommended Solution:** Compute `linksQrUrl` in `src/pages/links.astro` from `Astro.site` + `import.meta.env.BASE_URL` (falling back to `PERSONAL_BRAND.linksUrl` only when `Astro.site` is undefined), and update `site.json` once the canonical custom domain is locked.
- **Dependencies:** PERSONAL-001 (canonical origin decision).
- **Migration Risks:** Low; ensure printed/cached QR codes stay valid if GitHub Pages redirects to the new canonical domain.
- **Acceptance Criteria:** Built HTML for `/links/` on Cloudflare contains the Cloudflare/custom canonical URL in `QrDialog` `url` prop, with zero `github.io` references.
- **Required Regression Tests:** Add assertion to `scripts/audit-dist.mjs` verifying `/links/` QR payload URL matches `<link rel="canonical">`.
- **Required Owner Input:** Confirm canonical domain (same as PERSONAL-001).

---

### PERSONAL-004
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-13` (Primary Anchor; cross-references `HQ-XSITE-003`)

- **ID:** PERSONAL-004
- **Priority:** P1
- **Verification Status:** Verified Live (HTTP 301 probe on 2026-12-23) + Source Verified
- **Evidence:** `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro:22` defines `const HQ_COLLABORATIONS_URL = 'https://beunconventionalhq.com/collaborations'`; live probe on 2026-12-23 returned `301 -> https://beunconventionalhq.com/press` (live `/press` returns `200`, following HQ PRs #322/#324 at `30bf5551`). Additionally, line 24 defines `const HQ_SUBSTACK_URL = 'https://thisiscoffeetalk.substack.com/'` for HQ's Substack flip-card ("Written Criticism"), pointing HQ readers to Andrew's personal build-in-public newsletter instead of an HQ publication surface.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; HQ reference `30bf5551`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`
- **Affected Routes:** `/brands/be-unconventional-hq/`
- **Existing Behavior:** Press CTA hits a 301 redirect (`/collaborations`), and the HQ Masthead "Substack / Written Criticism" card routes to `thisiscoffeetalk.substack.com` (personal brand).
- **Expected Behavior:** Press CTA links directly to `https://beunconventionalhq.com/press`, and HQ platform cards link exclusively to BE Unconventional HQ surfaces (preserving strict brand identity separation).
- **Root Cause:** HQ renamed `/collaborations` to `/press` in PR #322/#324 (`30bf5551`) after `/brands/be-unconventional-hq.astro` was authored; personal Substack URL was reused as a placeholder in the HQ platform strip.
- **Recommended Solution:** Update `HQ_COLLABORATIONS_URL` to `HQ_PRESS_URL = 'https://beunconventionalhq.com/press'`, and replace the `thisiscoffeetalk.substack.com` card on `/brands/be-unconventional-hq/` with HQ's canonical newsletter/dispatch or `/intel` archive URL (confirmed with Andrew).
- **Dependencies:** HQ `30bf5551` live `/press` route (verified 200).
- **Migration Risks:** Minimal; direct canonical link eliminates unnecessary redirect latency and brand confusion.
- **Acceptance Criteria:** Zero `/collaborations` or `thisiscoffeetalk.substack.com` links remain inside `/brands/be-unconventional-hq/`'s HQ platform strip; `https://beunconventionalhq.com/press` resolves with HTTP 200.
- **Required Regression Tests:** Link-check test verifying HQ outbound links on `/brands/be-unconventional-hq/` match HQ's canonical routes.
- **Required Owner Input:** Confirm which HQ URL should replace the third platform flip-card (`beunconventionalhq.com/newsletter`, `beunconventionalhq.com/intel`, or HQ Substack if one exists).

---

### PERSONAL-005
> **Target Milestone:** `M2` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-12` (Primary Anchor; cross-references `SECURITY-006`)

- **ID:** PERSONAL-005
- **Priority:** P1
- **Verification Status:** Verified Live + Source Verified
- **Evidence:** `sites/hey-this-is-andrew/src/pages/privacy.astro:25,31-34,43-47,71` states `"This is a static site"`, `"If you email me through a link on this site, your message opens in your own email client and is sent as a regular email. Nothing is stored on a server in between"`, and `"Last updated: September 2026"`. Meanwhile, live Cloudflare Worker `src/pages/api/contact.ts` processes JSON `POST` form payloads server-side via the Resend API (`https://api.resend.com/emails`), and `/work-with-me/` links to a Google Forms intake (`docs.google.com/forms/...`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/privacy.astro`
- **Affected Routes:** `/privacy/`
- **Existing Behavior:** Privacy policy inaccurately tells visitors that no server ever processes contact submissions.
- **Expected Behavior:** Plain-language privacy policy accurately discloses Cloudflare Workers hosting, server-side contact inquiry forwarding via Resend (name, email, venue, service, message forwarded solely to answer the inquiry and not stored in a marketing database), Substack newsletter handling, and external Google Forms intake on `/work-with-me/`, with an updated revision date.
- **Root Cause:** `/privacy/` was written in September 2026 before the Cloudflare Workers adapter and `/api/contact` Resend endpoint were introduced in November 2026.
- **Recommended Solution:** Update the `"When you share your email"` / `"Contact forms"` copy in `src/pages/privacy.astro` (zero em dashes) and update the `"Last updated"` date upon Phase 3 deployment.
- **Dependencies:** PERSONAL-001 (final hosting/Resend configuration).
- **Migration Risks:** Low; legal/trust improvement.
- **Acceptance Criteria:** `/privacy/` accurately describes Cloudflare Workers + Resend contact form forwarding and Substack/Google Forms third-party links with zero em dashes and current date.
- **Required Regression Tests:** `audit-dist.mjs` checks zero em dashes and valid markup on `/privacy/`.
- **Required Owner Input:** Approve updated privacy policy wording before publishing.

---

### PERSONAL-009
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`))

- **ID:** PERSONAL-009
- **Priority:** P1
- **Verification Status:** Verified Live + Source Verified
- **Evidence:** `sites/hey-this-is-andrew/src/pages/about.astro:29-34` renders `<StorefrontCTA label="Referrals and kit" />`, which displays the rotating `BannerRotator` containing Amazon Storefront, Mint Mobile, inKind, Fetch, Instacart, and Rakuten affiliate/referral links (`rel="noopener noreferrer sponsored"`). Inside `src/components/StorefrontCTA.astro:90-165`, `REFERRAL_DISCLOSURE` (`"As an Amazon Associate, I earn from qualifying purchases. Some links below are affiliate or referral links at no extra cost to you."`) is rendered ONLY inside the `<dialog>` modal (line 128) and is invisible on the `/about/` page unless the visitor clicks `"All referrals"`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/StorefrontCTA.astro`, `sites/hey-this-is-andrew/src/pages/about.astro`
- **Affected Routes:** `/about/`
- **Existing Behavior:** Visitors clicking affiliate/referral CTAs directly from the `/about/` rotating banner see no visible FTC / Amazon Associates disclosure on the page.
- **Expected Behavior:** A concise, visible monochrome disclosure (`REFERRAL_DISCLOSURE`) renders directly beneath `BannerRotator` whenever `StorefrontCTA` is mounted on a page without an adjacent page-level disclosure (such as `/about/`), matching `/gear/` and homepage `#gear`.
- **Root Cause:** `/gear/` had its own top and bottom disclosure banners, so moving `StorefrontCTA` onto `/about/` left the modal-only disclosure hidden at rest.
- **Recommended Solution:** Add an optional `showDisclosure?: boolean` prop (default `true`, set `false` on `/gear/` where page disclosures already frame it) to `StorefrontCTA.astro` rendering `<p class="storefront-disclosure font-mono">{REFERRAL_DISCLOSURE}</p>` directly under `BannerRotator`.
- **Dependencies:** None.
- **Migration Risks:** Minimal (~24px vertical addition below the `/about/` rotator).
- **Acceptance Criteria:** Visible text matching `REFERRAL_DISCLOSURE` is present in the non-modal DOM of `/about/` immediately adjacent to the rotating referral banner.
- **Required Regression Tests:** Playwright assertion verifying `[data-affiliate-disclosure]` or visible disclosure text is rendered on `/`, `/gear/`, and `/about/`.
- **Required Owner Input:** None.

---

### PUBLISHING-002
> **Target Milestone:** `M6` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** PUBLISHING-002
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/social-blast-worker/wrangler.jsonc:5,53-56` binds `BLAST_STATE` to Durable Object SQLite class `BlastState` on Worker `hq-social-blast` (`OBJECT_NAME = 'social-blast-v1'` in `worker.mjs:26`), storing `seeded`, `item:<guid>`, `rot:<platform>:<type>`, `threads:token`, `outbox`, and `alert:fatal`. `dispatch-kit-worker/wrangler.jsonc:5,39-42` binds `KIT_STATE` to `KitDraftState` (`dispatch-kit-v1`). Deploying a newly named Worker or resetting migrations without migrating state loses all dedup history and the refreshed Threads token.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/social-blast-worker/{worker.mjs,blast.mjs,wrangler.jsonc}`, `BeUnconventionalHQ/dispatch-kit-worker/{worker.mjs,wrangler.jsonc}`
- **Affected Routes:** `POST /blast`, `POST /draft`, scheduled crons
- **Existing Behavior:** State is bound tightly to the exact Cloudflare Worker name (`hq-social-blast`, `hq-dispatch-kit`), Durable Object class name (`BlastState`, `KitDraftState`), and SQLite migration tag (`v1`).
- **Expected Behavior:** Cutover of HQ into the monorepo preserves existing `hq-social-blast` and `hq-dispatch-kit` Worker names and DO SQLite namespaces in place (or executes a verified state export/import + initial-seed verification before enabling triggers), guaranteeing zero duplicate posts and uninterrupted Threads daily token refresh.
- **Root Cause:** Cloudflare Durable Object storage is scoped per Worker script and DO class migration.
- **Recommended Solution:** Keep exact Worker names (`hq-social-blast`, `hq-dispatch-kit`), DO bindings (`BLAST_STATE`, `KIT_STATE`), class names (`BlastState`, `KitDraftState`), and migration tag (`v1`) during monorepo cutover; add a read-only `/state-export` (HMAC-authenticated) or pre-cutover `--inspect` check proving previously posted GUIDs remain settled; if any legacy KV dedup namespace exists, import its keys into DO storage as settled prior to cutover.
- **Dependencies:** `PUBLISHING-001`, Milestone 0 HQ consolidation plan (`HQ-BASELINE-AND-MIGRATION.md`).
- **Migration Risks:** High: renaming the Worker or dropping `migrations: [{ tag: "v1", new_sqlite_classes: ["BlastState"] }]` would create an empty DO. While `blast.mjs:134-142` would re-seed the current 20 feed items without posting them, any refreshed `threads:token`, `outbox`, or `rot:*` history would be lost, and if `seeded` were somehow pre-set without `item:<guid>` records, stories under 72h old would duplicate-post.
- **Acceptance Criteria:** Post-cutover `POST /blast` with `{"inspect": true}` returns `action: "nothing-new"` against HQ's live `/dispatch.json`, confirms `threads:token` present, and posts zero duplicates on the next cron tick.
- **Required Regression Tests:** Cutover dry-run test verifying pre-existing `item:<guid>` records block reposting even within `MAX_AGE_HOURS`, and `requeueForLive()` never clears `posted` or `unknown` statuses.
- **Required Owner Input:** Explicit owner approval before transferring `hq-social-blast` and `hq-dispatch-kit` deploy workflows from `BeUnconventionalHQ` repo to monorepo.

---

### SECURITY-005
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-09` (Related to primary `INSTAGRAM-001`; cross-references `INSTAGRAM-001`, `INSTAGRAM-002`, `INSTAGRAM-003`, `CONTENT-002`, `CONTENT-004`, `MONITORING-001`)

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

### SECURITY-007
> **Target Milestone:** `M1` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-07` (Primary Anchor; cross-references `SHARED-001`, `SHARED-002`, `SHARED-003`, `CONFIG-002`)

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

### SEO-001
> **Target Milestone:** `M5` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-04` (Related to primary `PERSONAL-001`; cross-references `PERSONAL-001`, `PERSONAL-003`)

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

### SHARED-001
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-07` (Related to primary `SECURITY-007`; cross-references `SECURITY-007`, `SHARED-002`, `SHARED-003`, `CONFIG-002`)

- **ID:** `SHARED-001`
- **Priority:** `P1`
- **Verification Status:** Verified (direct source inspection of `packages/ui/src/CommandPalette.astro` and `sites/hey-this-is-andrew/src/pages/api/search.json.ts`)
- **Evidence:** `packages/ui/src/CommandPalette.astro` line 12 sets `emptyHint = 'Try a title, a studio, or a franchise.'`, line 24 imports `./assets/logo-mark.webp` (HQ mark), line 148 hardcodes `timeZone: 'America/Los_Angeles'`, lines 288-292 & 319 hardcode HQ `'video'`/`'hub'` handling, lines 430-478 hardcode `defaultResults()` to `event`/`article`/`video`/`hub` (`hubCategory`), and lines 548 & 576 reference `window.__hqScrollLock`. Meanwhile, `sites/hey-this-is-andrew/src/pages/api/search.json.ts` emits types `'page' | 'article' | 'project' | 'goal' | 'gear'`, which do not match `upcomingEvents`, `video`, or `hub`.
- **Relevant Repository:** `hey-this-is-andrew` (monorepo `packages/ui` and `sites/hey-this-is-andrew`) and `BeUnconventionalHQ`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ)
- **Affected Files:** `packages/ui/src/CommandPalette.astro`, `packages/ui/src/assets/logo-mark.webp`, `sites/hey-this-is-andrew/src/pages/api/search.json.ts`, `BeUnconventionalHQ/src/lib/search-rank.ts`
- **Affected Routes:** All full-chrome routes on `hey-this-is-andrew` (`/`, `/about/`, `/gear/`, `/brands/`, `/ccc/`, `/writing/`, `/build/`, `/latest/`) and any future site importing `CommandPalette.astro`
- **Existing Behavior:** Shared `CommandPalette.astro` bundles HQ's logo fallback image into every consuming site, applies HQ-specific empty-query buckets (`upcomingEvents`, `hub`, `video`) that miss personal-site types (`project`, `goal`, `gear`), uses Fuse-only character matching (which HQ already replaced with deterministic `rankSearch()` in `src/lib/search-rank.ts`), and checks `window.__hqScrollLock`.
- **Expected Behavior:** `CommandPalette.astro` accepts brand-neutral props (`fallbackImageSrc`, `timezone`, `defaultBuckets`, `emptyHint`, `startLabel`), bundles zero brand-specific image assets, uses shared deterministic `rankSearch()` scoring, and uses a brand-neutral scroll-lock module from `@andrew/ui/scripts/scroll-lock.ts`.
- **Root Cause:** `CommandPalette.astro` was copied from `BeUnconventionalHQ` into `@andrew/ui` without fully stripping HQ's asset, default mix, timezone, and global scroll-lock assumptions.
- **Recommended Solution:** Remove `packages/ui/src/assets/logo-mark.webp`, parameterize `fallbackImage`, `timezone`, and `defaultBuckets` via props (driven by `CreatorSiteConfigV1.modules.search`), extract HQ's deterministic `src/lib/search-rank.ts` into `@andrew/ui/scripts/search-rank.ts`, and replace `window.__hqScrollLock` with `@andrew/ui/scripts/scroll-lock.ts`.
- **Dependencies:** `CONFIG-001` (`CreatorSiteConfigV1.modules.search`)
- **Migration Risks:** Changing `CommandPalette` props requires updating `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro` and any HQ migration consumer simultaneously; deterministic ranker must remain backward-compatible with simple `{ id, title, url, type }` indices.
- **Acceptance Criteria:** (1) `packages/ui/src/assets/logo-mark.webp` is deleted; (2) `grep` finds zero `hq` or `America/Los_Angeles` literals inside `CommandPalette.astro`; (3) opening empty search on `hey-this-is-andrew` renders configured personal-site buckets (`article`, `project`, `goal`, `page`) with the personal brand fallback mark.
- **Required Regression Tests:** Unit test in `packages/ui/scripts/command-palette.test.mjs` covering custom `defaultBuckets` & `rankSearch`; Playwright E2E test verifying Cmd+K open/close, keyboard navigation, and non-HQ fallback image on `hey-this-is-andrew`.
- **Required Owner Input:** Confirm desired default empty-query bucket order for `hey-this-is-andrew` (e.g., `article`, `video`, `project`, `page`).

---

### SHARED-002
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-07` (Related to primary `SECURITY-007`; cross-references `SECURITY-007`, `SHARED-001`, `SHARED-003`, `CONFIG-002`)

- **ID:** `SHARED-002`
- **Priority:** `P1`
- **Verification Status:** Verified (direct source inspection of `packages/ui/src/PhotoElevator.astro` lines 49-58)
- **Evidence:** `packages/ui/src/PhotoElevator.astro` lines 54-56 declare default props: `kicker = 'Photography'`, `title = 'Shot on the job.'`, `lede = 'Bar and beverage photography. The work behind Capture Create Caffeinate. Available for select photography work.'`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/PhotoElevator.astro`, `templates/site-starter/src/pages/gallery/index.astro`, `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro`
- **Affected Routes:** Any site using `PhotoElevator.astro` without overriding `kicker`/`title`/`lede` (including `templates/site-starter/gallery/`, future Sip the Magic page, and client sites)
- **Existing Behavior:** If a consumer omits `title` or `lede`, the shared `@andrew/ui` component renders Capture Create Caffeinate branding copy verbatim.
- **Expected Behavior:** `PhotoElevator.astro` contains zero brand-specific default strings (`title` and `lede` default to empty/omitted or generic neutral labels passed explicitly by each site), while preserving 100% of its protected layout, 4-col/2-col vertical elevator motion, and camera dolly zoom mechanics.
- **Root Cause:** `PhotoElevator.astro` was extracted from `sites/hey-this-is-andrew` into `@andrew/ui` while retaining CCC's original inline copy as prop defaults.
- **Recommended Solution:** Change defaults in `packages/ui/src/PhotoElevator.astro` to neutral/empty (`kicker = ''`, `title = ''`, `lede = ''`) and pass CCC's explicit strings from `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro` (and Sip the Magic's explicit strings from the STM page in Phase 3). Do not touch CSS, column alternation, or zoom math.
- **Dependencies:** Protected component preservation rules in `DESIGN-PRESERVATION.md`
- **Migration Risks:** Low if `PhotographyPortfolio.astro` explicitly passes the existing CCC strings; high if any CSS/DOM wrapper around `SectionHeader` shifts height when `lede` is omitted.
- **Acceptance Criteria:** (1) Zero occurrences of `Capture Create Caffeinate` or `Bar and beverage` in `packages/ui/src/PhotoElevator.astro`; (2) `hey-this-is-andrew` CCC and homepage photography elevator render byte-identical copy and layout; (3) Sip the Magic and `site-starter` render their own brand copy with zero CCC leakage.
- **Required Regression Tests:** Unit assertion checking zero brand literals in `packages/ui/src/PhotoElevator.astro`; Playwright visual + zoom regression test for `PhotoElevator` on desktop (`1440px`) and mobile (`390px`).
- **Required Owner Input:** None (preserves existing CCC copy on CCC/HTIA pages while cleaning the shared component).

---

### SHARED-003
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-07` (Related to primary `SECURITY-007`; cross-references `SECURITY-007`, `SHARED-001`, `SHARED-002`, `CONFIG-002`)

- **ID:** `SHARED-003`
- **Priority:** `P1`
- **Verification Status:** Verified (direct inspection of `packages/ui/package.json` lines 45-58, `packages/ui/src/venomslab/OsHeader.astro`, `LabFooter.astro`, `packages/tokens/themes/venomslab.css`, and `scripts/cloudflare.mjs` lines 160-223)
- **Evidence:** `packages/ui/package.json` exports 14 `./venomslab/*` entries; `packages/ui/src/venomslab/OsHeader.astro` lines 48 & 66 hardcode `"V_SYSTEM // 001 VENOMSLAB"`, `"VENOM'S LAB"`, `#45D6A0`, and Venomslab routes (`/lab-notes`, `/the-subject`, `/acquisitions`); `LabFooter.astro` lines 24-26 & 69 hardcode `VENOMSLAB`, `INDEPENDENT EXPERIMENTAL ARCHIVE`, and `venomslab_intro_seen`. `packages/tokens/themes/venomslab.css` stores Venomslab's 9-hex palette in `@andrew/tokens`. Because `scripts/cloudflare.mjs` `changed()` rebuilds every site depending on `@andrew/ui` or `@andrew/tokens`, editing Venomslab components triggers CI rebuilds and deploys for `hey-this-is-andrew`, `netta-henna-and-feathered-soul`, and `reelay`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/venomslab/*` (14 files), `packages/ui/package.json`, `packages/tokens/themes/venomslab.css`, `sites/venomslab/src/layouts/BaseLayout.astro`, `sites/venomslab/src/pages/**`
- **Affected Routes:** All `sites/venomslab` routes (`/`, `/experiments/`, `/venom-theory/`, `/lab-notes/`, `/archive/`, `/the-subject/`, `/acquisitions/`, `/research-log/`, `/specimens/`, `/observations/`, `/terminal/`) and CI deploy pipeline for all monorepo sites
- **Existing Behavior:** Site-specific Venomslab UI components and theme CSS live inside shared packages (`@andrew/ui` and `@andrew/tokens`), violating `@andrew/ui/README.md`'s rule ("no brand value is written inside a shared component") and widening `pnpm cf changed` blast radius.
- **Expected Behavior:** All 14 Venomslab components reside in `sites/venomslab/src/components/` and Venomslab's theme palette resides in `sites/venomslab/src/styles/theme.css`. Editing Venomslab touches only `sites/venomslab/**` and rebuilds only `venomslab`.
- **Root Cause:** Venomslab components were placed in `packages/ui/src/venomslab/` during rapid prototyping rather than kept site-local.
- **Recommended Solution:** Move `packages/ui/src/venomslab/*` to `sites/venomslab/src/components/` (and `venomslab.css` + `packages/tokens/themes/venomslab.css` into `sites/venomslab/src/styles/`), remove `./venomslab/*` exports from `packages/ui/package.json`, and update imports inside `sites/venomslab/src/**`.
- **Dependencies:** None
- **Migration Risks:** Low; grep confirms zero non-Venomslab sites import `@andrew/ui/venomslab/*` or `@andrew/tokens/themes/venomslab.css`. Note `origin/main` (`32671c8`) merged venomslab-v4/v5 updates, so rebase/sync with `origin/main` before moving files in Phase 3.
- **Acceptance Criteria:** (1) `packages/ui/src/venomslab/` and `packages/tokens/themes/venomslab.css` no longer exist; (2) `pnpm --filter venomslab build` and `sites/venomslab/scripts/*.test.mjs` pass; (3) `pnpm cf changed` for a Venomslab component change outputs `["venomslab"]` only.
- **Required Regression Tests:** `sites/venomslab/scripts/{dna-navigation,entrance,sculptures}.test.mjs`, `scripts/cloudflare.test.mjs`, plus CI check banning brand names in `packages/`.
- **Required Owner Input:** None (zero visual or functional change to Venomslab).

---

### SHARED-005
> **Target Milestone:** `M3` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`))

- **ID:** `SHARED-005`
- **Priority:** `P1`
- **Verification Status:** Verified (direct source diff between `sites/hey-this-is-andrew` `7f9b5919` and `BeUnconventionalHQ` `30bf5551`)
- **Evidence:** Four critical platform modules have diverged across the two repos: (1) `sites/hey-this-is-andrew/src/lib/youtube-start.ts` (136 lines) is a stale verbatim port of HQ's `youtube-start.ts` (171 lines), missing HQ's `alreadyLoaded`, `unmute`, and `originOf()` (`YOUTUBE_ORIGINS`) fixes; (2) `BeUnconventionalHQ/src/components/SubstackGallery.astro` (532 lines) is behind `packages/ui/src/SubstackGallery.astro` (652 lines), missing native `<dialog closedby="any">` and `widestRendition(img)` `srcset` support; (3) `BeUnconventionalHQ/src/lib/story-type.ts` (`4a197371`) unified content classification for site+social+newsletter, while monorepo lacks a shared classifier; (4) `BeUnconventionalHQ/src/lib/low-priority-modules.mjs` (`b64b2c92`) defers non-critical scripts behind first paint (`fetchpriority="low"`), absent from monorepo sites.
- **Relevant Repository:** `hey-this-is-andrew` and `BeUnconventionalHQ`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ)
- **Affected Files:** `sites/hey-this-is-andrew/src/lib/youtube-start.ts`, `BeUnconventionalHQ/src/lib/youtube-start.ts`, `BeUnconventionalHQ/src/lib/embed-pause.ts`, `packages/ui/src/SubstackGallery.astro`, `BeUnconventionalHQ/src/components/SubstackGallery.astro`, `BeUnconventionalHQ/src/lib/story-type.ts`, `BeUnconventionalHQ/src/lib/low-priority-modules.mjs`
- **Affected Routes:** All pages with YouTube embeds, Substack galleries, or article/video feeds across both sites
- **Existing Behavior:** Bug fixes in HQ (YouTube embed origin safety, `alreadyLoaded`/`unmute`, unified content labels, low-priority module deferral) do not reach `hey-this-is-andrew` or client sites, and `@andrew/ui` improvements (`SubstackGallery`) do not reach HQ.
- **Expected Behavior:** Each capability has a single authoritative shared module in `@andrew/ui`, `@andrew/content-pipeline`, or `@andrew/automation`, tested once and consumed by both sites.
- **Root Cause:** Independent parallel development across two repositories (`BeUnconventionalHQ` and `hey-this-is-andrew`) with manual copy-paste porting instead of shared workspace packages.
- **Recommended Solution:** Promote HQ's latest `youtube-start.ts` + `embed-pause.ts` into `@andrew/ui/scripts/`, promote `story-type.ts` (parameterized) into `@andrew/content-pipeline/classifier`, promote `low-priority-modules.mjs` + `minify-inline-scripts.mjs` into shared Astro build hooks, and switch `hey-this-is-andrew` (Phase 3) and `BeUnconventionalHQ` (post-M4 consolidation) to import them directly.
- **Dependencies:** `@andrew/ui` and `@andrew/content-pipeline` updates; HQ consolidation plan (Agent A)
- **Migration Risks:** Medium; `youtube-start.ts` and `embed-pause.ts` guard iOS Safari playback and Hard Rules 3/4/11/12; keep HQ's exact unit tests running against the shared modules.
- **Acceptance Criteria:** (1) `sites/hey-this-is-andrew/src/lib/youtube-start.ts` deleted in favor of `@andrew/ui/scripts/youtube-start.ts`; (2) HQ's `youtube-start.test.mjs`, `embed-pause.test.mjs`, and `story-type.test.mjs` pass against the shared package exports; (3) zero duplicated copies remain after HQ consolidation.
- **Required Regression Tests:** Ported `youtube-start.test.mjs`, `embed-pause.test.mjs`, `story-type.test.mjs`, and `packages/ui/scripts/article-components.test.mjs`.
- **Required Owner Input:** None.

---

### SHARED-007
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-16` (Primary Anchor; cross-references `MONOREPO-004`)

- **ID:** `SHARED-007`
- **Priority:** `P1`
- **Verification Status:** Verified (direct inspection of `BeUnconventionalHQ/package.json` at `30bf5551`, `sites/*/package.json`, and `templates/site-starter/package.json`)
- **Evidence:** `BeUnconventionalHQ` commit `b7f40f51` upgraded to `astro ^7.5.3`, `@astrojs/cloudflare ^14.4.11` (deliberately staying on v14 because v15 replaces wrangler), and `@astrojs/react ^7.1.11`. Monorepo `packages/ui`, `packages/local-cms`, `templates/site-starter`, and `sites/{hey-this-is-andrew,netta-henna-and-feathered-soul,venomslab,reelay}` remain on `astro ^7.3.1` and `@astrojs/cloudflare 14.3.4`. Furthermore, `BeUnconventionalHQ` pulls in `react`, `react-dom`, `@astrojs/react` (for only 2 `.tsx` files: dev-only `LocalCmsApp.tsx` and `DesktopCalendar.tsx`), `tailwindcss`/`@tailwindcss/vite` (single `@import 'tailwindcss'`), and `sanity`/`@sanity/astro`/`@sanity/client`, whereas all other monorepo sites have zero React/Tailwind/Sanity dependencies.
- **Relevant Repository:** `hey-this-is-andrew` and `BeUnconventionalHQ`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ, commit `b7f40f51`)
- **Affected Files:** `packages/ui/package.json`, `packages/local-cms/package.json`, `templates/site-starter/package.json`, `sites/*/package.json`, `BeUnconventionalHQ/package.json`, `pnpm-lock.yaml`
- **Affected Routes:** Build & runtime dependency graph for all sites
- **Existing Behavior:** Framework version skew exists between HQ (`7.5.3` / CF `14.4.11`) and the monorepo (`7.3.1` / CF `14.3.4`), and migrating HQ without strict opt-in boundaries could inadvertently leak React, Tailwind, or Sanity into shared packages or starter sites.
- **Expected Behavior:** Monorepo aligns on `astro ^7.5.3` and `@astrojs/cloudflare ^14.4.11` (never v15 until wrangler replacement is evaluated), while `@andrew/tokens`, `@andrew/ui`, `@andrew/local-cms`, `@andrew/content-pipeline`, `@andrew/site-config`, `@andrew/automation`, and `templates/site-starter` remain 100% free of React, Tailwind, and Sanity SDK dependencies.
- **Root Cause:** Separate repo dependency maintenance and HQ's historical use of React/Tailwind/Sanity prior to its local-JSON pivot.
- **Recommended Solution:** Upgrade monorepo Astro and `@astrojs/cloudflare` to match HQ (`^7.5.3` / `^14.4.11`) during Phase 3, keep HQ's React (`DesktopCalendar.tsx`, `LocalCmsApp.tsx`), Tailwind, and dev Sanity dependencies strictly scoped inside `sites/be-unconventional-hq/package.json`, and enforce a CI dependency-boundary check on `templates/site-starter` and lightweight client sites.
- **Dependencies:** None (Phase 3 dependency alignment)
- **Migration Risks:** Low for Astro `7.3.1` -> `7.5.3` and CF adapter `14.3.4` -> `14.4.11` (already proven in HQ production); high if someone accidentally upgrades `@astrojs/cloudflare` to v15 without updating `scripts/cloudflare.mjs`.
- **Acceptance Criteria:** (1) Monorepo sites build and pass `astro check` on `astro ^7.5.3` and `@astrojs/cloudflare ^14.4.11`; (2) CI confirms zero `react`, `tailwindcss`, or `@sanity/*` packages in `packages/*` or `templates/site-starter` dependency trees.
- **Required Regression Tests:** `pnpm build`, `pnpm check`, `pnpm test`, `scripts/cloudflare.test.mjs`, plus automated dependency-tree guard test.
- **Required Owner Input:** None (explicitly honors HQ's `b7f40f51` decision to stay on `@astrojs/cloudflare` v14).

---

### SHARED-008
> **Target Milestone:** `M4` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-11` (Related to primary `CAROUSEL-001`; cross-references `CAROUSEL-001`, `A11Y-006`, `DESIGN-001`, `DESIGN-002`, `YOUTUBE-005`)

- **ID:** `SHARED-008`
- **Priority:** `P1`
- **Verification Status:** Verified (direct inspection of `BeUnconventionalHQ` commits `8fa7a7e8`, `d61837b3`, `666db58e`, `d3d0bcf1`, `b69df68c`, `src/components/tiles/{ArtTile,ShortsPlayerRail}.astro`, `src/lib/inline-player.ts`, `src/styles/modules/{navbar,footer,a11y,hub-tiles}.css` vs `packages/ui/src/{Nav,Footer}.astro`)
- **Evidence:** HQ PRs #322-#327 introduced production-proven UX/a11y upgrades not yet available in `@andrew/ui`: (1) 4K nav link centering (`#navbar .nav-subrow-inner { max-width: none; }`) and edge-to-edge footer (`8fa7a7e8`); (2) unified left-origin single link hover and equal-width no-All filter row (`d61837b3`); (3) WCAG 2.5.8 `::before` block-axis hit-area expansion (`inset-block: -5px`) and dual-halo `:focus-visible` (`src/styles/modules/a11y.css`); (4) unified `ArtTile` / `CinematicPlayMark` video cards and `ShortsPlayerRail` + `inline-player.ts` (desktop inline player + mobile portrait/landscape `<dialog class="short-dialog">` with blurred sibling glow, `666db58e`/`d3d0bcf1`/`b69df68c`). Currently `@andrew/ui/Footer.astro` caps `.footer-inner` at `max-width: var(--maxw)`, and `@andrew/ui` has no `VideoCard` or `ShortsOverlay` export.
- **Relevant Repository:** `hey-this-is-andrew` (`packages/ui`) and `BeUnconventionalHQ` (source reference)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ)
- **Affected Files:** `packages/ui/package.json`, `packages/ui/src/Nav.astro`, `packages/ui/src/Footer.astro`, `packages/ui/src/FilterTabs.astro`, `packages/ui/src/styles/base.css`, and new exports `packages/ui/src/{VideoCard,ShortsOverlay,CinematicPlayMark}.astro` & `packages/ui/src/scripts/inline-player.ts`
- **Affected Routes:** All `@andrew/ui`-consuming routes on `hey-this-is-andrew` (especially `/`, `/latest/`, `/brands/`) at `320px`..`3840px`
- **Existing Behavior:** `@andrew/ui` lacks tokenized `VideoCard` and `ShortsOverlay` components needed for the approved A2 Phase 3 personal-site elevation, and `Nav`/`Footer`/`base.css` lack HQ's 4K edge-to-edge centering (`8fa7a7e8`), single link hover (`d61837b3`), and block-axis WCAG 2.5.8 touch-target expansion (`a11y.css`).
- **Expected Behavior:** `@andrew/ui` exports tokenized `VideoCard.astro`, `CinematicPlayMark.astro`, `ShortsOverlay.astro`, and `scripts/inline-player.ts` per the exact TypeScript/DOM/CSS contracts in `ARCHITECTURE-TARGET.md` Section 5, and updates `Nav.astro`, `Footer.astro`, and `base.css` while preserving 100% of `hey-this-is-andrew`'s dark monochrome identity, `BrandAccordion`, and `PhotoElevator`.
- **Root Cause:** HQ PRs #322-#327 shipped in the standalone `BeUnconventionalHQ` repository between Dec 17 and Dec 23 after the initial `@andrew/ui` extraction.
- **Recommended Solution:** Implement the Section 5 component specs in `@andrew/ui` during Phase 3 using `@andrew/tokens` exclusively (zero hardcoded red hexes), keeping all new components opt-in subpath exports so lightweight sites (`reelay`, `netta`, `site-starter`) incur zero extra JS/CSS.
- **Dependencies:** `SHARED-005` (`youtube-start.ts` update in `@andrew/ui/scripts/`), Agent D's `DESIGN-PRESERVATION.md` baseline screenshots
- **Migration Risks:** Medium; `Nav.astro` and `Footer.astro` are consumed by `hey-this-is-andrew`, `netta-henna-and-feathered-soul`, `reelay`, and `site-starter`; changes must be backward-compatible via optional props (`layout?: 'classic' | 'masthead-centered'`) and tested across all consuming sites at `320px`..`3840px`.
- **Acceptance Criteria:** (1) `VideoCard.astro`, `CinematicPlayMark.astro`, `ShortsOverlay.astro`, and `scripts/inline-player.ts` exported from `@andrew/ui` with zero brand literals; (2) Shorts overlay obeys Hard Rules 3 & 4 (sibling `.short-dialog-glow`, `about:blank` teardown, permanent "Watch on YouTube" link); (3) 4K (`2560px`, `3840px`) nav links remain centered and footer aligns cleanly; (4) `BrandAccordion` and `PhotoElevator` pass all visual/behavioral preservation checks.
- **Required Regression Tests:** Unit tests in `packages/ui/scripts/`, Playwright 9-viewport checks (`320`..`3840`, plus mobile landscape `844x390`) for `Nav`, `Footer`, `VideoCard`, and `ShortsOverlay`, and cross-site build verification on `reelay`, `netta`, `venomslab`, and `site-starter`.
- **Required Owner Input:** Owner already approved A2 design direction (2026-12-23); confirm whether `hey-this-is-andrew` adopts `layout="masthead-centered"` or retains `layout="classic"` with 4K centering polish.

---

### STM-001
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-10` (Related to primary `STM-002`; cross-references `STM-002`, `PERSONAL-010`, `STM-003`)

- **ID:** `STM-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (filesystem + code + git log)`
- **Evidence:** `ls sites/hey-this-is-andrew/src/assets/sip-the-magic/` returned `No such file or directory`. `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro` lines 16-52 expect 4 files (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`) and set `noindex={true}`. `sites/hey-this-is-andrew/src/data/brands.json` lines 85-97 mark `sip-the-magic` as `"comingSoon": true`, `"url": ""`, `"cta": ""`. Both `fix/sip-the-magic-dev-nov18` (`c919c156`) and `fix/sip-the-magic-elevator-nov18` (`a0c2df91`) are already merged into `main`, with zero assets committed on any branch.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro`, `sites/hey-this-is-andrew/src/data/brands.json`, `sites/hey-this-is-andrew/src/data/nav.ts`, `sites/hey-this-is-andrew/astro.config.mjs`
- **Affected Routes:** `/brands/sip-the-magic/`, `/brands/`, `/` (`#directory`)
- **Existing Behavior:** `/brands/sip-the-magic/` is unlisted (`noindex, nofollow`), excluded from sitemap and navigation, renders a developer placeholder badge (`Hero photo pending: src/assets/sip-the-magic/king-arthur-carrousel.jpg`), and renders an empty `PhotoElevator` fallback message.
- **Expected Behavior:** Once owner assets and/or verified Instagram sync are configured, `/brands/sip-the-magic/` renders a real hero image and populated `PhotoElevator` drink diaries, and transitions cleanly from `comingSoon` to a public, indexed Brands destination.
- **Root Cause:** Page scaffolding and `PhotoElevator` integration were merged from Nov 18 branches without committing the 4 photography files or connecting an isolated STM Instagram sync.
- **Recommended Solution:** Keep `/brands/sip-the-magic/` gated behind `noindex` until assets/sync are supplied; commit the 4 starter photos in `src/assets/sip-the-magic/` as the permanent fallback seed, wire `src/lib/stm-instagram.ts`, and execute the launch checklist in `BRAND-INTEGRATIONS.md` Section 2.3.C.
- **Dependencies:** `STM-002`, `STM-003`, `INSTAGRAM-001`, owner asset delivery.
- **Migration Risks:** Low; keeping `noindex` until media is present prevents search engines from indexing a pending placeholder page.
- **Acceptance Criteria:** `/brands/sip-the-magic/` renders non-empty hero art and `PhotoElevator` tiles with zero `.stm-hero-pending` badges or `.photo-empty` notices, and passes `audit-dist.mjs` once promoted.
- **Required Regression Tests:** Playwright test verifying `/brands/sip-the-magic/` renders hero image (`naturalWidth > 0`), `PhotoElevator` columns and zoom interaction, and zero pending badges; unit test asserting zero CCC images leak into STM `PhotoElevator`.
- **Required Owner Input:** Provide the 4 Disney photography files (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`) and confirm public launch readiness.

---

### STM-003
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-10` (Related to primary `STM-002`; cross-references `STM-002`, `STM-001`, `PERSONAL-010`)

- **ID:** `STM-003`
- **Priority:** `P1`
- **Verification Status:** `Verified (code inspection of PhotoElevator.astro and sip-the-magic.astro)`
- **Evidence:** `packages/ui/src/PhotoElevator.astro` lines 19-33 (`DisplayPhoto` interface) support `caption`, `location`, `permalink`, `video`, and `videoSrc`, but do not expose structured `publishedAt` dates, carousel slide counts (`slideCount`), or multi-slide zoomed navigation (`slides[]`), nor a `View on Instagram` permalink link when zoomed on non-video photo/carousel posts (lines 216-231 state `Photos get none`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `packages/ui/src/PhotoElevator.astro`, `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro`, `sites/hey-this-is-andrew/src/lib/stm-instagram.ts` (new in Phase 3)
- **Affected Routes:** `/brands/sip-the-magic/`
- **Existing Behavior:** `PhotoElevator` cannot display post publish dates cleanly outside overloading `location`, cannot step through multi-image carousel slides when zoomed, and hides Instagram permalink links on photo/carousel posts.
- **Expected Behavior:** `PhotoElevator` preserves all existing protected presentation/animations/scroll mechanics while accepting optional backwards-compatible `publishedAt`, `slideCount`, and `slides[]` props so STM Drink Diaries display self-hosted carousel covers, Reel thumbnails, captions, dates, and canonical Instagram permalinks with 3-tier graceful fallback.
- **Root Cause:** `PhotoElevator` was originally built for single-frame CCC photos and Reels without carousel slide arrays or photo-post permalink actions.
- **Recommended Solution:** Extend `DisplayPhoto` in `packages/ui/src/PhotoElevator.astro` with strictly optional props (`publishedAt?: string`, `slideCount?: number`, `slides?: { image: ImageMetadata; alt?: string }[]`, `showPermalinkForPhotos?: boolean`), keeping default behavior 100% identical for existing homepage and `/kit/` callers.
- **Dependencies:** `INSTAGRAM-001`, `INSTAGRAM-003`, Agent D `DESIGN-PRESERVATION.md` `PhotoElevator` invariants.
- **Migration Risks:** Medium; modifying `PhotoElevator.astro` could regress homepage photography elevator if new markup alters reel heights, WAAPI loop transforms, or zoom dolly geometry. Keep all additions opt-in and scoped to the zoomed HUD/actions overlay.
- **Acceptance Criteria:** Homepage `PhotoElevator` renders pixel-and-behavior identical to baseline; STM `PhotoElevator` displays 1 tile per Instagram post, shows `1 / N` indicator for carousels with zoom slide navigation, renders Reel posters with `Play` / `Watch on Instagram`, and retains last-known-good self-hosted media if Instagram API fails.
- **Required Regression Tests:** Playwright visual/behavioral tests on both homepage `PhotoElevator` (regression guard) and `/brands/sip-the-magic/` `PhotoElevator` (carousel zoom, date/caption display, permalink link, reduced motion).
- **Required Owner Input:** Confirm whether STM photo zoom overlay should show full caption text or first-line summary + `View on Instagram`.

---

### TEST-001
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-05` (Primary Anchor; cross-references `PERSONAL-002`, `YOUTUBE-006`, `DEPLOY-003`)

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

### TEST-002
> **Target Milestone:** `M1` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-06` (Related to primary `DEPLOY-001`; cross-references `DEPLOY-001`)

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

### YOUTUBE-001
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-08` (Related to primary `YOUTUBE-002`; cross-references `YOUTUBE-002`, `CONTENT-003`, `YOUTUBE-004`)

- **ID:** `YOUTUBE-001`
- **Priority:** `P1`
- **Verification Status:** `Verified (code + git diff + live feed)`
- **Evidence:** `sites/hey-this-is-andrew/src/data/videos.json` on local `main` (`7f9b591`) stops at `0LxIkwrVjOI` (`2026-12-01T16:00:28+00:00`), `origin/main` (`ae0a27b`, synced at `b8e92ed`) has `ZAHS9X72oUQ` (`2026-12-14T16:11:06+00:00`), while dirty `sites/hey-this-is-andrew/src/data/social-latest.json` (`generated_at: 2026-12-23T16:05:03Z`) keeps `latest.youtube` frozen at `uyTtp7sUYGU` (`2026-11-26T05:44:09Z`) and `totals.youtube.subscribers` frozen at `411`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `main`), `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (`origin/main`)
- **Affected Files:** `sites/hey-this-is-andrew/src/data/videos.json`, `sites/hey-this-is-andrew/src/data/social-latest.json`, `sites/hey-this-is-andrew/src/lib/latest-content.ts`, `sites/hey-this-is-andrew/src/lib/social-latest.ts`, `sites/hey-this-is-andrew/src/components/PressSection.astro`
- **Affected Routes:** `/`, `/latest/`, `/about/#press`, `/links/`
- **Existing Behavior:** Two separate YouTube snapshots (`videos.json` via GitHub Actions and `social-latest.json` via external machine commits) diverge in freshness; external `social-latest.json` updates refresh Instagram/Facebook metrics while leaving YouTube videos/Shorts/totals frozen at late November.
- **Expected Behavior:** A single authoritative YouTube sync pipeline updates long-form videos, Shorts, and channel totals from one source of truth with consistent timestamps.
- **Root Cause:** `sync-youtube.mjs` updates only `videos.json` (Atom feed without stats/Shorts), while an unversioned external process updates `social-latest.json` whose YouTube step is no longer refreshing.
- **Recommended Solution:** Consolidate YouTube ingestion (videos, Shorts, optional channel totals) in `@andrew/content-pipeline/src/youtube/` writing `videos.json` (and optionally refreshing YouTube totals in `social-latest.json` or a dedicated `youtube-totals.json` read by `PressSection.astro`).
- **Dependencies:** `YOUTUBE-002` (YouTube Data API v3 integration in `@andrew/content-pipeline`).
- **Migration Risks:** Low; preserve existing `videos.json` schema keys (`id`, `title`, `description`, `published_at`, `url`, `thumbnail`, `imageSrcset`) during transition so existing consumers remain backwards-compatible.
- **Acceptance Criteria:** After one sync run, `videos.json` and Press Kit YouTube totals reflect the newest public uploads and current channel stats without manual commits from an external machine.
- **Required Regression Tests:** Unit test asserting consolidated sync emits matching newest video ID, Shorts array, and non-stale timestamps; `social-latest.test.mjs` updated to validate unified YouTube data contract.
- **Required Owner Input:** Confirm whether the external `social-latest.json` generator should stop managing `latest.youtube` and `totals.youtube` once consolidated YouTube sync is live.

---

### YOUTUBE-002
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-08` (Primary Anchor; cross-references `CONTENT-003`, `YOUTUBE-001`, `YOUTUBE-004`)

- **ID:** `YOUTUBE-002`
- **Priority:** `P1`
- **Verification Status:** `Verified (code + live Atom feed comparison)`
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs` lines 22-24 fetch `https://www.youtube.com/feeds/videos.xml?playlist_id=UULFNn5badDO7pbspeS6noInCw` (15-item limit) and lines 129-148 (`mergeVideos`) perform a pure union that never removes deleted/private/unlisted IDs. Live channel feed (`channel_id=UCNn5badDO7pbspeS6noInCw`) returned 5 recent Shorts (`LdYEVdPMa74`, `-338FyxzqmQ`, `8DXzfqyK6JE`, `w6AHIZFgu14`, `IIlvw2V3qCI`) invisible to `sync-youtube.mjs`.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `30bf5551` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs`, `sites/hey-this-is-andrew/scripts/youtube-sync.test.mjs`, `packages/content-pipeline/src/index.ts`
- **Affected Routes:** `/`, `/latest/`, `/links/`
- **Existing Behavior:** Any video later deleted, privated, or unlisted on YouTube stays in `videos.json` indefinitely; Shorts, live status, durations, tags, and view counts are never captured.
- **Expected Behavior:** YouTube sync uses YouTube Data API v3 (with UULF Atom fallback when no API key is configured) to paginate channel uploads, classify `video` vs `short` vs `live` explicitly, and prune or hide deleted/private/unlisted videos.
- **Root Cause:** `sync-youtube.mjs` relies solely on YouTube's undocumented 15-item `UULF` Atom feed and an append-only `mergeVideos` function.
- **Recommended Solution:** Port `BeUnconventionalHQ/scripts/sync-youtube.mjs` upload-ID collection and `videos.list` batching into `packages/content-pipeline/src/youtube/`, adding authoritative privacy/deletion reconciliation (mark absent/non-public IDs `visibility: 'removed'` or exclude from public output) while keeping `UULF` Atom as a non-destructive fallback when `YOUTUBE_API_KEY` is absent.
- **Dependencies:** `YOUTUBE_API_KEY` repository secret; `@andrew/content-pipeline` package export.
- **Migration Risks:** Medium; a partial API failure during pagination must NEVER trigger mass pruning (require `ok: true` full upload pagination before marking any ID removed, matching HQ's `collectPlaylistMembership` safety rule).
- **Acceptance Criteria:** Privated/deleted test fixture ID is excluded from rendered public videos on full API pass; partial API failure preserves existing snapshot; Shorts and long-form uploads are accurately classified.
- **Required Regression Tests:** Offline unit tests in `packages/content-pipeline/scripts/youtube-pipeline.test.mjs` testing full-pass deletion pruning, partial-failure retention, Shorts vs long-form vs live classification, and keyless Atom fallback.
- **Required Owner Input:** Add `YOUTUBE_API_KEY` secret to `HeyThisIsAndrew/hey-this-is-andrew` repository secrets (can reuse existing Google Cloud YouTube Data API v3 key).

---

### YOUTUBE-003
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-01` (Related to primary `SECURITY-003`; cross-references `SECURITY-003`, `SHARED-004`, `CONTENT-001`, `DEPLOY-004`)

- **ID:** `YOUTUBE-003`
- **Priority:** `P1`
- **Verification Status:** `Verified (code + package.json + workflow inspection)`
- **Evidence:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` lines 29-64 omit HMAC verification of `X-Hub-Signature` even though `.github/workflows/renew-websub.yml` line 30 sends `hub.secret=$WEBSUB_SECRET`; line 34 reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` `getSecret()`; `sites/hey-this-is-andrew/package.json` lines 17-20 omit `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` from `cloudflare.secrets`; `.github/workflows/sync-youtube.yml` lines 13-14 do not filter `client_payload.source`.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ` commit `33e072e3`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `sites/hey-this-is-andrew/package.json`, `.github/workflows/cloudflare.yml`, `.github/workflows/sync-youtube.yml`, `.github/workflows/renew-websub.yml`
- **Affected Routes:** `/api/youtube-webhook`
- **Existing Behavior:** Real-time WebSub push notifications cannot dispatch GitHub Actions because `GITHUB_DISPATCH_TOKEN` is never uploaded to the Cloudflare Worker and is read via `process.env`; if a token were set, any unauthenticated POST could trigger CI because HMAC signatures are never verified.
- **Expected Behavior:** `/api/youtube-webhook` verifies `X-Hub-Signature` / `X-Hub-Signature-256` using constant-time HMAC against `WEBSUB_SECRET` (via `astro:env/server` `getSecret()`), rejects invalid/unsigned POSTs with 401/403, dispatches to `HeyThisIsAndrew/hey-this-is-andrew` checking `res.ok`, and `sync-youtube.yml` filters `client_payload.source != 'substack'`.
- **Root Cause:** Initial webhook stub was copied without HQ's security hardening (`33e072e3`) or Astro 6/7 Cloudflare `getSecret()` wiring, and secrets were never registered in `package.json` `cloudflare.secrets` or `cloudflare.yml`.
- **Recommended Solution:** Port HQ's constant-time WebSub HMAC verification pattern into `youtube-webhook.ts` using `getSecret('WEBSUB_SECRET')` and `getSecret('GITHUB_DISPATCH_TOKEN')`, add both secrets to `sites/hey-this-is-andrew/package.json` `cloudflare.secrets` and `.github/workflows/cloudflare.yml`, and add `if: github.event_name != 'repository_dispatch' || github.event.client_payload.source != 'substack'` to `sync-youtube.yml`.
- **Dependencies:** `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` secrets configured in GitHub Actions and Cloudflare Worker.
- **Migration Risks:** Low; rejecting unsigned POSTs immediately blocks spoofed triggers while legitimate Google PubSubHubbub deliveries include `X-Hub-Signature` whenever subscribed with `hub.secret`.
- **Acceptance Criteria:** Unsigned or bad-signature POST to `/api/youtube-webhook` returns HTTP 401/403; valid HMAC-signed POST triggers `content-published` dispatch (`source: 'youtube-websub'`); `renew-websub.yml` succeeds with HTTP 202/204.
- **Required Regression Tests:** Unit test for `youtube-webhook.ts` verifying GET `hub.challenge` handshake, constant-time HMAC accept/reject cases, missing secret fail-closed behavior, and non-2xx GitHub dispatch error handling.
- **Required Owner Input:** Confirm `WEBSUB_SECRET` and a minimal-scope fine-grained `GITHUB_DISPATCH_TOKEN` (`contents: write` on `HeyThisIsAndrew/hey-this-is-andrew`) are populated in repository secrets.

---

### YOUTUBE-006
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-05` (Related to primary `TEST-001`; cross-references `TEST-001`, `PERSONAL-002`, `DEPLOY-003`)

- **ID:** `YOUTUBE-006`
- **Priority:** `P1`
- **Verification Status:** `Verified (GitHub Actions run log 50007420726)`
- **Evidence:** `gh run view 50007420726 -R HeyThisIsAndrew/hey-this-is-andrew --log-failed` shows `Deploy to GitHub Pages` (`workflow_run` triggered by `Sync YouTube videos` run `50007338845`) failed 4 Playwright tests (`e2e/hero.spec.ts:29` failed expecting `/^https?:\/\//` when slide #5 was internal `/hey-this-is-andrew/writing/how-my-ugc-journey-is-going-and-how/`, plus `e2e/build-navigation.spec.ts:58`). Every scheduled sync `workflow_run` on `deploy.yml` currently ends red.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `9af47b968223466776c42118f7bd1e3a6bb5c021` (CI run head) / `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`e2e/hero.spec.ts`)
- **Affected Files:** `e2e/hero.spec.ts`, `e2e/build-navigation.spec.ts`, `.github/workflows/deploy.yml`
- **Affected Routes:** `/`, `/build/`, `/writing/`
- **Existing Behavior:** `Sync YouTube videos` (and Substack/Instagram syncs) successfully trigger `deploy.yml` via `workflow_run`, and GitHub Pages deploys, but the workflow reports `failure` every hour because `e2e/hero.spec.ts:29` rejects self-hosted internal `/writing/<slug>/` article URLs.
- **Expected Behavior:** Post-sync `Deploy to GitHub Pages` and `Deploy to Cloudflare` workflows pass green when valid internal `/writing/` articles appear in the Hero carousel.
- **Root Cause:** `e2e/hero.spec.ts:29` was written when Substack articles linked externally (`https://thisiscoffeetalk.substack.com/...`), before `@andrew/content-pipeline` began rendering internal `/writing/<slug>/` pages.
- **Recommended Solution:** Update `e2e/hero.spec.ts:29` to assert `href` matches `/^(https?:\/\/|\/)/` (valid absolute HTTPS or base-prefixed internal route) and diagnose/fix `e2e/build-navigation.spec.ts:58` so scheduled `workflow_run` pipelines produce trustworthy green/red signals.
- **Dependencies:** None.
- **Migration Risks:** Very low; test assertion update only.
- **Acceptance Criteria:** `pnpm exec playwright test e2e/hero.spec.ts e2e/build-navigation.spec.ts` passes locally and on `workflow_run` after `Sync YouTube videos`.
- **Required Regression Tests:** Existing `e2e/hero.spec.ts` and `e2e/build-navigation.spec.ts` executed on both base `/` (Cloudflare) and `/hey-this-is-andrew/` (GitHub Pages).
- **Required Owner Input:** None.

---

## 5. Priority P2 Findings (Medium-Priority Polish, Performance, Lifecycle & Hardening) (41 Findings)

### A11Y-004
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### A11Y-005
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### A11Y-006
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-11` (Related to primary `CAROUSEL-001`; cross-references `CAROUSEL-001`, `DESIGN-001`, `DESIGN-002`, `SHARED-008`, `YOUTUBE-005`)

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

### CCC-002
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`))

- **ID:** `CCC-002`
- **Priority:** `P2`
- **Verification Status:** `Verified (code inspection + prior DNS audit)`
- **Evidence:** `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro` lines 64-200 (`FALLBACK_PORTFOLIO_PHOTOS`) hardcode `permalink: 'https://capturecreatecaffeinate.com/'` on every fallback entry, which returned `NXDOMAIN` in `docs/antigravity-branch-implementation-plan.md` line 64. `sites/hey-this-is-andrew/src/data/ccc.ts` line 33 sets `export const CCC_REEL_URL = '';`, hiding the `"Watch the reel"` CTA in `ccc.astro` line 284.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro`, `sites/hey-this-is-andrew/src/data/ccc.ts`
- **Affected Routes:** `/`, `/ccc/`
- **Existing Behavior:** If synced CCC Instagram photos are unavailable, fallback `PhotoElevator` items carry dead `https://capturecreatecaffeinate.com/` permalinks; on `/ccc/`, the Video section omits its Reel CTA because `CCC_REEL_URL` is empty.
- **Expected Behavior:** Fallback portfolio items link only to live canonical destinations (`CCC_PORTFOLIO` or `/ccc/`), and `/ccc/` shows `"Watch the reel"` once Andrew supplies the live CCC Instagram Reel URL.
- **Root Cause:** Placeholder custom domain was never registered/pointed via DNS, and `CCC_REEL_URL` remained pending owner input.
- **Recommended Solution:** Replace all `https://capturecreatecaffeinate.com/` references in `PhotographyPortfolio.astro` with `CCC_PORTFOLIO` (`https://the.fotoapp.co/capturecreatecaffeinate`) or `${base}/ccc/`; populate `CCC_REEL_URL` once supplied by Andrew.
- **Dependencies:** Owner input for `CCC_REEL_URL` (and whether `capturecreatecaffeinate.com` will ever be purchased).
- **Migration Risks:** Minimal.
- **Acceptance Criteria:** Zero `capturecreatecaffeinate.com` dead links remain in `src/`; `CCC_REEL_URL` renders a valid external link when populated and remains cleanly hidden if intentionally empty.
- **Required Regression Tests:** `audit-dist.mjs` / unit assertion banning dead `capturecreatecaffeinate.com` links until DNS resolves.
- **Required Owner Input:** Supply canonical CCC Reel URL for `CCC_REEL_URL` (or confirm keeping it hidden) and confirm whether `https://the.fotoapp.co/capturecreatecaffeinate` remains the canonical external portfolio URL.

---

### CCC-003
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`))

- **ID:** `CCC-003`
- **Priority:** `P2`
- **Verification Status:** `Verified (code inspection + prior branch audit)`
- **Evidence:** `sites/hey-this-is-andrew/src/components/ccc/CccInquiryModal.astro` lines 82-89 offer 5 service options (`Photo + vertical reel bundle`, `Half-day photo session`, `Vertical reel add-on`, `Events or multi-day coverage`, `Other / Let's talk`) with no explicit commercial photo/video licensing option. `sites/hey-this-is-andrew/src/pages/ccc.astro` links Portfolio CTAs exclusively to `https://the.fotoapp.co/capturecreatecaffeinate`, which returned HTTP 200 but failed to render visible gallery images in headless checks (`docs/antigravity-branch-implementation-plan.md` line 64).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/ccc/CccInquiryModal.astro`, `sites/hey-this-is-andrew/src/pages/ccc.astro`
- **Affected Routes:** `/ccc/`
- **Existing Behavior:** Commercial prospects seeking image/video licensing must pick `"Other / Let's talk"`, and visitors clicking Portfolio leave the site for a third-party Foto.app gallery whose rendering reliability is unverified.
- **Expected Behavior:** Commercial inquiry options clearly cover photography sessions, vertical video/reels, event coverage, and photo/video licensing; `/ccc/` keeps its curated portfolio strictly separate from the chronological Instagram feed while optionally offering an on-page curated gallery powered by shared `@andrew/ui/PhotoElevator.astro` (`src/assets/ccc/*` only).
- **Root Cause:** Inquiry dropdown was streamlined to 5 options from the original venue pitch deck; shared `PhotoElevator` was wired only on the homepage (`PhotographyPortfolio.astro`) and `/brands/sip-the-magic/`.
- **Recommended Solution:** Add `Photo / video licensing & commercial usage` to `#ccc-service` in `CccInquiryModal.astro`, verify `the.fotoapp.co/capturecreatecaffeinate` in a real browser, and evaluate adding a curated-only `PhotoElevator` portfolio drawer/section on `/ccc/` using exclusively `src/assets/ccc/*` assets (zero chronological IG bleed).
- **Dependencies:** Owner confirmation on Foto.app vs self-hosted curated gallery.
- **Migration Risks:** Low; strictly separate curated `src/assets/ccc/*` from chronological `instagram-feed.json`.
- **Acceptance Criteria:** `#ccc-service` includes licensing option and passes it accurately in `/api/contact` JSON payload and `mailto:` fallback; `/ccc/` never imports `getInstagramPhotos()`.
- **Required Regression Tests:** Unit/static check asserting `src/pages/ccc.astro` does not import `lib/instagram.ts`; Playwright test selecting the licensing option and verifying payload/draft content.
- **Required Owner Input:** Confirm whether Foto.app remains the primary external portfolio link or if `/ccc/` should add an on-page curated `PhotoElevator` gallery.

---

### CCC-004
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`))

- **ID:** `CCC-004`
- **Priority:** `P2`
- **Verification Status:** `Verified (git log + code inspection + docs/ccc-regression-report.md)`
- **Evidence:** `git log -n 5 ccc-overhaul` shows `ccc-overhaul` (`66e8438`) predates `main` (`7f9b591`), which already absorbed its 5-field modal, shared `FlipCard`, and layout fixes (`CCC-01` through `CCC-07`). `sites/hey-this-is-andrew/src/pages/ccc.astro` lines 1451-1532 now stack `.ccc-pricing-list` above `.ccc-pricing-media` on mobile (`< 900px`) and use `--flip-track-w` on desktop, but `docs/ccc-regression-report.md` and `docs/antigravity-branch-implementation-plan.md` note that mobile 3-tile fit, keyboard `FlipCard` Contact reachability, and real-device 4K motion still require pinned regression assertions.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`), `66e8438` (`ccc-overhaul`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/ccc.astro`, `packages/ui/src/FlipCard.astro`, `e2e/ccc-overhaul.spec.ts`
- **Affected Routes:** `/ccc/`
- **Existing Behavior:** Legacy branch `ccc-overhaul` remains open/unpruned even though superseded by `main`; mobile package card ordering, keyboard Contact activation on flipped `FlipCard` tiles, and reduced-motion dock `inert` focus handoff lack comprehensive cross-viewport assertions.
- **Expected Behavior:** `/ccc/` mobile layout keeps package `FlipCard` tiles above decorative media with comfortable touch targets, keyboard users can flip every card and activate `Contact` reliably, reduced-motion disables all scroll transforms/opacity fades, and obsolete `ccc-overhaul` branch is retired once parity is verified.
- **Root Cause:** Iterative Nov 8-27 fixes landed directly on `main` without closing out `ccc-overhaul` or expanding `e2e/ccc-overhaul.spec.ts` to cover keyboard Contact + 9-viewport geometry.
- **Recommended Solution:** Keep `main`'s `ccc.astro` as baseline (do not merge outdated `ccc-overhaul`), add Playwright regression tests for mobile package-before-photo DOM/visual order, keyboard `FlipCard` flip + `Contact` activation, and reduced-motion static layout, then delete stale `ccc-overhaul` branch after owner sign-off.
- **Dependencies:** Coordination with Agent G (`TEST-MATRIX.md`) on 9-viewport Playwright coverage.
- **Migration Risks:** Low; never merge old `ccc-overhaul` (`66e8438`) back onto `main` as it would regress Nov 13-27 fixes.
- **Acceptance Criteria:** All 3 CCC package `FlipCard`s flip and open pre-selected `CccInquiryModal` via keyboard, mouse, and touch; packages appear above `pricingCoupe` at 390px; zero horizontal overflow across 320px-3840px.
- **Required Regression Tests:** Expanded `e2e/ccc-overhaul.spec.ts` covering 390px/1440px/3840px geometry, keyboard flip + Contact modal trigger, and `prefers-reduced-motion: reduce`.
- **Required Owner Input:** Approve retiring obsolete `ccc-overhaul` branch after verification.

---

### CONFIG-003
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`))

- **ID:** `CONFIG-003`
- **Priority:** `P2`
- **Verification Status:** Verified (direct inspection of `sites/reelay/{package.json,astro.config.mjs,wrangler.jsonc}`, `sites/reelay/src/data/{site.ts,operator.ts,release.ts}`, and `sites/reelay/src/layouts/BaseLayout.astro`)
- **Evidence:** `sites/reelay/src/layouts/BaseLayout.astro` lines 6-7 document a strict first-party guarantee ("no third-party scripts, styles or fonts, so the site needs no cookie banner... the audit checks"); `sites/reelay/src/data/operator.ts` tracks dedicated Google/Meta/TikTok OAuth app review IDs, `LIMITED_USE`, and `YOUTUBE_30_DAY_REFRESH = true` tied to the standalone desktop app repo (`github.com/HeyThisIsAndrew/reelay`, SQLite `reelay.db`, `127.0.0.1:8471`). `sites/reelay/package.json` depends ONLY on `@andrew/tokens` and `@andrew/ui` (no `@andrew/local-cms`, no `@andrew/content-pipeline`).
- **Relevant Repository:** `hey-this-is-andrew` (`sites/reelay`) and external `HeyThisIsAndrew/reelay`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/reelay/package.json`, `sites/reelay/src/layouts/BaseLayout.astro`, `sites/reelay/src/data/{site.ts,operator.ts,release.ts}`, `ARCHITECTURE.md`
- **Affected Routes:** All `sites/reelay/` routes (`/`, `/features/*`, `/pricing`, `/support`, `/download`, `/privacy`, `/terms`, `/data-deletion`, `/security`, `/reviewers`, `/ai`)
- **Existing Behavior:** `sites/reelay/` sits beside creator sites inside `sites/`, with no formal documented boundary in `ARCHITECTURE.md` or workspace checks separating Reelay Desktop's OAuth/compliance domain from the Creator Website Platform.
- **Expected Behavior:** The Reelay boundary is explicitly enforced: (1) `sites/reelay/` consumes only `@andrew/tokens` + `@andrew/ui` (zero third-party trackers, zero CMS/content-pipeline/automation coupling); (2) Creator Platform sites never require Reelay Desktop to build, sync, or publish; (3) any future integration between Reelay Desktop and creator sites uses an optional, read-only `/dispatch.json` interchange schema and never shares OAuth credentials or storage.
- **Root Cause:** `sites/reelay/` was placed in `sites/` for convenient `@andrew/ui` reuse before the multi-creator platform boundary was formalized.
- **Recommended Solution:** Codify the Reelay Boundary (documented in `ARCHITECTURE-TARGET.md` Section 4) in `ARCHITECTURE.md` and CI dependency checks: assert `sites/reelay/package.json` never adds `@andrew/content-pipeline`, `@andrew/automation`, `@andrew/local-cms`, or third-party analytics packages, and keep `sites/reelay/scripts/audit-dist.mjs` in root CI.
- **Dependencies:** None
- **Migration Risks:** Low; purely protective boundary enforcement.
- **Acceptance Criteria:** (1) `sites/reelay/scripts/audit-dist.mjs` and `contrast.mjs` pass after any `@andrew/ui` or `@andrew/tokens` upgrade; (2) zero third-party script tags or cookies introduced into `sites/reelay/dist/`; (3) creator site configs have zero mandatory Reelay fields.
- **Required Regression Tests:** `pnpm --filter reelay test` (`audit-dist.mjs` + `contrast.mjs`) run automatically whenever `packages/ui` or `packages/tokens` change.
- **Required Owner Input:** Confirm whether `sites/reelay/` should remain permanently in this monorepo (as a pure `@andrew/ui` consumer) or eventually move into `HeyThisIsAndrew/reelay` once Reelay launches commercially.

---

### CONTENT-004
> **Target Milestone:** `M3` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`)) | **Overlap Cluster:** `C-09` (Related to primary `INSTAGRAM-001`; cross-references `INSTAGRAM-001`, `INSTAGRAM-002`, `INSTAGRAM-003`, `CONTENT-002`, `SECURITY-005`, `MONITORING-001`)

- **ID:** CONTENT-004
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs:43-44` hardcodes `CCC_INSTAGRAM_ACCESS_TOKEN` and `CCC_INSTAGRAM_USER_ID` into a single `instagram-feed.json` store; `.github/workflows/deploy.yml:61-66` invokes `sync:instagram` inline during GitHub Pages deploy (`continue-on-error: true`) without committing downloaded assets back to Git; `.github/workflows/refresh-token.yml:21-26` runs `scripts/refresh-instagram-token.mjs` monthly without verifying persistence of rotated tokens back to GitHub secrets.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `.github/workflows/sync-instagram.yml`, `.github/workflows/deploy.yml`, `.github/workflows/refresh-token.yml`
- **Affected Routes:** `/`, `/ccc/`, `/brands/sip-the-magic/`
- **Existing Behavior:** Only Capture Create Caffeinate's Instagram account can sync via `sync-instagram.mjs`; adding Sip the Magic or client Instagram feeds would collide on `instagram-feed.json` and `src/assets/instagram/` unless parameterized by `brandId`. Running `sync:instagram` inside `deploy.yml` creates non-deterministic builds that differ from the committed repo state.
- **Expected Behavior:** Parameterized Instagram sync in `@andrew/content-pipeline` accepts `--brand <brandId>` / config entry with isolated `tokenEnv`, `expectedAccountId`, `outJson`, and `mediaDir`, skips writes when only CDN URL signatures rotated (`stableShape` from HQ `sync-instagram.mjs:277-283`), and runs strictly in dedicated sync workflows (never mutating assets mid-deploy).
- **Root Cause:** Single-account MVP assumption prior to multi-brand expansion (CCC + Sip the Magic + future creators).
- **Recommended Solution:** Move Instagram sync to `@andrew/content-pipeline/src/instagram/` combining HQ's `stableShape` diff suppression + `is_shared_to_feed` handling + orphan pruning with monorepo's high-res WebP & optional Reel MP4 download; remove inline `sync:instagram` from `deploy.yml`.
- **Dependencies:** Creator config schema (`brandId`, credential env var names), `sync-instagram.yml`.
- **Migration Risks:** Low; ensure existing `src/assets/instagram/*.webp` filenames remain stable during refactor so CCC pages see zero broken images.
- **Acceptance Criteria:** Running sync for two separate Instagram brands writes to separate JSON snapshots and asset folders with zero cross-brand records; signature-only re-fetches produce zero Git diff; `deploy.yml` builds purely from committed artifacts.
- **Required Regression Tests:** Unit tests for `stableShape` signature suppression, `brandId` account isolation, failed API fetch preserving existing self-hosted media, and orphan pruning bounded strictly to the target brand's directory.
- **Required Owner Input:** Confirm Meta credentials/account IDs per brand (CCC vs. Sip the Magic) and verify how `refresh-token.yml` persists refreshed tokens (GitHub Secrets API vs. manual rotation alert).

---

### CONTENT-005
> **Target Milestone:** `M3` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** CONTENT-005
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** HQ PR #327 introduced two valuable inbound capabilities not yet parameterized or ported to `@andrew/content-pipeline`: (1) `BeUnconventionalHQ/src/lib/story-type.ts` (`4a197371`) unifies content format classification (`REVIEW`, `ANALYSIS`, `EDITORIAL`, `NEWS`, `EVENT`, `INTERVIEW`, `Q&A`, `REACTION`, `FIRST IMPRESSION`, `VLOG`) across site cards, social posts, Instagram cards, and newsletter, while `packages/content-pipeline/src/substack/transform.ts:442-475` still uses the older `mapContentType` guesser (lacking `Editorial` and matching `"trailer"` as `Announcement`); (2) `BeUnconventionalHQ/scripts/sync-letterboxd.mjs:10,22` (`ac2dafa7`) hardcodes `https://letterboxd.com/beunconhq/rss/` and writes via non-atomic `writeFileSync` without `withFileLock`, and `src/lib/letterboxd.ts:41` hardcodes `beunconventionalhq.com/intel/`.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** HQ `30bf55518e2681ca158e3a15c804ec0d3de14f15` / Monorepo `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `BeUnconventionalHQ/src/lib/story-type.ts`, `BeUnconventionalHQ/scripts/sync-letterboxd.mjs`, `BeUnconventionalHQ/src/lib/letterboxd.ts`, `packages/content-pipeline/src/substack/transform.ts`
- **Affected Routes:** `/intel/*`, `/writing/*`, `/dispatch.json`
- **Existing Behavior:** Monorepo `@andrew/content-pipeline` classifies `"Editorial"` posts inconsistently with HQ (`4a197371`) and misclassifies `"Trailer"` topic tags as `"Announcement"`. HQ's Letterboxd sync cannot be reused by another film/creator site without code edits and risks partial writes without file locking.
- **Expected Behavior:** `@andrew/content-pipeline` exports the unified `story-type.ts` classifier (`classifyStory`, `classifyArticle`, `labelProblem`) so site cards, social posts, and newsletters never disagree; optional Letterboxd RSS adapter accepts `{ handle, siteArticlePrefix, outPath }` and writes atomically under `withFileLock`.
- **Root Cause:** PR #327 fixes landed directly in `BeUnconventionalHQ` after `@andrew/content-pipeline` was extracted into the monorepo.
- **Recommended Solution:** Port `story-type.ts` and `scripts/story-type.test.mjs` into `@andrew/content-pipeline/src/classify/`, wire `transform.ts` to use it, and extract an opt-in parameterized Letterboxd RSS sync helper with atomic writes + `withFileLock`.
- **Dependencies:** `@andrew/content-pipeline`.
- **Migration Risks:** Low; porting `story-type.ts` only improves accuracy and preserves `"Story"` fallback for unlabelled pieces.
- **Acceptance Criteria:** `@andrew/content-pipeline` passes all HQ `story-type.test.mjs` assertions (including `Editorial` with `Trailer` tag resolving to `EDITORIAL`, never `NEWS` or `ANNOUNCEMENT`); Letterboxd sync accepts CLI/config handle + domain prefix and uses atomic temp-file rename + file lock.
- **Required Regression Tests:** Port `BeUnconventionalHQ/scripts/story-type.test.mjs` and `scripts/letterboxd.test.mjs` into `@andrew/content-pipeline` with multi-brand domain tests.
- **Required Owner Input:** Confirm whether any site besides HQ needs the optional Letterboxd RSS ratings adapter.

---

### DEPLOY-005
> **Target Milestone:** `M6` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`)) | **Overlap Cluster:** `C-15` (Related to primary `LIFECYCLE-001`; cross-references `LIFECYCLE-001`)

- **ID:** `DEPLOY-005`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Gap` (verified by comparing `BeUnconventionalHQ` commit `4d4b63db` against `hey-this-is-andrew/.github/workflows/cloudflare.yml` and `scripts/cloudflare.mjs`)
- **Evidence:** `BeUnconventionalHQ` commit `4d4b63db634e6ca1b91756077e067657956186f5` (merged to HQ `origin/main` via PR #322 `cd662066`, verified live at `30bf5551` serving `<meta name="build-date-la" content="2026-12-23">` on `beunconventionalhq.heythisisandrewb.workers.dev`) added dual DST crons (`'5 7 * * *'` and `'5 8 * * *'`), an `America/Los_Angeles` `00:xx` hour guard, and `<meta name="build-date-la">` checks so quiet days still rebuild after local midnight and expire build-time promotions/events. Additionally, HQ commit `b7f40f51036c4ccf45c4f0137e7737cf2dd7c8a0` upgraded HQ to `astro: ^7.5.3` and `@astrojs/cloudflare: ^14.4.11` (explicitly pinning adapter v14 because v15 replaces wrangler with a different deploy tool), whereas the monorepo remains on `astro: ^7.3.1` / `@astrojs/cloudflare: 14.3.4` with zero `schedule` trigger in `cloudflare.yml`, no build-date stamp in `packages/ui/src/ChromeMeta.astro`, and `scripts/cloudflare.mjs needsDeploy()` (`lines 428-437`) skipping whenever `live === sha`.
- **Relevant Repository:** `hey-this-is-andrew` (compared against `BeUnconventionalHQ` `30bf5551`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo `main`); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ `origin/main`, incorporating `4d4b63db` and `b7f40f51`)
- **Affected Files:** `packages/ui/src/ChromeMeta.astro`, `scripts/cloudflare.mjs` (`lines 405-463`), `.github/workflows/cloudflare.yml` (`lines 30-50, 122-136`), `sites/hey-this-is-andrew/package.json`
- **Affected Routes:** All sites with build-time date logic (events, promotions, seasonal shelves, FYC) once consolidated into the monorepo
- **Existing Behavior:** If a site with build-time event/promotion expiry (such as HQ after monorepo consolidation, or a client site with scheduled offers/events) runs on `cloudflare.yml`, quiet days never rebuild and expired promotions stay live indefinitely until the next code/content commit. In addition, the monorepo has no automated guard preventing an accidental `@astrojs/cloudflare` v15 upgrade from breaking `scripts/cloudflare.mjs` wrangler deploys.
- **Expected Behavior:** Sites can opt into `scheduledRebuild: { enabled: true, timeZone: "America/Los_Angeles" }` in `site.config.ts` / `package.json`; `ChromeMeta.astro` emits `<meta name="build-date-local" content="YYYY-MM-DD" data-tz="...">`; `cloudflare.yml` runs DST-safe dual crons; `scripts/cloudflare.mjs needsDeploy()` + `verify()` enforce both commit SHA and current local build date for opted-in sites; and monorepo Astro/Cloudflare deps align with HQ (`astro: ^7.5.3`, `@astrojs/cloudflare: ^14.4.11`, pinned below `15.0.0`).
- **Root Cause:** `scripts/cloudflare.mjs` was ported from HQ's earlier pre-`4d4b63db` `deploy.yml` before HQ shipped the winter PST 23:05 / quiet-day skip fix (`CMS-003`) and `b7f40f51` adapter pin.
- **Recommended Solution:** Generalize HQ commit `4d4b63db` (now live in `30bf5551`) into `ChromeMeta.astro`, `scripts/cloudflare.mjs`, and `cloudflare.yml` as an opt-in per-site capability (`cloudflare.dailyRebuildTz`), align monorepo `astro` / `@astrojs/cloudflare` to `^7.5.3` / `^14.4.11` (never v15 without migrating `cloudflare.mjs`), and port `BeUnconventionalHQ/scripts/deploy-lifecycle.test.mjs` into `scripts/cloudflare.test.mjs`.
- **Dependencies:** None (HQ `4d4b63db` is already merged and live at `30bf5551`).
- **Migration Risks:** Low; sites that do not declare `dailyRebuildTz` incur zero extra builds.
- **Acceptance Criteria:** Opted-in sites rebuild exactly once per local calendar day across 2026-2028 DST boundaries even with zero git commits; non-opted-in static sites are skipped on scheduled runs.
- **Required Regression Tests:** Port HQ's 3-year DST boundary test (`scripts/deploy-lifecycle.test.mjs`) into `scripts/cloudflare.test.mjs` and test `needsDeploy()` when `live === sha` but `liveDateLocal < todayLocal`.
- **Required Owner Input:** None.

---

### DESIGN-002
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-11` (Related to primary `CAROUSEL-001`; cross-references `CAROUSEL-001`, `A11Y-006`, `DESIGN-001`, `SHARED-008`, `YOUTUBE-005`)

- **ID:** DESIGN-002
- **Priority:** P2
- **Verification Status:** Verified via Source + HQ `30bf5551` Commit Inspection (`8fa7a7e8`, `d61837b3`, `666db58e`, `d3d0bcf1`, `b69df68c`)
- **Evidence:** Personal-site `packages/ui/src/Nav.astro` and `Footer.astro` do not yet include HQ `8fa7a7e8`'s 4K centered nav / edge-to-edge footer layout fixes (where links drift left past 2240px), and `sites/hey-this-is-andrew/src/components/HomeSections.astro` has no scannable `"Latest from Andrew"` YouTube video tile row or Subscribe CTA.
- **Relevant Repository:** `hey-this-is-andrew` (referencing `BeUnconventionalHQ` `30bf5551` read-only)
- **Commit SHA:** Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`; HQ reference `8fa7a7e8`, `d61837b3`, `666db58e`, `d3d0bcf1`, `b69df68c`
- **Affected Files:** `packages/ui/src/Nav.astro`, `packages/ui/src/Footer.astro`, `packages/ui/src/VideoCard.astro` (new shared component per Agent B), `sites/hey-this-is-andrew/src/components/HomeSections.astro`, `sites/hey-this-is-andrew/src/data/sections.ts`
- **Affected Routes:** `/` (homepage YouTube tile row), all full-chrome routes (4K nav/footer polish)
- **Existing Behavior:** Visitors landing on `/` cannot scan Andrew's recent YouTube uploads or subscribe without clicking into `/latest/` or waiting for hero slides; 4K wide screens (`2560px`–`3840px`) lack HQ's centered nav polish.
- **Expected Behavior:** Per approved A2 direction, integrate HQ's 4K centered nav/edge-to-edge footer and single-underline hover (kept strictly monochrome `#f0f0f0`), plus a compact 3-tile `"Latest from Andrew"` YouTube row (direct-to-YouTube links + Subscribe CTA + optional Shorts overlay) supplementing: never duplicating or replacing: the Hero SpotlightBar and `BrandAccordion`.
- **Root Cause:** HQ received PRs #322–#327 (`30bf5551`) independently of the monorepo shared `@andrew/ui` package.
- **Recommended Solution:** Port HQ's 4K nav/footer CSS polish (`8fa7a7e8`, `d61837b3`) into `@andrew/ui` using monochrome base tokens, build the compact `"Latest from Andrew"` section on shared `VideoCard` (and optional `ShortsOverlay`), deduplicate its 3 videos from `HeroStatement`'s `SpotlightBar` post slides, and register `#latest-videos` in `HOME_SECTIONS`.
- **Dependencies:** Agent B (`ARCHITECTURE-TARGET.md`) `VideoCard` & `ShortsOverlay` prop contracts; Agent E YouTube sync freshness fix.
- **Migration Risks:** Adding a new homepage section must respect vertical budget (`<= 420px`), `audit-dist.mjs` dropdown DOM-order validation, and zero monochrome-token leakage from HQ red.
- **Acceptance Criteria:** Centered nav links & edge-to-edge footer pass at `1440px`, `2560px`, and `3840px`; `"Latest from Andrew"` renders 3 real long-form YouTube videos linking directly to YouTube + Subscribe CTA without duplicating adjacent hero slides; `audit-dist.mjs` passes 0 failures.
- **Required Regression Tests:** 9-viewport Playwright check (`320px`–`3840px`) + HQ-equivalent `NAV-007` 4K centering check + `audit-dist.mjs`.
- **Required Owner Input:** Confirm placement of `"Latest from Andrew"` (immediately below `BrandAccordion` vs. below `Gear`) and whether to include the Shorts overlay strip in Phase 3.

---

### HQ-MIGRATION-001: Local Dirty WIP on `BeUnconventionalHQ` (`feat/newsletter-banner`) & Stale Local `main` Must Be Reconciled Before Import
> **Target Milestone:** `M0` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`)) | **Overlap Cluster:** `C-19` (Primary Anchor; cross-references `LIFECYCLE-002`)

- **ID:** `HQ-MIGRATION-001`
- **Priority:** `P2`
- **Verification Status:** Confirmed Defect (verified via `git rev-parse`, `git status --short`, `git diff --stat HEAD`, `gh pr list`, and live HTTP probes on `2026-12-23`)
- **Evidence:** PRs `#322-#327` merged `fix/production-audit` (`cd662066`), `/press`, FYC, Titles, Masthead/4K nav, unified content labels, and Astro `7.5.3` into `origin/main` (`30bf55518e2681ca158e3a15c804ec0d3de14f15`, verified live via `<meta name="build-sha">` and `<meta name="build-date-la" content="2026-12-23">`). However, the local `BeUnconventionalHQ` checkout is on branch `feat/newsletter-banner` (`30bf5551`) with 3 dirty items (`M src/components/HomeSpotlightBar.astro` `+108/-189` adding `"The HQ Dispatch"` brand slide, `M src/data/articles.json`, and untracked `?? yt-vb4YjO1vWw8.webp`), while local `main` (`a1cdaafd`) lags `origin/main` by 24 commits.
- **Relevant Repository:** `HeyThisIsAndrew/BeUnconventionalHQ`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15` (`origin/main` live & `feat/newsletter-banner` `HEAD`) vs `a1cdaafd` (local `main`)
- **Affected Files:** `src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, `yt-vb4YjO1vWw8.webp`
- **Affected Routes:** `/` (`HomeSpotlightBar` subscribe slide), `/newsletter`
- **Existing Behavior:** Local `BeUnconventionalHQ` contains uncommitted newsletter-banner edits and an untracked root thumbnail file, and local `main` is 24 commits behind `origin/main`.
- **Expected Behavior:** Before Strategy 3 consolidation, `feat/newsletter-banner` WIP is cleanly merged or parked, stray `yt-vb4YjO1vWw8.webp` is removed, and local `main` matches live `origin/main` (`>= 30bf5551`).
- **Root Cause:** Active solo development on `feat/newsletter-banner` immediately following PR #327 merge (`2026-12-23T18:38:17Z`).
- **Recommended Solution:** Finish/PR `feat/newsletter-banner` (or archive as a branch), delete untracked `yt-vb4YjO1vWw8.webp`, fast-forward local `main`, and always import from a clean tagged `origin/main` SHA recorded in `PROVENANCE.json`.
- **Dependencies:** Owner decision on shipping `feat/newsletter-banner` before or after Milestone 1 cutover.
- **Migration Risks:** Copying from a dirty working tree instead of a clean tagged `origin/main` commit could import unfinished UI or stray root binary files (`yt-vb4YjO1vWw8.webp`).
- **Acceptance Criteria:** `git status --short` in `BeUnconventionalHQ` is clean on `origin/main`, live `<meta name="build-sha">` matches that SHA, and `PROVENANCE.json` records it verbatim.
- **Required Regression Tests:** `npx astro check`, `npm run test` (`174+` files), `npm run build`, `npm run test:dist` (`8` suites), and `npm run test:e2e`.
- **Required Owner Input:** Decide whether to merge `feat/newsletter-banner` (`HomeSpotlightBar.astro`) into `BeUnconventionalHQ` `main` prior to consolidation.

---

### HQ-MIGRATION-005: Cloudflare Dashboard Zone Features Outside Git Cause `QA-001`, `PERF-002` & `SEO-010` Divergences
> **Target Milestone:** `M0` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `HQ-MIGRATION-005`
- **Priority:** `P2`
- **Verification Status:** Confirmed Defect (verified via live `2026-12-23` `curl https://beunconventionalhq.com/robots.txt`, `wrangler.jsonc:10-33`, and `deploy.yml:86-91`)
- **Evidence:** Live `/robots.txt` shows `# BEGIN Cloudflare Managed content` prepended at the Cloudflare edge outside Git (`SEO-010` dual block), `wrangler.jsonc:10-33` documents Cloudflare Google Tag Gateway rewriting GTM to `/nlsh/*` (linked to `204 text/plain` strict-MIME error `QA-001`), and Cloudflare Bot Fight Mode / JS Detections injects `/cdn-cgi/challenge-platform/scripts/jsd/main.js` (`PERF-002` CPU spike and `403` on datacenter curls noted in `deploy.yml:88`).
- **Relevant Repository:** Both (`BeUnconventionalHQ` / Cloudflare Zone `beunconventionalhq.com`)
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `public/robots.txt`, `public/_routes.json`, `wrangler.jsonc` (plus Cloudflare Zone Dashboard settings)
- **Affected Routes:** `/*`, `/robots.txt`, `/nlsh/*`
- **Existing Behavior:** Zone-level Cloudflare features modify `/robots.txt`, rewrite GTM to `/nlsh/*`, and inject JS Detections independently of Git deployments.
- **Expected Behavior:** Zone settings are tracked in the External State Runbook, JS Detections are disabled on static editorial HTML (`PERF-002`), `/nlsh/` Tag Gateway serves valid JS (`QA-001`), and Managed `robots.txt` duplication is resolved.
- **Root Cause:** Cloudflare zone-level toggles live in the Cloudflare Dashboard outside `wrangler.jsonc`.
- **Recommended Solution:** Verify/update Bot Fight Mode, Google Tag Gateway (`/nlsh/`), and Managed `robots.txt` in Cloudflare Dashboard during Milestone 0, keep `/nlsh/*` excluded in `public/_routes.json`, and keep CI verification probing `*.workers.dev`.
- **Dependencies:** Owner Cloudflare Dashboard access.
- **Migration Risks:** Cutover verification scripts probing `beunconventionalhq.com` instead of `*.workers.dev` hit `403` bot protection (`deploy.yml:86-91`).
- **Acceptance Criteria:** Live `beunconventionalhq.com` exhibits 0 `/nlsh/` MIME console errors, 0 JS Detections CPU spike on static HTML, and clean single-directive `/robots.txt`.
- **Required Regression Tests:** Live browser console/network check on `/feed`, `/intel`, `/fyc/archive` + `curl -I https://beunconventionalhq.com/robots.txt`.
- **Required Owner Input:** Cloudflare Dashboard verification/toggle approval for Bot/JS Detections, Google Tag Gateway (`/nlsh/`), and Managed `robots.txt`.

---

### HQ-XSITE-002
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`))

- **ID:** `HQ-XSITE-002`
- **Priority:** `P2`
- **Verification Status:** `Verified (code inspection + built HTML inspection)`
- **Evidence:** `sites/hey-this-is-andrew/src/lib/network.ts` lines 87-181 (`getBEArticles(3)`) fetch `https://beunconventionalhq.com/rss.xml` plus 3 sequential `fetchOgImage(url)` HTML scrapes at build time (falling back to hardcoded Sept 2026 `BE_FALLBACKS`). `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro` lines 62-66 slice the top 5 items with images from `getNetworkFeed(30)`. In `sites/hey-this-is-andrew/dist/index.html`, 3 of the 5 hero post slides (60%) were BE Unconventional HQ articles, crowding out Andrew's personal `@HeyThisIsAndrew` videos and Substack writing.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/lib/network.ts`, `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro`
- **Affected Routes:** `/`, `/latest/`
- **Existing Behavior:** Homepage and `/latest/` scrape HQ HTML pages for `og:image` via `rss.xml` (articles only, no videos) and let up to 3 HQ posts dominate 60% of the personal homepage hero carousel.
- **Expected Behavior:** `network.ts` consumes HQ's canonical `https://beunconventionalhq.com/api/latest-posts.json` (zero HTML scraping, includes both newest article and newest video with pre-validated image URLs), links directly to canonical `https://beunconventionalhq.com/...` URLs, and caps HQ at 1 slot in the personal homepage hero carousel (max 2 on `/latest/`) so HQ never overwhelms personal content.
- **Root Cause:** `network.ts` predates HQ's `/api/latest-posts.json` endpoint and applies no per-brand quota inside `HeroStatement.astro`.
- **Recommended Solution:** Replace `getBEArticles()` RSS+HTML scraping in `network.ts` with `getLatestPostsForBuild()` from `hq-latest.ts` (gracefully returning `[]` on failure without failing build), and apply a per-brand cap in `HeroStatement.astro` (max 1 `be` slide out of 5) so personal videos and writing lead the personal homepage.
- **Dependencies:** `HQ-XSITE-001`.
- **Migration Risks:** Low; if HQ is unreachable during build, `network.ts` degrades cleanly without failing the HTIA build.
- **Acceptance Criteria:** Build makes zero `fetchOgImage` HTML requests to `beunconventionalhq.com`; homepage `HeroStatement` contains at most 1 BE Unconventional HQ slide; every HQ headline links directly to canonical `https://beunconventionalhq.com/...` with zero duplicated article pages on HTIA.
- **Required Regression Tests:** Unit test for `network.ts` verifying per-brand cap and non-fatal fetch-failure handling; Playwright assertion on `/` confirming `be` slides <= 1 and canonical `https://beunconventionalhq.com/` hrefs.
- **Required Owner Input:** None.

---

### HQ-XSITE-003
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-13` (Related to primary `PERSONAL-004`; cross-references `PERSONAL-004`)

- **ID:** `HQ-XSITE-003`
- **Priority:** `P2`
- **Verification Status:** `Verified (live HTTP curl 2026-12-23 + code inspection)`
- **Evidence:** Live HTTP probes on 2026-12-23 confirm `https://beunconventionalhq.com/press` returns HTTP `200` and `https://beunconventionalhq.com/collaborations` returns HTTP `301` redirecting to `https://beunconventionalhq.com/press` (shipped in HQ PRs #322/#324, `30bf5551`). `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro` line 22 still hardcodes `const HQ_COLLABORATIONS_URL = 'https://beunconventionalhq.com/collaborations';`.
- **Relevant Repository:** `hey-this-is-andrew` (aligned with `BeUnconventionalHQ` `30bf5551`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `30bf5551` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`
- **Affected Routes:** `/brands/be-unconventional-hq/`
- **Existing Behavior:** The "Press inquiry" CTA in the `/brands/be-unconventional-hq/` closer links to the legacy `/collaborations` URL, incurring an unnecessary 301 redirect hop to `/press`.
- **Expected Behavior:** The "Press inquiry" CTA links directly to canonical `https://beunconventionalhq.com/press`, while keeping the separately labeled `press@beunconventionalhq.com` mailto link intact.
- **Root Cause:** HQ renamed `/collaborations` to `/press` in PR #322/#324 after `be-unconventional-hq.astro` was authored.
- **Recommended Solution:** Rename constant to `HQ_PRESS_URL = 'https://beunconventionalhq.com/press'` in `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`.
- **Dependencies:** None (`https://beunconventionalhq.com/press` is already live HTTP 200).
- **Migration Risks:** None.
- **Acceptance Criteria:** `/brands/be-unconventional-hq/` closer Press inquiry button has exact `href="https://beunconventionalhq.com/press"` (HTTP 200 direct, zero redirect hops).
- **Required Regression Tests:** Update or add Playwright assertion on `/brands/be-unconventional-hq/` verifying Press inquiry `href === 'https://beunconventionalhq.com/press'`.
- **Required Owner Input:** None.

---

### INSTAGRAM-003
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-09` (Related to primary `INSTAGRAM-001`; cross-references `INSTAGRAM-001`, `INSTAGRAM-002`, `CONTENT-002`, `CONTENT-004`, `SECURITY-005`, `MONITORING-001`)

- **ID:** `INSTAGRAM-003`
- **Priority:** `P2`
- **Verification Status:** `Verified (code inspection)`
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` lines 65-71 overwrite `id = primary.id` and discard all remaining `item.children.data` carousel slides. `.github/workflows/deploy.yml` lines 61-66 run `pnpm --filter hey-this-is-andrew run sync:instagram` inline during GitHub Pages builds without committing, diverging Pages builds from committed git snapshots.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `.github/workflows/deploy.yml`
- **Affected Routes:** `/`, `/brands/sip-the-magic/`
- **Existing Behavior:** Carousel albums lose their parent post ID and sibling slides (blocking multi-photo Disneyland drink diary carousels on Sip the Magic), and GitHub Pages builds execute an uncommited live Instagram API fetch during build time.
- **Expected Behavior:** Parent post ID stays stable; profile config controls cover-only (`ccc`) vs multi-slide (`stm`, `slides[]` array downloaded as self-hosted WebPs while rendering 1 primary tile per post in `PhotoElevator`); builds read strictly from committed snapshots without live Instagram API calls during `deploy.yml`.
- **Root Cause:** Carousel flattening replaced `item.id` with the first child's ID, and `deploy.yml` predates dedicated `sync-instagram.yml`.
- **Recommended Solution:** Keep parent `item.id` canonical, add `downloadCarouselSlides: boolean` to profile config (`false` for CCC, `true` for STM with max 10 slides per post), and remove the redundant inline `Sync Instagram photos` step from `.github/workflows/deploy.yml` (relying on `sync-instagram.yml` + `workflow_run`).
- **Dependencies:** `INSTAGRAM-001`, `STM-003`.
- **Migration Risks:** Low; preserve backward matching on prior child IDs during one migration pass so existing CCC `src/assets/instagram/<childId>.webp` files are not broken.
- **Acceptance Criteria:** STM `CAROUSEL_ALBUM` fixture retains parent `id`, downloads cover + all image slides to `src/assets/stm-instagram/`, renders 1 tile in `PhotoElevator` with slide count, and `deploy.yml` builds offline without needing `CCC_INSTAGRAM_ACCESS_TOKEN`.
- **Required Regression Tests:** Unit test for `CAROUSEL_ALBUM` normalization (cover-only vs multi-slide mode) and `deploy.yml` static workflow check ensuring no live `sync:instagram` call during build.
- **Required Owner Input:** None.

---

### LIFECYCLE-003
> **Target Milestone:** `M0` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** LIFECYCLE-003
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** Even on `BeUnconventionalHQ` `origin/main` (`30bf5551`, after PRs #322-#327), `src/lib/fyc.ts:316` still defines `export type SeasonState = 'tbd' | 'upcoming' | 'active' | 'ended'` (4 states) and `src/lib/fyc.ts:408-410` defines `activeSeason()` returning only the single first active season (`"The first one wins if two overlap"`). While `30bf5551` added explicit-season exclusion (`src/lib/fyc.ts:814-820`) preventing Oscars-to-Emmys cross-season leakage, this remains short of `BeUnconventionalHQ/docs/audits/production-audit/CONTENT-LIFECYCLE.md:213-224` (Section 8.2), which specifies a 5-state model (`tbd | upcoming | active | concluded | archived`), `awardsBody: 'oscars' | 'emmys'`, `archiveDate`, and concurrent `activeSeasons()`.
- **Relevant Repository:** `BeUnconventionalHQ` (optional FYC module in target platform)
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/src/lib/fyc.ts`, `BeUnconventionalHQ/src/lib/fyc-badge.ts`, `BeUnconventionalHQ/src/lib/search-index.ts`, `BeUnconventionalHQ/src/data/fyc.json`
- **Affected Routes:** `/fyc`, `/fyc/[season]`, `/fyc/archive`, `/featured`, `/feed`, `/api/search-index.json`
- **Existing Behavior:** Immediately after the 99th Oscars ceremony (`2027-03-14`), `oscars-2026` transitions straight from `active` to `ended` without a `concluded` post-ceremony winners/recap promotion window (conflicting with `newsletter.activeTo: "2027-03-21"`), and concurrent Oscars + Emmys seasons cannot both be promoted simultaneously.
- **Expected Behavior:** Implement the 5-state FYC lifecycle (`tbd`, `upcoming`, `active`, `concluded`, `archived`) with `archiveDate`, `awardsBody` (`oscars` | `emmys`), and concurrent `activeSeasons()`, keeping FYC strictly opt-in (`modules.fyc: true`) so non-entertainment creators never carry FYC code or data.
- **Root Cause:** PR #322/#327 resolved immediate P0/P1 FYC bugs (`FYC-001..007`, `EVENTS-004`, `/fyc` `302`, cross-season tag isolation) while leaving the 5-state + dual-body refactor for the next milestone.
- **Recommended Solution:** Upgrade `src/lib/fyc.ts` to 5 states + `activeSeasons()` + `awardsBody`-derived search keywords (`CONTENT-LIFECYCLE.md` Section 8.2) before March 14, 2027 (99th Oscars ceremony) and before activating `emmys-2027`.
- **Dependencies:** `LIFECYCLE-002`, `fyc.json` schema addition (`archiveDate`, `awardsBody`).
- **Migration Risks:** Low; additive fields (`archiveDate` defaulting to `endDate` when absent, `awardsBody` defaulting to `'oscars'`) preserve backward compatibility with `oscars-2026`.
- **Acceptance Criteria:** On `2027-03-15`..`2027-03-28`, `oscars-2026` resolves to `concluded` (stays promoted, shows `"Winners Announced"` pill, retires countdown); on `2027-03-29`, resolves to `archived` (retires global promos/badges while keeping `/fyc/oscars-2026` HTTP `200` and indexed in sitemap); overlapping Oscars and Emmys seasons both appear in `activeSeasons()` without leaking `"Oscars"` search keywords onto Emmys.
- **Required Regression Tests:** Extend `scripts/fyc-lifecycle.test.mjs` and `scripts/fyc.test.mjs` for all 5 states, `2027-03-14`/`2027-03-15`/`2027-03-29` transitions, concurrent `oscars` + `emmys` isolation, and zero-deletion archive persistence.
- **Required Owner Input:** Confirm post-ceremony `archiveDate` for `oscars-2026` (proposed: `2027-03-28` or synced with `newsletter.activeTo: "2027-03-21"`) and confirm official 79th Emmys ceremony dates once published by the Television Academy.

---

### MONITORING-002
> **Target Milestone:** `M2` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`)) | **Overlap Cluster:** `C-02` (Related to primary `SECURITY-002`; cross-references `SECURITY-002`, `CCC-001`)

- **ID:** `MONITORING-002`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Defect` (verified by reading `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `scripts/cloudflare.mjs`, and live `GET /api/contact`)
- **Evidence:** 1. `sites/hey-this-is-andrew/src/pages/api/contact.ts:130-143` returns `details: errBody` (the raw upstream Resend API response body) directly to untrusted callers in HTTP 502 JSON responses, and `lines 158-166` return raw `err?.message`.
  2. Unlike `BeUnconventionalHQ/wrangler.jsonc:89-91` (`FORM_RATE_LIMITER` + Turnstile), `sites/hey-this-is-andrew/src/pages/api/contact.ts` has no Turnstile check and no rate limiting binding, risking quota exhaustion of the Resend Free 100 emails/day cap.
  3. `scripts/cloudflare.mjs:444-463` (`verify`) only checks `/` for `<meta name="build-sha">` and never probes `/api/contact` GET (`configured: true`) after production deploys.
  4. `gh secret list -R HeyThisIsAndrew/hey-this-is-andrew` shows `RESEND_API_KEY` is set, while `RESEND_FROM_EMAIL` is unset, meaning production falls back to `HEY_THISISANDREW <onboarding@resend.dev>` (`contact.ts:108`), which per `CLOUDFLARE.md:173-175` cannot deliver CCC inquiries to `capturecreatecaffeinate@gmail.com`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/contact.ts` (`lines 94-168`), `sites/hey-this-is-andrew/wrangler.jsonc`, `scripts/cloudflare.mjs` (`lines 444-463`)
- **Affected Routes:** `/api/contact` (live verified at `https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/contact`)
- **Existing Behavior:** Upstream Resend errors are leaked to browser clients, public POSTs to `/api/contact` are unthrottled against Resend's 100/day free cap, CCC contact inquiries fail delivery until a verified Resend sending domain + `RESEND_FROM_EMAIL` are configured, and post-deploy verification does not assert `/api/contact` readiness.
- **Expected Behavior:** `/api/contact` logs scrubbed upstream errors server-side (never returning raw `errBody` to clients), enforces Cloudflare `ratelimits` (`FORM_RATE_LIMITER`) and optional Turnstile verification, sends from a verified `RESEND_FROM_EMAIL` domain so both personal and CCC recipients deliver reliably, and `scripts/cloudflare.mjs verify` checks declared `healthRoutes` (such as `/api/contact` returning `configured: true`).
- **Root Cause:** `/api/contact` was built as an initial Resend relay before HQ's `SECURITY-001` rate-limiter hardening (`BeUnconventionalHQ/wrangler.jsonc:84-91`) and before a custom domain was verified in Resend.
- **Recommended Solution:** Strip `details: errBody` and raw exception text from client responses in `contact.ts` (log scrubbed status to Worker observability), add `ratelimits` binding to `sites/hey-this-is-andrew/wrangler.jsonc` + Turnstile protection (coordinate with Agent G), add optional `healthRoutes` verification to `scripts/cloudflare.mjs verify`, and verify a custom sending domain in Resend + set `RESEND_FROM_EMAIL`.
- **Dependencies:** Coordination with Agent G (`SECURITY-AND-DEPLOYMENT.md`) on shared Turnstile/rate-limit helpers and Agent E (`BRAND-INTEGRATIONS.md`) on CCC contact routing.
- **Migration Risks:** Low; stripping `details` is backward-compatible with frontend form handlers (which inspect `error` and `message`).
- **Acceptance Criteria:** Simulated Resend 422/500 returns generic 502 JSON without upstream body leakage; 6th POST within 60s from same IP returns HTTP 429; `pnpm cf verify hey-this-is-andrew <sha>` asserts `/api/contact` GET returns HTTP 200 with `"configured": true`.
- **Required Regression Tests:** Unit tests for `contact.ts` verifying error redaction, rate-limit 429, recipient allowlist enforcement, and `scripts/cloudflare.test.mjs` test for `healthRoutes` verification.
- **Required Owner Input:** Verify a custom sending domain in Resend (e.g., `heythisisandrew.com` or chosen personal domain) and set `RESEND_FROM_EMAIL` in GitHub Secrets so CCC inquiries to `capturecreatecaffeinate@gmail.com` deliver via Resend instead of falling back to `mailto:`.

---

### MONOREPO-002: Package Manager, Node Engine, Lockfile & `merge-sync-json` Driver Divergence
> **Target Milestone:** `M6` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `MONOREPO-002`
- **Priority:** `P2`
- **Verification Status:** Confirmed Defect (verified via `BeUnconventionalHQ/{package.json,.nvmrc,scripts/setup-git.mjs}` vs `hey-this-is-andrew/{package.json,pnpm-workspace.yaml,sites/be-unconventional-hq/package.json}`)
- **Evidence:** `BeUnconventionalHQ` (`30bf5551`) uses `npm` (`package-lock.json`), `engines.node >=22.23.4` (`.nvmrc` `22.23.4`), `postinstall: node scripts/setup-git.mjs` registering `merge.sync-json.driver` via `.gitattributes`, and npm `overrides`. `hey-this-is-andrew` uses `pnpm@10.18.3`, `engines.node >=22.15.0`, root `pnpm-lock.yaml`, and still contains a stale `sites/be-unconventional-hq/package-lock.json` (`850 KB`). `pnpm` ignores `package-lock.json` and nested npm `overrides`, and monorepo root lacks `merge-sync-json` registration for HQ's hourly synced JSON snapshots.
- **Relevant Repository:** Both (`BeUnconventionalHQ` & `hey-this-is-andrew`)
- **Commit SHA:** `30bf5551` (`BeUnconventionalHQ`), `7f9b591` (`hey-this-is-andrew`)
- **Affected Files:** `package.json`, `pnpm-lock.yaml`, `.gitattributes`, `sites/be-unconventional-hq/{package.json,package-lock.json,scripts/setup-git.mjs}`
- **Affected Routes:** N/A (Build & Dev tooling)
- **Existing Behavior:** Stale `sites/be-unconventional-hq/package-lock.json` sits beside `pnpm-lock.yaml`; `setup-git.mjs` assumes repo root paths; HQ security `overrides` are not lifted to root `pnpm.overrides`.
- **Expected Behavior:** Single root `pnpm-lock.yaml` governs all packages and sites; root `.nvmrc`/CI pin `22.23.4`; `pnpm.overrides` holds required security pins; `.gitattributes` + root setup scope `merge-sync-json` to `sites/be-unconventional-hq/src/data/*.json`.
- **Root Cause:** Standalone HQ uses npm while the monorepo uses `pnpm` workspaces.
- **Recommended Solution:** Delete `sites/be-unconventional-hq/package-lock.json` during Strategy 3 import, adjust `setup-git.mjs` path to `sites/be-unconventional-hq/scripts/merge-sync-json.mjs`, lift overrides to root `pnpm.overrides`, and verify `pnpm install --frozen-lockfile`.
- **Dependencies:** `HQ-MIGRATION-003`.
- **Migration Risks:** Without `merge-sync-json` scoped to `sites/be-unconventional-hq/src/data/*.json`, hourly Substack/YouTube/IG syncs conflict wholesale on `videos.json` and `articles.json`.
- **Acceptance Criteria:** `pnpm install --frozen-lockfile` succeeds with 0 lock/peer errors; `scripts/merge-driver.test.mjs` passes inside the monorepo; stale `package-lock.json` is removed.
- **Required Regression Tests:** `pnpm --filter beunconventionalhq test` (including `merge-driver.test.mjs`), `pnpm check`, and a simulated concurrent edit merge test on `videos.json`.
- **Required Owner Input:** None (standard monorepo hygiene).

---

### MONOREPO-003: Bidirectional Shared-Capability Parity Gap (`RouteTransitions`, `page-scope.ts`, `cloudflare.mjs`, `LocalCmsApp`, HQ `VideoCard`/`ShortsOverlay`)
> **Target Milestone:** `M6` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`))

- **ID:** `MONOREPO-003`
- **Priority:** `P2`
- **Verification Status:** Confirmed Gap (verified via `packages/ui/src/{RouteTransitions.astro,scripts/page-scope.ts}`, `packages/local-cms/`, `packages/content-pipeline/`, `scripts/cloudflare.mjs`, and `BeUnconventionalHQ` `30bf5551`)
- **Evidence:** `hey-this-is-andrew` holds newer shared primitives absent from `BeUnconventionalHQ` (`RouteTransitions.astro`, `page-scope.ts` `AbortController` teardown, `scripts/cloudflare.mjs` `--secrets-file` atomic deploy + `changed()`, `@andrew/content-pipeline`). Conversely, `BeUnconventionalHQ` `30bf5551` holds newer capabilities absent from `@andrew/*`: Masthead/4K centered nav (`8fa7a7e8`), Shorts landscape/mobile overlay (`666db58e`, `d3d0bcf1`, `b69df68c`), unified content label classifier (`4a197371`), `LocalCmsApp.tsx` Promotion & Titles tabs, and `build-date-la` LA-midnight deploy verification.
- **Relevant Repository:** Both (`hey-this-is-andrew` & `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b591` (`hey-this-is-andrew`), `30bf5551` (`BeUnconventionalHQ`)
- **Affected Files:** `packages/ui/src/**`, `packages/local-cms/**`, `packages/content-pipeline/**`, `scripts/cloudflare.mjs`, `sites/be-unconventional-hq/src/**`
- **Affected Routes:** Shared components across personal, brand, and HQ routes
- **Existing Behavior:** Shared primitives and newer HQ visual/automation capabilities live in separate repositories without a unified package contract.
- **Expected Behavior:** Phase 1 (Strategy 3) imports HQ safely with 100% parity; Phase 2 (Strategy 4) incrementally converges `page-scope.ts`, `RouteTransitions`, `cloudflare.mjs`, `@andrew/content-pipeline`, and shared UI (`VideoCard`, `ShortsOverlay`, 4K nav polish) via verified PRs.
- **Root Cause:** Independent parallel evolution in `BeUnconventionalHQ` (PRs `#318-#327`) and `hey-this-is-andrew/packages/*`.
- **Recommended Solution:** Keep initial HQ import decoupled from `@andrew/*` refactors, then extract one shared primitive per PR backed by HQ's `174+` unit tests and Playwright E2E/visual checks.
- **Dependencies:** `HQ-MIGRATION-003`, Agent B (`ARCHITECTURE-TARGET.md` & `CAPABILITY-REUSE-MATRIX.md`).
- **Migration Risks:** Prematurely swapping HQ internals for `@andrew/*` during initial import risks regressing FYC, Titles, YouTube embeds, or Substack transforms.
- **Acceptance Criteria:** Phase 1 passes 100% HQ parity; each Phase 2 extraction PR passes all `174+` HQ unit tests, `8` `test:dist` suites, and monorepo Playwright specs.
- **Required Regression Tests:** `pnpm --filter beunconventionalhq test`, `packages/ui` & `packages/content-pipeline` unit tests, `scripts/cloudflare.test.mjs`, and Playwright visual/E2E checks.
- **Required Owner Input:** Prioritize Phase 2 extraction sequence after Milestone 1 cutover stabilizes.

---

### MONOREPO-004: Major Dependency Drift (`Astro 7.5.3` / `React Adapter 7` / `CF Adapter 14.4.11`) & Security Advisories
> **Target Milestone:** `M1` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`)) | **Overlap Cluster:** `C-16` (Related to primary `SHARED-007`; cross-references `SHARED-007`)

- **ID:** `MONOREPO-004`
- **Priority:** `P2`
- **Verification Status:** Confirmed Defect (verified via `BeUnconventionalHQ/package.json` @ `30bf5551`, `sites/be-unconventional-hq/package.json`, and `hey-this-is-andrew/package.json`)
- **Evidence:** PR #327 (`b7f40f51`) upgraded `BeUnconventionalHQ` to `astro@^7.5.3`, `@astrojs/react@^7.1.11`, `@astrojs/cloudflare@^14.4.11`, `@astrojs/sitemap@^3.7.8`, and `tailwindcss@^4.3.5` (while retaining `wrangler@~4.127.0`). Meanwhile, `sites/be-unconventional-hq/package.json` sits on `astro@^7.3.1`, `@astrojs/react@^6.0.4`, `@astrojs/cloudflare@^14.2.5`, and unused `fuse.js@^7.5.0`, while monorepo root uses `wrangler@^4.148.0`.
- **Relevant Repository:** Both (`BeUnconventionalHQ` & `hey-this-is-andrew`)
- **Commit SHA:** `30bf5551` (`BeUnconventionalHQ`), `7f9b591` (`hey-this-is-andrew`)
- **Affected Files:** `BeUnconventionalHQ/package.json`, `sites/be-unconventional-hq/package.json`, `hey-this-is-andrew/package.json`, `pnpm-lock.yaml`
- **Affected Routes:** All HQ routes & SSR build/runtime
- **Existing Behavior:** Standalone HQ and monorepo HQ sit on different Astro minor versions and different `@astrojs/react` major versions (`7.1.11` vs `6.0.4`), plus different `wrangler` versions (`4.127.0` vs `4.148.0`).
- **Expected Behavior:** Unify `astro@^7.5.3`, `@astrojs/react@^7.1.11`, `@astrojs/cloudflare@^14.4.11`, and `wrangler@^4.148.0` cleanly in root `pnpm-lock.yaml`, remove unused `fuse.js`, and verify zero unresolved high/critical `pnpm audit` advisories (`SECURITY-006`).
- **Root Cause:** Independent dependency upgrades in `BeUnconventionalHQ` (`b7f40f51`) while `sites/be-unconventional-hq/` stayed frozen.
- **Recommended Solution:** Adopt `30bf5551` dependency specs during Strategy 3 import, run `pnpm audit` to verify remaining advisories post-Astro `7.5.3`, and align `wrangler` cleanly across the workspace.
- **Dependencies:** `MONOREPO-002`, `HQ-MIGRATION-003`.
- **Migration Risks:** Workspace peer-dependency conflicts between `@andrew/local-cms` (`peerDependencies: astro ^7.3.1`), `@astrojs/react` v7, and other sites on Astro 7.x.
- **Acceptance Criteria:** `pnpm install --frozen-lockfile` resolves with 0 peer errors across all sites/packages; `pnpm audit` shows 0 unresolved high/critical prod advisories; `astro check`, `test`, and `build` pass across all sites.
- **Required Regression Tests:** `pnpm check`, `pnpm test`, `pnpm build`, and `wrangler deploy --dry-run` on `sites/be-unconventional-hq` and `sites/hey-this-is-andrew`.
- **Required Owner Input:** None unless a workspace-wide Astro `7.5.3` bump affects another site (`venomslab`, `reelay`, `netta`).

---

### MONOREPO-005: Cloudflare Preview Secret/Storage Inheritance & Version-Promotion Hazard on HQ
> **Target Milestone:** `M0` | **Source:** Agent A (`hq-baseline`) (Doc #4 (`HQ-BASELINE-AND-MIGRATION.md`)) | **Overlap Cluster:** `C-03` (Related to primary `SECURITY-004`; cross-references `SECURITY-004`, `NEWSLETTER-003`)

- **ID:** `MONOREPO-005`
- **Priority:** `P2`
- **Verification Status:** Confirmed Defect (verified via `BeUnconventionalHQ/wrangler.jsonc:92-99` @ `30bf5551`, `branch-preview.yml:13`, and `hey-this-is-andrew/CLOUDFLARE.md:105-129`)
- **Evidence:** Even on `30bf5551`, `BeUnconventionalHQ/wrangler.jsonc:92-99` binds the **exact same production** `SESSION` (`c50225e13ddf4dbbaa6711c7b275bc21`) and `KV` (`39a5bcb599264b7b8cfffcd6c867bf16`) namespaces inside `"previews"`, while top-level `vars` sets `"KIT_SYNC_SIGNUPS": "true"` (and `branch-preview.yml:13` warns that a preview test signup is live). Additionally, `CLOUDFLARE.md:108-116` (citing HQ's 2026-11-05 incident) confirms dashboard secret edits promote the newest Worker version (an unmerged preview) directly to production.
- **Relevant Repository:** Both (`BeUnconventionalHQ` & `hey-this-is-andrew`)
- **Commit SHA:** `30bf5551` (`BeUnconventionalHQ`), `7f9b591` (`hey-this-is-andrew`)
- **Affected Files:** `BeUnconventionalHQ/wrangler.jsonc`, `BeUnconventionalHQ/.github/workflows/branch-preview.yml`, `sites/be-unconventional-hq/wrangler.jsonc`, `.github/workflows/cloudflare-preview.yml`, `scripts/cloudflare.mjs`
- **Affected Routes:** All preview Worker URLs (`*-beunconventionalhq.heythisisandrewb.workers.dev`), `/_actions/subscribe`, `/api/subscribe`
- **Existing Behavior:** Preview builds inherit production KV, production `KIT_SYNC_SIGNUPS=true`, and production secrets, and dashboard secret edits while a preview is newest deploy the preview branch to production.
- **Expected Behavior:** Preview builds bind dedicated preview KV namespaces and disable external mutating syncs (`KIT_SYNC_SIGNUPS: "false"` + runtime preview kill-switch), and secret updates always ship via GitHub Secrets + `--secrets-file` (or `wrangler versions secret put`).
- **Root Cause:** Cloudflare Worker previews share Worker-level secrets and fallback storage unless explicitly isolated in `wrangler.jsonc` `previews` and runtime env checks.
- **Recommended Solution:** Provision dedicated preview KV namespace IDs in `wrangler.jsonc` `previews`, set `"KIT_SYNC_SIGNUPS": "false"` in `previews.vars` plus runtime preview hostname guard in `subscribe`, and enforce `cloudflare.mjs` `--secrets-file` deployments post-cutover.
- **Dependencies:** Owner Cloudflare preview KV provisioning; coordinate with Agent G (`qa-security`) preview kill-switch design.
- **Migration Risks:** Any QA/E2E form test on a preview branch writes test data directly into production subscriber KV and Kit.
- **Acceptance Criteria:** Preview `wrangler.jsonc` uses non-production KV IDs, preview builds disable Kit syncs and return dry-run/blocked status on production-mutating calls, and CI docs enforce `--secrets-file`.
- **Required Regression Tests:** `scripts/actions-forms.test.mjs` testing preview kill-switch behavior + `scripts/cloudflare.test.mjs` verifying `--preview` flags and preview `noindex` protections.
- **Required Owner Input:** Create preview KV namespace IDs in Cloudflare Account `b10b7bc3e6a0fd361ba0956c8aa7d307` and approve preview `KIT_SYNC_SIGNUPS="false"` override.

---

### NEWSLETTER-002
> **Target Milestone:** `M0` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** NEWSLETTER-002
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** (1) `BeUnconventionalHQ/dispatch-kit-worker/wrangler.jsonc:27-30` keeps `"PERSONALIZE": "false"` pending live Kit Liquid verification (`#278`), even though `NewsletterForm.astro` and `/newsletter.astro` actively collect per-reader topic toggles (`Film`, `TV`, `Games`, `Events`) and save them to Kit's `hq_topics` field; (2) `email/hq-dispatch/template.html:364` and `scripts/hq-dispatch.md:497-500` document that `"Anaheim, CA 92805"` is city + ZIP only, whereas US CAN-SPAM requires a valid physical street address, PO box, or registered private mailbox; (3) `email/hq-dispatch/fyc-module.liquid.html:51` hardcodes `"Next on the road to the Oscars"`, which will be inaccurate if an Emmys FYC season activates.
- **Relevant Repository:** `BeUnconventionalHQ`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/dispatch-kit-worker/wrangler.jsonc`, `BeUnconventionalHQ/email/hq-dispatch/template.html`, `BeUnconventionalHQ/email/hq-dispatch/fyc-module.liquid.html`, `BeUnconventionalHQ/scripts/hq-dispatch.md`
- **Affected Routes:** `/newsletter`, Kit email broadcasts
- **Existing Behavior:** Subscribers can select topics on `/newsletter` and receive confirmation `"Your next issue follows these topics"`, yet every weekly draft currently ships identical 1-per-topic slots (`PERSONALIZE: "false"`) until Kit's Liquid `{% case hq_c %}` rendering is verified in a live test send. Email footer lacks a street/PO box address.
- **Expected Behavior:** Either verify Kit's Liquid rendering of `personalizedSlots()` on a test broadcast and flip `PERSONALIZE: "true"`, or align `/newsletter` UI copy until enabled; replace city/ZIP footer with a compliant PO box or registered private mailbox before public list growth; parameterize the FYC milestone eyebrow from `awardsBody` (e.g., `"Next on the road to the Oscars"` vs. `"Next on the road to the Emmys"`).
- **Root Cause:** `#278` live Kit Liquid send verification was deferred during launch, and PO box setup is an owner operational step.
- **Recommended Solution:** Run a 1-subscriber Kit test broadcast with `PERSONALIZE: "true"` (verifying Kit preserves `{% capture %}` / `{% raw %}` / `{% case %}` blocks without stripping HTML tables), parameterize `fyc-module.liquid.html:51` via `milestone_eyebrow`, and require a valid physical postal address field in `NewsletterConfig` for all creators.
- **Dependencies:** Kit account test send; owner PO box / private mailbox registration.
- **Migration Risks:** Low; testing on an internal-only segment in Kit carries zero subscriber exposure.
- **Acceptance Criteria:** Test send in Kit renders the exact topic-filtered boxes for a 2-topic test subscriber without Gmail clipping (`<102 KB`); footer carries a CAN-SPAM compliant physical address; FYC module milestone header adapts per `awardsBody`.
- **Required Regression Tests:** `dispatch-kit.test.mjs` test asserting `personalizedSlots()` covers all 15 topic masks with `{% raw %}` escaping and `<102 KB` payload size; `hq-dispatch-email.test.mjs` test checking dynamic `milestone_eyebrow` for Oscars and Emmys.
- **Required Owner Input:** (1) Approve running a single internal test broadcast in Kit to verify `PERSONALIZE: "true"`; (2) Confirm PO box / physical mailing address for CAN-SPAM compliance.

---

### ONBOARDING-003
> **Target Milestone:** `M7` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`))

- **ID:** `ONBOARDING-003`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Defect` (verified by reading `sites/hey-this-is-andrew/src/data/client-work.ts` and `git show db9e674`)
- **Evidence:** `sites/hey-this-is-andrew/src/data/client-work.ts` (committed at `db9e674498e0f5e93eecebd30196b126b57807cd` on `codex/client-work-offering` and already merged into `main`) lists `'Cloudflare Pages launch'` in Tier 1 (`line 36`) and Tier 2 (`line 55`), even though `CLOUDFLARE.md`, `scripts/cloudflare.mjs`, and `@astrojs/cloudflare` v14 deploy **Cloudflare Workers + Static Assets** (Cloudflare Pages cannot run Astro v6/7 `@astrojs/cloudflare` server routes like `/api/contact`, as proven in `BeUnconventionalHQ/scripts/live-status.md:49-55`). Additionally, `client-work.ts` omits client ownership, ongoing infrastructure pass-through costs, and offboarding terms for Tier 3 retainers.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `db9e674498e0f5e93eecebd30196b126b57807cd` (`codex/client-work-offering`, merged in `main` `7f9b5919`)
- **Affected Files:** `sites/hey-this-is-andrew/src/data/client-work.ts` (`lines 36, 55, 62-79`), `sites/hey-this-is-andrew/src/pages/work-with-me.astro`
- **Affected Routes:** `/work-with-me/`
- **Existing Behavior:** Public commercial offering page promises "Cloudflare Pages launch" while the actual monorepo deploys Cloudflare Workers, and does not clarify client account ownership (domain, Cloudflare, Resend, Kit, Buffer, Meta) or offboarding/export rights.
- **Expected Behavior:** Public commercial copy accurately describes Cloudflare hosting ("Cloudflare launch" or "Cloudflare Workers launch") without em dashes, clearly states that clients own their domains and third-party accounts (Resend, Kit, Buffer, social accounts), and aligns Tier 3 retainer scope with realistic solo-operator capacity.
- **Root Cause:** `codex/client-work-offering` (`2026-11-16`) was authored before `scripts/cloudflare.mjs` (`2026-11-24`) standardized all monorepo sites on Cloudflare Workers.
- **Recommended Solution:** Update `client-work.ts` lines 36 and 55 to say `'Cloudflare launch'` (or `'Cloudflare Workers launch'`), add a concise client-ownership & offboarding term block in `CLIENT_WORK` (zero em dashes), and align Tier 3 onboarding intake with the MVCWO boundaries in `CREATOR-ONBOARDING.md` Section 27.4.
- **Dependencies:** Owner approval on public commercial wording (per header comment on `client-work.ts:1`: "Andrew's final approval").
- **Migration Risks:** None (copy/commercial terms update only).
- **Acceptance Criteria:** `/work-with-me/` accurately reflects Cloudflare Workers deployment, contains zero em dashes, and includes explicit domain/account ownership and handoff terms approved by Andrew.
- **Required Regression Tests:** Existing `sites/hey-this-is-andrew/scripts/audit-dist.mjs` checks zero em dashes and valid links on `/work-with-me/`.
- **Required Owner Input:** Andrew must approve any wording edits to `sites/hey-this-is-andrew/src/data/client-work.ts` (including ownership/offboarding language and whether Tier 3 retainer stays public before automation packaging finishes).

---

### ONBOARDING-004
> **Target Milestone:** `M7` | **Source:** Agent F (`onboarding-ops`) (Doc #9 (`CREATOR-ONBOARDING.md`))

- **ID:** `ONBOARDING-004`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Defect` (verified via code inspection of `packages/local-cms/src/store.mjs` and `sites/hey-this-is-andrew/local-cms.config.mjs` + `src/data/*.json`)
- **Evidence:** 1. `packages/local-cms/src/store.mjs:113-122` refuses any POST payload that is not a non-empty JSON array (`if (!Array.isArray(parsed))` -> HTTP 400; `if (parsed.length === 0)` -> HTTP 400).
  2. Yet `sites/hey-this-is-andrew/local-cms.config.mjs:149-209` registers three collections pointing to **JSON object** files: `services` (`src/data/services.json`, starts with `{ "lede": ... }`), `press` (`src/data/press.json`, starts with `{ "email": ... }`), and `site` (`src/data/site.json`, starts with `{ "title": ... }`).
  3. Additionally, `sites/hey-this-is-andrew/src/data/projects.json` contains `[]` (3 bytes), which triggers `Refusing to write an empty array` if saved with zero projects.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `packages/local-cms/src/store.mjs` (`lines 106-129`), `packages/local-cms/src/config.mjs`, `packages/local-cms/src/route.astro`, `sites/hey-this-is-andrew/local-cms.config.mjs` (`lines 75-94, 149-209`)
- **Affected Routes:** `/local-cms`, `/api/local-cms/data/services`, `/api/local-cms/data/press`, `/api/local-cms/data/site`, `/api/local-cms/data/projects` (dev-only)
- **Existing Behavior:** Attempting to edit and save `services`, `press`, or `site` in `/local-cms` fails validation because the files are JSON objects rather than arrays; attempting to save `projects.json` while empty is refused by the non-empty guard.
- **Expected Behavior:** `@andrew/local-cms` natively supports both `type: 'collection'` (non-empty array by default, with optional `allowEmpty: true` for legitimately empty lists like early-stage `projects`) and `type: 'singleton'` (validated non-empty JSON object for site settings, press kits, and service blocks), preserving the anti-store-wiping guard (`null`, `{}`, missing required fields still refused).
- **Root Cause:** `services`, `press`, and `site` were appended to `sites/hey-this-is-andrew/local-cms.config.mjs` without extending `@andrew/local-cms` beyond HQ's original array-of-documents store format.
- **Recommended Solution:** Add `kind: 'collection' | 'singleton'` (default `'collection'`) and optional `allowEmpty?: boolean` (default `false`) to `packages/local-cms/src/config.mjs`, `store.mjs`, `middleware.mjs`, and `route.astro`, and mark `services`, `press`, and `site` as `kind: 'singleton'` in `sites/hey-this-is-andrew/local-cms.config.mjs`.
- **Dependencies:** None.
- **Migration Risks:** Low; default `kind: 'collection'` and `allowEmpty: false` preserve 100% backward compatibility with existing collections and the HQ anti-blanking safety guarantee.
- **Acceptance Criteria:** Opening `/local-cms` under `pnpm dev` loads and successfully saves `services.json`, `press.json`, and `site.json` as formatted JSON objects while still rejecting `null`, `{}`, empty arrays on protected collections, or missing required fields.
- **Required Regression Tests:** Add unit tests in `packages/local-cms/scripts/store.test.mjs` and `middleware.test.mjs` for `kind: 'singleton'` (valid save, reject `null`/`[]`/`{}`/missing required) and `allowEmpty: true` vs `false`.
- **Required Owner Input:** None.

---

### PERF-001
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### PERF-002
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### PERF-003
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

### PERSONAL-006
> **Target Milestone:** `M2` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-17` (Related to primary `SEO-002`; cross-references `SEO-002`)

- **ID:** PERSONAL-006
- **Priority:** P2
- **Verification Status:** Verified Live (both origins) + Source Verified
- **Evidence:** `sites/hey-this-is-andrew/src/pages/press.astro:13` renders `<link rel="canonical" href={target} />` where `target = "${base}/about/#press"`, outputting relative canonical `/about/#press` on Cloudflare and `/hey-this-is-andrew/about/#press` on GitHub Pages, and lacks `<meta name="robots" content="noindex" />` (compare with `src/pages/build.astro:6,14-15` which properly emits an absolute `new URL(target, Astro.site).href` canonical and `noindex`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/press.astro`, `sites/hey-this-is-andrew/src/pages/404.astro`
- **Affected Routes:** `/press/`, `/404`
- **Existing Behavior:** `/press/` outputs a relative canonical URL and omits `noindex`; `/404` (`404.astro`) also omits `noindex={true}` when fetched directly (HTTP 200 with self-referencing canonical `/404/`).
- **Expected Behavior:** `/press/` matches `build.astro` with an absolute `https://` canonical pointing to `.../about/#press` and `<meta name="robots" content="noindex" />`; `/404` passes `noindex={true}` to `BaseLayout`.
- **Root Cause:** `press.astro` (Oct 7) was not updated when `build.astro` (Nov 24) standardized absolute canonicals + `noindex` on redirect stubs.
- **Recommended Solution:** Align `press.astro` with `build.astro` (or replace `/press` with a native Astro redirect in `astro.config.mjs`) and add `noindex={true}` on `404.astro`.
- **Dependencies:** None.
- **Migration Risks:** None.
- **Acceptance Criteria:** Both `/press/` and `/404` emit `<meta name="robots" content="noindex..." />` and `/press/` emits an absolute `https://` canonical URL.
- **Required Regression Tests:** Extend `scripts/audit-dist.mjs` redirect-stub check to validate absolute canonical URLs and `noindex` presence.
- **Required Owner Input:** None.

---

### PERSONAL-007
> **Target Milestone:** `M0` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-14` (Related to primary `MONOREPO-006`; cross-references `MONOREPO-006`)

- **ID:** PERSONAL-007
- **Priority:** P2
- **Verification Status:** Verified Live + Git CLI + GitHub API (`ae0a27b8`)
- **Evidence:** Local `main` (`7f9b5919`) is `[ahead 6, behind 52]` vs. local `origin/main` (`32671c82`) and 72 commits behind remote GitHub `main` (`ae0a27b8`). Local `main` holds 6 unpushed `chore(htia): update social-latest snapshot` commits plus dirty working-tree edits (`social-latest.json` `generated_at: 2026-12-23T16:05:03Z`, 8 deleted / 8 untracked files in `public/social-thumbs/`). Meanwhile, remote `ae0a27b8` and both live hosts serve `social-latest.json` frozen at `2026-12-01T15:54:45Z` (22 days old, exceeding `SOCIAL_LATEST_STALE_DAYS = 7` in `src/lib/social-latest.ts:52`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/data/social-latest.json`, `sites/hey-this-is-andrew/public/social-thumbs/*`, `sites/hey-this-is-andrew/src/components/PressSection.astro`
- **Affected Routes:** `/about/#press` (Press Kit follower/subscriber stats)
- **Existing Behavior:** Production Press Kit stats (`411` YT / `1,007` IG) are 22 days stale because local-only snapshot updates never reach GitHub `main`, and local `main` cannot fast-forward cleanly.
- **Expected Behavior:** Automated `social-latest.json` updates run cleanly via CI (or push cleanly to `main` without diverging), keeping live Press Kit metrics within `SOCIAL_LATEST_STALE_DAYS` (7 days).
- **Root Cause:** Local snapshot sync commits were written directly to local `main` while remote `main` advanced via Venom Lab merges and GitHub Actions sync workflows.
- **Recommended Solution:** After Phase 1+2 audit completes, reconcile local `main` against remote `origin/main` (preserving the latest Dec 23 `social-latest.json` + `social-thumbs/*`), and migrate `social-latest.json` snapshot generation into a scheduled GitHub Actions workflow (coordinated with Agent C & Agent E).
- **Dependencies:** Agent C / Agent E content sync consolidation; clean git reconciliation in Phase 3.
- **Migration Risks:** Naive `git reset` would lose local Dec 23 `social-latest.json` and `public/social-thumbs/*`; must reconcile carefully with owner approval.
- **Acceptance Criteria:** `isSocialSnapshotStale(getSocialLatest()) === false` on production builds, and `git rev-list --left-right --count main...origin/main` returns `0 0`.
- **Required Regression Tests:** `sites/hey-this-is-andrew/scripts/social-latest.test.mjs` plus CI staleness warning check.
- **Required Owner Input:** Confirm which local cron/launchd script writes `social-latest.json` so it can be migrated or paused cleanly.

---

### PERSONAL-008
> **Target Milestone:** `M4` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`))

- **ID:** PERSONAL-008
- **Priority:** P2
- **Verification Status:** Verified Live + Source + `git show 3ecd66b`
- **Evidence:** 1. `astro.config.mjs:26` redirects `/work` -> `/#work`, which no longer exists on the homepage (`SelectedWork.astro` is not mounted in `HomeSections.astro`).
  2. `astro.config.mjs:27` redirects `/goals` -> `/build/#goals`, which then meta-refreshes to `/writing/#goals` (double hop).
  3. `src/data/projects.json` is empty `[]`, emitting 4 `[WARN] [content] The collection "projects" does not exist or is empty` warnings on every build.
  4. `src/pages/sitemap.astro:9-20` lists `/build/` instead of `/writing/` and omits `/work-with-me/` entirely.
  5. `src/pages/api/search.json.ts` misses brand hub pages (`/brands/be-unconventional-hq/`, `/ccc/`), points goals to `/build/#<id>`, and does not deep-link gear items: already fixed on unmerged branch `origin/fix/search-brands-gear-deeplinks-dec01` (`3ecd66b`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Unmerged fix `3ecd66b`
- **Affected Files:** `sites/hey-this-is-andrew/astro.config.mjs`, `sites/hey-this-is-andrew/src/pages/sitemap.astro`, `sites/hey-this-is-andrew/src/pages/api/search.json.ts`, `sites/hey-this-is-andrew/src/components/GearGrid.astro`, `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro`
- **Affected Routes:** `/work`, `/goals`, `/sitemap/`, `/api/search.json`, `/gear/`
- **Existing Behavior:** Dead anchor redirect on `/work`, double redirect on `/goals`, incomplete human `/sitemap/`, and incomplete CommandPalette search index.
- **Expected Behavior:** `/work` redirects to `/work-with-me/` (or `/#services`), `/goals` redirects directly to `/writing/#goals`, `/sitemap/` accurately indexes `/writing/` and `/work-with-me/`, and `/api/search.json` includes BE HQ, CCC, `/writing/#<goal>`, and gear item deep-links.
- **Root Cause:** Navigation/IA refactors consolidated `/build/` into `/writing/`, added `/work-with-me/`, and retired `SelectedWork.astro` without updating legacy redirects, `sitemap.astro`, or merging branch `3ecd66b`.
- **Recommended Solution:** Update `astro.config.mjs` redirects and `src/pages/sitemap.astro`, and cherry-pick/merge `origin/fix/search-brands-gear-deeplinks-dec01` (`3ecd66b`) in Phase 3 (adjusting goal links to `/writing/#<id>`).
- **Dependencies:** None.
- **Migration Risks:** Low; verify `GearGrid.astro` hash handling from `3ecd66b` does not conflict with recent Nov 27 `GearGrid.astro` edits.
- **Acceptance Criteria:** Zero broken anchor redirects, single-hop `/goals` -> `/writing/#goals`, `/sitemap/` includes `/writing/` and `/work-with-me/`, and searching `"CCC"` or `"Sony A7IV"` in `CommandPalette` lands on `/ccc/` or `/gear/#gear-item-...`.
- **Required Regression Tests:** `scripts/audit-dist.mjs` dead-anchor check + Playwright test for `/api/search.json` brand/gear queries.
- **Required Owner Input:** Confirm whether `/work` should redirect to `/work-with-me/` or `/#services`, and whether `projects.json` will remain empty (so unused `SelectedWork.astro` can be archived).

---

### PERSONAL-010
> **Target Milestone:** `M3` | **Source:** Agent D (`personal-ux`) (Docs #5-#6 (`PERSONAL-SITE-AUDIT.md`, `DESIGN-PRESERVATION.md`)) | **Overlap Cluster:** `C-10` (Related to primary `STM-002`; cross-references `STM-002`, `STM-001`, `STM-003`)

- **ID:** PERSONAL-010
- **Priority:** P2
- **Verification Status:** Verified Live + Source + Filesystem Verified
- **Evidence:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro:16-52` globs `../../assets/sip-the-magic/*.{jpg,jpeg,png,webp}` for 4 filenames (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`), but `sites/hey-this-is-andrew/src/assets/sip-the-magic/` does not exist. Live `/brands/sip-the-magic/` renders `"Hero photo pending: src/assets/sip-the-magic/king-arthur-carrousel.jpg"` and `PhotoElevator`'s empty fallback (`"The photographs could not be loaded right now"`). It also hardcodes `@sipthemagic` social URLs and `SipTheMagic@gmail.com`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** Remote `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`; Local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro`, `sites/hey-this-is-andrew/src/data/brands.json`
- **Affected Routes:** `/brands/sip-the-magic/` (currently `noindex, nofollow`, unlisted)
- **Existing Behavior:** Unlisted dev preview page is structurally wired to `@andrew/ui/PhotoElevator.astro` but has zero local photos and unconfirmed social account credentials/handles.
- **Expected Behavior:** Keeps `noindex, nofollow` until Andrew supplies verified Sip the Magic assets and confirms the authorized Instagram account/credentials, then populates `PhotoElevator` via an isolated STM media pipeline (never sharing CCC's `instagram-feed.json`).
- **Root Cause:** Sip the Magic brand launch is still in progress; photo assets and Instagram Graph API credentials have not yet been committed/provisioned.
- **Recommended Solution:** Keep `/brands/sip-the-magic/` unlisted (`noindex`) and `comingSoon: true` in `brands.json` until Agent E's STM PhotoElevator + isolated Instagram sync spec is executed with owner-supplied assets and verified handle/token.
- **Dependencies:** Agent E (`BRAND-INTEGRATIONS.md`) STM specification + Andrew supplying assets/credentials.
- **Migration Risks:** Publishing before confirming the official Instagram handle or isolating credentials risks cross-brand contamination with CCC.
- **Acceptance Criteria:** Zero `"Hero photo pending"` badges and >= 4 self-hosted STM photos rendering inside `PhotoElevator` before removing `noindex` and `comingSoon`.
- **Required Regression Tests:** Playwright check verifying STM `PhotoElevator` renders self-hosted STM images only and zero CCC captions/permalinks appear.
- **Required Owner Input:** Confirm official Sip the Magic Instagram handle, YouTube/TikTok links, contact email, and supply initial photos / Meta Graph API credentials.

---

### PUBLISHING-003
> **Target Milestone:** `M7` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** PUBLISHING-003
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection + Official API Verification)
- **Evidence:** `BeUnconventionalHQ/social-blast-worker/wrangler.jsonc:32-42` and `platforms.mjs:258-343` route X (`6b10cbf28541f09ecb27caac`), Substack Notes (`6b10ccf88541f09ecb27d0b4`), and LinkedIn (`6b10cd1f8541f09ecb27d18f`) through a single Buffer Free-plan organization (cap: 3 channels, 8 lifetime connections/network). TikTok (`postTiktok`, `PARKED_PLATFORMS`) is blocked from Buffer without a paid plan or dropping a channel; direct X API charges `$0.20/post` with URL; direct TikTok Content Posting API restricts unaudited apps to private `SELF_ONLY` posts; YouTube Community has no public posting API.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/social-blast-worker/{platforms.mjs,copy-engine.mjs,wrangler.jsonc}`
- **Affected Routes:** `POST /blast` (outbound publishing)
- **Existing Behavior:** All 3 free Buffer slots on HQ's organization are consumed, leaving zero Buffer capacity for TikTok or additional creators under the same Buffer account.
- **Expected Behavior:** Each creator wanting Buffer-routed platforms (X, Substack Notes, LinkedIn, TikTok) brings their own isolated Buffer account and `BUFFER_API_KEY` (never sharing HQ's Buffer org), or uses zero-cost `Draft-only` mode (with one-tap `x.com/intent/post` and LinkedIn share intent links in the report email).
- **Root Cause:** Platform API economics (X pay-per-post, Substack closed API, TikTok audit gate) make Buffer the only compliant free aggregator, and Buffer Free caps organizations at 3 channels.
- **Recommended Solution:** Document the verified platform matrix in creator onboarding and default new creators to direct free APIs (Bluesky, Threads, Facebook Page, Instagram) + `Draft-only` for X/LinkedIn/Substack/YouTube Community unless the creator provides their own Buffer account credentials.
- **Dependencies:** Creator config schema, onboarding runbook (`CREATOR-ONBOARDING.md`).
- **Migration Risks:** Low; Buffer free-tier terms or GraphQL schema changes could affect `postBuffer()` (which already safely handles `MutationError` inside HTTP 200 responses).
- **Acceptance Criteria:** Platform status matrix accurately classifies all 9 platforms (`Operational`, `Dependent on Buffer`, `Draft-only`, `Configured but disabled`, `Unsupported`); new creator configs cannot accidentally inherit HQ's Buffer channel IDs.
- **Required Regression Tests:** Unit tests verifying missing `BUFFER_API_KEY` or channel IDs report `not-configured` without throwing, and `PARKED_PLATFORMS` (`tiktok`) cannot run even if listed in `LIVE_PLATFORMS`.
- **Required Owner Input:** Decide whether HQ wants TikTok to remain manual/parked or upgrade Buffer / swap one of the 3 channels.

---

### PUBLISHING-004
> **Target Milestone:** `M7` | **Source:** Agent C (`automation-hub`) (Doc #8 (`AUTOMATION-AND-LIFECYCLE.md`))

- **ID:** PUBLISHING-004
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/markdown-for-agents-worker/wrangler.toml:6-8` hardcodes `routes = [{ pattern = "beunconventionalhq.com/*", zone_name = "beunconventionalhq.com" }]`, and `src/index.js:29-46` deletes `Content-Length` and `ETag` when rewriting HTML to Markdown, but does not delete `Content-Encoding` (if origin returns a compressed header) and has no automated deploy workflow or unit tests in `.github/workflows/`.
- **Relevant Repository:** `BeUnconventionalHQ`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/markdown-for-agents-worker/{src/index.js,wrangler.toml,README.md}`
- **Affected Routes:** `beunconventionalhq.com/*` (when `Accept: text/markdown`)
- **Existing Behavior:** Worker is deployed manually via `wrangler deploy`, scoped exclusively to `beunconventionalhq.com/*`, and converts HTML via regex without tests.
- **Expected Behavior:** Reusable `htmlToMarkdown` helper lives in a shared package with unit tests, strips `Content-Encoding` alongside `Content-Length`/`ETag`, skips non-2xx/non-HTML/API responses, and is deployed per creator zone via CI only for sites opting into agent-readiness Markdown negotiation.
- **Root Cause:** Built as a quick standalone free-plan Cloudflare Worker for HQ's Agent Readiness check.
- **Recommended Solution:** Keep `markdown-for-agents` as an optional shared edge helper/Worker with per-site route config, delete `Content-Encoding` on converted responses, and add automated unit tests for `Accept: text/markdown` vs. `text/html` passthrough and `Vary: Accept`.
- **Dependencies:** Shared Worker deployment tooling (`scripts/cloudflare.mjs`).
- **Migration Risks:** Low; because it sits in front of the zone route, any uncaught exception would fail-closed unless `passThroughOnException` or try/catch fallback to origin `fetch(request)` is added.
- **Acceptance Criteria:** Non-markdown requests pass through untouched; `Accept: text/markdown` returns `text/markdown; charset=utf-8` with `Vary: Accept` and valid Markdown; converter errors fall back cleanly to HTML response.
- **Required Regression Tests:** Unit tests for `Accept` header routing, `Vary: Accept` preservation, HTML-to-Markdown conversion (headings, links, lists, entities), and fallback on non-HTML/error responses.
- **Required Owner Input:** Confirm which creator sites (beyond HQ) should opt into `Accept: text/markdown` edge negotiation.

---

### SECURITY-006
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-12` (Related to primary `PERSONAL-005`; cross-references `PERSONAL-005`)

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

### SEO-002
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-17` (Primary Anchor; cross-references `PERSONAL-006`)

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

### SHARED-006
> **Target Milestone:** `M1` | **Source:** Agent B (`platform-arch`) (Docs #2-#3 (`CAPABILITY-REUSE-MATRIX.md`, `ARCHITECTURE-TARGET.md`)) | **Overlap Cluster:** `C-18` (Primary Anchor; cross-references `SEO-003`)

- **ID:** `SHARED-006`
- **Priority:** `P2`
- **Verification Status:** Verified (direct grep across `sites/hey-this-is-andrew/src/` and direct read of `sites/netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro` lines 34-36)
- **Evidence:** (1) `grep -rn "SiteSearch" sites/hey-this-is-andrew/src/` returns only self-references inside `sites/hey-this-is-andrew/src/components/SiteSearch.astro` (992 lines); `BaseLayout.astro` imports `@andrew/ui/CommandPalette.astro` instead. (2) `sites/netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro` renders `<meta name="viewport" content="width=device-width, initial-scale=1" />` on line 35 immediately before `<ChromeMeta color="#181310" lightColor="#faf6ee" />` on line 36, which emits a second `<meta name="viewport">` tag (`packages/ui/src/ChromeMeta.astro` line 56).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/SiteSearch.astro`, `sites/netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro`
- **Affected Routes:** All routes on `netta-henna-and-feathered-soul` (`/`) emit duplicate viewport meta tags; `SiteSearch.astro` is dead source code in `sites/hey-this-is-andrew`
- **Existing Behavior:** Unreferenced 992-line `SiteSearch.astro` remains in `sites/hey-this-is-andrew/src/components/` with hardcoded stale milestones/copy, and `netta-henna-and-feathered-soul` emits two `<meta name="viewport">` elements in `<head>`.
- **Expected Behavior:** Obsolete `SiteSearch.astro` is removed once `SHARED-001` upgrades `CommandPalette.astro`, and `netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro` relies solely on `<ChromeMeta>` for `<meta name="viewport">`.
- **Root Cause:** Incomplete cleanup after migrating `hey-this-is-andrew` to `@andrew/ui/CommandPalette.astro` and adding `<ChromeMeta>` to Netta's layout.
- **Recommended Solution:** Delete `sites/hey-this-is-andrew/src/components/SiteSearch.astro` alongside `SHARED-001`, and remove the redundant line 35 `<meta name="viewport">` from `sites/netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro`.
- **Dependencies:** `SHARED-001` (for `SiteSearch.astro` removal)
- **Migration Risks:** Low; `SiteSearch.astro` is unimported and `<ChromeMeta>` already emits the exact same viewport meta tag.
- **Acceptance Criteria:** (1) `SiteSearch.astro` removed with clean `astro check` and `astro build`; (2) `netta-henna-and-feathered-soul` built HTML contains exactly one `<meta name="viewport">` tag.
- **Required Regression Tests:** Built-HTML meta uniqueness check in shared `audit-dist` (`count(meta[name="viewport"]) === 1`).
- **Required Owner Input:** None.

---

### STM-004
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`))

- **ID:** `STM-004`
- **Priority:** `P2`
- **Verification Status:** `Verified (code inspection)`
- **Evidence:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro` line 177 hardcodes a single static YouTube video title (`Welcome To Sip The Magic! Live Photo Editing Session! + Disney Trip Recap!`) linked only to the channel URL (`https://www.youtube.com/@sipthemagic`) without a video URL or thumbnail; line 223 hardcodes `mailto:SipTheMagic@gmail.com` outside `sites/hey-this-is-andrew/src/data/contact.ts`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro`, `sites/hey-this-is-andrew/src/data/contact.ts`
- **Affected Routes:** `/brands/sip-the-magic/`
- **Existing Behavior:** STM video section displays a hardcoded title linking to the channel root rather than a direct video card, and STM's email address is bypassed by the central `CONTACT` registry.
- **Expected Behavior:** `CONTACT.stm` is centralized in `src/data/contact.ts`, and STM's video block either links directly to a verified canonical YouTube video URL/synced STM channel feed or presents an honest channel link without a stale static title.
- **Root Cause:** Early draft copy was embedded inline during the Nov 18 preview sprint.
- **Recommended Solution:** Add `stm: 'SipTheMagic@gmail.com'` to `src/data/contact.ts`, and either configure an optional STM YouTube channel ID in `@andrew/content-pipeline` or update the card to link cleanly to the verified video/channel URL.
- **Dependencies:** `YOUTUBE-002` (if STM YouTube sync is desired).
- **Migration Risks:** Minimal.
- **Acceptance Criteria:** `SipTheMagic@gmail.com` is sourced from `src/data/contact.ts`; STM video card links to a verified YouTube video or clean channel card with no hardcoded stale title.
- **Required Regression Tests:** Build check + `audit-dist.mjs` link verification on `/brands/sip-the-magic/`.
- **Required Owner Input:** Confirm whether `@sipthemagic` YouTube channel should be synced automatically or stay a manual/channel CTA, and confirm `SipTheMagic@gmail.com`.

---

### TEST-003
> **Target Milestone:** `M1` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`))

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

---

### YOUTUBE-004
> **Target Milestone:** `M3` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-08` (Related to primary `YOUTUBE-002`; cross-references `YOUTUBE-002`, `CONTENT-003`, `YOUTUBE-001`)

- **ID:** `YOUTUBE-004`
- **Priority:** `P2`
- **Verification Status:** `Verified (code + HQ thumbnail-version.test.mjs 8/8 pass)`
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs` lines 109-111 filter thumbnails via `v.bytes > 20000` without storing `i.ytimg.com` `ETag` versions, and lines 171-179 probe only the 15 items in the Atom feed. `BeUnconventionalHQ/scripts/thumbnail-version.test.mjs` (8/8 passing) proves `ETag` decimal-to-lowercase-hex `?v=<hex>` versioning prevents 1-year CDN cache staleness after thumbnail swaps.
- **Relevant Repository:** `hey-this-is-andrew` (reference: `BeUnconventionalHQ`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`hey-this-is-andrew`), `30bf5551` (`BeUnconventionalHQ`)
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs`, `sites/hey-this-is-andrew/src/lib/latest-content.ts`, `sites/hey-this-is-andrew/src/data/videos.json`
- **Affected Routes:** `/`, `/latest/`, `/links/`
- **Existing Behavior:** Swapping a YouTube video thumbnail after upload does not bust CDN/browser caches; minimalist dark `maxresdefault.jpg` thumbnails under 20 KB can be falsely rejected in favor of `hqdefault.jpg`.
- **Expected Behavior:** Every synced YouTube video records `thumbnailVersion` from `i.ytimg.com`'s `HEAD` `ETag`, appends lowercase hex `?v=<hex>` to `i.ytimg.com` URLs, and retains the stored version if a `HEAD` probe fails offline.
- **Root Cause:** HTIA's `sync-youtube.mjs` was written before HQ implemented `src/lib/thumbnail-version.ts`.
- **Recommended Solution:** Move `thumbnail-version.ts` into `@andrew/content-pipeline/src/youtube/thumbnail-version.ts` and adopt it across both HTIA and HQ YouTube syncs and card renderers.
- **Dependencies:** `@andrew/content-pipeline` YouTube module extraction (`YOUTUBE-002`).
- **Migration Risks:** Low; decimal `?v=` returns 404 on `i.ytimg.com`, so strict lowercase hex conversion (already tested in HQ's `thumbnail-version.test.mjs`) is mandatory.
- **Acceptance Criteria:** Synced `videos.json` entries include numeric `thumbnailVersion`; rendered `img` `src`/`srcset` carry `?v=<hex>` on `i.ytimg.com` URLs; failed `HEAD` preserves prior version.
- **Required Regression Tests:** Port HQ's 8 assertions from `thumbnail-version.test.mjs` into `@andrew/content-pipeline` test suite.
- **Required Owner Input:** None.

---

### YOUTUBE-005
> **Target Milestone:** `M4` | **Source:** Agent E (`brand-integrations`) (Doc #7 (`BRAND-INTEGRATIONS.md`)) | **Overlap Cluster:** `C-11` (Related to primary `CAROUSEL-001`; cross-references `CAROUSEL-001`, `A11Y-006`, `DESIGN-001`, `DESIGN-002`, `SHARED-008`)

- **ID:** `YOUTUBE-005`
- **Priority:** `P2`
- **Verification Status:** `Verified (code inspection)`
- **Evidence:** `sites/hey-this-is-andrew/src/components/HomeSections.astro` renders `HeroStatement`, `BrandsSection`, `KitSection`, `WorkWithAndrew`, and `NewsletterSection` (omitting `SelectedWork` and `LatestSection`). `sites/hey-this-is-andrew/src/components/LatestCard.astro` lines 12-20 render video cards as `<button data-video-player>` opening `VideoPlayer.astro` embed modal instead of direct-to-YouTube links. Zero Subscribe CTA (`?sub_confirmation=1`) exists on homepage or `/latest/`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/components/HomeSections.astro`, `sites/hey-this-is-andrew/src/components/LatestCard.astro`, `sites/hey-this-is-andrew/src/components/SelectedWork.astro`, `sites/hey-this-is-andrew/src/components/LatestSection.astro`
- **Affected Routes:** `/`, `/latest/`
- **Existing Behavior:** Homepage visitors only encounter Andrew's YouTube videos by waiting for the auto-rotating hero carousel (where HQ articles often outnumber personal videos); clicking video cards in `LatestCard` traps users in an in-page embed modal instead of driving YouTube channel views and subscriptions.
- **Expected Behavior:** Homepage includes a compact, monochrome "Latest from @HeyThisIsAndrew" direct-to-YouTube video tile block (3 newest long-form uploads, supplementing without replacing `BrandAccordion`) plus a clear `Subscribe on YouTube` CTA (`https://www.youtube.com/@HeyThisIsAndrew?sub_confirmation=1`).
- **Root Cause:** `SelectedWork` was removed from `HomeSections.astro` during homepage simplification, and `LatestCard` prioritized fullscreen modal embeds over direct YouTube channel funneling.
- **Recommended Solution:** Implement a compact shared `VideoCard` grid section on the homepage (coordinating placement with Agent D's `DESIGN-PRESERVATION.md` and Agent B's `VideoCard`/`ShortsOverlay` spec) linking directly to canonical `https://www.youtube.com/watch?v=<id>` URLs with a Subscribe CTA.
- **Dependencies:** Coordination with Agent B (`VideoCard` export) and Agent D (`DESIGN-PRESERVATION.md` hero/carousel guardrails).
- **Migration Risks:** Low; ensure zero duplication between the compact YouTube block and `BrandAccordion`, and keep dark monochrome square styling intact.
- **Acceptance Criteria:** Homepage renders 3 newest long-form YouTube videos from `videos.json` with versioned thumbnails, direct YouTube links (`target="_blank" rel="noopener noreferrer"`), and a visible `Subscribe on YouTube` CTA without breaking `BrandAccordion` or `PhotoElevator`.
- **Required Regression Tests:** Playwright E2E test verifying 3 direct-to-YouTube cards match `videos.json[0..2]`, open valid `https://www.youtube.com/watch?v=` URLs, and Subscribe CTA links to `https://www.youtube.com/@HeyThisIsAndrew?sub_confirmation=1`.
- **Required Owner Input:** Owner sign-off on exact homepage vertical slot (below `BrandsSection` vs above `NewsletterSection`) per A2 design direction.

---

## 6. Priority P3 Findings (Low-Severity Metadata Polish) (1 Findings)

### SEO-003
> **Target Milestone:** `M2` | **Source:** Agent G (`qa-security`) (Docs #10-#11 (`SECURITY-AND-DEPLOYMENT.md`, `TEST-MATRIX.md`)) | **Overlap Cluster:** `C-18` (Related to primary `SHARED-006`; cross-references `SHARED-006`)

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
