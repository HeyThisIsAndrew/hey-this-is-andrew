# Authoritative HQ Baseline & Repository Consolidation Plan

- **Prepared By:** Agent A (`hq-baseline`)
- **Audit Date:** `2026-12-23` (refreshed from `2026-12-17` initial snapshot)
- **Audit Posture:** Strictly read-only inspection of `/Users/thisisandrew/Documents/UpSkill_Projects/BeUnconventionalHQ`, `/Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew`, GitHub PRs/Actions (`HeyThisIsAndrew/BeUnconventionalHQ`), and live `https://beunconventionalhq.com/`. Zero app code, config, lockfile, CMS JSON, or existing doc mutations; zero git/deploy/install commands executed; zero secrets printed.
- **Evidence Artifacts:** [`evidence/hq-baseline/`](./evidence/hq-baseline/) (`git-state.txt`, `live-http-probe.txt`, `gh-prs.json`, `gh-runs.json`) and [`evidence/findings-slices/agent-a-findings.md`](./evidence/findings-slices/agent-a-findings.md).

---

## 1. Executive Summary & Exact Repository / Live State

Between the initial `2026-12-17` audit snapshot (`origin/main` @ `4b73b18f`, unmerged `fix/production-audit` @ `7af25a17`) and `2026-12-23`, **six major PRs (#322 through #327) plus three stabilization merges (`532 files changed, +33,598 / -7,793` vs `4b73b18f`)** landed on `BeUnconventionalHQ` `origin/main` and deployed live to `https://beunconventionalhq.com/`. Meanwhile, the monorepo copy at `hey-this-is-andrew/sites/be-unconventional-hq/` remains frozen months behind, and local `hey-this-is-andrew` `main` (`7f9b591`) has diverged `[ahead 6, behind 52]` from `origin/main` (`32671c8`, which merged `venomslab-v5`).

| Layer | Exact Location / Ref | Commit SHA / State | What It Contains & Live Status |
| :--- | :--- | :--- | :--- |
| **1. Live Production (`2026-12-23`)** | `https://beunconventionalhq.com/` (`beunconventionalhq` Cloudflare Worker, Account `b10b7bc3e6a0fd361ba0956c8aa7d307`) | `<meta name="build-sha" content="30bf55518e2681ca158e3a15c804ec0d3de14f15">` & `<meta name="build-date-la" content="2026-12-23">` | Exact match to `BeUnconventionalHQ` `origin/main` (`30bf5551`, PR #327 merged `2026-12-23T18:38:17Z`, deployed via run `51408982931`). Contains all of PRs #322 through #327: production audit P0/P1 fixes, `/press` & `/press/kit`, FYC pipeline & disclaimer, category marks, Masthead/4K nav, Titles (`/titles`), Shorts overlay, unified content label classifier, Letterboxd scores, new social/IG cards, labs gating (`404`), Kit JSON-LD, HSTS `includeSubDomains`, and Astro `7.5.3` / React adapter `7.1.11` / CF adapter `14.4.11`. |
| **2. Local `BeUnconventionalHQ` Checked-Out Branch** | `BeUnconventionalHQ` `HEAD` (`feat/newsletter-banner`) | `30bf55518e2681ca158e3a15c804ec0d3de14f15` + **3 dirty WIP paths** (`108+, 189-`) | Based cleanly on `origin/main` (`30bf5551`) with local uncommitted WIP: `M src/components/HomeSpotlightBar.astro` (new `"The HQ Dispatch"` brand slide using `beu-crown-a1-color.svg`, `/newsletter`, `"Join the HQ"`), `M src/data/articles.json` (5 lines), and untracked `?? yt-vb4YjO1vWw8.webp`. |
| **3. Local `BeUnconventionalHQ` `main` & `fix/production-audit`** | Local branches `main` & `fix/production-audit` | `main` @ `a1cdaafd` (`behind 24`); `fix/production-audit` @ `0a224bea` (merged via PR #322 `cd662066`) | `fix/production-audit` is fully merged into `origin/main` (Dec 19 via PR #322). Local `main` trails `origin/main` (`30bf5551`) by 24 commits. *(Historical baseline `4b73b18f` / `7af25a17` is fully superseded by `30bf5551`.)* |
| **4. Monorepo Local & Remote `main`** | `hey-this-is-andrew` local `main` vs `origin/main` | Local `7f9b591` (`[ahead 6, behind 52]`) vs `origin/main` `32671c8` | Local `main` has 6 unpushed `social-latest` snapshot commits (plus dirty `social-latest.json` and `public/social-thumbs/*`), while `origin/main` (`32671c8`) is 52 commits ahead (`feat/venomslab-v5` + Instagram syncs). |
| **5. Monorepo HQ Copy (Outdated)** | `hey-this-is-andrew/sites/be-unconventional-hq/` | `69aaa28` (imported at `326da6c` + 9 UI/parked commits) | Frozen pre-FYC / pre-Titles / pre-audit / pre-Workers copy from Oct-Nov 2026 (`astro@^7.3.1`, `96` test files vs `174` in `30bf5551`). Deploy explicitly blocked by `NEVER_DEPLOY = new Set(['be-unconventional-hq'])` (`scripts/cloudflare.mjs:56`) and `workflows-parked/`. |

---

## 2. GitHub PR, Actions & Live HTTP Probe Evidence (`2026-12-23`)

### 2.1 Merged Pull Requests Since Dec 17 (`HeyThisIsAndrew/BeUnconventionalHQ`)
All 6 post-Dec-17 feature/audit PRs merged cleanly to `main` (verified via `gh pr list --state all --limit 30`):
- **#327** (`2026-12-23T18:38:17Z`, `30bf5551`, `feat/content-labels-and-astro`): One content label system (`4a197371`), owner social templates + YouTube Community (`5364d705`), paused 41 weak templates (`07a55633`), new Instagram card layouts (`94dbe38d`, `9f4c5f19`, `cba92fe0`), Letterboxd review scores & author archive (`ac2dafa7`), 4K centered nav (`8fa7a7e8`), deferred scripts (`b64b2c92`), and **Astro 7.5.3 / `@astrojs/react` 7.1.11 / `@astrojs/cloudflare` 14.4.11** (`b7f40f51`).
- **#326** (`2026-12-22T16:40:58Z`, `490c65ac`, `feat/nav-and-reach`): Masthead redesign, Featured hub pages, **Titles** launch (`/titles`, `Beyond the Spider-Verse` `f2c7b027`), Shorts landscape/mobile overlay (`666db58e`, `d3d0bcf1`, `b69df68c`), single link hover (`d61837b3`), and drawer-only Contents (`8193b091`).
- **Additional `main` merges between #326 and #327:** `61973468` (`fix/desktop-100`: tracker delay `f101cbe0`, stable hero, readable HQ red), `6e348e62` (`fix/thin-hub-test`), `a1cdaafd` (`fix/no-hardcoded-counts`: dynamic test totals + stable hub/event heroes `4bdebf49`).
- **#325** (`2026-12-21T03:07:24Z`, `1bbca858`, `fix/wednesday-batch`): Wednesday QA & stabilization batch.
- **#324** (`2026-12-20T14:34:21Z`, `3204ad20`, `fix/press-links-and-mint-label`): `/press` inquiry link contrast & Mint Mobile sidebar label spacing.
- **#323** (`2026-12-19T22:08:11Z`, `94b825e1`, `fix/site-qa-polish`): Sitewide QA polish, labs gating (`labs-gating.test.mjs`), Kit JSON-LD (`seo-structured.test.mjs`).
- **#322** (`2026-12-19T05:39:08Z`, `cd662066`, `fix/production-audit`): Production audit Batches 1-7 Part 1 (`5a48a8d5..7af25a17`), FYC pipeline, Direction 1B-2 category marks, `/press` & `/press/kit` rename, Dispatch v3/A1 crown newsletter redesign.
- **Open PRs:** **Zero** open PRs as of `2026-12-23`.

### 2.2 Recent GitHub Actions Runs (`2026-12-23`)
Verified via `gh run list --limit 15`:
- `51408982931` (`2026-12-23T18:38:21Z`, `success`): `Deploy production` (`main` @ `30bf5551`)
- `51408982886` (`2026-12-23T18:38:21Z`, `success`): `Deploy social distribution Worker` (`main` @ `30bf5551`)
- `51408982843` (`2026-12-23T18:38:21Z`, `success`): `CI` (`main` @ `30bf5551`)
- `51402465562` (`2026-12-23T18:06:44Z`, `success`): `Deploy production` (`main` @ `68f9c530` via `Sync Substack articles` run `51402218931`)

### 2.3 Live Production HTTP Probe (`https://beunconventionalhq.com/`, `2026-12-23`)
Every probe verified directly against live production (`evidence/hq-baseline/live-http-probe.txt`):
- **`/` (`200`), `/press` (`200`), `/press/kit` (`200`), `/fyc/oscars-2026` (`200`), `/titles` (`200`), `/events` (`200`), `/events/the-game-awards-2026` (`200`), `/media-kit` (`200`), `/about` (`200`):** All `Layout.astro` routes stamp `<meta name="build-sha" content="30bf55518e2681ca158e3a15c804ec0d3de14f15">` and `<meta name="build-date-la" content="2026-12-23">`.
- **Single-hop `301` redirects verified live:** `/press-kit -> /press/kit`, `/collaborations -> /press`, `/collaborations/press-kit -> /press/kit`.
- **Dynamic `/fyc` edge redirect verified live:** `HTTP/2 302` -> `Location: /fyc/oscars-2026` with `cache-control: public, max-age=0, s-maxage=300, stale-while-revalidate=60`.
- **Security headers verified live:** Static HTML and SSR Worker routes (`/api/live-status.json`, `/api/latest-posts.json`) both emit `strict-transport-security: max-age=31536000; includeSubDomains`, `x-frame-options: SAMEORIGIN`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy: geolocation=(), camera=(), microphone=()`, and a **single** `x-robots-tag: noindex` on APIs.
- **Labs gated in production (`SECURITY-009` resolved):** `/design-lab/typography` (`404`) and `/lab/player-test` (`404`).
- **Kit JSON-LD verified live (`SEO-001` resolved):** `/press/kit` emits `1` JSON-LD block; `/media-kit` emits `1` JSON-LD block.
- **Event & FYC lifecycles verified live:** `/events/the-game-awards-2026` displays `Concluded` with **0** `Tickets / RSVP` CTAs; `/fyc/oscars-2026` displays the editorial independence / non-endorsement disclaimer; Footer & InsideHQ link `Press & Partnerships` to `/press`.
- **`/robots.txt` (`200`):** Cloudflare Managed Content block (`Content-Signal: search=yes,ai-train=no,use=reference` + 34 AI crawler disallows) prepended above Astro's `Disallow: /admin`, `Disallow: /local-cms`.

---

## 3. 20-Item HQ Baseline Audit Matrix & Milestone 0 Gate

All 20 baseline items evaluated against **Live (`30bf5551`)**, **Uncommitted (`feat/newsletter-banner`)**, and **Pending**:

| # | Baseline Item | Current Status (`2026-12-23`) | Exact Verification Across Live (`30bf5551`), Uncommitted WIP & Pending |
| :-: | :--- | :--- | :--- |
| **1** | **Press / Partnership Terminology** | **Live** (`30bf5551`) | PR #322 (`cd662066`) & #324 (`3204ad20`) shipped `/press` (`200`), `/press/kit` (`200`), single-hop `301`s from `/collaborations`, `/collaborations/press-kit`, `/press-kit`, unified `Press & Partnerships` labels, and dual `mailto:` inquiry links with upgraded contrast. |
| **2** | **Editorial Credibility** | **Live** + **Pending (Owner Data)** | **Live:** PR #322 (`53fb11e3`), #327 (`b64b2c92`, `ac2dafa7`, `078f3ffe`) shipped Press/Media Kit labels, editorial firewall, owner ethics wording, named Letterboxd review scores, full author archive, and FYC disclaimer. **Pending:** Owner-supplied real GA4 / newsletter / campaign metrics for `/media-kit` (`PRESS-003`), optional additional Press Kit clips (`PRESS-002`), and standardized screening access disclosures (`PRESS-008`). |
| **3** | **Promotion Lifecycle** | **Live** (`30bf5551`) + **Uncommitted** | **Live:** `resolvePromotionEligibility()`, `promotion.json` `items` + `skipLatest`, Local CMS `Promotion & Lifecycle` tab (`fd2e6045` via #322). **Uncommitted:** `feat/newsletter-banner` updates `HomeSpotlightBar.astro` subscribe slide to `"The HQ Dispatch"` / `/newsletter` / `"Join the HQ"`. |
| **4** | **Automatic Promotion Retirement** | **Live** (`30bf5551`) | Dual DST LA-midnight crons (`5 7 * * *`, `5 8 * * *`), `<meta name="build-date-la" content="2026-12-23">`, `LIVE_DATE_LA != TODAY_LA` rebuild guard, LA-TZ `pickHubRotation()`, `event-bound` / `campaign-promo` expiry, and `requiresReview` gate all live via #322. *(Minor pending: `deploy.yml` failure `/api/automation` webhook alert.)* |
| **5** | **Event Lifecycle** | **Live** (`30bf5551`) + **Pending (Data)** | **Live:** `EVENTS-001/002/003` live via #322 (`the-game-awards-2026` shows `Concluded` with 0 ticket CTAs; PAX newsletter labels; venue IANA `timeZone`, `isDateTbd`, `partitionEvents()`, client reconciliation). **Pending:** Owner population of `coverageMode` for all 10 concluded 2026 events (`EVENTS-002`). |
| **6** | **Historical Archives** | **Live** (`30bf5551`) | Zero deleted journalism; `DesktopCalendar` earliest-month + `Today` (`EVENTS-005`), permanent `/events/oscars-2027 -> /fyc/oscars-2026` bridge (`EVENTS-004`), `/fyc/archive` CTA (`FYC-006`), full author archive (`ac2dafa7`), and `/titles` hubs (`#326`) live. |
| **7** | **FYC Functionality** | **Live** (`30bf5551`) + **Pending (Copy)** | **Live:** `/fyc` dynamic `302` (`s-maxage=300`), `FYC-001..007`, playlist `PLU1mAdUdtCEc` sync, `Michael` fixtures, `theme-gold.css` retired (`#322`), `9a9f4db6` full-archive studio checks. **Pending:** Owner-written 25-45 word Film Collection synopses (`FYC-010`). |
| **8** | **FYC Annual Rollover** | **Partial (Live)** + **Pending** | **Live:** `/fyc` `302`, permanent `fycSeasonForEvent()`, season-derived search keywords, hiding `"Next milestone: Season complete"`. **Pending:** `src/lib/fyc.ts:322` still defines 4-state `SeasonState = 'tbd' | 'upcoming' | 'active' | 'ended'` (missing 5th `'concluded'` state, `archiveDate`, `awardsBody: 'oscars' | 'emmys'`, and concurrent `activeSeasons()` rollover per `FYC-005`/`FYC-006`). |
| **9** | **Studio / Film Associations** | **Live** (`30bf5551`) | `Marvel Studios` under `disney.subsidiaries`, `resolveFycCompany()` + `fycStudioWins()` precedence, `titles` aliases/match rules, and `fyc-classify.mjs` live via #322. |
| **10** | **Global FYC Badge Consistency** | **Live** (`30bf5551`) | Strict `byKey` hub-membership matching in `fycBadgeFor()` (`FYC-001`) live via #322; zero `byTitle` misattributions. |
| **11** | **Content Classification** | **Live** (`30bf5551`) | Unified content label classifier (`4a197371` via #327) decides piece type across site and social; `SITE_CATEGORIES` Events fix, `/feed/articles` lead fix, compound review tags, and hub sorting all live via #322/#327. |
| **12** | **Navigation** | **Live** (`30bf5551`) | Masthead redesign + drawer-only Contents (`8193b091`), 4K centered nav filling row (`8fa7a7e8`), single link hover (`d61837b3`), 44px landscape targets (`93070f7a`), Search focus restoration & 320px/landscape fixes (`UX-001/003`), Direction 1B-2 category marks, and Titles search integration (`022da943`) all live via #322/#326/#327. |
| **13** | **Footer** | **Live** (`30bf5551`) | Preserved stacked motto, original brand mark, redesigned `footer.css` (#326), and `Press & Partnerships` -> `/press` live. |
| **14** | **Accessibility (WCAG 2.2 AA)** | **Live** (`30bf5551`) + **Pending** | **Live:** `A11Y-001/002/003/005/006/007` + touch pause-toggle hide (#322), `2ea5f6b0` (Search tap band & phone menu Tab close), `8193b091` (Search focus), `a11y.css` polish (#323/#326). **Pending:** Re-verify `A11Y-004` (`/` shortcut decision), `A11Y-008` (Feed spotlight focus), and `A11Y-009` (standalone Kits `<main>`/skip-link) against `30bf5551`. |
| **15** | **SEO & Structured Data** | **Live** (`30bf5551`) + **Pending** | **Live:** `SEO-001` (Kit JSON-LD verified `1` block each on `/press/kit` & `/media-kit`), `SEO-007` (single robots meta, 404 `noindex`), `SEO-010` (FYC `CollectionPage`/`BreadcrumbList`), `seo-structured.test.mjs`, `redirects-unique.dist.test.mjs`, `link-integrity.dist.test.mjs`. **Pending:** Verify `SEO-002` (4 coverage orphans), `SEO-003` (listing `VideoObject` count), `SEO-005` (`<lastmod>` coverage), and Cloudflare Managed `robots.txt` dual block. |
| **16** | **Performance & Core Web Vitals** | **Partial (Live)** + **Pending** | **Live:** `f101cbe0` (trackers wait for visitor, hero rotation without CLS, readable HQ red), `b64b2c92` (scripts load behind first screen), `f862e046` (hold card images under hero), `4bdebf49` (hub/event heroes hold still while loading), `2d7760ab` (Titles thumbnails). **Pending:** `src/styles/global.css` remains monolithic (`49` lines of `@import`s, `PERF-001`); verify live mobile Lighthouse after `f101cbe0`/`b64b2c92` and confirm Cloudflare JS Detections (`PERF-002`). |
| **17** | **Responsive Design (`320-3840px`)** | **Live** (`30bf5551`) | `UX-001/003`, 4K nav (`8fa7a7e8`), Shorts landscape & mobile overlay (`666db58e`, `d3d0bcf1`, `b69df68c`), mobile hero rotation (`022da943`), `/press` contrast (`#324`), and `viewport-fit.test.mjs` live. *(Re-verify `UX-002` 768px Hero & `UX-004` Kit 320px seam on live `30bf5551`.)* |
| **18** | **Security** | **Live** (`30bf5551`) + **Pending** | **Live:** `SECURITY-001` (HMAC `hq_verified`, `FORM_RATE_LIMITER`, retired `actions.contact` / `410`), `SECURITY-003` HSTS `includeSubDomains`, `SECURITY-004` (`src/middleware.ts`), `SECURITY-005` (no doubled CORS / `X-Robots-Tag`), `SECURITY-007/008` (image-only `/api/proxy`, constant-time WebSub), `SECURITY-009` (labs gated to `404` via `labs-gating.test.mjs`). **Pending:** CSP `'unsafe-eval'` after GTM check, npm audit check after Astro `7.5.3` upgrade (`SECURITY-006`), and preview KV isolation (`wrangler.jsonc:92-99`). |
| **19** | **Production Reliability** | **Live** (`30bf5551`) + **Pending** | **Live:** `174` `*.test.mjs` files + `8` `test:dist` suites (incl. `4bdebf49` dynamic counts, `release-brief.dist.test.mjs`, `press-ready.dist.test.mjs`), `build-date-la` verification, bot autostash. **Pending:** Confirm Cloudflare `/nlsh/` Tag Gateway MIME (`QA-001`) and `deploy.yml` failure webhook alert. |
| **20** | **Privacy, Consent & Analytics** | **Partial (Live)** + **Pending (Legal)** | **Live:** `01e64a44` (`youtube-nocookie.com`, `data-clarity-mask="true"`, Privacy Policy link) + `f101cbe0` (trackers wait for visitor interaction). **Pending:** Qualified legal counsel review on GDPR/ePrivacy CMP / Consent Mode v2, CCPA/CPRA, `/privacy` subprocessor disclosures (Kit, Resend, CF Web Analytics, `/nlsh/`), and cookie `Secure` flags (`SECURITY-002`). |

### Updated Milestone 0 Gate (Pre-Consolidation Exit Criteria as of `2026-12-23`)
PRs `#322-#327` have already cleared **~80% of Milestone 0** directly on live production (`30bf5551`). Before importing `BeUnconventionalHQ` into `hey-this-is-andrew`, only **5 focused exit gates** remain:
1. **Resolve Local WIP on `feat/newsletter-banner`:** Commit/merge (or stash/discard) the 3 local dirty items in `BeUnconventionalHQ` (`src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, untracked `yt-vb4YjO1vWw8.webp`) and fast-forward local `main` (`a1cdaafd` -> `origin/main`).
2. **Reconcile Monorepo `hey-this-is-andrew` Branch Divergence:** Sync local `hey-this-is-andrew` `main` (`7f9b591`, `[ahead 6, behind 52]`) with `origin/main` (`32671c8`) cleanly before touching `sites/be-unconventional-hq/`.
3. **Close Remaining HQ Functional / Legal / Preview Gates:**
   - Implement 5-state FYC rollover (`'concluded'` + `archiveDate` + `awardsBody: 'oscars' | 'emmys'` + `activeSeasons()`, `FYC-005`/`FYC-006`) in `src/lib/fyc.ts` before the March 14, 2027 ceremony / Emmys 2027 cycle.
   - Isolate preview KV/Kit bindings in `wrangler.jsonc` `previews` (dedicated preview KV IDs + `KIT_SYNC_SIGNUPS: "false"`).
   - Complete owner legal/privacy review (`SECURITY-002`), Media Kit real analytics (`PRESS-003`), `coverageMode` for 10 past 2026 events (`EVENTS-002`), and Cloudflare Dashboard verification (`PERF-002` JS Detections, `QA-001` `/nlsh/`).
4. **Confirm Post-PR #327 Mobile CWV & Audit Parity:** Run live mobile/desktop Lighthouse on `30bf5551` (verifying impact of `f101cbe0`/`b64b2c92` tracker/script deferrals) and confirm whether `PERF-001` `global.css` splitting is still needed.
5. **Green Pre-Import Baseline:** `npx astro check` (`0` errors), all `174` `scripts/*.test.mjs` tests, `npm run build`, all `8` `test:dist` suites, and `npm run test:e2e` passing on clean `origin/main`.

---

## 4. 30-Point Repository Comparison (`BeUnconventionalHQ` `30bf5551` vs `hey-this-is-andrew`)

| # | Dimension | `BeUnconventionalHQ` (Standalone Authority, `30bf5551`) | `hey-this-is-andrew` (Root `7f9b591`/`32671c8` + `sites/be-unconventional-hq/` `69aaa28`) | Consolidation Gap / Implication |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Frameworks** | **`astro@^7.5.3`**, **`@astrojs/react@^7.1.11`**, **`@astrojs/cloudflare@^14.4.11`**, `react@^19.2.7`, `tailwindcss@^4.3.5` (upgraded in #327 `b7f40f51`) | `sites/hq` frozen at `astro@^7.3.1`, `@astrojs/react@^6.0.4`, `@astrojs/cloudflare@^14.2.5`, `tailwindcss@^4.3.3` | Major drift (React adapter v6 vs v7, Astro 7.3 vs 7.5.3); port `30bf5551` deps cleanly into `pnpm-lock.yaml`. |
| **2** | **Node.js Version** | `.nvmrc`: `22.23.4`; `engines.node`: `>=22.23.4` | Root `engines.node`: `>=22.15.0`; workflows pin `node-version: 22` | Standardize root `.nvmrc` (`22.23.4`) and CI across workspace. |
| **3** | **Package Manager** | `npm` (`npm ci` in all `.github/workflows/*.yml`) | `pnpm@10.18.3` (`pnpm-workspace.yaml`: `packages/*`, `sites/*`, `templates/*`) | Convert HQ workflows/scripts from `npm` to `pnpm --filter beunconventionalhq`. |
| **4** | **Lockfiles** | `package-lock.json` (updated Dec 23 for Astro 7.5.3) | Root `pnpm-lock.yaml` (`551 KB`) + stale `sites/hq/package-lock.json` (`850 KB`, Oct 7) | Remove stale `sites/hq/package-lock.json`; govern all deps in root `pnpm-lock.yaml`. |
| **5** | **Dependencies & Workspace Links** | Standalone deps (`@astrojs/sitemap@^3.7.8`, `@astrojs/rss@^4.0.20`, `@sanity/astro@^3.6.0`, `wrangler@~4.127.0`; `fuse.js` removed) | `sites/hq` adds `"@andrew/ui": "workspace:*"` & `fuse.js@^7.5.0`; root has `wrangler@^4.148.0`, `@playwright/test@^1.64.0`, `eslint` | Drop `fuse.js` from `sites/hq`; unify `wrangler` (`^4.148.0`) & Astro `7.5.3` across workspace. |
| **6** | **Build Config (`astro.config.mjs`)** | `minifyInlineScriptsIntegration`, `svgoOptimizer()`, `imageService: 'compile'`, `inlineStylesheets: 'always'`, `astro:env` (`TURNSTILE_COOKIE_SECRET`, `KIT_*`, `NEWSLETTER_LINK_SECRET`), `/press` + `/titles` + `endedSeasons` sitemap + `labs-gating` | `sites/hq`: stale `893`-line Oct 8 config (lacks FYC, Titles, `/press`, Kit/cookie env schema, `previewBuildEnv`, labs gating) | Port `BeUnconventionalHQ/astro.config.mjs` wholesale during Strategy 3 import. |
| **7** | **UI Components** | Site-local `HeroAccordion`, `HomeSpotlightBar` (WIP brand slide), `CinematicGallery`, `CommandPalette`, `DesktopCalendar.tsx`, `src/components/fyc/*`, Shorts landscape/mobile overlay (`#326`), Titles character spread (`f2c7b027`), Masthead/4K nav (`8fa7a7e8`), redesigned Footer | `sites/hq` imports `@andrew/ui/{CommandPalette,FlipCard,icons}`; personal site uses `BrandAccordion`, `PhotoElevator`, `ExpandSection`, `Disclosure` | Preserve HQ's evolved components at import; extract reusable `VideoCard`, `ShortsOverlay`, and 4K nav polish into `@andrew/ui` in Phase 2/3. |
| **8** | **Design Tokens** | `src/styles/typo-e.css`, `global.css`, `navbar.css`, `footer.css`, `hub-tiles.css`, `a11y.css` (`theme-gold.css` deleted; readable HQ red `f101cbe0`) | `packages/tokens/{tokens.css,themes/hq-red.css,themes/venomslab.css}`; `sites/hq` keeps pre-Dec CSS + `theme-gold.css` | Keep HQ CSS intact at import; sync verified color/type tokens incrementally later. |
| **9** | **Sanity Schemas (`schema/*.ts`)** | Full schema parity (`event.ts`, `featuredBrand.ts`, `video.ts`, Titles & FYC fields, `editorial`, `playlists`, `timeZone`, `coverageMode`, `promotion`) | `sites/hq/schema/` frozen at Oct 8 | Port `BeUnconventionalHQ/schema/*.ts` wholesale. |
| **10** | **CMS (`LocalCmsApp` + Sanity)** | `LocalCmsApp.tsx` with Promotion & Lifecycle tab, Titles persistence (`cms-titles-persistence.test.mjs`), `/api/local-cms/promotion` + dev-only Sanity `/admin` | Root `packages/local-cms/` shared package (lacks Promotion & Titles tabs); `sites/hq` has old `LocalCmsApp.tsx` | Keep HQ's `LocalCmsApp.tsx` at cutover; upstream reusable tabs into `@andrew/local-cms` later. |
| **11** | **Content JSON Snapshots** | Live-synced `articles.json`, `videos.json`, `instagram.json`, `article-images.json`, `fyc.json`, `promotion.json`, `channel-stats.json`, plus Letterboxd score sync (`sync:letterboxd`) & Titles data | `sites/hq/src/data/` frozen at Oct 8 (missing 2.5+ months of content, FYC, Titles, Letterboxd, `promotion.json` `items`) | Copy authoritative `src/data/*.json` at cutover freeze. |
| **12** | **Static & Brand Assets** | `public/article-images/*`, `public/instagram/*`, `public/dispatch/*` (v3/A1 crown), `brand/category-marks/`, `archive/brand/legacy-category-marks/`, `1920px` Titles stage art (`cd0eaef3`) | `sites/hq/public/` missing Oct-Dec synced media, `brand/category-marks/`, Dispatch v3 art, Titles art | Sync full `public/` & `src/assets/`; remove stray root `yt-vb4YjO1vWw8.webp` before import. |
| **13** | **Fonts** | `astro.config.mjs` `fonts[]`: `Syne`, `Oswald` (`--font-story`), `Inter`, `JetBrains Mono` | `sites/hq` `fonts[]` lacks `Oswald` & `JetBrains Mono` | Port `BeUnconventionalHQ` `public/fonts/` & `fonts[]` config. |
| **14** | **API & SSR Endpoints** | 9 `/api/*` routes (`automation`, `contact` 410/301, `latest-posts.json`, `live-status.json`, `mcp`, `proxy`, `search-index.json`, `subscribe`, `youtube-webhook`) + `fyc/index.ts` `302` + `src/middleware.ts` | `sites/hq` has 7 older `/api/*` routes (no `automation.ts`, no `fyc/index.ts`, no `middleware.ts`, live `contact.ts` relay) | Port all HQ endpoints, `middleware.ts`, and hardened `src/actions/index.ts`. |
| **15** | **Auxiliary Cloudflare Workers (3)** | `social-blast-worker/` (`hq-social-blast`, updated Dec 23 #327 with owner templates, YT Community, new IG cards), `dispatch-kit-worker/` (`hq-dispatch-kit`), `markdown-for-agents-worker/` (`markdown-for-agents`) | `sites/hq/` has only `markdown-for-agents-worker/`; monorepo root has `packages/content-pipeline/worker/substack-relay.mjs` | Bring `social-blast-worker/` & `dispatch-kit-worker/` under `sites/be-unconventional-hq/` with intact wrangler configs. |
| **16** | **Worker Bindings & Storage** | `SESSION` & `KV` namespaces, `CF_VERSION_METADATA`, `FORM_RATE_LIMITER` (`4101`), `HQ_SITE` service binding, `BlastState` & `KitDraftState` SQLite DOs | `sites/hq/wrangler.jsonc` matches `SESSION`/`KV` IDs but lacks `KIT_*` vars and `FORM_RATE_LIMITER` (`4101`) | Preserve exact Worker names, KV IDs, `FORM_RATE_LIMITER`, `HQ_SITE`, and DO migrations verbatim. |
| **17** | **GitHub Actions Workflows** | 14 active `.github/workflows/*.yml` (`deploy`, `ci`, `branch-preview`, `sync-{articles,youtube,instagram,media-kit}`, `update-analytics`, `deploy-{social-blast,dispatch-kit,substack-relay}`, `notify-indexing-api`, `renew-websub`, `automation-alert`) | Monorepo has 10 root workflows; `sites/hq/workflows-parked/` holds 10 stale Oct 12 copies failing `pnpm/action-setup` | Author fresh `.github/workflows/hq-*.yml` using `pnpm@10`, Node `22.23.4`, and `sites/be-unconventional-hq/` path filters at cutover. |
| **18** | **Cron Schedules** | `deploy.yml` (`5 7 * * *`, `5 8 * * *` LA midnight), `sync-articles` (`30 * * * *`), `sync-youtube` (`0 */6 * * *`), `sync-instagram` (`15 */6 * * *`), `sync-media-kit` (`0 3 * * 0`), `update-analytics` (`0 8 * * 1`), `renew-websub` (`0 0 */3 * *`), `social-blast` (`*/15 * * * *`), `dispatch-kit` (`0 16 * * 4`) | Monorepo crons: `sync-substack` (`30 * * * *`), `sync-youtube` (`0 * * * *`), `sync-instagram` (`0 6 * * *`), `renew-websub` (`0 4 */3 * *`), `refresh-token` (`0 0 1 * *`) | Stagger HQ and personal sync crons (e.g., `:35` vs `:30`) so bot pushes do not collide on `main`. |
| **19** | **Webhooks** | `/api/youtube-webhook.ts` (`crypto.subtle.verify` constant-time) + `/api/automation.ts` (HMAC `WEBSUB_SECRET`) | `sites/hq` has older non-constant-time `youtube-webhook.ts` and no `automation.ts` | Port updated handlers; verify `WEBSUB_SECRET` parity. |
| **20** | **Security & Preview Isolation** | `public/_headers` (HSTS `includeSubDomains`, deduped `ACAO`/`X-Robots-Tag`), `public/_routes.json` (`/nlsh/*`), `src/middleware.ts`, `human-cookie.ts`, `form-rate-limit.ts`, labs gated (`404`); `previews` still shares prod `SESSION`/`KV` | `CLOUDFLARE.md` documents preview secret inheritance & dashboard edit hazard; `cloudflare.mjs` sets `PUBLIC_NOINDEX=1` & `X-Robots-Tag` | Fix preview KV/Kit isolation in `wrangler.jsonc` `previews` alongside Agent G preview kill-switch. |
| **21** | **Analytics & Tagging** | `GTM-PDDF3D6K` (deferred to visitor interaction in `f101cbe0`), Cloudflare Tag Gateway (`/nlsh/*`), GA4 (`G-FWG8KL9Z5M`), Meta, TikTok, Clarity, CF Web Analytics | Same older pre-`f101cbe0` config in `sites/hq` | Preserve `f101cbe0` deferral; finish legal CMP review (`SECURITY-002`) & `/nlsh/` check (`QA-001`). |
| **22** | **Newsletter Pipeline** | `Kit` v4 (`KIT_FORM_ID=9953749`, `KIT_SYNC_SIGNUPS=true`), `dispatch-kit-worker`, `email/hq-dispatch/*.liquid.html` (v3/A1 crown redesign shipped in #322), `newsletter-prefs.ts`, KV topics | `sites/hq` lacks `dispatch-kit-worker`, modular liquid templates, and `KIT_*` wrangler vars | Port `dispatch-kit-worker/` & full `email/hq-dispatch/` templates. |
| **23** | **Social Distribution** | `social-blast-worker/` live on all 7 platforms + YouTube Community templates (`5364d705`), 41 weak templates paused (`07a55633`), unified content label classifier (`4a197371`), redesigned IG cards (`94dbe38d`), `BlastState` DO | Absent from `sites/hq/` | Port `social-blast-worker/` intact; preserve `BlastState` DO class/migration to keep dedup history. |
| **24** | **Test Scripts** | **`174` `*.test.mjs`** files + **`8` `test:dist` suites** (incl. dynamic counts `4bdebf49`, `letterboxd`, `story-type`, `disclosure`, `lifecycle-scenarios`, `seo-structured`, `labs-gating`, `nav-and-reach`, `title-*`, `press-ready`) | `sites/hq/scripts/` has **`96` `*.test.mjs`**; root monorepo has **13 Playwright specs** (`e2e/*.spec.ts`), `packages/*` unit suites, and `scripts/cloudflare.test.mjs` | Preserve 100% of HQ's `174+` tests & `8` `test:dist` suites under `pnpm --filter beunconventionalhq test`. |
| **25** | **Documentation** | `CLAUDE.md` (updated through #327), `docs/`, `scripts/*.md` runbooks (`fyc.md`, `hq-dispatch.md`, `social-blast.md`), `docs/audits/production-audit/` | Root `AGENTS.md`, `ARCHITECTURE.md`, `CLOUDFLARE.md`, `VERIFICATION.md`, `TEST-CHECKLIST.md` | Retain HQ runbooks under `sites/be-unconventional-hq/docs/` and update root docs at cutover. |
| **26** | **Monorepo Transitions & Page Scope** | `ClientRouter` in `Layout.astro` with custom inline listeners | Newer `@andrew/ui/RouteTransitions.astro` (`route-transitions.mjs`) and `packages/ui/src/scripts/page-scope.ts` (`AbortController` teardown on `astro:before-swap`) | **Newer in monorepo:** Adopt `page-scope.ts` in HQ embeds/galleries in Phase 2 to prevent listener leaks (`QA-003`). |
| **27** | **Deployment Script (`cloudflare.mjs`)** | `npm run deploy` (`wrangler deploy --config dist/server/wrangler.json`) + `deploy.yml` | Newer root `scripts/cloudflare.mjs` (`pnpm cf`) with `changed()`, `--secrets-file` atomic upload, preview aliases, `NEVER_DEPLOY` guard | **Newer in monorepo:** Extend `cloudflare.mjs` with `build-date-la` + auxiliary Worker hooks before switching HQ deploys to `pnpm cf`. |
| **28** | **Shared Brand & Motion Modules** | `HeroAccordion.astro`, `HomeSpotlightBar.astro`, `CinematicGallery.astro`, Shorts overlay (`#326`) | `@andrew/ui/BrandAccordion.astro` (protected), `PhotoElevator.astro` (protected), `FlipCard.astro` | Keep `BrandAccordion` & `PhotoElevator` untouched for personal/brand sites; extract HQ `VideoCard` & `ShortsOverlay` cleanly for A2 reuse. |
| **29** | **Content Pipeline Package** | `scripts/sync-articles.mjs`, `scripts/sync-letterboxd.mjs`, `src/lib/articles-transform.ts`, `substack-relay` | Extracted `@andrew/content-pipeline` (`src/substack/*`, `src/images/optimizer.ts`, `worker/substack-relay.mjs`) | **Newer in monorepo:** Evaluate converging Substack relay/sync onto `@andrew/content-pipeline` post-cutover (Strategy 4). |
| **30** | **Git Merge Driver** | `.gitattributes` + `scripts/setup-git.mjs` + `scripts/merge-sync-json.mjs` (per-document merge for `videos/articles/instagram/article-images.json`) | Root `hey-this-is-andrew` has no `merge-sync-json` driver configured in root `.gitattributes` | Port path-scoped `.gitattributes` merge driver for `sites/be-unconventional-hq/src/data/*.json` + root setup registration. |

---

## 5. Migration Strategy Evaluation & Recommendation

| Strategy | Description | Pros | Cons / Risks | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **1. Git Subtree (`git subtree`)** | Mount `HeyThisIsAndrew/BeUnconventionalHQ` under `sites/be-unconventional-hq/` via `git subtree`. | Keeps commit history in-tree; supports bidirectional `subtree push`. | `sites/be-unconventional-hq/` already has 10 monorepo commits (`326da6c..69aaa28`); causes squash conflicts, pulls large historical binary assets, and places `.github/workflows` at wrong depth. | **Reject** |
| **2. History-Preserving `git filter-repo` + Merge** | Rewrite `BeUnconventionalHQ` paths under `sites/be-unconventional-hq/` and merge unrelated histories into `hey-this-is-andrew`. | Full commit-by-commit `git blame` inside monorepo. | Rewrites every historical SHA (`30bf5551` etc.), bloats `.git` with ~2+ years of synced images/PDFs, collides with existing `sites/be-unconventional-hq/` history, and complicates rollback. | **Reject** |
| **3. Controlled Source Import + Provenance Manifest** | After remaining Milestone 0 gates close on `BeUnconventionalHQ`, archive `BeUnconventionalHQ` read-only and perform one checksummed import into `sites/be-unconventional-hq/` with `PROVENANCE.json` recording the exact source SHA (`>= 30bf5551`). | Zero `.git` bloat or merge conflicts; clean single-authority cutover; full standalone history preserved in read-only `HeyThisIsAndrew/BeUnconventionalHQ`; clean `pnpm-lock.yaml`; deterministic <5-min rollback. | Monorepo `git blame` begins at import commit (mitigated via `PROVENANCE.json` + archived repo link). | **RECOMMENDED (Phase 1 Cutover)** |
| **4. Incremental Package Extraction** | Post-import, adopt `@andrew/ui` (`page-scope.ts`, `RouteTransitions`, `FlipCard`), `@andrew/content-pipeline`, `@andrew/local-cms`, and `scripts/cloudflare.mjs` one module per PR. | Avoids mixing repository migration with runtime refactors; backs each extraction with all `174+` HQ tests & `8` `test:dist` suites. | Short-term maintenance of HQ-local implementations during transition. | **RECOMMENDED (Phase 2 Post-Cutover)** |

**Recommendation:** Execute **Strategy 3 (Controlled Source Import with Provenance Manifest)** once the 5 remaining Milestone 0 exit gates pass, followed by **Strategy 4 (Incremental Package Extraction)** once monorepo CI/deploy parity is proven.

---

## 6. Inventory of Non-Git External Production State

All non-Git state required for `beunconventionalhq.com` operations (secret **names and locations only**; zero secret values):

### 6.1 Cloudflare Workers, Bindings, Durable Objects & Zone State
- **Account:** `b10b7bc3e6a0fd361ba0956c8aa7d307` (`workers.dev` subdomain `heythisisandrewb.workers.dev`).
- **4 Cloudflare Workers:**
  1. `beunconventionalhq` (`wrangler.jsonc`): Main Astro SSR + Workers Static Assets (`drop-trailing-slash`), custom domain `beunconventionalhq.com`, `workers.dev` `beunconventionalhq.heythisisandrewb.workers.dev`.
  2. `hq-social-blast` (`social-blast-worker/wrangler.jsonc`): Cron `*/15 * * * *`, `POST /blast`, Durable Object SQLite `BlastState` (`migrations: v1`), service binding `HQ_SITE -> beunconventionalhq`.
  3. `hq-dispatch-kit` (`dispatch-kit-worker/wrangler.jsonc`): Cron `0 16 * * 4` (Thu 16:00 UTC), `POST /draft`, Durable Object SQLite `KitDraftState` (`migrations: v1`), service binding `HQ_SITE -> beunconventionalhq`.
  4. `markdown-for-agents` (`markdown-for-agents-worker/wrangler.toml`): Zone route `beunconventionalhq.com/*` (`zone_name: beunconventionalhq.com`).
  *(Note: Substack relay `andrew-substack-relay.heythisisandrewb.workers.dev` is also deployed via `deploy-substack-relay.yml`.)*
- **Cloudflare KV Namespaces (2):**
  - `SESSION`: `c50225e13ddf4dbbaa6711c7b275bc21`
  - `KV`: `39a5bcb599264b7b8cfffcd6c867bf16` (stores newsletter subscriber emails & `hq_topics` preferences)
- **Cloudflare Rate Limiting Binding:** `FORM_RATE_LIMITER` (`namespace_id: 4101`, `limit: 5`, `period: 60`).
- **Cloudflare Zone / Dashboard Settings (`beunconventionalhq.com`):**
  - DNS records for `beunconventionalhq.com` & `markdown-for-agents` route.
  - **Managed `robots.txt`** Content-Signals injection (`# BEGIN Cloudflare Managed content`).
  - **Bot Fight Mode / JavaScript Detections** (`PERF-002`: confirm disabled on static HTML while keeping Turnstile & API WAF rules).
  - **Google Tag Gateway** (`/nlsh/*` rewrite, `QA-001`: verify dashboard provisioning; keep `/nlsh/*` excluded in `public/_routes.json`).
  - **Workers Builds** auto-deploy setting (must stay **OFF** per `deploy.yml:48`).

### 6.2 Secrets (Names & Bindings Only)
- **GitHub Actions Secrets (`HeyThisIsAndrew/BeUnconventionalHQ` -> target monorepo):**
  `CLOUDFLARE_API_TOKEN`, `WEBSUB_SECRET`, `RESEND_API_KEY`, `KIT_API_KEY`, `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`, `META_ACCESS_TOKEN`, `RAPIDAPI_KEY`, `SANITY_WRITE_TOKEN`, `GOOGLE_INDEXING_CREDENTIALS`, `BLUESKY_IDENTIFIER`, `BLUESKY_APP_PASSWORD`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`, `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`, `IG_USER_ID`, `IG_ACCESS_TOKEN`, `BUFFER_API_KEY`.
- **Worker Runtime Secrets (on Cloudflare Workers):**
  - `beunconventionalhq`: `TURNSTILE_SECRET_KEY`, `TURNSTILE_COOKIE_SECRET`, `NEWSLETTER_LINK_SECRET`, `RESEND_API_KEY`, `WEBSUB_SECRET`, `KIT_API_KEY`.
  - `hq-social-blast`: `WEBSUB_SECRET`, `RESEND_API_KEY`, `BLUESKY_IDENTIFIER`, `BLUESKY_APP_PASSWORD`, `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN`, `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`, `IG_USER_ID`, `IG_ACCESS_TOKEN`, `BUFFER_API_KEY`.
  - `hq-dispatch-kit`: `KIT_API_KEY`, `WEBSUB_SECRET`, `RESEND_API_KEY`.

### 6.3 External SaaS State, Leases & Dedup History
- **Cloudflare Turnstile:** Invisible widget site key `0x4AAAAAAElijhmIA5xTA1CM` (`wrangler.jsonc:64`).
- **Sanity CMS:** Project `38nhxsib`, dataset `production` (dev-only Studio + `sync-media-kit` write token).
- **Kit (ConvertKit):** Form ID `9953749` (`KIT_SYNC_SIGNUPS: "true"`), Email Template `5554176`, Custom Field `hq_topics`, broadcast draft history.
- **Buffer & Direct Social State:** Buffer Org `"My organization"` channels (`BUFFER_X_CHANNEL_ID: 6b10cbf28541f09ecb27caac`, `BUFFER_SUBSTACK_CHANNEL_ID: 6b10ccf88541f09ecb27d0b4`, `BUFFER_LINKEDIN_CHANNEL_ID: 6b10cd1f8541f09ecb27d18f`); Bluesky (`bsky.social`), Meta Graph API `v24.0` (Threads daily token refresh in `BlastState` DO, FB Page, IG Business); `BlastState` SQLite dedup history (never rename or drop).
- **YouTube WebSub Lease:** PubSubHubbub subscription renewed every 3 days via `renew-websub.yml` (`https://beunconventionalhq.com/api/youtube-webhook` + `WEBSUB_SECRET`).
- **Google Indexing API, Letterboxd & Analytics:** Service account `GOOGLE_INDEXING_CREDENTIALS`; Letterboxd RSS/sync (`sync:letterboxd`); GTM container `GTM-PDDF3D6K` (GA4 `G-FWG8KL9Z5M`, Meta Pixel, TikTok Pixel, Microsoft Clarity) + Cloudflare Web Analytics.

---

## 7. Production Ownership Cutover & Rollback Plan

> [!IMPORTANT]
> **Hard Deploy Guardrail:** Keep `NEVER_DEPLOY = new Set(['be-unconventional-hq'])` in `scripts/cloudflare.mjs:56`, `AGENTS.md` scope boundary, and `sites/be-unconventional-hq/workflows-parked/` **strictly active** until all 5 remaining Milestone 0 exit gates pass AND Andrew Baxter grants explicit cutover approval.

### Phase A: Pre-Cutover Preparation (Zero Production Impact)
1. **Sync Monorepo `main` & Close Milestone 0:** Reconcile `hey-this-is-andrew` local `main` (`7f9b591`) with `origin/main` (`32671c8`), resolve `BeUnconventionalHQ` `feat/newsletter-banner` WIP, and confirm clean Milestone 0 `origin/main` (`>= 30bf5551`) live on `beunconventionalhq.com`.
2. **Provision Monorepo Secrets & Workflows:** Add all 22+ HQ secrets (namespaced where shared) to `HeyThisIsAndrew/hey-this-is-andrew` Actions secrets. Author `.github/workflows/hq-*.yml` using `pnpm@10.18.3`, Node `22.23.4`, `sites/be-unconventional-hq/` path filters, and an `HQ_MONOREPO_ACTIVE == 'true'` repo variable gate.
3. **Controlled Import (Strategy 3):** Briefly pause `BeUnconventionalHQ` syncs, remove stale `sites/be-unconventional-hq/{package-lock.json,workflows-parked,node_modules}`, import `BeUnconventionalHQ` + `social-blast-worker/` + `dispatch-kit-worker/` + `PROVENANCE.json`, wire root `pnpm-lock.yaml` & `.gitattributes` `merge-sync-json` driver, and verify `pnpm --filter beunconventionalhq` (`astro check` + `174+` tests + `build` + `8` `test:dist` suites + `e2e`) passes on a monorepo PR.

### Phase B: Atomic Production Cutover Window (Explicit Owner Approval Required)
1. **Freeze Standalone Authority:** Disable all `.github/workflows/*.yml` triggers in `HeyThisIsAndrew/BeUnconventionalHQ` so two repositories never race on Cloudflare Workers or `src/data/*.json` pushes.
2. **Flip Monorepo Authority:** Merge dedicated cutover PR on `hey-this-is-andrew` `main`:
   - Remove `'be-unconventional-hq'` from `NEVER_DEPLOY` in `scripts/cloudflare.mjs:56`.
   - Enable `HQ_MONOREPO_ACTIVE = 'true'` in `.github/workflows/hq-*.yml`.
   - Update `AGENTS.md`, `ARCHITECTURE.md`, and `CLOUDFLARE.md` to declare `sites/be-unconventional-hq/` authoritative.
3. **Execute & Verify Deploys:**
   - Run `hq-deploy.yml`, `hq-deploy-social-blast.yml`, and `hq-deploy-dispatch-kit.yml` from `hey-this-is-andrew`.
   - Verify `https://beunconventionalhq.heythisisandrewb.workers.dev/` and `https://beunconventionalhq.com/` serve the monorepo `main` `<meta name="build-sha">` and today's `<meta name="build-date-la">`.
   - Verify all bindings (`KV`, `SESSION`, `FORM_RATE_LIMITER`, `HQ_SITE`, `BlastState`, `KitDraftState`) remain attached to existing namespaces/DOs with zero lost dedup state.
   - Run dry-run checks on `hq-sync-youtube.yml`, `hq-sync-articles.yml`, `hq-sync-instagram.yml`, `POST /blast {"inspect":true}`, and `POST /draft {"dryRun":true}`.
4. **Archive Standalone Repo:** Mark `HeyThisIsAndrew/BeUnconventionalHQ` GitHub repository **Archived (Read-Only)** after 7 consecutive days of clean monorepo cron/sync/deploy runs.

### Phase C: Emergency Rollback Plan (< 5 Minutes)
If cutover introduces any regression in production rendering, Worker bindings, social blast dedup, Kit drafts, or sync pipelines:
1. **Halt Monorepo Deploys Immediately:** Set `HQ_MONOREPO_ACTIVE = 'false'` (or disable `hq-*.yml` workflows in GitHub Actions) and restore `'be-unconventional-hq'` in `NEVER_DEPLOY` (`scripts/cloudflare.mjs`).
2. **Re-Enable Standalone Authority:** Re-enable `deploy.yml`, `deploy-social-blast.yml`, `deploy-dispatch-kit.yml`, and `sync-*.yml` in `HeyThisIsAndrew/BeUnconventionalHQ`.
3. **Restore Live Production:** Trigger `Actions -> Deploy production -> Run workflow (force: true)` in `HeyThisIsAndrew/BeUnconventionalHQ` (restores last known-good standalone `main` SHA within ~3 minutes). If needed, re-deploy `hq-social-blast` and `hq-dispatch-kit` from standalone `main` (DO SQLite state `BlastState` and `KitDraftState` persist across code rollbacks).
4. **Post-Incident Sync:** Diff any content commits landed during the window before retrying cutover.
