# Hey This Is Andrew social distribution

The site writes public YouTube videos, Shorts and Coffee Talk entries to `/dispatch.json`. The personal Worker checks that feed every 15 minutes once deployed. This is link and image distribution. It does not upload native video files, post to TikTok, or monitor Instagram for new source material.

## Preview before connecting accounts

Build the personal site, then run this from the repository root.

```sh
pnpm --filter hey-this-is-andrew build
node sites/hey-this-is-andrew/scripts/preview-social.mjs
pnpm --filter @andrew/automation test
```

Preview uses an in-memory copy of the feed. It simulates new releases, prints copy for each destination, and checks that repeating the run produces no duplicate announcements. It never reads credentials.

## Connect Andrew's accounts

1. The hourly YouTube sync reads the repository Actions secret `YOUTUBE_API_KEY`. Add a YouTube Data API key restricted to that API for reliable full inventory checks. Without one, the sync uses public feeds and verifies recent public uploads from the channel tabs during outages.
2. Use the GitHub environment `social-hey-this-is-andrew`. Set the personal Worker credentials and only the account keys in [the platform table](../../packages/automation/README.md). Check that any repository-wide defaults for social keys cannot supply another brand's accounts. Keep credentials out of source, prompts and logs. Use Andrew's own Buffer channel IDs for X, LinkedIn and Substack Notes. YouTube Community remains a draft.
3. Keep `LIVE_PLATFORMS` empty. Configure the report addresses in `automation/wrangler.jsonc` and verify the personal Worker binding. Set `SOCIAL_WORKER=on` in that environment when ready for previews and run Deploy social Workers. Confirm the initial run seeds the existing catalog and the next release produces only previews or drafts.
4. Review copy using `pnpm social templates hey-this-is-andrew`. Approve chosen video and article variants, verify account ownership, then enable only the intended platforms in the personal Worker config. Verify one new release before expanding. The Worker records each platform independently. Review any unknown result manually before retrying.
5. To pause posting, empty `LIVE_PLATFORMS` and redeploy the personal Worker. Turning off the GitHub deployment switch alone leaves an already deployed Worker running.
