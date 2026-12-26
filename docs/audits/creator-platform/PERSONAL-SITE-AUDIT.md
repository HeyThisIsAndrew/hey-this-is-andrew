# Personal Site Audit: HEY_THISISANDREW

**Audit Date:** 2026-12-23  
**Auditor:** Agent D (`personal-ux`)  
**Scope:** Production state parity (GitHub Pages vs. Cloudflare Worker vs. local/remote Git vs. unmerged branches), full route inventory (`sites/hey-this-is-andrew/src/pages/**` + live endpoints), brand positioning, copy accuracy, affiliate disclosures, and creator/business CTAs.  
**Reference Baselines:**
- Remote GitHub `main`: `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (`chore(instagram): sync latest self-hosted photos`, 2026-12-23T13:29:58Z)
- Local `origin/main` tracking ref: `32671c82849ac3b2b56b7dc5fba7d21771c431a0` (`Merge feat/venomslab-v5`, 2026-12-07T05:37:07Z)
- Local monorepo `main` (`HEAD`): `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`[ahead 6, behind 52]` vs. local `origin/main`, plus dirty `social-latest.json` and `public/social-thumbs/*`)
- Authoritative HQ reference (`BeUnconventionalHQ`, read-only): `30bf5551` (PRs #322 through #327)

---

## 1. Executive Summary

The personal site (`sites/hey-this-is-andrew/`) is currently live on **two competing public origins** simultaneously:
1. **GitHub Pages:** `https://heythisisandrew.github.io/hey-this-is-andrew/` (subpath `/hey-this-is-andrew/`, static-only, `Cache-Control: max-age=600`, no `build-sha` stamp, broken `/api/contact` returning a prerendered `application/octet-stream` error JSON).
2. **Cloudflare Worker:** `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` (root path `/`, SSR-enabled via `@astrojs/cloudflare`, `Cache-Control: public, max-age=0, must-revalidate`, stamped `<meta name="build-sha" content="ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e">`, active `/api/contact` JSON endpoint returning `"configured": true`).

Both origins currently serve the remote `main` commit `ae0a27b8` (2026-12-23), even though the `Deploy to GitHub Pages` GitHub Actions workflow has reported **overall `failure` on every recent run** because its parallel `Playwright E2E smoke` job fails on two outdated test assertions (`e2e/hero.spec.ts:29` and `e2e/build-navigation.spec.ts:74`). Meanwhile, local `main` (`7f9b5919`) has diverged from remote `main` (`[ahead 6, behind 52]` vs. `origin/main`, and 72 commits behind remote `ae0a27b8` overall) due to 6 unpushed local `social-latest.json` snapshot commits and a live local sync job updating `social-latest.json` to `2026-12-23T16:05:03Z` while production remains frozen on a `2026-12-01T15:54:45Z` `social-latest.json` snapshot (22 days stale).

Key route and brand gaps identified in this audit:
- **Split canonical indexing:** Both `github.io/hey-this-is-andrew/` and `workers.dev/` serve `Allow: /` in `robots.txt` and self-referencing `<link rel="canonical">` URLs, splitting search authority without a custom domain.
- **Hardcoded GitHub Pages URLs leaking into Cloudflare:** `src/data/site.json` hardcodes `"url": "https://heythisisandrew.github.io/hey-this-is-andrew"`, which causes the `/links/` QR code dialog (`PERSONAL_BRAND.linksUrl`) on Cloudflare to encode the GitHub Pages URL instead of the active origin.
- **Stale cross-site and internal links:** `/brands/be-unconventional-hq/` still links to `https://beunconventionalhq.com/collaborations` (which now `301` redirects to `/press` after HQ PR #322/#324); `/work` redirects to `/#work` (dead anchor, no `#work` section exists on the homepage); `/goals` double-hops via `/build/#goals` -> `/writing/#goals`; `/sitemap/` omits `/writing/` and `/work-with-me/` while still listing `/build/`; `/press/` emits a relative canonical URL (`/about/#press`) and lacks `noindex`.
- **Stale privacy policy vs. live API:** `/privacy/` claims the site is strictly static and emails only open the visitor's mail client ("Nothing is stored on a server in between", "Last updated: September 2026"), contradicting the live server-side `/api/contact` Resend integration on Cloudflare.
- **Unmerged feature work:** `origin/fix/search-brands-gear-deeplinks-dec01` (`3ecd66b`) fixes missing brand pages and product deep-linking in `/api/search.json`, and remains unmerged.
- **Missing YouTube CTA on homepage hero & stale social snapshot:** The homepage hero displays `Brands` and `Work With Me` CTAs with no direct `@HeyThisIsAndrew` YouTube Watch/Subscribe path, and the live `social-latest.json` snapshot feeding Press Kit stats is 22 days behind local data.

---

## 2. Production State Comparison

### 2.1 Environment & Branch Matrix (Verified 2026-12-23)

| Dimension | Live GitHub Pages | Live Cloudflare Worker | Remote GitHub `main` | Local Monorepo `main` + Dirty Tree |
| :--- | :--- | :--- | :--- | :--- |
| **URL / Ref** | `https://heythisisandrew.github.io/hey-this-is-andrew/` | `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` | `origin` GitHub `refs/heads/main` (`ae0a27b8`) | Local `main` (`7f9b5919`) + dirty `social-latest.json` & `social-thumbs/*` |
| **Exact Build SHA** | `<meta name="build-sha">` **absent** (`deploy.yml` omits `PUBLIC_BUILD_SHA`); `Last-Modified: Wed, 23 Dec 2026 18:02:38 GMT` matches `ae0a27b8` | `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (present on all `BaseLayout` pages) | `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e` (2026-12-23T13:29:58Z) | `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`[ahead 6, behind 52]` vs local `origin/main` `32671c82`) |
| **Base Path** | `/hey-this-is-andrew/` | `/` | Dual-mode via `astro.config.mjs` (`BASE_PATH` / `CF_WORKERS=1`) | Dual-mode via `astro.config.mjs` |
| **Astro Output Mode** | `static` (no adapter) | SSR + Static Assets (`@astrojs/cloudflare` v14.3.4, `CF_WORKERS=1`) | Both supported | Both supported |
| **`/api/contact` GET** | `200 OK`, `Content-Type: application/octet-stream`, body: `{"error":"not_configured","configured":false,"message":"Contact API endpoint is awaiting RESEND_API_KEY secret."}` | `200 OK`, `Content-Type: application/json`, body: `{"status":"ok","configured":true,"message":"Contact API endpoint is configured and active."}` | `route.prerender = !isCloudflare` (`astro.config.mjs:65`) | Same |
| **`/api/youtube-webhook` GET** | `200 OK`, `Content-Type: application/octet-stream` (prerendered static file) | `200 OK`, `Content-Type: text/plain`, body: `OK` | `route.prerender = !isCloudflare` | Same |
| **Cache Headers (HTML)** | `Cache-Control: max-age=600` (Fastly/GitHub CDN) | `Cache-Control: public, max-age=0, must-revalidate` (Cloudflare edge) | N/A | N/A |
| **Sub-site Previews Bundled** | `/hey-this-is-andrew/reelay/` and `/hey-this-is-andrew/netta/` copied into `dist/` by `deploy.yml` | None (Reelay and Netta deploy to separate Workers) | Defined in `deploy.yml` vs `cloudflare.yml` | Same |
| **`robots.txt` Sitemap** | `https://heythisisandrew.github.io/hey-this-is-andrew/sitemap-index.xml` | `https://hey-this-is-andrew.heythisisandrewb.workers.dev/sitemap.xml` & `sitemap-index.xml` | Rewritten by `astro:build:done` hook when `isCloudflare` | Same |
| **`social-latest.json` Sync** | `2026-12-01T15:54:45Z` (22 days stale; IG `1007`, YT `411`, FB `34`) | `2026-12-01T15:54:45Z` (22 days stale) | `2026-12-01T15:54:45Z` | Committed `2026-12-12T15:23:07Z`; **Dirty working tree `2026-12-23T16:05:03Z`** (IG `1005`, YT `411`, FB `37`, 8 deleted / 8 new `social-thumbs/*.jpg`) |
| **`videos.json` Sync** | Newest: `ZAHS9X72oUQ` (`2026-12-14T16:11:06+00:00`) | Newest: `ZAHS9X72oUQ` (`2026-12-14T16:11:06+00:00`) | Synced by `sync-youtube.yml` (`b8e92ed4`, 2026-12-16) | Stale local copy: newest `0LxIkwrVjOI` (`2026-12-01T16:00:28+00:00`, 17 items) |
| **`articles.json` Sync** | Newest: `how-my-ugc-journey-is-going-and-how` (`2026-12-10T16:54:12.961Z`) | Newest: `how-my-ugc-journey-is-going-and-how` (`2026-12-10T16:54:12.961Z`) | Synced by `sync-substack.yml` (`2b5add70`, 2026-12-11) | Stale local copy: 5 items, newest `2026-09-01T02:04:04.863Z` |
| **`instagram-feed.json` Sync** | Synced daily through `2026-12-23T13:29:58Z` (`ae0a27b8`) | Synced daily through `2026-12-23T13:29:58Z` (`ae0a27b8`) | Automated `chore(instagram)` commits daily | Stale local copy: 26 items (last updated Dec 8) |

### 2.2 GitHub Actions Run History (`gh run list -R HeyThisIsAndrew/hey-this-is-andrew --limit 20`)

Observed on 2026-12-23 (runs `51222645748` through `51401265903`):

| Workflow | Trigger Event | Recent Conclusion | Head SHA | Notes / Root Cause |
| :--- | :--- | :--- | :--- | :--- |
| `Deploy to Cloudflare` (`cloudflare.yml`) | `workflow_run` (after YouTube, Substack, Instagram syncs) | **100% `success`** (e.g., `51401265903`, `51377698982`, `51344234054`) | `ae0a27b8` | Verifies `<meta name="build-sha">` live on `workers.dev`; skips cleanly when SHA matches. |
| `Deploy to GitHub Pages` (`deploy.yml`) | `workflow_run` (after YouTube, Substack, Instagram syncs) | **100% `failure`** (e.g., `51401265882`, `51377698624`, `51344233896`) | `ae0a27b8` | **Deceptive failure:** `Build site` = `success`, `Deploy to GitHub Pages` = `success`, `Playwright E2E smoke` = `failure` (runs in parallel, does not block deploy). |
| `Sync Substack articles` (`sync-substack.yml`) | `schedule` | `success` (e.g., `51401057454`, `51310491974`) | `ae0a27b8` | Syncs Coffee Talk Substack posts and triggers `workflow_run` deploys. |
| `Sync YouTube videos` (`sync-youtube.yml`) | `schedule` | `success` (e.g., `51377606245`, `51282252500`) | `ae0a27b8` | Runs on schedule; last commit `b8e92ed4` on 2026-12-16. |
| `Sync Instagram Media` (`sync-instagram.yml`) | `schedule` | `success` (e.g., `51344129241`) | `7a290965` -> `ae0a27b8` | Pushes daily `chore(instagram)` commits updating signed CDN metadata in `instagram-feed.json`. |

**Exact Root Cause of `Playwright E2E smoke` Failures in `deploy.yml` (verified from run logs):**
1. **`e2e/hero.spec.ts:29` (desktop & mobile):** Asserts `await expect(post).toHaveAttribute('href', /^https?:\/\//)` on every hero SpotlightBar post slide. After Coffee Talk Substack articles moved to hosted local reader pages (`/hey-this-is-andrew/writing/how-my-ugc-journey-is-going-and-how/`), `articleHref()` returns a site-relative URL, causing an immediate test failure.
2. **`e2e/build-navigation.spec.ts:74` (desktop & mobile):** Hard-codes `await expect(page.locator('#articles .writing-card-link')).toHaveCount(1)`. When the 6th Substack article synced on 2026-12-10, `MagazineSpread` took 4 articles and `remainingArticles` increased from 1 to 2, breaking the hard-coded count assertion.

### 2.3 Unmerged Branches Touching `sites/hey-this-is-andrew/`

Inspected strictly read-only via `git log` and `git show --stat`:

| Branch | Head Commit & Date | Commits Ahead of `origin/main` | Undeployed Features / Disposition Recommendation |
| :--- | :--- | :--- | :--- |
| `origin/fix/search-brands-gear-deeplinks-dec01` | `3ecd66b` (2026-12-01) | 1 | **High value: cherry-pick/merge in Phase 3.** Indexes BE Unconventional HQ (`/brands/be-unconventional-hq/`) and Capture Create Caffeinate (`/ccc/`) in `/api/search.json`, keeps Sip the Magic unlisted, adds tags, and deep-links gear search results directly to `/gear/#gear-item-<slug>` with `history.replaceState` support in `GearGrid.astro` and `BaseLayout.astro`. |
| `cloudflare-ready` (`origin/cloudflare-ready`) | `e75d286` (2026-11-15) | 1 | **Mostly superseded, do NOT blind-merge.** Its Cloudflare adapter, `/api/contact`, `wrangler.jsonc`, and `sitemap.xml` are already on `main`. Contains a standalone `/contact/` page (`src/pages/contact.astro`, 453 lines) and older `events.json`/`hq-events.ts` edits that predate the current `/work-with-me/` and `/about/#press` structure. Archive/delete after confirming no need for `/contact/`. |
| `gear-photos` / `gear-photos-2` | `4dbe4df` (2026-11-05), `086b4d0` (2026-11-06) | 1 each | **Historical / superseded.** Verified product photos and `SOURCES.md` / `SOURCES-2.md` from Nov 5-6; `src/data/gear-photo-sources.md` and `public/gear/*` are already populated on `main`. Verify any missing binary files before retiring branches. |
| Local `main` (`7f9b5919`) | `7f9b5919` (2026-12-11) + dirty tree (2026-12-23) | 6 commits (`chore(htia): update social-latest snapshot`) | **Diverged local automation.** A local job updates `social-latest.json` and `public/social-thumbs/*` without pushing because local `main` is behind remote `main` (`ae0a27b8`). Reconcile via rebase/merge onto remote `main` (after Phase 1+2 audit) or move `social-latest.json` updates into a GitHub Actions workflow so production never drifts 22 days behind. |

### 2.4 Canonical URL & GitHub Pages -> Cloudflare Migration Strategy

**Current Defect:** Both `https://heythisisandrew.github.io/hey-this-is-andrew/` and `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` are publicly crawlable (`robots.txt` allows `/`), serve self-referencing `<link rel="canonical">` tags pointing to their own origin, and publish independent XML sitemaps. Meanwhile, GitHub Pages cannot execute `/api/contact` or `/api/youtube-webhook`, and still bundles `/reelay/` and `/netta/` previews under `/hey-this-is-andrew/`.

**Recommended Strategy:**
1. **Designate Cloudflare Workers as the sole production host** (required for `/api/contact` Resend SSR, `/api/youtube-webhook` WebSub verification/dispatch, clean root `/` paths, `auto-trailing-slash`, `build-sha` verification, and PR preview URLs).
2. **Choose and lock a single canonical domain (Owner Input Required):**
   - **Option A (Recommended):** Attach Andrew's custom apex domain (e.g., `https://heythisisandrew.com`, once confirmed/purchased) to the `hey-this-is-andrew` Cloudflare Worker via `"siteUrl"` in `sites/hey-this-is-andrew/package.json` (`cloudflare` block) and Cloudflare Dashboard Custom Domains. Also verify the same domain in Resend so `RESEND_FROM_EMAIL` can deliver CCC inquiries to `capturecreatecaffeinate@gmail.com` (eliminating the `onboarding@resend.dev` restriction documented in `CLOUDFLARE.md:173-175`).
   - **Option B (Interim until custom domain is ready):** Make `https://hey-this-is-andrew.heythisisandrewb.workers.dev` the canonical origin, update `src/data/site.json` (`url`) to read from `Astro.site` rather than hardcoding `github.io`, and stamp `noindex, nofollow` + cross-domain `<link rel="canonical">` pointing to Cloudflare on GitHub Pages (or deploy a lightweight redirect stub on GitHub Pages).
3. **Retire GitHub Pages safely in 3 steps:**
   - **Step 1 (Immediate):** Fix `deploy.yml` (`PUBLIC_BUILD_SHA: ${{ github.sha }}`) and fix the two failing E2E tests (`e2e/hero.spec.ts` and `e2e/build-navigation.spec.ts`) so CI signal is trustworthy again.
   - **Step 2 (Cutover):** Once custom domain DNS + SSL + Resend verified domain are live on Cloudflare, replace the GitHub Pages deployment with a static HTML redirect page (`<meta http-equiv="refresh">` + canonical + JS redirect preserving path/hash) pointing to the canonical Cloudflare domain, OR add `<meta name="robots" content="noindex, follow">` + cross-origin canonicals pointing to the Cloudflare domain for a 60-day transition window before disabling GitHub Pages.
   - **Step 3 (Decouple sub-sites):** Stop copying `sites/reelay/dist` and `sites/netta-henna-and-feathered-soul/dist` under `/hey-this-is-andrew/`; both already have dedicated Cloudflare Workers (`reelay.heythisisandrewb.workers.dev` and `netta-henna-and-feathered-soul.heythisisandrewb.workers.dev`).

---

## 3. Comprehensive Route & Endpoint Inventory

Every route under `sites/hey-this-is-andrew/src/pages/**`, `astro.config.mjs` redirects, and live endpoints was audited against `ARCHITECTURE.md` rules (in-place expansion vs. standalone routes) and verified live via HTTP GET on 2026-12-23.

### 3.1 Primary & Dynamic Routes (`src/pages/**`)

| Route | Source File | Live Status (CF / GH) | Indexing & Sitemap | Purpose & Architecture Classification | Findings & Gaps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `src/pages/index.astro` | 200 / 200 | Indexed, in XML sitemap | Homepage hub: `HeroStatement` (`SpotlightBar`) -> `BrandsSection` (`BrandAccordion`) -> `KitSection` (`GearCarousel`) -> `WorkWithAndrew` (3 pillar `FlipCard`s + inline `PhotoElevator`) -> `NewsletterSection` | Full-viewport hero pushes `BrandAccordion` panels completely below the fold (`heroH = 816px`, `directoryTop = 886px` leaving only `14px` of top padding above the `900px` desktop fold; `heroH = 751px`, `directoryTop = 829px` on `390x844` mobile). No direct YouTube Watch/Subscribe CTA in hero. `HeroStatement` lead meta reads `"Creator, Photographer, Coffee Drinker. Building in Public."` while omitting a concise intro and creator positioning above the CTA buttons. |
| `/brands/` | `src/pages/brands/index.astro` | 200 / 200 | Indexed, in XML sitemap | Full-viewport 3-card brand deck (3-column grid on desktop >=1024px, swipeable stacked deck on mobile) | Clean visual hub. Loads extra Google Fonts (`Cinzel`, `Syncopate`) directly inside `<body>` instead of `<head>` (lines 18-30 of `brands/index.astro`). Sip the Magic card is non-clickable (`Coming Soon`, `<article>`). Reelay is not represented here (appropriate if Reelay stays a separate product/tool, but hub positioning should clarify how Reelay fits under "Build in Public" rather than a media brand). |
| `/brands/be-unconventional-hq/` | `src/pages/brands/be-unconventional-hq.astro` | 200 / 200 | Indexed, in XML sitemap | Dedicated BE Unconventional HQ showcase linking out to `beunconventionalhq.com` | **Stale outbound URL (PERSONAL-004):** Line 22 hardcodes `https://beunconventionalhq.com/collaborations` for the Press button in the closer section; live HQ (`30bf5551`) now `301` redirects `/collaborations` -> `/press`. Also line 24 points HQ's Substack flip-card to `https://thisiscoffeetalk.substack.com/` (Andrew's personal Coffee Talk Substack, creating brand-identity bleed with HQ). |
| `/ccc/` | `src/pages/ccc.astro` | 200 / 200 | Indexed, in XML sitemap | Dedicated Capture Create Caffeinate hospitality photo/video sales & portfolio page + `CccInquiryModal` | Strong, well-structured commercial page with distinct gold/serif identity (`Cinzel`, `Bodoni Moda`, `Newsreader`). **Gaps:** `CCC_REEL_URL` in `src/data/ccc.ts:33` is empty (`''`), hiding the video reel link; `/api/contact` on Cloudflare cannot deliver to `capturecreatecaffeinate@gmail.com` until a custom sending domain is verified in Resend (`CLOUDFLARE.md:173-175`), causing silent fallback to `mailto:`. |
| `/brands/sip-the-magic/` | `src/pages/brands/sip-the-magic.astro` | 200 / 200 | **`noindex, nofollow`**, excluded from XML sitemap & nav | Unlisted dev preview page for Sip the Magic (`PhotoElevator` + Guide placeholders + YouTube + Socials/Contact) | **Asset gap:** Expects 4 photos in `src/assets/sip-the-magic/`, which does not exist in the repo. Renders `"Hero photo pending: src/assets/sip-the-magic/king-arthur-carrousel.jpg"` and `PhotoElevator` empty state (`"The photographs could not be loaded right now"`). Hardcodes `@sipthemagic` social URLs and `SipTheMagic@gmail.com`: confirm handle/email ownership with Andrew before publishing (see Agent E `BRAND-INTEGRATIONS.md`). |
| `/sip-the-magic/` | *(none)* | **404 / 404** | N/A | **Intentional 404**: Sip the Magic lives under `/brands/sip-the-magic/` (matching `/brands/be-unconventional-hq/`). | Documented distinction: not a broken route, though a future redirect from `/sip-the-magic/` -> `/brands/sip-the-magic/` may be helpful once launched publicly. |
| `/build/` | `src/pages/build.astro` | 200 / 200 (stub) | `noindex`, meta-refresh to `/writing/#goals` | Legacy redirect stub after Build in Public merged into `/writing/` | Functional stub with absolute canonical `.../writing/#goals` and `noindex`. However, `src/pages/sitemap.astro:12` still lists `/build/` instead of `/writing/`, and `src/pages/api/search.json.ts:43` still indexes goal links as `/build/#<id>` instead of `/writing/#<id>`. |
| `/projects/` | *(none)* | **404 / 404** | N/A | **Intentional 404 per `ARCHITECTURE.md`**: projects were designed as inline rows (`SelectedWork.astro`, `#work`), not a standalone archive page. | **Orphaned artifacts:** `src/data/projects.json` is empty `[]` (emitting 4 Astro build warnings per build), `SelectedWork.astro` is unused on `HomeSections.astro`, and `/work` in `astro.config.mjs:26` redirects to `/#work` which no longer exists on the homepage. |
| `/latest/` | `src/pages/latest.astro` | 200 / 200 | Indexed, in XML sitemap | Unified chronological network feed (YouTube, Coffee Talk, BE HQ RSS) with `FilterTabs` (Video / Writing) and `AccordionRow` archive | **Discoverability gap:** Removed from top `NAV_LINKS` and `FOOTER_EXPLORE`; only reachable via `/links/` ("More posts") and `/sitemap/`. FilterTabs only exposes `Video` and `Writing` (good since `projects` is empty). |
| `/writing/` | `src/pages/writing/index.astro` | 200 / 200 | Indexed, in XML sitemap | "Build in Public" primary nav destination: `MagazineSpread` (top 4 Coffee Talk posts) + `GoalsSection` (4 modal goal groups) + remaining article cards + Substack CTAs | **Nav/Page title mismatch:** Nav label is `Build in Public`, `<h1>` is `Build in Public`, `<title>` is `Writing · HEY_THISISANDREW`. Omitted from human `/sitemap/`. Goals modal contains stale Nov 24 follower counts and `"Live on GitHub Pages"` under `Landing Page v1` (`goals.json:36,97`). |
| `/writing/[slug]/` | `src/pages/writing/[slug].astro` | 200 / 200 (5 local, 6+ remote) | Indexed, in XML sitemap, `BlogPosting` JSON-LD | Hosted local reader pages for Coffee Talk Substack articles using `@andrew/ui` `ArticleReader` | Clean local reading experience with `isBasedOn` attribution to Substack, local WebP renditions, and em-dash sanitization. Local repo (`7f9b5919`) only has 5 articles (through Sept 1, 2026) while remote `ae0a27b8` includes Dec 10 `how-my-ugc-journey-is-going-and-how`. |
| `/about/` | `src/pages/about.astro` | 200 / 200 | Indexed, in XML sitemap | Scott Galloway `QuoteBand` + `AboutSection` (`#story`) + `StorefrontCTA` ("Referrals & Kit") + `PressSection` (`#press`, `#contact`) | **Press metrics drift:** `PressSection.astro` overlays `social-latest.json` onto `press.json` (`378` YT / `992` IG fallback); because remote `social-latest.json` is frozen at Dec 1, live Press Kit shows stale counts (`411` / `1,007`) and omits Newsletter / Monthly Reach rows (good: hides unconfirmed metrics rather than inventing them). **Affiliate disclosure gap on `/about/`:** `StorefrontCTA` renders the rotating referral banner on `/about/` (Mint Mobile, inKind, Fetch, Instacart, Rakuten, Amazon Storefront), and the `REFERRAL_DISCLOSURE` text only appears *inside* the `"All referrals"` modal (`StorefrontCTA.astro:128`), NOT visibly next to the rotating banner on `/about/`! |
| `/gear/` | `src/pages/gear.astro` | 200 / 200 | Indexed, in XML sitemap | Full equipment inventory (`GearGrid`: 8 categories, 62 items / 59 linked) + 3 Amazon collection tiles + `StorefrontCTA` + affiliate disclosures | Excellent FTC disclosure coverage (top `data-affiliate-disclosure`, per-item disclosure in `GearGrid`, bottom `aside.gear-bottom-disclosure` covering Amazon + Viltrox). Minor: `GearCarousel.astro:3` doc comment says "seven gear sections" while `gear.json` has 8 categories (added `gaming`). |
| `/kit/` | `src/pages/kit.astro` | 200 / 200 | **`noindex, nofollow`**, excluded from XML sitemap | Internal showroom for `@andrew/ui` components (`BrandAccordion`, `ExpandSection`, `FilterTabs`, `NewTag`, `QuoteBand`, `SectionHeader`, `ViewAllLink`, `PhotoElevator`) | Properly `noindex` and excluded from sitemap. Contains placeholder `"Clients change..."` developer/agency copy (`kit.astro:73-127`): fine for internal dev showroom, should remain unlisted/unlinked from public nav. |
| `/press/` | `src/pages/press.astro` | 200 / 200 (stub) | Excluded from XML sitemap; **missing `noindex`** | Legacy redirect stub to `/about/#press` | **SEO bug (PERSONAL-006):** Line 13 outputs a relative canonical (`<link rel="canonical" href="/about/#press" />` on CF, `/hey-this-is-andrew/about/#press` on GH Pages) instead of an absolute `https://` URL, and lacks `<meta name="robots" content="noindex" />`. |
| `/work-with-me/` | `src/pages/work-with-me.astro` | 200 / 200 | Indexed, in XML sitemap | 5 creative services (`FlipCard`s) + 3 website build tiers (`Landing Page`, `Full Site Build`, `Full Infrastructure Build`) + Get Started intake + Terms + 5-step process | **Inconsistent copy & missing pricing transparency:** `client-work.ts` defines prices (`$1,000`, `$4,500`, `$7,000 + $900/mo`) and deposits, and `work-with-me.astro:41,63-66` intentionally strips dollar amounts from cards/retainer/wording changes to show timelines/inclusions only (verify with Andrew whether omitting prices is intentional). Mentions `"Cloudflare Pages launch"` in `client-work.ts:36,55` even though the platform now deploys to **Cloudflare Workers with Static Assets** (`CLOUDFLARE.md`). Omitted from `/sitemap/`. |
| `/links/` | `src/pages/links.astro` | 200 / 200 | Indexed, in XML sitemap | Minimal link-in-bio page (`minimal` layout, no nav/footer): avatar, wordmark button opening `QrDialog`, 7 social icons, Full Site link, 2 `LatestCard`s, Gear link, copyright + Privacy | **Hardcoded GitHub Pages QR URL (PERSONAL-003):** `QrDialog` uses `PERSONAL_BRAND.linksUrl` from `src/data/site.json` (`https://heythisisandrew.github.io/hey-this-is-andrew/links/`), so scanning the QR code on Cloudflare sends visitors back to GitHub Pages. |
| `/privacy/` | `src/pages/privacy.astro` | 200 / 200 | Indexed, in XML sitemap | Plain-language privacy policy | **Inaccurate / stale copy (PERSONAL-005):** States `"This is a static site... If you email me through a link on this site, your message opens in your own email client... Nothing is stored on a server in between"` and `"Last updated: September 2026"`. On Cloudflare, `/ccc/` submits form fields via `POST /api/contact` to the Worker, which transmits them to the Resend API (`api.resend.com`). Also `/work-with-me/` links to an external Google Form. |
| `/sitemap/` | `src/pages/sitemap.astro` | 200 / 200 | Indexed, in XML sitemap | Human-readable index of pages, brands, external channels, and machine feeds | **Stale route list (PERSONAL-007):** Omits `/writing/` and `/work-with-me/`, lists `/build/` (redirect stub) as a core page, and omits BE Unconventional HQ's external website/YouTube and Sip the Magic channels from external links. |
| `/404` (`404.html`) | `src/pages/404.astro` | 200 direct / 404 on unknown paths | Excluded from XML sitemap | Custom dark monochrome 404 page with Home and Sitemap buttons | Direct hit to `/404` returns HTTP 200 with self-referencing canonical (`/404/`); should pass `noindex={true}` to `BaseLayout` so `/404` is never indexed. |
| `/rss.xml` | `src/pages/rss.xml.ts` | 200 / 200 | Machine feed | RSS feed of Coffee Talk + BE HQ articles from `getNetworkFeed(60)` | Valid XML. Note: internal Coffee Talk links use relative paths unless `site` + `link` resolution is absolute: verify RSS readers resolve `/writing/<slug>/` cleanly against `<link>` base. |
| `/api/contact` | `src/pages/api/contact.ts` | 200 JSON (CF) / 200 octet-stream (GH) | API endpoint | `GET` health check + `POST` Resend email router (`capturecreatecaffeinate@gmail.com` for CCC, `heythisisandrewb@gmail.com` default) | Works on Cloudflare (`configured: true`), inert static file on GH Pages (`configured: false`). Lacks rate-limiting/Turnstile/honeypot (tracked in Agent G security audit) and CCC delivery is blocked until a custom Resend sending domain is verified. |
| `/api/youtube-webhook` | `src/pages/api/youtube-webhook.ts` | 200 text (CF) / 200 octet-stream (GH) | API endpoint | YouTube WebSub handshake (`GET`) and `repository_dispatch` trigger (`POST`) | Reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `getSecret` (`astro:env/server`), and `sites/hey-this-is-andrew/package.json` does not list `GITHUB_DISPATCH_TOKEN` in `cloudflare.secrets` (detailed in Agent E & Agent G). |
| `/api/search.json` | `src/pages/api/search.json.ts` | 200 / 200 | Client search index (`CommandPalette`) | JSON index of Brands overview, articles, projects (empty), goals, and gear | Missing individual brand pages (`/brands/be-unconventional-hq/`, `/ccc/`), links goals to `/build/#<id>` instead of `/writing/#<id>`, and links all gear items to generic `/gear/` instead of product hashes (already fixed on unmerged branch `origin/fix/search-brands-gear-deeplinks-dec01` `3ecd66b`). |

### 3.2 Astro Config Legacy Redirects (`sites/hey-this-is-andrew/astro.config.mjs:24-33`)

| Redirect Path | Target | Live CF Behavior | Live GH Behavior | Audit Status |
| :--- | :--- | :--- | :--- | :--- |
| `/feed` | `/latest/` | 301/302 -> `/latest/` | Static meta-refresh | OK |
| `/work` | `/#work` | Redirects to `/#work` | Static meta-refresh to `/#work` | **Broken target anchor (PERSONAL-008):** Homepage no longer has `id="work"` (`SelectedWork.astro` was removed from `HomeSections.astro`). Should redirect to `/#services` or `/work-with-me/`. |
| `/goals` | `/build/#goals` | Redirects to `/build/#goals` -> meta-refresh -> `/writing/#goals` | Double meta-refresh hop | **Double redirect chain:** Should point directly to `/writing/#goals`. |
| `/services` | `/#services` | Redirects to `/#services` | Static meta-refresh | OK (`#services` exists on homepage; also consider `/work-with-me/#services`). |
| `/now` | `/about/` | Redirects to `/about/` | Static meta-refresh | OK (note: `#now` accordion is hidden when `AboutSection` has `full={true}` on `/about/`, so `now.json` is currently not rendered anywhere on the live site!). |
| `/cafe` | `/gear/#brew` | Redirects to `/gear/#brew` | Static meta-refresh | OK (`#brew` exists in `GEAR_SECTIONS`). |
| `/brands/hey-this-is-andrew` | `/about/` | Redirects to `/about/` | Static meta-refresh | OK |
| `/brands/capture-create-caffeinate` | `/ccc/` | Redirects to `/ccc/` | Static meta-refresh | OK |

---

## 4. Brand Positioning, Voice, Metrics & Disclosure Audit

### 4.1 Multi-Brand Hub Positioning (Without Merging Identities)

The personal site's architectural strength is acting as Andrew Baxter's central hub while letting each child brand keep its own visual identity, typography, accent color, and operational lane:
- **HEY_THISISANDREW (Parent Hub):** Dark monochrome (`#0a0a0a` / `#080808` / `#f0f0f0`), sharp square geometry (`--radius: 0`), `Barlow Condensed` + `Inter` + `JetBrains Mono`. Approved PNG wordmark (`hey-thisisandrew.png`).
- **BE Unconventional HQ (`be-red` `#e60000`, `Saira Condensed`):** Independent small press for film, TV, games, and live events (`beunconventionalhq.com`). Appropriately kept distinct as an editorial outlet linking out to its canonical domain. **Minor bleed found:** `/brands/be-unconventional-hq/` links its "Substack / Written Criticism" card to `thisiscoffeetalk.substack.com` (Andrew's personal build-in-public newsletter) rather than BE HQ's own dispatch/newsletter or `/intel`.
- **Capture Create Caffeinate (`ccc-gold` `#c9a96e`, `Cinzel` / `Bodoni Moda` / `Newsreader`):** Hospitality & beverage photo/video studio (`capturecreatecaffeinate@gmail.com`). Clear commercial focus, distinct route `/ccc/`, separate inquiry modal and portfolio link.
- **Sip the Magic (`stm-cream` `#f5efe6` + `stm-gold` `#c9a96e`, `Fraunces`):** Disneyland/coffee/drinks lifestyle brand ("21+ Drink Responsibly"). Properly isolated as `Coming Soon` in `BrandAccordion` and `noindex` on `/brands/sip-the-magic/` until Andrew supplies photos and confirms Instagram credentials.
- **Reelay (`sites/reelay/`):** Mentioned in `goals.json` (`"Build the Reelay tool"`), `now.json`, and `GoalsSection.astro` (`m1`), with zero brand identity conflation. Currently lacks a clickable link to Reelay's own site/preview when appropriate, which is fine until Reelay launches publicly.

### 4.2 Voice, Stale Copy & Unverified Metrics Audit

1. **Voice & Punctuation Hygiene:** Existing visible HTML passes `audit-dist.mjs` zero-em-dash checks (U+2014 check in `audit-dist.mjs:148`). Voice is direct, grounded, first-person, and free of corporate hype.
2. **Stale / Contradictory Copy:**
   - `src/pages/privacy.astro`: Claims zero server-side form processing and `"Last updated: September 2026"` despite active Cloudflare `/api/contact` Resend API.
   - `src/data/client-work.ts`: Lists `"Cloudflare Pages launch"` instead of Cloudflare Workers with Static Assets.
   - `src/data/goals.json`: `Landing Page v1 -> Deploy` says `"Live on GitHub Pages"` (outdated once Cloudflare is canonical); `Big Goals` cites `"TikTok 2,001, Instagram 1,005, YouTube 406, Facebook 30, as of Nov 24, 2026"` while `social-latest.json` (local Dec 23) has YouTube `411`, Instagram `1,005`, Facebook `37`.
   - `src/data/now.json`: Imported by `AboutSection.astro` only when `full={false}` (homepage accordion mode), which is no longer rendered on `HomeSections.astro`. As a result, `now.json` is currently dead content on the live site.
3. **Metrics Verification (`press.json` vs. `social-latest.json`):**
   - `press.json` stores static fallbacks (`YouTube: 378`, `Instagram: 992`) and leaves `Newsletter` and `Monthly reach` without values.
   - `PressSection.astro` correctly suppresses unconfirmed metrics (`STATS.filter((s) => s.value)`) and overrides YouTube/Instagram from `social-latest.json`, preventing fabricated numbers.
   - However, because remote `social-latest.json` is 22 days stale (`2026-12-01`), live Press Kit metrics do not reflect current channel counts, and `press.json` itself should display a `"Last synced"` date or sync cleanly via CI.

### 4.3 Affiliate & Referral Disclosure Audit

| Surface | Links Present | Disclosure Status | Assessment |
| :--- | :--- | :--- | :--- |
| Homepage `#gear` (`KitSection.astro`) | `GearCarousel` -> `/gear/#...` | Visible `"As an Amazon Associate, I earn from qualifying purchases."` directly below carousel | **Pass** |
| `/gear/` (`gear.astro` + `GearGrid.astro`) | 58 Amazon links, 1 Viltrox affiliate link (`?ref=thisisviltrox`), 1 James Coffee Co. link, 3 Amazon collection tiles (`rel="noopener sponsored"`), `StorefrontCTA` referrals | Top `data-affiliate-disclosure`, per-item disclosures in `GearGrid.astro:330` (explicitly naming Viltrox), bottom `aside.gear-bottom-disclosure` | **Pass (Gold Standard)** |
| `/about/` (`about.astro` + `StorefrontCTA.astro`) | Rotating `BannerRotator` with Amazon Storefront + 5 referral links (Mint Mobile, inKind, Fetch, Instacart, Rakuten) carrying `rel="noopener noreferrer sponsored"` | **Gap (PERSONAL-009):** `REFERRAL_DISCLOSURE` is rendered ONLY inside the `<dialog>` modal when a user clicks `"All referrals"`. A visitor clicking `"Check out"` directly on the `/about/` rotating banner sees zero inline affiliate/referral disclosure! | **Fix Required (FTC compliance)** |

### 4.4 YouTube & Business CTA Audit

- **YouTube (`@HeyThisIsAndrew`) CTAs:**
  - **Homepage Hero (`HeroStatement.astro`):** Only two buttons (`Brands ↓` and `Work With Me`). **Zero direct YouTube CTA** above the fold despite YouTube being Andrew's primary personal-brand channel.
  - **Homepage SpotlightBar slides:** Mixes YouTube videos, Coffee Talk articles, and BE HQ articles into a single auto-rotating hero frame with no dedicated scannable YouTube video row or Subscribe button.
  - **Footer & `/links/`:** YouTube icon is present in `SOCIALS` (7 monochrome icons), but there is no prominent `"Watch on YouTube"` / `"Subscribe"` creator CTA on the homepage.
- **Business CTAs:**
  - `Work With Me` is well-positioned in top nav, hero secondary button, and `/about/#press`.
  - CCC commercial inquiry CTA (`Contact ->` opening `CccInquiryModal`) is prominent on `/ccc/`, and `BrandAccordion` offers `Explore` (plus `Contact` / `Portfolio` inside the expanded brand view).
  - Gap: On `/work-with-me/`, `"Sign up"` opens an external Google Form (`docs.google.com/forms/...`) and `"Wording list"` opens a Google Doc copy link: clearly labeled, though adding a direct on-site inquiry option or clarifying response expectations next to the `Email` button would reduce friction once Resend domain verification is complete.
