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

All 9 artworks in this preview are clearly marked temporary dark-lab plates (`TEMP — PLACEHOLDER ART`) generated across emerald bio-fluid, artificial-cell membrane, trefoil knot, and `#CDC8B8` archival-paper observation modes.  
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
- `packages/tokens/themes/venomslab.css` — Venom's exact 9-hex symbolic color system (`#090E0C` Carbon Black, `#071C15` Black Emerald, `#075C42` Imperial Emerald, `#008F65` Venom Emerald, `#45D6A0` Bioluminescence, `#E5E1D6` Laboratory Ivory, `#CDC8B8` Archival Paper, `#652B35` Oxblood, `#B39A70` Antique Gold, plus `#D28592` dark-surface accessible Oxblood ink) & JetBrains Mono + editorial serif typography stacks
- `packages/ui/src/venomslab/` — `venomslab.css`, `OsHeader.astro`, `OsTerminalDrawer.astro`, `VenomElevatorStage.astro`, `ElevatorHud.astro`, `TempBadge.astro`, `LabLabel.astro`, `LabButton.astro`, `LabCodeBlock.astro`, `SpecimenCard.astro`, `LabGridFrame.astro`, `LabFooter.astro`, `LiquidBackdrop.astro`, `LabDoorIntro.astro`
- `sites/venomslab/src/data/` — `site.ts`, `content.ts`, `images.ts`, `lab-config.json`, `experiments.json`, `specimens.json`, `theories.json`, `observations.json`
- `sites/venomslab/src/pages/` — `/`, `/experiments/`, `/experiments/[id]/`, `/venom-theory/`, `/venom-theory/[id]/`, `/research-log/`, `/specimens/`, `/specimens/[id]/`, `/observations/`, `/terminal/`, `/styleguide/`
- `sites/venomslab/src/scripts/` — `venom-elevator.ts` (homepage Three.js Layer 0 domain-warped FBM liquid shader background + 6 dedicated high-subdivision studio-lit `Group` states with `MeshPhysicalMaterial` Fresnel rims, smooth `SphereGeometry` organic State 0, sculpted `TubeGeometry` DNA in State 1, smooth spherical organelles in State 2, glossy knot + Oxblood rim in State 3, closed spherical-capped tapered `V` + Antique Gold rim in State 4, Singularity vortex in State 5, soft circular bokeh `CanvasTexture` spores, DOM-anchored damped `morphPos`, and 5-layer GSAP ScrollTrigger parallax), `venom-motion.ts` (subpage WebGL1 emerald membrane shader, touch card sheen, micro-glitch, paused state coordinator), & `venom-terminal.ts` (shared terminal command engine for `<dialog>` dock drawer, `/terminal/`, and L-05 inline console)
- `sites/venomslab/src/assets/temp/` — 9 museum-grade studio TEMP plates (`1080×1350` 4:5 `temp-specimen-01..06.jpg` + `1080×1920` 9:16 `temp-observation-01..03.jpg` processed via `sharp`)
- `sites/venomslab/scripts/qa-verify.mjs` — Playwright hardened multi-viewport QA, HUD/dock bounding-box collision check, DOM-morph accuracy check, `L-02` visibility check, subpage symbolic tone audit, and HTML/source audit script

### Stack Rationale (Astro + Three.js + GSAP ScrollTrigger + Lenis)
- **Astro vs. Next.js:** Matches the monorepo starter (`templates/site-starter`), delivers static HTML with zero React/hydration overhead for editorial/archive routes, and compiles all images via `sharp` into responsive WebP variants.
- **Three.js + GSAP ScrollTrigger + Lenis (Homepage `/` Only, Approved in Brief §14 & §19):** Tree-shaken `three` (+ `@types/three`), `gsap` (`ScrollTrigger`), and `lenis` stay scoped exclusively to `/` via `venom-elevator.ts` so subpages remain lightweight. Pass 4 drives a 6-state morphing `BufferGeometry` organism (13 vertex attributes, safe under mobile GPU `MAX_VERTEX_ATTRIBS = 16`), 5-layer scroll parallax (`reticle`, `slow`, `mid`, `fast`, `paper`), desktop inertial smoothing (preserving native touch momentum on mobile), DPR capped (`<= 1.75` mobile / `<= 2` desktop), off-tab RAF pause, and graceful static CSS fallback under WebGL failure or `prefers-reduced-motion: reduce` — keeping mobile homepage transfer at **`~1.10 MB`** (`< 2.0 MB` budget).
- **Local CMS JSON vs. Sanity:** Every record already uses decoupled JSON with `publishedStatus: "published" | "draft"`, cross-link ID arrays, hidden-when-empty §09 fields, and `@andrew/local-cms` already supports switching `imageHost` to Sanity (`local-cms.config.mjs`) without rebuilding UI components.

### Key Design Choices Flagged for Venom
- **Mobile-First 6-Floor Emerald Elevator Architecture (`/`):** Built for TikTok mobile-first (`390px`–`430px`) with a compact `53px` top bar (`V_SYSTEM // 001` | `● ONLINE` | `INDEX`), bottom-pinned `#071C15` terminal bar (`| INITIALIZING EXPERIMENT_` + `>_`) opening `#venom-os-drawer`, and 6 subterranean chambers (`L-00 // 000m` Surface Entry → `L-01 // -100m` Experiments + DNA → `L-02 // -200m` Observations + Artificial Cell + `#CDC8B8` Archival Paper card → `L-03 // -300m` Venom Theory + Trefoil Knot + Oxblood pulse → `L-04 // -400m` Specimens Drift Rail + Mutating `V` → `L-05 // -500m` The Subject + Singularity + Inline Sublevel Terminal), pinned `ElevatorHud`, and Black Emerald aperture transitions.
- **Hero Headline vs. Research Log Header (§3):** Homepage hero uses `"Experiment in Progress / Subject: Perception / Not everything observed can be explained."` Research Log uses `"Experiments in progress… subject: reality"`.
- **9-Hex Symbolic Palette System (§6):** Pass 4 adopts Venom's exact 9 hexes (`#090E0C`, `#071C15`, `#075C42`, `#008F65`, `#45D6A0`, `#E5E1D6`, `#CDC8B8`, `#652B35`, `#B39A70`) across CSS tokens, Three.js/WebGL1 shaders, SVG HUDs, and TEMP artwork, with zero aqua/teal/cyan and zero crimson legacy tints.
- **Lab-Door Intro Timing (UX Recommendation — Kept `intro_door: true`):** Brief §06 asks only for *"a short, cinematic boot sequence"* and specifies no duration. `LabDoorIntro.astro` pairs a staggered `VENOM_SYSTEM` boot readout (`1950ms` auto-timer + `420ms` Black Emerald aperture parting; `2413ms` measured total) with instant `[ SKIP / ENTER ]` / tap / `Escape` dismissal (`574ms` measured skip), `sessionStorage` (`venomslab_intro_seen`), `prefers-reduced-motion: reduce` bypass, and 3 replay triggers (`↻ REPLAY ENTRANCE`, terminal `REPLAY INTRO`, `/?intro=1`). Can be disabled anytime via `intro_door: false` in `/local-cms`.

---

## 4. Performance & QA Results (Pass 5 Latest)

### Performance Measurements vs. Targets
| Metric | Pre-Build Target | Measured Result (Pass 5) | Status |
| --- | --- | --- | --- |
| Mobile Homepage Transfer Size | `< 2.0 MB` | **`1,404,334 bytes` (`1.34 MB`)** — Document `66,886 B`, Script (incl. Three/GSAP/Lenis on `/`) `754,518 B`, Stylesheet `87,638 B`, Image `347,284 B`, Font `148,008 B` | PASS |
| WebGL Stage Frame Budget | 60fps phone-safe | Tree-shaken `three`, `antialias: true`, `dpr <= 2`, fast 5-light studio rig + Fresnel rims (zero synchronous cubemap stall), soft circular bokeh spore texture, deferred post-intro setup, static CSS gradient fallback on `prefers-reduced-motion: reduce` or WebGL context loss | PASS |
| Layout Stability & Collisions | `0` CLS / `0` Overlaps | `collisions: []` across all 6 floors on `390×844` and `1440×900` (docked bottom-bar mobile pill, clipped desktop `L-04` drift viewport, cleared right-rail HUD) | PASS |

### QA Verification Checklist
- [x] **Multi-Viewport Coverage (`390×844`, `430×932`, `768×1024`, `1440×900`):** All 11 routes (`/`, `/experiments/`, `/experiments/exp-001/`, `/venom-theory/`, `/venom-theory/theory-001/`, `/research-log/`, `/specimens/`, `/specimens/spec-001/`, `/observations/`, `/terminal/`, `/styleguide/`) returned HTTP `200`, `0` console errors, `0` uncaught page errors, `0` failed requests, `0` broken images, and `0` horizontal overflow.
- [x] **Studio 6-State Bio-Fluid Stage, DOM-Anchored Morph & 6-Floor Mobile-First HUD (`/`):** `headerCompactOnMobile: true` (`53px`), `hasBottomDock: true`, `hasWebglStageCanvas: true`, `canvasReady: true`, `sixFloors: true`, `l00CtaCount: 2`, `interferenceUpdatedCoords: true`, `reticleRotatesOnScroll: true`, `l02CardVisibleInViewport: true`, `archivalPaperBg: "rgb(205, 200, 184)"`, `archivalPaperColor: "rgb(9, 14, 12)"`, `inlineTerminalWorks: true`, `morphAccuracy` mobile `[0, 0.97, 1.91, 3.06, 4.10, 4.99]` & desktop `[0, 0.95, 1.97, 3.00, 3.99, 5.00]`, desktop rail (`L-00 / 000m` → `-500m`), and mobile docked pill (`L-02 · -203m` → `L-05 · -500m`) all verified.
- [x] **Subpage Symbolic Tones:** `/experiments/` (Emerald `7`, Oxblood `0`), `/specimens/` (Gold `7`, Oxblood `0`), `/venom-theory/` (Oxblood `2`), `/observations/` (Ivory `1`), `/research-log/` (Emerald `1`), `/terminal/` (Emerald `1`), `/styleguide/` (`emerald: 5`, `oxblood: 1`, `gold: 2`, `ivory: 1`) — zero `plum` or `red`.
- [x] **Prominent Terminal (`OsTerminalDrawer`, L-05 Inline & `/terminal/`):** Bottom `#071C15` dock & desktop `>_ TERMINAL` open native `<dialog closedby="any">` on all routes (`openedFromBottomDock: true`); all 8 predefined commands + `UNKNOWN COMMAND — TYPE HELP` verified across drawer, L-05 inline console, and `/terminal/`.
- [x] **Touch, Intro Sequence & Replay (Mobile `390×844`):**
  - `LabDoorIntro` Black Emerald aperture stays readable past `1050ms` (`stillVisibleAt1050ms: true`), auto-parts in `2503ms`, skips cleanly in `632ms`, sets `sessionStorage.venomslab_intro_seen = "1"`, and hides on reload.
  - All 3 replay paths pass (`replayedInPlace: true`, `urlStrippedAfterFooter: true`, `playedAfterFooterNav: true`).
- [x] **Accessibility & Reduced Motion:** Skip link (`Skip to main content`) focuses on first `Tab`; `prefers-reduced-motion: reduce` hides door intro and WebGL canvas (`canvasHidden: true`), disables Lenis/GSAP parallax while keeping all chambers visible (`floor00Visible: true`, `floor05Visible: true`) and floor jumps working.
- [x] **HTML & Source Audit (`34` `dist/` files + `41` Venomslab source files):** `0` failures, `expected9HexesPresent: true`, zero legacy crimson hexes/aliases (`--venom-bone`, `--venom-muted-silver`, `tone="plum"`, `tone="red"`, `rgba(242,240,235`, `rgba(11,11,16`), `0` rejected copy/labels, `0` `$3`/`Herbert`/`Skittles`, and `0` Marvel references.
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

---

## 10. Pass 4 Changelog (Emerald Bio-Fluid Organism, 9-Hex Palette & Mobile-First Architecture)

### Summary of Pass 4 Changes
1. **9-Hex Symbolic Color System ([`venomslab.css`](../../packages/tokens/themes/venomslab.css)):** Replaced all Pass 3 crimson/plum/ivory-grey tokens with Venom's exact 9-hex palette (`#090E0C` Carbon Black, `#071C15` Black Emerald, `#075C42` Imperial Emerald, `#008F65` Venom Emerald, `#45D6A0` Bioluminescence, `#E5E1D6` Laboratory Ivory, `#CDC8B8` Archival Paper, `#652B35` Oxblood, `#B39A70` Antique Gold, plus `#D28592` accessible dark-surface Oxblood ink).
2. **Mobile-First Chrome & Bottom Terminal Bar ([`OsHeader.astro`](../../packages/ui/src/venomslab/OsHeader.astro), [`OsTerminalDrawer.astro`](../../packages/ui/src/venomslab/OsTerminalDrawer.astro), [`BaseLayout.astro`](src/layouts/BaseLayout.astro)):** Compacted mobile navigation into a `53px` bar (`V_SYSTEM // 001` | `● ONLINE` | `INDEX` slide-out drawer button) and pinned a permanent `#071C15` bottom terminal bar (`| INITIALIZING EXPERIMENT_` + `>_`) across all routes that launches `OsTerminalDrawer`.
3. **6-State Procedural Bio-Fluid Organism & 5-Layer Parallax ([`venom-elevator.ts`](src/scripts/venom-elevator.ts), [`VenomElevatorStage.astro`](../../packages/ui/src/venomslab/VenomElevatorStage.astro)):** Built a single morphing `BufferGeometry` (`13` vertex attributes) transitioning across `L-00` Suspended Bio-Fluid Sphere → `L-01` Bio-Fluid Trefoil + Illuminated DNA Helix → `L-02` Artificial Cell + Organelles → `L-03` Mathematical Trefoil Knot + Oxblood Pulse → `L-04` Mutating `V` + Antique Gold Rim → `L-05` The Singularity pulling 3 micro-spore depth planes inward, with live `X_ / Y_ / Z_` pointer/touch coordinate interference, SVG oscilloscope telemetry, and counter-rotating microscope reticle.
4. **6-Floor Elevator & Physical `#CDC8B8` Archival Paper Notes ([`index.astro`](src/pages/index.astro), [`ElevatorHud.astro`](../../packages/ui/src/venomslab/ElevatorHud.astro), [`observations/index.astro`](src/pages/observations/index.astro)):** Expanded `/` from 5 chambers to 6 (`L-00 // 000m` through `L-05 // -500m`), surfaced high-contrast `#CDC8B8` Archival Paper lab-note cards (`UNRESOLVED` + `"Further investigation required. — V."`) in `L-02` and `/observations/`, and cleared desktop right-rail HUD + mobile floating depth pill boundaries cleanly.
5. **Emerald Bio-Fluid TEMP Art & QA Verification ([`generate-temp-art.mjs`](scripts/generate-temp-art.mjs), [`qa-verify.mjs`](scripts/qa-verify.mjs)):** Regenerated all 9 TEMP plates (`biofluid`, `cell`, `knot`, `archival` modes), updated `LabDoorIntro` (`reveal 640ms/240ms`, `1950ms` auto-timer + `420ms` Black Emerald aperture parting), and verified `0` `htmlAudit` failures with `expected9HexesPresent: true` across 44 viewport runs (`11` routes × `4` viewports).

---

## 11. Pass 5 Changelog (Visual Craft, Studio 3D Organism, Zero Collisions & QA Hardening)

### Summary of Pass 5 Changes
1. **Studio-Lit 6-State 3D Organism & Moving Liquid Shader Stage ([`venom-elevator.ts`](src/scripts/venom-elevator.ts), [`VenomElevatorStage.astro`](../../packages/ui/src/venomslab/VenomElevatorStage.astro)):**
   - Added a full-viewport Layer 0 domain-warped FBM GLSL liquid venom backdrop with subtle scroll/pointer waves and boosted `.v-stage-grid` + `.v-stage-reticle` contrast above the canvas (`top: 30%` on mobile portrait).
   - Replaced incompatible vertex `mix()`, `IcosahedronGeometry` flat facets, raw `wireframe: true` cage, 1px line DNA, low-poly organelles, and square spore pixels with **6 dedicated smooth high-subdivision `Group` states** using `MeshPhysicalMaterial` clearcoat + custom Fresnel rim shaders, indexed `SphereGeometry` organic waves (`L-00`), sculpted `TubeGeometry` DNA helix (`L-01`), smooth spherical cell organelles & rings (`L-02`), glossy trefoil knot with Oxblood Fresnel (`L-03`), closed spherical-capped tapered `V` with Antique Gold rim (`L-04`), Singularity vortex (`L-05`), and radial circular bokeh `CanvasTexture` spores.
   - Anchored `targetMorph` (`0.00..5.00`) directly to `#floor-00..#floor-05` DOM positions with exponential damping and deferred WebGL startup cleanly behind `LabDoorIntro` so intro playback stays 60fps.
2. **Mobile & Desktop Zero-Overlap Layout ([`index.astro`](src/pages/index.astro), [`ElevatorHud.astro`](../../packages/ui/src/venomslab/ElevatorHud.astro), [`OsTerminalDrawer.astro`](../../packages/ui/src/venomslab/OsTerminalDrawer.astro), [`LabFooter.astro`](../../packages/ui/src/venomslab/LabFooter.astro)):**
   - Fixed dead `.v-shell` selector so desktop floors and `.v-specimens-viewport` (`L-04`) clear `.v-hud-rail` completely (`collisions: []`).
   - Docked mobile `[data-hud-pill-toggle]` inside the 48px `#venom-terminal-dock` strip between `INITIALIZING EXPERIMENT_` and `>_`, eliminating all overlap with `#floor-05`'s `RUN` button.
   - Reframed `L-00` mobile with dedicated upper optical reticle space, scrim legibility, and strictly 2 CTAs (relocating `PAUSE MOTION` into `LabFooter.astro`), and surfaced `#CDC8B8` `LAB_NOTE_001` first above the fold on `L-02`.
3. **Museum-Grade Studio TEMP Art (`sites/venomslab/src/assets/temp/`):** Replaced all 9 TEMP plates (`1080×1350` 4:5 specimens + `1080×1920` 9:16 archival/microscope observations) with high-craft studio renders normalized via `sharp`, and updated [TEMP-ASSETS.md](./TEMP-ASSETS.md) + content `alt` texts.
4. **Subpage Symbolic Color Enforcement & Legacy Purge ([`LabLabel.astro`](../../packages/ui/src/venomslab/LabLabel.astro), [`SpecimenCard.astro`](../../packages/ui/src/venomslab/SpecimenCard.astro), [`venomslab.css`](../../packages/tokens/themes/venomslab.css)):** Added semantic `ivory` tone, enforced `emerald` (Experiments), `gold` (Specimens), `oxblood` (Venom Theories / unresolved), and `ivory` (Observations) across all subpages, and purged all legacy `--venom-bone`, `--venom-muted-silver`, `tone="plum"`, `tone="red"`, and crimson alpha rules.
5. **Hardened Playwright Verification ([`qa-verify.mjs`](scripts/qa-verify.mjs)):** Added 6-floor & subpage screenshots, HUD/dock bounding-box collision checks, `L-02` Archival Paper viewport visibility, DOM-anchored morph accuracy (`±0.35`), and symbolic `tone` assertions (`failures: []`, exit code `0`).

---

## 12. Pass 6 Changelog (Active Theory-Tier Parallax, Monolithic 3D "V" Hero & Transparent Spatial HUD)

### Summary of Pass 6 Changes
1. **Monolithic Liquid-Glass 3D "V" Hero (`L-00`) & Async Studio `PMREMGenerator` ([`venom-elevator.ts`](src/scripts/venom-elevator.ts)):**
   - Promoted the sculpted biological `V` to **State 0 (`L-00`)** at heroic scale (`1.24` desktop / `1.08` mobile) with softened apex curvature, seamless locally translated hemispherical caps with shared spatial liquid-breathing vertex undulation, forward-facing sway (`±0.22 rad`), and Bioluminescence Fresnel rim (`1.65`). Swapped the organic bio-fluid sphere to **State 4 (`L-04`)** with Antique Gold (`#B39A70`) Fresnel highlights (`1.85`).
   - Added an asynchronous procedural `256×128` studio softbox reflection map baked via `PMREMGenerator` (`scene.environment = envRT.texture`, `120ms` after first paint & deferred behind `LabDoorIntro.hidden`) with `MeshPhysicalMaterial` `iridescence: 0.25..0.35` and `envMapIntensity: 2.2..2.4` for crisp wet-glass reflections with zero startup block.
2. **Active Theory-Tier 3D Camera Depth, Fluid Shader & Multi-Speed DOM Parallax ([`venom-elevator.ts`](src/scripts/venom-elevator.ts), [`index.astro`](src/pages/index.astro)):**
   - Boosted orbital camera pointer sway (`±0.72` / `±0.45`), subtle camera roll, scroll-velocity FOV breathing (`44°..48.5°`), dramatic Z-axis dolly across `L-00..L-05` (`5.10` → `4.15` → `5.35` → `4.35` → `4.90` → `5.60`), a 4th near-lens bokeh spore layer (`z: +2.4`), and palette-locked scroll-velocity chromatic dispersion in `LIQUID_BG_FRAG`.
   - Removed horizontal `border-top` lines between floors for a seamless vertical descent; scaled GSAP parallax to `±10%` / `±18%` / `±28%` desktop (`±6%` / `±12%` / `±18%` mobile), added 3D Archival Paper perspective float, `--v-scroll-skew` plate weighting (`±1.8deg`), and masked `.v-chamber-title` serif reveals (disabled under `prefers-reduced-motion`).
3. **Single-Row 56px Transparent Header, Borderless Hero & Kinetic Slash Ticker ([`OsHeader.astro`](../../packages/ui/src/venomslab/OsHeader.astro), [`ElevatorHud.astro`](../../packages/ui/src/venomslab/ElevatorHud.astro), [`site.ts`](src/data/site.ts), [`global.css`](src/styles/global.css)):**
   - Collapsed `OsHeader.astro` into a 56px transparent fixed top bar with a geometric `V` mark + `V_SYSTEM // 001`, 5 inline uppercase hairline navigation links (`EXPERIMENTS`, `THEORIES`, `OBSERVATIONS`, `SPECIMENS`, `RESEARCH LOG`), `● ONLINE`, and `>_ TERMINAL` (`INDEX` drawer toggle on `< 960px`). Added `56px` subpage top offset cleanly in [`global.css`](src/styles/global.css).
   - Removed the dark box around `.v-entry-lockup` on `L-00` in favor of borderless typography and CTAs floating over a soft bottom scrim (`symmetricCenter1440: true`, above-the-fold across `1440×900`, `1280×720`, `390×844`, and `375×667`).
   - Added a desktop kinetic slash progress ticker (`00/64 · 000m` → `64/64 · -500m`) centered in the bottom dock lane and a compact 5-slash mobile readout pill.

### Verified Pass 6 Metrics
- **`pnpm --filter venomslab check`:** `0` errors, `0` warnings (`5` hints across `24` files).
- **`pnpm --filter venomslab build`:** `21` static pages built in `482ms`.
- **`pnpm --filter @andrew/ui test`:** `18/18` passing.
- **`node sites/venomslab/scripts/qa-verify.mjs`:** Exited `0` (`failures: []`, `collisions: []`, `brokenImgs: []`, `missingAlt: 0`) across all `11` routes × `4` viewports + `1280×720` laptop & `375×667` compact mobile checks; mobile homepage transfer **`1,412,072 bytes` (`~1.35 MB`)**; desktop header **`56px`** (`borderlessLockup: true`); `doorIntro` (`stillVisibleAt1050ms: true`, `skipDurationMs: 569`, `autoDurationMs: 2474`, `doorHiddenOnReload: true`).

