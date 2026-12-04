# The Venom Lab (VENOMSLAB): handoff

Paste this whole file to the next assistant. It describes where the site stands and the rules that still apply.

## Where things stand

- **Live code:** merged to `main` at `e5842c2`. Pushing to main runs `.github/workflows/cloudflare.yml`, which deploys every site whose files changed.
- **Work branch:** `claude/trusting-brown-xl4dbt`.
- **Brief:** "VENOMSLAB FIX PASS". Phases 1–6 are done, plus a follow-up pass on realism and colour.
- **Last QA run (`scripts/qa-verify.mjs`):**
  - 0 failures.
  - `astro check` shows 0 errors.
  - 6 of 6 unit tests pass.
  - No console or WebGL errors at 390, 768 or 1440.
  - Mobile homepage transfer is 1.60 MB. The limit is 2.0 MB.

| Commit | What |
|---|---|
| 84ea4c7 | Phase 1. The palette is locked to Doc 2 §8's 12 colours. Gold is removed. Oxblood is filled with Ivory text. |
| d11223d | Phase 2. Morph sequence V → trefoil → cell → DNA → spine → tree → ocean → Möbius → singularity. States are numbered 01–09. The depth counter matches. |
| fdec1ca | Phase 3. All cards are 3D curved smoked-glass panels in orbit. Click or tap focuses a card; a second tap or ENTER opens it; Esc, BACK or browser back returns. |
| da0c8f9 | Phases 4–5. Microorganism depth field. Boot is about 2.1s, skippable, and replayable from the footer, the terminal and `?intro=1`. |
| 0d488ff | Phase 6. "The Venom Lab" naming. VENOM'S LAB header. TEMP Subject bio (§8). TEMP inquiry placeholder. |
| 6779fb2 | Anatomical bone spine. DNA assembles from a particle swarm. Scroll-velocity particle streaks. Per-state palette colour grade. |

## How to run

```bash
pnpm install
```

```bash
cd sites/venomslab && pnpm astro check && pnpm build
```

```bash
node --test scripts/sculptures.test.mjs
```

```bash
cd sites/venomslab && timeout 420 node scripts/qa-verify.mjs > qa.json
```

The QA script writes its JSON and then hangs, so keep the timeout. `failures` must be `[]`.

## Architecture (`sites/venomslab/src/scripts/`)

- **`venom-elevator.ts`:** the WebGL world.
  - Scroll drives `morph` (0–5), using the `WORLD_KEYFRAMES` camera path.
  - Handles the glass-card focus and enter flow.
  - Sets the post grade keys (`SHADOW_KEYS`, `HI_KEYS`).
- **`world/dna-navigation.ts`:** the State 04 DNA helix with its 6 navigation modules.
  - Particle swarm assembly comes from `uAssemble` (morph 0.4–0.97), and the swarm disperses into the spine at morph 1.22–1.75.
  - `frameDnaAxis` sets the off-centre framing.
- **`world/spine-tree.ts`:** State 05 spine and State 06 tree.
  - The spine uses `buildVertebra()` and `buildDisc()` with the BONE shader.
  - The tree has bark, a leaf canopy (`leafPalette`), blooms, roots and coral.
- **`world/glass-cards.ts`:** the 3D card rings and focus poses. Cards are drawn to a CanvasTexture.
- **`world/evolution-stream.ts`:** the depth field.
  - Dust, veils and microorganisms coloured by `evoColor(y)`.
  - The scroll "rush" streaks.
- **`world/cinematic-post.ts`:** bloom, lens effects, the membrane transition, and the palette grade (`uShadowKey`, `uHiKey`, `uGreenTame`).
- **`world/sculptures.ts`:** shared shaders (`GLSL_FOG`, `GLSL_SNOISE`), `PALETTE`, `taperedTube`, the trefoil, the cell and the Möbius strip.
- **DOM:**
  - The page is `src/pages/index.astro`. Its DOM cards stay as keyboard and screen-reader proxies and are visually hidden under `html.v-world-3d`.
  - Shared components are in `packages/ui/src/venomslab/`.

## Hard rules (do not break)

**Scope**
- Touch only `sites/venomslab/`, `packages/ui/src/venomslab/` and `packages/tokens/themes/venomslab.css`.
- Never modify or deploy `sites/be-unconventional-hq/`. It has its own repo, and the copy here is outdated.

**Palette**
- Only these 12 colours: `#090E0C #071C15 #075C42 #008F65 #45D6A0 #35D9E8 #8B5CF6 #D54BEB #FF5470 #E5E1D6 #CDC8B8 #652B35`.
- Fluorescents (cyan, ultraviolet, orchid, coral) appear only in 3D shaders. The UI stays restrained.
- Never use teal or `#2EC4B6`. No neon cyberpunk, no excessive glitch, no full-screen flashing.

**Three.js**
- Custom ShaderMaterials only, and no PointLights.
- Don't use `vNormal` with flatShading in `onBeforeCompile`.
- Cull by camera Y, and push every geometry and material to `disposables`.

**Content**
- No invented copy, prices, dates, artwork or bio. TEMP stays TEMP.
- The §8 bio is Andrew's draft, not Venom's words.
- Keep the `SPECIMEN_00x` labels and the 6 categories in order.
- The hero copy is verbatim.
- Keep the terminal (8 commands) and the 3 intro-replay triggers.

**Identity**
- The site is called The Venom Lab. The header reads VENOM'S LAB.
- The domain thevenomlab.com is already bought. Don't change it.

**Bans**
- No checkout, no domain purchase, no contacting Venom, no Marvel Venom imagery.

**Deploy**
- A push to main redeploys every site whose files changed. A change under `packages/ui` also redeploys the sites that depend on it.
- Check with `node scripts/cloudflare.mjs changed <base> <head>`, and make sure it never includes `be-unconventional-hq`.

## Known gaps / next ideas

- **Existing placeholder copy:** some TEMP lines in the content files still use em dashes, such as "Temporary placeholder — replace with Venom's work." They were left alone because the copy isn't approved yet.
- **Reduced motion:** the reduced-motion fallback shows the flat DOM cards. That is intentional, since the static version has no 3D.
- **Spine overlap on phones:** on 390px the spine overlaps the Lab Notes heading a little.
- **Möbius strip:** at some angles it still reads as a ring.
- **Real content:** replace the TEMP art and the TEMP bio when Venom approves them.
- **Branch name:** the brief names a `feat/venomslab-preview-dec01` branch. The work was done on `claude/trusting-brown-xl4dbt` instead.
