# Protected Design Preservation & Hero Refinement Specification

**Audit Date:** 2026-12-23  
**Author:** Agent D (`personal-ux`)  
**Design Direction:** Approved **A2 Direction** for Phase 3: strictly preserve `hey-this-is-andrew`'s dark monochrome square identity, `BrandAccordion` carousel (switching + click-to-expand fullscreen view), `PhotoElevator` (presentation + animations + scroll + camera zoom), approved brand marks, and original photography, while selectively integrating HQ (`30bf5551`) 4K centered masthead/nav polish (`8fa7a7e8`, `d61837b3`), unified `VideoCard` tiles, Shorts mobile/landscape overlay (`666db58e`, `d3d0bcf1`, `b69df68c`), one modest Hero Refinement, and Sip the Magic's `PhotoElevator`.

---

## 1. Non-Negotiable Visual & Behavioral Protection Rules

Every Phase 3 implementation PR touching `sites/hey-this-is-andrew/` or `packages/ui/` MUST obey these invariants:

1. **Dark Monochrome Square Identity:**
   - Base surfaces stay pure dark monochrome (`--color-black: #0a0a0a`, `--page-bg: #080808`, `--color-surface: #111111`, `--color-surface-2: #1a1a1a`, `--color-white: #f0f0f0`, `--color-white-muted: #888888`).
   - Sharp square geometry everywhere (`--radius: 0`, `--btn-radius: 0`); zero rounded corners on cards, buttons, inputs, chips, avatars, modals, or media frames.
   - Dark mode only (`<html data-theme="dark">`, no theme toggle rendered).
   - Color accents are **strictly scoped** to child brand contexts (`[data-accent="be-red"]`, `[data-accent="ccc-gold"]`, `[data-brand-id="sip-the-magic"]`). Never leak HQ red (`#e60000`) into personal-site nav links, buttons, or chrome (unlike HQ's `d61837b3` red hover, the personal site keeps monochrome `#f0f0f0` hover underlines).
2. **Approved Brand Marks (Never Redraw):**
   - `HEY_THISISANDREW`: always rendered from `src/assets/brand-logos/hey-thisisandrew.png` via `src/data/brand.ts` (`PERSONAL_BRAND.logo`). Never substitute recreated SVGs (`hey-thisisandrew.svg`, `hey-thisisandrew-line.svg`) or double-underscore text (`HEY__THISISANDREW`).
   - Child marks: `be-logo.png`, `ccc-logo.png`, `src/assets/brands/hq/logo-mark.webp`, `src/assets/ccc/s01-logo.png` remain untouched raster assets.
3. **Original Photography Only:**
   - Zero stock photography and zero AI-generated imagery.
   - Portrait (`src/assets/hero-media/portrait.jpg`) renders at full strength with no faded overlay wash; only a soft local radial gradient behind `.hs-copy` protects legibility.
   - Zero Instagram CDN URLs (`cdninstagram.com`, `fbcdn.net`) in built HTML (enforced by `scripts/audit-dist.mjs:149`).
4. **Copy & Typography Hygiene:**
   - Zero em dashes (U+2014) in visible text (`audit-dist.mjs:148`).
   - Typography roles remain locked: `Barlow Condensed` (display/section), `Inter` (body), `JetBrains Mono` (metadata/kickers), with child brand fonts loaded only on their respective contexts (`Saira Condensed` for BE, `Cinzel`/`Bodoni Moda`/`Newsreader` for CCC, `Fraunces` for Sip the Magic).

---

## 2. Playwright Visual & Geometric Baselines (2026-12-23)

Captured via headless Chromium against a clean local static build of `sites/hey-this-is-andrew` (`7f9b5919`) served on port `4391`, with zero repo mutations. All baseline PNGs and `baseline-metrics.json` are archived in `docs/audits/creator-platform/evidence/personal-site/`.

### 2.1 Measured Baseline Geometry (`evidence/personal-site/baseline-metrics.json`)

| Metric | Desktop (`1440 x 900`) | Mobile (`390 x 844`) | Implication |
| :--- | :--- | :--- | :--- |
| Fixed Nav Height (`navH`) | `70px` | `78px` | Consistent fixed chrome height |
| Hero Section Height (`heroH`) | `816.19px` | `750.59px` | Fills 98.5% of remaining first viewport |
| `#directory` Top Offset (`directoryTop`) | `886.19px` | `828.59px` | Only `14px`–`15px` of top section padding sits above the fold; **0px of `BrandAccordion` panels are visible** before scrolling |
| `BrandAccordion` Track Height (`baccTrackH`) | `569px` | Stacked fixed-height cards | Crisp 16:9 desktop open panel + blurred side strips |
| Hero Wordmark Rendered Size | `360 x 89px` | Scaled `min(46vw, 360px)` | Clean logo proportion |
| Hero CTA-to-Controls Clearance (`ctaToControlsGap`) | `18px` | `27.53px` | Desktop is only `2px` above the `16px` E2E test floor (`e2e/hero.spec.ts:63`) |
| `PhotoElevator` Visible Columns & Wall Height | `4 columns` (`up/down/up/down`), `1351.6 x 342px`, `26` photos | `2 columns`, `356 x 312.3px` | Compact resting strip; expands to fullscreen -> single-tile camera zoom |

### 2.2 Baseline Screenshot Index (`docs/audits/creator-platform/evidence/personal-site/`)

| File | Viewport | State Captured | Visual Findings Observed |
| :--- | :--- | :--- | :--- |
| `hero-desktop-1440.png` | `1440x900` | Homepage hero portrait slide | Strong dark editorial portrait; `BrandAccordion` completely below fold; no YouTube CTA; `18px` CTA-to-controls clearance. |
| `hero-post-slide-desktop-1440.png` | `1440x900` | Homepage hero SpotlightBar slide 1 | Brand logo + upper-left chips aligned with nav logo; clean progress bar. |
| `hero-mobile-390.png` | `390x844` | Mobile homepage hero | Portrait + wordmark + stacked buttons look sharp, **but** meta line truncates (`"CREATOR, PHOTOGRAPHER, COFFEE DRINKER...."` cuts off `"BUILDING IN PUBLIC."`). |
| `bacc-default-desktop-1440.png` | `1440x900` | `BrandAccordion` default (BE HQ open) | Red left edge, BE logo/copy/Explore button, blurred vertical CCC and STM side strips with bottom logos. |
| `bacc-switched-ccc-desktop-1440.png` | `1440x900` | `BrandAccordion` switched to CCC | Gold left edge & frame, crisp 2-line headline (`"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR"`), blurred BE & STM strips. |
| `bacc-switched-stm-desktop-1440.png` | `1440x900` | `BrandAccordion` switched to Sip the Magic | Monochrome/gold cup SVG teaser, `"Coming Soon"` status chip, zero dead CTA. |
| `bacc-expanded-desktop-1440.png` | `1440x900` | `BrandAccordion` click-to-expand fullscreen (CCC) | Fullscreen camera dolly + caption + `Explore / Portfolio / Contact` + `Close` button work, **but** CCC headline truncates to 3 lines (`"CONTENT THAT BRINGS PEOPLE THROUGH YOUR..."`, cutting off `"DOOR"`: logged as `CAROUSEL-001`). |
| `bacc-default-mobile-390.png` / `bacc-switched-ccc-mobile-390.png` / `bacc-expanded-mobile-390.png` | `390x844` | Mobile `BrandAccordion` default, switched, expanded | Stacked accordion swaps active panel to top with stable total height; fullscreen fill view works cleanly. |
| `elevator-desktop-1440.png` | `1440x900` | `PhotoElevator` inline under "What I do" | 4-column layout renders, **but** middle 2 columns render blank gray tiles on direct scroll-in due to `loading="lazy"` on WAAPI-translated tracks (`ELEVATOR-001`). |
| `elevator-fullscreen-desktop-1440.png` & `elevator-zoomed-desktop-1440.png` | `1440x900` | `PhotoElevator` fullscreen -> zoomed tile | Crisp white-bordered focused tile, moving neighboring columns, clean `CLOSE ×` top-left control. |
| `elevator-mobile-390.png` | `390x844` | Mobile 2-column `PhotoElevator` | 2-column compact vertical reels render cleanly without horizontal overflow. |
| `footer-marks-desktop-1440.png`, `brands-marks-desktop-1440.png`, `links-marks-mobile-390.png` | `1440x900` & `390x844` | Protected marks across Footer, `/brands/`, `/links/` | Approved PNG wordmark (`hey-thisisandrew.png`), BE logo, CCC logo, STM cup teaser, 7 social icons, and QR trigger verified intact. |

---

## 3. Regression Acceptance Criteria for All 8 Protected Components

Every Phase 3 change must pass these automated and visual acceptance gates before merge:

### Protected Component 1: Dark Monochrome Square Design System & Tokens
- **Files:** `packages/tokens/tokens.css`, `sites/hey-this-is-andrew/src/styles/theme.css`, `sites/hey-this-is-andrew/src/styles/global.css`.
- **Acceptance Criteria:**
  1. `getComputedStyle(document.documentElement).getPropertyValue('--radius').trim() === '0'` and `document.documentElement.dataset.theme === 'dark'` on every personal-site route.
  2. Computed `border-radius` is `0px` on `.btn`, `.bacc-panel`, `.photo-item`, `.writing-card`, `.goal-box`, `.newsletter`, and `.site-footer` controls.
  3. Zero non-monochrome colors appear outside `[data-accent="be-red"]`, `[data-accent="ccc-gold"]`, `[data-brand-id="sip-the-magic"]`, `/brands/be-unconventional-hq/`, `/ccc/`, and `/brands/sip-the-magic/`.
  4. Root font-size calibration (`75%` at `1100–1511px`, fluid ramp `1512–1920px`, `16px` at `>=1920px`) remains intact without jump or overflow across `320px` to `3840px`.

### Protected Component 2: Approved Brand Marks & Wordmarks
- **Files:** `sites/hey-this-is-andrew/src/data/brand.ts`, `src/assets/brand-logos/{hey-thisisandrew,be-logo,ccc-logo}.png`, `src/assets/brands/hq/logo-mark.webp`, `src/assets/ccc/s01-logo.png`, `public/favicon*`.
- **Acceptance Criteria:**
  1. `scripts/audit-dist.mjs` passes 100%: every `<img alt="HEY_THISISANDREW">` resolves to `hey-thisisandrew.*.png` (never SVG).
  2. Zero occurrences of `HEY__THISISANDREW` or `_THISISANDREW` (without `HEY_`) in visible text across all built HTML pages.
  3. Nav logo, Footer logo, Hero wordmark, and `/links/` QR trigger button display undistorted aspect ratios (`naturalWidth > 0`) at `390px`, `1440px`, and `3840px`.

### Protected Component 3: Homepage Hero Portrait & SpotlightBar Frame
- **Files:** `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro`, `packages/ui/src/SpotlightBar.astro`, `src/assets/hero-media/portrait.jpg`.
- **Acceptance Criteria:**
  1. `portrait.jpg` renders with `object-fit: cover`, `object-position: 60% 25%` (keeping eyes/face unobstructed), full brightness/contrast (no full-frame dimming wash), and `fetchpriority="high"`.
  2. SpotlightBar transport (`Prev`, `Play/Pause`, `Next`, single-clock CSS progress bar) pauses on hover over `.hs-copy` / controls, pauses on keyboard focus, and disables auto-advance under `prefers-reduced-motion: reduce`.
  3. Clearance between `.hs-cta` bottom and `.ui-spotlight-controls` top stays `>= 16px` across `390px`, iPad Pro viewports (`1032x1260` to `1668x1143`), `1440px`, and `3840px` (including safe-area inset simulation).
  4. Hero post slides accept both external `https://` links and local `/writing/<slug>/` links (fixing `e2e/hero.spec.ts:29`).

### Protected Component 4: `BrandAccordion` Carousel (Switching + Click-to-Expand Fullscreen View)
- **Files:** `packages/ui/src/BrandAccordion.astro`, `sites/hey-this-is-andrew/src/components/BrandsSection.astro`, `src/data/brands.ts`, `src/data/brands.json`.
- **Acceptance Criteria:**
  1. **Resting & Switching:** Panel 0 (`BE Unconventional HQ`) renders open server-side (`aria-expanded="true"`, `.is-open`). Clicking any collapsed strip (`#bacc-trigger-ccc`, `#bacc-trigger-sip-the-magic`) or pressing `ArrowLeft`/`ArrowRight`/`Home`/`End` expands that panel smoothly (`flex: 1 1 0%`) while collapsing others to `--acc-strip` with blurred art (`blur(10px)`), vertical rotated label, and bottom logo box. Hover peeks without opening.
  2. **Per-Brand Accent Integrity:** BE shows `#e60000` active left edge + frame glow; CCC shows `#c9a96e` gold edge + frame glow; Sip the Magic shows cream/gold teaser cup + `"Coming Soon"` badge.
  3. **Click-to-Expand Fullscreen View:** Clicking the open panel's art or primary CTA enters the fullscreen camera dolly (`html.bacc-view-open`, `.bacc-viewport.is-zoomed`, `.bacc-caption` shown, `[data-bacc-close]` visible, scroll locked, browser history entry pushed). Clicking `Close`, clicking outside copy, pressing `Escape`, or browser `Back` returns smoothly to the exact scroll position with zero jump.
  4. **Zero Headline Truncation Fix (`CAROUSEL-001`):** Fullscreen brand view must display the complete CCC headline (`"CONTENT THAT BRINGS PEOPLE THROUGH YOUR DOOR"`) without ellipsis truncation at `1440px` and `390px`.
  5. **Mobile Stability:** Below `768px`, stacked panels swap active panel to top with constant total container height and auto-rotation disabled by default.

### Protected Component 5: `PhotoElevator` (Vertical Reels + Animations + Scroll + Camera Zoom)
- **Files:** `packages/ui/src/PhotoElevator.astro`, `sites/hey-this-is-andrew/src/components/PhotographyPortfolio.astro`, `src/pages/brands/sip-the-magic.astro`.
- **Acceptance Criteria:**
  1. **Column & Motion Layout:** Desktop renders `4` visible columns (`up`, `down`, `up`, `down`) with staggered loop durations (`58s`, `74s`, `66s`, `82s`) and two seamless `.photo-set` copies (`set=1` has `aria-hidden="true"` and `tabindex="-1"`). Mobile (`<768px`) renders `2` visible columns. Photos preserve natural aspect ratios (`aspect-ratio: width / height`, never square-cropped).
  2. **Two-Step Zoom & Camera Pan:** In compact inline mode (`#services .work-elevator`), first click expands to fullscreen elevator (`html.photo-fullscreen-open`); clicking any photo tile freezes ONLY that tile's reel while neighboring reels continue smoothly and dollies the camera to frame the full tile (`is-zoomed`). Clicking a second tile pans smoothly; `ArrowUp/Down/Left/Right` and wheel step item-by-item; `Escape` / `Close` / `Back` unwinds zoomed -> fullscreen -> inline without scroll jump.
  3. **Zero Blank Tiles Fix (`ELEVATOR-001`):** Visible tiles in all 4 columns (especially downward-scrolling columns 1 & 3) must decode eagerly or prefetch upon entering viewport intersection so zero blank gray placeholders appear on initial scroll-in.
  4. **Reduced Motion Fallback:** Under `prefers-reduced-motion: reduce`, WAAPI vertical loop stops and `.photo-wall` renders as an accessible static masonry/grid without clipping.
  5. **Sip the Magic Readiness:** `/brands/sip-the-magic/` consumes the exact same `@andrew/ui/PhotoElevator.astro` component full-scale under its hero with isolated STM assets (never reading CCC's `instagram-feed.json`).

### Protected Component 6: Original Photography & Self-Hosted Media Pipeline
- **Files:** `src/assets/**`, `public/gear/**`, `public/article-images/**`, `public/social-thumbs/**`, `scripts/audit-dist.mjs`.
- **Acceptance Criteria:**
  1. Zero hotlinked Instagram CDN URLs (`cdninstagram.com`, `fbcdn.net`) in any built HTML file.
  2. All `<img>` elements carry descriptive `alt` text (or `alt=""` for decorative art), never `"image of"` / `"photo of"`, with explicit dimensions or `aspect-ratio` locks to keep CLS `<= 0.05`.
  3. Removing or failing a live Instagram API call retains the last valid self-hosted image assets and falls back gracefully without rendering broken `<img>` tags (`naturalWidth === 0` count must equal `0`).

### Protected Component 7: Navigation Chrome, Footer & A2 HQ Masthead Polish
- **Files:** `packages/ui/src/Nav.astro`, `packages/ui/src/Footer.astro`, `packages/ui/src/PageNav.astro`, `packages/ui/src/RouteTransitions.astro`, `sites/hey-this-is-andrew/src/data/nav.ts`.
- **Acceptance Criteria:**
  1. **A2 HQ 4K Polish (`8fa7a7e8`):** Adopt centered nav link alignment and full-width edge-to-edge footer row on ultra-wide/4K viewports (`>= 2240px` through `3840px`) so links never drift left by 600px on 4K displays, while keeping `hey-this-is-andrew`'s fixed monochrome `#000000` bar (`--chrome: #000000`) and single-row desktop structure.
  2. **A2 Single Link Hover (`d61837b3`):** Nav links carry zero underline at rest and draw on cleanly on hover/focus/active: rendered in monochrome `#f0f0f0` (`--nav-underline`), NOT HQ red.
  3. **Dropdown & PageNav Integrity:** Dropdown subsections match DOM section order (`audit-dist.mjs:174-196`); mobile menu enforces `44x44px` tap targets; `PageNav` scrollspy highlights active sections without overlapping `BrandAccordion` or `PhotoElevator` fullscreen views (`html.bacc-view-open` / `html.photo-zoom-open`).

### Protected Component 8: Child Brand Hubs & Dedicated Surfaces
- **Files:** `src/pages/brands/index.astro`, `src/pages/brands/be-unconventional-hq.astro`, `src/pages/ccc.astro`, `src/pages/brands/sip-the-magic.astro`, `src/pages/links.astro`.
- **Acceptance Criteria:**
  1. `/brands/` maintains single-viewport 3-column desktop grid / swipeable mobile card deck with brand-specific accents and `Coming Soon` state for Sip the Magic until launched.
  2. `/ccc/` retains its gold/serif hospitality identity, `CccInquiryModal`, and Fotoapp portfolio link without personal-blog clutter.
  3. `/brands/be-unconventional-hq/` links directly to `https://beunconventionalhq.com/` and `https://beunconventionalhq.com/press` (replacing stale `/collaborations`) and keeps BE red styling isolated to that route.
  4. `/links/` preserves its minimal bio layout (`data-layout="bio"`, single `HEY_THISISANDREW` PNG logo QR trigger, zero header/footer/scroll-progress bar) while generating QR URLs dynamically from the active origin (`Astro.site`) rather than hardcoded `github.io`.

---

## 4. Bounded Hero Refinement Specification (ONE Modest Proposal)

Per owner direction, the homepage hero needs **modest, bounded refinement**: NOT a redesign. Keep Andrew's full-strength portrait, approved `HEY_THISISANDREW` PNG wordmark, dark monochrome square aesthetic, and `SpotlightBar` transport. Only refine height, intro clarity, CTA mix, and above-the-fold visibility of `BrandAccordion`.

### 4.1 Current vs. Proposed Hero Comparison

| Attribute | Current Production (`HeroStatement.astro` at `ae0a27b8`) | Proposed Bounded Refinement (Phase 3) | Preservation Guarantee |
| :--- | :--- | :--- | :--- |
| **Hero Frame Height (Desktop `1440x900`)** | `--hs-min: calc(100svh - var(--nav-h))` -> measured **`816px`** (`heroBottom = 886px`) | Activate & tune the existing `is-peek` geometry: `--hs-min: clamp(32rem, calc(72svh - var(--nav-h)), 42rem)` -> target **`~590px–630px`** at `1440x900` | Preserves full-bleed portrait framing (`object-position: 60% 25%`) with zero head/eye clipping while pulling `~180–220px` of `BrandAccordion` (`#directory`) visibly into the first viewport. |
| **Hero Frame Height (Mobile `390x844`)** | `751px` (`directoryTop = 829px`, 0px of `BrandAccordion` visible) | `min-height: clamp(31rem, calc(76svh - var(--nav-h)), 38rem)` -> target **`~575px–610px`** | Keeps portrait + wordmark + intro + CTAs + controls uncrowded while showing the top edge and brand chips of the first `BrandAccordion` card above the fold. |
| **Wordmark** | `hey-thisisandrew.png`, `width: min(46vw, 360px)` (`360 x 89px`) | Unchanged (`hey-thisisandrew.png`, `width: min(46vw, 340px)`) | 100% protected raster PNG; zero redrawn SVG. |
| **Intro / Positioning Copy (Zero Em Dashes)** | None in `.hs-copy`. Only tiny mono meta beside controls (`"CREATOR, PHOTOGRAPHER, COFFEE DRINKER. BUILDING IN PUBLIC."`), which truncates on 390px mobile to `"COFFEE DRINKER...."` | Add one concise, readable 1-to-2 line deck directly under `.hs-wordmark` (max `42ch`, `clamp(0.95rem, 1.15vw, 1.125rem)`, crisp light-neutral ink `#e2e2e2`): **"Creator, photographer, and coffee drinker building media brands in public."** | Short, authentic, zero hype, zero em dashes, immediately positions Andrew as a creator + multi-brand founder before visitors scroll. |
| **Primary & Secondary CTAs** | 2 buttons: `Brands ↓` (`#directory`) and `Work With Me` (`/work-with-me/`). **No YouTube CTA.** | 3-action bounded row (wraps cleanly on mobile):<br>1. **Primary (solid white `#f0f0f0` / `#080808` ink):** `Watch on YouTube ↗` (`https://www.youtube.com/@HeyThisIsAndrew`)<br>2. **Secondary (outline):** `Work With Me` (`/work-with-me/`)<br>3. **Quiet Ghost / Anchor:** `Explore Brands ↓` (`#directory`) | Directly serves both creator-audience conversion (YouTube) and client/sponsor conversion (Work With Me), while keeping quick scroll access to `#directory`. |
| **SpotlightBar Meta & Controls Clearance** | `ctaToControlsGap = 18px` desktop (`2px` margin above `16px` E2E floor); mobile meta truncates | Increase `--hs-pad` floor slightly so `ctaToControlsGap >= 24px` at all viewports (`390px`–`3840px`); shorten lead meta text on slide 0 to `"Hub for BE Unconventional HQ, CCC, and Reelay"` (or `"Latest across the network"`), eliminating mobile ellipsis truncation. | Keeps `e2e/hero.spec.ts` clearance tests green across iPad Pro, desktop, and mobile safe-area insets. |

### 4.2 Visual & Code Scope Bound (Prevents Scope Creep)
- **Files touched in Phase 3 for Hero Refinement:** ONLY `sites/hey-this-is-andrew/src/pages/index.astro` (pass `peek` prop or default bounded height), `sites/hey-this-is-andrew/src/components/hero/HeroStatement.astro`, and `e2e/hero.spec.ts` (update CTA & href assertions).
- **Explicitly OUT of scope for Hero Refinement:** Do NOT change `portrait.jpg`, do NOT remove `SpotlightBar`, do NOT alter `BrandAccordion` geometry or fullscreen zoom, do NOT add floating badges/stats counters over the portrait.

---

## 5. Evaluation: Compact "Latest from Andrew" YouTube Tile Block (A2 Alignment)

### 5.1 Objective & Positioning
Andrew's personal YouTube channel (`@HeyThisIsAndrew`) is his primary creator discovery surface, yet today:
- YouTube videos are buried inside the auto-rotating hero `SpotlightBar` slides (mixed with BE HQ and Coffee Talk articles) and on the orphaned `/latest/` page.
- There is **no scannable video row** and **no Subscribe CTA** anywhere on the homepage.

### 5.2 Recommended Placement & Component Architecture (Supplementing, Never Duplicating)
- **Placement:** Insert a compact `<section id="latest-videos" class="section-hairline">` directly **below `BrandsSection` (`#directory`) and above `KitSection` (`#gear`)**, OR directly below `KitSection` before `WorkWithAndrew`. Placing it immediately after `BrandAccordion` (`Hero -> Brands -> Latest from Andrew -> Gear -> What I do + PhotoElevator -> Newsletter`) gives visitors the natural funnel: *Who is Andrew -> His Brands -> Watch his latest work -> His Gear -> Work with him / Portfolio -> Newsletter*.
- **Component Reuse (A2 Alignment with HQ `30bf5551`):**
  - Build on the shared `@andrew/ui` **`VideoCard`** (from HQ's unified card system) styled in personal-site monochrome tokens (`--surface`, `--line`, `--radius: 0`, crisp 16:9 thumbnail, duration/date mono metadata, direct `https://www.youtube.com/watch?v=...` link opening YouTube directly: never trapping viewers in a flaky iframe modal unless explicitly toggled).
  - Show **3 recent long-form YouTube videos** in a single 3-column desktop row (horizontal snap-scroll or compact stack on mobile) pulled from `src/data/videos.json` (once Agent E's YouTube sync fix ensures fresh uploads deploy promptly).
  - Optionally include a compact **Shorts strip** consuming `@andrew/ui` `ShortsOverlay` (ported from HQ commits `666db58e`, `d3d0bcf1`, `b69df68c`: inline play on desktop, top-layer `<dialog>` overlay on mobile with landscape support and zero background scroll shift) ONLY if `social-latest.json` / `videos.json` supplies verified fresh Shorts; otherwise ship long-form 3-tile row first to keep the homepage tight.
  - **Header & CTA Row:** Chip `SectionHeader` (`Latest from Andrew`) with two clean monochrome actions: `Subscribe on YouTube ↗` (`https://www.youtube.com/@HeyThisIsAndrew?sub_confirmation=1`) and `All updates ->` (`/latest/`).

### 5.3 Anti-Duplication & Anti-Bloat Guardrails
To guarantee this block **supplements** rather than duplicates the Hero `SpotlightBar` or competes with `BrandAccordion`:
1. **No Duplicate Cards Across Adjacent Sections:** If `Latest from Andrew` renders the 3 newest `@HeyThisIsAndrew` videos on the homepage, configure `HeroStatement`'s `SpotlightBar` post slides to either:
   - *(Recommended)* Exclude videos already shown in the `#latest-videos` row (keeping Hero slides focused on 1 newest Coffee Talk essay + 1 newest BE HQ dispatch + 1 featured highlight), **or**
   - Keep Hero slide 0 as the primary portrait frame and allow `SpotlightBar` to rotate across cross-brand highlights only.
2. **Strict Vertical Budget:** Desktop section height must stay compact (`<= 420px` total including header and CTAs) so it never overshadows `BrandAccordion` (`569px`) or pushes `PhotoElevator` excessively down the page.
3. **Zero Regression on `HOME_SECTIONS` & `audit-dist.mjs`:** Add `{ id: 'latest-videos', label: 'Videos' }` to `src/data/sections.ts` (`HOME_SECTIONS`) in exact DOM order so the `Home` nav dropdown and `PageNav` scrollspy stay 100% synchronized (`audit-dist.mjs:174-196`).
4. **Honest Fallback:** If `videos.json` is empty or stale, render the last committed verified videos (never placeholder cards or fabricated view counts).
