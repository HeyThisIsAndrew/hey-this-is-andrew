# VENOMSLAB v4 Phase 1: palette audit against Venom's Dec 4 palette (IMG_1349)

## Before
- **Tokens:** `packages/tokens/themes/venomslab.css` carried the Doc 2 §8 hexes.
- **Missing from the tokens:** Electric Lime, Acid Green, Bioluminescent Teal and Electric Blue.
- **Stale hexes:** every bright colour was one of the old values (`#45D6A0`, `#35D9E8`, `#8B5CF6`, `#D54BEB`, `#FF5470`), both in CSS and as float triples in the shaders.

## Changes (hex, rgba() and shader float triples, across 37 files and 347 lines)
| Old | New | Notes |
|---|---|---|
| Carbon Black `#090E0C` | Obsidian `#080B09` | Background |
| Bioluminescent Emerald `#45D6A0` | Venom Emerald `#00D990` | The identity green: UI accents, focus ring, 3D green |
| Fluorescent Cyan `#35D9E8` | `#00F5FF` | |
| Ultraviolet `#8B5CF6` | `#9747FF` | |
| Electric Orchid `#D54BEB` | `#F34DFF` | |
| Cellular Coral `#FF5470` | Electric Orchid `#F34DFF` | Coral is not in her palette; its uses fold into orchid |
| (none) | Electric Lime `#C4FF36`, Acid Green `#83FF00`, Bioluminescent Teal `#00FFCF`, Electric Blue `#4169FF` | Added as tokens and as `PALETTE.lime/acid/teal/blue` |

## Kept
- **Dark interface surfaces.** `#071C15`, `#075C42` and `#008F65` are, to within a few units, Venom Emerald at about 8%, 42% and 66% over Obsidian, so they stay as tints of her emerald.
- **Retained in narrow roles, though not in her image (flagged).** Oxblood `#652B35` for anomalies and thresholds, Antique Gold `#B39A70` for seals and coordinates, Laboratory Ivory `#E5E1D6` for text, and Archival Paper `#CDC8B8` for projected note content.

## Branding
- The header, the boot screen and the door now read **THE VENOM LAB**.
- `SITE.primaryTagline` = "Where worlds are created." It goes on the new opening in Phase 2.

## Elevator decision
- **Kept, as a minimal depth rail.** It is the thin dot rail on the right edge.
- In Phase 2 it becomes a view onto the single scroll timeline, so a click scrubs the timeline. The floors will be renumbered to the v4 states.
- The bottom status bar and the terminal dock are reduced to subtle, discoverable controls with the new opening.
