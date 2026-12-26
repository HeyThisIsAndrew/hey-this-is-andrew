# Claude Code Implementation Handoff: Milestones 0 Through 8 (Doc #13)

- **Audit Program:** `HEY_THISISANDREW` Personal Website Elevation & Multi-Creator Website Platform Consolidation
- **Handoff Date:** `2026-12-23`
- **Author:** `lead-synthesizer` (synthesizing verified Domain Docs #2-#11 and Master Register [FINDINGS.md](./FINDINGS.md); verified by `verifier-arch` and `verifier-site`)
- **Authoritative Baselines (`2026-12-23`):**
  - `hey-this-is-andrew` local `HEAD` (`main`): `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`[ahead 6, behind 52]` vs local `origin/main`)
  - `hey-this-is-andrew` local `origin/main` tracking ref: `32671c82849ac3b2b56b7dc5fba7d21771c431a0` (`32671c8`, live on sibling Workers `netta-henna-and-feathered-soul`, `reelay`, `venomslab`)
  - `hey-this-is-andrew` live remote GitHub `main` & live Cloudflare Worker (`https://hey-this-is-andrew.heythisisandrewb.workers.dev/`) + live GitHub Pages (`https://heythisisandrew.github.io/hey-this-is-andrew/`): `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (`ae0a27b8`)
  - `BeUnconventionalHQ` `origin/main` & live `https://beunconventionalhq.com/`: `30bf55518e2681ca158e3a15c804ec0d3de14f15` (`30bf5551`, `<meta name="build-date-la" content="2026-12-23">`, PRs `#322`-`#327` merged & live; local `feat/newsletter-banner` has 3 dirty WIP paths; local `main` at `a1cdaafd` behind 24)
  - `hey-this-is-andrew/sites/be-unconventional-hq/`: `69aaa28` (outdated copy; deploy strictly blocked by `NEVER_DEPLOY = new Set(['be-unconventional-hq'])` in `scripts/cloudflare.mjs:56`)
- **Canonical Config Harmonization:** Always implement **`sites/<slug>/site.config.ts`** as the canonical creator configuration filename (reconciling the `creator.config.ts` alias appearing in [CREATOR-ONBOARDING.md](./CREATOR-ONBOARDING.md), [SECURITY-AND-DEPLOYMENT.md](./SECURITY-AND-DEPLOYMENT.md), and [TEST-MATRIX.md](./TEST-MATRIX.md)).
- **Hard Guardrails (Apply Across Every Milestone):**
  1. Never print, commit, or embed secret values in code, configs, tests, or logs.
  2. Never use em dashes (`U+2014`) in any public-facing copy, metadata, or email templates.
  3. Keep `BeUnconventionalHQ` read-only and `NEVER_DEPLOY` active on `sites/be-unconventional-hq/` until Milestone 0 closes AND Andrew explicitly approves Milestone 6 cutover.
  4. Never modify protected `BrandAccordion` switching/zoom mechanics, `PhotoElevator` alternating reel/zoom mechanics, dark monochrome square identity (`--radius: 0`), approved raster brand marks (`hey-thisisandrew.png`, `be-logo.png`, `ccc-logo.png`), or original photography rules.
  5. Stay pinned on `@astrojs/cloudflare` `^14.4.11` (never upgrade to v15 without deliberately migrating `scripts/cloudflare.mjs`, per HQ commit `b7f40f51`).

---

## 1. Milestone Dependency Graph & Cutover Ordering Evaluation

### 1.1 Why Milestone 6 (HQ Cutover) Must NOT Block Milestone 5 (Personal Website Launch)

A critical architectural decision of this plan is **decoupling Milestone 5 (Personal Website Production Launch) from Milestone 6 (Authoritative HQ Consolidation & Production Cutover)**:

1. **Zero Technical Dependency:** `hey-this-is-andrew` only consumes `https://beunconventionalhq.com/api/latest-posts.json` over public HTTPS (already live at `30bf5551` with `Access-Control-Allow-Origin: *`) and links out to `https://beunconventionalhq.com/press` (already live HTTP `200`). It does NOT import code from `sites/be-unconventional-hq/`.
2. **Independent Owner & Legal Gates:** Milestone 6 requires legal counsel sign-off on HQ's CMP/privacy policy (`SECURITY-002`), Media Kit real GA4/Kit stats, 10 past event `coverageMode` values, 5-state FYC rollover testing, and an atomic 4-Worker + SQLite Durable Object cutover window. Blocking Andrew's personal website launch on those HQ external gates would delay fixing `hey-this-is-andrew`'s P0 security headers, `/api/contact` hardening, WCAG 2.2 AA compliance, and approved A2 elevation by weeks unnecessarily.
3. **Lower Blast Radius:** Launching `hey-this-is-andrew` first (Milestone 5) proves the hardened `public/_headers`, SSR `src/middleware.ts`, runtime preview kill-switch, `@andrew/ui` A2 components, and dynamic `ci.yml` matrix in production BEFORE importing HQ's `532+` changed files and 4 Workers in Milestone 6.

```mermaid
flowchart TD
  M0B["M0-B: Sync Monorepo main (7f9b5919 -> ae0a27b8+)"]
  M0A["M0-A: Close 5 Remaining HQ Gates on Standalone BeUnconventionalHQ (>= 30bf5551)"]

  M1["M1: Shared Package Foundations, site.config.ts & Isolation"]
  M2["M2: Security, Preview Kill-Switch, A11y (WCAG 2.2 AA), SEO, Perf & CI E2E"]
  M3["M3: Content Pipeline Consolidation & Brand Integrations (YT, STM, IG, CCC, HQ X-Site)"]
  M4["M4: Personal Website A2 UX Elevation & Protected Component Fixes"]
  M5["M5: Personal Website Production Launch (UNBLOCKED BY HQ)"]

  M6["M6: Authoritative HQ Consolidation & 4-Worker Atomic Cutover (Strategy 3 -> 4)"]
  M7["M7: Multi-Creator Automation Packaging, Onboarding CLI & Fleet Ops"]
  M8["M8: Fictional Test Creator Acceptance Suite (nova-roast-films, M8-01..M8-10)"]

  M0B --> M1
  M1 --> M2
  M1 --> M3
  M2 --> M4
  M3 --> M4
  M4 --> M5

  M0A --> M6
  M1 --> M6
  M2 --> M6
  M6 --> M7
  M3 --> M7
  M7 --> M8
```

---

## 2. Phase 3 Immediate Swarm Queue vs. Post-Phase-3 Claude Handoff Boundary

Immediately following this Phase 2 synthesis, Phase 3 implementation workers in this swarm will execute a **strictly bounded, safe, non-secret, code-only slice of Milestones 1, 2, 3, and 4** inside `hey-this-is-andrew` (leaving `BeUnconventionalHQ` 100% read-only, running zero live deploys/pushes/form-submits, and committing zero secrets). Claude picks up cleanly after Phase 3 using the boundary table below:

| Workstream | Queued for Immediate Phase 3 Swarm Execution (Safe Code/CSS/Test Slice) | Remains for Claude After Phase 3 (Owner/Secret/Deploy/HQ-Gated) |
| :--- | :--- | :--- |
| **Milestone 0** | None (`BeUnconventionalHQ` strictly read-only; git rebase/push requires owner). | Reconcile `hey-this-is-andrew` local `main` (`7f9b5919` -> `ae0a27b8+`) and close the 5 HQ gates on `BeUnconventionalHQ`. |
| **Milestone 1** | `DEPLOY-001`/`TEST-002` (`cloudflare.test.mjs` dynamic discovery), `SHARED-001`/`SHARED-002`/`SECURITY-007` (`@andrew/ui` `CommandPalette`/`PhotoElevator`/`BrandAccordion` brand cleanup), `SHARED-006` (`netta` duplicate viewport + dead `SiteSearch.astro`). | Create `@andrew/site-config` across all 5 sites (`CONFIG-001`, `CONFIG-002`), relocate `venomslab/*` after `32671c8` branch sync (`SHARED-003`), upgrade lockfile to Astro `^7.5.3` / CF `^14.4.11` (`SHARED-007`), matrix `ci.yml` (`DEPLOY-002`), `packages/test-harness/` (`TEST-003`). |
| **Milestone 2** | **Core Phase 3 Target:** `SECURITY-001`/`PERF-003` (`public/_headers` + `src/middleware.ts` + `cloudflare.mjs` single-`/*` preview merge), `SECURITY-002` (error redaction, length caps, Origin check, Turnstile/rate-limit code wiring), `SECURITY-003` (constant-time HMAC-SHA1 + `getSecret()` + `hub.topic`), `SECURITY-004` (runtime preview kill-switch), `A11Y-001..006` (all 21 contrast nodes, mobile drawer Escape/`inert`, ARIA/label fixes, `aria-invalid`, target sizes, `<aside>` landmark), `SEO-002`/`SEO-003`/`PERSONAL-006`, `TEST-001`/`PERSONAL-002`/`YOUTUBE-006` (fix 2 broken E2E specs), `PERF-001`/`PERF-002`. | Provision Turnstile/WebSub/Resend secrets & GitHub Environments (`SECURITY-005`), build-gate `/kit/` + publish owner-approved `/privacy/` (`SECURITY-006`, `PERSONAL-005`), add Firefox + WebKit to CI matrix (`TEST-001`), enable branch protection. |
| **Milestone 3** | Safe code-only prep: `HQ-XSITE-001..003` (`/press` canonical, client-side revalidation, `network.ts` `/api/latest-posts.json` with `<=1` HQ hero cap), `CCC-001..003` (modal copy/licensing + fix dead `capturecreatecaffeinate.com` fallbacks), `INSTAGRAM-001..003` (`--profile ccc\|stm` isolation + signature-churn suppression + `content-sync-push`, `stm` strictly no-op without secrets), `STM-003` (optional `PhotoElevator` props), `YOUTUBE-002`/`YOUTUBE-004` (API v3 + Atom fallback + `?v=<hex>`). | Provision `YOUTUBE_API_KEY`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, verified Resend custom domain (`CCC-001`), `CCC_REEL_URL`, Sip the Magic confirmed handle + `STM_INSTAGRAM_*` + 4 Disney photos (`STM-001`, `STM-002`, `PERSONAL-010`), extract shared `@andrew/content-pipeline` YouTube/IG/classifier (`SHARED-005`, `CONTENT-003..005`). |
| **Milestone 4** | **Core Phase 3 Target (Approved A2):** `SHARED-008` (`@andrew/ui` `VideoCard.astro`, `ShortsOverlay.astro`, `CinematicPlayMark.astro`, `scripts/inline-player.ts`, 4K `Nav`/`Footer`/`base.css` monochrome polish), `DESIGN-001` (bounded Hero Refinement), `DESIGN-002`/`YOUTUBE-005` (compact 3-tile `"Latest from Andrew"` YouTube row + Subscribe CTA), `CAROUSEL-001` (CCC zoomed headline fix), `ELEVATOR-001` (`PhotoElevator` eager-decode observer), `PERSONAL-003`/`PERSONAL-004`/`PERSONAL-008`/`PERSONAL-009` (`/links/` dynamic QR, `/about/` visible affiliate disclosure, redirects + `/sitemap/`). | Cherry-pick/verify `3ecd66b` gear deep-links post-branch-sync (`PERSONAL-008`), final owner copy approval on hero deck and HQ third platform card (`PERSONAL-004`), live Playwright visual diff verification against baseline PNGs. |
| **Milestones 5-8** | None (out of Phase 3 scope). | **100% Claude Handoff:** M5 Personal Launch, M6 HQ Consolidation & 4-Worker Cutover, M7 Automation Packaging & Onboarding CLI, M8 Fictional Test Creator Acceptance Suite. |

*Before starting post-Phase-3 work, Claude MUST run `git log -n 10 --stat` and check which Phase 3 PRs/commits landed so zero work is duplicated.*

---

## 3. Milestone-by-Milestone Implementation Playbook (Milestones 0 Through 8)

---

### Milestone 0: Authoritative HQ Baseline Closure & Monorepo Branch Reconciliation

#### Prerequisites / Gates
- Owner decisions from [EXECUTIVE-SUMMARY.md](./EXECUTIVE-SUMMARY.md#5-consolidated-owner-decisions-and-credentials-checklist) items **A5**, **D1**, **D2**, and **D3**.
- Explicit confirmation that `NEVER_DEPLOY = new Set(['be-unconventional-hq'])` remains active in `hey-this-is-andrew/scripts/cloudflare.mjs:56`.

#### Exact Files to Create / Modify
- **Track M0-B (`hey-this-is-andrew`, unblocks M1-M5):**
  - Reconcile local `main` (`7f9b5919`) with remote `origin/main` (`ae0a27b8+`) preserving latest `sites/hey-this-is-andrew/src/data/social-latest.json` and `sites/hey-this-is-andrew/public/social-thumbs/*`.
  - Clean or relocate untracked `sites/venomslab/scripts/Deploy-Test-Preview.command`.
- **Track M0-A (`BeUnconventionalHQ`, gates M6 only, never blocks M5):**
  - Resolve WIP: `src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, delete untracked `yt-vb4YjO1vWw8.webp`.
  - Modify: `src/lib/fyc.ts`, `src/lib/fyc-badge.ts`, `src/lib/search-index.ts`, `src/data/fyc.json`, `scripts/fyc-lifecycle.test.mjs` (5-state FYC rollover + concurrent `activeSeasons()` + `awardsBody`).
  - Modify: `wrangler.jsonc` (`previews.kv_namespaces` + `previews.vars.KIT_SYNC_SIGNUPS = "false"`), `src/actions/index.ts` (preview write guard).
  - Modify: `email/hq-dispatch/template.html` (CAN-SPAM physical address), `email/hq-dispatch/fyc-module.liquid.html` (`milestone_eyebrow`), `dispatch-kit-worker/wrangler.jsonc` (`PERSONALIZE: "true"` after `#278` test send).
  - Modify (after owner data/legal sign-off): `src/pages/privacy.astro`, `src/pages/media-kit.astro`, `src/data/videos.json` (2026 event `coverageMode`), `src/styles/global.css` (only if post-`f101cbe0` mobile Lighthouse still warrants splitting).

#### Exact Finding IDs Addressed
- `MONOREPO-006`, `PERSONAL-007` (M0-B)
- `HQ-MIGRATION-001`, `HQ-MIGRATION-002`, `HQ-MIGRATION-005`, `MONOREPO-005`, `LIFECYCLE-002`, `LIFECYCLE-003`, `NEWSLETTER-002`, `NEWSLETTER-003` (M0-A)

#### Step-by-Step Instructions
1. **M0-B (Monorepo Sync):** Fetch latest `origin/main` (`git fetch origin`). Back up the dirty Dec 23 `social-latest.json` and `public/social-thumbs/*` outside the conflict path, inspect the 6 local `chore(htia): update social-latest snapshot` commits (`git log origin/main..HEAD`), and fast-forward/rebase cleanly onto `origin/main` (`ae0a27b8+`) so `git rev-list --left-right --count main...origin/main` is `0 0`. Confirm `sites/venomslab/` matches `origin/main` (`32671c8+`). Identify and pause or migrate the local cron writing `social-latest.json`.
2. **M0-A Step 1 (HQ WIP Cleanup):** In `BeUnconventionalHQ`, either finish and open a PR for `feat/newsletter-banner` (`HomeSpotlightBar.astro`) or park the branch; delete untracked `yt-vb4YjO1vWw8.webp`; fast-forward local `main` from `a1cdaafd` to `origin/main` (`>= 30bf5551`).
3. **M0-A Step 2 (5-State FYC Rollover):** In `BeUnconventionalHQ/src/lib/fyc.ts`, expand `SeasonState` to `'tbd' | 'upcoming' | 'active' | 'concluded' | 'archived'`, add `archiveDate` and `awardsBody: 'oscars' | 'emmys'` to season records, replace single-winner `activeSeason()` with `activeSeasons()`, derive search keywords from `awardsBody`, and parameterize `email/hq-dispatch/fyc-module.liquid.html:51` (`milestone_eyebrow`).
4. **M0-A Step 3 (Preview KV/Kit Isolation & CAN-SPAM):** Provision dedicated preview KV namespaces in Cloudflare Account `b10b7bc3e6a0fd361ba0956c8aa7d307`, update `wrangler.jsonc` `previews.kv_namespaces` and `previews.vars.KIT_SYNC_SIGNUPS = "false"`, and add a runtime preview guard in `src/actions/index.ts`. Replace `"Anaheim, CA 92805"` in `email/hq-dispatch/template.html` with Andrew's CAN-SPAM physical address; execute 1-subscriber Kit test broadcast (`#278`) before enabling `PERSONALIZE: "true"`.
5. **M0-A Step 4 (Dashboard, Legal & CWV Checks):** Verify Cloudflare Dashboard settings (disable Bot JS Detections on static HTML, verify `/nlsh/` Tag Gateway MIME, clean Managed `robots.txt`), apply owner-supplied Media Kit stats (`PRESS-003`), event `coverageMode` (`EVENTS-002`), and counsel-approved privacy/CMP updates (`SECURITY-002`), then run live mobile/desktop Lighthouse on `30bf5551+`.

#### Cross-References
- [HQ-BASELINE-AND-MIGRATION.md](./HQ-BASELINE-AND-MIGRATION.md) (Doc #4, Sections 1-3)
- [AUTOMATION-AND-LIFECYCLE.md](./AUTOMATION-AND-LIFECYCLE.md) (Doc #8, Sections 4 & 6)
- [PERSONAL-SITE-AUDIT.md](./PERSONAL-SITE-AUDIT.md) (Doc #5, Section 2)
- [FINDINGS.md](./FINDINGS.md) (Doc #12, `M0` table)

#### Verification Commands & Expected Outputs
```bash
# M0-B (Monorepo)
cd /Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew
git status --short
# Expected: clean working tree (empty output)
git rev-list --left-right --count HEAD...origin/main
# Expected: 0	0

# M0-A (Standalone BeUnconventionalHQ)
cd /Users/thisisandrew/Documents/UpSkill_Projects/BeUnconventionalHQ
git status --short
# Expected: clean working tree on origin/main (>= 30bf5551)
npx astro check && npm run test && npm run build && npm run test:dist && npm run test:e2e
# Expected: 0 errors; 174+ unit/contract tests PASS; 8/8 test:dist PASS; E2E PASS
curl -sS https://beunconventionalhq.com/ | grep -E 'build-sha|build-date-la'
# Expected: build-sha matches origin/main HEAD; build-date-la matches today's America/Los_Angeles date
```

#### Rollback Procedure
- **M0-B:** If branch reconciliation causes unexpected diff in `social-latest.json`, restore from backup branch (`git checkout -b backup/local-main-7f9b5919` created prior to sync).
- **M0-A:** Standard GitHub PR revert on `BeUnconventionalHQ` `main` + `Actions -> Deploy production (force: true)` restores live `beunconventionalhq.com` within ~3 minutes.

#### Section 32 Acceptance Criteria Checklist (Milestone 0)
- [ ] Local `hey-this-is-andrew` `main` is synced cleanly (`0 0`) with remote `origin/main` (`ae0a27b8+`) with zero lost `venomslab-v5` or `social-latest.json` updates.
- [ ] `BeUnconventionalHQ` `feat/newsletter-banner` WIP is merged or cleanly parked, `yt-vb4YjO1vWw8.webp` deleted, and local `main` matches live `origin/main`.
- [ ] `BeUnconventionalHQ/src/lib/fyc.ts` passes 5-state rollover + concurrent Oscars/Emmys tests.
- [ ] `BeUnconventionalHQ/wrangler.jsonc` preview KV namespaces and `KIT_SYNC_SIGNUPS="false"` isolate previews from production subscribers.
- [ ] All `174+` HQ unit tests, `8` `test:dist` suites, and `test:e2e` pass green on clean `BeUnconventionalHQ` `origin/main`.

---

### Milestone 1: Shared Package Foundations, `site.config.ts` & Client Isolation

#### Prerequisites / Gates
- Milestone 0-B (monorepo `main` reconciled with `origin/main`).

#### Exact Files to Create / Modify
- **Create:**
  - `packages/site-config/package.json`, `packages/site-config/src/schema.ts` (`CreatorSiteConfigV1Schema`), `packages/site-config/src/index.ts`, `packages/site-config/scripts/schema.test.mjs`
  - `sites/hey-this-is-andrew/site.config.ts` (and `templates/site-starter/site.config.ts`)
  - `packages/test-harness/package.json`, `packages/test-harness/src/{dist-sweep,security-headers,client-isolation,harness-integrity,playwright-9vp,visual-parity,lighthouse-gate}.mjs`
  - `scripts/client-isolation.test.mjs`
- **Modify:**
  - `packages/ui/src/CommandPalette.astro` (parameterize `fallbackImage`, `timezone`, `defaultBuckets`, `emptyHint`; replace `window.__hqScrollLock` with `@andrew/ui/scripts/scroll-lock.ts`; remove `packages/ui/src/assets/logo-mark.webp`)
  - `packages/ui/src/PhotoElevator.astro` (replace hardcoded CCC default strings with neutral empty defaults; pass CCC copy explicitly from `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro`)
  - `packages/ui/src/BrandAccordion.astro` (move `[data-brand-id="sip-the-magic"]`, `be-red`, `ccc-gold` rules to `sites/hey-this-is-andrew/src/styles/theme.css`)
  - Move `packages/ui/src/venomslab/*` (14 files) -> `sites/venomslab/src/components/` and `packages/tokens/themes/venomslab.css` -> `sites/venomslab/src/styles/theme.css`; remove `./venomslab/*` from `packages/ui/package.json`; update `sites/venomslab/src/**` imports
  - Delete dead `sites/hey-this-is-andrew/src/components/SiteSearch.astro`
  - Fix duplicate `<meta name="viewport">` in `sites/netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro:35`
  - `scripts/cloudflare.mjs` (read `workersSubdomain` / `accountId` from `site.config.ts` / `CF_WORKERS_SUBDOMAIN` with safe fallback; remove hardcoded `heythisisandrewb` assumption)
  - `scripts/cloudflare.test.mjs` (replace hardcoded 3-site array with dynamic `allSites()` / `workspaceGraph()` invariants + synthetic fixture tests)
  - `.github/workflows/ci.yml` (add `permissions: { contents: read }`, dynamic `pnpm cf changed` matrix covering `hey-this-is-andrew`, `netta`, `reelay`, `venomslab`, and root `scripts/cloudflare.test.mjs`)
  - `sites/venomslab/package.json` & `sites/netta-henna-and-feathered-soul/package.json` (wire `"test"` scripts so zero `*.test.mjs` files are orphaned)
  - `packages/ui/package.json`, `packages/local-cms/package.json`, `templates/site-starter/package.json`, `sites/*/package.json`, `pnpm-lock.yaml` (align to `astro ^7.5.3` and `@astrojs/cloudflare ^14.4.11`; **strictly pin below v15**)
  - `ARCHITECTURE.md` (codify Reelay boundary per Doc #3 Section 4)

#### Exact Finding IDs Addressed
- `SHARED-001`, `SHARED-002`, `SHARED-003`, `SHARED-006`, `SHARED-007`, `CONFIG-001`, `CONFIG-002`, `CONFIG-003`, `SECURITY-007`, `DEPLOY-001`, `DEPLOY-002`, `TEST-002`, `TEST-003`, `MONOREPO-004`

#### Step-by-Step Instructions
1. **Fix `scripts/cloudflare.test.mjs` (`DEPLOY-001`, `TEST-002`):** Replace static 3-site arrays at lines `33-37` and `68-72` with dynamic manifest/graph assertions (`ALL.includes('hey-this-is-andrew')`, `!ALL.includes('be-unconventional-hq')`, dynamic `@andrew/local-cms` consumer set) plus a synthetic fixture graph test.
2. **Create `@andrew/site-config` (`CONFIG-001`):** Implement `CreatorSiteConfigV1Schema` verbatim from [ARCHITECTURE-TARGET.md](./ARCHITECTURE-TARGET.md#22-typescript--zod-validation-schema-packagessite-configsrcschemats) (including `SECRET_VALUE_PATTERN` rejection and cross-field `.superRefine()` rules). Author `sites/hey-this-is-andrew/site.config.ts` and `templates/site-starter/site.config.ts`.
3. **Strip Brand Leaks from `@andrew/ui` & `@andrew/tokens` (`SHARED-001..003`, `SECURITY-007`):**
   - Delete `packages/ui/src/assets/logo-mark.webp`; parameterize `CommandPalette.astro` and port HQ's `search-rank.ts` + `scroll-lock.ts` into `@andrew/ui/scripts/`.
   - Neutralize default props in `PhotoElevator.astro` and pass CCC strings explicitly in `PhotographyPortfolio.astro`.
   - Move brand-specific accent CSS out of `BrandAccordion.astro` into `sites/hey-this-is-andrew/src/styles/theme.css`.
   - Relocate all 14 `packages/ui/src/venomslab/*` components and `venomslab.css` into `sites/venomslab/src/`.
4. **Clean Dead/Duplicate Site Code (`SHARED-006`, `CONFIG-002`):** Delete `sites/hey-this-is-andrew/src/components/SiteSearch.astro`, remove line 35 duplicate `<meta name="viewport">` in `sites/netta-henna-and-feathered-soul/src/layouts/BaseLayout.astro`, parameterize `PUBLICATIONS_JSON` in `packages/content-pipeline/worker/substack-relay.mjs`, and read `workersSubdomain`/`accountId` dynamically in `scripts/cloudflare.mjs`.
5. **Align Astro `7.5.3` / CF Adapter `14.4.11` (`SHARED-007`, `MONOREPO-004`):** Upgrade `astro` to `^7.5.3` and `@astrojs/cloudflare` to `^14.4.11` across monorepo sites/packages while verifying `templates/site-starter`, `netta`, `reelay`, and `hey-this-is-andrew` have zero `react`, `tailwindcss`, or `@sanity/*` transitive dependencies.
6. **Bootstrap `packages/test-harness/` & Matrix CI (`DEPLOY-002`, `TEST-003`, `CONFIG-003`):** Wire `"test"` in `sites/venomslab/package.json` and `sites/netta-henna-and-feathered-soul/package.json`; add `client-isolation.test.mjs`, `harness-integrity.test.mjs`, and Reelay first-party boundary assertions; upgrade `.github/workflows/ci.yml` to run `pnpm cf changed` matrix across all affected sites + root tooling tests.

#### Cross-References
- [CAPABILITY-REUSE-MATRIX.md](./CAPABILITY-REUSE-MATRIX.md) (Doc #2)
- [ARCHITECTURE-TARGET.md](./ARCHITECTURE-TARGET.md) (Doc #3, Sections 1, 2, 4)
- [SECURITY-AND-DEPLOYMENT.md](./SECURITY-AND-DEPLOYMENT.md) (Doc #10, Section 6)
- [TEST-MATRIX.md](./TEST-MATRIX.md) (Doc #11, Sections 3 & 4)

#### Verification Commands & Expected Outputs
```bash
node --test scripts/cloudflare.test.mjs
# Expected: 15/15 (or more) PASS, 0 failures

pnpm --filter @andrew/site-config test
# Expected: schema validation + secret rejection + superRefine tests PASS

node --test scripts/client-isolation.test.mjs
# Expected: 0 brand literals in packages/*; unique worker/KV/ratelimit IDs; NEVER_DEPLOY active

pnpm -r test && pnpm --filter site-starter build && pnpm --filter netta-henna-and-feathered-soul build && pnpm --filter venomslab build && pnpm --filter reelay build
# Expected: all unit suites pass (including venomslab 3 tests); all 4 builds exit 0; 0 React/Tailwind/Sanity in site-starter & netta

pnpm --filter site-starter list --depth 5 | grep -E "react|tailwindcss|sanity" || echo "ZERO_BLOAT_OK"
# Expected: ZERO_BLOAT_OK
```

#### Rollback Procedure
- Revert individual Milestone 1 PRs cleanly (`git revert <sha>`); zero production Workers or external state are modified in Milestone 1 until merged and deployed.

#### Section 32 Acceptance Criteria Checklist (Milestone 1)
- [ ] `scripts/cloudflare.test.mjs` passes 100% with dynamic workspace discovery (zero hardcoded site lists).
- [ ] `@andrew/site-config` validates `site.config.ts` and rejects embedded secret tokens.
- [ ] `packages/ui/` and `packages/tokens/` contain zero creator/brand literals (`logo-mark.webp` removed, `venomslab/*` relocated, CCC/HQ/STM strings removed).
- [ ] `pnpm cf changed` for a Venomslab component edit outputs `["venomslab"]` only.
- [ ] Monorepo builds on `astro ^7.5.3` and `@astrojs/cloudflare ^14.4.11` with zero React/Tailwind/Sanity bloat on lightweight sites.
- [ ] `harness-integrity.test.mjs` confirms zero orphaned `*.test.mjs` files across `sites/` and `packages/`, and `ci.yml` gates all monorepo sites dynamically.

---

### Milestone 2: Security Hardening, Preview Kill-Switch, Accessibility (WCAG 2.2 AA), SEO, Performance & CI E2E

> **Phase 3 Immediate Queue:** Code, CSS, header, middleware, A11y, SEO, Perf, and E2E fixes in this milestone are queued for immediate Phase 3 swarm execution. Secret provisioning (`TURNSTILE_*`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, GitHub Environments) and owner `/privacy/` wording approval remain for Claude post-Phase-3.

#### Prerequisites / Gates
- Milestone 1 complete (or M0-B synced for Phase 3 parallel security/A11y PRs).
- Owner decisions **A2**, **A4**, **B2**, **B3** (only for activating live Turnstile/WebSub secrets and publishing `/privacy/`).

#### Exact Files to Create / Modify
- **Create:**
  - `sites/hey-this-is-andrew/public/_headers` (CSP without `'unsafe-eval'`, `HSTS max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `/api/*` `X-Robots-Tag: noindex` + `Cache-Control: no-store`, 30-day static-asset `Cache-Control`)
  - `sites/{netta-henna-and-feathered-soul,reelay,venomslab}/public/_headers` (matching site-appropriate CSP + all 6 baseline headers + 30-day asset cache)
  - `sites/hey-this-is-andrew/src/middleware.ts` (SSR security headers + `/api/*` `X-Robots-Tag: noindex` + runtime preview kill-switch)
  - `packages/automation/src/security/{preview-guard,human-cookie,form-rate-limit,security-headers}.ts` (or `sites/hey-this-is-andrew/src/lib/security/` promoted into `@andrew/automation`)
  - `sites/hey-this-is-andrew/scripts/{contact-api,youtube-webhook}.test.mjs`
  - `e2e/9-viewport-a11y.spec.ts`
- **Modify:**
  - `scripts/cloudflare.mjs:341-348` (merge `X-Robots-Tag: noindex, nofollow` INSIDE existing `/*` block in `_headers` instead of appending a second `/*` block; add `healthRoutes` check in `verify()`)
  - `sites/hey-this-is-andrew/wrangler.jsonc` (add `ratelimits` `FORM_RATE_LIMITER` `limit: 5, period: 60`, `PUBLIC_TURNSTILE_SITE_KEY` var)
  - `sites/hey-this-is-andrew/src/pages/api/contact.ts` (add `FORM_RATE_LIMITER`, Turnstile/`human-cookie`, Origin check, Zod/length caps, remove `details: errBody` and raw `err?.message`, preview kill-switch)
  - `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` (constant-time `crypto.subtle.verify` HMAC-SHA1, `hub.topic` validation on GET, `astro:env/server` `getSecret()`, redacted errors, preview kill-switch)
  - `sites/hey-this-is-andrew/package.json` (`cloudflare.secrets` adds `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_COOKIE_SECRET`)
  - `.github/workflows/{ci,cloudflare,deploy,refresh-token,renew-websub,sync-instagram}.yml` (least-privilege `permissions:`, `timeout-minutes:`, per-site GitHub Environments `prod-<slug>`, `renew-websub.yml` non-zero on error, bi-weekly `0 6 1,15 * *` token refresh)
  - `packages/ui/src/Nav.astro` (mobile drawer `Escape` dismissal, `inert` on `#site-camera-stage`/`footer`, focus trap, focus return to `.menu-btn`, `100dvh` backdrop, clear `inert` on `astro:before-preparation`)
  - `packages/ui/src/Footer.astro` (`min-height: 28px` desktop / `44px` coarse-pointer footer links while keeping mobile `/brands/` footer `<140px`)
  - `packages/tokens/themes/hq-red.css`, `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`, `sites/hey-this-is-andrew/src/components/PressSection.astro`, `sites/hey-this-is-andrew/src/pages/links.astro` (fix all 21 `axe-core` `color-contrast` violations + `44px` mobile touch targets)
  - `sites/hey-this-is-andrew/src/pages/{ccc,brands/index,brands/be-unconventional-hq}.astro` (fix `aria-prohibited-attr` on `#ccc-pinned-stack` / `#hq-pinned-stack` and `label-content-name-mismatch` on brand links)
  - `sites/hey-this-is-andrew/src/components/NewsletterSignup.astro` (add `aria-invalid="true"` + `aria-describedby` + DOM node creation instead of `innerHTML`)
  - `sites/hey-this-is-andrew/src/layouts/BaseLayout.astro` (change `.client-work-footer-contact` `<div>` to `<aside aria-label="Contact Andrew">`, add `omitCanonical` prop, consolidate/self-host Google Fonts)
  - `sites/hey-this-is-andrew/src/pages/{404,press,privacy,work-with-me}.astro` + `astro.config.mjs` (`noindex` + `omitCanonical` on `404.astro`; absolute canonical + `noindex` on `press.astro`; filter `/build/` from sitemap + add `<lastmod>`; trim `/work-with-me/` description `<= 155` chars; gate `kit.astro` via `src/dev-routes/kit.astro` + `labsEnabled()`; update `/privacy/` copy; add `lowPriorityModules()` build transform)
  - `sites/hey-this-is-andrew/src/pages/gear.astro` & `GearCarousel.astro` / `GearGrid.astro` (stabilize `/gear/` CLS `<= 0.03`)
  - `e2e/hero.spec.ts:29`, `e2e/build-navigation.spec.ts:58-74`, `playwright.config.ts` (fix stale assertions, add WebKit + Firefox + 9-viewport + `axe-core` suite)

#### Exact Finding IDs Addressed
- `SECURITY-001`, `SECURITY-002`, `SECURITY-003`, `SECURITY-004`, `SECURITY-005`, `SECURITY-006`, `A11Y-001`, `A11Y-002`, `A11Y-003`, `A11Y-004`, `A11Y-005`, `A11Y-006`, `PERF-001`, `PERF-002`, `PERF-003`, `SEO-002`, `SEO-003`, `TEST-001`, `PERSONAL-002`, `PERSONAL-005`, `PERSONAL-006`, `DEPLOY-003`, `MONITORING-002`

#### Step-by-Step Instructions
1. **Security Headers & `_headers` Merge Fix (`SECURITY-001`, `SECURITY-004`, `PERF-003`):** Fix `scripts/cloudflare.mjs:343-346` first so preview builds merge `X-Robots-Tag: noindex, nofollow` inside an existing `/*` block (add regression test in `scripts/cloudflare.test.mjs`). Then add `public/_headers` to all 4 Cloudflare Workers and wire `src/middleware.ts` into `sites/hey-this-is-andrew`.
2. **Harden `/api/contact` & `/api/youtube-webhook` + Preview Kill-Switch (`SECURITY-002`, `SECURITY-003`, `SECURITY-004`, `MONITORING-002`):** Implement `isPreviewRuntime()` guard returning dry-run JSON on preview `POST /api/contact` and `403 preview_blocked` on preview `POST /api/youtube-webhook`. Add `FORM_RATE_LIMITER`, Turnstile + `human-cookie.ts`, Origin check, length validation, and error redaction to `contact.ts`. Port HQ's `crypto.subtle.verify` HMAC-SHA1 + `hub.topic` check + `getSecret()` to `youtube-webhook.ts`. Add `healthRoutes` probing to `scripts/cloudflare.mjs verify`.
3. **Fix All WCAG 2.2 AA Defects (`A11Y-001..006`):** Fix mobile drawer in `Nav.astro`, fix all 21 contrast violations using HQ's readable text-red token (`f101cbe0`) + `#9e9e9e`/`#a0a0a0` grays, remove prohibited `aria-label` on `#ccc-pinned-stack` & `#hq-pinned-stack`, align brand link `aria-label`s with visible text, add `aria-invalid` on `NewsletterSignup`, expand footer/HQ/links tap targets (`>= 24px` desktop, `>= 44px` coarse mobile), and switch `.client-work-footer-contact` to `<aside>`.
4. **Fix SEO, Privacy, Labs Gating & Performance (`SEO-002`, `SEO-003`, `PERSONAL-005`, `PERSONAL-006`, `SECURITY-006`, `PERF-001`, `PERF-002`):** Apply `404`/`press` `noindex` + canonical fixes, exclude `/build/` from sitemap + emit `<lastmod>`, trim `/work-with-me/` meta description, gate `/kit/` behind `labsEnabled()`, update `/privacy/` copy (once approved), consolidate/self-host Google Fonts + apply `lowPriorityModules()` (`b64b2c92`), and reserve `#gear-monolith` stage height to drive `/gear/` CLS `<= 0.03`.
5. **Fix E2E Specs & Workflow Hardening (`TEST-001`, `PERSONAL-002`, `DEPLOY-003`, `SECURITY-005`):** Update `e2e/hero.spec.ts:29` to accept `/^(https?:\/\/|\/)/` and `e2e/build-navigation.spec.ts:74` to use dynamic counts (`>= 1`); add `e2e/9-viewport-a11y.spec.ts` (`320..3840px` + `axe-core` WCAG 2.2 AA); add `permissions:` + `timeout-minutes:` across workflows; gate production deploys on green CI (removing noisy E2E from hourly content-sync `deploy.yml`).

#### Cross-References
- [SECURITY-AND-DEPLOYMENT.md](./SECURITY-AND-DEPLOYMENT.md) (Doc #10, Sections 2-7)
- [TEST-MATRIX.md](./TEST-MATRIX.md) (Doc #11, Sections 1-4)
- [PERSONAL-SITE-AUDIT.md](./PERSONAL-SITE-AUDIT.md) (Doc #5, Sections 2-3)
- [CREATOR-ONBOARDING.md](./CREATOR-ONBOARDING.md) (Doc #9, Section 22)

#### Verification Commands & Expected Outputs
```bash
node --test scripts/cloudflare.test.mjs sites/hey-this-is-andrew/scripts/contact-api.test.mjs sites/hey-this-is-andrew/scripts/youtube-webhook.test.mjs
# Expected: 100% PASS (429 rate limit, 403 bad Turnstile/HMAC, 403 preview kill-switch, 0 leaked details, single /* block)

pnpm --filter hey-this-is-andrew build && pnpm --filter hey-this-is-andrew run audit:dist
# Expected: 0 errors, 0 em dashes, 0 missing canonicals, 0 kit/index.html in prod dist

pnpm exec playwright test e2e/hero.spec.ts e2e/build-navigation.spec.ts e2e/9-viewport-a11y.spec.ts
# Expected: 100% PASS on Chromium + WebKit; 0 critical/serious axe-core violations across all 16 routes; 0px overflow on 9 viewports; /gear/ CLS <= 0.03
```

#### Rollback Procedure
- Code-only PRs revert cleanly via `git revert`. If CSP blocks a legitimate third-party resource on preview, adjust `public/_headers` directives on the PR preview before merging. If deployed to production, `npx wrangler rollback --name hey-this-is-andrew` restores the prior Worker version in seconds.

#### Section 32 Acceptance Criteria Checklist (Milestone 2)
- [ ] All 4 monorepo Workers ship `6/6` baseline HTTP security headers + 30-day static asset caching; SSR `/api/*` stamps `X-Robots-Tag: noindex` and `Cache-Control: no-store`.
- [ ] Preview `_headers` merge preserves the single `/*` block; preview `POST /api/contact` and `POST /api/youtube-webhook` execute zero external side effects.
- [ ] `POST /api/contact` enforces `FORM_RATE_LIMITER`, Turnstile/human-cookie, Origin check, length caps, and redacted 502 responses; `POST /api/youtube-webhook` enforces constant-time HMAC-SHA1.
- [ ] `axe-core 4.14.0` reports **0 critical and 0 serious** violations across all routes at `390x844` and `1440x900` (including 0 `color-contrast`, 0 `aria-prohibited-attr`, 0 `label-content-name-mismatch`, 0 `region`), and mobile drawer closes on `Escape` with background `inert`.
- [ ] `404.astro` and `press.astro` emit `noindex`; `sitemap-0.xml` excludes `/build/` and includes `<lastmod>`; `/gear/` CLS `<= 0.03`; `/kit/` returns `404` in production builds.
- [ ] `e2e/hero.spec.ts` and `e2e/build-navigation.spec.ts` pass green on both `/` and `/hey-this-is-andrew/`.

---

### Milestone 3: Content Pipeline Consolidation & Brand Integrations (YouTube, Sip the Magic, Multi-Account Instagram, CCC, HQ Cross-Site)

> **Phase 3 Split:** Safe code-only changes (HQ cross-site revalidation + `/press` canonical + hero cap, CCC modal licensing/copy + fallback link fix, multi-account Instagram `--profile` refactor + signature-churn suppression with `stm` no-op, `PhotoElevator` optional props, YouTube API v3 + Atom fallback + `?v=<hex>`) are queued for Phase 3; live secret activations (`YOUTUBE_API_KEY`, `STM_INSTAGRAM_*`, Resend verified domain, `CCC_REEL_URL`, STM asset commit + public launch) remain for Claude once Andrew supplies credentials/assets.

#### Prerequisites / Gates
- Milestone 1 & Milestone 2 security foundations (`SECURITY-002`, `SECURITY-003`, `SECURITY-004`).
- Owner inputs **B1**, **C1**, **C2**, **C3** before activating live API v3, STM Instagram sync, or CCC custom-domain Resend delivery.

#### Exact Files to Create / Modify
- **Create:**
  - `packages/content-pipeline/src/youtube/{client,thumbnail-version,sync}.ts` + `bin/sync-youtube.mjs` + `scripts/youtube-pipeline.test.mjs`
  - `packages/content-pipeline/src/instagram/sync.ts` + `scripts/instagram-pipeline.test.mjs`
  - `packages/content-pipeline/src/classify/story-type.ts` + `scripts/story-type.test.mjs` (ported from HQ `4a197371`)
  - `sites/hey-this-is-andrew/src/lib/stm-instagram.ts`
  - `sites/hey-this-is-andrew/src/assets/sip-the-magic/{king-arthur-carrousel,flos-v8-cafe-carousel,flos-v8-cafe-single,disneyland-reintroduction}.jpg` *(owner-supplied before STM launch)*
- **Modify:**
  - `packages/ui/src/scripts/{youtube-start,embed-pause}.ts` (consolidate latest HQ `30bf5551` versions; delete drifted `sites/hey-this-is-andrew/src/lib/youtube-start.ts`)
  - `packages/ui/src/PhotoElevator.astro` (add strictly optional backwards-compatible `publishedAt`, `slideCount`, `slides[]`, `showPermalinkForPhotos` props)
  - `sites/hey-this-is-andrew/scripts/sync-youtube.mjs` & `sync-instagram.mjs` & `refresh-instagram-token.mjs` (profile-driven `--profile ccc|stm`, dry-run default `--execute`, signature-churn suppression, `pruneOrphanedMedia`, `--refresh-media`, carousel parent ID + STM slide downloads, optional `STM_INSTAGRAM_ACCESS_TOKEN` refresh)
  - `.github/workflows/{sync-youtube,sync-instagram,sync-substack,refresh-token,deploy}.yml` (share `concurrency: content-sync-push`, `ref: main`, `git pull --rebase --autostash`, filter `repository_dispatch` by `client_payload.source`, remove inline `sync:instagram` from `deploy.yml`)
  - `sites/hey-this-is-andrew/src/components/ccc/CccInquiryModal.astro` (add `Photo / video licensing & commercial usage` service option; hydrate submit button text `"Send inquiry"` vs `"Open email draft"` from `GET /api/contact`)
  - `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro` (replace dead `https://capturecreatecaffeinate.com/` fallback permalinks with `CCC_PORTFOLIO` or `/ccc/`)
  - `sites/hey-this-is-andrew/src/data/{ccc.ts,contact.ts,brands.json,nav.ts}` (populate `CCC_REEL_URL` when supplied; add `CONTACT.stm`; flip STM `comingSoon: false` ONLY after launch gate)
  - `sites/hey-this-is-andrew/src/lib/{hq-latest.ts,network.ts}`, `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro`, `sites/hey-this-is-andrew/scripts/hq-latest.test.mjs` (remove stale `HQ_LATEST_DEV_URL`; add idle/IO client-side revalidation on `/brands/be-unconventional-hq/`; replace `network.ts` RSS+OG scrapes with `getLatestPostsForBuild()` capped at `<= 1` HQ hero slide; update `HQ_PRESS_URL = 'https://beunconventionalhq.com/press'`; make tests offline-deterministic)
  - `e2e/ccc-overhaul.spec.ts` (add 390/1440/3840 geometry, keyboard `FlipCard` Contact trigger, and reduced-motion assertions)

#### Exact Finding IDs Addressed
- `SHARED-004`, `SHARED-005`, `CONTENT-001`, `CONTENT-002`, `CONTENT-003`, `CONTENT-004`, `CONTENT-005`, `DEPLOY-004`, `YOUTUBE-001`, `YOUTUBE-002`, `YOUTUBE-003`, `YOUTUBE-004`, `YOUTUBE-006`, `STM-001`, `STM-002`, `STM-003`, `STM-004`, `INSTAGRAM-001`, `INSTAGRAM-002`, `INSTAGRAM-003`, `CCC-001`, `CCC-002`, `CCC-003`, `CCC-004`, `HQ-XSITE-001`, `HQ-XSITE-002`, `HQ-XSITE-003`, `PERSONAL-010`

#### Step-by-Step Instructions
1. **YouTube Consolidation (`YOUTUBE-001..004`, `CONTENT-003`, `SHARED-005`):** Implement `packages/content-pipeline/src/youtube/` combining HQ's YouTube Data API v3 pagination, Shorts/live detection, 50%-floor deleted/private retirement, `ETag` hex `?v=<hex>` thumbnail versioning (`thumbnail-version.ts`), `withFileLock` + atomic writes, and keyless `UULF` Atom fallback. Port HQ's `story-type.ts` (`CONTENT-005`) and latest `youtube-start.ts`/`embed-pause.ts` (`SHARED-005`).
2. **Multi-Account Isolated Instagram Sync (`INSTAGRAM-001..003`, `CONTENT-002`, `CONTENT-004`, `STM-002`):** Refactor `sync-instagram.mjs` to require `--profile <ccc|stm>` and `--execute` (dry-run by default). Enforce strict directory/secret isolation (`CCC_INSTAGRAM_*` -> `src/assets/instagram/`, `STM_INSTAGRAM_*` -> `src/assets/stm-instagram/`). Strip rotating CDN signatures (`row.url`) before diff comparison so zero-change runs produce zero commits. Keep parent carousel ID stable (`downloadCarouselSlides: true` for STM). Remove inline `sync:instagram` from `deploy.yml` and unify all sync workflows under `concurrency: content-sync-push` + `source` dispatch filtering.
3. **Sip the Magic `PhotoElevator` & Launch Gate (`STM-001..004`, `PERSONAL-010`):** Add optional `publishedAt`, `slideCount`, `slides[]`, and `showPermalinkForPhotos` props to `@andrew/ui/PhotoElevator.astro` (zero change to homepage `PhotoElevator`). Build `src/lib/stm-instagram.ts` implementing the 3-tier fallback (synced STM JSON -> retained last-known-good WebPs -> curated `src/assets/sip-the-magic/` seeds, never CCC). Keep `/brands/sip-the-magic/` `noindex` and `comingSoon: true` until Andrew confirms the live `@sipthemagic` handle, commits the 4 starter photos, and provisions `STM_INSTAGRAM_*`.
4. **CCC Commercial Hardening (`CCC-001..004`):** Add commercial licensing to `#ccc-service`, align `CccInquiryModal` submit button copy with `GET /api/contact`, replace all `capturecreatecaffeinate.com` fallback URLs in `PhotographyPortfolio.astro`, wire `CCC_REEL_URL` once supplied, verify `RESEND_FROM_EMAIL` uses a verified custom domain, and retire obsolete `ccc-overhaul` branch after expanded Playwright assertions pass.
5. **HQ Cross-Site Revalidation & Canonical Links (`HQ-XSITE-001..003`):** Switch `HQ_COLLABORATIONS_URL` -> `HQ_PRESS_URL = 'https://beunconventionalhq.com/press'`, remove `HQ_LATEST_DEV_URL`, add non-polling client-side revalidation on `/brands/be-unconventional-hq/` (zero CLS, skip hovered/focused cards), replace `network.ts` RSS+HTML scrapes with `getLatestPostsForBuild()` capped at `<= 1` HQ slide on the personal homepage hero, and convert `hq-latest.test.mjs` to deterministic offline fixtures.

#### Cross-References
- [BRAND-INTEGRATIONS.md](./BRAND-INTEGRATIONS.md) (Doc #7, Sections 1-5)
- [AUTOMATION-AND-LIFECYCLE.md](./AUTOMATION-AND-LIFECYCLE.md) (Doc #8, Sections 2 & 5)
- [CAPABILITY-REUSE-MATRIX.md](./CAPABILITY-REUSE-MATRIX.md) (Doc #2, Section 3)

#### Verification Commands & Expected Outputs
```bash
pnpm --filter @andrew/content-pipeline test
# Expected: youtube-pipeline, instagram-pipeline, story-type, substack suites 100% PASS

node sites/hey-this-is-andrew/scripts/sync-instagram.mjs --profile stm
# Expected: dry-run/skip exit 0 with ZERO API calls, ZERO file writes, ZERO reads of CCC_INSTAGRAM_ACCESS_TOKEN

node --test sites/hey-this-is-andrew/scripts/hq-latest.test.mjs sites/hey-this-is-andrew/scripts/youtube-sync.test.mjs
# Expected: 100% PASS offline with deterministic fixtures

pnpm exec playwright test e2e/ccc-overhaul.spec.ts
# Expected: 100% PASS (mobile package order, keyboard FlipCard Contact, reduced motion, zero overflow)
```

#### Rollback Procedure
- Sync scripts default to dry-run (`--execute` required) and never wipe committed snapshots on upstream failure. If a refactored sync script misbehaves, revert the script commit and existing committed `videos.json` / `instagram-feed.json` snapshots continue serving production with zero broken images.

#### Section 32 Acceptance Criteria Checklist (Milestone 3)
- [ ] YouTube sync classifies long-form/Shorts/live, versions thumbnails with `?v=<hex>`, prunes deleted/private uploads safely (`>= 50%` floor), and falls back cleanly to Atom when keyless.
- [ ] `--profile stm` never reads `CCC_INSTAGRAM_*` and exits `0` cleanly when STM secrets are unset; consecutive identical IG runs produce `0` git diff (zero daily signature churn).
- [ ] All sync workflows share `content-sync-push` concurrency, `ref: main`, `git pull --rebase --autostash`, and `client_payload.source` filters.
- [ ] `/ccc/` keeps curated assets strictly separated from chronological IG (`ccc.astro` never imports `lib/instagram.ts`), includes commercial licensing in the inquiry modal, and contains zero `capturecreatecaffeinate.com` dead links.
- [ ] `/brands/be-unconventional-hq/` links directly to `https://beunconventionalhq.com/press`, refreshes cleanly client-side without CLS, and homepage hero displays `<= 1` HQ slide.

---

### Milestone 4: Personal Website A2 UX Elevation & Protected Component Fixes

> **Phase 3 Immediate Queue:** Full A2 elevation is approved by Andrew (2026-12-23) and queued for immediate Phase 3 execution, subject to strict visual/behavioral verification against all 17 baseline PNGs in `evidence/personal-site/`.

#### Prerequisites / Gates
- Milestones 1 & 2 (shared `@andrew/ui` cleanliness and A11y/security foundations) + Milestone 3 YouTube/HQ data normalization.
- Protected component guardrails from [DESIGN-PRESERVATION.md](./DESIGN-PRESERVATION.md) (Doc #6) strictly enforced.

#### Exact Files to Create / Modify
- **Create:**
  - `packages/ui/src/VideoCard.astro` (tokenized per Doc #3 Section 5.1)
  - `packages/ui/src/CinematicPlayMark.astro` (tokenized per Doc #3 Section 5.1)
  - `packages/ui/src/ShortsOverlay.astro` (desktop inline + mobile portrait/landscape `<dialog>`, Hard Rules 3 & 4 per Doc #3 Section 5.2)
  - `packages/ui/src/scripts/inline-player.ts` (uses `@andrew/ui/scripts/page-scope.ts` and `youtube-start.ts`)
  - `sites/hey-this-is-andrew/src/components/LatestVideosSection.astro` (compact 3-tile direct-to-YouTube block + Subscribe CTA)
- **Modify:**
  - `packages/ui/package.json` (export `./VideoCard.astro`, `./CinematicPlayMark.astro`, `./ShortsOverlay.astro`, `./scripts/inline-player.ts`, `./scripts/youtube-start.ts`)
  - `packages/ui/src/{Nav.astro,Footer.astro,FilterTabs.astro}` & `packages/ui/src/styles/base.css` (4K `>= 2240px` centered nav & edge-to-edge footer per HQ `8fa7a7e8`, single left-origin hover in monochrome `#f0f0f0` per `d61837b3`, WCAG 2.5.8 `.ui-hit-block` & dual-halo `:focus-visible` per `a11y.css`)
  - `packages/ui/src/BrandAccordion.astro` (fix `CAROUSEL-001`: remove/widen `-webkit-line-clamp` inside `.bacc-viewport.is-zoomed .bacc-headline` so CCC's full `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR"` never truncates)
  - `packages/ui/src/PhotoElevator.astro` (fix `ELEVATOR-001`: add `400px` `IntersectionObserver` switching visible column tiles from `loading="lazy"` to `loading="eager"` so middle downward-scrolling columns never appear blank on scroll-in)
  - `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro` & `sites/hey-this-is-andrew/src/pages/index.astro` (bounded Hero Refinement per Doc #6 Section 4: `peek` height `~590-630px` desktop / `~575-610px` mobile, zero-em-dash 1-line intro deck, 3-CTA row `Watch on YouTube` / `Work With Me` / `Explore Brands`, `ctaToControlsGap >= 24px`, fix mobile meta truncation, exclude videos already shown in `#latest-videos` from SpotlightBar slides)
  - `sites/hey-this-is-andrew/src/components/HomeSections.astro` & `sites/hey-this-is-andrew/src/data/sections.ts` (mount `LatestVideosSection` `#latest-videos` in exact DOM order, keeping vertical height `<= 420px`)
  - `sites/hey-this-is-andrew/src/pages/links.astro` (fix `PERSONAL-003`: compute `QrDialog` URL from `Astro.site` + `BASE_URL`)
  - `sites/hey-this-is-andrew/src/components/StorefrontCTA.astro` & `sites/hey-this-is-andrew/src/pages/about.astro` (fix `PERSONAL-009`: add `showDisclosure` default `true` rendering visible `REFERRAL_DISCLOSURE` below `BannerRotator` on `/about/`)
  - `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro` (fix `PERSONAL-004`: replace `thisiscoffeetalk.substack.com` HQ card with confirmed HQ URL)
  - `sites/hey-this-is-andrew/astro.config.mjs`, `src/pages/sitemap.astro`, `src/pages/api/search.json.ts`, `src/components/GearGrid.astro` (fix `PERSONAL-008`: `/work` -> `/work-with-me/`, `/goals` -> `/writing/#goals`, add `/writing/` & `/work-with-me/` to `/sitemap/`, cherry-pick `3ecd66b` brand/gear deep-links)

#### Exact Finding IDs Addressed
- `SHARED-008`, `DESIGN-001`, `DESIGN-002`, `CAROUSEL-001`, `ELEVATOR-001`, `YOUTUBE-005`, `PERSONAL-003`, `PERSONAL-004`, `PERSONAL-008`, `PERSONAL-009`

#### Step-by-Step Instructions
1. **Extract Tokenized `@andrew/ui` A2 Components (`SHARED-008`):** Build `VideoCard.astro`, `CinematicPlayMark.astro`, `ShortsOverlay.astro`, and `scripts/inline-player.ts` strictly following the TypeScript props, Hard Rules 3/4 (sibling `.short-dialog-glow`, `about:blank` teardown, permanent YouTube escape link), and pure monochrome token rules in [ARCHITECTURE-TARGET.md](./ARCHITECTURE-TARGET.md#5-phase-3-implementation-contracts-approved-a2-design-direction).
2. **Apply 4K Nav/Footer/Hover/Focus Polish (`SHARED-008`, `DESIGN-002`):** Backport HQ `8fa7a7e8` 4K centering, `d61837b3` left-origin hover (using `--nav-underline` monochrome `#f0f0f0` on personal site, never red), and `a11y.css` dual-halo `:focus-visible` + `.ui-hit-block`. Verify `netta`, `reelay`, and `site-starter` builds remain visually intact.
3. **Fix Protected `BrandAccordion` & `PhotoElevator` Defects (`CAROUSEL-001`, `ELEVATOR-001`):** Fix zoomed CCC headline clipping in `BrandAccordion.astro` and add the `400px` `IntersectionObserver` eager-load pre-warmer in `PhotoElevator.astro` without altering column alternation, timing, or camera dolly geometry.
4. **Apply Bounded Hero Refinement & `"Latest from Andrew"` Row (`DESIGN-001`, `DESIGN-002`, `YOUTUBE-005`):** Tune `HeroStatement.astro` height so `BrandAccordion` peeks `>= 120px` above the desktop fold (`1440x900`), add the concise zero-em-dash intro deck and 3-CTA row (`Watch on YouTube`, `Work With Me`, `Explore Brands`), ensure `ctaToControlsGap >= 24px` across the 5-viewport iPad Pro zoom matrix, mount compact 3-tile `LatestVideosSection.astro` (`<= 420px` height) with `Subscribe on YouTube`, deduplicate hero post slides, and update `HOME_SECTIONS`.
5. **Ship Personal Site Hygiene Fixes (`PERSONAL-003`, `PERSONAL-004`, `PERSONAL-008`, `PERSONAL-009`):** Dynamic QR URL on `/links/`, visible affiliate disclosure on `/about/`, clean HQ platform card URL, single-hop `/goals` & valid `/work` redirects, updated `/sitemap/`, and `3ecd66b` brand/gear search deep-links.

#### Cross-References
- [DESIGN-PRESERVATION.md](./DESIGN-PRESERVATION.md) (Doc #6, Sections 1-5)
- [ARCHITECTURE-TARGET.md](./ARCHITECTURE-TARGET.md) (Doc #3, Section 5)
- [PERSONAL-SITE-AUDIT.md](./PERSONAL-SITE-AUDIT.md) (Doc #5, Sections 3-4)
- [BRAND-INTEGRATIONS.md](./BRAND-INTEGRATIONS.md) (Doc #7, Section 1.3)

#### Verification Commands & Expected Outputs
```bash
pnpm --filter @andrew/ui test && pnpm --filter hey-this-is-andrew build && pnpm --filter hey-this-is-andrew run audit:dist
# Expected: 0 errors, 0 em dashes, dropdown DOM-order check PASS, /links/ QR matches canonical

pnpm exec playwright test e2e/hero.spec.ts e2e/9-viewport-a11y.spec.ts
# Expected:
# - 1440x900: BrandAccordion top peeks >= 120px above fold; ctaToControlsGap >= 20px
# - BrandAccordion zoomed CCC headline: scrollHeight <= clientHeight (full "DOOR" visible)
# - PhotoElevator scroll-in: 100% of visible tiles in cols 0..3 have complete && naturalWidth > 0 within 500ms
# - 3840x2160: nav links centered, 0px overflow across all 9 viewports
# - /about/: visible REFERRAL_DISCLOSURE text outside modal
# - Monochrome invariant: --radius === '0', zero HQ red leaked onto personal chrome

pnpm --filter netta-henna-and-feathered-soul build && pnpm --filter reelay build && pnpm --filter site-starter build
# Expected: 0 regressions across sibling @andrew/ui consumers
```

#### Rollback Procedure
- Each component change (`@andrew/ui`, `HeroStatement`, `LatestVideosSection`) ships in atomic commits so any visual regression can be reverted independently without unwinding Milestone 2 security fixes. Compare before/after screenshots against `docs/audits/creator-platform/evidence/personal-site/*.png`.

#### Section 32 Acceptance Criteria Checklist (Milestone 4)
- [ ] All 8 Protected Components pass every invariant in [DESIGN-PRESERVATION.md](./DESIGN-PRESERVATION.md#3-regression-acceptance-criteria-for-all-8-protected-components) (`--radius: 0`, approved raster marks, original photography, `BrandAccordion` switch/expand/close, `PhotoElevator` 4-col/2-col/zoom/reduced-motion).
- [ ] `BrandAccordion` zoomed CCC headline displays `"DOOR."` completely unclipped (`CAROUSEL-001`), and `PhotoElevator` shows zero blank middle columns on scroll-in (`ELEVATOR-001`).
- [ ] Bounded Hero Refinement pulls `BrandAccordion` visibly above the fold (`>= 120px` at `1440x900`), fixes mobile tagline truncation, and keeps `ctaToControlsGap >= 20px` across desktop, mobile, and iPad Pro viewports.
- [ ] `"Latest from Andrew"` renders 3 direct-to-YouTube cards + `Subscribe on YouTube` CTA (`<= 420px` height) without duplicating adjacent Hero SpotlightBar slides.
- [ ] `@andrew/ui` exports tokenized `VideoCard`, `ShortsOverlay` (obeying Hard Rules 3 & 4), `CinematicPlayMark`, and 4K nav/footer polish with zero regressions on `netta`, `reelay`, or `site-starter`.
- [ ] `/links/` QR encodes active canonical origin, `/about/` displays visible FTC affiliate disclosure, and `/work`/`/goals`/`/sitemap/`/`/api/search.json` are clean.

---

### Milestone 5: Personal Website Production Launch (Independent of Milestone 6 HQ Cutover)

#### Prerequisites / Gates
- Milestones 1, 2, 3 (core YT/CCC/HQ cross-site), and 4 merged and passing CI on `hey-this-is-andrew` `main`.
- **Explicitly NOT blocked by Milestone 0-A or Milestone 6 (HQ cutover).**
- Owner decisions & credentials **A1**, **A2**, **A5**, **B1**, **B2**, **B3** completed by Andrew.

#### Exact Files to Create / Modify
- `sites/hey-this-is-andrew/package.json` (`cloudflare.siteUrl` set to canonical custom domain, e.g. `"https://heythisisandrew.com"`; `cloudflare.secrets` finalized)
- `sites/hey-this-is-andrew/wrangler.jsonc` (declarative `routes: [{ pattern: "<custom-domain>", custom_domain: true }]` once DNS zone is ready)
- `sites/hey-this-is-andrew/src/data/site.json` (update canonical `url` from `github.io` to custom domain)
- `.github/workflows/deploy.yml` (either stamp `PUBLIC_NOINDEX=1` + cross-origin canonical / static HTML redirect stub to Cloudflare domain, and stop bundling `sites/reelay/dist` & `sites/netta-henna-and-feathered-soul/dist` under `/hey-this-is-andrew/`, then retire after 60-day transition)
- `.github/workflows/cloudflare.yml` (bind `environment: prod-hey-this-is-andrew` for isolated secret injection)

#### Exact Finding IDs Addressed
- `PERSONAL-001`, `SEO-001` (plus final live verification of M2/M3/M4 fixes)

#### Step-by-Step Instructions
1. **Provision Isolated Secrets & Resend Verified Domain:** Create GitHub Environment `prod-hey-this-is-andrew`; populate `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, domain-scoped `RESEND_API_KEY`, verified custom-domain `RESEND_FROM_EMAIL`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_COOKIE_SECRET`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, and `YOUTUBE_API_KEY`. Verify DNS SPF/DKIM/DMARC records in Resend.
2. **Attach Canonical Custom Domain & Deploy Production:** Set `cloudflare.siteUrl` and custom domain route on `hey-this-is-andrew` Worker, merge PR to `main`, and let `Deploy to Cloudflare` (`cloudflare.yml`) deploy atomically via `--secrets-file` and verify `<meta name="build-sha">` + `/api/contact` GET health.
3. **Neutralize Duplicate Indexing on Secondary Origins:** Configure `workers.dev` route or `deploy.yml` GitHub Pages origin to emit `X-Robots-Tag: noindex, nofollow` / static redirect to the canonical custom domain, eliminating split SEO authority.
4. **Enable Branch Protection & Cross-Browser Sign-Off:** Enable GitHub branch protection on `main` requiring `CI Quality Gate`. Run full Playwright verification across **Chromium + WebKit + Firefox** (installing Firefox binary in CI so Firefox transitions from `Unverified` to `Verified`) and Lighthouse mobile/desktop audits against live production, plus one owner-approved live CCC inquiry delivery test and physical iOS/Android manual smoke check.
5. **Submit Canonical Sitemap:** Submit `https://<canonical-domain>/sitemap-index.xml` in Google Search Console.

#### Cross-References
- [PERSONAL-SITE-AUDIT.md](./PERSONAL-SITE-AUDIT.md) (Doc #5, Section 2.4)
- [SECURITY-AND-DEPLOYMENT.md](./SECURITY-AND-DEPLOYMENT.md) (Doc #10, Sections 2-5)
- [CREATOR-ONBOARDING.md](./CREATOR-ONBOARDING.md) (Doc #9, Sections 20.2 & 22)
- [TEST-MATRIX.md](./TEST-MATRIX.md) (Doc #11, Sections 1 & 4)

#### Verification Commands & Expected Outputs
```bash
# 1. Verify live SHA, security headers, canonical, robots, and /api/contact health
pnpm cf verify hey-this-is-andrew "$(git rev-parse origin/main)"
curl -sSI https://<canonical-domain>/ | grep -iE 'content-security-policy|strict-transport-security|x-content-type-options|x-frame-options|referrer-policy|permissions-policy'
# Expected: all 6 headers present, HTTP/2 200

curl -sS https://<canonical-domain>/api/contact
# Expected: {"status":"ok","configured":true,"senderMode":"custom_domain",...} with X-Robots-Tag: noindex

# 2. Verify secondary GitHub Pages origin no longer competes in search
curl -sS https://heythisisandrew.github.io/hey-this-is-andrew/ | grep -iE 'noindex|refresh|canonical'
# Expected: points canonically/redirects to https://<canonical-domain>/

# 3. Verify 3-engine Playwright (Chromium + WebKit + Firefox) + Lighthouse
pnpm exec playwright test --project=chromium-desktop --project=chromium-mobile --project=webkit-desktop --project=webkit-mobile --project=firefox-desktop
# Expected: 100% PASS (Firefox now Verified)
```

#### Rollback Procedure
- **Edge Rollback (< 1 min):** `npx wrangler rollback --name hey-this-is-andrew --message "Rollback personal site launch"`.
- **DNS / GH Pages Rollback:** If custom domain DNS fails propagation, keep `hey-this-is-andrew.heythisisandrewb.workers.dev` active and defer retiring GitHub Pages redirect until DNS/TLS validates clean.

#### Section 32 Acceptance Criteria Checklist (Milestone 5)
- [ ] Single canonical origin serves HTTP `200`, valid TLS, `<meta name="build-sha">` matching `main`, `6/6` security headers, and `sitemap-index.xml` with zero duplicate indexing on GitHub Pages.
- [ ] Live `/api/contact` passes controlled CCC inquiry delivery to `capturecreatecaffeinate@gmail.com` via verified custom domain (`RESEND_FROM_EMAIL`), while blocking spam via Turnstile + `FORM_RATE_LIMITER`.
- [ ] Live `/api/youtube-webhook` rejects unsigned POSTs (`403`) and passes WebSub renewal (`202`/`204`).
- [ ] Chromium, WebKit, and Firefox E2E suites pass 100% (`0` critical/serious `axe-core` errors, `0px` overflow across `320..3840px`), and Lighthouse mobile Performance >= 90 on `/` and `/gear/`.
- [ ] `NEVER_DEPLOY` remains active on `be-unconventional-hq` throughout Milestone 5 (zero impact on live `beunconventionalhq.com`).

---

### Milestone 6: Authoritative HQ Repository Consolidation & Production Ownership Cutover

#### Prerequisites / Gates
- **HARD GATE 1:** All 5 exit items of **Milestone 0-A** green on standalone `BeUnconventionalHQ` `origin/main` (`>= 30bf5551`).
- **HARD GATE 2:** Milestone 1 (`pnpm` workspace Astro `7.5.3` / CF `14.4.11` alignment) & Milestone 2 (`scripts/cloudflare.mjs` `_headers` merge + preview safeguards) complete.
- **HARD GATE 3:** Explicit written approval from Andrew (**D3**) to execute cutover window and provision all 22+ HQ secrets into `HeyThisIsAndrew/hey-this-is-andrew` (`prod-be-unconventional-hq` environment).

#### Exact Files to Create / Modify
- **Create:**
  - `sites/be-unconventional-hq/PROVENANCE.json` (recording exact `BeUnconventionalHQ` source SHA `>= 30bf5551`, import timestamp, file count, and checksum)
  - `.github/workflows/hq-{deploy,ci,branch-preview,sync-articles,sync-youtube,sync-instagram,sync-media-kit,update-analytics,deploy-social-blast,deploy-dispatch-kit,deploy-substack-relay,notify-indexing-api,renew-websub,automation-alert}.yml` (all 14 HQ workflows ported to `pnpm@10.18.3`, Node `22.23.4`, `sites/be-unconventional-hq/**` path filters, staggered crons `:35` vs `:30`, gated by repo variable `HQ_MONOREPO_ACTIVE == 'true'`)
- **Modify / Replace (Strategy 3 Controlled Source Import):**
  - Remove stale `sites/be-unconventional-hq/{package-lock.json,workflows-parked,node_modules}`
  - Import full authoritative `BeUnconventionalHQ` (`>= 30bf5551`) tree into `sites/be-unconventional-hq/` (preserving `social-blast-worker/`, `dispatch-kit-worker/`, `markdown-for-agents-worker/`, `schema/`, `email/hq-dispatch/`, `src/data/*.json`, `public/`, and all `174+` `scripts/*.test.mjs` + `8` `test:dist` suites verbatim!)
  - Root `.nvmrc` (`22.23.4`), root `package.json` (`pnpm.overrides` lifted from HQ security pins), root `.gitattributes` (path-scoped `sites/be-unconventional-hq/src/data/*.json merge=sync-json`) + root `setup-git` registration
  - `packages/ui/src/ChromeMeta.astro`, `scripts/cloudflare.mjs`, `.github/workflows/cloudflare.yml` (port HQ `4d4b63db` opt-in `scheduledRebuildTz` dual-cron DST midnight rebuilds + `<meta name="build-date-local">`)
  - **Atomic Cutover PR Only (after parity proven & standalone workflows disabled):** Remove `'be-unconventional-hq'` from `NEVER_DEPLOY` in `scripts/cloudflare.mjs:56`; update `AGENTS.md`, `ARCHITECTURE.md`, and `CLOUDFLARE.md` to declare `sites/be-unconventional-hq/` authoritative.

#### Exact Finding IDs Addressed
- `HQ-MIGRATION-003`, `HQ-MIGRATION-004`, `MONOREPO-001`, `MONOREPO-002`, `MONOREPO-003`, `LIFECYCLE-001`, `DEPLOY-005`, `PUBLISHING-002`

#### Step-by-Step Instructions
1. **Stage 1: Pre-Cutover Import (Zero Production Impact, `NEVER_DEPLOY` Still Active):**
   - Audit the 9 historical monorepo commits on `sites/be-unconventional-hq/` (`326da6c..69aaa28`) to confirm no needed `@andrew/ui` fix is lost.
   - Briefly pause `BeUnconventionalHQ` sync crons, execute Strategy 3 Controlled Source Import into `sites/be-unconventional-hq/` with `PROVENANCE.json`, delete stale `package-lock.json` and `workflows-parked/`, remove unused `fuse.js`, and wire root `pnpm-lock.yaml` + `.gitattributes` `merge-sync-json`.
   - Keep **exact** Cloudflare Worker names (`beunconventionalhq`, `hq-social-blast`, `hq-dispatch-kit`, `markdown-for-agents`), KV IDs (`SESSION: c50225e13ddf4dbbaa6711c7b275bc21`, `KV: 39a5bcb599264b7b8cfffcd6c867bf16`), `FORM_RATE_LIMITER` (`4101`), `HQ_SITE`, and DO SQLite classes/migrations (`BlastState` / `KitDraftState`, tag `v1`) **100% verbatim**.
   - Author all 14 `.github/workflows/hq-*.yml` workflows gated behind `vars.HQ_MONOREPO_ACTIVE == 'true'` and validate full HQ test parity on a monorepo PR (`astro check` + `174+` tests + `build` + `8` `test:dist` + `test:e2e`).
2. **Stage 2: Generalize DST Midnight Rebuilds (`LIFECYCLE-001`, `DEPLOY-005`):** Port HQ `4d4b63db` into `ChromeMeta.astro` and `scripts/cloudflare.mjs` (`needsDeploy()` checking `liveBuildDate !== todayInSiteTz` for opted-in sites) with 3-year DST boundary tests.
3. **Stage 3: Atomic Production Ownership Cutover Window (Explicit Owner Approval):**
   - Provision all 22+ HQ secrets into `HeyThisIsAndrew/hey-this-is-andrew` (`prod-be-unconventional-hq` environment).
   - Disable ALL `.github/workflows/*.yml` triggers in standalone `HeyThisIsAndrew/BeUnconventionalHQ` so two repos never race on Workers or `src/data/*.json`.
   - Merge the dedicated cutover PR removing `'be-unconventional-hq'` from `NEVER_DEPLOY`, updating `AGENTS.md`/`ARCHITECTURE.md`/`CLOUDFLARE.md`, and setting `HQ_MONOREPO_ACTIVE = 'true'`.
   - Run `hq-deploy.yml`, `hq-deploy-social-blast.yml`, and `hq-deploy-dispatch-kit.yml` from `hey-this-is-andrew`.
   - Immediately verify `<meta name="build-sha">` and `<meta name="build-date-la">` on `beunconventionalhq.heythisisandrewb.workers.dev`, run `POST /blast {"inspect":true}` (must return `"nothing-new"` with `threads:token` intact) and `POST /draft {"dryRun":true}`, and verify zero duplicate posts on the next cron tick.
4. **Stage 4: 7-Day Soak, Archive & Strategy 4 Incremental Extraction (`MONOREPO-003`):**
   - After 7 consecutive days of clean monorepo crons/deploys, archive `HeyThisIsAndrew/BeUnconventionalHQ` read-only on GitHub.
   - Execute Strategy 4 one module per PR (adopting `@andrew/ui/scripts/page-scope.ts`, `RouteTransitions`, `@andrew/content-pipeline` shared Substack/YouTube/classifier, and `scripts/cloudflare.mjs`) backed by all `174+` HQ tests and `visual-parity.mjs`.

#### Cross-References
- [HQ-BASELINE-AND-MIGRATION.md](./HQ-BASELINE-AND-MIGRATION.md) (Doc #4, Sections 4-7)
- [AUTOMATION-AND-LIFECYCLE.md](./AUTOMATION-AND-LIFECYCLE.md) (Doc #8, Sections 3.4 & 5.2)
- [TEST-MATRIX.md](./TEST-MATRIX.md) (Doc #11, Section 4.2)

#### Verification Commands & Expected Outputs
```bash
# Pre-cutover parity check in monorepo
pnpm install --frozen-lockfile
pnpm --filter beunconventionalhq exec astro check
pnpm --filter beunconventionalhq test
pnpm --filter beunconventionalhq build
pnpm --filter beunconventionalhq run test:dist
pnpm --filter beunconventionalhq run test:e2e
# Expected: 0 errors; 174+ unit/contract tests PASS; 8/8 test:dist PASS; E2E PASS; merge-driver.test.mjs PASS

# Post-cutover live verification
curl -sS https://beunconventionalhq.heythisisandrewb.workers.dev/ | grep -E 'build-sha|build-date-la'
# Expected: matches monorepo main HEAD SHA and today's LA date

# Verify DO dedup continuity (signed HMAC inspect / dryRun)
node sites/be-unconventional-hq/scripts/trigger-social-blast.mjs --inspect
node sites/be-unconventional-hq/scripts/trigger-kit-draft.mjs
# Expected: action "nothing-new", threads token intact, 0 duplicate posts, dry-run draft preview clean
```

#### Rollback Procedure (< 5 Minutes)
1. Set `HQ_MONOREPO_ACTIVE = 'false'` in `HeyThisIsAndrew/hey-this-is-andrew` repo variables and restore `'be-unconventional-hq'` in `NEVER_DEPLOY`.
2. Re-enable workflows in standalone `HeyThisIsAndrew/BeUnconventionalHQ` and trigger `Actions -> Deploy production (force: true)` (~3 min restore).
3. If needed, redeploy `hq-social-blast` and `hq-dispatch-kit` from standalone `main` (DO SQLite `BlastState` & `KitDraftState` persist across code rollbacks).

#### Section 32 Acceptance Criteria Checklist (Milestone 6)
- [ ] `sites/be-unconventional-hq/PROVENANCE.json` records exact source SHA `>= 30bf5551`; stale `package-lock.json` and `workflows-parked/` are deleted.
- [ ] All `174+` HQ unit tests, `8` `test:dist` suites, and `test:e2e` pass 100% under `pnpm --filter beunconventionalhq`.
- [ ] All 4 Workers deploy cleanly from `hey-this-is-andrew` with intact `KV`, `SESSION`, `FORM_RATE_LIMITER`, `HQ_SITE`, `BlastState`, and `KitDraftState` bindings and zero duplicate blasts or drafts.
- [ ] DST-safe dual-cron rebuilds (`4d4b63db`) and staggered sync crons run 7 consecutive days with zero push conflicts before archiving `HeyThisIsAndrew/BeUnconventionalHQ` read-only.

---

### Milestone 7: Multi-Creator Automation Packaging, Onboarding CLI & Fleet Monitoring

#### Prerequisites / Gates
- Milestone 1 (`@andrew/site-config`, `packages/test-harness/`), Milestone 2 (security/preview kill-switch), and Milestone 6 (authoritative HQ Worker code inside monorepo).
- Owner decisions **B3**, **E1**, **E2** (operator `ALERT_EMAIL`, `client-work.ts` wording approval, hosting ownership model).

#### Exact Files to Create / Modify
- **Create:**
  - `packages/automation/package.json` and modular subpath exports:
    - `./social-blast` (engine extracted from HQ `blast.mjs`, `copy-engine.mjs` incl. `paused` + repeat fallback, `platforms.mjs`, `report.mjs`, generic `env.SITE_WORKER`, safe-by-default `LIVE_PLATFORMS: ""` & `approved: false` templates)
    - `./dispatch-kit` (engine extracted from HQ `kit-draft.mjs`, `issue-week.ts`, optional FYC hook, parameterized `TOPICS`, safe-by-default `CREATE_DRAFTS: "false"`)
    - `./newsletter` (parameterized `newsletter-prefs.ts`, `dispatch-feed.ts`, `dispatch-boxes.ts` reading `NewsletterConfig` with zero hardcoded HQ strings or `"Anaheim, CA 92805"`)
    - `./markdown-for-agents` (tested HTML-to-Markdown edge helper deleting `Content-Encoding` + try/catch origin passthrough)
    - `./security` (`automation-auth.mjs`, `automation-email.mjs` with dynamic `scrub()`, `human-cookie.ts`, `form-rate-limit.ts`, `preview-guard.ts`)
  - `packages/automation/scripts/{social-blast,dispatch-kit,newsletter-isolation,markdown-for-agents}.test.mjs`
  - `scripts/site-status.mjs` (backing `pnpm site status [--site <slug>|all] [--json] [--strict]`)
  - `scripts/site-doctor.mjs` (backing `pnpm site doctor <slug>`)
  - `.github/workflows/monitor-fleet.yml` (6-hourly fleet check with 1h/2-failure hysteresis, SHA-256 incident-ID Resend `Idempotency-Key` dedup, deduplicated `ops-alert` GitHub Issue fallback, secret scrubbing)
  - `templates/site-starter/src/pages/404.astro` & `templates/site-starter/src/pages/privacy/index.astro`
  - `scripts/new-site.test.mjs`
- **Modify:**
  - `templates/site-starter/{package.json,wrangler.jsonc,astro.config.mjs,site.config.ts,src/layouts/BaseLayout.astro,src/pages/about/index.astro,src/pages/gallery/index.astro}` (remove `deploy/github-pages.yml`, replace hardcoded `NEW_SITE` with `SITE.name`, wire real placeholder asset into `PhotoElevator`, add OG/Twitter/favicon defaults, wire shared `packages/test-harness/` scripts)
  - `scripts/new-site.mjs` (add `--preset creator|landing|publication`, generate validated `site.config.ts`, remove `github-pages.yml` scaffolding)
  - `scripts/cloudflare.mjs` (add idempotent `pnpm cf provision <slug>` and `pnpm cf domain-check <slug>` + `pnpm cf audit-versions <slug>`)
  - `scripts/site.mjs` (wire `status`, `doctor`, and fix hardcoded `localhost:3000` port message to read actual Astro port)
  - `packages/local-cms/src/{config,store,middleware}.mjs` & `route.astro` + `packages/local-cms/scripts/{store,middleware}.test.mjs` (add `kind: 'collection' | 'singleton'` + `allowEmpty?: boolean`; mark `services`, `press`, `site` as `singleton` in `sites/hey-this-is-andrew/local-cms.config.mjs`)
  - `sites/hey-this-is-andrew/src/data/client-work.ts` (update `"Cloudflare Pages launch"` -> `"Cloudflare launch"` / `"Cloudflare Workers launch"`, add owner-approved client account ownership & offboarding terms, zero em dashes)

#### Exact Finding IDs Addressed
- `PUBLISHING-001`, `PUBLISHING-003`, `PUBLISHING-004`, `NEWSLETTER-001`, `ONBOARDING-001`, `ONBOARDING-002`, `ONBOARDING-003`, `ONBOARDING-004`, `MONITORING-001`

#### Step-by-Step Instructions
1. **Package `@andrew/automation` Safe-by-Default (`PUBLISHING-001`, `PUBLISHING-003`, `PUBLISHING-004`, `NEWSLETTER-001`):** Extract HQ's `social-blast`, `dispatch-kit`, `newsletter`, and `markdown-for-agents` engines into `@andrew/automation` with zero `../src/lib/*` relative escapes, zero hardcoded HQ strings/bindings/topics/addresses, and strict safe defaults (`LIVE_PLATFORMS: ""`, `CREATE_DRAFTS: "false"`, `"approved": false`, `preview_urls: false` on automation Workers). Preserve all 12 Mandatory Publishing Safeguards.
2. **Fix `@andrew/local-cms` Singletons (`ONBOARDING-004`):** Add `kind: 'singleton'` (rejecting `null`, `[]`, `{}`, missing required keys) and `allowEmpty: true` support to `store.mjs`, `config.mjs`, `middleware.mjs`, and `route.astro`; update `sites/hey-this-is-andrew/local-cms.config.mjs` so `services.json`, `press.json`, and `site.json` save cleanly.
3. **Overhaul `templates/site-starter/` & Onboarding CLI (`ONBOARDING-001`, `ONBOARDING-002`):** Add `404.astro`, `/privacy/`, OG/favicon metadata, real `PhotoElevator` placeholder, and `site.config.ts`; delete `deploy/github-pages.yml`; implement `pnpm cf provision <slug>`, `pnpm cf domain-check <slug>`, `pnpm cf audit-versions <slug>`, and `pnpm site doctor <slug>`.
4. **Ship Fleet Health & Deduplicated Alerting (`MONITORING-001`):** Implement `pnpm site status` checking deploy SHA/date drift, sync staleness, token age (`>=45d` warn / `>=55d` fail), health endpoints, broken media (`instagram-media-todo.md`), and CI runs. Wire `monitor-fleet.yml` with hysteresis (`>=2` failures / `60m`), Resend `Idempotency-Key` dedup (`6h` cap), deduplicated GitHub Issue fallback, and `scrub()`.
5. **Align Commercial Copy (`ONBOARDING-003`):** Apply owner-approved updates to `client-work.ts` replacing `"Cloudflare Pages launch"` and documenting client ownership + clean offboarding aligned with MVCWO ([CREATOR-ONBOARDING.md](./CREATOR-ONBOARDING.md#274-minimum-viable-creator-website-offering-mvcwo)).

#### Cross-References
- [AUTOMATION-AND-LIFECYCLE.md](./AUTOMATION-AND-LIFECYCLE.md) (Doc #8, Sections 3-4)
- [CREATOR-ONBOARDING.md](./CREATOR-ONBOARDING.md) (Doc #9, Sections 20, 22, 23, 27)
- [ARCHITECTURE-TARGET.md](./ARCHITECTURE-TARGET.md) (Doc #3, Sections 1-3)

#### Verification Commands & Expected Outputs
```bash
pnpm --filter @andrew/automation test && pnpm --filter @andrew/local-cms test
# Expected: all 12 publishing safeguards, cross-brand newsletter isolation, markdown-for-agents, and singleton store tests PASS

node --test scripts/new-site.test.mjs
# Expected: scaffolds temp site, builds with 404.html, 0 "NEW_SITE" strings, passes shared dist-sweep

pnpm site status --site all --json
# Expected: structured JSON health summary for all sites, exit 0 when healthy

pnpm --filter hey-this-is-andrew run audit:dist
# Expected: /work-with-me/ passes 0 em dashes, accurate Cloudflare hosting copy
```

#### Rollback Procedure
- All Milestone 7 tooling is additive (`packages/automation`, `scripts/site-status.mjs`, `templates/site-starter`). Reverting any commit leaves existing live sites completely unaffected; HQ keeps its own Worker wrappers passing its exact defaults.

#### Section 32 Acceptance Criteria Checklist (Milestone 7)
- [ ] `@andrew/automation` bundles cleanly with zero relative `../src/lib/` escapes, zero HQ literals, and enforces `LIVE_PLATFORMS: ""`, `CREATE_DRAFTS: "false"`, and `"approved": false` by default.
- [ ] `@andrew/local-cms` loads and saves `services.json`, `press.json`, and `site.json` as validated singletons while still blocking blank/empty writes on protected collections.
- [ ] `pnpm new-site` produces a launch-ready site with `site.config.ts`, `404.astro`, `/privacy/`, non-empty `PhotoElevator`, and zero `NEW_SITE` or `github-pages.yml` residue.
- [ ] `pnpm site status` and `monitor-fleet.yml` report fleet health with zero secret leakage and deduplicated alerting.
- [ ] `client-work.ts` reflects Cloudflare Workers hosting and approved client ownership/offboarding terms with zero em dashes.

---

### Milestone 8: Fictional Test Creator End-to-End Acceptance Suite (`nova-roast-films`)

> **Final Commercial Readiness Gate:** Before onboarding the first paying external creator client, the platform MUST prove zero-leak, safe-by-default, repeatable onboarding and offboarding using a disposable synthetic creator fixture: **`nova-roast-films`** ("Nova Roast Films", `https://novaroastfilms.example`).

#### Prerequisites / Gates
- Milestones 1, 2, 3, and 7 complete (does NOT require modifying live `hey-this-is-andrew` or `beunconventionalhq.com`).

#### Exact Files to Create / Modify
- **Create:**
  - `scripts/fixtures/nova-roast-films/site.config.ts` (complete valid `CreatorSiteConfigV1` fixture below)
  - `scripts/fixtures/nova-roast-films/invalid-secret-site.config.ts` (negative test containing synthetic secret-pattern token to verify rejection)
  - `scripts/fixtures/nova-roast-films/mock-feeds/{youtube-atom.xml,youtube-api-v3.json,instagram-graph.json,substack-feed.xml,dispatch.json}`
  - `scripts/fixtures/nova-roast-films/assets/{logo.svg,hero.webp,gallery-01.webp,gallery-02.webp,gallery-03.webp,gallery-04.webp}` (synthetic local SVG/WebP test assets, zero real creator imagery)
  - `scripts/milestone-8-fictional-creator.test.mjs` (automated harness executing `M8-01`..`M8-10` in a temporary site scaffold + cleanup)
  - `e2e/fictional-creator.spec.ts` (Playwright 9-viewport + `axe-core` + `BrandAccordion`/`PhotoElevator` verification against built `nova-roast-films`)

#### Exact Finding IDs Addressed (End-to-End Cross-Cutting Verification)
- Validates closure of `CONFIG-001`, `CONFIG-002`, `SECURITY-001`, `SECURITY-002`, `SECURITY-003`, `SECURITY-004`, `SECURITY-007`, `SHARED-001`, `SHARED-002`, `SHARED-003`, `SHARED-007`, `ONBOARDING-001`, `ONBOARDING-002`, `PUBLISHING-001`, `TEST-002`, `TEST-003` across one disposable creator lifecycle.

#### Full Milestone 8 Fixture Specification (`scripts/fixtures/nova-roast-films/site.config.ts`)

```ts
import { CreatorSiteConfigV1Schema, type CreatorSiteConfigV1 } from '@andrew/site-config';

export const siteConfig: CreatorSiteConfigV1 = CreatorSiteConfigV1Schema.parse({
  schemaVersion: 1,
  identity: {
    creatorId: 'nova-roast',
    brandId: 'nova-roast-films',
    name: 'Nova Roast Films',
    shortName: 'NOVA',
    tagline: 'Short films, espresso gear tests, and visual essays.',
    description: 'Independent filmmaking and specialty coffee visual journal by Nova Roast Films.',
    copyright: 'Nova Roast Films',
    timezone: 'America/Chicago',
    locale: 'en-US',
  },
  logos: {
    header: { src: '/assets/logo.svg', width: 180, height: 36, alt: 'Nova Roast Films' },
    faviconSvg: '/favicon.svg',
    ogDefaultImage: '/og-image.png',
  },
  typography: {
    display: 'Barlow Condensed',
    body: 'Inter',
    mono: 'JetBrains Mono',
    provider: 'local-astro-fonts',
  },
  theme: {
    basePreset: 'dark-monochrome',
    colorScheme: 'dark',
    chromeColor: '#0c0b0a',
    accentHex: '#d4a373',
    accentTextHex: '#f3d5b5',
    panelAccents: { films: '#d4a373', coffee: '#9c6644' },
  },
  modules: {
    brandAccordion: true,
    photoElevator: true,
    articles: false,
    videos: true,
    events: false,
    fyc: false,
    search: {
      enabled: true,
      endpoint: '/api/search.json',
      placeholder: 'Search films and notes',
      emptyHint: 'Try a film title or gear item.',
      defaultBuckets: ['video', 'page'],
    },
    agentMcp: { enabled: false },
    markdownForAgents: false,
  },
  socialProfiles: [
    { platform: 'youtube', label: 'YouTube', handle: '@novaroastfilms', url: 'https://www.youtube.com/@novaroastfilms' },
    { platform: 'instagram', label: 'Instagram', handle: '@novaroastfilms', url: 'https://www.instagram.com/novaroastfilms/' },
  ],
  domain: {
    primaryOrigin: 'https://novaroastfilms.example',
    basePath: '/',
    trailingSlash: 'always',
    workersSubdomain: 'novaroast-test',
    customDomain: 'novaroastfilms.example',
    previewSmokeRoutes: ['/', '/about/', '/gallery/', '/robots.txt'],
    redirects: {},
  },
  contact: {
    enabled: true,
    mode: 'resend-api',
    turnstileSiteKey: '1x00000000000000000000AA',
    rateLimit: { limit: 5, periodSeconds: 60 },
    defaultRouteKey: 'booking',
    routes: [
      { key: 'booking', label: 'Booking & licensing', recipientEmail: 'hello@novaroastfilms.example', defaultSubject: 'Nova Roast Films Inquiry' },
    ],
    secretRefs: {
      resendApiKeyEnv: 'NOVA_RESEND_API_KEY',
      resendFromEmailEnv: 'NOVA_RESEND_FROM_EMAIL',
      turnstileSecretEnv: 'NOVA_TURNSTILE_SECRET_KEY',
      turnstileCookieSecretEnv: 'NOVA_TURNSTILE_COOKIE_SECRET',
    },
  },
  contentSources: {
    youtube: [
      {
        sourceKey: 'nova-yt',
        brandId: 'nova-roast-films',
        channelId: 'UC000000000000000000NOVA',
        mode: 'api-v3',
        includeShorts: true,
        includeLive: false,
        websubEnabled: true,
        outputFile: 'src/data/videos.json',
        apiKeyEnv: 'NOVA_YOUTUBE_API_KEY',
        websubSecretEnv: 'NOVA_WEBSUB_SECRET',
      },
    ],
    substack: [],
    instagram: [
      {
        sourceKey: 'nova-ig',
        brandId: 'nova-roast-films',
        handle: '@novaroastfilms',
        graphHost: 'graph.instagram.com',
        outputFile: 'src/data/instagram-feed.json',
        mediaOutputDir: 'src/assets/instagram',
        storageMode: 'src-assets',
        accessTokenEnv: 'NOVA_INSTAGRAM_ACCESS_TOKEN',
        userIdEnv: 'NOVA_INSTAGRAM_USER_ID',
      },
    ],
    crossSiteFeeds: [],
  },
  publishing: {
    enabled: false,
    requireApprovedTemplates: true,
    livePlatforms: [],
    draftOnlyPlatforms: ['youtube'],
    maxAgeHours: 72,
    maxItemsPerRun: 3,
    secretRefs: [],
  },
  voice: { avoidEmDashes: true, bannedPhrases: [] },
  newsletter: { enabled: false, provider: 'none', createDraftsOnly: true, topics: [] },
  cms: { mode: 'local-cms', imageHost: 'repo', configPath: './local-cms.config.mjs' },
  analytics: { provider: 'none', requiresConsentBanner: false },
  deployment: {
    target: 'cloudflare-workers',
    workerName: 'nova-roast-films',
    ssrAdapter: true,
    compatibilityDate: '2026-12-01',
    previewUrls: true,
    previewDisableExternalWrites: true,
    kvBindings: ['SESSION'],
    rateLimiters: [{ name: 'FORM_RATE_LIMITER', namespaceId: '4999' }],
    secretRefs: [
      'NOVA_RESEND_API_KEY',
      'NOVA_RESEND_FROM_EMAIL',
      'NOVA_TURNSTILE_SECRET_KEY',
      'NOVA_TURNSTILE_COOKIE_SECRET',
      'NOVA_WEBSUB_SECRET',
      'NOVA_GITHUB_DISPATCH_TOKEN',
    ],
    deployBlocked: false,
  },
});
```

#### Step-by-Step Instructions (All 10 Mandatory Gates `M8-01`..`M8-10`)
1. **`M8-01` (Scaffold & Config Validation):** Run `pnpm new-site nova-roast-films --preset creator --ssr` against a clean workspace copy; copy fixture `site.config.ts` and assets; assert valid config passes `CreatorSiteConfigV1Schema.parse()` and `invalid-secret-site.config.ts` fails loudly with `"Secret token detected in public config"`.
2. **`M8-02` (Dependency Graph & Selective CI):** Run `pnpm cf changed` on a synthetic diff touching only `sites/nova-roast-films/src/pages/index.astro`; assert output equals `["nova-roast-films"]` ONLY (zero rebuilds triggered for `hey-this-is-andrew`, `netta`, `reelay`, `venomslab`, or `be-unconventional-hq`).
3. **`M8-03` (Zero-Bloat Production Build & Mock Feed Dry-Run):** Run YouTube & Instagram syncs against local `mock-feeds/` in **dry-run mode first** (assert `0` disk writes), then `--execute` against the fixture dir (assert normalized `creatorId: "nova-roast"`, `brandId: "nova-roast-films"`, `?v=<hex>` thumbnails, and `0` CDN URLs). Build `sites/nova-roast-films`; assert build finishes `< 15s` and `dist/` contains zero React, Tailwind, Sanity, or `@andrew/local-cms` runtime chunks.
4. **`M8-04` (Static Sweep & Security Headers):** Run `packages/test-harness/src/dist-sweep.mjs` and `security-headers.test.mjs` on `sites/nova-roast-films/dist/`. Assert `0` broken links/images/anchors, `0` em dashes, single `<h1>`, `404.html` with `noindex`, valid canonical/sitemap/robots/JSON-LD, `6/6` security headers in `_headers`, zero duplicate `/*` blocks, and dev routes absent in prod `dist/`.
5. **`M8-05` (Multi-Creator Client Isolation):** Run `scripts/client-isolation.test.mjs` and `isolation.dist.test.mjs` on `sites/nova-roast-films/dist/`. Assert **zero** occurrences of `HEY_THISISANDREW`, `Andrew Baxter`, `BE Unconventional`, `beunconventionalhq`, `Capture Create Caffeinate`, `capturecreatecaffeinate`, `Sip the Magic`, `sipthemagic`, `heythisisandrewb`, `b10b7bc3`, `logo-mark.webp`, or foreign emails/KV IDs anywhere in built HTML/JS/CSS/JSON.
6. **`M8-06` (Preview Kill-Switch & Noindex):** Run `CF_PREVIEW=1 pnpm cf build nova-roast-films --preview feat/m8-test`. Assert `robots.txt` is `Disallow: /`, HTML emits `noindex, nofollow`, `_headers` merges `X-Robots-Tag: noindex, nofollow` inside the single `/*` block without losing CSP/HSTS, and `POST /api/contact` & `POST /api/youtube-webhook` return dry-run / `403 preview_blocked` with zero outbound network calls.
7. **`M8-07` (Security Endpoint Hardening):** Exercise `nova-roast-films` Worker handlers in offline unit/Miniflare harness: 6th request in 60s -> `429`; missing/bad Turnstile -> `403`; bad Origin -> `403`; oversized payload -> `400`; missing/forged `X-Hub-Signature` on `/api/youtube-webhook` -> `403`; upstream Resend `502` -> opaque error with zero `details` field.
8. **`M8-08` (9-Viewport Responsive & WCAG 2.2 AA):** Run `e2e/fictional-creator.spec.ts` on Playwright Chromium + WebKit across `320, 390, 430, 768, 1024, 1440, 1920, 2560, 3840` + `axe-core` WCAG 2.2 AA. Assert `0px` horizontal overflow across all 9 viewports, `0` critical/serious `axe-core` violations, `>= 24x24px` desktop / `>= 44x44px` mobile tap targets, and working mobile drawer `Escape` + `inert`.
9. **`M8-09` (Protected Component Reuse & Safe Outbound Default):** Verify `BrandAccordion` switches/zooms/closes via mouse & keyboard, `PhotoElevator` scrolls with `nova-roast-films` assets and honors `prefers-reduced-motion: reduce`, and `publishing.enabled === false` / `LIVE_PLATFORMS === ""` executes zero outbound posts or newsletter drafts.
10. **`M8-10` (Offboarding Cleanliness):** Remove temporary `sites/nova-roast-films/` directory and re-run `pnpm cf list`, `node --test scripts/cloudflare.test.mjs`, and `pnpm test`. Assert `nova-roast-films` is cleanly absent and 100% of monorepo tests remain green with zero hardcoded-list breakage.

#### Cross-References
- [TEST-MATRIX.md](./TEST-MATRIX.md) (Doc #11, Section 5)
- [ARCHITECTURE-TARGET.md](./ARCHITECTURE-TARGET.md) (Doc #3, Section 2)
- [SECURITY-AND-DEPLOYMENT.md](./SECURITY-AND-DEPLOYMENT.md) (Doc #10, Section 6)
- [CREATOR-ONBOARDING.md](./CREATOR-ONBOARDING.md) (Doc #9, Sections 20 & 27.3)

#### Verification Commands & Expected Outputs
```bash
node --test scripts/milestone-8-fictional-creator.test.mjs
# Expected: M8-01, M8-02, M8-03, M8-04, M8-05, M8-06, M8-07, M8-09, M8-10 PASS (9/9)

pnpm exec playwright test e2e/fictional-creator.spec.ts
# Expected: M8-08 PASS across all 9 viewports (Chromium + WebKit), 0 axe critical/serious errors

git status --short
# Expected: clean working tree after M8-10 teardown (no leftover sites/nova-roast-films/)
```

#### Rollback Procedure
- Milestone 8 runs entirely against a disposable local fixture (`nova-roast-films`) with zero Cloudflare deploys or external API writes; `M8-10` automatically removes all temporary scaffold files.

#### Section 32 Acceptance Criteria Checklist (Milestone 8)
- [ ] `M8-01` through `M8-10` execute end-to-end and pass 100% automatically with zero manual edits to shared workflows or tests.
- [ ] Zero brand, logo, email, domain, or KV/account leakage from Andrew, HQ, CCC, Sip the Magic, Netta, Venomslab, or Reelay into `nova-roast-films/dist/`.
- [ ] Zero outbound social blasts, newsletter sends, or live Resend emails execute during dry-run or preview tests.
- [ ] Offboarding teardown (`M8-10`) leaves the monorepo spotless with all remaining tests passing green.

---

## 4. Phase 3 Implementation Status (2026-12-23: Completed vs Remaining for Claude)

All three Phase 3 swarm implementation tracks completed and passed independent verification inside `hey-this-is-andrew` (local working tree, pre-commit). `BeUnconventionalHQ` remained 100% read-only, `sites/be-unconventional-hq/` remained untouched (`NEVER_DEPLOY` intact), and pre-existing dirty files (`social-latest.json`, `public/social-thumbs/*`, `Deploy-Test-Preview.command`) were left untouched.

### 4.1 Completed & Verified in Phase 3

| Track | Exact Files Modified / Created | Verification Results (All PASS) |
| :--- | :--- | :--- |
| **Framework & Cloudflare Toolchain (Track 3)** | `package.json` (`wrangler@^4.176.1` -> `4.177.0`), `pnpm-lock.yaml`, and 7 workspace `package.json` files (`sites/hey-this-is-andrew`, `sites/netta-henna-and-feathered-soul`, `sites/reelay`, `sites/venomslab`, `templates/site-starter`, `packages/ui`, `packages/local-cms`) upgraded to `astro@^7.5.3` + `@astrojs/cloudflare@^14.4.11` (v14 pin). `sites/be-unconventional-hq/package.json` untouched per `AGENTS.md`. | `pnpm cf build hey-this-is-andrew` (`0` errors); `pnpm cf build hey-this-is-andrew --preview test` (`0` errors). |
| **Cloudflare Test-Env & Security Headers (Track 3)** | `sites/hey-this-is-andrew/public/_headers` (single `/*` block with all 6 baseline headers + strict CSP without `'unsafe-eval'` + `/api/*` `X-Robots-Tag: noindex, nofollow`), `scripts/cloudflare.mjs` (`mergePreviewHeaders()` + propagating `ENVIRONMENT=preview`, `CF_PREVIEW=1`, `PUBLIC_NOINDEX=1` into `dist/server/wrangler.json` `vars`), `scripts/cloudflare.test.mjs` (updated for `venomslab` + `mergePreviewHeaders`), `sites/hey-this-is-andrew/package.json` (`cloudflare.secrets` adds `YOUTUBE_WEBHOOK_SECRET`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`). | `node --test scripts/cloudflare.test.mjs`: **16/16 pass**; verified single `/*` block in `dist/client/_headers` and preview `vars` in `dist/server/wrangler.json`. |
| **Shared UI, 3-Zone 4K Masthead & Protected Fixes (Track 1)** | `packages/ui/src/{Nav.astro,Footer.astro,styles/base.css,VideoCard.astro,ShortsOverlay.astro,CinematicPlayMark.astro,scripts/inline-player.ts,scripts/youtube-start.ts,BrandAccordion.astro,PhotoElevator.astro,CommandPalette.astro}`, deleted `packages/ui/src/assets/logo-mark.webp`, `packages/ui/scripts/phase3-ui.test.mjs`, `packages/tokens/themes/hq-red.css` (`--color-accent-text-aa`). | `node --test packages/ui/scripts/*.test.mjs`: **31/31 pass**; `controls.test.mjs`: `controls: ok`; scratch builds green for `reelay` (18 pages) & `netta-henna-and-feathered-soul` (1 page). |
| **Personal Site Elevation, STM & HQ Branding (Track 2)** | `sites/hey-this-is-andrew/src/components/{hero/HeroStatement.astro,LatestFromAndrew.astro,StorefrontCTA.astro,ccc/CccInquiryModal.astro,PhotographyPortfolio.astro}`, `src/data/{stm.ts,brands.json,images.ts}`, `src/pages/{brands/index.astro,brands/sip-the-magic.astro,brands/be-unconventional-hq.astro,about.astro,404.astro,press.astro,privacy.astro,sitemap.astro}`, new local assets `src/assets/sip-the-magic/stm-brand-hero.jpg` (`640x640` JPEG), `src/assets/brand-logos/{be-hq-crown.png,be-hq-crown-color.svg}`, `src/assets/brands/hq/be-hq-banner.png`. | `pnpm --filter hey-this-is-andrew check` (109 files): **0 errors, 0 warnings**; `0` em dashes in public copy; `0` IG CDN hotlinks; strict CCC/STM isolation verified. |
| **Pipelines, Isolated IG Sync & API Security (Track 3)** | `packages/content-pipeline/src/{youtube/thumbnail-version.ts,youtube/websub.ts,security/api-guards.ts,security/contact-handler.ts}`, `packages/content-pipeline/scripts/{api-security,youtube-thumbnail-version}.test.mjs`, `sites/hey-this-is-andrew/src/pages/api/{contact.ts,youtube-webhook.ts}`, `sites/hey-this-is-andrew/scripts/{sync-youtube.mjs,youtube-sync.test.mjs,sync-instagram.mjs,instagram-sync.test.mjs,refresh-instagram-token.mjs,controls.test.mjs}`, `.github/workflows/{cloudflare,deploy,sync-youtube,sync-substack,sync-instagram,refresh-token,renew-websub,ci}.yml`. | `@andrew/content-pipeline test`: **35/35 pass**; `hey-this-is-andrew test`: **all pass** (`youtube-sync` 7/7, `instagram-sync` 6/6, `controls`, `feed-text`, `status-bar`, `hq-latest`, `social-latest`, `audit-dist`); all 10 workflow YAML files valid. |

### 4.2 Exact Remaining Checklist for Claude (Post-Phase-3 Handoff)

Claude MUST inspect `git status` and `git diff --stat` before starting, then execute these remaining items in order:

1. **Branch Reconciliation & Commit Review (Pre-Deploy):**
   - Reconcile local `hey-this-is-andrew` `main` (`ahead 6, behind 52` vs `origin/main` `32671c8` / live remote `ae0a27b8`) without clobbering `venomslab-v5` or `social-latest.json`.
   - Review and commit the Phase 3 working-tree edits cleanly onto a dedicated feature PR branch.
2. **Playwright E2E Selector Updates & Cross-Browser Verification:**
   - Update affected Playwright assertions/selectors in `e2e/hero.spec.ts`, `e2e/viewports.spec.ts`, `e2e/audit-fixes.spec.ts`, and `e2e/global-qa.spec.ts` to match the Phase 3 bounded Hero Refinement, 3-zone `Nav.astro`, and `LatestFromAndrew` block.
   - Install/enable Firefox in CI and execute full Chromium + WebKit + Firefox verification across `320..3840px` (`M2`/`M5`).
3. **Owner-Gated Secrets, Providers & Milestone 5 Launch:**
   - Upload Cloudflare & per-site GitHub Environment secrets (`YOUTUBE_WEBHOOK_SECRET`, `WEBSUB_SECRET`, `GITHUB_DISPATCH_TOKEN`, `YOUTUBE_API_KEY`, Turnstile keys).
   - Provision Meta `STM_INSTAGRAM_ACCESS_TOKEN` + `STM_INSTAGRAM_USER_ID` (and remaining STM starter photography) before removing `noindex` on `/brands/sip-the-magic/`.
   - Verify a custom sending domain in Resend (`RESEND_FROM_EMAIL`) for reliable CCC delivery to `capturecreatecaffeinate@gmail.com`.
   - Attach canonical custom domain to `hey-this-is-andrew` Cloudflare Worker and redirect/retire GitHub Pages (`M5`).
4. **Remaining Platform Milestones (M0, M1, M3, M6, M7, M8):**
   - **M0-A:** Close the 5 remaining HQ gates on standalone `BeUnconventionalHQ` (`>= 30bf5551`).
   - **M1 remaining:** Create `@andrew/site-config` (`site.config.ts`), relocate `packages/ui/src/venomslab/*` after `32671c8` sync, add `public/_headers` to sibling Workers (`netta`, `reelay`, `venomslab`), bootstrap `packages/test-harness/` (`client-isolation.test.mjs`, `harness-integrity.test.mjs`).
   - **M3 remaining:** Live secret-backed activations (YouTube API v3 / WebSub lease, STM live IG sync, `CCC_REEL_URL`, `3ecd66b` search deep-links).
   - **M6:** Authoritative HQ Strategy 3 import + 4-Worker atomic cutover (only after M0-A + owner approval; never blocks M5).
   - **M7:** Package `@andrew/automation` safe-by-default, overhaul `templates/site-starter`, add `@andrew/local-cms` singleton support, implement `pnpm cf provision` / `pnpm site doctor` / `pnpm site status` + `monitor-fleet.yml`, update `client-work.ts`.
   - **M8:** Execute `nova-roast-films` fictional test creator acceptance suite (`M8-01`..`M8-10`).
