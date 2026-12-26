# Evidence: `social-blast-worker` Line-by-Line Audit & Portability Drift

- **Audited Repo:** `/Users/thisisandrew/Documents/UpSkill_Projects/BeUnconventionalHQ`
- **Branch / Commit:** `feat/newsletter-banner` at `origin/main` (`30bf55518e2681ca158e3a15c804ec0d3de14f15`, PRs #322-#327 merged; supersedes Dec 17 baseline `4b73b18f` / `7af25a17`)
- **Local WIP on HQ:** `src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, `?? yt-vb4YjO1vWw8.webp`
- **Audit Date:** 2026-12-23

## 1. Line-by-Line Module Audit (`30bf5551`)

### `social-blast-worker/wrangler.jsonc` (58 lines)
- **Lines 5-9:** Worker `hq-social-blast`, entry `worker.mjs`, `account_id: "b10b7bc3e6a0fd361ba0956c8aa7d307"`, `compatibility_date: "2026-09-01"`, `workers_dev: true`.
- **Lines 12-16:** Brand vars: `SITE_URL: "https://beunconventionalhq.com"`, `BRAND_NAME: "BE Unconventional HQ"`, `ALERT_EMAIL: "andrew@beunconventionalhq.com"`, `ALERT_FROM: "noreply@beunconventionalhq.com"`, `YOUTUBE_COMMUNITY_URL: ""`.
- **Line 24:** `LIVE_PLATFORMS: "bluesky,threads,facebook,instagram,x,substack,linkedin"` (switched on in `16bc5aeb`, 2026-12-09). **Hazard for clones:** not empty by default in `wrangler.jsonc`.
- **Lines 25-31:** `MAX_AGE_HOURS: "72"`, `MAX_ITEMS_PER_RUN: "3"`, `BLUESKY_SERVICE: "https://bsky.social"`, `GRAPH_API_VERSION: "v24.0"`, `IG_GRAPH_HOST: "graph.facebook.com"`.
- **Lines 37-42:** Hardcoded Buffer channel IDs: `BUFFER_X_CHANNEL_ID: "6b10cbf28541f09ecb27caac"`, `BUFFER_SUBSTACK_CHANNEL_ID: "6b10ccf88541f09ecb27d0b4"`, `BUFFER_LINKEDIN_CHANNEL_ID: "6b10cd1f8541f09ecb27d18f"`, `BUFFER_TIKTOK_CHANNEL_ID: ""`.
- **Lines 51-57:** Cron `*/15 * * * *`; service binding `{ "binding": "HQ_SITE", "service": "beunconventionalhq" }`; Durable Object `BLAST_STATE` (`BlastState`, SQLite class `v1` migration).

### `social-blast-worker/worker.mjs` (174 lines)
- **Line 20:** Imports `../src/lib/automation-auth.mjs` (crosses directory boundary outside `social-blast-worker/`).
- **Lines 26-29:** `OBJECT_NAME = 'social-blast-v1'`, `THREADS_REFRESH_EVERY_MS = 24h`, `FATAL_ALERT_EVERY_MS = 6h`.
- **Lines 31-43 (`siteFetch`):** Uses `env.FEED_ORIGIN` for local `astro preview`, else `env.HQ_SITE.fetch(...)` for same-origin requests (bypassing Cloudflare bot protection on datacenter IPs), else `fetch(url)`.
- **Lines 45-61 (`fetch`):** Only accepts `POST /blast`, caps body at `1024` bytes, verifies `X-HQ-Timestamp` (300s window) and `X-HQ-Signature` via `verifyAutomationRequest(..., env.WEBSUB_SECRET)` (`crypto.subtle.verify`). Extracts `inspect` boolean and optional `https://` `repost` GUID.
- **Lines 63-70 (`scheduled`):** Runs every 15 min with `{ source: 'cron', refreshThreads: true }`.
- **Lines 77-91 (`BlastState`):** Single-instance serialization via promise chain (`this.queue = run.catch(() => {})`).
- **Lines 93-124 (`run`):** Refreshes Threads token if cron and `!inspect`; calls `runAndReport`; scrubs secrets on fatal errors and sends throttled fatal email alert.
- **Lines 127-162 (`threadsToken`, `refreshThreads`):** Hashes `env.THREADS_ACCESS_TOKEN` (`digest`); when secret rotates, records initial token in DO storage (`threads:token`) without refreshing for 24h (Threads rejects refresh on tokens < 24h old); refreshes every 24h thereafter via `refreshThreadsToken`; on failure, stores `error: true` and emails daily (`threads-refresh-YYYY-MM-DD` idempotency key).

### `social-blast-worker/blast.mjs` (314 lines)
- **Lines 44-50:** `MAX_ATTEMPTS = 3`, `DEFAULTS = { MAX_AGE_HOURS: 72, MAX_ITEMS_PER_RUN: 3 }`, `LEGACY_PLATFORMS = ['bluesky', 'threads', 'facebook', 'x', 'youtube']`.
- **Lines 53-55:** `livePlatforms(env)` parses comma-separated `LIVE_PLATFORMS`, filtering to `copy-engine.mjs` `LIVE_PLATFORMS`.
- **Lines 63-71 (`validateFeed`):** Validates `feed.items` array, `guid`, `title`, `http(s)://` `link`, parseable `pubDate`. Fails whole run on malformed feed.
- **Lines 83-89 (`REQUEUE_STATUSES`, `requeueForLive`):** Clears `previewed`, `drafted`, `blocked`, `not-configured`, `failed`, `failed-final` for currently live platforms while preserving `posted`, `unknown`, and `in-flight`. Also clears `skipped`/`seeded` and extends `planned`.
- **Lines 91-98:** `retryable` = `failed` with `attempts < 3`. `settled` = present, not `retryable`, not `in-flight`.
- **Lines 101-108 (`overlay`):** In-memory copy-on-write store wrapper for `inspect: true` (zero persistent writes).
- **Lines 134-142 (First-run seeding):** If `seeded` key absent, writes `{ guid, title, seeded: true, at }` for all existing feed items and sets `seeded`, returning `{ action: 'seeded' }` without posting or emailing.
- **Lines 144-149 (`repost`):** Re-queues one GUID present in `/dispatch.json`.
- **Lines 156-161 (Queue):** Sorts feed oldest-first by `pubDate`, caps queue at `MAX_ITEMS_PER_RUN` (`3`).
- **Lines 177-189 (Guards):**
  - `item.noSocial === true` -> sets `record.skipped` (`channel original`), blocks all pending platforms, cannot be overridden by `repost`.
  - `!existing && now() - pubDate > maxAgeMs` -> sets `record.skipped` (`72h` backfill cutoff).
- **Lines 193-269 (Per-platform execution):**
  - Attaches UTM tags (`trackedLink`) per platform for own-site links.
  - Prior `in-flight` -> marks `unknown` (never retries ambiguous outcome).
  - `settled` -> skipped.
  - Picks template once (reuses `previous.text` on retry); `SAME_TEXT_AS` shares Facebook's text for LinkedIn with LinkedIn's tracked link.
  - `draft` (`DRAFT_PLATFORMS` when not live) -> `drafted`; `preview` (non-draft when not live) -> `previewed`.
  - Missing `PLATFORM_SECRETS` -> `not-configured`.
  - Writes `status: 'in-flight'` to DO storage BEFORE calling `publishers[platform]`.
  - On throw: checks `PostError.maybePosted` -> `unknown` if true, else `failed-final` at 3 attempts or `failed`.
  - Writes final status to DO storage.
- **Lines 282-309 (`runAndReport`, `flushOutbox`):** Sends 1 report email via Resend with SHA-256 idempotency key; on failure stores up to 10 reports in DO `outbox` and flushes before next run.
- **Note on Letterboxd wait experiment (`6990e5f4` -> `e00f1eb1`, 2026-12-23):** Commit `6990e5f4` briefly added a Letterboxd score waiting gate in `blast.mjs` for film reviews, then `e00f1eb1` reverted all 12 files 4 minutes later. `blast.mjs` at `30bf5551` has zero Letterboxd dependency.

### `social-blast-worker/platforms.mjs` (361 lines)
- **Lines 37-47 (`scrub`):** Redacts `BLUESKY_APP_PASSWORD`, `THREADS_ACCESS_TOKEN`, `FB_PAGE_ACCESS_TOKEN`, `IG_ACCESS_TOKEN`, `BUFFER_API_KEY`, `RESEND_API_KEY`, `WEBSUB_SECRET`, and `__extraSecrets`, truncates to 600 chars.
- **Lines 53-70 (`call`):** 20s `AbortSignal.timeout(20000)`. Network/timeout errors set `maybePosted: final`. HTTP non-2xx sets `maybePosted: false`.
- **Lines 83-139 (Bluesky):** `blueskyFacets()` computes UTF-8 byte offsets for URLs and `#tags`. `blueskySession()` calls `com.atproto.server.createSession` (once per run). `postBluesky()` optionally uploads thumbnail (`<= 1,000,000` bytes via `com.atproto.repo.uploadBlob`), creates `app.bsky.feed.post` with `app.bsky.embed.external` (`final: true`).
- **Lines 143-195 (Threads):** `POST graph.threads.net/v1.0/{user}/threads` (`media_type: 'TEXT'`, `link_attachment`, optional `topic_tag`), polls container status up to 5x3s, `POST /{user}/threads_publish` (`final: true`), fetches `permalink`. `refreshThreadsToken()` calls `graph.threads.net/refresh_access_token?grant_type=th_refresh_token`.
- **Lines 199-205 (Facebook):** `POST graph.facebook.com/{version}/{pageId}/feed` with `message`, `link`, `access_token` (`final: true`).
- **Lines 210-256 (Instagram):** Selects `instagramImageUrl` (1080x1350 branded JPEG, now design v4 in `94dbe38d` with edge-to-edge art, crown left, section-only right, no kind label) else `imageUrl` (1200x675 JPEG). Requires `https://` public URL (Meta fetches it). `POST /{igGraphHost}/{version}/{igUserId}/media`, polls `status_code` up to 6x3s, `POST /media_publish` (`final: true`), fetches `permalink`.
- **Lines 260-343 (Buffer):** GraphQL `createPost` (`schedulingType: 'automatic'`, `mode: 'shareNow'`) to `https://api.buffer.com` (`final: true`). Reads `result.errors` and `MutationError` (Buffer returns HTTP 200 on refused mutations).
  - `postX`: `BUFFER_X_CHANNEL_ID` (URL in text).
  - `postSubstack`: `BUFFER_SUBSTACK_CHANNEL_ID` + `metadata.substack.linkAttachment`.
  - `postLinkedin`: `BUFFER_LINKEDIN_CHANNEL_ID` (URL in text, copy from Facebook).
  - `postTiktok`: **PARKED**, sends `assets: [{ image: { url } }]`, `metadata.tiktok.title` (90-char cap).

### `social-blast-worker/copy-engine.mjs` (333 lines at `30bf5551`)
- **Lines 28-40:** `LIVE_PLATFORMS = ['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin']`; `DRAFT_PLATFORMS = ['x', 'substack', 'linkedin', 'youtube']`; `ALL_PLATFORMS = ['bluesky', 'threads', 'facebook', 'instagram', 'x', 'substack', 'linkedin', 'youtube']`; `PARKED_PLATFORMS = ['tiktok']`.
- **Lines 50-62 (`trackedLink`):** Appends `utm_source=<platform>&utm_medium=social&utm_campaign=autopost` to same-host links (leaves YouTube links untagged).
- **Lines 74-115 (`HASHTAG_PLATFORMS`, `threadsTopic`, `titleHashtag`, `withHashtag`):** Adds 1 `#WorkTitle` hashtag on `instagram`/`tiktok` (if fits limit); sets `topic_tag` (max 50 chars, no `.` or `&`) on `threads`.
- **Lines 124-152 (`CARD_PLATFORMS`, `SAME_TEXT_AS`, `sharedVariant`):** `CARD_PLATFORMS = Set(['bluesky', 'threads', 'facebook'])`. `SAME_TEXT_AS = { linkedin: 'facebook' }`.
- **Lines 160-184 (`PLATFORM_LIMITS`, `platformLength`):** Bluesky 300 graphemes (`Intl.Segmenter`); X 280 weighted chars (URLs = 23 chars); Threads 500 chars; IG 2,200 chars; LinkedIn 3,000 chars; Facebook 2,000 (house); Substack 1,500 (house); YouTube 1,500 (house); TikTok 2,200.
- **Lines 303-325 (PR #327 updates `07a55633`, `5364d705`):**
  - Line 304: filters out both `t.retired` and `t.paused` (`paused` rests a template while preserving `approved: true`).
  - Line 319: third rotation fallback changed from `() => pool.length === 1` to `() => true` so a story that only fits the last-used template (e.g., lacking `{{summary}}`) repeats it rather than being blocked.

### `social-blast-worker/report.mjs` (107 lines)
- Imports `../src/lib/automation-email.mjs`. Renders HTML + plain text report; adds one-tap intent URLs for drafted X (`x.com/intent/post`), LinkedIn (`linkedin.com/feed/?shareActive=true`), and YouTube Community (`YOUTUBE_COMMUNITY_URL`); uses `Idempotency-Key: social-blast-<key>` on Resend.

### `social-blast-worker/templates.json` (136 lines at `30bf5551`, updated in `4a197371`, `07a55633`, `5364d705`)
- `typeMap` updated (`4a197371`): `Review -> review`, `Analysis -> analysis`, `News -> news`, `Editorial -> story`, `Video -> video` (replaces `"Announcement": "news"`).
- Owner-authored rewrite (`5364d705`, 2026-12-22): 33 new owner-written social templates (`andrew-*`) + 8 YouTube Community templates (`andrew-*-yt-*`) + 6 retained earlier social templates (`2026-11-07`). 70 retired AI templates and 49 older YouTube templates removed; 60 original placeholder drafts kept with `"retired": true`.

---

## 2. Verification of `BeUnconventionalHQ/scripts/automation-portability.md`

`automation-portability.md` (committed in `cbfd882c`, Nov 2026) is **stale and no longer sufficient** to clone HQ automation safely after HQ PRs #314-#327 (`803438d3`..`30bf5551`).

| Drift Area | What `automation-portability.md` Says | Actual State in HQ (`30bf5551`) | Risk If Followed Verbatim |
| --- | --- | --- | --- |
| Live-by-default flags | Implies dry-run until owner flips switches | `social-blast-worker/wrangler.jsonc` has `LIVE_PLATFORMS: "bluesky,threads,facebook,instagram,x,substack,linkedin"`; `dispatch-kit-worker/wrangler.jsonc` has `CREATE_DRAFTS: "true"` | A cloned Worker immediately attempts live posts & Kit drafts unless reset |
| Missing platform secrets & vars | Lists only `BLUESKY_*`, `THREADS_*`, `FB_*`, `KIT_API_KEY` | Also requires `IG_USER_ID`, `IG_ACCESS_TOKEN`, `IG_GRAPH_HOST`, `GRAPH_API_VERSION`, `BUFFER_API_KEY`, `BUFFER_{X,SUBSTACK,LINKEDIN,TIKTOK}_CHANNEL_ID`, `WEBSUB_SECRET`, `RESEND_API_KEY`, `YOUTUBE_COMMUNITY_URL` | Missing credentials cause `not-configured` errors or broken alerts |
| Missing `dispatch-kit-worker` vars | Mentions `KIT_EMAIL_TEMPLATE_ID`, `KIT_TOPICS_FIELD`, `KIT_FORM_ID` | Also requires `LAYOUT`, `PERSONALIZE`, `NEWSLETTER_TIMEZONE`, `KIT_DRAFT_URL`, `MAX_STORIES`, `FIRST_WINDOW_DAYS` | Incorrect timezone/layout or failed Kit draft links |
| Hardcoded service binding | Notes changing `services` in `wrangler.jsonc` | `worker.mjs` in both Workers hardcodes `env.HQ_SITE` (`siteFetch`) | Renaming binding in `wrangler.jsonc` breaks datacenter fetch unless `worker.mjs` matches |
| Cross-directory relative imports | Treats `social-blast-worker/` and `dispatch-kit-worker/` as self-contained | Both import `../src/lib/automation-auth.mjs` and `../src/lib/automation-email.mjs`; `kit-draft.mjs` also imports `../src/lib/issue-week.ts` and `../src/lib/dispatch-fyc.ts` | Copying Worker folders alone fails Wrangler bundling |
| Expanded `/dispatch.json` & classifier contract | Claims `dispatchJsonItem()` in `dispatch-feed.ts` is the contract | `/dispatch.json` now requires `story-type.ts` unified classification (`classifyArticle`), `createBoxRenderer` outputs (`featuredHtml`, `latestHtml`, `alsoHtml`, headings, issue marker, editor note), `upcomingEvent`, `fyc` (`FycDispatchBlock`), `workTitle`, `instagramImageUrl` (design v4, section-only), `noSocial`, and `topic` | `dispatch-kit-worker` throws `missing its story boxes` and `social-blast-worker` loses IG cards, Threads topics, unified labels, and `noSocial` guard |
| Image & Letterboxd pipelines | Not mentioned | Requires `sync-dispatch-images.mjs` (1200x675 composed JPEGs), `sync-instagram-images.mjs` (1080x1350 Puppeteer v4 cards), `public/dispatch/` static art (`header-v3`, `fallback-v2`, `crown-a1`), and optional `sync-letterboxd.mjs` (`letterboxd-ratings.json`) | Newsletter falls back to generic fallback art and IG falls back to 16:9 |
| Brand-coupled site libs | Claims only `dispatch-feed.ts` and `dispatch-topics.ts` differ | `src/lib/newsletter-prefs.ts` hardcodes `LINK_FROM = 'noreply@beunconventionalhq.com'` and `'THE HQ DISPATCH'`; `src/lib/automation-gateway.ts` hardcodes `HeyThisIsAndrew/BeUnconventionalHQ` and `https://beunconventionalhq.substack.com`; `src/lib/letterboxd.ts` hardcodes `beunconventionalhq.com/intel/` | Cloned sites send HQ sender emails or dispatch to HQ repo |
