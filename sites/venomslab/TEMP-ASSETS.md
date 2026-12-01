# VENOMSLAB — Temporary Placeholder Artworks & Swap Guide

All 9 artworks currently shown on the VENOMSLAB preview site are **temporary abstract liquid placeholders** generated specifically for this preview. Every placeholder carries the visible on-site label **`TEMP — PLACEHOLDER ART`** and the caption **"Temporary placeholder — replace with Venom's work."**

---

## Inventory of Temporary Files (`sites/venomslab/src/assets/temp/`)

| Filename | Dimensions | Aspect | Used For | Content Entry ID(s) |
| --- | --- | --- | --- | --- |
| `temp-specimen-01.jpg` | 1080×1350 | 4:5 portrait | Experiment 01 / Specimen 01 | `exp-001`, `spec-001` |
| `temp-specimen-02.jpg` | 1080×1350 | 4:5 portrait | Experiment 02 / Specimen 02 | `exp-002`, `spec-002` |
| `temp-specimen-03.jpg` | 1080×1350 | 4:5 portrait | Experiment 03 / Specimen 03 | `exp-003`, `spec-003` |
| `temp-specimen-04.jpg` | 1080×1350 | 4:5 portrait | Experiment 04 / Specimen 04 | `exp-004`, `spec-004` |
| `temp-specimen-05.jpg` | 1080×1350 | 4:5 portrait | Experiment 05 / Specimen 05 | `exp-005`, `spec-005` |
| `temp-specimen-06.jpg` | 1080×1350 | 4:5 portrait | Experiment 06 / Specimen 06 | `exp-006`, `spec-006` |
| `temp-observation-01.jpg` | 1080×1920 | 9:16 vertical | Observation 01 (Lab Note 001) | `lab-note-001` |
| `temp-observation-02.jpg` | 1080×1920 | 9:16 vertical | Observation 02 (Lab Note 002) | `lab-note-002` |
| `temp-observation-03.jpg` | 1080×1920 | 9:16 vertical | Observation 03 (Lab Note 003) | `lab-note-003` |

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
