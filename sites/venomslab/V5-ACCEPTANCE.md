# VENOMSLAB V5 + Corrective Pass (P0–P2) Acceptance Report

**Branch:** `feat/venomslab-v5` (merged to `main` on deployment)  
**Target Site:** `sites/venomslab/` (`packages/ui/src/venomslab/`, `packages/tokens/themes/venomslab.css`)  
**Production URL:** https://venomslab.heythisisandrewb.workers.dev/  

---

## 1. Automated Verification Commands & Results

All verification checks ran after the final code edit on `feat/venomslab-v5`:

| Check | Command | Result |
|---|---|---|
| Type & Astro diagnostics | `pnpm --filter venomslab exec astro check` | Pass (`0` errors, `0` warnings; `17` pre-existing hints) |
| Static production build | `pnpm --filter venomslab build` | Pass (`35` pages built cleanly in `dist/`) |
| Shared UI unit tests | `pnpm --filter @andrew/ui test` | Pass (`18/18` passed) |
| 3D sculpture lifecycle tests | `node --test sites/venomslab/scripts/sculptures.test.mjs` | Pass (`6/6` passed) |
| End-to-end QA & multi-viewport audit | `node sites/venomslab/scripts/qa-verify.mjs` | Pass (`exit 0`, `"failures": []`) |

### Key Quantitative Metrics (`qa-verify.mjs`)
- **Mobile Initial Transfer (`390×844`):** `1,862,796 B` (~`1.86 MB`, strictly under `< 2.0 MB` budget: `document: 105,736 B`, `script: 1,145,576 B`, `stylesheet: 116,192 B`, `image: 347,284 B`, `font: 148,008 B`).
- **Lazy GLB Deferral:** `initialGlbRequests: []` at `morph = 0`. All 7 GLB models (`husky.glb`, `shark.glb`, `whale.glb`, `fish.glb`, `astronaut.glb`, `ufo.glb`, `cow.glb`) fetched with HTTP `200` only upon deep scroll.
- **Route × Viewport Matrix (`36` combinations across `390px`, `430px`, `768px`, `1440px` × `9` routes):** `status: 200`, `overflow: false`, `brokenImgs: []`, `missingAlt: 0`, `errorsCount: 0`, `failedReqsCount: 0`.
- **Reversible Scroll:** Desktop/mobile morph checkpoints `0 → 1.04 → 2.04 → 3.04 → 4.04 → 5`, reverse scroll returns to `reverseMorphAtTop: 0.01`.
- **Single-Page / Zero Document Reloads:** Header clicks (`documentLoads: 0`) and Wave Grid Archive Fragments click-to-reveal (`waveGridDocumentLoads: 0`, `waveOpenedHash: "#lab-notes/lab-note-001"`).
- **Headless FPS Note:** `desktopFps` measured `2` in headless Chromium under CPU-emulated SwiftShader WebGL; hardware GPU verification on a physical device is recommended to confirm the desktop/mobile `30+ fps` runtime target.

---

## 2. Corrective Pass Summary (P0 → P2)

### P0 — Navigation, Spine, Palette & Typography Contrast
- **P0.1 (`25debb9`) Curved Glass Helical Navigation on Spine:** Re-anchored the 6 curved smoked-glass navigation modules (`orbitRadius: 2.65` desktop / `2.15` mobile) around State 03 (`Spine`), removed the `#v-dna-telemetry` rotary dial while keeping `#v-dna-a11y-nav` for keyboard/SR navigation, added back-face HUD UV mirroring (`!gl_FrontFacing`) so labels never read reversed, added in-glass hover scramble-and-resolve, and verified click-triggered 6-stage decrypt + `Escape` abort with `0` page loads.
- **P0.2 (`b5e693a`) Chrome Spine Upgrade:** Upgraded spine vertebrae to depth-writing reflective studio chrome + trabecular bio-etching + oxblood pedicle seams, translucent bio-polymer discs, thickened multi-hue illuminated nerves (`cyan`, `lime`, `ultraviolet`, `orchid`), and DNA-to-spine assembling motes.
- **P0.3 (`2499f83`) Palette & Oxblood Accents:** Expanded the §5A fluorescent palette spread across the opening living organism (`emerald/lime/acid/cyan`, `cyan/blue/UV`, `UV/orchid`) and added deliberate `#652B35` oxblood editorial/instrumentation anchors (`OsHeader`, `ElevatorHud`, `index.astro`, and glass HUD threshold bars).

### P1 — Terminal Simplification, Mountain Aurora, Creatures & Solid DNA
- **P1.1 (`102d152`) Terminal Cleanup:** Removed `#venom-terminal-dock` and `#venom-home-terminal`; preserved header `#os-terminal-trigger` drawer and `/terminal/` route with all 8 commands (`LIST EXPERIMENTS`, `IDENTIFY SUBJECT`, etc.).
- **P1.2 (`cbac466`) Mountain & Aurora:** Lowered aurora curtains down to husky eye level (`SUMMIT_WORLD.y + 0.4..4.5`) with full §5A color sweep and widened glacier meltwater channels.
- **P1.3 (`a4739ed`) Creature Shaders & Chromatic Fringing:** Dialed post-process lens chromatic aberration down to optical hairline (`0.00018 + uTransition * 0.00085`), added smooth vertex normal accumulation (`CreatureBuilder`), translucent/reflective/Fresnel/starry/nebula-visor creature shaders (`applyCreatureLook`), subdivided procedural axolotl geometry, and scaled mobile Space Trio X placement inward.
  - **Honest Faceting Observation:** Under `< 2.0 MB` initial bundle / browser runtime constraints, the procedural axolotl reads sleek and organic, the whale renders pinpoint stars cleanly, and the astronaut visor reflects the nebula. However, the underlying CC0 GLB base meshes (`husky.glb`, `astronaut.glb`, `ufo.glb`, `cow.glb`) retain subtle stylized low-poly facets beneath smooth-shaded PBR + Fresnel rim lighting; this is a source geometry limit rather than a flat-shader defect.
- **P1.4 (`3b115c2`) Solid Translucent Glass DNA Strands:** Thickened DNA backbone tubes (`0.062`, `16` radial segments) with `NormalBlending` + `depthWrite: true` solid translucent glass shader, molecular coupling joint nodes, and `72%` focused particle swarm so DNA stays a sculptural stage (not dotted lines).

### P2 — Legibility, Overlaps, Elevator Labels & QA Alignment
- **P2.1 (`36eb0ea`) Overlap & Clipping Fixes:**
  - Widened `.v-hud-rail:hover .v-hud-stop-label` / `:focus-within` (`max-width: 28rem`) with `justify-content: flex-start` on `.v-hud-stop`; verified `scrollW === clientW` (`clipped: false`) for all 6 stage labels (`250px` to `403px`) at `1440px`.
  - Offset Lab Notes `L-02` ring (`x: -1.45, radius: 3.45` desktop; `mobileRadius: 1.55, angle0: -0.35` mobile) clear of the spine + tightened smoked-carbon translucent backing on `uPaper` panels.
  - Widened Specimens `L-04` ring (`radius: 4.35`, `yTop: -83.2`) + added smooth `uDim` fade (`0.45` idle, `1.0` hover/focus) during the ocean creature band (`morph` `3.55..4.55`) and added desktop `max-width: 42%` + radial dark gradient scrim on `.v-floor--specimens` and `.v-floor--observations` headers.
- **P2.2 QA Script Alignment & Verification:**
  - Updated `qa-verify.mjs` for P0.1 (Spine Helical Glass Navigation assertions) and P1.1 (header drawer + footer `/terminal/`, verifying `#venom-terminal-dock` and `#venom-home-terminal` are absent).
  - Fixed `waveGridDocumentLoads` hook: replaced `page.on('framenavigated', ...)` (which fired on hash changes like `#lab-notes/lab-note-001`) with `page.on('load', ...)` so only full document navigations are counted (`0`).

---

## 3. Classification of the 3 Prior Background QA Failures

In the earlier `feat/venomslab-v5` QA run, three failures appeared (`inspectorTabCount: 0`, `Acquisitions symbolic tone mismatch`, and `Lab Notes missing ivory`):
1. **`inspectorTabCount: 0`** — **Pre-existing v4 `qa-verify.mjs` timing bug** (`ExperimentView.astro` and `venom-views.ts` had `0` diff against `origin/main`). Under SwiftShader WebGL compilation on a cold deep link (`about:blank -> /#experiments/exp-001`), `/view-library/` fetch + stylesheet loading exceeded the hardcoded `6000ms` timeout (which `.catch(() => {})` silently swallowed before `[data-inspector-tab]` buttons mounted).
2. **`Acquisitions symbolic tone mismatch`** — **Pre-existing v4 `qa-verify.mjs` timing bug** (`AcquisitionView.astro` already mapped `spec-001` `"in progress"` → `tone="paper"`, `0` diff against `origin/main`; swallowed `6000ms` timeout evaluated empty `#venom-view`).
3. **`Lab Notes missing ivory`** — **Pre-existing v4 `qa-verify.mjs` timing bug** (`LabNoteView.astro:37` already rendered `tone="ivory"`, `0` diff against `origin/main`; swallowed `6000ms` timeout evaluated empty `#venom-view`).

**Resolution:** Updated deep-link waits in `qa-verify.mjs` to `document.querySelector('#venom-view.is-open [data-view-body] > *')` with `{ timeout: 15000 }`. In the latest run, all three pass (`inspectorTabCount: 7`, `acquisitions: { paper: 2, oxblood: 0 }`, `labNotes: { ivory: 1 }`).

---

## 4. Visual Evidence Inspected (`sites/venomslab/.astro/qa-screenshots/`)

Screenshots visually inspected after final edits:
- **Desktop (`1440×900`):** `pass7-desktop-1440-l00.png`, `pass7-desktop-1440-l01.png`, `pass7-desktop-1440-l02.png`, `pass7-desktop-1440-l03.png`, `pass7-desktop-1440-l04.png` (`v5-desktop-1440-ocean.png`), `v5-desktop-1440-mountain.png`, `v5-desktop-1440-space.png`, `pass7-desktop-1440-l05.png`, `v5-desktop-1440-wave-visual.png`, `v5-desktop-1440-wave-fragments.png`, `v5-desktop-1440-reverse-l00.png`.
- **Tablet (`768×1024`):** `v5-tablet-768-l00.png`, `v5-tablet-768-wave.png`.
- **Mobile (`390×844`):** `pass7-mobile-390-l00.png`, `pass7-mobile-390-l02.png`, `pass7-mobile-390-l05.png` (plus `P2.1` `p21-l02-1440.png` hovered rail check and `p21-l04-390.png` / `p21-l04-1440.png`).

---

## 5. Phase G Open Items for Venom / Andrew

1. **Real Assets & Copy Replacement:** Replace all `TEMP — PLACEHOLDER ART` specimen/observation plates, temporary archive copy, bio text, and temporary monogram (`V`) with Venom's final artwork, photography, photography titles/dates/prices, and brand mark.
2. **Creature GLB Fidelity vs Stylized Low-Poly:** Decide whether the smooth-shaded CC0 GLB base meshes (`husky.glb`, `astronaut.glb`, `ufo.glb`, `cow.glb`) meet Venom's aesthetic bar or whether custom high-subdivision GLB commissions are wanted for Phase G+.
3. **Hardware GPU Frame-Rate Spot Check:** Verify `30–60 fps` scroll performance on real iPhone / Mac hardware (`desktopFps` under headless SwiftShader CPU emulation was `2`).
