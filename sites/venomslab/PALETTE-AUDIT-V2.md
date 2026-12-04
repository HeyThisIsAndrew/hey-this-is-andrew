# Palette audit: Fix Pass v2, Phase 1 (§7)

The approved palette is Doc 2 §8's 12 colours plus Antique Gold `#B39A70`, which v2 §7 reinstates.

## Method

I scanned every hex value, every `0x` literal and every `rgb()`/`rgba()` value in three places: `sites/venomslab/src`, `packages/ui/src/venomslab` and `packages/tokens/themes/venomslab.css`.

## What was wrong before v1, and is already fixed (commit 84ea4c7)

| Surface | Problem | Fix |
|---|---|---|
| Tokens | Off-palette greys, a teal close to `#2EC4B6`, and gold used as a general accent. | Locked to the 12 Doc 2 §8 tokens. |
| 3D world | Emerald was used on almost every surface ("way too green"). | Per-state grade (`uShadowKey`/`uHiKey`), green tame 0.4, cyan/UV/orchid/coral distributed by depth (`evoColor`), multicolour leaves, a violet nerve, and a neon-glass spine. |
| Oxblood UI | Oxblood was used as text on dark backgrounds, which was hard to read. | Oxblood is now a fill with Ivory text. |

## Results of the v2 scan, before this phase's changes

- **Colours found:** every value used is one of the 12 tokens.
  - The most common are `#E5E1D6` (129), `#45D6A0` (82), `#CDC8B8` (55) and `#090E0C` (37).
- **Teal:** no `#2EC4B6` and no other teal anywhere.
- **Pure white:** used in two places, both as masks, never as a visible colour.
  - `0xffffff` is the rung material base colour in `dna-navigation.ts`. Per-instance colours are multiplied into it.
  - The `rgba(255,255,255,a)` stops in `venom-elevator.ts:278` belong to the alpha mask of a sprite texture, and that texture is always tinted by a palette colour.
- **Fluorescents:** cyan, UV, orchid and coral appear only in shaders, the 3D world and the post grade, never as flat UI fills.
- **Gap:** Antique Gold had no token, no 3D constant and no use. The QA list stopped at 12 colours.

## Changes in this phase

| Token or surface | Change |
|---|---|
| `--venom-antique-gold: #B39A70` | Added to `themes/venomslab.css`, with its role documented. |
| `PALETTE.gold` in `world/sculptures.ts` | Added for 3D discoveries (hologram discovery marks and specimen seal glints, added in Phases 3–4). |
| Hero live coordinates (`.v-scope-coords`) | Ivory changed to Antique Gold. |
| `LabGridFrame` coordinates bar (`.v-frame-coords`) | Antique Gold. |
| `LabLabel` `SPECIMEN_00x` codes | Shown as an Antique Gold seal. On Ivory labels the code stays Imperial Emerald, for contrast. |
| Static V seal (`.v-still-seal`, shown with reduced motion or no WebGL) | The middle gradient stop changed from Imperial Emerald to Antique Gold. |
| QA `EXPECTED_PALETTE_HEXES` | Now 13 values, including `#B39A70`. |

Contrast: `#B39A70` on Carbon Black `#090E0C` is about 7.2:1, which passes WCAG AA for small text.
