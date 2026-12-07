# VENOMSLAB: Antigravity prompt v5 (finish Venom's Dec 4 direction)

**Date:** 2026-12-07
**Repo:** `HeyThisIsAndrew/hey-this-is-andrew`
**Site:** `sites/venomslab/` (a single page)
**Production:** https://venomslab.heythisisandrewb.workers.dev/ (main, deployed 2026-12-07 from merge `129a126`)
**Start from:** `main`. Create the branch `feat/venomslab-v5` and do all of this work on it. Do not push to `main`; Andrew merges.

**Read these first, in this order:**
1. **This file.** It is the operative prompt. It lists what is already built and everything still owed.
2. **`sites/venomslab/VENOMSLAB-V4-PROMPT.md`.** This is the v4 consolidated prompt, kept verbatim. It holds the full brief (§0–§16, Appendix A coverage table, Appendix B images) and all of Venom's Dec 4 asks. Everything in it still applies unless this file says otherwise.
3. **`sites/venomslab/V4-COVERAGE-VERIFICATION.md`.** This is the Phase 0 check of v4 against the Dec 4 transcript. It covers corrected rows and conflicts (f) to (j) with their resolutions.
4. **`sites/venomslab/PALETTE-AUDIT-V4.md`** and **`sites/venomslab/TEMP-ASSETS.md`**.

---

## 0. Ground rules (binding, unchanged from v4)

- **Scope.** Touch ONLY `sites/venomslab/`, `packages/ui/src/venomslab/`, and `packages/tokens/themes/venomslab.css`.
  - Never touch `sites/be-unconventional-hq/` or any other site.
  - BE Unconventional HQ has its own repository, and the copy in this repo is outdated. Do not modify it or deploy it.
- **No deploy until the full §15 checklist passes.** Deploy previews only: Actions > "Cloudflare Preview" > run with `site=venomslab` on your branch. Do not deploy to production.
- **Hard bans (v4 §16):**
  - No checkout. No domain purchase (thevenomlab.com is already bought). No contacting Venom.
  - No page navigation from any click.
  - No flat 2D tiles, no opaque cards, no emerald-only surfaces, no colour outside the §5A palette.
  - No Marvel Venom imagery, no neon cyberpunk styling, no excessive glitch, no full-screen flashing.
  - Never present the TEMP bio as Venom's words.
  - Never reproduce Active Theory's site. It is the quality bar, not a template.
- **No invented content.** Do not invent copy, titles, prices, dates, edition sizes, biography or logo. TEMP stays TEMP.
- **Honesty.** If something is not feasible, say so with the reason and the nearest feasible alternative. Never fake it. Never mark a §15 line done without evidence (commands run plus screenshots).
- **After every phase:**
  - `pnpm --filter venomslab exec astro check` and `pnpm --filter venomslab build` exit 0.
  - Zero console and WebGL errors.
  - Visual check at 390, 768 and 1440 px.
  - Commit, then report what changed, what was verified and what regressed.

---

## 1. Where the build stands (what v4 delivered)

Everything below is on `main` and live. It is one continuous scroll timeline (`smoothMorph`, 0 to 5) in `src/scripts/venom-elevator.ts`, using Three.js 0.187 with custom `ShaderMaterial`s.

| Chapter | State label | Built in | Status |
|---|---|---|---|
| Opening organism (planet of instanced leaf membranes, veins, fibres, atmosphere; it unravels toward the DNA) | 01 THE ORGANISM | `src/scripts/world/opening-organism.ts` | Procedural. Needs a quality pass against her reference images. |
| DNA helix + curved glass navigation | 02 THE DNA | `src/scripts/world/dna-navigation.ts` | Helical curved-glass modules, spring-damped rotation, drive rings, idle motor indexing, hover glitch + DNA pulse + spine pulse, 6-stage click "system access" log with per-category fragments, camera dives through the glass, opens the view in place. |
| Spine | 03 ANATOMICAL | `src/scripts/world/spine-tree.ts` | Glass/chrome vertebrae, marrow, nerves, travelling pulses, hover kick. |
| Tree | 04 BOTANICAL | `spine-tree.ts`, `botanical-oceanic.ts` | Trunk from the spine, canopy of instanced leaves with vein pulses. |
| Mountain + husky + aurora + snow + meltwater | 05 THE MOUNTAIN | `src/scripts/world/mountain.ts` | Procedural terrain with wireframe/contours, aurora curtains, crystalline snow, husky. **Husky is a TEMP procedural stand-in.** |
| Ocean | 06 OCEANIC | `ocean-life.ts`, `botanical-oceanic.ts`, `water-crossing.ts`, `particle-fx.ts` | Water-crossing impact, bubbles, jellyfish, shark + axolotl orbiting pair, whale on an orbit with an instanced fish school (280 desktop / 110 mobile), fish turning into points of light. **Shark, axolotl, whale and fish are TEMP procedural stand-ins.** |
| Deep space | 07 DEEP SPACE | `src/scripts/world/space.ts` | Stars, 3 nebula planes, astronaut, UFO with beam, cow. **All three are TEMP procedural stand-ins.** |
| Galaxy → DNA | 08 THE GALAXY | `space.ts` (`uAlign`) | 15k/6k-point spiral galaxy that untilts and aligns into a double helix at the bottom. |
| Lab wave grid (replaces the footer) | section `#the-lab` | `src/scripts/lab-wave-grid.ts` | Instanced tiles in a 45° diamond, tilted upright, concentric wave + pointer drops, env reflection, "THE LAB" texture, visual/fragments toggle. Fragments are **text only** for now. |

Other v4 work:
- The hero reads **THE VENOM LAB / Where worlds are created.**
- Palette migrated to the Dec 4 hexes (`PALETTE-AUDIT-V4.md`).
- Reduced motion shows a static organism SVG.
- Shared creature tooling: `src/scripts/world/creature-kit.ts` (faceted procedural meshes + swim shader).
- QA script: `sites/venomslab/scripts/qa-verify.mjs`.
  - Last full run had 2 failures, both fixed in `ab03d10`.
  - Mobile homepage transfer: 1.72 MB of the 2.0 MB budget. Plan the creature assets inside the remaining ~280 KB of initial load by lazy loading.

Resolved conflicts (from `V4-COVERAGE-VERIFICATION.md`, already implemented):
- **(f) Route:** canopy → summit with husky → meltwater → ocean, with roots-as-coral on the ocean floor.
- **(g) Header:** THE VENOM LAB.
- **(h) Page bottom:** galaxy → DNA, then the wave grid as the final section replacing the footer. The footer links live beneath the grid.
- **(i) Colours:** oxblood, gold, ivory and paper are kept in narrow roles.
- **(j) Hero copy:** the old hero copy is retired.

---

## 2. Remaining work, in execution order

### Phase A: inputs (blocking; do first)

1. **Get the 11 reference images into the repo** under `sites/venomslab/reference/`. Do not ship them. Add the folder to the build's ignore if needed.
   - The images: IMG_1348, IMG_1349, IMG_1350, IMG_1351, IMG_1352, IMG_1358, IMG_1359, IMG_1360, IMG_0712, IMG_0713, IMG_0714.
   - Andrew supplies them; ask him if they are missing.
   - Note the attachment ID mismatch in coverage row 11 (`1578…` vs `1447…`).
   - v4 was built from the written descriptions only. Every visual section must now be compared against the images.
2. **Creature assets: decide the source with Andrew before modelling.** v4 §12 approves a Blender workflow. Options:
   - Blender-modelled by you or an artist.
   - Licensed or CC0 models, with the licence recorded in `TEMP-ASSETS.md`.
   - Keep TEMP stand-ins for some creatures.

### Phase B: real creatures (v4 §10B, §10C, §10E, §12)

Replace every procedural stand-in with a real, rigged or animated GLB, in the same positions and choreography the stand-ins use now:

| Creature | Current code | Requirements |
|---|---|---|
| Husky (Vinci, her husky) | `mountain.ts` (`HUSKY_WORLD`) | "Beautifully rendered", standing at the summit beneath the aurora. Fur via shell/fin or a stylised translucent material that matches the world's glass/bioluminescent language. Subtle idle (breath, ear, tail). No portrait of Venom, no other personal details. |
| Shark | `ocean-life.ts` (pair around `PAIR_CENTRE`) | Elegant, slightly translucent, fluorescent pathways along the body, recognisable anatomy, not cartoonish. Ref IMG_0712 crystal shark. |
| Axolotl | `ocean-life.ts` | Illuminated external gills, delicate translucent material, curious personality (head turns toward the shark and camera). Ref IMG_0713. |
| Whale | `ocean-life.ts` (`WHALE_ORBIT`) | Distant silhouette first, revealed as the camera approaches. Slow, monumental motion. Ref IMG_0714. Then it becomes a celestial silhouette and dissolves into points of light (see Phase D). |
| Fish school | `ocean-life.ts` (instanced, `FISH_VERT`) | Keep instancing with a real low-poly fish mesh and a vertex swim. Add real flocking (boids or a GPU flow field) responding to the whale's body. The school should sometimes form recognisable mathematical patterns (spiral, torus, helix, Fibonacci ring). Vary speed, orientation and offset per fish. |
| Astronaut | `space.ts` | Slow zero-g float. The visor reflects the galaxy (env map from the space scene, or a cube camera rendered once per second). |
| UFO | `space.ts` | Beautifully designed metallic body, reflective material, glowing details. |
| Cow | `space.ts` | Floats peacefully. Cinematic, not comedic. |

Also for the space trio: **choreograph a brief interaction between UFO, astronaut and cow** (for example, the beam passes over the cow, the astronaut turns to watch, the cow drifts toward the light), tied to scroll so it reverses cleanly.

Pipeline requirements:
- Use `GLTFLoader` with `MeshoptDecoder`; textures in KTX2 (Basis) through `KTX2Loader`.
- Lazy-load each chapter's assets as the camera approaches (morph ≥ chapter start − 0.6).
- Create no assets before the chapter is near, and keep the procedural stand-in as a fallback until the GLB resolves.
- Mobile gets lower LODs.
- Keep the initial mobile transfer under 2.0 MB.
- Dispose everything through the existing `disposables` array.
- Skeletal animation through `AnimationMixer` is fine. Drive mixer time from scroll where the motion must reverse with the timeline.

### Phase C: opening organism quality pass (v4 §2)

- Compare against Active Theory's opening and her references. The brief asks for:
  - thousands of delicate components
  - translucent leaf-like membranes, fine veins and luminous fibres
  - light travelling through the veins
  - microscopic forests, cellular tissue and mechanical areas visible as the camera moves through its layers
  - colours evolving emerald → lime → cyan → turquoise → UV → magenta
  - scroll opening, folding, rotating and expanding it
  - membranes that fold inward, dissolve into particles or reconstruct into the DNA
- Raise density and layering on desktop. Add the mechanical regions, which v4 lacks.
- Make the membrane → particle → helix reconstruction read clearly on the 0 → 1 morph, and reverse it cleanly.

### Phase D: ocean → space transformation (v4 §10D; currently partial)

v4 has fish → points of light → stars and a nebula fade-in. These are still owed, each a transformation and never a fade:
- Jellyfish evolve into nebula-like structures. The jellyfish are in `botanical-oceanic.ts` and the nebulae in `space.ts`.
- Coral and roots dissolve into cosmic dust and luminous filaments.
- The fish school reorganises into a **rotating constellation** (points + thin connecting lines).
- The whale becomes a massive celestial silhouette, then dissolves into thousands of points of light.
- Colour runs turquoise/emerald → electric blue → violet → magenta → deep space. Submersion becomes zero-g.

### Phase E: navigation finish (v4 §7)

v4 delivered the core. These are still owed:
- **Code fragments inside the glass.** The click sequence log is currently a DOM overlay (`#v-dna-decrypt-overlay`). Render the fragments *within* the selected panel (a canvas texture or SDF text on the glass) and animate them progressively.
  - Keep the DOM overlay as the `aria-live` accessible mirror, visually hidden.
  - Her fragments are examples: `module.request(EXPERIMENTS)` `neural.connection.establish()` `motor.axis.align()` `archive.decode()` `access.granted = true`.
  - The per-category variants live in `ACCESS_FRAGMENTS` in `venom-elevator.ts`.
  - Keep it concise.
- **Module mechanically extends outward on click.** It currently aligns but does not extend; add a telescoping or radial extension on the module's arm.
- **Surface becomes transparent and reveals a preview** of the section's artwork before the camera passes through.
- **Panel dissolves into geometric fragments, particles or light** as the camera enters.
- **Category names and technical info embedded in the glass,** not floating on top. Check every panel.
- **Visible engineering:** bearings, magnetic suspension, joints, illuminated components and a central drive. Elegant and minimal.
- **Lab Notes are hologram panels** with readable projected notes. Enlarge in focus rather than flattening.
- Confirm touch behaviour: first tap focuses, second tap enters.
- Confirm Esc / BACK / RETURN TO THE AXIS always flies back.
- **Check the idle motor indexing** (the helix turns one notch after 6.5 s idle) against her intent. "The cool motor in between" was caption text, not her words (coverage row 31). Keep it subtle, and keep it off under reduced motion.

### Phase F: Lab wave grid finish (v4 §11)

- **Archive-fragment version with real content.**
  - Fragment tiles currently show text (specimen IDs, coordinates). Use cropped details of the TEMP art plates, sketches and notes from `src/assets/temp/` and the content JSON, through an atlas texture. Real art drops in later through the swap system.
  - **Selecting a tile reveals the corresponding artwork or document** in place, through the existing view system. No page load.
- Keep the purely visual version behind the existing toggle (`data-wave-mode`) so Andrew can show Venom both.
- Confirm all three from the schematic: continuous animation, real-time reflections and cursor-driven displacement.
- Expose wave progression and displacement intensity as tunable parameters (constants or `?debug` sliders, not visible UI).
- Re-check "facing more upright" against the screen recording.

### Phase G: interface and open questions (report, do not decide alone)

- **§5C red question:** oxblood's role is still unconfirmed by Venom. Flag it in the report.
- **Retained colours (conflict i):** list where oxblood, gold, ivory and paper appear, for Andrew to confirm.
- **Elevator decision (§8):** report what was kept and why.
- **Unanswered "how's dis" / "?"** (coverage row 32): Venom asked Andrew about the mountain idea. Tell Andrew; do not contact her.
- Keep §14 intact:
  - terminal (8 commands, optional and discoverable)
  - intro replay from all 3 triggers, with a boot of 1.8–2.5 s
  - Research Log + 4 brand statements verbatim
  - TEMP art badges + swap system
  - depth counter = elevator
  - footer links: REPLAY ENTRANCE, PAUSE MOTION, Instagram / TikTok / Linktree
  - 6 categories in order
  - TEMP bio marked TEMP
  - Specimen labels

### Phase H: verification (v4 §15, all lines, with evidence)

Run `node sites/venomslab/scripts/qa-verify.mjs`.
- It takes about 15 minutes with software WebGL.
- It writes JSON with a `failures` array that must be empty.
- Extend it for anything new (creature load, fragment tiles, in-glass log).

Also:
1. Record a 390 px and a 1440 px scroll journey through all 8 states, forwards and backwards, and include screenshots of each state in the report.
2. Measure fps: a 60 fps desktop target and a 30 fps floor on mobile.
3. Check the mobile homepage initial transfer is under 2.0 MB.
4. Check that reduced motion renders the static fallback cleanly.
5. Walk §15 line by line. Write `V5-ACCEPTANCE.md` with each line and its evidence.
6. Then dispatch a **preview** deploy and give Andrew the URL. Production waits for Andrew.

---

## 3. Known risks

- **The scroll timeline is the highest-risk system.** Every new animation must be a pure function of `smoothMorph` (or reversible damped state), never a fire-and-forget tween.
  - `WORLD_KEYFRAMES` / `sampleWorldCamera` in `venom-elevator.ts` own the camera.
  - The terrain clearance clamp (`mountainSurfaceY`) keeps the camera out of the mountain between morph 3.0 and 3.47.
- **Three.js gotcha:** `MathUtils.smoothstep(x, min, max)` requires min < max. For a falling ramp use `1 - smoothstep(...)`; v4 hit this bug.
- **Creature heading convention:** creatures face local +x. For an orbit angle `a`, use `rotation.y = -a - π/2`.
- **QA is slow under software WebGL.** Do not rebuild `dist/` while `qa-verify.mjs` is running.
