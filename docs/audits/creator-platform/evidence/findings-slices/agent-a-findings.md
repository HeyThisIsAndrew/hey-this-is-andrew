# Agent A Findings Slice: HQ Baseline & Repository Consolidation

- **Owner:** Agent A (`hq-baseline`)
- **Audit Date:** `2026-12-23` (refreshed from `2026-12-17` initial snapshot for HQ `30bf5551` & PRs `#322-#327`)
- **ID Scope:** `HQ-MIGRATION-001..`, `MONOREPO-001..`
- **Schema Compliance:** All 17 mandatory fields included per finding.

---

### HQ-MIGRATION-001: Local Dirty WIP on `BeUnconventionalHQ` (`feat/newsletter-banner`) & Stale Local `main` Must Be Reconciled Before Import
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

### HQ-MIGRATION-002: Remaining Milestone 0 Functional, Legal & Rollover Gaps on `BeUnconventionalHQ` (`30bf5551`)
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

### HQ-MIGRATION-005: Cloudflare Dashboard Zone Features Outside Git Cause `QA-001`, `PERF-002` & `SEO-010` Divergences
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

### MONOREPO-001: Parked HQ Workflows in `sites/be-unconventional-hq/workflows-parked/` Fail on pnpm & Miss Newer HQ Automation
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

### MONOREPO-002: Package Manager, Node Engine, Lockfile & `merge-sync-json` Driver Divergence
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

### MONOREPO-006: Local `hey-this-is-andrew` `main` Diverged (`[ahead 6, behind 52]`) From `origin/main` (`32671c8`)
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
