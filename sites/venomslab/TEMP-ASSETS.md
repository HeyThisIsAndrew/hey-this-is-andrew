# VENOMSLAB — Temporary Placeholder Artworks & Swap Guide

All 9 artworks currently shown on the VENOMSLAB preview site are **temporary dark emerald/scientific placeholders** matching Venom's 9-hex symbolic color system (glossy black-emerald bio-fluid studies, microscopic artificial cell membranes, emerald/gold mathematical knot wireframes, and tactile archival-paper contact sheets — zero neon pink, zero old bright crimson, zero faces, zero stock photos). Every placeholder carries the visible on-site label **`TEMP — PLACEHOLDER ART`** and the caption **"Temporary placeholder — replace with Venom's work."**

---

## Inventory of Temporary Files (`sites/venomslab/src/assets/temp/`)

| Filename | Dimensions | Aspect | Visual Plate Style | Entry ID(s) |
| --- | --- | --- | --- | --- |
| `temp-specimen-01.jpg` | 1080×1350 | 4:5 portrait | Glossy black-emerald trefoil knot glass sculpture & caustics | `exp-001`, `spec-001` |
| `temp-specimen-02.jpg` | 1080×1350 | 4:5 portrait | Translucent glossy black-emerald bio-fluid organic lobes & droplets | `exp-002`, `spec-002` |
| `temp-specimen-03.jpg` | 1080×1350 | 4:5 portrait | Symmetrical deep-emerald glass Möbius ribbon & micro-spores | `exp-003`, `spec-003` |
| `temp-specimen-04.jpg` | 1080×1350 | 4:5 portrait | Microscopic emerald artificial cell with nucleus & organelles | `exp-004`, `spec-004` |
| `temp-specimen-05.jpg` | 1080×1350 | 4:5 portrait | Obsidian-emerald glass anomaly sculpture with deep oxblood vein | `exp-005`, `spec-005` |
| `temp-specimen-06.jpg` | 1080×1350 | 4:5 portrait | Twisting emerald singularity vortex with antique gold particles | `exp-006`, `spec-006` |
| `temp-observation-01.jpg` | 1080×1920 | 9:16 vertical | Archival cream paper notebook leaf with geometric diagram & oxblood dot | `lab-note-001` |
| `temp-observation-02.jpg` | 1080×1920 | 9:16 vertical | Dark-field optical glass slide with emerald droplet & gold reticle | `lab-note-002` |
| `temp-observation-03.jpg` | 1080×1920 | 9:16 vertical | Three dark-emerald specimen vials & antique gold calipers on slate | `lab-note-003` |

---

## How to Swap Venom's Real Work In (3 Simple Steps — No Code Rebuild Required)

You can replace any placeholder image and update its title/notes without editing any component or layout code:

### Step 1 — Replace the Image File
Drop Venom's real image into `sites/venomslab/src/assets/temp/` using the **same filename** (for example, replace `temp-specimen-01.jpg` with her real 4:5 artwork photo), **OR** drop a new filename into `sites/venomslab/src/assets/` and pick it in the Local CMS.
- Recommended dimensions: **1080×1350 (4:5 portrait)** for Experiments & Specimens; **1080×1920 (9:16 vertical)** for Observations.

### Step 2 — Update the Content Entry (via Local CMS or JSON)
Start the local preview (`pnpm --filter venomslab dev`) and open **`http://localhost:4321/local-cms`** (or edit the JSON files directly in `sites/venomslab/src/data/`):
- `src/data/experiments.json` — add Venom's real artwork title, classification, medium, materials, dimensions, date, hypothesis, observations, methodology, and alt text.
- `src/data/specimens.json` — update title, availability status (`AVAILABLE FOR ACQUISITION`, `PRIVATE COLLECTION`, `RESERVED`, `ARCHIVED`, `NOT AVAILABLE`), and acquisition/edition notes.
- `src/data/observations.json` — add process notes, timestamp, and optional handwritten marginalia.
- `src/data/theories.json` — fill in `ABSTRACT`, `HYPOTHESIS`, `OBSERVATIONS`, `ANALYSIS`, `CONCLUSION`, and `REFERENCES`.

### Step 3 — Remove the `TEMP` Label
In that entry's CMS form (or JSON object), toggle **`temp` from `true` to `false`**.
- Setting `"temp": false` automatically removes the `TEMP — PLACEHOLDER ART` badge and the placeholder caption for that item across the entire site.

---

## 3D Creature Models & Licences (Phase B — Lazy-Loaded Meshopt GLBs)

All external 3D creature models sit under `sites/venomslab/public/models/` and are lazy-loaded only when the scroll timeline approaches each chapter (`morph >= chapterStart - 0.6`), keeping initial mobile homepage transfer under 2.0 MB. Procedural stand-ins remain as instant offline fallbacks.

| Model File | Creature / Subject | Creator & Licence | Source |
|---|---|---|---|
| `husky.glb` (224 KB) | Vinci (summit husky) | Quaternius — **CC0 1.0 Public Domain** | `quaternius.com` / `trebeljahr/quaternius-showcase` (`animals_pack/Husky.glb`) |
| `shark.glb` (24 KB) | Crystal Shark | Quaternius — **CC0 1.0 Public Domain** | `quaternius.com` / `trebeljahr/quaternius-showcase` (`fish_pack/Shark.glb`) |
| `whale.glb` (24 KB) | Starry Whale | Quaternius — **CC0 1.0 Public Domain** | `quaternius.com` / `trebeljahr/quaternius-showcase` (`fish_pack/Whale.glb`) |
| `fish.glb` (48 KB) | Instanced Schooling Fish | Quaternius — **CC0 1.0 Public Domain** | `quaternius.com` / `trebeljahr/quaternius-showcase` (`cute_fish_pack/BlueTang.glb`) |
| `cow.glb` (240 KB) | Space Cow | Quaternius — **CC0 1.0 Public Domain** | `quaternius.com` / `trebeljahr/quaternius-showcase` (`animals_pack/Cow.glb`) |
| `ufo.glb` (55 KB) | Metallic UFO | Polygonal Mind — **CC0 1.0 Public Domain** | `github.com/ToxSam/cc0-models-Polygonal-Mind` (`Colony_UFO_Art.glb`) |
| `astronaut.glb` (59 KB) | Floating Astronaut | Google Model Viewer / Poly — **CC-BY 4.0** | `github.com/google/model-viewer` (`shared-assets/models/Astronaut.glb`) |
| Procedural sculpted (`ocean-life.ts`) | Axolotl (feathery glowing gills) | Custom procedural sculpture (zero external licence needed) | `sites/venomslab/src/scripts/world/ocean-life.ts` |
