# Auto-posting

For Hey This Is Andrew use the [personal setup and Instagram review guide](../../sites/hey-this-is-andrew/SOCIAL-SETUP.md). Its Workers ship paused. Instagram requires separate signed review and approval of a single hosted card.

When a site publishes a video or an article, its social Worker writes a post for each platform and sends it. Every site has its own Worker, accounts, keys and wording. Everything is off until you switch it on.

| Platform | Posted through | Keys |
|---|---|---|
| Bluesky | its own API | `BLUESKY_IDENTIFIER`, `BLUESKY_APP_PASSWORD` |
| Threads | its own API | `THREADS_USER_ID`, `THREADS_ACCESS_TOKEN` |
| Facebook Page | its own API | `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN` |
| Instagram | its own API | `IG_USER_ID`, `IG_ACCESS_TOKEN` |
| X, Substack Notes, LinkedIn | Buffer | `BUFFER_API_KEY` |
| YouTube Community | nothing (no posting API) | a ready-to-paste draft in the report |

## Switching a site on

1. **Accounts.** Create the site's own Buffer account and connect X, Substack and LinkedIn. Never reuse another site's.
2. **Keys.** In GitHub, open Settings, Environments, `social-<site>` and add the keys above as secrets. Also add:
   - `AUTOMATION_SECRET`: any long random value. It signs `pnpm social preview` and `run`.
   - `SOCIAL_RESEND_API_KEY`: a Resend key, so reports can be emailed.
3. **Channel ids.** Run `pnpm social channels` with `BUFFER_API_KEY` set, and copy the ids into `sites/<site>/automation/wrangler.jsonc`. Fill in `ALERT_EMAIL` and `ALERT_FROM` there too.
4. **Start it.** Add the environment variable `SOCIAL_WORKER` with the value `on`, then run the "Deploy social Workers" workflow. The first run only notes what is already published, so old work is never posted.
5. **Wording.** Read it with `pnpm social templates <site>`, edit `templates.json` as you like, and approve what you want used: `pnpm social approve <site> video-01,video-04`.
6. **Go live.** Name the platforms in `LIVE_PLATFORMS`, for example `"bluesky,threads"`. Start with one.

`pnpm social status <site>` shows where a site stands at any point.

## What it will not do

- Post to a platform that `LIVE_PLATFORMS` does not name, or use wording you have not approved.
- Post the same story twice on a platform. If a platform never answered, the post is reported as unknown and left for you to check.
- Post anything published more than 72 hours before the Worker first saw it.
- Hold up other platforms when one fails. A refused post is retried up to 3 times.

## For a site's feed

The Worker reads `/dispatch.json`, built with `buildDispatchFeed` from `@andrew/automation/feed`. An entry's `id` must never change: it is what stops a second post. Set `noSocial: true` on anything that should stay off social media.

Local check, with nothing sent: build the site, serve it, then

```bash
pnpm exec wrangler dev --config sites/<site>/automation/wrangler.jsonc --var FEED_ORIGIN:http://localhost:4321 --test-scheduled
```
