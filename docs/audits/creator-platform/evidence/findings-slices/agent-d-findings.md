# Agent D Findings Slice: Personal Site, Routes & Protected Design

**Audit Date:** 2026-12-23  
**Author:** Agent D (`personal-ux`)  
**ID Prefixes:** `PERSONAL-*`, `DESIGN-*`, `CAROUSEL-*`, `ELEVATOR-*`  
**Mandatory Schema:** All 17 required fields present on every finding.

---

### PERSONAL-001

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

### PERSONAL-006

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

- **ID:** PERSONAL-008
- **Priority:** P2
- **Verification Status:** Verified Live + Source + `git show 3ecd66b`
- **Evidence:**
  1. `astro.config.mjs:26` redirects `/work` -> `/#work`, which no longer exists on the homepage (`SelectedWork.astro` is not mounted in `HomeSections.astro`).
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

### PERSONAL-009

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

### PERSONAL-010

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

### DESIGN-001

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

### DESIGN-002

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

### CAROUSEL-001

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

### ELEVATOR-001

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
