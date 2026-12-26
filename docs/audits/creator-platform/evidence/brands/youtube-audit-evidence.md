# Brand Integrations Audit Evidence: YouTube & Workflows

Captured: 2026-12-23 (read-only audit, refreshed against HQ `30bf5551` and HTIA `origin/main` `ae0a27b`)
Repositories inspected:
- `hey-this-is-andrew`: local `main` at `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (dirty `sites/hey-this-is-andrew/src/data/social-latest.json` + local `public/social-thumbs/*`), `origin/main` at `ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e`
- `BeUnconventionalHQ`: `origin/main` / `feat/newsletter-banner` at `30bf5551` (PRs #322-#327 merged; local WIP `HomeSpotlightBar.astro`, `articles.json`, `?? yt-vb4YjO1vWw8.webp`)

## 1. Snapshot Divergence Matrix (`@HeyThisIsAndrew` / `UCNn5badDO7pbspeS6noInCw`)

| Source | Latest Long-Form Video ID | Latest Long-Form Published | Latest Short ID | Notes |
| --- | --- | --- | --- | --- |
| Live YouTube UULF Atom Feed (`UULFNn5badDO7pbspeS6noInCw`) | `ZAHS9X72oUQ` ("Why I'm Locking Back In at 4:30 AM and Coding My Own Fitness App") | `2026-12-14T16:11:06+00:00` | N/A (excluded by UULF) | 2nd newest: `NHVSl6rP8Xk` (`2026-12-04T02:03:51+00:00`) |
| Live YouTube Channel Atom Feed (`UCNn5badDO7pbspeS6noInCw`) | Mixed stream (newest Shorts ahead of `ZAHS9X72oUQ`) | `2026-12-16T19:00:38+00:00` | `LdYEVdPMa74` | Includes Shorts (`LdYEVdPMa74`, `-338FyxzqmQ`, `8DXzfqyK6JE`, `w6AHIZFgu14`, `IIlvw2V3qCI`) ahead of `ZAHS9X72oUQ` |
| `origin/main` (`ae0a27b`) `videos.json` (synced by `b8e92ed` on Dec 16) | `ZAHS9X72oUQ` | `2026-12-14T16:11:06+00:00` | None | Synced via `.github/workflows/sync-youtube.yml`; 19 total items retained |
| Live Cloudflare Worker (`hey-this-is-andrew.heythisisandrewb.workers.dev`) | `ZAHS9X72oUQ` | `2026-12-14T16:11:06+00:00` | None | `<meta name="build-sha" content="ae0a27b8796d302c9bc6ee9b92b16b2e42a86b7e">` |
| Live GitHub Pages (`heythisisandrew.github.io/hey-this-is-andrew/`) | `ZAHS9X72oUQ` | `2026-12-14T16:11:06+00:00` | None | Deployed despite parallel Playwright E2E job failure |
| Local `main` (`7f9b591`) `videos.json` | `0LxIkwrVjOI` ("Building In Public \| Imposter Syndrome, Job Hunting and Learning With AI") | `2026-12-01T16:00:28+00:00` | None | Local branch behind `origin/main`; missing `ZAHS9X72oUQ` and `NHVSl6rP8Xk` |
| Local `main` (`7f9b591`) + dirty `social-latest.json` (`generated_at: 2026-12-23T16:05:03Z`) | `uyTtp7sUYGU` ("One Data Set, Fewer Hallucinations: My Day at Google HQ") | `2026-11-26T05:44:09Z` | `pwxe1oFn4vM` (`2026-11-27T17:00:30Z`) | External snapshot generator refreshed IG/FB counts through Dec 23 (`followers: 1005, posts: 321`), while `totals.youtube` (`subscribers: 411`) and `latest.youtube` remained frozen at Nov 26/27 |

## 2. GitHub Actions Run & Commit Evidence (`HeyThisIsAndrew/hey-this-is-andrew`)

- `Sync YouTube videos` run `50007338845` (`2026-12-17T08:10:00Z`, `schedule`, `headSha: 9af47b968223466776c42118f7bd1e3a6bb5c021`): `success` (parsed 15 long-form videos, 19 total merged, no diff to commit).
- `Deploy to Cloudflare` run `50007420812` (`2026-12-17T08:10:29Z`, `workflow_run`): `success` (`needs-deploy` confirmed production already current).
- `Deploy to GitHub Pages` run `50007420726` (`2026-12-17T08:10:29Z`, `workflow_run`): `failure` in parallel `Playwright E2E smoke` job (`155 passed, 4 failed, 7 skipped`). Failure in `e2e/hero.spec.ts:29` because post slide #5 linked to `/hey-this-is-andrew/writing/how-my-ugc-journey-is-going-and-how/` instead of `/^https?:\/\//`, plus `e2e/build-navigation.spec.ts:58`.
- Daily noisy Instagram commits on `origin/main`: `ae0a27b` (Dec 23), `7a29096` (Dec 22), `206b905` (Dec 21), `613ab4f` (Dec 20), `4a71cd9` (Dec 19), `cdfdff7` (Dec 18), all `chore(instagram): sync latest self-hosted photos` driven by CDN signature rotation in `instagram-feed.json`.

## 3. WebSub & Worker Secret Configuration Evidence

- `.github/workflows/renew-websub.yml` subscribes `https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/youtube-webhook` to `https://www.youtube.com/xml/feeds/videos.xml?channel_id=UCNn5badDO7pbspeS6noInCw` with `hub.secret=$WEBSUB_SECRET`.
- `sites/hey-this-is-andrew/src/pages/api/youtube-webhook.ts`:
  - Lines 29-64: `POST` never reads or verifies `X-Hub-Signature` / `X-Hub-Signature-256` against `WEBSUB_SECRET`.
  - Line 34: reads `process.env?.GITHUB_DISPATCH_TOKEN` instead of `astro:env/server` `getSecret('GITHUB_DISPATCH_TOKEN')`.
  - Line 36: dispatches to lowercase `https://api.github.com/repos/heythisisandrew/hey-this-is-andrew/dispatches` without checking `res.ok`.
- `sites/hey-this-is-andrew/package.json` `cloudflare.secrets` lists only `["RESEND_API_KEY", "RESEND_FROM_EMAIL"]`. Neither `GITHUB_DISPATCH_TOKEN` nor `WEBSUB_SECRET` is synced to the Cloudflare Worker.

## 4. HQ PR #326/#327 Alignment Reference (`30bf5551`)

- `4a197371`: Unified content label classifier (`src/lib/story-type.ts`) aligns site and social labels and drops redundant kind badges on Instagram cards.
- `666db58e`, `d3d0bcf1`, `b69df68c`: Redesigned Shorts landscape/mobile overlay (`ShortsOverlay` pattern) pairing vertical video with headline/link and blurred backdrop.
- `BeUnconventionalHQ/scripts/shorts.test.mjs` (16/16 pass), `thumbnail-version.test.mjs` (8/8 pass), `instagram-local-media.test.mjs` (15/15 pass).
- `pnpm --filter hey-this-is-andrew test`: PASS (`feed-text`, `status-bar`, `controls`, `hq-latest`, `social-latest`, `youtube-sync` 3/3, `audit-dist`).
