# Agent F Findings Slice (`onboarding-ops`)

- **Scope:** Creator Onboarding (`ONBOARDING-*`), Deployment Tooling & Provisioning (`DEPLOY-*`), Monitoring & Alerting (`MONITORING-*`)
- **Audit Date:** `2026-12-23` (initial capture `2026-12-17`, refreshed `2026-12-23` for HQ `30bf5551`)
- **Repositories Audited (Read-Only):**
  - `hey-this-is-andrew`: local `main` `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (local `origin/main` `32671c82849ac3b2b56b7dc5fba7d21771c431a0`; remote GitHub `main` `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`)
  - `BeUnconventionalHQ`: `origin/main` `30bf55518e2681ca158e3a15c804ec0d3de14f15` (PRs #322-#327 merged since Dec 17 `4b73b18f`, including `cd662066`/`4d4b63db` timezone-aware rebuilds and `b7f40f51` Astro `7.5.3` / `@astrojs/cloudflare` `14.4.11`)
- **Evidence Folder:** `docs/audits/creator-platform/evidence/onboarding-ops/`

---

## Summary Table

| ID | Priority | Verification Status | Title |
| :--- | :---: | :--- | :--- |
| `DEPLOY-001` | **P1** | Confirmed Defect | `scripts/cloudflare.test.mjs` fails (2/15) on `main` due to hardcoded site list missing `venomslab` |
| `DEPLOY-002` | **P1** | Confirmed Defect | `.github/workflows/ci.yml` hardcodes `hey-this-is-andrew` and `reelay`, skipping `netta`, `venomslab`, and new sites |
| `DEPLOY-003` | **P1** | Confirmed Defect | `.github/workflows/deploy.yml` (GitHub Pages) fails on every hourly content sync due to 4 broken Playwright E2E assertions |
| `DEPLOY-004` | **P1** | Confirmed Defect | Dual-deploy divergence and broken `youtube-webhook.ts` secret/HMAC handling between GitHub Pages and Cloudflare Workers |
| `DEPLOY-005` | **P2** | Confirmed Gap | Monorepo `cloudflare.yml` lacks HQ commit `4d4b63db` timezone-aware dual-cron midnight rebuilds and `<meta name="build-date-local">` |
| `ONBOARDING-001` | **P1** | Confirmed Defect | `templates/site-starter/` is incomplete: missing `404.astro`, empty `PhotoElevator`, hardcoded `NEW_SITE`, legacy `github-pages.yml` |
| `ONBOARDING-002` | **P1** | Confirmed Gap | Onboarding lacks validated Creator Config contract, idempotent `pnpm cf provision`, and `pnpm site doctor` preflight checks |
| `ONBOARDING-003` | **P2** | Confirmed Defect | `client-work.ts` (from `codex/client-work-offering` `db9e674`) advertises `"Cloudflare Pages launch"` instead of Cloudflare Workers and lacks ownership/offboarding terms |
| `ONBOARDING-004` | **P2** | Confirmed Defect | `sites/hey-this-is-andrew/local-cms.config.mjs` maps object-shaped JSON files and empty `projects.json` into an array-only, non-empty store validator |
| `MONITORING-001` | **P1** | Confirmed Gap | Monorepo lacks unified `pnpm site status`, deduplicated failure alerting, and `sync-instagram.yml` concurrency/rebase protection |
| `MONITORING-002` | **P2** | Confirmed Defect | `/api/contact` leaks raw Resend error bodies in 502 responses, lacks Turnstile/rate-limit, and is unchecked by `cloudflare.yml` `verify` |

---

## Findings Register

### DEPLOY-001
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
- **ID:** `DEPLOY-004`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (verified via code inspection and `gh secret list`)
- **Evidence:**
  1. `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts:34` reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` `getSecret()` (even though `contact.ts:7-16` explicitly documents using `getSecret()` on Cloudflare Workers), AND `youtube-webhook.ts:29-58` performs zero `X-Hub-Signature` HMAC verification against `WEBSUB_SECRET`.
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

### DEPLOY-005
- **ID:** `DEPLOY-005`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Gap` (verified by comparing `BeUnconventionalHQ` commit `4d4b63db` against `hey-this-is-andrew/.github/workflows/cloudflare.yml` and `scripts/cloudflare.mjs`)
- **Evidence:** `BeUnconventionalHQ` commit `4d4b63db634e6ca1b91756077e067657956186f5` (merged to HQ `origin/main` via PR #322 `cd662066`, verified live at `30bf5551` serving `<meta name="build-date-la" content="2026-12-23">` on `beunconventionalhq.heythisisandrewb.workers.dev`) added dual DST crons (`'5 7 * * *'` and `'5 8 * * *'`), an `America/Los_Angeles` `00:xx` hour guard, and `<meta name="build-date-la">` checks so quiet days still rebuild after local midnight and expire build-time promotions/events. Additionally, HQ commit `b7f40f51036c4ccf45c4f0137e7737cf2dd7c8a0` upgraded HQ to `astro: ^7.5.3` and `@astrojs/cloudflare: ^14.4.11` (explicitly pinning adapter v14 because v15 replaces wrangler with a different deploy tool), whereas the monorepo remains on `astro: ^7.3.1` / `@astrojs/cloudflare: 14.3.4` with zero `schedule` trigger in `cloudflare.yml`, no build-date stamp in `packages/ui/src/ChromeMeta.astro`, and `scripts/cloudflare.mjs needsDeploy()` (`lines 428-437`) skipping whenever `live === sha`.
- **Relevant Repository:** `hey-this-is-andrew` (compared against `BeUnconventionalHQ` `30bf5551`)
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (monorepo `main`); `30bf55518e2681ca158e3a15c804ec0d3de14f15` (HQ `origin/main`, incorporating `4d4b63db` and `b7f40f51`)
- **Affected Files:** `packages/ui/src/ChromeMeta.astro`, `scripts/cloudflare.mjs` (`lines 405-463`), `.github/workflows/cloudflare.yml` (`lines 30-50, 122-136`), `sites/hey-this-is-andrew/package.json`
- **Affected Routes:** All sites with build-time date logic (events, promotions, seasonal shelves, FYC) once consolidated into the monorepo
- **Existing Behavior:** If a site with build-time event/promotion expiry (such as HQ after monorepo consolidation, or a client site with scheduled offers/events) runs on `cloudflare.yml`, quiet days never rebuild and expired promotions stay live indefinitely until the next code/content commit. In addition, the monorepo has no automated guard preventing an accidental `@astrojs/cloudflare` v15 upgrade from breaking `scripts/cloudflare.mjs` wrangler deploys.
- **Expected Behavior:** Sites can opt into `scheduledRebuild: { enabled: true, timeZone: "America/Los_Angeles" }` in `creator.config.ts` / `package.json`; `ChromeMeta.astro` emits `<meta name="build-date-local" content="YYYY-MM-DD" data-tz="...">`; `cloudflare.yml` runs DST-safe dual crons; `scripts/cloudflare.mjs needsDeploy()` + `verify()` enforce both commit SHA and current local build date for opted-in sites; and monorepo Astro/Cloudflare deps align with HQ (`astro: ^7.5.3`, `@astrojs/cloudflare: ^14.4.11`, pinned below `15.0.0`).
- **Root Cause:** `scripts/cloudflare.mjs` was ported from HQ's earlier pre-`4d4b63db` `deploy.yml` before HQ shipped the winter PST 23:05 / quiet-day skip fix (`CMS-003`) and `b7f40f51` adapter pin.
- **Recommended Solution:** Generalize HQ commit `4d4b63db` (now live in `30bf5551`) into `ChromeMeta.astro`, `scripts/cloudflare.mjs`, and `cloudflare.yml` as an opt-in per-site capability (`cloudflare.dailyRebuildTz`), align monorepo `astro` / `@astrojs/cloudflare` to `^7.5.3` / `^14.4.11` (never v15 without migrating `cloudflare.mjs`), and port `BeUnconventionalHQ/scripts/deploy-lifecycle.test.mjs` into `scripts/cloudflare.test.mjs`.
- **Dependencies:** None (HQ `4d4b63db` is already merged and live at `30bf5551`).
- **Migration Risks:** Low; sites that do not declare `dailyRebuildTz` incur zero extra builds.
- **Acceptance Criteria:** Opted-in sites rebuild exactly once per local calendar day across 2026-2028 DST boundaries even with zero git commits; non-opted-in static sites are skipped on scheduled runs.
- **Required Regression Tests:** Port HQ's 3-year DST boundary test (`scripts/deploy-lifecycle.test.mjs`) into `scripts/cloudflare.test.mjs` and test `needsDeploy()` when `live === sha` but `liveDateLocal < todayLocal`.
- **Required Owner Input:** None.

---

### ONBOARDING-001
- **ID:** `ONBOARDING-001`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Defect` (verified by reading `templates/site-starter/**` and `scripts/new-site.mjs`)
- **Evidence:**
  1. `templates/site-starter/wrangler.jsonc:11` sets `"not_found_handling": "404-page"`, but `templates/site-starter/src/pages/` contains only `index.astro`, `about/index.astro`, and `gallery/index.astro` (no `404.astro`).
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
- **Dependencies:** Alignment with Agent B (`ARCHITECTURE-TARGET.md`) on the canonical `creator.config.ts` structure.
- **Migration Risks:** Low; changes only affect `templates/site-starter/` and newly created sites (existing sites in `sites/*` are untouched).
- **Acceptance Criteria:** Running `pnpm new-site test-creator && pnpm cf build test-creator` succeeds with zero warnings, outputs `dist/404.html`, renders non-empty `PhotoElevator`, has zero occurrences of `NEW_SITE` in built HTML, and passes shared `audit-dist` checks.
- **Required Regression Tests:** Add an automated starter smoke test (in CI or `scripts/new-site.test.mjs`) that builds `templates/site-starter` and runs shared HTML/meta/404/link checks against its `dist/`.
- **Required Owner Input:** None.

---

### ONBOARDING-002
- **ID:** `ONBOARDING-002`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Gap` (verified via inspection of `scripts/new-site.mjs`, `scripts/site.mjs`, `scripts/cloudflare.mjs`, and `CLOUDFLARE.md`)
- **Evidence:** Creating and launching a new creator site today requires manual edits across 6+ disconnected files (`src/data/site.ts`, `src/styles/theme.css`, `local-cms.config.mjs`, `package.json`, `wrangler.jsonc`, `astro.config.mjs`), manual Cloudflare Dashboard domain/Turnstile steps, manual GitHub secret entry (with no per-site secret scoping in `cloudflare.yml:156-160`), and manual verification. `scripts/site.mjs:77` also prints `http://localhost:3000` even though `templates/site-starter` runs Astro's default port `4321` (`scripts/new-site.mjs:63`).
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `scripts/new-site.mjs`, `scripts/site.mjs`, `scripts/cloudflare.mjs`, `.github/workflows/cloudflare.yml`
- **Affected Routes:** All new creator sites (`sites/<slug>/**`)
- **Existing Behavior:** No schema-validated creator config contract, no idempotent `pnpm cf provision <site>` command, no `pnpm site doctor <site>` preflight validator, no per-site GitHub Environment secret isolation in `cloudflare.yml`, and inconsistent dev-server port messaging in `scripts/site.mjs`.
- **Expected Behavior:** Operators onboard a creator by editing one validated `creator.config.ts` (public config only, strictly separated from secrets), running `pnpm site doctor <slug>` to check assets/config/DNS/secrets readiness, running `pnpm cf provision <slug>` to idempotently create isolated Worker/KV/R2 bindings, and deploying via per-site GitHub Environments (`prod-<slug>`).
- **Root Cause:** Tooling evolved organically to support 3-4 internal sites (`hey-this-is-andrew`, `netta`, `reelay`, `venomslab`) without a unified commercial onboarding CLI or multi-client secret isolation boundary.
- **Recommended Solution:** Implement the `creator.config.ts` contract (specified by Agent B), extend `scripts/new-site.mjs` with `--preset` flags, add `pnpm site doctor <slug>` and `pnpm cf provision <slug>`, fix `scripts/site.mjs` port reporting, and update `cloudflare.yml` to use per-site GitHub Environments (`environment: prod-${{ matrix.site }}`) so each site's `RESEND_API_KEY`, `KIT_API_KEY`, and social tokens are strictly isolated.
- **Dependencies:** Agent B's `creator.config.ts` Zod schema (`ARCHITECTURE-TARGET.md`) and Agent G's isolation rules (`SECURITY-AND-DEPLOYMENT.md`).
- **Migration Risks:** Moderate; transitioning `cloudflare.yml` to GitHub Environments requires copying existing `hey-this-is-andrew` secrets into `prod-hey-this-is-andrew` before removing repository-wide secret lookups.
- **Acceptance Criteria:** A fictional creator site (Milestone 8 acceptance test) can be scaffolded, configured via `creator.config.ts`, validated with `pnpm site doctor`, provisioned with `pnpm cf provision`, previewed on a PR, and deployed to production without editing shared workflow YAML.
- **Required Regression Tests:** Unit tests for `creator.config.ts` schema validation (rejecting secrets in public config, invalid URLs, invalid worker slugs >40 chars) and `scripts/cloudflare.mjs` provisioning dry-run tests.
- **Required Owner Input:** Confirm preference for per-site GitHub Environments (`prod-<slug>`) inside the monorepo vs separate client-owned GitHub repos for commercial clients.

---

### ONBOARDING-003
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
- **ID:** `ONBOARDING-004`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Defect` (verified via code inspection of `packages/local-cms/src/store.mjs` and `sites/hey-this-is-andrew/local-cms.config.mjs` + `src/data/*.json`)
- **Evidence:**
  1. `packages/local-cms/src/store.mjs:113-122` refuses any POST payload that is not a non-empty JSON array (`if (!Array.isArray(parsed))` -> HTTP 400; `if (parsed.length === 0)` -> HTTP 400).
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

### MONITORING-001
- **ID:** `MONITORING-001`
- **Priority:** `P1`
- **Verification Status:** `Confirmed Gap` (verified via inspection of `.github/workflows/*.yml`, `scripts/site.mjs`, and comparison with `BeUnconventionalHQ`)
- **Evidence:**
  1. `hey-this-is-andrew/scripts/site.mjs:128` supports only `review, dev, photos, clean, check` (no `status` health check across sites).
  2. `.github/workflows/sync-instagram.yml:12-14, 42-51` uses its own concurrency group (`sync-instagram`) instead of `content-sync-push` (used by `sync-youtube.yml:17` and `sync-substack.yml:17`), runs a full unfiltered `pnpm install --frozen-lockfile`, and runs bare `git push` without `git pull --rebase`, risking push race failures when overlapping with hourly YouTube/Substack syncs.
  3. `.github/workflows/refresh-token.yml` and `renew-websub.yml` emit no deduplicated Resend failure alert (relying solely on raw GitHub run emails), and no workflow checks sync staleness, broken media (`instagram-media-todo.md`), or deploy SHA drift across all sites in `sites/*`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`main`)
- **Affected Files:** `scripts/site.mjs`, `.github/workflows/sync-instagram.yml`, `.github/workflows/refresh-token.yml`, `.github/workflows/renew-websub.yml`
- **Affected Routes:** All monorepo sites and sync pipelines
- **Existing Behavior:** Single operator has no consolidated view of fleet health (`pnpm site status`), Instagram sync can race with YouTube/Substack pushes, and silent sync degradation or approaching 60-day token expiry goes unnoticed until a manual check or hard outage.
- **Expected Behavior:**
  1. `pnpm site status [--site <slug>|all] [--json]` checks deploy SHA/date drift, sync staleness, token age/validity, health endpoints, broken media (`instagram-media-todo.md`), and recent CI/cron conclusions in one command.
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

### MONITORING-002
- **ID:** `MONITORING-002`
- **Priority:** `P2`
- **Verification Status:** `Confirmed Defect` (verified by reading `sites/hey-this-is-andrew/src/pages/api/contact.ts`, `scripts/cloudflare.mjs`, and live `GET /api/contact`)
- **Evidence:**
  1. `sites/hey-this-is-andrew/src/pages/api/contact.ts:130-143` returns `details: errBody` (the raw upstream Resend API response body) directly to untrusted callers in HTTP 502 JSON responses, and `lines 158-166` return raw `err?.message`.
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
