# Architecture Investigation Evidence: Workspace & HQ Inventory

Verified read-only on 2026-12-23 against:
- `hey-this-is-andrew` monorepo local HEAD: `7f9b5919a3ab8b983a65df9d45ffcc83ad5c13c2` (`[ahead 6, behind 52]` vs `origin/main` `32671c8`; dirty `sites/hey-this-is-andrew/src/data/social-latest.json` and `public/social-thumbs/*`)
- `BeUnconventionalHQ` HEAD (`feat/newsletter-banner` / `origin/main`): `30bf55518e2681ca158e3a15c804ec0d3de14f15` (PRs #322-#327 merged; local dirty WIP: `src/components/HomeSpotlightBar.astro`, `src/data/articles.json`, untracked `yt-vb4YjO1vWw8.webp`)

## 1. Monorepo Package & Site Dependency Matrix

| Workspace Package / Site | Depends on `@andrew/tokens` | Depends on `@andrew/ui` | Depends on `@andrew/content-pipeline` | Depends on `@andrew/local-cms` | Heavy / Specialized Deps | Deploy Target |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `packages/tokens` | - | No | No | No | None (CSS only) | Shared package |
| `packages/ui` | Yes (`workspace:*`) | - | No | No | `fuse.js`, `qrcode`, peer `astro ^7.3.1` | Shared package |
| `packages/content-pipeline` | No | No | - | No | `fast-xml-parser`, `sanitize-html`, `sharp` | Shared package + `substack-relay` Worker |
| `packages/local-cms` | No | No | No | - | Peer `astro ^7.3.1` (dev only) | Shared package |
| `templates/site-starter` | Yes | Yes | No | Yes (devDep) | `astro`, `sharp` | Template |
| `sites/hey-this-is-andrew` | Yes | Yes | Yes | Yes (devDep) | `@astrojs/cloudflare`, `@astrojs/rss`, `@astrojs/sitemap`, `fuse.js`, `sharp`, `@fontsource/syne`, `opentype.js` | Cloudflare Worker (`hey-this-is-andrew`) + GitHub Pages |
| `sites/netta-henna-and-feathered-soul` | Yes | Yes | No | Yes (devDep) | `astro`, `sharp` | Cloudflare Worker (`netta-henna-and-feathered-soul`) + GitHub Pages preview |
| `sites/venomslab` | Yes (uses `themes/venomslab.css`) | Yes (uses `venomslab/*`) | No | Yes (devDep) | `gsap`, `lenis`, `three`, `sharp` | Cloudflare Worker (`venomslab`, static) |
| `sites/reelay` | Yes | Yes | No | No | `@fontsource-variable/inter`, `astro`, `sharp` | Cloudflare Worker (`reelay`, static) + GitHub Pages preview |
| `sites/be-unconventional-hq` (outdated reference copy) | No (`package.json` omits) | Yes (`workspace:*`) | No | No | `@astrojs/cloudflare`, `@astrojs/react`, `@tailwindcss/vite`, `@sanity/client`, `@sanity/astro`, `sanity`, `react`, `tailwindcss`, `puppeteer`, `lighthouse` | **NEVER DEPLOY** (`NEVER_DEPLOY` in `scripts/cloudflare.mjs`) |
| `BeUnconventionalHQ` (authoritative standalone repo, `30bf5551`) | No (standalone npm) | No (standalone npm) | No (standalone npm) | No (uses `src/components/admin/LocalCmsApp.tsx`) | `astro ^7.5.3`, `@astrojs/cloudflare ^14.4.11`, `@astrojs/react ^7.1.11`, `@tailwindcss/vite ^4.3.5`, `@sanity/client ^7.23.0`, `@sanity/astro ^3.6.0`, `sanity ^6.4.0`, `react ^19.2.7`, `tailwindcss ^4.3.5`, `liquidjs`, `puppeteer`, `lighthouse` | Cloudflare Workers (`beunconventionalhq`, `hq-social-blast`, `hq-dispatch-kit`, `markdown-for-agents`, `substack-relay`) |

## 2. Hardcoded Creator / Domain / Account Identifiers Found in Shared Layers

1. `packages/ui/src/CommandPalette.astro`:
   - Line 12: `emptyHint = 'Try a title, a studio, or a franchise.'`
   - Line 24: `import logoMark from './assets/logo-mark.webp';` (HQ brand mark bundled inside `@andrew/ui`)
   - Line 148: `timeZone: 'America/Los_Angeles'`
   - Lines 263, 288-292, 319, 430-478: `'START HERE'`, `data-action="open-video"` (`youtube.com`), `item.type === 'hub'`, `upcomingEvents`, `hubCategory`
   - Lines 548, 576: `window.__hqScrollLock`
2. `packages/ui/src/PhotoElevator.astro`:
   - Lines 54-56: `kicker = 'Photography'`, `title = 'Shot on the job.'`, `lede = 'Bar and beverage photography. The work behind Capture Create Caffeinate. Available for select photography work.'`
3. `packages/ui/src/venomslab/*` (14 files) + `packages/ui/package.json` lines 45-58:
   - `OsHeader.astro` lines 48, 66, 71: hardcoded `V_SYSTEM // 001 VENOMSLAB`, `VENOM'S LAB`, `#45D6A0`, `#E5E1D6`, `/lab-notes`, `/the-subject`, `/acquisitions`
   - `LabFooter.astro` lines 24-26, 52, 69: hardcoded `VENOMSLAB`, `INDEPENDENT EXPERIMENTAL ARCHIVE`, `venomslab_intro_seen`
4. `packages/tokens/themes/venomslab.css` and `packages/tokens/themes/hq-red.css`:
   - Site-specific palettes stored inside `@andrew/tokens` instead of site `theme.css` or an explicit optional theme presets subpackage.
5. `packages/content-pipeline/worker/substack-relay.mjs` + `wrangler.jsonc`:
   - `PUBLICATIONS = { thisiscoffeetalk: 'https://thisiscoffeetalk.substack.com' }`
   - Worker name: `andrew-substack-relay`
6. `scripts/cloudflare.mjs` & `scripts/new-site.mjs`:
   - `WORKERS_SUBDOMAIN = 'heythisisandrewb'` (line 51 of `scripts/cloudflare.mjs`)
   - `NEVER_DEPLOY = new Set(['be-unconventional-hq'])` (line 56 of `scripts/cloudflare.mjs`)
   - `scripts/new-site.mjs` lines 67-68: hardcoded `heythisisandrewb.workers.dev` in next-step instructions
7. `sites/hey-this-is-andrew/src/pages/api/contact.ts` & `youtube-webhook.ts`:
   - `contact.ts` lines 4-5: `CCC_EMAIL = 'capturecreatecaffeinate@gmail.com'`, `DEFAULT_EMAIL = 'heythisisandrewb@gmail.com'`
   - `youtube-webhook.ts` lines 34-36: `process.env?.GITHUB_DISPATCH_TOKEN` and hardcoded `https://api.github.com/repos/heythisisandrew/hey-this-is-andrew/dispatches`, with no `x-hub-signature` HMAC verification.

## 3. React, Tailwind, and Sanity Footprint in `BeUnconventionalHQ`

- **React (`@astrojs/react`, `react`, `react-dom`)**: Only 2 `.tsx` files exist in `BeUnconventionalHQ/src/components/`:
  1. `src/components/admin/LocalCmsApp.tsx` (3,382 lines): dev-only (`src/dev-routes/local-cms.astro`), never shipped in production.
  2. `src/components/DesktopCalendar.tsx` (477 lines): single production React island (`client:load` inside `SpanningCalendarModal.astro`).
- **Tailwind (`@tailwindcss/vite`, `tailwindcss`)**: Only 1 `@import 'tailwindcss';` exists (`src/styles/global-base.css:1`). All component styling is custom CSS modules under `src/styles/modules/`.
- **Sanity (`@sanity/client`, `@sanity/astro`, `sanity`, `@sanity/image-url`)**: Production runtime no longer executes GROQ queries (`src/lib/local-content.ts` reads `src/data/videos.json`); `@sanity/astro` (`studioBasePath: '/admin'`) is dev-only and guarded by `isProd` in `astro.config.mjs`. Only `cdn.sanity.io` image URLs (`image-<hash>-<W>x<H>-<ext>`) and dev-time asset uploads remain, a pattern already generalized with zero Sanity SDK in `packages/local-cms/src/sanity.mjs`.

## 4. Key BeUnconventionalHQ PRs #322-#327 Capabilities (`30bf5551`)

- `b7f40f51`: Upgraded to `astro ^7.5.3`, `@astrojs/react ^7.1.11`, `@astrojs/cloudflare ^14.4.11` (explicitly staying on adapter v14 because v15 replaces wrangler).
- `8fa7a7e8`: 4K layout fixes (`#navbar .nav-subrow-inner { max-width: none; }`, `.footer-shell { max-width: none; }`, `/about` & `/author/[slug]` widened to `--page-max`).
- `d61837b3`: Unified single link hover (`color: var(--color-accent-text)`, left-origin underline grow, no resting underline) and single-row filters without an "All" button (`grid-auto-flow: column; grid-auto-columns: 1fr`).
- `666db58e`, `d3d0bcf1`, `b69df68c`: Inline desktop Shorts player + mobile top-layer `<dialog class="short-dialog">` with landscape split (`100dvh - 24px`) and blurred sibling `.short-dialog-glow` (`src/components/tiles/ShortsPlayerRail.astro`, `src/lib/inline-player.ts`, `src/styles/modules/hub-tiles.css`).
- `4a197371`: Single unified content-label classifier (`src/lib/story-type.ts`, `COVERAGE_TYPES`) driving site cards, social blast, Instagram cards, newsletter, and structured data.
- `f2c7b027`: Featured hub & Titles redesign (`src/components/featured/*`, `src/components/titles/*`, `src/components/tiles/*`, `src/styles/modules/hub-tiles.css`).
- `ac2dafa7`: Letterboxd RSS review score ingestion (`src/lib/letterboxd.ts`, `scripts/sync-letterboxd.mjs`).
- `b64b2c92`: Build-time `fetchpriority="low"` module script deferral (`src/lib/low-priority-modules.mjs`).
- `src/styles/modules/a11y.css`: WCAG 2.5.8 block-axis `::before` hit-area expansion (`inset-block: -5px`) + high-contrast dual-halo `:focus-visible`.
- Local WIP (`feat/newsletter-banner`): `src/components/HomeSpotlightBar.astro` replaces `logo-mark.webp` with `beu-crown-a1-color.svg` + typographic outline brand slide linking to `/newsletter`.
