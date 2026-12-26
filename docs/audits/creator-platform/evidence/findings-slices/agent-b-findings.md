# Agent B Findings Slice: Shared Architecture, Config Contract & Reelay Boundary

**Agent:** `platform-arch` (Agent B)
**Audit Date:** 2026-12-23
**IDs:** `SHARED-001` through `SHARED-008`, `CONFIG-001` through `CONFIG-003`
**Verified Against:**
- `hey-this-is-andrew` monorepo local `HEAD`: `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`[ahead 6, behind 52]` vs `origin/main` `32671c8`)
- `BeUnconventionalHQ` `origin/main` / `feat/newsletter-banner`: `30bf55518e2681ca158e3a15c804ec0d3de14f15` (PRs #322-#327 merged + local WIP on `src/components/HomeSpotlightBar.astro` & `src/data/articles.json`)

---

## SHARED-001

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

## SHARED-002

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

## SHARED-003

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

## SHARED-004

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

## SHARED-005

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

## SHARED-006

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

## SHARED-007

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

## SHARED-008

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

## CONFIG-001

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

## CONFIG-002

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

## CONFIG-003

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
