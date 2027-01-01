# Hey This Is Andrew distribution

## What qualifies

Both Workers read the personal site's `/dispatch.json` through its Cloudflare service binding. They reject the legacy mixed feed. The build and both Workers check the original source and the published link.

- Public personal articles qualify automatically from the article snapshot. A This Is Coffee Talk post can link to the site's local article or directly to the original publication. A personal article can contain a video.
- For other original work on the site, add one entry to [site-releases.json](automation/site-releases.json). Use a permanent unique `id`, the published page or section under `path`, its actual ISO publication time under `pubDate`, a `title`, and `type` of `Article`, `Video`, or `Short`. A summary and public HTTPS JPEG are optional. For Instagram put the full original JPEG, WebP or PNG in this site’s `public/` directory and set `imageUrl` to its absolute HTTPS URL on this site. The build produces the branded JPEGs. Set `approved` to true only after reviewing the release. The build verifies the page and section exist. A video release points to the personal page where it was published. The social post shares that link or image.
- Keep one entry per story. Never add a mirrored article again as a site release. Hidden, future and opted-out entries are excluded. YouTube sync, the Latest and Shorts listings, third-party accounts, HQ and other brand feeds cannot trigger a blast.
- To change the publication later, update the single verified origin in [publication.mjs](automation/publication.mjs). The sync, links, signup and Worker checks use it. The shared relay has its own allowlist and must separately support the new publication before cutover. If a custom relay secret is present, check it too. Keep the site's Worker name, Durable Object state, publication dates and post IDs unchanged. The same numeric post ID (or slug for URL-only IDs) survives a host rename. Run the sync without `--execute` first. Only the configured publication is accepted.

## Offline checks

From the repo root, build and check previews without sending anything.

```sh
pnpm cf build hey-this-is-andrew
node sites/hey-this-is-andrew/scripts/preview-social.mjs
pnpm social status hey-this-is-andrew
pnpm social simulate hey-this-is-andrew
pnpm newsletter status hey-this-is-andrew
pnpm newsletter preview hey-this-is-andrew --out /tmp/htia-newsletter-preview.html
pnpm --filter @andrew/automation test
```

## Prepare Instagram images locally

Build after syncing content. Run these commands from the repository root. The examples are older articles for local layout review. Replace the story and optional video IDs with a choice from the list. Install Chromium once with `pnpm exec playwright install chromium` if needed.

```sh
pnpm cf build hey-this-is-andrew
pnpm --filter hey-this-is-andrew preview:social --list
pnpm --filter hey-this-is-andrew preview:social --story substack:213443099
pnpm --filter hey-this-is-andrew preview:social --story substack:213641233 --video IZHdsNdnU5M
```

The default renders two JPEGs. The **one selected image** is marked in the terminal and paired with the preview caption in a local `*.draft.json` file under `sites/hey-this-is-andrew/verification/instagram/social/`. Open its `image` path to review the exact JPEG. The second file is for comparison. No carousel or additional post is created. With no story specified, the command samples up to three content types.

| Choice | Output | Selected image |
| --- | --- | --- |
| Default or `--ratio both` | Both sizes | Recommended size |
| `--ratio auto` | One JPEG | Recommended size |
| `--ratio 3:4` | One JPEG | 1080 × 1440 portrait |
| `--ratio 4:3` | One JPEG | 1440 × 1080 landscape |

Articles default to portrait. Video and Short artwork uses landscape if the original is wider than tall, otherwise portrait. The choice uses the actual input after camera rotation. The full image fits inside the frame over a blurred copy. To change your pick, rerun the same command with the ratio you want. Omit the flag to restore both previews and the recommendation. A rerun replaces the matching draft and rendered files, leaving any other previews in place. Use `--out /absolute/directory` to keep versions separate.

```sh
pnpm --filter hey-this-is-andrew preview:social --story substack:213641233 --video IZHdsNdnU5M --ratio 3:4
pnpm --filter hey-this-is-andrew preview:instagram --story substack:213443099 --ratio auto
```

- For artwork alone, `preview:instagram` accepts the same options. It writes JPEGs in `verification/instagram/` and labels the selection without creating or updating a social draft.
- The default art is the largest cached article cover, including for embedded videos. Use `--art /absolute/path/to/still.jpg` for an actual thumbnail, a replacement original or missing artwork. Use `--title "Headline | Subtitle"` to override the graphic's title. The renderer shrinks long titles and stops if they cannot fit legibly.
- A site release marked Video or Short uses the video design. An optional `--video` must be public, embedded in the selected article and in the personal inventory. It changes the Instagram graphic only. Review the caption as it describes and links to the parent article. There is no separate YouTube release.
- Local previews use an in-memory simulation. They do not approve copy, update the feed, change other platforms, upload files, send email or publish. The Worker still uses a public HTTPS image from the feed and cannot read these local drafts.
- Run `pnpm --filter hey-this-is-andrew test:instagram` to check the layout, eligibility, recommendations and overrides.

## Hosted cards and Instagram approval

Every production Cloudflare build renders both sizes from the published originals and appends `instagramCards` and one recommended `instagramImageUrl` to each eligible item in [dispatch.json](https://hey-this-is-andrew.heythisisandrewb.workers.dev/dispatch.json). The public JPEGs live under `/dispatch/instagram/`. The URLs bind the exact release, layout, video choice and JPEG bytes. Changes can retire an old URL. Always use the current feed. No draft files, credentials or approvals are published with these assets.

Run `pnpm --filter hey-this-is-andrew verify:instagram` after the Cloudflare build. Add `--live` after deployment for a read-only check against production using the same source snapshot. If artwork is missing, run `pnpm --filter hey-this-is-andrew sync:article-images --execute` after syncing the article, or supply a public original for a site release. Rebuild and verify it. The Instagram approval path blocks missing, mismatched and changed files, including an unavailable video choice. Local `--art` and `--title` experiments stay local.

**Paused by default.** The following commands are for a future authorized activation. The review reads one fresh Instagram preview after the initial catalog has been recorded. It requires approved wording and a matching JPEG. The signature uses the social Worker's private `AUTOMATION_SECRET`. The first command returns the caption, picture URL and revision for inspection. The second command **publishes immediately** when Instagram is enabled. Never use an old example or run an approval as a test.

```sh
pnpm social review-instagram hey-this-is-andrew <guid> [auto|3:4|4:3] [embedded-video-id]
pnpm social approve-instagram hey-this-is-andrew <guid> <reviewed-revision> [auto|3:4|4:3] [embedded-video-id]
```

Use the same options for both commands. Omit the video ID to select the release's own card. The optional ID chooses a qualifying embedded video's image with its parent article's caption and destination. A single release can publish at most one Instagram image. There is no `both` option on approval. Any changed caption, card or selection requires another review. Template approval, a normal run, cron and repost cannot publish Instagram. An interrupted or uncertain result remains blocked for manual checking.

## Accounts and activation

1. Configure only Andrew's accounts in the [social-hey-this-is-andrew environment](https://github.com/heythisisandrew/hey-this-is-andrew/settings/environments). Keep credentials in secrets. The deployment needs Cloudflare access. Set a private `AUTOMATION_SECRET` for signed triggers. For owner reports add `SOCIAL_RESEND_API_KEY` and an `ALERT_EMAIL` recipient and a verified `ALERT_FROM` in [wrangler.jsonc](automation/wrangler.jsonc).
2. For [Facebook Pages](https://developers.facebook.com/docs/graph-api/reference/page/feed/), add `FB_PAGE_ID` and its matching `FB_PAGE_ACCESS_TOKEN`. Use the personal brand's Page and a Page token with publishing access, including `pages_manage_posts` and `pages_read_engagement`. The deploy check reads the Page identity before enabling live posts. The publisher submits the message and tracked link to the Page feed.
3. For Instagram Login, the personal workflow uses the existing `HEY_INSTAGRAM_USER_ID` and `HEY_INSTAGRAM_ACCESS_TOKEN` pair unless both `IG_USER_ID` and `IG_ACCESS_TOKEN` are supplied. Confirm publishing permission for @hey_thisisandrew. The live Worker stores rotated Instagram Login and Threads tokens separately from the original secrets. If a bootstrap token expires, replace it in GitHub before redeploying.
4. Use [the platform table](../../packages/automation/README.md) for Bluesky and Threads. For X, LinkedIn and Substack Notes, use `pnpm social channels` with Andrew's Buffer API key, then fill the three matching channel IDs in the personal config. Buffer acceptance means queued for immediate publishing. YouTube Community remains a manual draft. TikTok is disabled.
5. With credentials in the local environment, `pnpm social check hey-this-is-andrew` checks account access without creating posts. Missing connections fail the check. The deploy workflow checks only live platforms and installs the code and secrets together. An identity match does not prove write access.
6. The social Worker ships with `AUTOMATION_ENABLED="false"`, no routes, no cron and no credentials. For a separately authorized activation, keep `LIVE_PLATFORMS` empty, configure the environment secrets, set `SOCIAL_WORKER=on` and change the personal social config to `AUTOMATION_ENABLED="true"` and `workers_dev: true`. Run **Deploy social Workers**. Initialize once with `pnpm social run hey-this-is-andrew` and confirm the seeded result. After that, a run can send owner reports. If requested, enable a 15-minute cron with `*/15 * * * *` for future releases.
7. Review `pnpm social templates hey-this-is-andrew`. Approve chosen wording with `pnpm social approve hey-this-is-andrew <comma-separated-ids>`. Choose templates for each eligible content type. Set only approved destinations in `LIVE_PLATFORMS` and redeploy. Only new eligible releases use these settings. Seeded stories, imports predating initialization, and items older than 72 hours are excluded. Never retry an uncertain result without checking the platform.
8. To pause all activity, set `AUTOMATION_ENABLED` to `"false"`, remove routes and schedules, empty `LIVE_PLATFORMS` and redeploy. Turning off the deployment switch alone leaves the deployed Worker running.

The newsletter Worker is independently paused with no route or schedule. It only creates a private Kit draft for human review and manual sending. Signup stays on Substack until direct Kit signup is configured.

## Connect Kit for weekly newsletter drafts

1. Create a new Kit email template and paste `sites/hey-this-is-andrew/email/kit-template.html`.
2. Run `KIT_API_KEY=... pnpm newsletter kit-templates` and copy the template ID into `KIT_EMAIL_TEMPLATE_ID` inside `automation/newsletter-wrangler.jsonc`.
3. In the GitHub environment `newsletter-hey-this-is-andrew`, set `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `AUTOMATION_SECRET`, `NEWSLETTER_RESEND_API_KEY` (or `RESEND_API_KEY`), `KIT_API_KEY`, and variable `NEWSLETTER_WORKER=on`.
4. Only when separately authorized, set `ALERT_FROM`, `ALERT_EMAIL`, `AUTOMATION_ENABLED="true"` and `workers_dev: true` in `automation/newsletter-wrangler.jsonc`. Add `0 16 * * 4` for Thursdays at 16:00 UTC if wanted. Run **Deploy newsletter Workers**. Even dry-run notices can send email.
5. Change `CREATE_DRAFTS` to `"true"` only once you are ready for weekly Thursday drafts in Kit (it still never sends automatically). Use `pnpm newsletter note`, `feature`, and `publish-date` to customize the next issue.

## Switch the homepage signup form to direct Kit double opt-in

1. Run `KIT_API_KEY=... pnpm newsletter kit-forms` to get your active confirmation form ID.
2. Extend the personal site deployment secret mapping and add repository secrets `KIT_API_KEY`, `KIT_FORM_ID`, `KIT_SYNC_SIGNUPS=true`, `NEWSLETTER_LINK_SECRET`, and (recommended) `TURNSTILE_SECRET_KEY`.
3. Build with `PUBLIC_NEWSLETTER_PROVIDER=direct` when ready to cut over from the Substack redirect.
