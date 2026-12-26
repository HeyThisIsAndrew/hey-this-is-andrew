# Unified QA Audit Results and Shared Monorepo Test Matrix

**Audit Date:** 2026-12-23
**Author:** Agent G (`qa-security`)
**Targets Audited:**
- Local build of `sites/hey-this-is-andrew` (`main` `7f9b5919`, built to isolated scratch directory and served on `127.0.0.1:4392`, server shut down post-audit; port `4392` verified free).
- Live read-only GET probes: `https://hey-this-is-andrew.heythisisandrewb.workers.dev/` (`ae0a27b8`), `https://heythisisandrew.github.io/hey-this-is-andrew/` (`2026-12-23T18:02:38Z`), sibling Workers (`netta-henna-and-feathered-soul`, `reelay`, `venomslab` at `32671c82`, `andrew-substack-relay`), and `https://beunconventionalhq.com/` (`30bf5551`).
- Existing test suites: monorepo `e2e/**`, `playwright.config.ts`, `scripts/cloudflare.test.mjs`, `sites/hey-this-is-andrew/scripts/*.test.mjs`, `packages/*/scripts/*.test.mjs`, and `BeUnconventionalHQ` (`30bf5551`, `package.json`, `scripts/e2e-*.test.mjs`, `scripts/run-qa.mjs`, `scripts/visual-parity.mjs`, `docs/audits/production-audit/TEST-MATRIX.md`).

**Evidence Artifacts:**
- [playwright-9vp-audit.json](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/playwright-9vp-audit.json) (`144` Chromium cells + `22` WebKit cells + interactive/axe/perf/SEO telemetry)
- [live-headers-seo.json](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/live-headers-seo.json) (`33` live read-only GET probes)
- [evidence/qa-security/screenshots/](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/) (Chromium and WebKit visual captures across `320`, `390`, `1440`, `3840`)
- [agent-g-findings.md](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/findings-slices/agent-g-findings.md)

---

## 1. Browser Engine and Environment Verification Matrix

| Browser / Engine | Version / Cache Status | Verification Status | Exact Coverage Executed |
| --- | --- | :---: | --- |
| **Playwright Chromium (Blink)** | `156.0.8078.4` (`chromium-1255` installed in `~/Library/Caches/ms-playwright/`) | **Verified** | `16` routes x `9` viewports (`320, 390, 430, 768, 1024, 1440, 1920, 2560, 3840`) = **`144` cells**; `axe-core 4.14.0` (WCAG 2.0/2.1/2.2 A/AA + best-practice) on all `16` routes at `390x844` and `1440x900`; LCP/CLS/asset payload telemetry; interactive checks (`BrandAccordion`, `PhotoElevator`, `CommandPalette`, `NewsletterSignup`, `ExpandSection`, `CccInquiryModal`, Mobile Nav Drawer, `prefers-reduced-motion`). |
| **Playwright WebKit** | `27.2` (`webkit-2370` installed in `~/Library/Caches/ms-playwright/`) | **Verified** | `11` representative routes x `2` viewports (`390x844`, `1440x900`) = **`22` cells**; `0px` horizontal overflow; `0` console/page errors; full interactive verification confirming parity (and reproducing mobile drawer Escape-close failure). |
| **Playwright Firefox (Gecko)** | Binary **not installed** in `~/Library/Caches/ms-playwright/` | **Unverified** | Per read-only audit rules, global browser binaries were not installed. **Explicitly marked UNVERIFIED (never marked passed).** Must be added to CI matrix. |
| **Physical iOS Safari / Android Chrome** | No hardware attached | **Unverified** | Touch gestures, iOS safe-area/Dynamic Island chrome, and hardware keyboard resize verified only via Playwright emulation (`hasTouch: true, isMobile: true`). |
| **Spoken Screen Readers (VoiceOver / NVDA / JAWS)** | Programmatic only | **Partially Verified (Programmatic)** / **Unverified (Audio)** | ARIA attributes, roles, landmarks, labels, focus management, and keyboard navigation tested via `axe-core` and Playwright; live spoken audio unverified. |

---

## 2. Personal Site 9-Viewport Technical Audit Results (`hey-this-is-andrew`)

### 2.1 16 Routes x 9 Viewports Matrix (`320px` through `3840px`)

*Global invariants across all 144 Chromium cells and 22 WebKit cells:*
- **Document horizontal overflow:** **`0px`** on `144/144` Chromium cells and `22/22` WebKit cells (`scrollWidth === clientWidth`).
- **Broken or distorted images:** **`0`** broken (`naturalWidth === 0`) and **`0`** aspect-distorted images across all checks.
- **Heading hierarchy skips:** **`0`** skipped heading levels across all `16` routes.
- **Uncaught JavaScript `pageerror`s:** **`0`** across all `166` browser loads (the only console error was the expected HTTP `404` resource status on `/nonexistent-audit-404/`).

*Legend:* `PASS` = clean render with 0 overflow/broken media and no route-specific axe failure; `WARN` = clean layout with moderate landmark (`region` on `.client-work-footer-contact`), desktop footer `13px` target-height, or visual polish defect; `FAIL` = confirmed WCAG 2.2 AA `serious` axe violation (contrast, prohibited ARIA, label mismatch) or interactive a11y failure.

| Route | HTTP | 320 | 390 | 430 | 768 | 1024 | 1440 | 1920 | 2560 | 3840 | WebKit (390/1440) | Axe (390 / 1440) | Finding IDs |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| `/` (Homepage) | 200 | WARN | **FAIL** | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN / WARN | `1 / 1` (`region`) | `A11Y-001`, `A11Y-004`, `A11Y-005`, `A11Y-006`, `PERF-001`, `SEO-001` |
| `/about/` | 200 | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | PASS / PASS | `1 (3n) / 1 (3n)` (`color-contrast`) | `A11Y-002`, `A11Y-005` |
| `/brands/` | 200 | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | PASS / PASS | `1 (1n) / 1 (2n)` (`label-content-name-mismatch`) | `A11Y-003`, `A11Y-005` |
| `/brands/be-unconventional-hq/` | 200 | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | PASS / PASS | `4 (20n) / 4 (20n)` (`color-contrast` x16, `aria-prohibited-attr`, `label-content-name-mismatch` x2, `region`) | `A11Y-002`, `A11Y-003`, `A11Y-005`, `A11Y-006` |
| `/brands/sip-the-magic/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | PASS / PASS | `1 / 1` (`region`) | `A11Y-005`, `A11Y-006` (unlisted `noindex`) |
| `/ccc/` | 200 | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | PASS / PASS | `2 / 2` (`aria-prohibited-attr`, `region`) | `A11Y-003`, `A11Y-005`, `A11Y-006` |
| `/gear/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | PASS / PASS | `1 / 1` (`region`) | `PERF-002` (`301 KB` HTML, `0.0755` CLS), `A11Y-005`, `A11Y-006` |
| `/latest/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | PASS / PASS | `1 / 1` (`region`) | `A11Y-005`, `A11Y-006` |
| `/writing/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | PASS / PASS | `1 / 1` (`region`) | `A11Y-005`, `A11Y-006` |
| `/writing/dev-diary-.../` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | N/A | `1 / 1` (`region`) | `A11Y-005` (`22px` inline article links on mobile), `A11Y-006` |
| `/work-with-me/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | PASS / PASS | **`0 / 0`** | `SEO-003` (`372`-char meta description), `A11Y-005` |
| `/links/` | 200 | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | **FAIL** | PASS / PASS | `1 (2n) / 1 (2n)` (`color-contrast`) | `A11Y-002` (`#777` footer text), `A11Y-005` (`42x44` Privacy link) |
| `/privacy/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | N/A | `1 / 1` (`region`) | `SECURITY-006`, `A11Y-005`, `A11Y-006` |
| `/sitemap/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | N/A | `1 / 1` (`region`) | `A11Y-005`, `A11Y-006` |
| `/kit/` | 200 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | N/A | `1 / 1` (`region`) | `SECURITY-006` (publicly shipped showroom), `A11Y-005`, `A11Y-006` |
| `/nonexistent-audit-404/` | 404 | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | WARN | N/A | `1 / 1` (`region`) | `SEO-002` (missing `noindex`, self-canonical `/404/`), `A11Y-005`, `A11Y-006` |

### 2.2 Homepage Geometry Across All 9 Viewports

| Viewport | Overflow | Hero Height (`#overview`) | `#directory` Top (Visible Above Fold?) | Nav Height | Footer Height | Visual & Layout Notes |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| `320x568` | `0px` | `475px` | `553px` (15px pad only) | `78px` | `753px` | Tagline clips to `"CREATOR, PHOTOGRAPHER, COFFEE..."` ([chromium-home-320.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-320.png)). |
| `390x844` | `0px` | `751px` | `829px` (15px pad only) | `78px` | `732px` | Tagline clips with 4 dots (`"COFFEE DRINKER...."`); mobile drawer leaves hero CTA peeking below ([chromium-home-390-drawer.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-390-drawer.png)). |
| `430x932` | `0px` | `839px` | `917px` (15px pad only) | `78px` | `732px` | Full-viewport hero pushes `BrandAccordion` completely below fold. |
| `768x1024` | `0px` | `913px` | `991px` (33px pad only) | `78px` | `732px` | Clean stacking; `0px` overflow. |
| `1024x768` | `0px` | `657px` | `735px` (33px pad only) | `78px` | `716px` | Desktop nav single-line; `0px` overflow. |
| `1440x900` | `0px` | `816px` | `886px` (14px pad only) | `70px` | `362px` | `BrandAccordion` invisible on initial paint; CCC zoomed headline clips `"DOOR."` to `"THROUGH YOUR..."` ([chromium-home-1440-bacc-zoomed.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-1440-bacc-zoomed.png)). |
| `1920x1080` | `0px` | `969px` | `1047px` (33px pad only) | `78px` | `435px` | Clean proportions; `0px` overflow. |
| `2560x1440` | `0px` | `1329px` | `1407px` (33px pad only) | `78px` | `435px` | Clean scaling; `0px` overflow. |
| `3840x2160` | `0px` | `2049px` | `2127px` (33px pad only) | `78px` | `435px` | Nav links and hero wordmark/CTAs look undersized and pushed to corners on 4K; adopt HQ `8fa7a7e8` centered 4K masthead scaling ([chromium-home-3840.png](file:///Users/thisisandrew/Documents/UpSkill_Projects/hey-this-is-andrew/docs/audits/creator-platform/evidence/qa-security/screenshots/chromium-home-3840.png)). |

### 2.3 Interactive Component Verification (Chromium 156 & WebKit 27.2)

| Component / Flow | Chromium 156 | WebKit 27.2 | Measured Result & Defects |
| --- | :---: | :---: | --- |
| **BrandAccordion (`[data-bacc]`)** | **PARTIAL** | **PARTIAL** | 3 panels (`be` default open -> switches to `ccc` -> `is-zoomed` opens -> `Escape` closes -> switches to `sip-the-magic`). **Visual defect:** in zoomed view at `1440x900`, CCC headline `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR."` truncates via `-webkit-line-clamp: 3` to `"CONTENT THAT BRINGS PEOPLE THROUGH YOUR..."`. |
| **PhotoElevator (`.photo-section`)** | **PASS (Layout & Motion)** | **PASS (Layout & Motion)** | Renders 4 vertical columns on desktop (`1440px`), 2 on mobile (`390px`), `0` broken images. Under `prefers-reduced-motion: reduce`, `animationName === "none"` and `.photo-wall` expands to static grid (`wallHeight: 7280px`). *(Automated click-zoom requires scrolling a mid-column card into the viewport mask rather than clicking off-screen `.photo-item:first`.)* |
| **ExpandSection (`/kit/`)** | **PASS** | **PASS** | Click toggles `aria-expanded="true"`, reveals panel, updates URL hash. |
| **CommandPalette (`#command-palette`)** | **PASS (Axe) / FAIL (Isolation)** | **PASS (Functional)** | Opens on click, `0` axe violations on empty dialog, returns `10` matches for `"sony"`, closes on `Escape`. **Isolation defect (`SECURITY-007`):** ships BE Unconventional's `logo-mark.webp` as fallback thumbnail inside `@andrew/ui`. |
| **Mobile Nav Drawer (`#mobile-menu`)** | **FAIL** | **FAIL** | Opens on `.menu-btn` click, but **fails to close on `Escape`** (`drawerClosedOnEsc: false` in both Chromium and WebKit), **fails to set `inert` or `aria-hidden="true"`** on `#main-content` / `#site-camera-stage` (`mainInert: false, stageInert: false`), and visually stops above the bottom of the screen exposing hero CTA buttons behind it (`A11Y-001`). |
| **NewsletterSignup (`#newsletter-form`)** | **PARTIAL** | **PARTIAL** | Invalid email `"not-an-email"` displays `#newsletter-error` (`role="alert"`), but omits `aria-invalid="true"` on `#newsletter-email` (`nlAriaInvalid: null`) (`A11Y-004`). No live submit executed. |
| **CccInquiryModal (`#ccc-inquiry-modal`)** | **PASS** | **PASS** | Opens cleanly (`open` attribute set), `0` axe violations inside modal, closes on `Escape`. No live submit executed. |

### 2.4 Performance, Asset Payload, and Caching Audit

| Route (`1440x900` Local) | LCP (Local) | CLS | HTML | JS (Files) | CSS | Key Findings |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| `/` (Homepage) | `420ms` | `0.0044` | `143 KB` | `90 KB` (`11`) | `169 KB` | `4` separate blocking Google Fonts `<link>` requests on `/` (`Barlow Condensed+Inter+JetBrains Mono`, `Saira Condensed`, `Fraunces`, `Cinzel`); `11` module scripts lack HQ's `fetchpriority="low"` optimization (`b64b2c92`); live CF serves `max-age=0, must-revalidate` with no `public/_headers` 30-day cache for unhashed assets (`PERF-001`, `PERF-003`). |
| `/gear/` | `228ms` | **`0.0755`** | **`301 KB`** | `67 KB` (`12`) | `118 KB` | Highest CLS (`0.0755`, approaching `0.10` CWV ceiling) and largest HTML document (`301 KB`, 2.1x homepage) (`PERF-002`). |
| `/ccc/` | `148ms` | `0.0080` | `80 KB` | `70 KB` (`10`) | `132 KB` | Loads 3 extra Google Font families (`Bodoni Moda`, `Cinzel`, `Newsreader`). |
| `/brands/be-unconventional-hq/` | `312ms` | `0.0054` | `73 KB` | `59 KB` (`9`) | `117 KB` | Clean CLS; `Saira Condensed` font request. |
| `/about/` | `268ms` | `0.0029` | `70 KB` | `57 KB` (`10`) | `105 KB` | Extra `Cinzel` font request solely for quote band. |
| `/links/` | `124ms` | `0.0000` | `27 KB` | `35 KB` (`5`) | `84 KB` | Lightest route; `0` CLS. |
| `/privacy/`, `/sitemap/`, `/kit/` | `112-172ms` | `0.031-0.036` | `45-85 KB` | `55-89 KB` (`8-12`) | `76-134 KB` | Mild initial CLS (`0.031-0.036`) from webfont swap / `.reveal` layout settling. |

### 2.5 SEO and Live Origin Integrity Audit

| Check | Cloudflare Worker (`ae0a27b8`) | GitHub Pages (`2026-12-23`) | Verdict & Finding ID |
| --- | --- | --- | --- |
| **Canonical & Sitemap Split** | `canonical` + `sitemap-0.xml` point to `https://hey-this-is-andrew.heythisisandrewb.workers.dev/...` (`Allow: /`). | `canonical` + `sitemap-0.xml` point to `https://heythisisandrew.github.io/hey-this-is-andrew/...` (`Allow: /`). | **FAIL (`SEO-001`, P1):** Dual live origins competing in search index with conflicting canonicals. Pick one canonical production origin (custom domain on Cloudflare) and `noindex` or `301`-redirect the secondary origin. |
| **404 Page (`404.astro`)** | HTTP `404`, **omits `noindex`**, sets `<link rel="canonical" href=".../404/">`. | HTTP `404`, **omits `noindex`**, sets `<link rel="canonical" href=".../404/">`. | **FAIL (`SEO-002`, P2):** Add `noindex={true}` on `404.astro` and omit `<link rel="canonical">` on 404 responses. |
| **XML Sitemap (`sitemap-0.xml`)** | `21` URLs, **includes `/build/`** (redirect stub to `/writing/#goals`), **0 `<lastmod>` tags**. | `21` URLs, **includes `/build/`**, **0 `<lastmod>` tags**. | **FAIL (`SEO-002`, P2):** Exclude `/build/` (and `/sitemap/` or `/links/` if desired) in `astro.config.mjs` `sitemap.filter`, and emit `<lastmod>` from article/content timestamps. |
| **Meta Descriptions & Titles** | `/work-with-me/` description is **`372` chars**; `/writing/dev-diary-.../` title `63` chars; all other routes `23-56` chars. | Same. | **WARN (`SEO-003`, P3):** Trim `/work-with-me/` meta description to `<= 155` chars. |
| **JSON-LD & OG/Twitter** | Valid JSON-LD (`0` parse errors): `Person` + `WebSite` on all routes; `BlogPosting` on `/writing/[slug]/`. Valid `og:*` + `twitter:card`. | Same. | **PASS** (enhance with `BreadcrumbList` on subpages and `CollectionPage` on `/writing/`, `/brands/`, `/gear/`). |
| **Sibling Worker (`netta`)** | Emits **duplicate `<meta name="viewport">`** tags on `netta-henna-and-feathered-soul.heythisisandrewb.workers.dev/`. | N/A | **WARN (`SEO-003`):** Remove manual viewport tag in Netta layout since `@andrew/ui/ChromeMeta` already emits one. |

---

## 3. Existing Test Infrastructure Inventory (Monorepo vs. HQ `30bf5551`)

| Layer / Location | Current File Count | Runner / Tooling | Current Health & Gaps |
| --- | :---: | --- | --- |
| **Monorepo Root (`scripts/cloudflare.test.mjs`)** | `1` file (`15` tests) | `node --test` | **BROKEN (`13/15` pass, `2` FAIL on `7f9b5919`):** hardcodes `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'reelay']`, breaking when `sites/venomslab/` opted into Cloudflare (`TEST-002`). |
| **Monorepo E2E (`e2e/*.spec.ts`, `playwright.config.ts`)** | `13` spec files (`68` test definitions) | `@playwright/test 1.64.0` (`chromium-desktop` 1440 + `chromium-mobile` 390) | **BROKEN IN LIVE CI (`TEST-001`):** Run `50007420726` failed `4` tests (`e2e/hero.spec.ts:23` expects `/^https?:\/\//` but receives internal `/writing/...` slide; `e2e/build-navigation.spec.ts:58`). Only runs Chromium; skips WebKit/Firefox and `320/430/768/1024/1920/2560/3840` viewports; runs non-blocking in `deploy.yml`; **never runs in `cloudflare.yml`**. |
| **Personal Site Unit & Dist (`sites/hey-this-is-andrew/scripts/`)** | `7` unit/contract tests + `audit-dist.mjs` | `node` | Solid built-HTML checks (`audit-dist.mjs`: h1, em dashes, Instagram CDN hotlinks, broken links/srcset, dead anchors, local-cms leak), but lacks security header checks, image `sizes`/LCP budget checks, and cross-site isolation checks. |
| **Workspace Packages & Sibling Sites** | `16` files (`2` ui, `5` content-pipeline, `4` local-cms, `3` venomslab, `2` reelay) | `node` / `node --test` | `sites/netta-henna-and-feathered-soul` has **0 tests**; `sites/venomslab/package.json` has **no `"test"` script** so its `3` `*.test.mjs` files never run in `pnpm -r test` (`TEST-003`)! |
| **BeUnconventionalHQ (`30bf5551`) Offline Unit/Contract (`npm test`)** | **`124`** test suites | `node` / `node --test` | Gold-standard coverage: security (`actions-forms`, `human-cookie`, `privacy-surfaces`, `headers-integrity`, `labs-gating`, `image-proxy`), automation (`social-blast`, `dispatch-kit`, `dispatch-topics`, `newsletter-prefs`, `sync-wiring`), lifecycle (`deploy-lifecycle`, `fyc-lifecycle`, `promotion`, `events`, `event-passed`, `lifecycle-scenarios`), perf (`gtm-single-loader`, `home-lcp-budget`, `lcp-preload`, `third-party-critical-path`), SEO (`seo-meta`, `seo-routing`, `seo-structured`), harness self-test (`e2e-harness.test.mjs`), and no hardcoded counts (`4bdebf49`). |
| **BeUnconventionalHQ (`30bf5551`) Built-Site Sweeps (`test:dist`)** | **`8`** static sweeps | `node` + `node-html-parser` | `labs-gating.dist`, `titles-isolation.dist`, `redirects-unique.dist`, `e2e-global-qa-sweep`, `anchor-integrity.dist`, `link-integrity.dist`, `release-brief.dist`, `press-ready.dist`. |
| **BeUnconventionalHQ (`30bf5551`) Browser E2E (`scripts/e2e-*.test.mjs`)** | **`44`** suites (`174` total distinct `*.test.mjs` on disk) | Puppeteer (`e2e-browser.mjs`, `e2e-run.mjs`, `e2e-server.mjs`) + `run-qa.mjs` + `visual-parity.mjs` + `lighthouse-check.mjs` | Dynamic disk discovery, port-4321 orphan reclamation, max 1 retry, bounded `CI_SKIP <= 2`, SHA-256 visual parity snapshots (`visual-parity.mjs`), Lighthouse mobile+desktop gates (`lighthouse-check.mjs`). |

---

## 4. Unified Monorepo Test Architecture (Preserving 100% of HQ Coverage)

### 4.1 Five-Tier Shared Testing Pyramid

Extract reusable QA harnesses into a new internal workspace package **`packages/test-harness/`** (devDependency only, zero production bundle weight) so every creator site inherits full security, accessibility, SEO, responsive, and isolation verification out of the box, while HQ retains 100% of its `174` domain-specific suites inside `sites/be-unconventional-hq/scripts/`.

```mermaid
flowchart TB
  T1["Tier 1: Offline Unit & Contract (pnpm test) - Zero dist/ reads, zero hardcoded counts (4bdebf49), zero orphan tests"]
  T2["Tier 2: Built-Site Static Sweep (pnpm test:dist) - HTML, links, anchors, headers, labs-gating, client isolation"]
  T3["Tier 3: Browser E2E + Axe-Core (pnpm test:e2e) - Playwright Chromium + WebKit + Firefox across 9 viewports"]
  T4["Tier 4: Visual Parity & Protected Design (pnpm test:visual) - SHA-256 + Pixel Diff for BrandAccordion, PhotoElevator, Hero"]
  T5["Tier 5: Performance & Live Verification (pnpm test:perf / pnpm cf verify) - Lighthouse Budgets + Live Build-SHA & Header Smoke"]
  T1 --> T2 --> T3 --> T4 --> T5
```

### 4.2 Exact Capability Extraction and Preservation Matrix

| Shared Harness Module (`packages/test-harness/`) | Source(s) Consolidated | Applies To | Blocking Gate |
| --- | --- | --- | --- |
| `src/dist-sweep.mjs` | Monorepo `sites/hey-this-is-andrew/scripts/audit-dist.mjs` + HQ `scripts/e2e-global-qa-sweep.test.mjs`, `anchor-integrity.dist.test.mjs`, `link-integrity.dist.test.mjs`, `redirects-unique.dist.test.mjs` | **All sites** (config-driven rules per `creator.config.ts`) | PR CI + Pre-Deploy |
| `src/security-headers.test.mjs` | HQ `scripts/headers-integrity.test.mjs` + `scripts/labs-gating.test.mjs` + `scripts/labs-gating.dist.test.mjs` | **All Cloudflare sites** | PR CI + Pre-Deploy |
| `src/client-isolation.test.mjs` | New (`SECURITY-007`) + HQ `scripts/titles-isolation.dist.test.mjs` | **All packages & all sites** | PR CI (always runs) |
| `src/playwright-9vp.mjs` | New 9-viewport + `axe-core` harness (`320, 390, 430, 768, 1024, 1440, 1920, 2560, 3840`) replacing hardcoded 2-viewport `playwright.config.ts` | **All sites** (Chromium + WebKit on PR; + Firefox nightly/release) | PR CI + Pre-Deploy |
| `src/visual-parity.mjs` | HQ `scripts/visual-parity.mjs` generalized to accept `--site <slug> --routes <file> --widths 320,390,768,1440,3840` | **Protected-design sites** (`hey-this-is-andrew`, `be-unconventional-hq`) | Refactor / UX PRs |
| `src/harness-integrity.test.mjs` | HQ `scripts/e2e-harness.test.mjs` + `4bdebf49` dynamic-count lint | **Monorepo root & every site** (catches orphaned test files like `sites/venomslab/scripts/*.test.mjs`!) | PR CI (Tier 1) |
| `src/lighthouse-gate.mjs` | HQ `scripts/lighthouse-check.mjs` + `scripts/lighthouse-pages.test.mjs` | **Production sites** (`hey-this-is-andrew`, `be-unconventional-hq`, client sites) | PR CI (main) |
| **HQ Domain Suites (`174` files)** | `BeUnconventionalHQ/scripts/*.test.mjs` preserved verbatim inside `sites/be-unconventional-hq/scripts/` (`npm test` -> `pnpm --filter be-unconventional-hq test`, `test:dist`, `test:e2e`) | **`sites/be-unconventional-hq` only** (zero deletion, zero weakened assertions, Puppeteer suites retained until optionally migrated) | HQ PRs + HQ Cutover |

### 4.3 Mandatory CI Gating Rules (`TEST-001`, `TEST-002`, `TEST-003`)

1. **Fix `scripts/cloudflare.test.mjs` immediately (`4bdebf49` principle):** Derive expected site lists dynamically from `sites/*/package.json` (`pkg.cloudflare?.worker && !NEVER_DEPLOY.has(dir)`) and workspace dependency graphs instead of hardcoding `['hey-this-is-andrew', 'netta-henna-and-feathered-soul', 'reelay']`.
2. **Fix the 2 failing `e2e/` tests (`hero.spec.ts:29`, `build-navigation.spec.ts:58`):** Allow internal relative paths matching `BASE_PATH` (`/writing/...`) alongside `^https?:\/\/` in `hero.spec.ts:29`, and verify `/writing/` renders cleanly with JS disabled.
3. **Make E2E block production deploys:** In `deploy.yml` (until GitHub Pages is retired/redirected) and `cloudflare.yml` (via `ci.yml` branch protection on `main` + pre-deploy smoke gate), a failing Playwright E2E or `audit-dist` check MUST block deployment.
4. **Wire every site's tests into `pnpm test`:** Add `"test"` scripts to `sites/venomslab/package.json` (wiring its 3 existing `*.test.mjs` files) and `sites/netta-henna-and-feathered-soul/package.json` (wiring shared `dist-sweep` + `security-headers`), enforced by `harness-integrity.test.mjs` so zero orphaned `*.test.mjs` files can exist anywhere in `sites/` or `packages/`.
5. **Expand Playwright browser matrix:** Add `webkit-desktop` (`1440x900`), `webkit-mobile` (`390x844`), and `firefox-desktop` (`1440x900`) projects in `playwright.config.ts`, plus a dedicated `e2e/9-viewport-a11y.spec.ts` covering all 9 viewports (`320..3840`) and `axe-core` WCAG 2.2 AA (`0` critical/serious violations).

---

## 5. Milestone 8: Fictional Creator E2E Acceptance Suite Specification

Before onboarding the first commercial creator client (Milestone 8), CI must pass an automated end-to-end acceptance suite (`scripts/milestone-8-fictional-creator.test.mjs` + `e2e/fictional-creator.spec.ts`) using a synthetic, disposable creator fixture **`nova-roast-films`** ("Nova Roast Films", `novaroastfilms.example`, dark/warm custom theme, YouTube + Instagram + Contact enabled, Outbound Social Blast disabled by default, Newsletter optional/disabled).

### 5.1 Acceptance Test Scenarios (10 Mandatory Gates)

| Gate | Automated Verification | Pass Criteria |
| :---: | --- | --- |
| **M8-01: Scaffold & Config Validation** | Run `pnpm new-site nova-roast-films --fixture` into a temp workspace copy; validate `creator.config.ts` against Zod schema `CreatorSiteConfigV1`. | Valid config passes; invalid config (missing required fields, secret-like token in public config, invalid URL) fails fast with actionable error. |
| **M8-02: Dependency Graph & Selective CI** | Run `pnpm cf changed` on a synthetic diff touching only `sites/nova-roast-films/src/pages/index.astro`. | Returns `["nova-roast-films"]` ONLY; `hey-this-is-andrew`, `netta`, `reelay`, `venomslab`, and `be-unconventional-hq` are untouched. |
| **M8-03: Zero-Bloat Production Build** | Build `sites/nova-roast-films` (static + Cloudflare adapter mode). | Build succeeds in `< 15s`; `dist/` contains zero React, Tailwind, Sanity, or `@andrew/local-cms` runtime chunks when those optional modules are disabled. |
| **M8-04: Static Sweep & Security Headers** | Run `packages/test-harness/src/dist-sweep.mjs` + `security-headers.test.mjs` against `dist/`. | `0` broken links/images/anchors, `0` em dashes, single `<h1>`, valid canonical/sitemap/robots/JSON-LD, all `6` security headers in `public/_headers`, zero duplicate `/*` blocks, dev `/kit/` absent in production build. |
| **M8-05: Multi-Creator Client Isolation** | Run `client-isolation.test.mjs` + `isolation.dist.test.mjs` on built `nova-roast-films`. | **Zero** occurrences of `HEY_THISISANDREW`, `Andrew Baxter`, `BE Unconventional`, `beunconventionalhq`, `Capture Create Caffeinate`, `capturecreatecaffeinate`, `Sip the Magic`, `logo-mark.webp` (BE logo), or foreign KV/account IDs anywhere in HTML/JS/CSS/JSON. |
| **M8-06: Preview Kill-Switch & Noindex** | Build with `CF_PREVIEW=1` (`pnpm cf build nova-roast-films --preview feat/test`). | `robots.txt` is `Disallow: /`; `<meta name="robots" content="noindex, nofollow">`; `_headers` merges `X-Robots-Tag: noindex, nofollow` inside existing `/*` without dropping CSP/HSTS; `POST /api/contact` and `POST /api/youtube-webhook` return dry-run / `403 preview_blocked` with zero external HTTP calls. |
| **M8-07: Security Endpoint Hardening** | Exercise `nova-roast-films` Worker handlers in Miniflare/unit harness: forged/missing Turnstile, 6th request in 60s (`FORM_RATE_LIMITER`), oversized payload, bad Origin, missing/invalid `X-Hub-Signature` on `/api/youtube-webhook`. | Rate limiter returns `429`; missing/bad Turnstile returns `403`; invalid WebSub HMAC returns `403`; upstream 502 error response contains zero raw vendor body (`details` absent). |
| **M8-08: 9-Viewport Responsive & WCAG 2.2 AA** | Run Playwright (`Chromium` + `WebKit`) across `320, 390, 430, 768, 1024, 1440, 1920, 2560, 3840` + `axe-core` WCAG 2.2 AA. | `0px` horizontal overflow on all 9 viewports; `0` critical/serious `axe-core` violations; all interactive controls `>= 24x24px` (desktop) and `>= 44x44px` (mobile `<= 430px`); mobile drawer traps focus/sets `inert` and closes on `Escape`. |
| **M8-09: Protected Component Reuse & Outbound Safety** | Render `BrandAccordion` and `PhotoElevator` with `nova-roast-films` media; verify `LIVE_PLATFORMS` defaults to `""` (dry-run only). | Accordion switches/zooms/closes via keyboard and click; Elevator scrolls & respects `prefers-reduced-motion: reduce`; zero outbound social/newsletter calls executed by default. |
| **M8-10: Offboarding Cleanliness** | Remove `sites/nova-roast-films` fixture and re-run `pnpm cf list` and `pnpm test`. | `nova-roast-films` cleanly absent from Cloudflare registry and workspace graph; all remaining tests pass with zero hardcoded-list breakage. |
