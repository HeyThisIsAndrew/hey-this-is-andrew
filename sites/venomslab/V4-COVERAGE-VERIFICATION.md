# VENOMSLAB v4: Phase 0 coverage-table verification

Checked: every row of Appendix A in the v4 consolidated prompt (2026-12-06) against Venom's verbatim Dec 4 Discord transcript (12:46 PM to 5:46 PM) and the screen recording `ScreenRecording_12-04-2026_14-51-57_1.mov`.

Not checkable here:
- **The 11 reference images.** The image files themselves were not available to this session, so the image rows are checked against the transcript's written descriptions only.
- **Pre-Dec-4 rows (33 to 41).** These come from sources outside this transcript (the Dec 1 form briefs, the Dec 3 review and the Dec 6 code audit). They are carried over unverified.

No code was written in this phase.

## Result

| Rows | Verdict |
|---|---|
| 1, 3, 5, 6, 7, 10, 12, 16, 18, 19, 20, 21, 22, 23, 24, 26, 27, 28, 30 | Match the transcript. No change. |
| 2, 4, 8, 11, 13, 14, 15, 17, 25, 29, 31, 32 | Corrected or completed below. |
| 9, 11, 19, 20, 22, 29, 30 | Image-dependent. Verified against the written descriptions only; the images are still needed before building those sections. |
| 33–41 | Outside this transcript. Carried over unverified. |
| 42 | Extended with conflicts (f) to (j) below. |

## Corrected rows

| # | Correction | Transcript evidence |
|---|---|---|
| 2 | **Add the explicit reference.** She named Active Theory's opening as *the* primary visual reference for the new opening, specifically "the organic, leaf-like structures, the complex geometry, the depth and how the environment moves". **Add the reuse clause.** The old experimental shapes are not simply deleted: "Those ideas can be incorporated elsewhere or used in smaller animations." So the trefoil, cell and Möbius leave the opening, but may be reused as small animations elsewhere. | 12:47 PM, second message |
| 4 | **Add the reference.** The planetary idea comes from Active Theory's opening "almost resembl[ing] the Earth or a living planet". | 12:47 PM, fourth message |
| 8 | **Add the reference.** Active Theory is her colour reference: "the way its colors appear to shift across the geometry and how different areas become illuminated". | 12:48 PM |
| 11 | **IMG_1350 attachment ID mismatch.** Appendix B lists `1578516001400201236`; the transcript lists `1447616001400201236`. IMG_1351 and IMG_1352 have the same `1578…`/`1447…` mismatch. Check before retrieving the files. | Transcript, Image 3 to 5 headers |
| 13 | **Add the reference.** The hover direction comes from Active Theory's navigation feeling "computational, with glitching, text changing, distorted typography". | 12:49 PM, hover message |
| 14 | **The code fragments are examples, not a mandate.** She wrote "For example:". §7D says "Use her example fragments, exactly"; it should read "use these as the model". Adapting the module name per category is our interpretation, not her words. (Her message also repeats its first sentence. That is a paste duplicate, not a second ask.) | 12:49 PM, click message |
| 15 | **Header conflict (missed by v4).** She wants "The branding should read THE VENOM LAB". §14 still says "Header reads VENOM'S LAB", which contradicts her. Per the authority order her message wins, so the header becomes THE VENOM LAB. See conflict (g). | 12:49 PM, interface message |
| 17 | **Superseded in part by row 29.** At 12:50 she had the camera descending through the roots into the ocean. At 1:03 she inserted the mountain *between* botanical and ocean, and her storyboard says "The camera travels upward through its branches" → summit → descent along meltwater → ocean. §10A still says "camera descends through roots; roots become coral", which contradicts the mountain chapter. See conflict (f). | 12:50 PM vs 1:03 PM and IMG_1358 |
| 25 | **Recording, re-checked here** (4 attached copies, byte-identical, 9.66 s, 720×852). The grid is a **square field turned 45° (a diamond)**, seen from high above and in front. The wave is **concentric ripples radiating from the centre**, not one crest crossing from the right. Both sliders move across the clip: "Wave progression" sweeps left and right, and "Displacement intensity" moves between centre and right. "Facing more upright" therefore means tilting the grid's plane toward the viewer, so it reads as a standing surface rather than a floor seen from above. | Frames sampled at 1 fps from the recording |
| 29 | **Add the storyboard camera path** as binding detail: up through the branches (01), crystallize into the summit with the husky (02), descend following meltwater (03), submerge (04), particles become stars and a galaxy (05). | IMG_1358/1359 descriptions |
| 31 | **"The cool motor in between" is an interpretation.** It is caption text on a Dec 2 screenshot she re-sent, not a Dec 4 message. Her Dec 4 words are only "This part. The ripple effect with 'the lab'". The "motor" most plausibly means Active Theory's engineered mechanical piece between its natural scenes (the honeycomb machine in the image). That supports §7B's central drive as much as §11's grid. Treat "the grid is where the world becomes the Lab" as our framing, not her ask. | 12:46 to 12:47 PM, IMG_1348 |
| 32 | **"how's dis" / "?" is a question to Andrew** about the mountain idea, still unanswered in the DM. Nothing to build; Andrew may want to reply to her. We do not contact her. | 1:04 PM |

## Conflicts to add to row 42

- **(f) Tree to ocean path.** Roots-descend-into-ocean (12:50 PM) vs the inserted mountain (1:03 PM). **Proposed:** follow the storyboard. The camera rises through the canopy, the branches crystallize into the summit, it descends with the meltwater, then submerges. The roots-to-coral idea moves to the ocean floor on arrival, so it is kept rather than lost.
- **(g) Header text.** §14 "VENOM'S LAB" vs her "THE VENOM LAB". **Proposed:** THE VENOM LAB, per the authority order.
- **(h) Bottom of the page.** The galaxy aligns into DNA "as the visitor reaches the bottom", and the wave grid also sits "near the bottom … instead of a conventional footer". **Proposed:** galaxy → DNA alignment as the end of the journey, then the wave grid as the final section, replacing the conventional footer. The footer's links (REPLAY ENTRANCE, PAUSE MOTION, socials) live inside or beneath the grid.
- **(i) Retained colours.** Her new palette has 9 swatches. Oxblood, Antique Gold, Laboratory Ivory and Archival Paper are kept by the prompt, not by her Dec 4 image. Only red is flagged in v4 (§5C). **Proposed:** keep all four in their narrow roles (text, seals, anomalies), and flag them for Andrew to confirm alongside the red question.
- **(j) Old hero copy.** She did not ask to remove "Experiment in Progress / Subject: Perception …". Retiring it follows from rebuilding the opening and her new tagline, but it is an inference. **Proposed:** retire it from the opening and flag it, as the prompt already does for the V mark.

## Blockers and honest feasibility notes

1. **Reference images.** Before the opening, the navigation glass, the creatures and the mountain are built, the 11 image files should be attached to the session. Building from written descriptions alone is how the last rounds drifted.
2. **Pass 7 local work.** It is uncommitted on your Mac and invisible to this cloud session, so it can't be preserved from here. Commit and push it (to any branch) before Phase 2, or it will conflict with the rebuild in `venom-elevator.ts` and `index.astro`.
3. **Creatures** (husky, shark, axolotl, whale, fish, astronaut, UFO, cow). These need real 3D models. Blender isn't available in this environment, and convincing animals shouldn't be faked procedurally. Options: you or an artist supply rigged GLB files; licensed or free CC0 models; or procedural stand-ins clearly marked TEMP. This needs your decision before Phase 4.
4. **Mobile budget.** The models must be compressed (meshopt/Draco, KTX2 textures) and lazy-loaded as each chapter approaches. Otherwise the 2.0 MB mobile first-load cap cannot hold.
5. **Scale.** Priority 1 alone (organism, DNA, spine and the unified reversible timeline) is a large rebuild of the opening third of `venom-elevator.ts`. It should ship to the preview on its own for her review before Priority 2 starts, as she asked ("I would rather approach it in stages").
6. **Main already serves the Dec 4 build** (deployed at your request). Per v4, the rebuild stays on `feat/venomslab-preview-dec01` and previews only; production is not touched until you say so.
