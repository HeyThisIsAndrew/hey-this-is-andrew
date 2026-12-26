# Agent E Findings Slice: Brand Integrations (`YOUTUBE`, `STM`, `INSTAGRAM`, `CCC`, `HQ-XSITE`)

**Audit Date:** 2026-12-23
**Author:** Agent E (`brand-integrations`)
**Parent Spec:** [BRAND-INTEGRATIONS.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/BRAND-INTEGRATIONS.md)
**Total Findings:** 20 (all 17 required fields verified on every entry)

---

## YOUTUBE-001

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

## YOUTUBE-002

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

## YOUTUBE-003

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

## YOUTUBE-004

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

## YOUTUBE-005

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

## YOUTUBE-006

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

## STM-001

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

## STM-002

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

## STM-003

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

## STM-004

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

## INSTAGRAM-001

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

## INSTAGRAM-002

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

## INSTAGRAM-003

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

## CCC-001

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

## CCC-002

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

## CCC-003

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

## CCC-004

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

## HQ-XSITE-001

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

## HQ-XSITE-002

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

## HQ-XSITE-003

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
