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

All 9 artworks in this preview are clearly marked temporary dark-lab plates (`TEMP — PLACEHOLDER ART`) generated across liquid, contour, wireframe `FORM STUDY`, and aged-paper notebook modes.  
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
- `packages/tokens/themes/venomslab.css` — TEMP hex tokens (`#0E0E0E` carbon base, `#4A0E12` oxblood, `#8E111E` deep red, `#C1121F` hair red, `#5C1A2E` plum, `#F2F0EB` bone, `#E8E0C8` aged paper, `#9A9AA0` muted silver, `#5F7161` / `#829684` sci-green, `#10182E` midnight blue, plus GhostVynal-proposed `#0B0B10` obsidian) & free/system-first typography stacks
- `packages/ui/src/venomslab/` — `venomslab.css`, `OsHeader.astro`, `OsTerminalDrawer.astro`, `VenomElevatorStage.astro`, `ElevatorHud.astro`, `TempBadge.astro`, `LabLabel.astro`, `LabButton.astro`, `LabCodeBlock.astro`, `SpecimenCard.astro`, `LabGridFrame.astro`, `LabFooter.astro`, `LiquidBackdrop.astro`, `LabDoorIntro.astro`
- `sites/venomslab/src/data/` — `site.ts`, `content.ts`, `images.ts`, `lab-config.json`, `experiments.json`, `specimens.json`, `theories.json`, `observations.json`
- `sites/venomslab/src/pages/` — `/`, `/experiments/`, `/experiments/[id]/`, `/venom-theory/`, `/venom-theory/[id]/`, `/research-log/`, `/specimens/`, `/specimens/[id]/`, `/observations/`, `/terminal/`, `/styleguide/`
- `sites/venomslab/src/scripts/` — `venom-elevator.ts` (homepage Three.js procedural liquid + 3D `FORM STUDY / 001` wireframe torus stage, GSAP ScrollTrigger 5-floor parallax & specimen drift, desktop Lenis inertia), `venom-motion.ts` (subpage WebGL1 shader, touch card sheen, micro-glitch, paused state coordinator), & `venom-terminal.ts` (shared terminal command engine for `<dialog>`, `/terminal/`, and L-04 inline console)
- `sites/venomslab/scripts/generate-temp-art.mjs` — Sharp-based procedural TEMP plate generator (`liquid`, `contour`, `wireframe`, `notebook` modes)
- `sites/venomslab/scripts/qa-verify.mjs` — Playwright automated multi-viewport QA & HTML/source audit script

### Stack Rationale (Astro + Three.js + GSAP ScrollTrigger + Lenis)
- **Astro vs. Next.js:** Matches the monorepo starter (`templates/site-starter`), delivers static HTML with zero React/hydration overhead for editorial/archive routes, and compiles all images via `sharp` into responsive WebP variants.
- **Three.js + GSAP ScrollTrigger + Lenis (Homepage `/` Only, Approved in Brief §14 & §19):** Pass 3 installs tree-shaken `three` (+ `@types/three`), `gsap` (`ScrollTrigger`), and `lenis` in `sites/venomslab/` and scopes `venom-elevator.ts` exclusively to `/` so subpages remain lightweight. Provides a full-viewport persistent 3D procedural liquid + morphing wireframe torus scene, 3-speed multi-layer scroll parallax (`slow` / `mid` / `fast`), desktop inertial smoothing (preserving native touch momentum on mobile), DPR capped (`<= 1.75` mobile / `<= 2` desktop), off-tab RAF pause, and graceful static CSS fallback under WebGL failure or `prefers-reduced-motion: reduce` — keeping mobile homepage transfer at **`~1.09 MB`** (`< 2.0 MB` budget).
- **Local CMS JSON vs. Sanity:** Every record already uses decoupled JSON with `publishedStatus: "published" | "draft"`, cross-link ID arrays, hidden-when-empty §09 fields, and `@andrew/local-cms` already supports switching `imageHost` to Sanity (`local-cms.config.mjs`) without rebuilding UI components.

### Key Design Choices Flagged for Venom
- **5-Floor Subterranean Lab Elevator Architecture (`/`):** Replaced the Pass 2 boxed hero and 2-pane OS workspace with 5 full-bleed (`min-height: 100svh`), edge-to-edge parallax chambers over a persistent Three.js stage (`L-00 // 000m` Surface Entry → `L-01 // -120m` Asymmetric Experiments → `L-02 // -240m` Specimens Drift Rail → `L-03 // -360m` Observations Sketchbook Depth Collage → `L-04 // -480m` Venom Theory, The Subject & Inline Sublevel Terminal), pinned `ElevatorHud` (desktop right-edge rail + mobile floating depth pill), and crimson doorway threshold glitch pulses.
- **Hero Headline vs. Research Log Header (§3):** Homepage hero uses `"Experiment in Progress / Subject: Perception / Not everything observed can be explained."` Research Log uses `"Experiments in progress… subject: reality"`.
- **Palette & Unconfirmed Colors (§6):** Pass 2 removed `--venom-accent-temp` (`#2EC4B6`) and all aqua/teal/cyan tones entirely; Pass 3 enforces the dark obsidian/carbon + oxblood/deep-red/hair-red/plum + bone/muted-silver/sci-green palette across both CSS and GLSL shaders. `--venom-obsidian` (`#0B0B10`) remains flagged as GhostVynal's proposed unconfirmed tint alongside Venom's `"monotone, mainly black"` (`#0E0E0E` carbon base) — confirm all hex roles in `packages/tokens/themes/venomslab.css` with Venom.
- **Lab-Door Intro Timing (UX Recommendation — Kept `intro_door: true`):** Brief §06 asks only for *"a short, cinematic boot sequence"* and specifies no duration. `LabDoorIntro.astro` pairs the `~2.2s` staggered `VENOM_SYSTEM` boot readout (`1800ms` reveal + `420ms` crimson elevator-gate aperture parting; measured `2263ms` auto-part) with instant `[ SKIP / ENTER ]` / tap / `Escape` dismissal (`491ms` measured skip), `sessionStorage` (`venomslab_intro_seen`), `prefers-reduced-motion: reduce` bypass, and 3 replay triggers (`↻ REPLAY ENTRANCE`, terminal `REPLAY INTRO`, `/?intro=1`). Can be disabled anytime via `intro_door: false` in `/local-cms`.

---

## 4. Performance & QA Results (Pass 3 Latest)

### Performance Measurements vs. Targets
| Metric | Pre-Build Target | Measured Result (Pass 3) | Status |
| --- | --- | --- | --- |
| Mobile Homepage Transfer Size | `< 2.0 MB` | **`1,144,825 bytes` (`1.09 MB`)** — HTML `57,849 B`, JS (incl. Three/GSAP/Lenis on `/`) `724,708 B`, CSS `80,308 B`, Images `82,988 B`, Fonts `198,972 B` | PASS |
| WebGL Stage Frame Budget | 60fps phone-safe | Tree-shaken `three`, `dpr <= 1.75` mobile / `<= 2` desktop, `140ms` visibility/motion-pause sync (`#venom-motion-toggle`), static CSS gradient fallback on `prefers-reduced-motion: reduce` or WebGL context loss | PASS |
| Layout Stability | `0` CLS | Explicit `width`/`height` + CSS `aspect-ratio` (`4/5`, `9/16`) + `contain: strict` on fixed WebGL stage | PASS |

### QA Verification Checklist
- [x] **Multi-Viewport Coverage (`390×844`, `430×932`, `768×1024`, `1440×900`):** All 11 routes (`/`, `/experiments/`, `/experiments/exp-001/`, `/venom-theory/`, `/venom-theory/theory-001/`, `/research-log/`, `/specimens/`, `/specimens/spec-001/`, `/observations/`, `/terminal/`, `/styleguide/`) returned HTTP `200`, `0` console errors, `0` uncaught page errors, `0` failed requests, `0` broken images, and `0` horizontal overflow.
- [x] **3D WebGL Stage, Parallax & 5-Floor Elevator HUD (`/`):** `hasWebglStageCanvas: true`, `canvasReady: true`, `noBoxedHero: true`, `noSaasDashboard: true`, `fiveFloors: true`, `parallaxActive: true` (`matrix(1, 0, 0, 1, 0, 29.6148)` scrubbing dynamically during descent), `inlineTerminalWorks: true`, desktop rail (`L-00` / `000m` → `L-01` / `-56m` → `-475m`), and mobile pill (`L-00 // 000m` → `L-01 // -43m` → `L-04 // -456m` → `-480m`) all verified.
- [x] **Prominent Terminal (`OsTerminalDrawer`, L-04 Inline & `/terminal/`):** Header `>_ TERMINAL` opens native `<dialog closedby="any">` on all routes (`drawerOpen: true`); all 8 predefined commands + `UNKNOWN COMMAND — TYPE HELP` verified across drawer, L-04 inline console, and `/terminal/`.
- [x] **Touch, Intro Sequence & Replay (Mobile `390×844`):**
  - `LabDoorIntro` architectural crimson aperture stays readable past `1200ms` (`stillVisibleAt1200ms: true`), auto-parts in `2263ms`, skips cleanly in `491ms`, sets `sessionStorage.venomslab_intro_seen = "1"`, and hides on reload.
  - All 3 replay paths pass (`replayedInPlace: true`, `urlStrippedAfterFooter: true`, `playedAfterFooterNav: true`).
- [x] **Accessibility & Reduced Motion:** Skip link (`Skip to main content`) focuses on first `Tab`; `prefers-reduced-motion: reduce` hides door intro and WebGL canvas (`canvasHidden: true`), disables Lenis/GSAP parallax while keeping all chambers visible (`floor00Visible: true`, `floor04Visible: true`) and floor jumps working; zero rapid flashing (`>= 400ms` threshold pulse throttle).
- [x] **HTML & Source Audit (`33` `dist/` files + `41` Venomslab source files):** `0` failures; `0` palette violations (`2ec4b6`, `accent-temp`, `aqua`, `teal`, `cyan`), `0` rejected copy/labels, `0` `$3`/`Herbert`/`Skittles`, and `0` Marvel references.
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

---

## 8. Pass 2 Corrective Changelog (OS Architecture, Prominent Terminal & Palette Fix)

### Summary of Corrective Changes
1. **Palette Purge (`#2EC4B6` Removed):** Deleted `--venom-accent-temp: #2EC4B6` and all aqua/teal/cyan references across `packages/tokens/themes/venomslab.css`, `TempBadge.astro`, `LabLabel.astro`, and `/styleguide/`. Switched TEMP badges to `--venom-aged-paper` (`#E8E0C8`) and kept `--venom-obsidian` (`#0B0B10`) explicitly flagged as unconfirmed.
2. **OS Interface Homepage (`/` + `OsHeader.astro`):** Replaced Pass 1's stacked 3-card grids on `/` with `OsHeader.astro` (`[ ] VENOM_SYSTEM` / `● ONLINE` / `>_ TERMINAL`, 5 numbered tabs `00 / THE LAB`..`04 / RESEARCH LOG`), the `ENVIRONMENT_00 / FIG. 001 — ACTIVE FIELD` WebGL/wireframe viewport with live pointer/touch coordinate readout (`X:0.XX Y:0.XX`), and an interactive 4-module OS Directory & Dossier Inspector (`ACTIVE RECORDS`, `SPECIMENS // LIMITED PRINTS`, `RECENT LAB NOTES`, `VENOM THEORIES`).
3. **Restrained Dark-Lab TEMP Plates (9 Assets):** Rewrote `sites/venomslab/scripts/generate-temp-art.mjs` with `liquid`, `contour`, `wireframe`, and `notebook` modes and regenerated all 9 plates (`temp-specimen-01..06.jpg` at `1080×1350`, `temp-observation-01..03.jpg` at `1080×1920`) in dark oxblood/obsidian, monochrome silver contours, wireframe `FORM STUDY` grids, and aged paper — zero neon pink, zero aqua. Updated alt text across `src/data/*.json` and `TEMP-ASSETS.md`.
4. **Prominent Terminal (`OsTerminalDrawer.astro` + shared `venom-terminal.ts`):** Added a persistent `<dialog closedby="any">` terminal drawer launched from `>_ TERMINAL` in `OsHeader` on every route, sharing `mountVenomTerminal` (`sites/venomslab/src/scripts/venom-terminal.ts`) and `.v-term-*` styling (`packages/ui/src/venomslab/venomslab.css`) with `/terminal/`. Footer `LAB TERMINAL` link remains intact.
5. **Phone-First Motion & Readable Boot Sequence:** Retuned `LiquidBackdrop.astro` + `venom-motion.ts` WebGL1 shader to dark oxblood/obsidian/plum/deep-red, added active field coordinate tracking + subtle 140ms micro-glitch (`is-glitching`), and updated `LabDoorIntro.astro` to `~2.15s` (`1800ms` staggered reveal + `350ms` parting; UX recommendation) with instant `[ SKIP / ENTER ]` and a `250ms` `openedAt` scroll guard for clean footer replay.

---

## 9. Pass 3 Changelog (3D WebGL Stage, Parallax & Subterranean Lab Elevator)

### Dependencies Added (`sites/venomslab/`)
- Added `three` (`^0.187.0`), `gsap` (`^3.15.1`), `lenis` (`^1.3.30`), and devDependency `@types/three` (`^0.187.0`).

### Files Added & Updated
- **Persistent 3D Stage — [`VenomElevatorStage.astro`](../../packages/ui/src/venomslab/VenomElevatorStage.astro):** Fixed full-viewport WebGL canvas + dark obsidian/oxblood/plum CSS gradient fallback + edge vignette + 130ms floor-threshold glitch overlay (exported in `packages/ui/package.json`).
- **Pinned Shaft HUD — [`ElevatorHud.astro`](../../packages/ui/src/venomslab/ElevatorHud.astro):** Desktop right-edge vertical rail (`L-00 // 000m` → `L-04 // -480m`, scrubbed crimson hairline indicator + parallax tick strip + floor jump stops) and mobile bottom-right compact depth pill + expandable floor panel (exported in `packages/ui/package.json`).
- **3D Engine & Scroll Choreography — [`venom-elevator.ts`](src/scripts/venom-elevator.ts):** Scoped to `/`; runs tree-shaken Three.js (GLSL liquid plane, procedural `TorusKnotGeometry` specular core + `WireframeGeometry` cage, circular reticle, subterranean coordinate particle lattice), GSAP `ScrollTrigger` multi-layer parallax + L-02 desktop specimen drift, desktop `Lenis` inertia (`html.lenis-smooth` in [`global.css`](src/styles/global.css)), coordinate telemetry, threshold micro-glitch pulses, pause sync with [`venom-motion.ts`](src/scripts/venom-motion.ts), and `prefers-reduced-motion` static fallback.
- **5-Floor Homepage — [`index.astro`](src/pages/index.astro):** Replaced the boxed hero and `v-workspace-grid` SaaS dashboard with 5 full-bleed parallax chambers (`#floor-00` Surface Entry, `#floor-01` Asymmetric Experiments, `#floor-02` Specimens Drift Rail, `#floor-03` Observations Collage, `#floor-04` Venom Theory, Subject & Inline Sublevel Terminal `#venom-home-terminal`).
- **Architectural Gate & Footer — [`LabDoorIntro.astro`](../../packages/ui/src/venomslab/LabDoorIntro.astro) & [`LabFooter.astro`](../../packages/ui/src/venomslab/LabFooter.astro):** Added crimson central doorway seam + shaft rails (`420ms` aperture parting) and elevated footer `z-index: 15` over the fixed stage.
- **Updated Audit — [`qa-verify.mjs`](scripts/qa-verify.mjs):** Added Pass 3 WebGL/parallax/elevator-HUD/inline-terminal/reduced-motion assertions and scoped palette-keyword checks cleanly across `dist/*.html`, `dist/*.css`, and Venomslab source trees.

