# Agent C Findings Slice: Content Ingestion, Social Publishing, Newsletter Automation, and Content Lifecycle

- **Author:** Agent C (`automation-hub`)
- **Audit Date:** 2026-12-23 (refreshed for HQ PRs #322-#327)
- **HQ Commits Inspected:** `origin/main` (`30bf55518e2681ca158e3a15c804ec0d3de14f15`, PRs #322-#327 merged; local branch `feat/newsletter-banner` WIP: `HomeSpotlightBar.astro`, `articles.json`, `?? yt-vb4YjO1vWw8.webp`)
- **Monorepo Commit Inspected:** local `main` (`7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`, `[ahead 6, behind 52]` vs `origin/main` `32671c8`)

---

## CONTENT-001

- **ID:** CONTENT-001
- **Priority:** P0
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts:12-63` accepts any unauthenticated `POST` request without checking `x-hub-signature` or `WEBSUB_SECRET`, reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `cloudflare:workers` `env`, ignores XML body contents (`await request.text()` discarded), and returns `200 OK` even when GitHub dispatch fails. Contrast with `BeUnconventionalHQ/src/pages/api/youtube-webhook.ts:22-98` (live on `30bf5551`), which verifies HMAC-SHA1 via `crypto.subtle.verify`, validates `<yt:videoId>` / `<at:deleted-entry`, and returns `500` on dispatch errors.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, `.github/workflows/renew-websub.yml`
- **Affected Routes:** `/api/youtube-webhook`
- **Existing Behavior:** Any external caller can `POST /api/youtube-webhook` with an arbitrary body and trigger `repository_dispatch` (`content-published`) if `GITHUB_DISPATCH_TOKEN` is populated; conversely, under Cloudflare Workers runtime where secrets live on `cloudflare:workers` `env` rather than `process.env`, legitimate YouTube WebSub pings silently no-op and return `200`. `renew-websub.yml:35-38` logs only a warning instead of failing when the hub rejects renewal.
- **Expected Behavior:** `POST /api/youtube-webhook` verifies `x-hub-signature` (`sha1=<40-hex>`) using constant-time `crypto.subtle.verify('HMAC', SHA-1)` against `env.WEBSUB_SECRET` from `cloudflare:workers`, filters payloads for `<yt:videoId>` or `<at:deleted-entry`, returns `403` on missing/invalid signatures and `500` on GitHub API failures (enabling hub retry), and `GET` returns `400` unless `hub.mode` and `hub.challenge` are valid. `renew-websub.yml` exits non-zero (`--fail-with-body`) on subscription failure.
- **Root Cause:** Initial monorepo webhook scaffold omitted HQ's `SECURITY-008` constant-time HMAC verification (`33e072e3`, merged in PR #322) and Workers runtime `env` binding pattern.
- **Recommended Solution:** Extract a shared, parameterized WebSub handler factory into `@andrew/content-pipeline` (taking `repo`, `workflowOrDispatch`, `sourceTag`) using HQ's constant-time `crypto.subtle.verify` implementation, wire `cloudflare:workers` `env` in `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`, and update `.github/workflows/renew-websub.yml` to use `curl --fail-with-body --retry 3`.
- **Dependencies:** `@andrew/content-pipeline`, `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` Worker secrets.
- **Migration Risks:** Low; adding strict HMAC verification requires confirming `WEBSUB_SECRET` in GitHub Actions (`renew-websub.yml`) matches the Cloudflare Worker secret before enabling, or valid YouTube pings will receive `403`.
- **Acceptance Criteria:** Unsigned or wrongly signed `POST /api/youtube-webhook` returns `403`; validly signed payload without `<yt:videoId>` returns `200` without calling GitHub; validly signed payload with `<yt:videoId>` triggers targeted GitHub dispatch; GitHub non-2xx returns `500`; `renew-websub.yml` fails red on HTTP 4xx/5xx.
- **Required Regression Tests:** Unit test covering missing signature (`403`), bad signature (`403`), valid HMAC-SHA1 with non-video XML (`200`, zero dispatch), valid HMAC-SHA1 with `<yt:videoId>` (`200`, dispatch called), valid HMAC-SHA1 with GitHub 502 (`500`), and `GET` challenge handshake (`200` / `400`).
- **Required Owner Input:** Confirm `WEBSUB_SECRET` and `GITHUB_DISPATCH_TOKEN` are provisioned on the `hey-this-is-andrew` Cloudflare Worker and GitHub repo secrets.

---

## CONTENT-002

- **ID:** CONTENT-002
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `.github/workflows/sync-substack.yml:13-27` and `.github/workflows/sync-youtube.yml:13-27` both subscribe to `repository_dispatch: types: [content-published]` without an `if:` filter on `github.event.client_payload.source`. Meanwhile `.github/workflows/sync-instagram.yml:12-14` uses `concurrency: group: sync-instagram` instead of `content-sync-push`, risking non-fast-forward push collisions on `main`. Contrast with `BeUnconventionalHQ/.github/workflows/sync-articles.yml:23`, `sync-youtube.yml:69`, and `sync-instagram.yml:77` (`30bf5551`) which filter `source` and share `concurrency: content-sync-push`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `.github/workflows/sync-substack.yml`, `.github/workflows/sync-youtube.yml`, `.github/workflows/sync-instagram.yml`
- **Affected Routes:** N/A (CI/CD sync workflows)
- **Existing Behavior:** A `content-published` dispatch with `source: 'youtube-websub'` triggers both `sync-youtube.yml` and `sync-substack.yml`. `sync-instagram.yml` runs outside `content-sync-push` and pushes without `git pull --rebase`, risking push failures when overlapping with hourly YouTube/Substack syncs.
- **Expected Behavior:** Each `repository_dispatch` sync workflow filters on its own `client_payload.source` (and target `site`), and all workflows committing to `main` share `concurrency: { group: content-sync-push, cancel-in-progress: false }` with `ref: main` checkout and `git pull --rebase`.
- **Root Cause:** Monorepo sync workflows were added incrementally without adopting HQ's unified `content-sync-push` concurrency contract and `source` dispatch guards.
- **Recommended Solution:** Add `if: github.event_name != 'repository_dispatch' || github.event.client_payload.source == '<source>'` (plus optional `site` filter) to monorepo sync workflows, move `sync-instagram.yml` into `concurrency: group: content-sync-push`, and standardize `ref: main` checkout + `git pull --rebase`.
- **Dependencies:** `CONTENT-001` (`youtube-webhook.ts` payload `source` field).
- **Migration Risks:** Minimal; ensure `client_payload.source` values emitted by webhooks match the workflow `if:` expressions exactly.
- **Acceptance Criteria:** Dispatching `source: 'youtube-websub'` runs only YouTube sync; overlapping scheduled Instagram and YouTube runs serialize cleanly under `content-sync-push` with zero non-fast-forward push errors.
- **Required Regression Tests:** Static workflow lint test (mirroring `BeUnconventionalHQ/scripts/sync-wiring.test.mjs`) asserting shared concurrency group, `ref: main`, `cancel-in-progress: false`, and `source` dispatch filters across all sync workflows.
- **Required Owner Input:** None.

---

## CONTENT-003

- **ID:** CONTENT-003
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs:129-148` (`mergeVideos`) is strictly append/update-only over the rolling 15-item public Atom feed (`UULFNn5badDO7pbspeS6noInCw`), never retires videos deleted or set private on YouTube, lacks file locking (`withFileLock`), lacks atomic temp-file writes, and stores un-namespaced flat records without `creatorId`/`brandId`/`visibility`/`syncState`. Contrast with `BeUnconventionalHQ/scripts/sync-youtube.mjs:396-425` (`30bf5551`), which uses YouTube Data API v3 pagination + 50% completeness safety floor to flip disappeared videos to `contentStatus: 'retired'` with `retiredAt`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-youtube.mjs`, `packages/content-pipeline/src/`
- **Affected Routes:** `/`, `/latest/`, `/brands/`
- **Existing Behavior:** If a long-form video is deleted or made private on `@HeyThisIsAndrew`, it stays in `sites/hey-this-is-andrew/src/data/videos.json` permanently as a broken card; non-atomic `fs.writeFileSync` without `withFileLock` can corrupt JSON on concurrent runs.
- **Expected Behavior:** Consolidated YouTube ingestion in `@andrew/content-pipeline` supports both API-backed full-channel sync (with 50%-floor retirement + `thumbnailVersion` ETag + Shorts/live classification) and Atom-feed fallback, writes atomically under `withFileLock`, validates `expectedChannelId`, and emits the normalized content envelope (`creatorId`, `brandId`, `source`, `externalId`, `visibility`, `syncState`).
- **Root Cause:** Personal site YouTube sync was written as a lightweight standalone Atom script before `@andrew/content-pipeline` existed.
- **Recommended Solution:** Port HQ's battle-tested YouTube client (`src/lib/platforms/youtube.ts`), thumbnail versioning (`src/lib/thumbnail-version.ts`), and safety-floored retirement logic into `@andrew/content-pipeline/src/youtube/`, parameterized by creator config (`channelId`, `includeShorts`, `retirementFloor`).
- **Dependencies:** `@andrew/content-pipeline`, `YOUTUBE_API_KEY` (optional if staying on Atom fallback, required for full pagination + retirement).
- **Migration Risks:** Medium; transitioning from Atom-only to API-backed sync changes the record shape unless a migration adapter preserves existing `videos.json` fields consumed by personal site templates.
- **Acceptance Criteria:** Synced video removed/privated on YouTube transitions to `visibility: 'retired'` when fetch returns `>= 50%` of known items; simulated `< 50%` partial API outage preserves all published videos loudly; atomic write + file lock used on every `--execute`.
- **Required Regression Tests:** Offline unit tests for safety-floored retirement (`>=50%` vs `<50%`), channel ID mismatch rejection, Shorts/live detection, `_live.jpg` normalization, and atomic snapshot merge.
- **Required Owner Input:** Confirm whether `@HeyThisIsAndrew` should use `YOUTUBE_API_KEY` (same GCP project quota or separate key) for full upload pagination and retirement.

---

## CONTENT-004

- **ID:** CONTENT-004
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs:43-44` hardcodes `CCC_INSTAGRAM_ACCESS_TOKEN` and `CCC_INSTAGRAM_USER_ID` into a single `instagram-feed.json` store; `.github/workflows/deploy.yml:61-66` invokes `sync:instagram` inline during GitHub Pages deploy (`continue-on-error: true`) without committing downloaded assets back to Git; `.github/workflows/refresh-token.yml:21-26` runs `scripts/refresh-instagram-token.mjs` monthly without verifying persistence of rotated tokens back to GitHub secrets.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `.github/workflows/sync-instagram.yml`, `.github/workflows/deploy.yml`, `.github/workflows/refresh-token.yml`
- **Affected Routes:** `/`, `/ccc/`, `/brands/sip-the-magic/`
- **Existing Behavior:** Only Capture Create Caffeinate's Instagram account can sync via `sync-instagram.mjs`; adding Sip the Magic or client Instagram feeds would collide on `instagram-feed.json` and `src/assets/instagram/` unless parameterized by `brandId`. Running `sync:instagram` inside `deploy.yml` creates non-deterministic builds that differ from the committed repo state.
- **Expected Behavior:** Parameterized Instagram sync in `@andrew/content-pipeline` accepts `--brand <brandId>` / config entry with isolated `tokenEnv`, `expectedAccountId`, `outJson`, and `mediaDir`, skips writes when only CDN URL signatures rotated (`stableShape` from HQ `sync-instagram.mjs:277-283`), and runs strictly in dedicated sync workflows (never mutating assets mid-deploy).
- **Root Cause:** Single-account MVP assumption prior to multi-brand expansion (CCC + Sip the Magic + future creators).
- **Recommended Solution:** Move Instagram sync to `@andrew/content-pipeline/src/instagram/` combining HQ's `stableShape` diff suppression + `is_shared_to_feed` handling + orphan pruning with monorepo's high-res WebP & optional Reel MP4 download; remove inline `sync:instagram` from `deploy.yml`.
- **Dependencies:** Creator config schema (`brandId`, credential env var names), `sync-instagram.yml`.
- **Migration Risks:** Low; ensure existing `src/assets/instagram/*.webp` filenames remain stable during refactor so CCC pages see zero broken images.
- **Acceptance Criteria:** Running sync for two separate Instagram brands writes to separate JSON snapshots and asset folders with zero cross-brand records; signature-only re-fetches produce zero Git diff; `deploy.yml` builds purely from committed artifacts.
- **Required Regression Tests:** Unit tests for `stableShape` signature suppression, `brandId` account isolation, failed API fetch preserving existing self-hosted media, and orphan pruning bounded strictly to the target brand's directory.
- **Required Owner Input:** Confirm Meta credentials/account IDs per brand (CCC vs. Sip the Magic) and verify how `refresh-token.yml` persists refreshed tokens (GitHub Secrets API vs. manual rotation alert).

---

## CONTENT-005

- **ID:** CONTENT-005
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** HQ PR #327 introduced two valuable inbound capabilities not yet parameterized or ported to `@andrew/content-pipeline`: (1) `BeUnconventionalHQ/src/lib/story-type.ts` (`4a197371`) unifies content format classification (`REVIEW`, `ANALYSIS`, `EDITORIAL`, `NEWS`, `EVENT`, `INTERVIEW`, `Q&A`, `REACTION`, `FIRST IMPRESSION`, `VLOG`) across site cards, social posts, Instagram cards, and newsletter, while `packages/content-pipeline/src/substack/transform.ts:442-475` still uses the older `mapContentType` guesser (lacking `Editorial` and matching `"trailer"` as `Announcement`); (2) `BeUnconventionalHQ/scripts/sync-letterboxd.mjs:10,22` (`ac2dafa7`) hardcodes `https://letterboxd.com/beunconhq/rss/` and writes via non-atomic `writeFileSync` without `withFileLock`, and `src/lib/letterboxd.ts:41` hardcodes `beunconventionalhq.com/intel/`.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** HQ `30bf55518e2681ca158e3a15c804ec0d3de14f15` / Monorepo `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `BeUnconventionalHQ/src/lib/story-type.ts`, `BeUnconventionalHQ/scripts/sync-letterboxd.mjs`, `BeUnconventionalHQ/src/lib/letterboxd.ts`, `packages/content-pipeline/src/substack/transform.ts`
- **Affected Routes:** `/intel/*`, `/writing/*`, `/dispatch.json`
- **Existing Behavior:** Monorepo `@andrew/content-pipeline` classifies `"Editorial"` posts inconsistently with HQ (`4a197371`) and misclassifies `"Trailer"` topic tags as `"Announcement"`. HQ's Letterboxd sync cannot be reused by another film/creator site without code edits and risks partial writes without file locking.
- **Expected Behavior:** `@andrew/content-pipeline` exports the unified `story-type.ts` classifier (`classifyStory`, `classifyArticle`, `labelProblem`) so site cards, social posts, and newsletters never disagree; optional Letterboxd RSS adapter accepts `{ handle, siteArticlePrefix, outPath }` and writes atomically under `withFileLock`.
- **Root Cause:** PR #327 fixes landed directly in `BeUnconventionalHQ` after `@andrew/content-pipeline` was extracted into the monorepo.
- **Recommended Solution:** Port `story-type.ts` and `scripts/story-type.test.mjs` into `@andrew/content-pipeline/src/classify/`, wire `transform.ts` to use it, and extract an opt-in parameterized Letterboxd RSS sync helper with atomic writes + `withFileLock`.
- **Dependencies:** `@andrew/content-pipeline`.
- **Migration Risks:** Low; porting `story-type.ts` only improves accuracy and preserves `"Story"` fallback for unlabelled pieces.
- **Acceptance Criteria:** `@andrew/content-pipeline` passes all HQ `story-type.test.mjs` assertions (including `Editorial` with `Trailer` tag resolving to `EDITORIAL`, never `NEWS` or `ANNOUNCEMENT`); Letterboxd sync accepts CLI/config handle + domain prefix and uses atomic temp-file rename + file lock.
- **Required Regression Tests:** Port `BeUnconventionalHQ/scripts/story-type.test.mjs` and `scripts/letterboxd.test.mjs` into `@andrew/content-pipeline` with multi-brand domain tests.
- **Required Owner Input:** Confirm whether any site besides HQ needs the optional Letterboxd RSS ratings adapter.

---

## PUBLISHING-001

- **ID:** PUBLISHING-001
- **Priority:** P0
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/scripts/automation-portability.md:1-22` (last touched in `cbfd882c`, Nov 2026) claims cloning `social-blast-worker/` and `dispatch-kit-worker/` only requires changing 9 table rows and setting `BLUESKY_*`, `THREADS_*`, `FB_*`, and `KIT_API_KEY`. Line-by-line inspection at `30bf5551` proves: (1) `social-blast-worker/wrangler.jsonc:24` has `"LIVE_PLATFORMS": "bluesky,threads,facebook,instagram,x,substack,linkedin"` (switched on in `16bc5aeb`) and `dispatch-kit-worker/wrangler.jsonc:18` has `"CREATE_DRAFTS": "true"`; (2) `social-blast-worker/worker.mjs:20,42` and `report.mjs:9` import `../src/lib/automation-auth.mjs` and `../src/lib/automation-email.mjs` and hardcode `env.HQ_SITE`; (3) `dispatch-kit-worker/kit-draft.mjs:25-26` imports `../src/lib/issue-week.ts` and `../src/lib/dispatch-fyc.ts`; (4) `automation-portability.md` omits Instagram (`IG_*`), Buffer (`BUFFER_*`), `LAYOUT`, `PERSONALIZE`, `NEWSLETTER_TIMEZONE`, PR #327's `story-type.ts` + `paused` templates + v4 Instagram cards (`INSTAGRAM_CARD_DESIGN = 4`), and the expanded `/dispatch.json` contract (`featuredHtml`, `latestHtml`, `workTitle`, `instagramImageUrl`, `noSocial`, `upcomingEvent`, `fyc`).
- **Relevant Repository:** `BeUnconventionalHQ` (and target `hey-this-is-andrew` monorepo)
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15` (drift accumulated across `803438d3`..`30bf5551`)
- **Affected Files:** `BeUnconventionalHQ/scripts/automation-portability.md`, `BeUnconventionalHQ/social-blast-worker/{worker.mjs,copy-engine.mjs,report.mjs,templates.json,wrangler.jsonc}`, `BeUnconventionalHQ/dispatch-kit-worker/{worker.mjs,kit-draft.mjs,wrangler.jsonc}`
- **Affected Routes:** `POST /blast`, `POST /draft`, `/dispatch.json`
- **Existing Behavior:** Following `automation-portability.md` verbatim to onboard a second creator either fails Wrangler bundling (missing relative `../src/lib/*` imports), fails at runtime (broken `env.HQ_SITE` binding or missing `/dispatch.json` box fields), or dangerously deploys with `LIVE_PLATFORMS` and `CREATE_DRAFTS` already enabled.
- **Expected Behavior:** Shared Worker engine lives in an installable workspace package (`@andrew/automation-engine`) with zero relative `../src/lib/` escapes and generic `env.SITE_WORKER` binding; every scaffolded creator Worker defaults strictly to `"LIVE_PLATFORMS": ""`, `"CREATE_DRAFTS": "false"`, and `"approved": false` templates; portability guide/CLI matches all 12 Mandatory Publishing Safeguards.
- **Root Cause:** Rapid HQ feature additions across PRs #314-#327 (Instagram v4 cards, Buffer channels, LinkedIn copy sharing, channel-original opt-out, FYC module, ISO week numbering, unified `story-type.ts`, `paused` templates) evolved the Workers after `automation-portability.md` was written in `#296`.
- **Recommended Solution:** Extract `blast.mjs`, `copy-engine.mjs` (including `paused` and repeat fallback), `platforms.mjs`, `report.mjs`, `kit-draft.mjs`, `automation-auth.mjs`, and `automation-email.mjs` into `@andrew/automation-engine`; scaffold per-creator Worker wrappers with safe-by-default flags and explicit config validation on startup.
- **Dependencies:** Monorepo consolidation of HQ, creator configuration contract (`ARCHITECTURE-TARGET.md`).
- **Migration Risks:** High if HQ's live Worker is replaced carelessly: must preserve HQ's `BlastState` Durable Object class name (`BlastState`), object name (`social-blast-v1`), and Worker name (`hq-social-blast`) during extraction so zero dedup state is lost.
- **Acceptance Criteria:** New creator Worker scaffold compiles cleanly with zero external relative imports, boots with `LIVE_PLATFORMS=""` and `CREATE_DRAFTS="false"`, passes all 12 publishing safeguard tests, and rejects unapproved templates on live runs.
- **Required Regression Tests:** Port and extend `BeUnconventionalHQ/scripts/social-blast.test.mjs` and `scripts/dispatch-kit.test.mjs` into `@andrew/automation-engine` plus a scaffold safety test asserting default `LIVE_PLATFORMS === ""`, `CREATE_DRAFTS === "false"`, and zero `approved: true` starter templates.
- **Required Owner Input:** Confirm whether `hey-this-is-andrew` personal site wants social-blast enabled at all (default recommendation: keep disabled / dry-run only until explicitly requested).

---

## PUBLISHING-002

- **ID:** PUBLISHING-002
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/social-blast-worker/wrangler.jsonc:5,53-56` binds `BLAST_STATE` to Durable Object SQLite class `BlastState` on Worker `hq-social-blast` (`OBJECT_NAME = 'social-blast-v1'` in `worker.mjs:26`), storing `seeded`, `item:<guid>`, `rot:<platform>:<type>`, `threads:token`, `outbox`, and `alert:fatal`. `dispatch-kit-worker/wrangler.jsonc:5,39-42` binds `KIT_STATE` to `KitDraftState` (`dispatch-kit-v1`). Deploying a newly named Worker or resetting migrations without migrating state loses all dedup history and the refreshed Threads token.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/social-blast-worker/{worker.mjs,blast.mjs,wrangler.jsonc}`, `BeUnconventionalHQ/dispatch-kit-worker/{worker.mjs,wrangler.jsonc}`
- **Affected Routes:** `POST /blast`, `POST /draft`, scheduled crons
- **Existing Behavior:** State is bound tightly to the exact Cloudflare Worker name (`hq-social-blast`, `hq-dispatch-kit`), Durable Object class name (`BlastState`, `KitDraftState`), and SQLite migration tag (`v1`).
- **Expected Behavior:** Cutover of HQ into the monorepo preserves existing `hq-social-blast` and `hq-dispatch-kit` Worker names and DO SQLite namespaces in place (or executes a verified state export/import + initial-seed verification before enabling triggers), guaranteeing zero duplicate posts and uninterrupted Threads daily token refresh.
- **Root Cause:** Cloudflare Durable Object storage is scoped per Worker script and DO class migration.
- **Recommended Solution:** Keep exact Worker names (`hq-social-blast`, `hq-dispatch-kit`), DO bindings (`BLAST_STATE`, `KIT_STATE`), class names (`BlastState`, `KitDraftState`), and migration tag (`v1`) during monorepo cutover; add a read-only `/state-export` (HMAC-authenticated) or pre-cutover `--inspect` check proving previously posted GUIDs remain settled; if any legacy KV dedup namespace exists, import its keys into DO storage as settled prior to cutover.
- **Dependencies:** `PUBLISHING-001`, Milestone 0 HQ consolidation plan (`HQ-BASELINE-AND-MIGRATION.md`).
- **Migration Risks:** High: renaming the Worker or dropping `migrations: [{ tag: "v1", new_sqlite_classes: ["BlastState"] }]` would create an empty DO. While `blast.mjs:134-142` would re-seed the current 20 feed items without posting them, any refreshed `threads:token`, `outbox`, or `rot:*` history would be lost, and if `seeded` were somehow pre-set without `item:<guid>` records, stories under 72h old would duplicate-post.
- **Acceptance Criteria:** Post-cutover `POST /blast` with `{"inspect": true}` returns `action: "nothing-new"` against HQ's live `/dispatch.json`, confirms `threads:token` present, and posts zero duplicates on the next cron tick.
- **Required Regression Tests:** Cutover dry-run test verifying pre-existing `item:<guid>` records block reposting even within `MAX_AGE_HOURS`, and `requeueForLive()` never clears `posted` or `unknown` statuses.
- **Required Owner Input:** Explicit owner approval before transferring `hq-social-blast` and `hq-dispatch-kit` deploy workflows from `BeUnconventionalHQ` repo to monorepo.

---

## PUBLISHING-003

- **ID:** PUBLISHING-003
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection + Official API Verification)
- **Evidence:** `BeUnconventionalHQ/social-blast-worker/wrangler.jsonc:32-42` and `platforms.mjs:258-343` route X (`6b10cbf28541f09ecb27caac`), Substack Notes (`6b10ccf88541f09ecb27d0b4`), and LinkedIn (`6b10cd1f8541f09ecb27d18f`) through a single Buffer Free-plan organization (cap: 3 channels, 8 lifetime connections/network). TikTok (`postTiktok`, `PARKED_PLATFORMS`) is blocked from Buffer without a paid plan or dropping a channel; direct X API charges `$0.20/post` with URL; direct TikTok Content Posting API restricts unaudited apps to private `SELF_ONLY` posts; YouTube Community has no public posting API.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/social-blast-worker/{platforms.mjs,copy-engine.mjs,wrangler.jsonc}`
- **Affected Routes:** `POST /blast` (outbound publishing)
- **Existing Behavior:** All 3 free Buffer slots on HQ's organization are consumed, leaving zero Buffer capacity for TikTok or additional creators under the same Buffer account.
- **Expected Behavior:** Each creator wanting Buffer-routed platforms (X, Substack Notes, LinkedIn, TikTok) brings their own isolated Buffer account and `BUFFER_API_KEY` (never sharing HQ's Buffer org), or uses zero-cost `Draft-only` mode (with one-tap `x.com/intent/post` and LinkedIn share intent links in the report email).
- **Root Cause:** Platform API economics (X pay-per-post, Substack closed API, TikTok audit gate) make Buffer the only compliant free aggregator, and Buffer Free caps organizations at 3 channels.
- **Recommended Solution:** Document the verified platform matrix in creator onboarding and default new creators to direct free APIs (Bluesky, Threads, Facebook Page, Instagram) + `Draft-only` for X/LinkedIn/Substack/YouTube Community unless the creator provides their own Buffer account credentials.
- **Dependencies:** Creator config schema, onboarding runbook (`CREATOR-ONBOARDING.md`).
- **Migration Risks:** Low; Buffer free-tier terms or GraphQL schema changes could affect `postBuffer()` (which already safely handles `MutationError` inside HTTP 200 responses).
- **Acceptance Criteria:** Platform status matrix accurately classifies all 9 platforms (`Operational`, `Dependent on Buffer`, `Draft-only`, `Configured but disabled`, `Unsupported`); new creator configs cannot accidentally inherit HQ's Buffer channel IDs.
- **Required Regression Tests:** Unit tests verifying missing `BUFFER_API_KEY` or channel IDs report `not-configured` without throwing, and `PARKED_PLATFORMS` (`tiktok`) cannot run even if listed in `LIVE_PLATFORMS`.
- **Required Owner Input:** Decide whether HQ wants TikTok to remain manual/parked or upgrade Buffer / swap one of the 3 channels.

---

## PUBLISHING-004

- **ID:** PUBLISHING-004
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/markdown-for-agents-worker/wrangler.toml:6-8` hardcodes `routes = [{ pattern = "beunconventionalhq.com/*", zone_name = "beunconventionalhq.com" }]`, and `src/index.js:29-46` deletes `Content-Length` and `ETag` when rewriting HTML to Markdown, but does not delete `Content-Encoding` (if origin returns a compressed header) and has no automated deploy workflow or unit tests in `.github/workflows/`.
- **Relevant Repository:** `BeUnconventionalHQ`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/markdown-for-agents-worker/{src/index.js,wrangler.toml,README.md}`
- **Affected Routes:** `beunconventionalhq.com/*` (when `Accept: text/markdown`)
- **Existing Behavior:** Worker is deployed manually via `wrangler deploy`, scoped exclusively to `beunconventionalhq.com/*`, and converts HTML via regex without tests.
- **Expected Behavior:** Reusable `htmlToMarkdown` helper lives in a shared package with unit tests, strips `Content-Encoding` alongside `Content-Length`/`ETag`, skips non-2xx/non-HTML/API responses, and is deployed per creator zone via CI only for sites opting into agent-readiness Markdown negotiation.
- **Root Cause:** Built as a quick standalone free-plan Cloudflare Worker for HQ's Agent Readiness check.
- **Recommended Solution:** Keep `markdown-for-agents` as an optional shared edge helper/Worker with per-site route config, delete `Content-Encoding` on converted responses, and add automated unit tests for `Accept: text/markdown` vs. `text/html` passthrough and `Vary: Accept`.
- **Dependencies:** Shared Worker deployment tooling (`scripts/cloudflare.mjs`).
- **Migration Risks:** Low; because it sits in front of the zone route, any uncaught exception would fail-closed unless `passThroughOnException` or try/catch fallback to origin `fetch(request)` is added.
- **Acceptance Criteria:** Non-markdown requests pass through untouched; `Accept: text/markdown` returns `text/markdown; charset=utf-8` with `Vary: Accept` and valid Markdown; converter errors fall back cleanly to HTML response.
- **Required Regression Tests:** Unit tests for `Accept` header routing, `Vary: Accept` preservation, HTML-to-Markdown conversion (headings, links, lists, entities), and fallback on non-HTML/error responses.
- **Required Owner Input:** Confirm which creator sites (beyond HQ) should opt into `Accept: text/markdown` edge negotiation.

---

## NEWSLETTER-001

- **ID:** NEWSLETTER-001
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** Several newsletter modules in `BeUnconventionalHQ` (`30bf5551`) hardcode HQ brand identity: (1) `src/lib/newsletter-prefs.ts:24,25,144` hardcodes `LINK_FROM = 'noreply@beunconventionalhq.com'`, `DOMAIN = 'HQ_NEWSLETTER_PREFS_V1'`, and `newsletterName = 'THE HQ DISPATCH'`; (2) `dispatch-kit-worker/kit-draft.mjs:180` and `src/lib/dispatch-topics.ts:23` hardcode `TOPICS = ['film', 'tv', 'games', 'events']`; (3) `email/hq-dispatch/template.html:11,204,234,246-252,304-368` and `fyc-module.liquid.html:23,51` hardcode HQ URLs, motto, social links, `"Next on the road to the Oscars"`, and `"Anaheim, CA 92805"`; (4) `src/lib/dispatch-feed.ts:52-55` hardcodes HQ static image paths (`header-v3`, `fallback-v2`, `crown-a1`).
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/src/lib/newsletter-prefs.ts`, `BeUnconventionalHQ/src/lib/dispatch-topics.ts`, `BeUnconventionalHQ/dispatch-kit-worker/kit-draft.mjs`, `BeUnconventionalHQ/email/hq-dispatch/{template.html,fyc-module.liquid.html}`
- **Affected Routes:** `/newsletter`, `/dispatch.json`, `/dispatch.xml`, `POST /draft`
- **Existing Behavior:** Reusing the newsletter engine for another creator would send preference links from `noreply@beunconventionalhq.com` titled `"Your THE HQ DISPATCH topics"`, force the 4 HQ topics (`film, tv, games, events`), and leak HQ footer links/address if templates are not manually edited in every file.
- **Expected Behavior:** Newsletter logic accepts a validated `NewsletterConfig` (`newsletterName`, `senderEmail`, `hmacDomain`, `topics[]`, `timeZone`, `kitFormId`, `kitTopicsField`, `postalAddress`, `fycEnabled`) so zero HQ strings exist in shared code; creator-specific Liquid templates live under each site's `email/` folder.
- **Root Cause:** Built first for HQ's launch (`#266`, `#272`, `#273`, `#296`) with partial parameterization in `wrangler.jsonc` vars.
- **Recommended Solution:** Parameterize `newsletter-prefs.ts`, `dispatch-topics.ts`, `dispatch-boxes.ts`, and `kit-draft.mjs` from creator config; enforce a CI check failing if any non-HQ site's built `/dispatch.json` or email template contains `beunconventionalhq.com` or `THE HQ DISPATCH`.
- **Dependencies:** Creator Configuration Contract (`ARCHITECTURE-TARGET.md`), `PUBLISHING-001`.
- **Migration Risks:** Low for HQ if HQ's config passes its exact current defaults (`noreply@beunconventionalhq.com`, `HQ_NEWSLETTER_PREFS_V1`, `['film','tv','games','events']`) so existing 48-hour signed preference links remain valid across deploy.
- **Acceptance Criteria:** Two distinct creator configs render independent `/dispatch.json` feeds, preference emails, and Kit drafts with zero cross-brand strings or hardcoded topics; HQ's existing `hq-dispatch-email.test.mjs` and `dispatch-kit.test.mjs` remain 100% green.
- **Required Regression Tests:** Cross-brand isolation test verifying Creator B's `prefsEmail()`, `signPrefsToken()` (rejected by Creator A's verifier), `fillSlots()` with custom topics, and rendered email HTML contain zero HQ identifiers.
- **Required Owner Input:** Confirm which additional sites (if any) will opt into the Kit newsletter module; keep strictly optional (off by default).

---

## NEWSLETTER-002

- **ID:** NEWSLETTER-002
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** (1) `BeUnconventionalHQ/dispatch-kit-worker/wrangler.jsonc:27-30` keeps `"PERSONALIZE": "false"` pending live Kit Liquid verification (`#278`), even though `NewsletterForm.astro` and `/newsletter.astro` actively collect per-reader topic toggles (`Film`, `TV`, `Games`, `Events`) and save them to Kit's `hq_topics` field; (2) `email/hq-dispatch/template.html:364` and `scripts/hq-dispatch.md:497-500` document that `"Anaheim, CA 92805"` is city + ZIP only, whereas US CAN-SPAM requires a valid physical street address, PO box, or registered private mailbox; (3) `email/hq-dispatch/fyc-module.liquid.html:51` hardcodes `"Next on the road to the Oscars"`, which will be inaccurate if an Emmys FYC season activates.
- **Relevant Repository:** `BeUnconventionalHQ`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/dispatch-kit-worker/wrangler.jsonc`, `BeUnconventionalHQ/email/hq-dispatch/template.html`, `BeUnconventionalHQ/email/hq-dispatch/fyc-module.liquid.html`, `BeUnconventionalHQ/scripts/hq-dispatch.md`
- **Affected Routes:** `/newsletter`, Kit email broadcasts
- **Existing Behavior:** Subscribers can select topics on `/newsletter` and receive confirmation `"Your next issue follows these topics"`, yet every weekly draft currently ships identical 1-per-topic slots (`PERSONALIZE: "false"`) until Kit's Liquid `{% case hq_c %}` rendering is verified in a live test send. Email footer lacks a street/PO box address.
- **Expected Behavior:** Either verify Kit's Liquid rendering of `personalizedSlots()` on a test broadcast and flip `PERSONALIZE: "true"`, or align `/newsletter` UI copy until enabled; replace city/ZIP footer with a compliant PO box or registered private mailbox before public list growth; parameterize the FYC milestone eyebrow from `awardsBody` (e.g., `"Next on the road to the Oscars"` vs. `"Next on the road to the Emmys"`).
- **Root Cause:** `#278` live Kit Liquid send verification was deferred during launch, and PO box setup is an owner operational step.
- **Recommended Solution:** Run a 1-subscriber Kit test broadcast with `PERSONALIZE: "true"` (verifying Kit preserves `{% capture %}` / `{% raw %}` / `{% case %}` blocks without stripping HTML tables), parameterize `fyc-module.liquid.html:51` via `milestone_eyebrow`, and require a valid physical postal address field in `NewsletterConfig` for all creators.
- **Dependencies:** Kit account test send; owner PO box / private mailbox registration.
- **Migration Risks:** Low; testing on an internal-only segment in Kit carries zero subscriber exposure.
- **Acceptance Criteria:** Test send in Kit renders the exact topic-filtered boxes for a 2-topic test subscriber without Gmail clipping (`<102 KB`); footer carries a CAN-SPAM compliant physical address; FYC module milestone header adapts per `awardsBody`.
- **Required Regression Tests:** `dispatch-kit.test.mjs` test asserting `personalizedSlots()` covers all 15 topic masks with `{% raw %}` escaping and `<102 KB` payload size; `hq-dispatch-email.test.mjs` test checking dynamic `milestone_eyebrow` for Oscars and Emmys.
- **Required Owner Input:** (1) Approve running a single internal test broadcast in Kit to verify `PERSONALIZE: "true"`; (2) Confirm PO box / physical mailing address for CAN-SPAM compliance.

---

## NEWSLETTER-003

- **ID:** NEWSLETTER-003
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `BeUnconventionalHQ/wrangler.jsonc:80-99` binds the production `KV` namespace (`39a5bcb599264b7b8cfffcd6c867bf16`, holding `subscriber:<email>` and `prefslink:<email>` keys) identically into both production and `previews`, and `src/actions/index.ts:294-324` writes directly to `KV` and Kit (`KIT_SYNC_SIGNUPS: "true"`) with no preview-environment write guard. Similarly, `scripts/kv-subscribers-to-kit.mjs:27-28` hardcodes HQ's account ID and KV namespace ID.
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/wrangler.jsonc`, `BeUnconventionalHQ/src/actions/index.ts`, `BeUnconventionalHQ/scripts/kv-subscribers-to-kit.mjs`
- **Affected Routes:** `/_actions/subscribe`, `/_actions/newsletterLink`, `/_actions/newsletterPrefs`, `/api/subscribe`
- **Existing Behavior:** Submitting a newsletter form on a Cloudflare preview deployment writes into production's `KV` namespace and syncs to HQ's production Kit form (`9953749`), sending real confirmation emails. In a multi-creator platform, sharing a KV namespace or Kit API key across sites would cause direct subscriber leakage.
- **Expected Behavior:** Every newsletter-enabled creator has a dedicated Cloudflare KV namespace, dedicated Kit API key / form ID / custom field, and dedicated `NEWSLETTER_LINK_SECRET`. Preview builds set `CF_PREVIEW=1` (or check preview origin) and block/mock writes to production KV and Kit (`KIT_SYNC_SIGNUPS` forced off on preview hosts).
- **Root Cause:** Cloudflare Workers `previews` inherits production secrets and `wrangler.jsonc:95-98` explicitly points preview `KV` at the production namespace ID.
- **Recommended Solution:** Provision isolated KV namespaces per creator (plus separate preview KV or runtime preview kill-switch in `actions.subscribe` / `newsletterLink` / `newsletterPrefs`), never hardcode KV namespace IDs in migration scripts (read from CLI flag / creator config), and enforce creator-isolated secrets in CI.
- **Dependencies:** `SECURITY-AND-DEPLOYMENT.md` preview kill-switch policy, `CREATOR-ONBOARDING.md` provisioning automation.
- **Migration Risks:** Medium; adding a preview guard must still allow intentional local `astro dev` and CI Playwright tests (using Turnstile test keys) to exercise form validation cleanly.
- **Acceptance Criteria:** Submitting `/newsletter` on a `*.workers.dev` preview alias never writes to production `KV` or calls Kit API; no two creators share a KV namespace ID, Kit API key, or `NEWSLETTER_LINK_SECRET`.
- **Required Regression Tests:** Unit tests verifying preview runtime flag blocks Kit/Resend/production-KV writes; static config audit test verifying unique KV namespace IDs and secret names across all `sites/*/wrangler.jsonc`.
- **Required Owner Input:** Confirm whether HQ preview environments should mock newsletter submits (recommended) or use a dedicated staging KV namespace.

---

## LIFECYCLE-001

- **ID:** LIFECYCLE-001
- **Priority:** P1
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** `hey-this-is-andrew/.github/workflows/cloudflare.yml:30-50` and `scripts/cloudflare.mjs:405-437` (`needsDeploy`) only trigger on `push`, `workflow_run`, and `workflow_dispatch`, and only compare `<meta name="build-sha">`. There is no `schedule:` cron and no `<meta name="build-date-<tz>">` freshness check. Contrast with `BeUnconventionalHQ/.github/workflows/deploy.yml:65-67,115-153` (live on `30bf5551` since PR #322), which runs DST-safe dual crons (`5 7 * * *` and `5 8 * * *` gated by `TZ=America/Los_Angeles date +%H == 00`) and rebuilds whenever `LIVE != SHA || LIVE_DATE_LA != TODAY_LA`.
- **Relevant Repository:** `hey-this-is-andrew`
- **Commit SHA:** `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `.github/workflows/cloudflare.yml`, `scripts/cloudflare.mjs`, `packages/ui/src/components/ChromeMeta.astro`
- **Affected Routes:** All static routes on date-driven creator sites (once HQ or event/promo-enabled creators deploy from monorepo)
- **Existing Behavior:** If a creator site has time-bound promotions, upcoming/live/concluded events, or awards seasons and no Git commit lands on a given day, production stays frozen on yesterday's static build indefinitely.
- **Expected Behavior:** Opt-in sites declaring `cloudflare.scheduledRebuildTz` (e.g., `"America/Los_Angeles"`) emit `<meta name="build-date" content="YYYY-MM-DD">` in that timezone, trigger DST-safe dual UTC crons in `cloudflare.yml` (skipping sites without `scheduledRebuildTz` and skipping the off-DST UTC hour), and force rebuild when `LIVE_DATE !== TODAY_IN_TZ`.
- **Root Cause:** Monorepo `cloudflare.yml` was authored before HQ's `CMS-003` DST-safe midnight rebuild fix (`4d4b63db`, merged in PR #322) existed.
- **Recommended Solution:** Extend `scripts/cloudflare.mjs` (`needsDeploy`, `verify`, `scheduled-sites`) and `cloudflare.yml` to support per-site `scheduledRebuildTz` + `<meta name="build-date">`, keeping zero-schedule evergreen sites (`hey-this-is-andrew`, `netta`, `venomslab`) exempt to avoid wasting Actions minutes.
- **Dependencies:** `HQ-BASELINE-AND-MIGRATION.md` (required before HQ deploys from monorepo).
- **Migration Risks:** Low; adding optional `scheduledRebuildTz` does not affect existing monorepo sites until a site opts in.
- **Acceptance Criteria:** A site with `scheduledRebuildTz: "America/Los_Angeles"` rebuilds exactly once per day at `00:05` local time across both PST and PDT even when `LIVE_SHA === HEAD`, and self-heals on any subsequent `workflow_run` sync if a midnight cron is delayed; sites without `scheduledRebuildTz` execute zero scheduled rebuilds.
- **Required Regression Tests:** Port `BeUnconventionalHQ/scripts/deploy-lifecycle.test.mjs` logic into `scripts/cloudflare.test.mjs` covering PST (`08:05 UTC`), PDT (`07:05 UTC`), quiet-day `LIVE_DATE !== TODAY` rebuilds, and opt-in site filtering.
- **Required Owner Input:** Confirm target reference timezone per creator site that uses time-bound promotions or events (HQ: `America/Los_Angeles`).

---

## LIFECYCLE-002

- **ID:** LIFECYCLE-002
- **Priority:** P1
- **Verification Status:** Verified (Git & Code Inspection)
- **Evidence:** HQ PRs #322-#327 are now merged on `BeUnconventionalHQ` `origin/main` (`30bf5551`), shipping `src/lib/promotion.ts` (`resolvePromotionEligibility`), `src/lib/events.ts` (`resolveEventTimeZone`, `partitionEvents`), `src/lib/story-type.ts`, `src/pages/fyc/index.ts` (`302`), and `deploy.yml` DST-safe midnight rebuilds; meanwhile `BeUnconventionalHQ` local branch `feat/newsletter-banner` still has uncommitted WIP (`src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, `?? yt-vb4YjO1vWw8.webp`), AND the monorepo copy at `sites/be-unconventional-hq/` is months stale (Oct 2026) while `packages/content-pipeline/` lacks all lifecycle resolvers (`promotion.ts`, `events.ts`, `issue-week.ts`).
- **Relevant Repository:** `BeUnconventionalHQ` / `hey-this-is-andrew`
- **Commit SHA:** HQ `30bf55518e2681ca158e3a15c804ec0d3de14f15` / Monorepo `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2`
- **Affected Files:** `BeUnconventionalHQ/src/components/HomeSpotlightBar.astro`, `BeUnconventionalHQ/src/lib/{promotion,events,story-type,issue-week}.ts`, `sites/be-unconventional-hq/**`, `packages/content-pipeline/**`
- **Affected Routes:** `/`, `/events`, `/events/[slug]`, `/events/archive`, `/fyc`, `/fyc/[season]`, `/intel`, `/feed`, `/newsletter`
- **Existing Behavior:** Lifecycle, promotion retirement, and venue-timezone event helpers exist only inside standalone `BeUnconventionalHQ` (`30bf5551`), unavailable to other monorepo sites, and `feat/newsletter-banner` local WIP is uncommitted.
- **Expected Behavior:** Resolve or merge `feat/newsletter-banner` WIP in `BeUnconventionalHQ` as part of Milestone 0, then extract the pure lifecycle modules (`promotion.ts`, `events.ts`, `issue-week.ts`, `story-type.ts`) into `@andrew/content-pipeline` (or `@andrew/lifecycle`) before importing HQ `30bf5551+` into the monorepo so every creator site can opt into "RETIRE PROMOTIONS, NOT CONTENT" without duplicating code.
- **Root Cause:** Standalone HQ continued rapid production iteration through PRs #322-#327 while monorepo `sites/be-unconventional-hq/` remained frozen under the `NEVER_DEPLOY` boundary.
- **Recommended Solution:** Keep `NEVER_DEPLOY` active on `sites/be-unconventional-hq/` until Milestone 0 resolves `feat/newsletter-banner` WIP and HQ `30bf5551+` is consolidated with full parity; extract pure store-free resolvers (`promotion.ts`, `events.ts`, `issue-week.ts`) into shared monorepo packages with 100% test port.
- **Dependencies:** `HQ-BASELINE-AND-MIGRATION.md` Milestone 0 gate, `LIFECYCLE-001`.
- **Migration Risks:** High if monorepo consolidation imports an older HQ snapshot or drops uncommitted `feat/newsletter-banner` / PR #322-#327 fixes.
- **Acceptance Criteria:** HQ `feat/newsletter-banner` WIP is cleanly resolved in HQ; shared lifecycle resolvers compile and pass 100% of HQ's `promotion.test.mjs`, `events.test.mjs`, and `issue-week.test.mjs` inside the monorepo with zero HQ brand coupling.
- **Required Regression Tests:** Port HQ `scripts/promotion.test.mjs`, `scripts/events.test.mjs`, `scripts/issue-week.test.mjs`, and `scripts/fyc-lifecycle.test.mjs` into the monorepo CI suite.
- **Required Owner Input:** Decide whether to finish and merge `feat/newsletter-banner` (`HomeSpotlightBar.astro` newsletter slide -> `/newsletter`) in `BeUnconventionalHQ` before repository consolidation.

---

## LIFECYCLE-003

- **ID:** LIFECYCLE-003
- **Priority:** P2
- **Verification Status:** Verified (Code Inspection)
- **Evidence:** Even on `BeUnconventionalHQ` `origin/main` (`30bf5551`, after PRs #322-#327), `src/lib/fyc.ts:316` still defines `export type SeasonState = 'tbd' | 'upcoming' | 'active' | 'ended'` (4 states) and `src/lib/fyc.ts:408-410` defines `activeSeason()` returning only the single first active season (`"The first one wins if two overlap"`). While `30bf5551` added explicit-season exclusion (`src/lib/fyc.ts:814-820`) preventing Oscars-to-Emmys cross-season leakage, this remains short of `BeUnconventionalHQ/docs/audits/production-audit/CONTENT-LIFECYCLE.md:213-224` (Section 8.2), which specifies a 5-state model (`tbd | upcoming | active | concluded | archived`), `awardsBody: 'oscars' | 'emmys'`, `archiveDate`, and concurrent `activeSeasons()`.
- **Relevant Repository:** `BeUnconventionalHQ` (optional FYC module in target platform)
- **Commit SHA:** `30bf55518e2681ca158e3a15c804ec0d3de14f15`
- **Affected Files:** `BeUnconventionalHQ/src/lib/fyc.ts`, `BeUnconventionalHQ/src/lib/fyc-badge.ts`, `BeUnconventionalHQ/src/lib/search-index.ts`, `BeUnconventionalHQ/src/data/fyc.json`
- **Affected Routes:** `/fyc`, `/fyc/[season]`, `/fyc/archive`, `/featured`, `/feed`, `/api/search-index.json`
- **Existing Behavior:** Immediately after the 99th Oscars ceremony (`2027-03-14`), `oscars-2026` transitions straight from `active` to `ended` without a `concluded` post-ceremony winners/recap promotion window (conflicting with `newsletter.activeTo: "2027-03-21"`), and concurrent Oscars + Emmys seasons cannot both be promoted simultaneously.
- **Expected Behavior:** Implement the 5-state FYC lifecycle (`tbd`, `upcoming`, `active`, `concluded`, `archived`) with `archiveDate`, `awardsBody` (`oscars` | `emmys`), and concurrent `activeSeasons()`, keeping FYC strictly opt-in (`modules.fyc: true`) so non-entertainment creators never carry FYC code or data.
- **Root Cause:** PR #322/#327 resolved immediate P0/P1 FYC bugs (`FYC-001..007`, `EVENTS-004`, `/fyc` `302`, cross-season tag isolation) while leaving the 5-state + dual-body refactor for the next milestone.
- **Recommended Solution:** Upgrade `src/lib/fyc.ts` to 5 states + `activeSeasons()` + `awardsBody`-derived search keywords (`CONTENT-LIFECYCLE.md` Section 8.2) before March 14, 2027 (99th Oscars ceremony) and before activating `emmys-2027`.
- **Dependencies:** `LIFECYCLE-002`, `fyc.json` schema addition (`archiveDate`, `awardsBody`).
- **Migration Risks:** Low; additive fields (`archiveDate` defaulting to `endDate` when absent, `awardsBody` defaulting to `'oscars'`) preserve backward compatibility with `oscars-2026`.
- **Acceptance Criteria:** On `2027-03-15`..`2027-03-28`, `oscars-2026` resolves to `concluded` (stays promoted, shows `"Winners Announced"` pill, retires countdown); on `2027-03-29`, resolves to `archived` (retires global promos/badges while keeping `/fyc/oscars-2026` HTTP `200` and indexed in sitemap); overlapping Oscars and Emmys seasons both appear in `activeSeasons()` without leaking `"Oscars"` search keywords onto Emmys.
- **Required Regression Tests:** Extend `scripts/fyc-lifecycle.test.mjs` and `scripts/fyc.test.mjs` for all 5 states, `2027-03-14`/`2027-03-15`/`2027-03-29` transitions, concurrent `oscars` + `emmys` isolation, and zero-deletion archive persistence.
- **Required Owner Input:** Confirm post-ceremony `archiveDate` for `oscars-2026` (proposed: `2027-03-28` or synced with `newsletter.activeTo: "2027-03-21"`) and confirm official 79th Emmys ceremony dates once published by the Television Academy.
