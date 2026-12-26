# Automation Architecture, Social Publishing, Newsletter, and Content Lifecycle

- **Author:** Agent C (`automation-hub`)
- **Audit Date:** 2026-12-23 (refreshed for HQ PRs #322-#327)
- **Primary Sources Audited:**
  - `BeUnconventionalHQ` `origin/main` (`30bf55518e2681ca158e3a15c804ec0d3de14f15`, PRs #322-#327 merged; local branch `feat/newsletter-banner` WIP: `HomeSpotlightBar.astro`, `articles.json`, `?? yt-vb4YjO1vWw8.webp`)
  - `hey-this-is-andrew` monorepo local `HEAD` (`7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`, `[ahead 6, behind 52]` vs `origin/main` `32671c8`)
- **Supporting Evidence:**
  - [social-blast-line-audit.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/automation/social-blast-line-audit.md)
  - [workflow-comparison.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/automation/workflow-comparison.md)
  - [agent-c-findings.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/findings-slices/agent-c-findings.md)

---

## 1. Architectural Separation: Four Independent Planes

Multi-creator automation fails when content ingestion, outbound distribution, newsletter drafting, and site deployment are coupled into one pipeline. A failing Instagram token must never halt YouTube ingestion; a newsletter layout change must never re-blast social posts; a content sync must never trigger a promotion without explicit eligibility. (Notably, HQ verified this principle on 2026-12-23 by reverting commit `6990e5f4` in `e00f1eb1` so social publishing never blocks waiting on inbound Letterboxd ratings.)

The target platform strictly separates automation into **four decoupled planes** connected only by versioned data contracts:

```mermaid
flowchart LR
  subgraph A["Plane A: Inbound Content Sync"]
    YT["YouTube API / Atom"] --> Norm["Normalized Snapshot Store"]
    IG["Meta Graph / IG API"] --> Norm
    SUB["Substack Relay + Parser"] --> Norm
    LB["Letterboxd / RSS / Sanity / CMS"] --> Norm
  end

  subgraph E["Plane E: Classification & Lifecycle Gate"]
    Norm --> Cls["Unified Story-Type Classifier"]
    Cls --> Gate["Promotion & Lifecycle Resolver"]
    CMS["Local CMS / Curated Overrides"] --> Gate
  end

  subgraph D["Plane D: Build, Deploy & Edge"]
    Gate --> Build["Static Astro Build + Workers"]
    Build --> Dispatch["/dispatch.json + /dispatch.xml"]
    Build --> MFA["Markdown-for-Agents Edge"]
    Build --> IDX["Manual Indexing Hint"]
  end

  subgraph B["Plane B: Outbound Social (Optional)"]
    Dispatch --> SB["Per-Creator Social Blast DO"]
    SB --> APIs["Bluesky / Threads / FB / IG / Buffer"]
    SB --> Drafts["Owner Draft & Report Email"]
  end

  subgraph C["Plane C: Newsletter (Optional)"]
    Dispatch --> DK["Per-Creator Kit Draft DO"]
    DK --> Kit["Kit Draft Broadcast (Human Send)"]
    Forms["Site Signup & /newsletter Prefs"] --> KV["Isolated Creator KV + Kit"]
  end
```

---

## 2. Plane A: Inbound Content Sync & Normalized Schema

### 2.1 Current Source Inventory (HQ `30bf5551` vs. Monorepo `7f9b5919`)

| Source | BeUnconventionalHQ (`30bf5551`) | Monorepo (`7f9b5919`) | Key Differences & Gaps |
| --- | --- | --- | --- |
| **YouTube** | `scripts/sync-youtube.mjs` + `src/lib/platforms/youtube.ts`. Uses YouTube Data API v3 (`channels.list`, `playlistItems.list`, `videos.list`), `/shorts/` HEAD probe + `looksLikeShort` + `<=61s` fallback, `detectIsLive`, `pickPublishedAt`, `fetchThumbnailVersions` (`i.ytimg.com` ETag), tracked FYC playlists, and **50%-floor retirement** (`contentStatus: 'retired'`) when deleted/private. | `sites/hey-this-is-andrew/scripts/sync-youtube.mjs`. Uses public Atom feed (`UULF...` long-form playlist), probes `maxresdefault`/`sddefault`/`hqdefault` (`>20KB`), never deletes/retires removed videos, no API key, no Shorts/live doc capture. | Monorepo has zero retirement of deleted/private videos and `sync-youtube.yml` omits `source != 'substack'` dispatch filter. HQ's `youtube-webhook.ts` verifies HMAC-SHA1 in constant time; monorepo's `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts` performs **zero signature verification**. |
| **Instagram** | `scripts/sync-instagram.mjs`: `META_ACCESS_TOKEN` via `graph.facebook.com/v19.0/me/accounts -> instagram_business_account`, fetches 50 items with `is_shared_to_feed`, stores 440px WebP in `public/instagram/`, prunes orphans, suppresses signature-only URL diffs (`stableShape`). | `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`: `CCC_INSTAGRAM_ACCESS_TOKEN` via `graph.instagram.com/me/media`, stores 1440px WebP in `src/assets/instagram/`, downloads Reels to `public/reels/` (ffmpeg 720p), logs `removedFromInstagram`, writes `instagram-media-todo.md`. | Monorepo couples token env to `CCC_INSTAGRAM_*`, uses separate concurrency group `sync-instagram` instead of `content-sync-push`, and runs inline inside `deploy.yml` (`continue-on-error: true`) without committing assets. |
| **Substack** | `scripts/sync-articles.mjs` + `scripts/substack-source.mjs` + `scripts/substack-relay.mjs` (Cloudflare Browser Rendering DO) + `scripts/substack-watcher.mjs` (20m poll DO, 60m alert hysteresis -> `/api/automation` HMAC gateway). Uses unified `src/lib/story-type.ts` (`4a197371`) and logs `labelProblem()` warnings. | `@andrew/content-pipeline` (`src/substack/{client,parser,transform,store,sync}.ts`, `src/snapshot.ts`, `src/images/optimizer.ts`, `worker/substack-relay.mjs`). Stateless multi-pub relay (`PUBLICATIONS` map), 3-tier fallback (API -> Browser Rendering -> RSS+HTML), `sanitize-html`, atomic snapshot merge. | Monorepo `@andrew/content-pipeline` is clean and multi-publication ready, but lacks HQ's `story-type.ts` unified classifier, `substack-watcher` fast-trigger DO, and `dispatch-images` / `instagram-images` pipelines. |
| **Letterboxd / RSS** | **NEW in PR #327 (`ac2dafa7`):** `scripts/sync-letterboxd.mjs` + `src/lib/letterboxd.ts` polls `https://letterboxd.com/beunconhq/rss/` inside `sync-articles.yml` (non-fatal) into `src/data/letterboxd-ratings.json` with 3-tier disambiguation (explicit `/intel/<slug>` link -> title + year -> unique title within publish year/+1). `/rss.xml` (Google News) and `/dispatch.xml` (Kit RSS fallback). | `/rss.xml.ts` on personal site; Tier-3 Substack fallback in `@andrew/content-pipeline/src/substack/client.ts`. No Letterboxd adapter. | `sync-letterboxd.mjs` hardcodes `beunconhq` and writes non-atomically without `withFileLock`; `letterboxd.ts:41` hardcodes `beunconventionalhq.com/intel/`. Must be opt-in and parameterized per creator. |
| **Sanity** | `schema/*.ts` + `src/lib/sanity.ts` (dormant on pages, still patched by `scripts/sync-media-kit.mjs`). 20+ live fields in `videos.json` drifted from `schema/*.ts` (`CMS-002`). | `packages/local-cms` + JSON stores; zero Sanity runtime dependency on simple sites. | Sanity must be an **opt-in** adapter, never required at build time; local JSON snapshot remains the build-time source of truth. |
| **Local CMS** | `src/components/admin/LocalCmsApp.tsx` + `src/lib/local-cms-store.mjs` (writes `videos.json`, `articles.json`, `promotion.json`, `fyc.json`; updated in `4a197371` for `story-type.ts`). | `packages/local-cms` (reusable local editor package). | Editorial overrides (`editorial`, `manualTaxonomyOverride`, `manualTypeOverride`, `promotion`) must survive every automated sync (`mergeSnapshot` / `planVideoSync` contract). |
| **Curated Snapshots** | `src/data/cache/{social-stats,channel-stats}.json`, `src/data/fyc.json`, `src/data/promotion.json`, `src/data/letterboxd-ratings.json`. | `sites/hey-this-is-andrew/src/data/{social-latest,gear,goals,portfolio-overrides,press}.json`. | Must be isolated per site directory, validated by Zod at build/test time, and never overwritten by sync scripts. |

### 2.2 Unified Content Classification (`src/lib/story-type.ts`, PR #327)

Before PR #327 (`4a197371`), HQ had two competing format guessers (`src/lib/tags.ts` for site cards vs. `src/lib/articles-transform.ts` for social and newsletter), causing an `Editorial` post with topic tag `Trailer` to render as `NEWS` on the site and `ANNOUNCEMENT` on Instagram.

The platform must adopt HQ's single-classifier pattern (`story-type.ts`) inside `@andrew/content-pipeline`:
1. **Closed Format Taxonomy:** `REVIEW`, `ANALYSIS`, `EDITORIAL`, `NEWS`, `EVENT`, `INTERVIEW`, `Q&A`, `REACTION`, `FIRST IMPRESSION`, `VLOG` (extensible per creator config while preserving HQ's closed set).
2. **Strict Precedence:** Editor override (`badge2` / `fycFormat` / `editorial.contentType` / `coverageType`) -> Explicit format tag (`FORMAT_TAGS`; topic tags like `"Trailer"` or `"Premiere"` never decide format) -> Title format word (`TITLE_FORMATS`) -> `stated: false` fallback (`ANALYSIS` on site; `"Story"` on social and newsletter so unlabelled items never emit an unchosen format). For YouTube videos, title runs ahead of tags because YouTube tags are search phrases.
3. **Sync Diagnostics:** Emit `labelProblem()` warnings during sync when an item has zero format tags or conflicting format tags.

### 2.3 Normalized Content Schema (Zero Cross-Brand Contamination)

Every ingested item across all creators/brands maps into a unified normalized envelope (stored in the creator's own `sites/<site>/src/data/` directory, never in a shared global JSON file):

```typescript
export interface NormalizedContentItem {
  // 1. Strict Tenant & Source Identity
  creatorId: string;           // e.g., "andrew" | "<client-slug>"
  brandId: string;             // e.g., "be-unconventional-hq" | "capture-create-caffeinate" | "sip-the-magic"
  source: 'youtube' | 'instagram' | 'substack' | 'letterboxd' | 'rss' | 'sanity' | 'local-cms' | 'manual';
  externalId: string;          // Source-native immutable ID (YouTube videoId, IG media id, Substack post id, slug)
  id: string;                  // Deterministic composite key: `${brandId}:${source}:${externalId}`

  // 2. Content Classification & Routing
  contentType: 'article' | 'video' | 'short' | 'live' | 'photo' | 'reel' | 'carousel' | 'event' | 'project';
  storyFormat?: {
    type: string;              // From unified story-type.ts (e.g., "REVIEW", "EDITORIAL", "ANALYSIS")
    stated: boolean;           // False -> social/newsletter falls back to "Story"
    source: 'editor' | 'tag' | 'title' | 'phrase' | 'category' | 'fallback';
  };
  title: string;
  summary: string;
  publishedAt: string;         // Strict ISO-8601 UTC timestamp
  canonicalUrl: string;        // Canonical site route (if hosted) or external source permalink
  sourceUrl?: string;          // Original upstream URL (e.g. Substack or YouTube watch URL)

  // 3. Self-Hosted Media (Expiring CDN URLs never relied upon at render time)
  media: {
    localPath?: string;        // e.g., "/instagram/<id>.webp", "/article-images/<hash>.webp"
    localVideoPath?: string;   // e.g., "/reels/<id>.mp4" (optional)
    remoteFallbackUrl?: string;// Non-authoritative fallback (never exposed for expired IG if localPath exists)
    width?: number;
    height?: number;
    thumbnailVersion?: string; // e.g., i.ytimg.com upload version ETag
    dispatchCardPath?: string; // 1200x675 composed JPEG (optional newsletter/social)
    socialCardPath?: string;   // 1080x1350 branded portrait JPEG (optional IG publishing, design v4)
  };

  // 4. Visibility & Lifecycle Gate
  visibility: 'public' | 'unlisted' | 'needs-review' | 'draft' | 'retired';
  promotion?: {
    lifecycle: 'evergreen' | 'timely' | 'event-bound' | 'campaign-promo' | 'retired';
    boundEventSlug?: string;
    promoteUntil?: string;     // YYYY-MM-DD in site's reference IANA timezone
    pinUntil?: string;         // YYYY-MM-DD
    noSocial?: boolean;        // e.g., channel originals never auto-blast
  };

  // 5. Sync & Provenance State
  syncState: {
    firstSeenAt: string;       // ISO-8601
    lastSyncedAt: string;      // ISO-8601
    retiredAt?: string;        // Set when removed/privated upstream (safety-floored)
    contentHash: string;       // Hash of factual fields to prevent no-op git commits
    manualOverridesPreserved: boolean; // True if human editorial overrides exist
  };
}
```

**Cross-Brand Isolation Invariants:**
1. **Separate Directories & Credentials:** Each brand (`hey-this-is-andrew`, `be-unconventional-hq`, `capture-create-caffeinate`, `sip-the-magic`, client sites) owns distinct env/secret names (never reuse `META_ACCESS_TOKEN` or `CCC_INSTAGRAM_ACCESS_TOKEN` across accounts).
2. **Account Identity Assertion on Sync:** Every sync script verifies the returned upstream channel/account ID (`channelId`, `igUserId`, `publicationOrigin`, `letterboxdHandle`) matches the creator config's declared `expectedAccountId` before writing a single record.
3. **Never-Delete + Safety-Floored Retirement:** A transient empty response or `<50%` drop vs. known items fails loudly and preserves the existing snapshot; confirmed removals flip `visibility: 'retired'` with `retiredAt` rather than silently disappearing or staying live when private/deleted on YouTube.

---

## 3. Plane B: Outbound Social Publishing

### 3.1 Evidence-Backed Platform Status Table

Audited against `BeUnconventionalHQ/social-blast-worker/` (`30bf5551`, incl. PR #327) and verified against current official platform API documentation:

| Platform | Code Location (`social-blast-worker/`) | HQ Status (`30bf5551`) | Verified Official API Limits & Constraints | Platform Target Status |
| --- | --- | --- | --- | --- |
| **Bluesky** | `platforms.mjs:83-139` (`postBluesky`, `blueskySession`, `blueskyFacets`) | **Operational** (live in `LIVE_PLATFORMS`, App Password auth) | AT Protocol `com.atproto.server.createSession` + `uploadBlob` + `createRecord` (`app.bsky.feed.post`). Repo write points limit: **5,000 pts/hr** (~1,666 creates/hr) & **35,000 pts/day** (3 pts/create). Image blobs up to **2 MB** (HQ enforces `BLUESKY_THUMB_MAX_BYTES = 1,000,000` for link card thumbs). Text cap **300 graphemes** (`Intl.Segmenter`). | **Operational** (direct API; free; app password) |
| **Threads** | `platforms.mjs:143-195` (`postThreads`, `refreshThreadsToken`) | **Operational** (live in `LIVE_PLATFORMS`, 60-day token refreshed daily in DO) | Threads API `graph.threads.net/v1.0` (`threads_basic`, `threads_content_publish`). **250 posts / rolling 24h**, 1,000 replies / 24h, 100 deletions / 24h; app-user call cap `4,800 * impressions` (min 10 floor). Text **500 chars**; `link_attachment` card; `topic_tag` max 50 chars (no `.` or `&`). Token must be >=24h old to refresh. | **Operational** (direct API; free; requires daily token refresh in DO) |
| **Facebook Page** | `platforms.mjs:199-205` (`postFacebook`) | **Operational** (live in `LIVE_PLATFORMS`, Page token) | Meta Graph API `POST /{version}/{page-id}/feed` (`pages_manage_posts`, `pages_read_engagement`). Standard Page token derived from long-lived user token does not expire unless revoked/password changed. House limit 2,000 chars; link preview card via `link`. | **Operational** (direct API; free; Page access token) |
| **Instagram** | `platforms.mjs:209-256` (`postInstagram`, `instagramPicture`), `src/lib/instagram-card.ts` (design v4) | **Operational** (live in `LIVE_PLATFORMS`, `graph.facebook.com`, 1080x1350 v4 card with edge-to-edge picture, crown left, section-only right) | Meta Graph API (`instagram_basic`, `instagram_content_publish`, `pages_read_engagement`) on Business/Creator account linked to FB Page (or `graph.instagram.com` for IG Login). **50-100 API posts / rolling 24h** (query `GET /{ig-user-id}/content_publishing_limit`). JPEG only; Meta fetches public `https://` `image_url`; **no clickable links in captions** (2,200 chars). Stories cannot add link stickers via API. | **Operational** (direct API for single-image feed posts; Stories unsupported for link stickers) |
| **X (Twitter)** | `platforms.mjs:278-292` (`postX` -> `postBuffer`), `report.mjs:34` | **Operational / Dependent on Buffer** (live via `BUFFER_X_CHANNEL_ID`; falls back to `x.com/intent/post` draft email when off) | X's direct API uses pay-per-use credits (**$0.015/text post**, **$0.200/post with URL**). HQ uses **Buffer GraphQL** (`api.buffer.com` `createPost` `shareNow`, official partner). Buffer Free plan caps at **3 channels total** (all 3 used on HQ: X, Substack, LinkedIn) and 8 lifetime connections/network. X weighs every URL as **23 chars** (`t.co`) toward **280 chars**. | **Dependent on Buffer** (or **Draft-only** with `x.com/intent/post` when Buffer unavailable) |
| **Substack Notes** | `platforms.mjs:299-303` (`postSubstack` -> `postBuffer`) | **Operational / Dependent on Buffer** (live via `BUFFER_SUBSTACK_CHANNEL_ID`) | Substack has **no public posting API**; Buffer is an official partner (`metadata.substack.linkAttachment`). Same Buffer Free 3-channel cap. | **Dependent on Buffer** (or **Draft-only** when Buffer unavailable) |
| **LinkedIn Page** | `platforms.mjs:310` (`postLinkedin` -> `postBuffer`), `copy-engine.mjs:133` | **Operational / Dependent on Buffer** (live via `BUFFER_LINKEDIN_CHANNEL_ID`; shares FB copy + tracked URL) | Uses Buffer channel (`shareNow`). Same Buffer Free 3-channel cap. 3,000-char limit. | **Dependent on Buffer** (or **Draft-only** via `linkedin.com/feed/?shareActive=true`) |
| **YouTube Community** | `copy-engine.mjs:30` (`DRAFT_PLATFORMS`), `report.mjs:36`, `templates.json` (`5364d705`) | **Draft-only** (emailed ready-to-post copy using 8 new owner-authored `andrew-*-yt-*` templates + `YOUTUBE_COMMUNITY_URL`) | Google YouTube Data API v3 has **no public Community Posts write endpoint** (`Unsupported` for automated posting). | **Unsupported** (API) / **Draft-only** (human-in-the-loop email draft) |
| **TikTok** | `platforms.mjs:332-343` (`postTiktok`), `copy-engine.mjs:40` (`PARKED_PLATFORMS`) | **Configured but disabled** (Parked; `BUFFER_TIKTOK_CHANNEL_ID: ""`, excluded from `ALL_PLATFORMS`) | TikTok's own Content Posting API restricts all **unaudited apps to private `SELF_ONLY` posts** (max 5 test accounts/24h; audit generally rejects single-account tools). Buffer is an approved partner (`assets: [{ image: { url } }]`, `metadata.tiktok.title` <= 90 chars), but HQ's 3 free Buffer channels are occupied by X, Substack, and LinkedIn. | **Configured but disabled** (Parked) & **Dependent on Buffer** (paid plan or slot swap) |

### 3.2 `scripts/automation-portability.md` Drift Verification & PR #327 Template Upgrades

`BeUnconventionalHQ/scripts/automation-portability.md` (written in `cbfd882c`, Nov 2026) **no longer holds** after HQ PRs #314-#327 (`803438d3`..`30bf5551`). Detailed drift evidence is recorded in [social-blast-line-audit.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/automation/social-blast-line-audit.md). Key breaks:
1. Both `social-blast-worker/wrangler.jsonc` (`LIVE_PLATFORMS` = 7 live platforms) and `dispatch-kit-worker/wrangler.jsonc` (`CREATE_DRAFTS: "true"`) now default to **active production mode** rather than dry-run.
2. `automation-portability.md` omits **Instagram** (`IG_USER_ID`, `IG_ACCESS_TOKEN`, `IG_GRAPH_HOST`), **Buffer** (`BUFFER_API_KEY`, `BUFFER_{X,SUBSTACK,LINKEDIN,TIKTOK}_CHANNEL_ID`), `WEBSUB_SECRET`, `RESEND_API_KEY`, and `dispatch-kit-worker` vars (`LAYOUT`, `PERSONALIZE`, `NEWSLETTER_TIMEZONE`).
3. Both Workers import files **outside** their folder (`../src/lib/automation-auth.mjs`, `../src/lib/automation-email.mjs`, `../src/lib/issue-week.ts`, `../src/lib/dispatch-fyc.ts`) and hardcode `env.HQ_SITE`.
4. `/dispatch.json` now depends on `src/lib/story-type.ts` (`4a197371`), `createBoxRenderer` HTML boxes (`featuredHtml`, `latestHtml`, `alsoHtml`, headings, issue marker, editor note), `upcomingEvent`, `fyc`, `workTitle`, `instagramImageUrl` (design v4, section-only), `noSocial`, and `sync-dispatch-images.mjs` / `sync-instagram-images.mjs`.
5. PR #327 also upgraded the copy engine (`07a55633`, `5364d705`) with `"paused"` template resting (`!t.retired && !t.paused`), a non-blocking repeat fallback (`() => true`) when only the last-used template fits a story missing `{{summary}}`, `"Editorial": "story"` in `typeMap`, and 33 owner-authored social + 8 YouTube Community templates.

### 3.3 Shared Engine + Per-Creator Isolated Worker Architecture

To support multiple creators safely without duplicating Worker logic or leaking state:
- **Shared Pure Engine Package (`packages/automation-engine` / `@andrew/automation-engine`):** Contains `blast.mjs`, `copy-engine.mjs` (including `paused` + repeat fallback), `platforms.mjs`, `report.mjs`, `kit-draft.mjs`, `automation-auth.mjs`, and `automation-email.mjs` with **zero hardcoded brand names, URLs, account IDs, or binding names**. Reads site fetcher via generic `env.SITE_WORKER` binding (falling back to `env.FEED_ORIGIN` in local preview).
- **Per-Creator Isolated Worker Deployment (`sites/<creator>/workers/social-blast/`):**
  - Thin entrypoint importing the shared engine + that creator's own `templates.json` (defaulting every template to `"approved": false` until explicitly reviewed by that creator).
  - Dedicated Worker name (`<creator>-social-blast`), dedicated `BlastState` Durable Object SQLite namespace, dedicated Cloudflare account/secrets (`WEBSUB_SECRET`, `RESEND_API_KEY`, platform tokens), and dedicated `SITE_WORKER` service binding.
  - **Safe-by-Default Configuration:** Newly scaffolded `wrangler.jsonc` files MUST ship with `"LIVE_PLATFORMS": ""` and `"CREATE_DRAFTS": "false"`.

### 3.4 All 12 Mandatory Publishing Safeguards

| # | Safeguard | Mechanism in HQ (`social-blast-worker`) | Target Multi-Creator Requirement |
| --- | --- | --- | --- |
| **1** | **Deterministic Idempotency Keys** | `item:${guid}` in DO storage + `Idempotency-Key: social-blast-${key}` on Resend (`report.mjs:105`). | Keyed per creator DO (`item:${canonicalGuid}`), with Resend keys prefixed by `<creatorId>-social-blast-<sha256>`. |
| **2** | **Durable Serialized State (No KV Races)** | `BlastState` Durable Object SQLite storage + `this.queue` promise chain (`worker.mjs:88`) prevents cron + deploy trigger races. | Mandatory DO SQLite per creator Worker; never use eventually-consistent KV for post deduplication. |
| **3** | **Legacy Dedup State Migration on Cutover** | HQ stores `item:<guid>`, `seeded`, `rot:<p>:<t>`, and `threads:token` in `hq-social-blast` DO `BlastState` (`social-blast-v1`). | Preserve `hq-social-blast` Worker name, `BlastState` DO class, and `v1` SQLite migration on cutover (and import any legacy KV dedup keys into DO storage as `seeded: true` / `status: 'posted'`). Verify zero duplicate posts via `--inspect` before enabling cron/deploy triggers. |
| **4** | **Initial Seed Run (Zero Back-Catalogue Blast)** | First run without `seeded` key marks all items in `/dispatch.json` as `{ seeded: true }` and posts nothing (`blast.mjs:134-142`). | Mandatory on every new creator Worker; verify `seeded` record exists before setting `LIVE_PLATFORMS`. |
| **5** | **Backfill Age Cutoff** | `!existing && now() - pubDate > MAX_AGE_HOURS` (`72h` default) records `skipped` and never posts (`blast.mjs:184-189`). | Configurable per creator (`maxAgeHours`, default `72`), enforced on every newly seen item. |
| **6** | **Dry-Run, Inspect & Draft-Only Modes** | Empty `LIVE_PLATFORMS` previews all platforms; `DRAFT_PLATFORMS` emails ready-to-post drafts; `{"inspect": true}` uses in-memory `overlay(store)` (`blast.mjs:101`). | Outbound disabled by default (`LIVE_PLATFORMS: ""`); previewed items remain final unless owner runs explicit `--repost <guid>`. |
| **7** | **Template Approval Gate & Pause Control** | Live posts filter to `t.approved === true && !t.retired && !t.paused` (`copy-engine.mjs:304-307`); missing approved templates block that platform rather than posting unapproved text. | Every scaffolded `templates.json` starts with `"approved": false`; CI test fails if any approved template lacks `approvedOn`. |
| **8** | **In-Flight Locking & Ambiguous-Outcome Guard** | Writes `status: 'in-flight'` to DO BEFORE API call; `PostError.maybePosted` (timeout/network failure on `final: true` request) or crashed prior `in-flight` transitions to `unknown` and **never auto-retries** (`blast.mjs:198-203, 252-267`). | Preserved verbatim: missing post is recoverable manually, duplicate public post is not. |
| **9** | **Bounded Retries & Batch Caps** | `MAX_ATTEMPTS = 3` only when `maybePosted === false` (clear HTTP refusal), reusing exact prior text (`blast.mjs:209`). `MAX_ITEMS_PER_RUN = 3` (`blast.mjs:153`). | Both `maxAttempts` (3) and `maxItemsPerRun` (3) configurable with hard upper bounds. |
| **10** | **HMAC-SHA256 + Constant-Time Auth** | `verifyAutomationRequest` checks `X-HQ-Timestamp` (300s replay window), `1024`-byte body cap, and `crypto.subtle.verify('HMAC', SHA-256)` (`automation-auth.mjs:17-24`). | Genericize domain string (`CREATOR_AUTOMATION_V1`) + per-creator `WEBSUB_SECRET` (never shared across creators). |
| **11** | **Per-Story Platform Snapshot (`planned`)** | `record.planned` snapshots `ALL_PLATFORMS` when first seen; adding a new platform later never reaches back to old stories (`blast.mjs:49, 166`). | Preserved verbatim; prevents platform onboarding from spamming older items. |
| **12** | **Channel-Original Opt-Out (`noSocial`) & Secret Scrubbing** | `item.noSocial === true` blocks all pending platforms (cannot be overridden by `repost`, `blast.mjs:177`); `scrub()` redacts all secrets before logs/emails (`platforms.mjs:37`). | Support `noSocial` in normalized feed schema; extend `scrub()` automatically over all secret bindings declared in creator config. |

---

## 4. Plane C: Newsletter Automation (Strictly Optional & Draft-Only)

### 4.1 Audit of HQ Newsletter Stack (`30bf5551` + `feat/newsletter-banner` WIP)

1. **Feed & Pre-Rendered Boxes (`/dispatch.json` & `/dispatch.xml`):**
   - `src/lib/dispatch-feed.ts` merges published articles (classified via `classifyArticle()` from `story-type.ts`, falling back to `"Story"` when unlabelled) + long-form non-live videos (`DISPATCH_FEED_LIMIT = 20`), composes 1200x675 JPEGs (`sync-dispatch-images.mjs`, **never pruned** so past inbox emails never break), ships v3 masthead/v2 fallback/A1 crown static assets (`header-v3-1200x400.png`, `fallback-v2-1200x675.jpg`, `crown-a1-160.png`), and keeps separate `newsletterCopy` fields (`subtitle`, `lede`, `blurb`, `missing[]`) without inventing copy.
   - `src/pages/dispatch.json.ts` uses `createBoxRenderer` (`src/lib/dispatch-boxes.ts`, `liquidjs`) to pre-render `email/hq-dispatch/*.liquid.html` (`post-template.liquid.html`, `also-this-week.liquid.html`, `issue-marker.liquid.html`, `editor-note.liquid.html`, `fyc-module.liquid.html`) at build time.
   - `dispatch-kit-worker/kit-draft.mjs` **never builds email HTML**: it only concatenates pre-rendered boxes, replaces `%%HQ_ISSUE_MARKER%%`, `%%HQ_EDITOR_NOTE%%`, and `%%HQ_FYC_MILESTONE%%` with HTML-escaped strings, or emits Kit Liquid `{% case hq_c %}` over the 15 combinations of `['film', 'tv', 'games', 'events']` when `PERSONALIZE === "true"`.
2. **Kit Draft Worker (`dispatch-kit-worker/`):**
   - **Cron:** `0 16 * * 4` (Thursdays 16:00 UTC = 09:00 PDT / 08:00 PST).
   - **Human-in-the-Loop Guarantee:** `POST /v4/broadcasts` always sends `public: false, send_at: null` (`kit-draft.mjs:535-536`). **Never auto-sends.** A human must review in Kit and press Send.
   - **Kit-as-Source-of-Truth Deduplication:** Appends `[hq-dispatch newest=<guid>]` to `description` (capped at `250` UTF-8 bytes by `kitDescription()` because Kit's API rejects >255 chars with an opaque 422). Before `POST /broadcasts`, lists Kit broadcasts (`listBroadcasts`) and checks for the marker; on ambiguous retryable POST failure, calls `findDraftByMarker` before retrying (`kit-draft.mjs:540-548`).
   - **Issue Numbering (`src/lib/issue-week.ts` & `src/lib/dispatch-archive.ts`):** ISO 8601 week-year in `NEWSLETTER_TIMEZONE` (`America/Los_Angeles`), formatted `"2027 | WEEK 01"`. Skipped weeks leave gaps without renumbering. `dispatch-archive.ts` restricts public archive views strictly to `status: 'sent'`.
   - **Operator Controls & Failure Alerts:** `scripts/trigger-kit-draft.mjs` supports `--dry-run` (default), `--execute`, `--test-failure`, `--note`, `--feature`, and `--publish-date`. Failures scrub `KIT_API_KEY` and email `ALERT_EMAIL` via Resend (`worker.mjs:156-167`).
3. **Forms, Topic Preferences, Spotlight Entry & Subscriber Sync:**
   - `NewsletterForm.astro` + `NewsletterTopics.astro` + `/newsletter.astro` use Astro Actions (`src/actions/index.ts`: `actions.subscribe`, `actions.newsletterLink`, `actions.newsletterPrefs`) plus `/api/subscribe` JSON compatibility shim.
   - Local `feat/newsletter-banner` WIP updates `HomeSpotlightBar.astro` so the HQ promo slide links straight to `/newsletter` (`eyebrow: 'The HQ Dispatch'`, `cta: 'Join the HQ'`) using `CrownMark`.
   - Protected by `FORM_RATE_LIMITER` (5 req/60s per IP+action) before invisible/interaction-only Turnstile verification, plus HMAC-signed `hq_verified` human cookie (`human-cookie.ts`).
   - `src/lib/newsletter-prefs.ts`: Magic links (`/newsletter?t=...`) use domain-separated HMAC-SHA256 (`HQ_NEWSLETTER_PREFS_V1`, 48h TTL, constant-time byte XOR comparison), 10-minute per-email rate limit (`prefslink:<email>` in KV), identical responses for subscribed vs. non-subscribed addresses (zero email enumeration), and double opt-in via Kit form (`state: 'inactive'` + `POST /forms/{formId}/subscribers`).

### 4.2 Multi-Creator Portability Fixes & Subscriber Isolation

1. **Strictly Optional Module:** Creators without a newsletter omit `dispatch-kit-worker`, `/dispatch.json`, `/newsletter`, and `NewsletterForm` completely. Zero Kit scripts or Turnstile JS load on their sites.
2. **Zero Cross-Creator Subscriber Leakage:**
   - Each newsletter-enabled creator gets an **isolated Cloudflare KV namespace** (`KV`), **separate Kit account or separate API key + Form ID + custom field**, and **distinct `NEWSLETTER_LINK_SECRET`** (`<CREATOR>_NEWSLETTER_PREFS_V1` domain separation).
   - **Parameterize Hardcoded HQ Identifiers:** Refactor `src/lib/newsletter-prefs.ts:24,144` (`LINK_FROM = 'noreply@beunconventionalhq.com'`, `newsletterName = 'THE HQ DISPATCH'`), `email/hq-dispatch/template.html` (hardcoded URLs + `"Anaheim, CA 92805"` postal address), `email/hq-dispatch/fyc-module.liquid.html:51` (`"Next on the road to the Oscars"`), and `dispatch-kit-worker/kit-draft.mjs` (`TOPICS` read from creator config instead of hardcoded `['film', 'tv', 'games', 'events']`).
   - **CAN-SPAM Compliance:** Every creator opting into newsletter templates must supply their own verified `ALERT_FROM` / `LINK_FROM` domain in Resend and a valid physical postal address (street address, PO box, or registered private mailbox) in their email footer before `CREATE_DRAFTS` can be enabled.

---

## 5. Plane D: Deployment, Edge Workers & Indexing

### 5.1 Edge Workers & Markdown for Agents
- `BeUnconventionalHQ/markdown-for-agents-worker/src/index.js`: Intercepts requests with `Accept: text/markdown`, re-fetches origin with `Accept: text/html`, converts HTML to Markdown, sets `Content-Type: text/markdown; charset=utf-8` and `Vary: Accept`, strips `Content-Length` and `ETag`.
  - **Portability & Edge Notes:** Currently bound to `beunconventionalhq.com/*` in `wrangler.toml`. If reused in the monorepo, deploy as a shared optional route Worker or Astro middleware, delete `Content-Encoding` on rewritten responses, add try/catch origin passthrough on error, and cover with unit tests.

### 5.2 GitHub Actions Deployment & Rebuild Guarantees
- **Why `GITHUB_TOKEN` pushes need `workflow_run`:** Sync workflows (`sync-youtube.yml`, `sync-instagram.yml`, `sync-articles.yml`) commit with `GITHUB_TOKEN`, which GitHub deliberately blocks from triggering `on: push` workflows to prevent recursive loops. Both HQ (`deploy.yml`) and the monorepo (`cloudflare.yml`) rely on `workflow_run` triggers to deploy sync commits.
  - **Monorepo Bug Found:** `hey-this-is-andrew/.github/workflows/sync-substack.yml` and `sync-youtube.yml` listen to `repository_dispatch: [content-published]` **without** filtering `github.event.client_payload.source`, causing a YouTube WebSub ping to trigger Substack sync (and vice versa). HQ fixed this with `if: github.event_name != 'repository_dispatch' || github.event.client_payload.source != '...'`.
- **DST-Safe Midnight Rebuilds (`CMS-003`):**
  - Static Astro sites whose homepages/lists compute date-driven promotions, event badges, or FYC state at build time **must** rebuild daily at local midnight even when no Git commit landed.
  - HQ `deploy.yml` (now **live on `origin/main` `30bf5551`** via PR #322) stamps `<meta name="build-date-la">` and runs dual UTC crons (`5 7 * * *` and `5 8 * * *`) gated by `TZ=America/Los_Angeles date +%H == 00`, checking `LIVE != SHA || LIVE_DATE_LA != TODAY_LA`.
  - Monorepo `cloudflare.yml` currently lacks both the scheduled midnight cron and `build-date-<tz>` staleness check. Sites with date-driven lifecycle rules should opt in via config (`cloudflare.scheduledRebuildTz`); pure evergreen portfolios (`hey-this-is-andrew`, `netta`, `venomslab`) skip daily rebuilds to save build minutes.

### 5.3 Google Indexing API (`scripts/notify-indexing-api.mjs`)
- **Policy & Architecture:** Google restricts the Indexing API to `JobPosting` and `BroadcastEvent` embedded in `VideoObject`. HQ deliberately moved `notify-indexing-api.yml` out of `sync-articles.yml` into a **manual-only** (`workflow_dispatch`, dry-run default) tool with strict `SLUG_PATTERN`, `SITE_ORIGIN`, `--require-live` polling, and zero private-key logging.
- **Platform Rule:** Never run Indexing API automation on schedules for standard editorial articles or portfolios. Keep it an optional manual CLI/workflow utility for sites that actually publish `BroadcastEvent` / embargoed launches, relying on clean XML sitemaps (`lastmod`), canonicals, and internal linking for standard indexing.

---

## 6. Plane E: Content Lifecycle & Archives ("RETIRE PROMOTIONS, NOT CONTENT")

### 6.1 Governing Principle & States

Incorporating HQ's [CONTENT-LIFECYCLE.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/BeUnconventionalHQ/docs/audits/production-audit/CONTENT-LIFECYCLE.md) (now merged to HQ `origin/main` `30bf5551` via PR #322) across the creator platform:

> **RETIRE PROMOTIONS, NOT CONTENT.** Expiring a timely promo, concluding an event, or ending an awards season **only** removes items from top promotional slots (Hero, Featured, Spotlight, Promo Rails, Active Badges). It **never** deletes URLs, breaks permalinks, drops items from `/archive` / `/intel` / `/feed`, or removes indexable canonical pages from XML sitemaps and site search.

Every creator content item tracks **orthogonal lifecycle attributes**:

1. **Publication State:** `published` | `needs-review` | `draft` | `archived-unlisted` | `retired` (only `retired` when genuinely deleted/privated upstream via safety-floored sync).
2. **Promotion Eligibility (`resolvePromotionEligibility`):**
   - `active promotion` (`eligible` or `pinned` with optional `pinUntil`)
   - `expired promotion` (`promote-until-passed`, `bound-event-ended`, `campaign-expired` after `campaignPromoDays`, default `21`)
   - `evergreen` (rotates on recency / hub rotation indefinitely unless manually retired)
   - `archived campaign` (`lifecycle: 'campaign-promo'` past `promoteUntil` / `campaignPromoDays`, or `sunsetSeries`)
   - `editorial override` (`lifecycle: 'retired'`, `featured: true` pin with `pinUntil`, `skipLatest`)
   - **Precedence:** `needs-review` > `retired-manual` > `active pin (<= pinUntil)` > `sunsetSeries` > `promoteUntil passed` > `boundEventSlug completed/cancelled` > `campaign-promo expired` > `eligible`.
3. **Completed Projects (Personal / Portfolio / Studio Sites):** Items tagged `status: 'completed'` (e.g., film projects, client shoots, Build-in-Public milestones) move out of "Active / In Progress" shelves into "Completed / Portfolio Archive" while retaining permanent indexable URLs (`/projects/[slug]` or `/work/[slug]`).
4. **Optional Events Lifecycle (`events.ts`, opt-in per creator):**
   - States: `upcoming` | `live` ("Happening Now") | `completed` ("Concluded") | `postponed` | `cancelled`, plus `isDateTbd`.
   - Evaluated via pure string `YYYY-MM-DD` comparison in the **event's own valid IANA `timeZone`** (defaulting to creator's `referenceTz`), never via `new Date("YYYY-MM-DD")` UTC parsing.
   - Explicit editorial overrides (`cancelled`, `postponed`) override date math and exclude the event from Upcoming lists, Hero live swaps, and `Tickets / RSVP` CTAs while keeping the canonical `/events/[slug]` HTTP `200` page live and in `sitemap-0.xml`.
   - Client-side progressive reconciliation (`data-end-date`, `data-tz`, `data-status`) hides expired ticket CTAs and flips status badges at venue midnight even before the next daily Layer-1 rebuild lands.
5. **FYC Awards-Season Module (Strictly Optional: HQ Only by Default):**
   - Only enabled when `modules.fyc === true` in creator config.
   - **Progress & Remaining Gap on HQ `origin/main` (`30bf5551`):** PR #322/#327 landed dynamic `/fyc` `302` (`src/pages/fyc/index.ts`), `seasonForEvent()` permanent event-to-FYC link, explicit-season exclusion preventing Oscars-to-Emmys cross-season leakage (`src/lib/fyc.ts:814-820`), and publish date + runtime metadata. However, `src/lib/fyc.ts:316,408` **still** uses the 4-state `SeasonState` (`'tbd' | 'upcoming' | 'active' | 'ended'`) and single `activeSeason()`. Before March 14, 2027 (99th Oscars) and before activating `emmys-2027`, upgrade to `CONTENT-LIFECYCLE.md` Section 8.2's **5-state model** (`tbd` | `upcoming` | `active` | `concluded` | `archived`) + `awardsBody` (`oscars` | `emmys`) + concurrent `activeSeasons()`.
   - When `archived` (`today > archiveDate`), `/fyc/<season>` remains HTTP `200`, canonical, and indexed in the sitemap, while global navbar/spotlight/card badges retire cleanly.
