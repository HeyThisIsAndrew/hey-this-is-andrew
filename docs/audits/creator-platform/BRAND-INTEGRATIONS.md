# Brand Integrations Audit & Phase 3 Implementation Specification

**Audit Date:** 2026-12-23 (read-only audit, refreshed against `BeUnconventionalHQ` `30bf5551` PRs #322-#327 and `hey-this-is-andrew` `origin/main` `ae0a27b`)
**Scope:** Personal YouTube (`@HeyThisIsAndrew`), Sip the Magic (`STM`), Capture Create Caffeinate (`CCC`), Multi-Account Instagram Sync, and BE Unconventional HQ (`BEUHQ`) Cross-Site Integration.
**Author:** Agent E (`brand-integrations`)
**Evidence Artifacts:**
- [youtube-audit-evidence.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/brands/youtube-audit-evidence.md)
- [instagram-stm-ccc-evidence.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/brands/instagram-stm-ccc-evidence.md)
- [hq-cross-site-evidence.json](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/brands/hq-cross-site-evidence.json)
- [agent-e-findings.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/findings-slices/agent-e-findings.md)

---

## 1. Personal YouTube Integration (`@HeyThisIsAndrew`)

### 1.1 Current State & Root-Cause Diagnosis: Why Older Content Stays Visible

Auditing [sync-youtube.mjs](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/sites/hey-this-is-andrew/scripts/sync-youtube.mjs), [youtube-sync.test.mjs](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/sites/hey-this-is-andrew/scripts/youtube-sync.test.mjs), [latest-content.ts](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/sites/hey-this-is-andrew/src/lib/latest-content.ts), [social-latest.ts](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/sites/hey-this-is-andrew/src/lib/social-latest.ts), [youtube-webhook.ts](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts), `packages/content-pipeline/**`, and `.github/workflows/{sync-youtube,renew-websub,cloudflare,deploy}.yml` reveals **seven compounding mechanisms** that allow older or removed YouTube content to remain visible:

1. **Split YouTube Snapshot Files & Divergent Freshness (`videos.json` vs `social-latest.json`):**
   - `sites/hey-this-is-andrew/src/data/videos.json` is populated by `.github/workflows/sync-youtube.yml`. On `origin/main` (`ae0a27b`, synced at `b8e92ed` on Dec 16), `videos.json` contains `ZAHS9X72oUQ` (`2026-12-14T16:11:06+00:00`) and `NHVSl6rP8Xk` (`2026-12-04T02:03:51+00:00`). Both live Cloudflare (`ae0a27b`) and GitHub Pages serve `ZAHS9X72oUQ`.
   - Local `main` (`7f9b591`) lags behind `origin/main` and only contains `videos.json` through `0LxIkwrVjOI` (`2026-12-01`).
   - Meanwhile, `sites/hey-this-is-andrew/src/data/social-latest.json` (used by `PressSection.astro` for subscriber counts and storing `latest.youtube` + `latest.youtube_shorts`) is updated out-of-band by external commits (`chore(htia): update social-latest snapshot`) and local working-tree updates (`generated_at: 2026-12-23T16:05:03Z`). Inspection of `git diff` and the Dec 23 working file proves Instagram/Facebook counts refreshed (`followers: 1005, posts: 321`), yet `totals.youtube` (`subscribers: 411, total_views: 215207`) and `latest.youtube` (`uyTtp7sUYGU`, `2026-11-26`) + `latest.youtube_shorts` (`pwxe1oFn4vM`, `2026-11-27`) have stayed completely frozen for nearly a month.

2. **Atom-Only 15-Item Rolling Window With Zero Deleted/Private Pruning:**
   - `sync-youtube.mjs` reads only the public Atom playlist URL `https://www.youtube.com/feeds/videos.xml?playlist_id=UULFNn5badDO7pbspeS6noInCw` (`CHANNEL_ID = UCNn5badDO7pbspeS6noInCw`), which returns at most the 15 newest uploads.
   - `mergeVideos(existingVideos, newVideos)` performs a pure additive union by `id` (`map.set(v.id, ...)`). It never checks `status.privacyStatus` or prunes deleted, privated, or unlisted videos. Any removed video remains permanently in `videos.json` and continues rendering in `HeroStatement`, `SelectedWork`, and `LatestSection`.

3. **No Shorts vs Long-Form Classification Metadata (Undocumented `UULF` Reliance):**
   - `sync-youtube.mjs` depends solely on YouTube's undocumented `UULF` playlist prefix to exclude Shorts and live streams. Checking the live channel feed (`channel_id=UCNn5badDO7pbspeS6noInCw`) shows 5 recent Shorts (`LdYEVdPMa74`, `-338FyxzqmQ`, `8DXzfqyK6JE`, `w6AHIZFgu14`, `IIlvw2V3qCI`, Dec 14-16) ahead of `ZAHS9X72oUQ`. Because the script does not query YouTube Data API v3 (`videos.list` with `contentDetails.duration`, `liveStreamingDetails`, `status.privacyStatus`, `statistics.viewCount`), it cannot classify `isShort` / `isLive`, track view counts, or power a dedicated Shorts shelf (`ShortsOverlay`) alongside long-form uploads.

4. **WebSub Relay Is Misconfigured and Unauthenticated:**
   - `.github/workflows/renew-websub.yml` subscribes `https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/youtube-webhook` to `channel_id=UCNn5badDO7pbspeS6noInCw` using `hub.secret=$WEBSUB_SECRET`.
   - `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` has four defects:
     - **Zero HMAC verification:** `POST` never reads or checks `X-Hub-Signature` / `X-Hub-Signature-256` against `WEBSUB_SECRET` (unlike HQ commit `33e072e3` which enforces constant-time WebSub verification).
     - **Broken secret binding lookup:** Line 34 uses `process.env?.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` `getSecret('GITHUB_DISPATCH_TOKEN')`, and `sites/hey-this-is-andrew/package.json` `cloudflare.secrets` declares only `["RESEND_API_KEY", "RESEND_FROM_EMAIL"]`, so neither `WEBSUB_SECRET` nor `GITHUB_DISPATCH_TOKEN` is synced to the Cloudflare Worker.
     - **Unchecked dispatch & lowercase repo slug:** Line 36 posts to `https://api.github.com/repos/heythisisandrew/hey-this-is-andrew/dispatches` without verifying `res.ok`.
     - **Missing `client_payload.source` filter:** `.github/workflows/sync-youtube.yml` triggers on `repository_dispatch: types: [content-published]` without filtering `github.event.client_payload.source`, unlike HQ's `sync-youtube.yml` line 69.

5. **Thumbnail Probing Heuristic & Missing Cache-Busting Version:**
   - `sync-youtube.mjs` uses `probeThumbnailVariants` with a `content-length > 20000` byte threshold (which can falsely reject minimalist dark `maxresdefault.jpg` thumbnails under 20 KB) and only probes the 15 items in the current Atom fetch.
   - Unlike `BeUnconventionalHQ/src/lib/thumbnail-version.ts` (validated by `thumbnail-version.test.mjs`, 8/8 passing), HTIA does not record `i.ytimg.com`'s `ETag` as `thumbnailVersion` (`?v=<hex>`). When Andrew updates a video's thumbnail on YouTube, immutable CDN and browser caches continue serving the old thumbnail indefinitely.

6. **`GITHUB_TOKEN` Push Behavior & Persistent GitHub Pages E2E Failure:**
   - `sync-youtube.yml` pushes commits using `GITHUB_TOKEN`, which by GitHub Actions design does not trigger `on: push` workflows.
   - Both `.github/workflows/cloudflare.yml` and `.github/workflows/deploy.yml` correctly include `workflow_run` triggers for `Sync YouTube videos`.
   - However, `Deploy to GitHub Pages` (`deploy.yml`) fails on every `workflow_run` (verified in run `50007420726`) inside its parallel `Playwright E2E smoke` job (4 failures: `e2e/hero.spec.ts:29` asserts every hero post slide `href` matches `/^https?:\/\//`, failing on internal `/hey-this-is-andrew/writing/.../` links, plus `e2e/build-navigation.spec.ts:58`). Although the `deploy` job runs in parallel (`needs: build`), red CI runs obscure genuine deployment failures.

7. **Missing Direct-to-YouTube Cards & Subscribe CTAs on Homepage:**
   - `HomeSections.astro` renders `HeroStatement`, `BrandsSection`, `KitSection`, `WorkWithAndrew`, and `NewsletterSection` (omitting `SelectedWork` and `LatestSection`).
   - On the homepage, YouTube videos appear only inside auto-rotating `HeroStatement` slides mixed with Substack and BE Unconventional HQ items.
   - On `/latest/` and `LatestCard.astro`, video cards render a `<button data-video-player>` that opens a fullscreen `VideoPlayer.astro` embed modal rather than offering direct-to-YouTube video cards and a visible `@HeyThisIsAndrew` Subscribe CTA.

### 1.2 Comparison: `hey-this-is-andrew` vs `BeUnconventionalHQ` YouTube Pipeline

| Capability | `hey-this-is-andrew` (`7f9b591` / `ae0a27b`) | `BeUnconventionalHQ` (`30bf5551`, PRs #322-#327) | Consolidated Target (`@andrew/content-pipeline`) |
| --- | --- | --- | --- |
| Primary data source | Public Atom playlist `UULF...` (15 items max) | YouTube Data API v3 (`channels.list`, `playlistItems.list`, `videos.list`) | Shared API v3 client with graceful UULF Atom fallback when `YOUTUBE_API_KEY` is absent |
| Shorts / Live classification | Implicit via `UULF` only; no `isShort` / `isLive` / `durationSeconds` | Explicit `isShort`, `isLive`, `durationSeconds`, `shorts.ts` daily rotation (`shorts.test.mjs`, 16/16 pass), landscape `ShortsOverlay` (`666db58e`) | Explicit `contentType: 'video' \| 'short' \| 'live'`, `durationSeconds`, optional Shorts shelf + `ShortsOverlay` |
| Deleted / private pruning | None (stale IDs remain forever) | Authoritative upload ID pagination marks missing/non-public videos inactive | Full upload ID pass marks missing or non-public records `visibility: 'removed'` / prunes from public views |
| Thumbnail versioning | `HEAD` content-length > 20KB, no ETag version | `ETag` decimal -> lowercase hex `?v=<hex>` (`thumbnail-version.ts`, 8/8 pass) | Shared `fetchThumbnailVersions` + `?v=<hex>` on every `i.ytimg.com` URL |
| Concurrency & locking | `fs.writeFileSync` direct write; workflow group `content-sync-push` | `withFileLock` + atomic write + `ref: main` checkout + `--rebase --autostash` | Shared `writeSnapshotAtomic` + `withFileLock` in `@andrew/content-pipeline` |
| WebSub verification | Unverified `POST`, broken `process.env` lookup | Constant-time HMAC verification (`33e072e3`) + `WEBSUB_SECRET` + `GITHUB_DISPATCH_TOKEN` | Shared WebSub HMAC verifier using `astro:env/server` `getSecret()` + `cloudflare.secrets` declaration |
| Content labels | Ad-hoc `videoDescriptor()` in `BrandCarousel.astro` | Unified classifier `src/lib/story-type.ts` (`4a197371`) | Optional creator label classifier; personal site keeps clean `Video` / `Short` labels |

### 1.3 Phase 3 Specification: Consolidated YouTube Sync & Direct-to-YouTube UI

1. **Extract Shared YouTube Ingestion into `packages/content-pipeline/src/youtube/`:**
   - Add `client.ts` (YouTube Data API v3 uploads + `videos.list` batching in chunks of 50, plus Atom `UULF` fallback for keyless local dev), `thumbnail-version.ts` (ported from HQ's `ETag` hex `?v=<hex>`), `sync.ts` (authoritative pruning of private/deleted videos, editorial field preservation, dry-run default requiring `--execute`, atomic write via `writeSnapshotAtomic`), and CLI entry `packages/content-pipeline/bin/sync-youtube.mjs`.
   - Accept `--channel-id`, `--out`, `--include-shorts`, and optional `--totals-out` so `videos.json` becomes the single source of truth for `@HeyThisIsAndrew` videos and Shorts (eliminating YouTube staleness in `social-latest.json`).
   - Add `packages/content-pipeline/scripts/youtube-pipeline.test.mjs` covering API v3 parsing, Shorts vs long-form classification, deleted/private pruning, ETag hex versioning, dry-run guard, and Atom fallback.

2. **Harden WebSub & Deploy Workflows:**
   - Update `sites/hey-this-is-andrew/package.json` `cloudflare.secrets` to include `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` (and add both to `.github/workflows/cloudflare.yml` deploy step env).
   - Rewrite `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` to read secrets via `astro:env/server` `getSecret()`, enforce constant-time HMAC-SHA1/SHA256 verification of `X-Hub-Signature` against `WEBSUB_SECRET` (returning HTTP 401/403 on mismatch or missing signature), target `HeyThisIsAndrew/hey-this-is-andrew`, and log/return non-2xx dispatch failures.
   - Update `.github/workflows/sync-youtube.yml` to checkout `ref: main`, filter `repository_dispatch` (`github.event.client_payload.source != 'substack'`), run `pnpm --filter hey-this-is-andrew sync:youtube -- --execute`, and use `git pull --rebase --autostash`.
   - Fix `e2e/hero.spec.ts:29` to allow valid internal `/writing/` links alongside `https://` links so `deploy.yml` E2E runs green.

3. **Direct-to-YouTube Video Cards & Subscribe CTA (A2 Direction Aligned):**
   - Add a compact, monochrome **"Latest on YouTube"** tile block (`3` newest long-form videos from `videos.json`, zero duplication of `BrandAccordion`) using the shared `VideoCard` contract:
     - Each card displays a 16:9 versioned thumbnail (`?v=<hex>`), clean title, formatted publish date, and links directly to `https://www.youtube.com/watch?v=<id>` (`target="_blank" rel="noopener noreferrer"`), with an optional secondary "Watch on YouTube" indicator rather than trapping visitors in an embed modal.
     - Include a clear Subscribe CTA in the section header: `Subscribe on YouTube` linking to `https://www.youtube.com/@HeyThisIsAndrew?sub_confirmation=1`.
     - If Shorts are enabled later, reuse HQ's `ShortsOverlay` pattern (`666db58e`) for landscape and mobile portrait playback without replacing long-form direct-to-YouTube cards.
   - Proposed public copy (zero em dashes):
     - Section kicker: `YouTube`
     - Section title: `Latest from @HeyThisIsAndrew`
     - Section lede: `Creator workflow breakdowns, gear tests, and building in public.`
     - CTA label: `Subscribe on YouTube`

---

## 2. Sip the Magic (`STM`) & Isolated Multi-Account Instagram Sync

### 2.1 Audit of Existing Sip the Magic State & Unmerged/Merged Branches

- **Branch provenance:**
  - `fix/sip-the-magic-dev-nov18` (`c919c156bfdd9f67dde3952bc810b693b04c5a31`) created `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro` as an unlisted preview (`noindex={true}`, excluded from `sitemap.xml` in `astro.config.mjs`).
  - `fix/sip-the-magic-elevator-nov18` (`a0c2df91064a4fc03ea6c9ed4bedb9f799f3786e`) wired `@andrew/ui/PhotoElevator.astro` full-scale directly below the hero. Both branches are already merged into `main` (`7f9b591`), with subsequent chip-header (`cf513c8d`) and Fraunces/Barlow typography (`327bc6c5`) updates.
- **Current defects on `/brands/sip-the-magic/`:**
  1. **Zero assets committed:** `sites/hey-this-is-andrew/src/assets/sip-the-magic/` does not exist. All four expected files (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`) are missing. Consequently, the hero renders a dev badge (`Hero photo pending: src/assets/sip-the-magic/king-arthur-carrousel.jpg`) and `PhotoElevator` renders its empty fallback text.
  2. **Hidden from discovery:** `brands.json` marks `sip-the-magic` as `"comingSoon": true` with empty `"url": ""` and `"cta": ""`; `nav.ts` omits it from the Brands dropdown; `astro.config.mjs` filters `/brands/sip-the-magic` out of `sitemap.xml`.
  3. **Unverified Instagram account handle/ID:** `sip-the-magic.astro` line 87 contains a hardcoded link `https://www.instagram.com/sipthemagic/` (plus `@sipthemagic` on YouTube/TikTok and `mailto:SipTheMagic@gmail.com`). Across **every** config, workflow, script, data file, and branch in both repositories, there is **zero** `STM_INSTAGRAM_ACCESS_TOKEN`, **zero** `STM_INSTAGRAM_USER_ID`, and **zero** verification that `@sipthemagic` is an authorized Instagram Business/Creator account connected to Meta Graph API.
     > **STRICT RULE:** Do NOT guess or assume an Instagram handle or numeric account ID for automated sync. Treat `@sipthemagic` as an **unconfirmed draft link** until Andrew confirms the exact live handle, account type (Business/Creator), and Meta Graph API User ID.

### 2.2 Audit of Current Instagram Sync (`sync-instagram.mjs` & Workflows)

Comparing `hey-this-is-andrew/scripts/sync-instagram.mjs` + `.github/workflows/{sync-instagram,refresh-token}.yml` against `BeUnconventionalHQ/scripts/sync-instagram.mjs` + `instagram-local-media.test.mjs` reveals critical gaps:

1. **Single-Account Hardcoding (Zero Isolation):**
   - `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` reads only `CCC_INSTAGRAM_ACCESS_TOKEN` and `CCC_INSTAGRAM_USER_ID`, writing unconditionally to `src/data/instagram-feed.json`, `src/assets/instagram/`, and `public/reels/`.
   - `.github/workflows/sync-instagram.yml` runs only CCC.
   - `.github/workflows/refresh-token.yml` and `scripts/refresh-instagram-token.mjs` refresh only `CCC_INSTAGRAM_ACCESS_TOKEN` (required) and `HEY_INSTAGRAM_ACCESS_TOKEN` (optional). Sip the Magic has no token entry.
2. **Daily Noisy Commits from CDN URL Signature Churn:**
   - Unlike HQ's `sync-instagram.mjs` (which ignores rotating `oe=` / `oh=` CDN query signatures when deciding whether to rewrite JSON), HTIA overwrites `src/data/instagram-feed.json` on every run with freshly signed URLs. Git history on `origin/main` proves this triggers a useless `chore(instagram): sync latest self-hosted photos` commit and full Cloudflare rebuild **every single day** (`cdfdff7` Dec 18, `4a71cd9` Dec 19, `613ab4f` Dec 20, `206b905` Dec 21, `7a29096` Dec 22, `ae0a27b` Dec 23) even when zero new posts exist.
3. **Missing Production Safeguards & Tests:**
   - No `--execute` dry-run default (`sync:instagram` mutates files immediately, and `deploy.yml` runs it inline during Pages builds without committing).
   - No orphan image pruning (`pruneOrphanedMedia`) and no `--refresh-media` cover-refetch escape hatch (needed when a Reel cover is updated after publish).
   - Carousel albums (`CAROUSEL_ALBUM`) collapse to only `primary.id` and `primary.media_url`, discarding sibling carousel slides and losing the parent post ID.
   - Zero unit tests in `hey-this-is-andrew` for Instagram sync (compared to HQ's 15-test `instagram-local-media.test.mjs`).

### 2.3 Complete Claude Implementation Specification for Sip the Magic

#### A. Account Isolation Contract (Strict CCC vs STM Separation)

Refactor `sites/hey-this-is-andrew/scripts/sync-instagram.mjs` (or extract to `packages/content-pipeline/src/instagram/sync.ts`) into a **profile-parameterized CLI** invoked with `--profile <ccc|stm>` (and dry-run by default; `--execute` required to write):

| Isolation Dimension | Capture Create Caffeinate (`--profile ccc`) | Sip the Magic (`--profile stm`) |
| --- | --- | --- |
| Access Token Secret | `CCC_INSTAGRAM_ACCESS_TOKEN` | `STM_INSTAGRAM_ACCESS_TOKEN` |
| Account ID Secret / Var | `CCC_INSTAGRAM_USER_ID` (optional `me` fallback) | `STM_INSTAGRAM_USER_ID` (required once verified; never falls back to CCC) |
| Feed Snapshot JSON | `sites/hey-this-is-andrew/src/data/instagram-feed.json` | `sites/hey-this-is-andrew/src/data/stm-instagram-feed.json` |
| Self-Hosted Image Dir | `sites/hey-this-is-andrew/src/assets/instagram/` | `sites/hey-this-is-andrew/src/assets/stm-instagram/` |
| Self-Hosted Reel Dir | `sites/hey-this-is-andrew/public/reels/` | `sites/hey-this-is-andrew/public/stm-reels/` |
| Curated Fallback Dir | `sites/hey-this-is-andrew/src/assets/ccc/` | `sites/hey-this-is-andrew/src/assets/sip-the-magic/` |
| Todo / Alert Manifest | `sites/hey-this-is-andrew/src/data/instagram-media-todo.md` | `sites/hey-this-is-andrew/src/data/stm-instagram-media-todo.md` |
| Loader Module | `sites/hey-this-is-andrew/src/lib/instagram.ts` | `sites/hey-this-is-andrew/src/lib/stm-instagram.ts` |
| Guard Assertion | Assert `profile.tokenEnv !== 'STM_INSTAGRAM_ACCESS_TOKEN'` and `outDir` under `assets/instagram` | Assert `profile.tokenEnv !== 'CCC_INSTAGRAM_ACCESS_TOKEN'`, `outDir` under `assets/stm-instagram`, and cross-brand ID collision test passes |

- **Zero cross-contamination rule:** If `STM_INSTAGRAM_ACCESS_TOKEN` is unset, `--profile stm` logs a clean skip and exits `0` without touching `stm-instagram-feed.json` or reading `CCC_INSTAGRAM_ACCESS_TOKEN`.
- **Token refresh:** Add `{ env: 'STM_INSTAGRAM_ACCESS_TOKEN', name: 'Sip the Magic', required: false }` to `scripts/refresh-instagram-token.mjs` and `.github/workflows/refresh-token.yml` (flip `required: true` only after STM launches publicly).
- **Signature churn suppression:** Strip expiring CDN query parameters (`url`, `videoUrl`) before comparing normalized JSON against the existing snapshot on disk; write and commit ONLY when post IDs, captions, timestamps, carousel slides, or newly downloaded local WebP files actually change.
- **Orphan pruning & cover refresh:** Port HQ's `pruneOrphanedMedia` (scoped strictly to the active profile's asset directory) and `--refresh-media` flag.

#### B. Media Handling: Carousels, Reels, Captions, Dates, and Permalinks

1. **Normalized STM Feed Record (`src/data/stm-instagram-feed.json`):**
   ```ts
   export interface StmInstagramPost {
     id: string;                      // Parent Instagram media ID (stable across syncs)
     brand: 'sip-the-magic';          // Explicit brand discriminator
     mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
     caption: string;                 // Clean first line (no em dashes introduced)
     fullCaption: string;             // Complete caption text
     timestamp: string;               // ISO 8601 publish date from Graph API
     permalink: string;               // Canonical https://www.instagram.com/p/... or /reel/...
     localImage: string;              // Relative to src/assets/, e.g., 'stm-instagram/<id>.webp'
     width: number;
     height: number;
     slides?: Array<{                 // Populated for CAROUSEL_ALBUM (up to 10 slides)
       id: string;
       mediaType: 'IMAGE' | 'VIDEO';
       localImage: string;            // e.g., 'stm-instagram/<parentId>-<slideIndex>.webp'
       width: number;
       height: number;
     }>;
     localVideo?: string;             // Optional self-hosted MP4 under public/stm-reels/<id>.mp4
     removedFromInstagram?: boolean;  // True if absent from recent API page window
     parkArea?: 'Disneyland' | 'Disney California Adventure' | 'Downtown Disney' | 'Disneyland Resort';
   }
   ```
2. **Image optimization:** Use `sharp` (`rotate()`, `resize({ width: 1440, withoutEnlargement: true })`, `webp({ quality: 88 })`) into `src/assets/stm-instagram/` so Astro `<Image>` emits responsive WebP `srcset` widths (`[360, 540, 720, 1080, 1440]`) and never ships raw Instagram CDN URLs (`scontent-*.cdninstagram.com`) to production HTML.
3. **Carousels:** Store the parent post as ONE primary tile in `PhotoElevator` (preventing a 10-photo Disneyland carousel from flooding all 4 columns, matching HQ's `instagram-local-media.test.mjs` rule), while downloading slide WebPs (`stm-instagram/<parentId>-<idx>.webp`) and surfacing a subtle slide-count badge (`1 / N`) plus next/prev slide switching inside the zoomed `PhotoElevator` state.
4. **Reels:** Download `thumbnail_url` as `localImage` (`stm-instagram/<id>.webp`) so Reels always render crisp poster art inside `PhotoElevator`. Download `media_url` to `public/stm-reels/<id>.mp4` via `ffmpeg` when available (uncopyrighted audio), and fall back cleanly to the `Watch on Instagram` permalink button inside `PhotoElevator`'s existing `photo-actions` dock when `media_url` is omitted (licensed audio).

#### C. `PhotoElevator` Integration & Graceful Fallback Retention

- **Preserve protected `PhotoElevator` behavior:** Keep the 4-column desktop / 2-column mobile alternating vertical reels, WAAPI compositor animation, pointer drag, click-to-zoom dolly, Escape/close return, and `prefers-reduced-motion` static grid intact.
- **Additive optional metadata on `DisplayPhoto` (`packages/ui/src/PhotoElevator.astro`):**
  - Add optional `publishedAt?: string` (formatted e.g. `Mar 3, 2026`), `slideCount?: number`, and `slides?: Array<{ image: ImageMetadata; alt?: string }>`.
  - Keep `caption`, `location`, `permalink`, `video`, and `videoSrc` fully backwards-compatible for existing callers (`PhotographyPortfolio.astro`, `kit.astro`, `sip-the-magic.astro`).
  - When zoomed on a photo or carousel post with a `permalink`, display the caption, formatted publish date, and an external `View on Instagram` link (for Reels, preserve existing `Play` + `Watch on Instagram` dock).
- **3-tier graceful fallback chain (`src/lib/stm-instagram.ts`):**
  1. **Primary:** Validated records from `src/data/stm-instagram-feed.json` whose `localImage` exists in `import.meta.glob('../assets/stm-instagram/*.webp')`.
  2. **Secondary (API outage retention):** Because `sync-instagram.mjs --profile stm` is non-fatal and never deletes previously synced `stm-instagram-feed.json` entries or `.webp` files on HTTP 4xx/5xx/timeout/expired token, the last-known-good self-hosted feed keeps rendering indefinitely with zero broken images.
  3. **Tertiary (pre-sync / fresh checkout seed):** Curated owned photos committed in `src/assets/sip-the-magic/` (Andrew's 4 real Disney photos referenced in `PHOTO_DIARY_SPECS`). Never substitute CCC photos or generic stock images.
- **Launch promotion gate (only after Andrew confirms assets + credentials):**
  - Commit hero photo + fallback seeds into `src/assets/sip-the-magic/`.
  - Remove `noindex={true}` from `sip-the-magic.astro` and `/brands/sip-the-magic` exclusion from `astro.config.mjs`.
  - Update `brands.json` (`comingSoon: false`, `url: "/brands/sip-the-magic/"`, `cta: "Explore"`, `media` path) and add `Sip the Magic` to `NAV_LINKS` Brands dropdown in `src/data/nav.ts`.
  - Move `SipTheMagic@gmail.com` into `src/data/contact.ts` (`CONTACT.stm`) alongside CCC/press/personal.

#### D. Exact Meta Credentials, Permissions & Owner Input Required From Andrew

Before Phase 3 activates live Instagram sync for Sip the Magic, Andrew must confirm and provide:

1. **Confirmed Instagram Handle & Account Type:** Confirm whether `@sipthemagic` (`https://www.instagram.com/sipthemagic/`) is the exact live Instagram account to sync, and confirm it is switched to an **Instagram Professional account (Creator or Business)** (personal Instagram accounts cannot use Meta Graph API).
2. **Auth Path Selection & App Setup (Meta Developer Dashboard):**
   - **Recommended path (matches CCC):** Instagram API with Instagram Login (long-lived token via `graph.instagram.com`, 60-day expiry auto-refreshed monthly by `refresh-token.yml`).
     - Required permission/scope: `instagram_business_basic` (minimum read-only scope for `GET /{ig-user-id}/media` fields `id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_url,media_type}`).
     - *Alternative path (matches HQ):* Facebook Login with linked Facebook Page (`META_ACCESS_TOKEN` with `instagram_basic` + `pages_show_list` + `pages_read_engagement`).
3. **GitHub Repository Secrets to Add (`HeyThisIsAndrew/hey-this-is-andrew` -> Settings -> Secrets and variables -> Actions):**
   - `STM_INSTAGRAM_ACCESS_TOKEN`: Long-lived Instagram token scoped strictly to the Sip the Magic account.
   - `STM_INSTAGRAM_USER_ID`: Numeric Instagram User ID for the Sip the Magic account (verified via `GET /me?fields=id,username`).
4. **Curated Assets & Brand Details:**
   - Upload/commit the 4 starter Disney photography files (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`) into `sites/hey-this-is-andrew/src/assets/sip-the-magic/` (or confirm replacement hero image).
   - Confirm whether `SipTheMagic@gmail.com` should remain `mailto:` only or also route through `/api/contact`.

---

## 3. Capture Create Caffeinate (`CCC`)

### 3.1 Audit of `/ccc/`, `ccc-overhaul`, and Prior Regression Report

- **Branch reconciliation:** Local/remote branch `ccc-overhaul` (`66e8438`) is an older snapshot superseded by `main` (`7f9b591`). `main` already incorporates the 5-field `CccInquiryModal.astro`, shared `@andrew/ui/FlipCard.astro` package cards, route-scoped proportional scaling (`--ccc-u`), `How it works` split-grid restoration (`CCC-01`), and `inert` dock accessibility (`CCC-04`). Remaining open items from `docs/ccc-regression-report.md` and current source audit:
  1. **Curated portfolio vs chronological Instagram feed separation (VERIFIED HEALTHY with minor fallback defect):**
     - `/ccc/` (`sites/hey-this-is-andrew/src/pages/ccc.astro`) displays **strictly curated commercial hospitality imagery** (`src/assets/ccc/s01..s13`, 25 owned assets) plus an external link to `CCC_PORTFOLIO = 'https://the.fotoapp.co/capturecreatecaffeinate'`. It does not mix raw chronological Instagram posts into the sales pitch page.
     - Homepage `WorkWithAndrew.astro` embeds `PhotographyPortfolio.astro` (`PhotoElevator` fed by `getInstagramPhotos(32)` from `@capturecreatecaffeinate`), keeping the chronological Instagram feed separate from `/ccc/`.
     - **Defect found:** `PhotographyPortfolio.astro` lines 64-200 (`FALLBACK_PORTFOLIO_PHOTOS`) hardcode `permalink: 'https://capturecreatecaffeinate.com/'`, which returned `NXDOMAIN` in DNS checks (`docs/antigravity-branch-implementation-plan.md` line 64). Replace fallback permalinks with `CCC_PORTFOLIO` (`https://the.fotoapp.co/capturecreatecaffeinate`) or `/ccc/`.
     - **Pending link:** `src/data/ccc.ts` line 33 sets `CCC_REEL_URL = ''`, hiding the `"Watch the reel"` CTA in the `/ccc/` Video section until Andrew provides the Instagram Reel URL.
  2. **Commercial services, licensing, video/photo inquiry routing & Resend domain risk:**
     - `CccInquiryModal.astro` posts to `${BASE_URL}api/contact` with `recipient: 'capturecreatecaffeinate@gmail.com'`.
     - `src/pages/api/contact.ts` line 78 strictly enforces `targetRecipient = requestedRecipient === CCC_EMAIL ? CCC_EMAIL : DEFAULT_EMAIL`, ensuring CCC inquiries never leak into personal email and vice versa.
     - Live Cloudflare `/api/contact` GET returns `{"status":"ok","configured":true,...}` (`RESEND_API_KEY` is present); GitHub Pages returns `{"error":"not_configured","configured":false,...}` and cleanly triggers the `mailto:` + Copy fallback.
     - **Resend domain verification risk:** `contact.ts` line 108 defaults `fromEmail` to `'HEY_THISISANDREW <onboarding@resend.dev>'` if `RESEND_FROM_EMAIL` is unset. Resend's `onboarding@resend.dev` sandbox restricts delivery exclusively to the Resend account owner's verified email address, causing POSTs targeting `capturecreatecaffeinate@gmail.com` to fail (`502 send_failed`) unless `RESEND_FROM_EMAIL` is configured on a **verified custom domain in Resend** (e.g., `inquiries@heythisisandrew.com` or `noreply@beunconventionalhq.com`).
     - **Misleading button copy on Cloudflare:** `CccInquiryModal.astro` line 104 labels the submit button `"Open email draft"` (from the GitHub Pages static-only pass), even though on Cloudflare Workers the form actually POSTs to `/api/contact` and shows `"Thanks. We will get back to you to schedule a call."` on HTTP 200! Update button copy dynamically (or use `"Send inquiry"` when `/api/contact` is available, falling back to `"Open email draft"` on static hosts).
     - **Missing commercial licensing option:** The `<select id="ccc-service">` dropdown lists `Photo + vertical reel bundle`, `Half-day photo session`, `Vertical reel add-on`, `Events or multi-day coverage`, and `Other / Let's talk`, omitting explicit **Image licensing / commercial usage rights** for brands wanting to license existing venue/beverage photography.
  3. **Mobile presentation & shared gallery reuse:**
     - `.ccc-pricing` stacks cleanly on mobile (`< 900px`) with `.ccc-pricing-list` (3 `FlipCard` tiles) appearing in DOM order before `.ccc-pricing-media` (`pricingCoupe`), matching mobile-first CTA priority. However, `docs/ccc-regression-report.md` noted that `CccPhoto` responsive `sizes` and `FlipCard` keyboard reachability of the back-face `Contact` button must remain pinned in Playwright across 320px-3840px.
     - External portfolio link `https://the.fotoapp.co/capturecreatecaffeinate` returned HTTP 200 but failed to render photos in headless checks (`docs/antigravity-branch-implementation-plan.md`). Adding an optional curated-only gallery link or collapsible "Selected Portfolio" preview powered by shared `@andrew/ui/PhotoElevator.astro` (strictly fed by `src/assets/ccc/*`, never mixed with raw chronological IG) ensures hospitality prospects always see curated photography even if Foto.app fails to load.

### 3.2 Phase 3 Specification for CCC

1. Verify `RESEND_FROM_EMAIL` on Cloudflare Workers uses a Resend-verified custom domain so `/api/contact` delivers reliably to `capturecreatecaffeinate@gmail.com` (test with a single controlled verification after owner approves domain).
2. Add `Photo / video licensing & usage rights` to `<select id="ccc-service">` in `CccInquiryModal.astro`, and align submit button text with runtime `/api/contact` capability (`Send inquiry` when API configured, `Open email draft` when static fallback).
3. Replace dead `https://capturecreatecaffeinate.com/` permalinks in `PhotographyPortfolio.astro` `FALLBACK_PORTFOLIO_PHOTOS` with `CCC_PORTFOLIO` (or `/ccc/`).
4. Wire `CCC_REEL_URL` once Andrew supplies the canonical CCC Reel permalink.
5. Keep `/ccc/` strictly curated (`src/assets/ccc/*`) and homepage `PhotographyPortfolio` strictly chronological CCC Instagram (`instagram-feed.json`). If adding an on-page gallery to `/ccc/`, reuse `@andrew/ui/PhotoElevator.astro` with curated `src/assets/ccc/*` assets only.

---

## 4. BE Unconventional HQ Cross-Site Integration

### 4.1 Audit of HQ Endpoints & HTIA Consumers

1. **HQ Publisher Endpoints (`BeUnconventionalHQ` `30bf5551`, verified live 2026-12-23):**
   - `https://beunconventionalhq.com/api/latest-posts.json` (**PREFERRED CONTRACT**): HTTP 200, `Content-Type: application/json`, `Access-Control-Allow-Origin: *`, `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`, `X-Robots-Tag: noindex`. Returns `version: 1` with the 2 newest eligible pieces (`1` article + `1` video, e.g. `2027-is-the-year-of-spider-man-imax` and `nQmI_zJkmAg`), canonical HTTPS URLs (`https://beunconventionalhq.com/intel/...` and `https://beunconventionalhq.com/feed?play=...`), decoded titles, and pre-validated responsive image candidates.
   - `https://beunconventionalhq.com/rss.xml`: Articles-only RSS 2.0 (slashless canonical URLs, no videos, no image descriptors).
   - `https://beunconventionalhq.com/dispatch.json`: Internal newsletter & social-blast payload containing pre-rendered Liquid email boxes and FYC schedule metadata. **Do not consume from `hey-this-is-andrew`.**
   - `https://beunconventionalhq.com/press` vs `/collaborations`: Live HQ now serves `/press` with HTTP 200 and 301-redirects `/collaborations` -> `/press` (shipped in PR #322/#324).

2. **HTIA Consumer Audit (`/brands/be-unconventional-hq/`, `/brands/`, Homepage, `/latest/`):**
   - **`/brands/be-unconventional-hq/` (`be-unconventional-hq.astro` + `src/lib/hq-latest.ts`):**
     - Fetches `https://beunconventionalhq.com/api/latest-posts.json` at **build time only** via `getLatestPostsForBuild()`.
     - **Staleness defect:** On Dec 17 (`9af47b9`), live `/brands/be-unconventional-hq/` served an outdated HQ video (`yVA4_YMuFgI`) even though HQ had already published `vb4YjO1vWw8`. It only appeared current on Dec 23 (`ae0a27b`) because the daily Instagram signature-churn bug accidentally forced daily HTIA rebuilds. Once Instagram churn is fixed, `/brands/be-unconventional-hq/` will go stale whenever HQ publishes unless client-side runtime revalidation is added!
     - **Outdated Press URL:** Line 22 hardcodes `HQ_COLLABORATIONS_URL = 'https://beunconventionalhq.com/collaborations'`, causing an unnecessary 301 redirect hop now that canonical `https://beunconventionalhq.com/press` is live (HTTP 200).
     - **Stale dev fallback URL:** `hq-latest.ts` lines 3-4 fall back to `feat-latest-posts-endpoint-beunconventionalhq.heythisisandrewb.workers.dev`, an obsolete feature preview Worker that goes stale relative to production.
     - **Zero content duplication (VERIFIED HEALTHY):** `/brands/be-unconventional-hq/` renders only headline cards linking directly to canonical `https://beunconventionalhq.com/...` URLs with `target="_blank" rel="noopener"`. No full HQ articles are hosted or duplicated on `hey-this-is-andrew`.
   - **Homepage (`HeroStatement.astro`) & `/latest/` (`src/lib/network.ts`):**
     - `network.ts` (`getBEArticles(3)`) bypasses `/api/latest-posts.json`, instead fetching `https://beunconventionalhq.com/rss.xml` plus 3 sequential `fetchOgImage(url)` HTML scrapes at build time, with stale Sept 2026 hardcoded `BE_FALLBACKS`.
     - **Homepage balance defect:** Because `getBEArticles(3)` contributes up to 3 HQ articles into `getNetworkFeed()`, and `HeroStatement.astro` slices the top 5 items with images, live HTIA builds have displayed **3 HQ articles out of 5 homepage slides (60% HQ)**, overwhelming Andrew's personal `@HeyThisIsAndrew` videos and Coffee Talk writing.

### 4.2 Phase 3 Specification for HQ Cross-Site Integration

1. **Unify Both HTIA Consumers on `https://beunconventionalhq.com/api/latest-posts.json`:**
   - Remove the obsolete `HQ_LATEST_DEV_URL` fallback from `src/lib/hq-latest.ts` (keep `HQ_LATEST_URL` -> build-time last-known-good snapshot -> graceful empty/feed-link state; never fail the Astro build if HQ is unreachable).
   - Update `src/lib/network.ts` `getBEArticles()` to read `getLatestPostsForBuild()` (strictly capped at **1 newest HQ item** for the homepage `HeroStatement` carousel and **2 items** on `/latest/`), eliminating the 3 brittle `fetchOgImage` HTML scrapes and preventing HQ from ever exceeding 20% of homepage hero slides.
2. **Add Lightweight Client-Side Revalidation on `/brands/be-unconventional-hq/`:**
   - Keep `getLatestPostsForBuild()` for instant crawlable SSR/static first paint and zero-JS resilience.
   - Add a single non-polling `IntersectionObserver` / idle `fetch(HQ_LATEST_URL, { credentials: 'omit' })` script on `/brands/be-unconventional-hq/` that validates via `parseLatestPosts()`, preserves exact 16:9 card dimensions (zero CLS), skips DOM replacement if a card is hovered/focused, and gracefully keeps build-time cards if the fetch fails or times out.
3. **Update Canonical Press URL:**
   - Update `HQ_COLLABORATIONS_URL` in `sites/hey-this-is-andrew/src/pages/brands/be-unconventional-hq.astro` to `HQ_PRESS_URL = 'https://beunconventionalhq.com/press'`, eliminating the 301 redirect hop while keeping `press@beunconventionalhq.com` separately labeled.
4. **Update `hq-latest.test.mjs`:**
   - Replace the live network dependency on `HQ_LATEST_DEV_URL` with offline deterministic fixture tests plus optional live contract probe, covering HTTP 500, timeout, malformed schema, valid empty `items: []`, and canonical `https://beunconventionalhq.com/` host verification.

---

## 5. Summary of Required Owner Inputs (Andrew)

| Brand / Area | Decision or Asset Needed | Blocks |
| --- | --- | --- |
| **YouTube (`@HeyThisIsAndrew`)** | Provide `YOUTUBE_API_KEY` (can reuse Google Cloud project key) + `WEBSUB_SECRET` + `GITHUB_DISPATCH_TOKEN` in repo secrets & Cloudflare secrets | API v3 Shorts/pruning sync & authenticated real-time WebSub |
| **YouTube (`social-latest.json`)** | Confirm whether external `social-latest` generator should stop writing `latest.youtube` / `latest.youtube_shorts` in favor of consolidated `videos.json` | Eliminating dual-snapshot drift |
| **Sip the Magic (Instagram)** | Confirm exact live Instagram handle (verify whether `@sipthemagic` is active & Professional Business/Creator) + provide `STM_INSTAGRAM_ACCESS_TOKEN` & `STM_INSTAGRAM_USER_ID` | Automated STM Instagram sync |
| **Sip the Magic (Assets)** | Provide/commit the 4 starter Disney photos (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`) into `src/assets/sip-the-magic/` | Removing `noindex` & publishing `/brands/sip-the-magic/` |
| **Capture Create Caffeinate** | Confirm `RESEND_FROM_EMAIL` uses a Resend-verified custom domain; supply canonical `CCC_REEL_URL` if "Watch the reel" should show on `/ccc/` | Guaranteed `/api/contact` delivery to `capturecreatecaffeinate@gmail.com` |
