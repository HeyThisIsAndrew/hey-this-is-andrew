# Brand Integrations Audit Evidence: Sip the Magic, CCC, and Instagram Sync

Captured: 2026-12-17 (read-only audit)

## 1. Sip the Magic Branch & Asset Inventory

- `fix/sip-the-magic-dev-nov18` (`c919c156bfdd9f67dde3952bc810b693b04c5a31`): introduced unlisted `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro` and sitemap exclusion in `sites/hey-this-is-andrew/astro.config.mjs`. Merged into `main`.
- `fix/sip-the-magic-elevator-nov18` (`a0c2df91064a4fc03ea6c9ed4bedb9f799f3786e`): replaced static STM photo list with `@andrew/ui/PhotoElevator.astro` full-scale under hero. Merged into `main` (later updated by `cf513c8d` chip headers and `327bc6c5` Fraunces/Barlow typography).
- `sites/hey-this-is-andrew/src/assets/sip-the-magic/`: **MISSING** (`ls` returned `No such file or directory`). All 4 referenced files (`king-arthur-carrousel.jpg`, `flos-v8-cafe-carousel.jpg`, `flos-v8-cafe-single.jpg`, `disneyland-reintroduction.jpg`) are absent from `main` and all branches.
- `sites/hey-this-is-andrew/src/data/brands.json` (lines 85-97): `sip-the-magic` has `"comingSoon": true`, `"url": ""`, `"cta": ""`, `"teaserArt": "cup"`.
- `sites/hey-this-is-andrew/src/data/nav.ts` (lines 25-43): Brands dropdown lists only `BE Unconventional HQ` and `Capture Create Caffeinate`.

## 2. Sip the Magic Instagram Handle / Credential Verification

- Unverified draft link found in `sites/hey-this-is-andrew/src/pages/brands/sip-the-magic.astro`:
  - Line 87: `{ label: 'Instagram', href: 'https://www.instagram.com/sipthemagic/' }`
  - Line 84: `https://www.youtube.com/@sipthemagic`
  - Line 89: `https://www.tiktok.com/@sipthemagic`
  - Line 223: `mailto:SipTheMagic@gmail.com`
- Repository workflows and scripts inspected (`.github/workflows/sync-instagram.yml`, `.github/workflows/refresh-token.yml`, `sites/hey-this-is-andrew/scripts/sync-instagram.mjs`, `sites/hey-this-is-andrew/scripts/refresh-instagram-token.mjs`, `sites/hey-this-is-andrew/src/lib/instagram.ts`, `sites/hey-this-is-andrew/src/data/social-latest.json`, `sites/hey-this-is-andrew/src/data/contact.ts`, all local/remote branches):
  - Zero `STM_INSTAGRAM_ACCESS_TOKEN` or `STM_INSTAGRAM_USER_ID` references exist.
  - Zero Meta Graph API account IDs, verified Business/Creator tokens, or synced media records exist for Sip the Magic.
  - Conclusion: `@sipthemagic` is **UNCONFIRMED for Meta Graph API ingestion**. Do not assume it is the authorized API account or guess an account ID; owner confirmation and Meta credentials are required.

## 3. Instagram Sync Comparison (`hey-this-is-andrew` vs `BeUnconventionalHQ`)

| Capability | `hey-this-is-andrew/scripts/sync-instagram.mjs` | `BeUnconventionalHQ/scripts/sync-instagram.mjs` |
| --- | --- | --- |
| Auth endpoint | `graph.instagram.com/${userId}/media` (`CCC_INSTAGRAM_ACCESS_TOKEN`) | Facebook Graph `me/accounts -> instagram_business_account -> media` (`META_ACCESS_TOKEN`) |
| Multi-account isolation | None (hardcoded single CCC token/path/JSON) | Single HQ account (`META_ACCESS_TOKEN`) |
| Dry-run default | No (writes directly on `sync:instagram`) | Yes (`--execute` required) |
| Image storage & format | `src/assets/instagram/<id>.webp`, max width 1440px, quality 90 (Astro `<Image>`) | `public/instagram/<id>.webp`, max width 440px, quality 82 |
| URL signature churn guard | None (daily commits even on signature rotation, e.g., `9af47b9`, `9ac0d4b`, `c94ad70`) | Yes (rewrites JSON only when non-signature fields change) |
| Orphan media pruning | None | Yes (`pruneOrphanedMedia`) |
| Cover refresh escape hatch | None | Yes (`--refresh-media`) |
| Carousel handling | Collapses album to primary child ID/image only | Keeps post cover only (1 tile per post) |
| Reels handling | Downloads MP4 into `public/reels/<id>.mp4` via `ffmpeg` if uncopyrighted, else embed/permalink fallback | Thumbnail only (`localImage`) |
| Unit tests | None | `instagram-local-media.test.mjs` (15 passing assertions) |

## 4. Capture Create Caffeinate Evidence

- Branch `ccc-overhaul` (`66e8438`): superseded by `main` (`7f9b591`), which incorporates `ccc.astro` overhaul, 5-field `CccInquiryModal.astro`, and shared `FlipCard`.
- Curated vs chronological separation:
  - `/ccc/` (`sites/hey-this-is-andrew/src/pages/ccc.astro`): renders 25 curated images from `src/assets/ccc/s01..s13` and external `CCC_PORTFOLIO` (`https://the.fotoapp.co/capturecreatecaffeinate`). Zero chronological Instagram feed items mixed in.
  - Homepage `WorkWithAndrew.astro` -> `PhotographyPortfolio.astro`: renders chronological CCC Instagram feed (`instagram-feed.json`, 32-item cap) via `@andrew/ui/PhotoElevator.astro`. Fallback array `FALLBACK_PORTFOLIO_PHOTOS` hardcodes dead `permalink: 'https://capturecreatecaffeinate.com/'` (DNS `NXDOMAIN` verified in `docs/antigravity-branch-implementation-plan.md`).
- Live `/api/contact` GET responses (2026-12-17):
  - Cloudflare Worker (`https://hey-this-is-andrew.heythisisandrewb.workers.dev/api/contact`): `{"status":"ok","configured":true,"message":"Contact API endpoint is configured and active."}`
  - GitHub Pages (`https://heythisisandrew.github.io/hey-this-is-andrew/api/contact`): `{"error":"not_configured","configured":false,"message":"Contact API endpoint is awaiting RESEND_API_KEY secret."}`
- `src/pages/api/contact.ts` line 78 routes `requestedRecipient === 'capturecreatecaffeinate@gmail.com'` strictly to `capturecreatecaffeinate@gmail.com`; all other requests route to `heythisisandrewb@gmail.com`.
- Resend sender fallback (line 108): `getEnvVar(context, 'RESEND_FROM_EMAIL') || 'HEY_THISISANDREW <onboarding@resend.dev>'`.
- `src/data/ccc.ts` line 33: `export const CCC_REEL_URL = '';` (hides "Watch the reel" CTA on `/ccc/`).
