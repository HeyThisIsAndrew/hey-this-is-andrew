# VENOMSLAB Preview Site — Final Handoff

**Status:** SHOWCASE PREVIEW ONLY — Branch `feat/venomslab-preview-dec01`  
**Do NOT merge to `main`, do NOT push/deploy to production, do NOT purchase or transfer a domain.**

---

## 1. Local Preview URL & Commands

Run locally from the monorepo root:

```bash
pnpm --filter venomslab dev
# Local dev server: http://localhost:4321/
# Local CMS editor: http://localhost:4321/local-cms
```

Or build & preview the static production output:

```bash
pnpm --filter venomslab build
pnpm --filter venomslab exec astro preview --host 127.0.0.1 --port 4321 --ignore-lock
# Production preview URL: http://127.0.0.1:4321/
```

---

## 2. Swapping Venom's Real Art In

All 9 artworks in this preview are clearly marked temporary abstract liquid placeholders (`TEMP — PLACEHOLDER ART`).  
See **[TEMP-ASSETS.md](./TEMP-ASSETS.md)** for the full inventory and instructions.

**3-Step Swap Summary (No Code Rebuild Needed):**
1. Drop Venom's real files into `sites/venomslab/src/assets/temp/` (4:5 portrait `1080×1350` for Experiments/Specimens, 9:16 vertical `1080×1920` for Observations).
2. Open `/local-cms` (or edit `src/data/*.json`) to update titles, descriptions, availability status, and optional §09/§10/§11 record fields.
3. Toggle `"temp": false` on each updated entry to remove the `TEMP — PLACEHOLDER ART` label and placeholder caption automatically.

---

## 3. Architecture, File Map & Stack Rationale

### Reused Shared Monorepo Blocks
- `@andrew/tokens/tokens.css` — Base CSS custom property contract
- `@andrew/ui/Nav.astro` — Fixed accessible header + mobile drawer + `aria-current="page"`
- `@andrew/ui/ChromeMeta.astro` — Mobile status bar / Dynamic Island `#0B0B10` chrome & preview `noindex`
- `@andrew/ui/RouteTransitions.astro` — Astro client router & directional view transitions
- `@andrew/ui/icons` — Official Instagram and TikTok SVG icons
- `@andrew/ui/scripts/page-scope.ts` — Clean listener/timer/observer teardown across Astro transitions
- `@andrew/local-cms` — JSON-backed local CMS (`/local-cms`) and image resolver (`resolveImage`)

*(Intentionally excluded: `@andrew/ui/styles/base.css`, because it applies Andrew/HQ's 3.5% film-grain overlay.)*

### New VENOMSLAB-Specific Files
- `packages/tokens/themes/venomslab.css` — All 14 TEMP hex tokens + 4 free/system-first typography stacks
- `packages/ui/src/venomslab/` — `venomslab.css`, `TempBadge.astro`, `LabLabel.astro`, `LabButton.astro`, `SpecimenCard.astro`, `LabGridFrame.astro`, `LabFooter.astro`, `LiquidBackdrop.astro`, `LabDoorIntro.astro`
- `sites/venomslab/src/data/` — `site.ts`, `content.ts`, `images.ts`, `lab-config.json`, `experiments.json`, `specimens.json`, `theories.json`, `observations.json`
- `sites/venomslab/src/pages/` — `/`, `/experiments/`, `/experiments/[id]/`, `/venom-theory/`, `/venom-theory/[id]/`, `/research-log/`, `/specimens/`, `/specimens/[id]/`, `/observations/`, `/styleguide/`
- `sites/venomslab/src/scripts/venom-motion.ts` — WebGL1 liquid shader, touch/pointer card sheen, subtle technical micro-glitch, compositor scroll reveals
- `sites/venomslab/scripts/generate-temp-art.mjs` — Sharp-based procedural liquid artwork generator
- `sites/venomslab/scripts/qa-verify.mjs` — Playwright automated multi-viewport QA & audit script

### Stack Rationale (Astro Starter vs. Brief §19 Suggestions)
- **Astro vs. Next.js:** Matches the monorepo starter (`templates/site-starter`), delivers static HTML with zero React/hydration overhead for editorial/archive routes, and compiles all images via `sharp` into responsive WebP variants.
- **Custom WebGL1 + WAAPI/CSS vs. Three.js + GSAP:** Achieves the viscous obsidian/deep-red liquid hero and touch-reactive specimen surfaces in `~4.2 KB` gzipped JS (no heavy client runtime), staying well below the 2 MB mobile budget while running smoothly at 60fps on phones.
- **Local CMS JSON vs. Sanity:** Every record already uses decoupled JSON with `publishedStatus: "published" | "draft"`, cross-link ID arrays, hidden-when-empty §09 fields, and `@andrew/local-cms` already supports switching `imageHost` to Sanity (`local-cms.config.mjs`) without rebuilding UI components.
- **Future 3D / Interactive Islands:** Phase-2 interactive artworks or Three.js sculptural viewers (Brief §09, §25) can be mounted later as isolated `client:visible` islands on individual experiment routes without switching frameworks.

### Key Design Choices Flagged for Venom
- **Hero Headline vs. Research Log Header (§3):** Homepage hero uses `"Experiment in Progress / Subject: Perception / Not everything observed can be explained."` Research Log uses `"Experiments in progress… subject: reality"`.
- **Palette & Unconfirmed Accent (§6):** All 14 hex values in `packages/tokens/themes/venomslab.css` are TEMP starting tokens for Venom to tune. `--venom-accent-temp: #2EC4B6` (teal/aqua) is flagged UNCONFIRMED pending Q2.
- **Lab-Door Intro Decision (Agent 6 QA Call):** **KEPT (`intro_door: true` in `src/data/lab-config.json`)** for the showcase preview. Visual audit (`mobile-door-intro.png`) confirmed the obsidian/crimson parting seam + verbatim `VENOM_SYSTEM` boot log fits the clinical lab aesthetic without looking cartoonish, auto-parts cleanly in `< 1s`, dismisses in `346ms` on tap/click/Escape/scroll, persists via `sessionStorage`, and is bypassed cleanly for `prefers-reduced-motion: reduce` and non-JS/SEO crawlers. Can be disabled in one click by setting `intro_door: false` in `/local-cms`.

---

## 4. Performance & QA Results (Agent 6)

### Performance Measurements vs. Targets
| Metric | Pre-Build Target | Measured Result | Status |
| --- | --- | --- | --- |
| Mobile Homepage Transfer Size | `< 2.0 MB` | **`319,409 bytes` (`311.9 KB`)** — HTML `41.8 KB`, CSS `77.4 KB`, JS `33.3 KB`, Images `25.7 KB`, Fonts `141.2 KB` | PASS |
| Motion Script Bundle (`venom-motion.ts`) | `< 10 KB` gzipped | **`4,217 bytes` gzipped** (`10,151 bytes` minified) | PASS |
| WebGL Hero Frame Budget | 60fps phone-safe | `dpr <= 1.5`, `0.55x` mobile buffer, paused off-screen (`IntersectionObserver`), paused on `visibilitychange`, static CSS fallback on `prefers-reduced-motion: reduce` | PASS |
| Layout Stability | `0` CLS | Explicit `width`/`height` + CSS `aspect-ratio` (`4/5`, `9/16`) + `contain: strict` on hero backdrop | PASS |

### QA Verification Checklist
- [x] **Multi-Viewport Coverage (`390px`, `430px`, `768px`, `1440px`):** All 10 routes (`/`, `/experiments/`, `/experiments/exp-001/`, `/venom-theory/`, `/venom-theory/theory-001/`, `/research-log/`, `/specimens/`, `/specimens/spec-001/`, `/observations/`, `/styleguide/`) returned HTTP `200`, `0` console errors, `0` uncaught page errors, `0` failed requests, `0` horizontal overflow.
- [x] **9 TEMP Images & Badges:** All 6 specimen (`1080×1350`, 4:5) and 3 observation (`1080×1920`, 9:16) images load cleanly with `naturalWidth > 0`, descriptive `alt` text, and visible `TEMP — PLACEHOLDER ART` badges + captions.
- [x] **Touch & Interactive Flows (Mobile `390×844`):**
  - Mobile nav drawer opens/closes via tap (`drawerOpened: true`).
  - `"Enter the Lab"` CTA scrolls smoothly to `#current-experiment` (`scrollY: 743`).
  - Hero `"Pause motion"` / `"Resume motion"` toggle updates label and pauses/resumes WebGL + glitch timers (`toggleLabelAfter: "Resume motion"`).
  - `/experiments/exp-001/` native `<dialog>` full-screen viewer opens, zooms (`1.75×`), and closes cleanly via tap or `Escape`.
  - `LabDoorIntro` reveals on first visit, dismisses in `346ms` on tap, sets `sessionStorage.venomslab_intro_seen = "1"`, and stays hidden on reload.
- [x] **Accessibility & Reduced Motion:** Skip link (`Skip to main content`) focuses on first `Tab`; keyboard navigation works across nav, drawers, links, and native `<dialog>`; `prefers-reduced-motion: reduce` hides door intro and WebGL canvas (`canvasHidden: true`) leaving static obsidian/red gradient; no rapid flashing (`> 3/sec`) anywhere; contrast verified on all lab labels.
- [x] **Verbatim Copy & Forbidden Audit (all 20 built HTML files):**
  - Verbatim §3, §06, §13 copy present; nav locked to `Experiments | Venom Theory | Research Log | Specimens | Observations`.
  - `0` matches for rejected lines (`"More than art, this is observation"`, `"where theories are tested"`), rejected labels (`Shop`, `Gallery`, `About Me`, `Here's my gallery`), `"The Anatomy of a Dream"`, `$3` / `Herbert` / `Skittles`, fake prices/dates/editions, or Marvel/Spider-Man references.
  - Footer links verified: `https://www.instagram.com/venomesssa/`, `https://www.tiktok.com/@venomesssa`, `https://linktr.ee/Venomesssa`.
- [x] **Git & Monorepo Boundaries:** Branch `feat/venomslab-preview-dec01` only; `0` changes to `sites/hey-this-is-andrew/`, `sites/be-unconventional-hq/`, `sites/reelay/`, `sites/netta-henna-and-feathered-soul/`, or `templates/site-starter/`. Not merged, not deployed, no domain bought.

---

## 5. Phase 2 Scope & Items for Andrew to Price

### Deferred to Phase 2 (Not Built in v1 Preview)
1. **The Archive (`/archive/`):** Filterable, searchable index across all Experiments, Theories, and Lab Notes (by type, medium, subject, date, collection, and status — Brief §08, §12).
2. **Establish Contact (`/contact/`):** Spam-protected inquiry & commission intake flow (Brief §08, §17, §21).
3. **Discovery System & Session Awareness:** Optional hidden sketches/notes/simulations + client-side `sessionStorage` tracking of examined records without personal tracking or accounts (Brief §15).
4. **Production Headless CMS (Sanity or equivalent):** Cloud-hosted editorial workflow with scheduled publishing, drafts, media uploads, and cross-record linking (Brief §18).
5. **Optional Sound Design:** Disabled-by-default ambient/mechanical audio with explicit toggle (Brief §16).
6. **Long-Term Vision (Brief §25):** Interactive digital artworks, simulations, virtual exhibitions, 3D sculptural environments, and digital publications.

*(Note: The functional **Lab Terminal** at `/terminal/` was promoted from Phase 2 to v1 in the follow-up patch below.)*

### Items Andrew Must Scope & Quote (Brief §23–§24)
- Development timeline and itemized quotation after Venom approves the visual direction.
- Clear split of features **included in initial quotation** vs. **Phase-2 add-ons**.
- Recurring hosting, CMS tier, image CDN, font licensing (if custom paid fonts are chosen later), domain registration (`venomslab.com`), and post-launch support costs.

---

## 6. Open Questions for Venom (§9 — Verbatim)

1. Site name locked as VENOMSLAB, or still deciding vs. "Venoms Lab" / "Venom Theory"?
2. Vibrant accent: is the "vibrant a colour" aqua / teal, or something else? Confirm the hex.
3. What is the current experiment? What should "View current experiment" show?
4. Specimens: edition sizes and prices, or "details on request" for now?
5. Real art / photos to swap in — which 6 specimens and 3 observations first?
6. Lab-door intro: keep it, or kill it?
7. Domain: her brief names venomslab.com as the intended domain, and she answered "No" to having a domain. Does she want Andrew to help register venomslab.com later, or keep the preview link for now? (Do not buy anything in this build.)
8. Timeline + itemized quotation: her brief §23 asks for both before full production, and §24 asks which features are in vs out of the initial quotation plus recurring costs. For Andrew to prepare after she approves the preview direction. Agents must not invent prices, timelines, or a quotation.
9. CMS: her brief §18 wants a CMS she can run herself (create experiments / theories / notes, drafts, scheduling, linking). The preview uses local content files — confirm that is enough for the showcase, or scope a real CMS for phase 2.
10. The Archive + Establish Contact: her brief §08 lists both in nav. V1 leaves them out (see §4). Confirm phase-2 priority, or promote one into v1.
11. **Lab Terminal & Coding Vibe (Follow-up):** Are the 8 `/terminal/` commands (`HELP`, `LIST EXPERIMENTS`, `OPEN THEORY_001`, `VIEW LAB_NOTES`, `SEARCH ARCHIVE`, `IDENTIFY SUBJECT`, `ENTER THE LAB`, `REPLAY INTRO`) and the `LAB_SPEC` code-style record blocks (`Λ`, `∂`, `Σ`, `×` on real fields) the right balance of science/MS-DOS vibe, or do you want additional commands or deeper code/notation formatting once your real works are added?

---

## 7. Follow-Up Patch Changelog (Lab Terminal + Coding Vibe + Intro Replay)

### Files & Routes Added / Updated
- **New Route — `/terminal/`:** [`sites/venomslab/src/pages/terminal/index.astro`](src/pages/terminal/index.astro) — MS-DOS-inspired functional lab terminal in Venom's palette (obsidian/carbon `#0E0E0E`, bone `#F2F0EB`, hair-red `VENOM:\>` prompt, desaturated scientific green `#5F7161` / `#829684` comments, `JetBrains Mono`). Implements all 8 predefined commands over real content files with mobile tap-to-run buttons, keyboard input + Up/Down history, inline `SEARCH ARCHIVE` mode + quick chips, and `UNKNOWN COMMAND — TYPE HELP` error handling.
- **New Component — `LabCodeBlock.astro`:** [`packages/ui/src/venomslab/LabCodeBlock.astro`](../../packages/ui/src/venomslab/LabCodeBlock.astro) (exported in `packages/ui/package.json`) — Renders real record fields as numbered code structs with scientific green comments and `Σ`, `Λ`, `∂`, `×` labels on real data only (empty fields hidden). Integrated on `/experiments/`, `/experiments/[id]/`, `/venom-theory/`, `/venom-theory/[id]/`, and `/observations/`.
- **Intro Replay & Footer Controls:**
  - Updated [`packages/ui/src/venomslab/LabDoorIntro.astro`](../../packages/ui/src/venomslab/LabDoorIntro.astro) to support `?intro=1` (stripped immediately via `history.replaceState` so reload never loops), in-place `venom:replay-intro` playback from the start of the boot sequence, and a `doorPlaying` guard against double playback.
  - Updated [`packages/ui/src/venomslab/LabFooter.astro`](../../packages/ui/src/venomslab/LabFooter.astro) and [`sites/venomslab/src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro) to expose `LAB TERMINAL` and `↻ REPLAY ENTRANCE` in the footer while keeping the primary top navigation strictly at 5 items.
  - Updated `sites/venomslab/package.json` `cloudflare.routes` with `/terminal/`.

### Follow-Up QA Verification (Dec 1, 2026)
- `pnpm --filter venomslab check`: 0 errors, 0 warnings (22 files).
- `pnpm --filter venomslab build`: 21 static pages built cleanly (including `/terminal/`).
- `pnpm --filter @andrew/ui test`: 18/18 tests passed.
- Playwright matrix (`sites/venomslab/scripts/qa-verify.mjs`):
  - **0 issues** across all 11 routes × 4 viewports (`390×844`, `430×932`, `768×1024`, `1440×900`): HTTP `200`, `0` errors, `0` horizontal overflow, `5` primary nav items intact, footer `LAB TERMINAL` + `↻ REPLAY ENTRANCE` present everywhere.
  - All 8 terminal commands verified via mobile tap-to-run and desktop keyboard; unknown input returns `UNKNOWN COMMAND — TYPE HELP`.
  - All 3 intro replay paths verified (footer on `/`, footer from `/experiments/`, terminal `REPLAY INTRO`, plus direct `/?intro=1`), with `?intro=1` stripped cleanly, double-tap ignored while playing, and no auto-replay on reload.
  - Mobile homepage transfer: **`323,849 bytes` (`316.3 KB`)** — well within the `< 2 MB` budget.

