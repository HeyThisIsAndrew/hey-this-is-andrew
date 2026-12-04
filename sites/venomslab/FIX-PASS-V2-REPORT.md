# VENOMSLAB Fix Pass v2: Report

Branch: `feat/venomslab-preview-dec01` (fast-forwarded from `claude/trusting-brown-xl4dbt`). Not merged to main. Not deployed.

## Phase commits
| Phase | Commit | Scope |
|---|---|---|
| P1 Palette | 6dad937 | Antique Gold #B39A70 reinstated for coordinates, specimen seals and discoveries. Audit in `PALETTE-AUDIT-V2.md`. |
| P2 One-pager | e1d0883 | Views switch in place, hash deep links, legacy URLs redirect, record docs lazy-loaded from `/view-library/`, elevator labels carry states 01–09, Lab Note paper translucent. |
| P3–P4 Holograms + particles | 73dc846 | Hologram card shader, specimen halos, theory threads, hero field and V halo, particle FX pool, water impact ring, foam and capped caustic flash. |

## §12 checklist (QA run 16, `scripts/qa-verify.mjs`, 0 failures)
- Routes at 390 / 430 / 768 / 1440: 0 overflow, 0 broken images, 0 console errors, 0 failed requests.
- One-pager:
  - All 14 legacy URLs redirect to their views.
  - Header INDEX clicks open views in place.
  - **0 document loads** and no subpage links.
  - Esc returns to the axis.
- Mobile home transfer: **1.65 MB**, under the 2.0 MB cap (document 84 KB, script 954 KB, image 347 KB, CSS 114 KB, fonts 148 KB).
- Reduced motion:
  - The 3D world and the intro are disabled.
  - The 6 static links are present.
  - Cards are static translucent panels (`rgba(9,14,12,0.58)`, ivory text).
- Boot intro: 1.7 s reveal plus 420 ms parting, about 2.1 s in total. Skip takes under 0.9 s. Replay works from 3 triggers.
- Terminal: 8 commands, plus the `/terminal/` page.
- Hero copy is verbatim, TEMP badges are present, and the 6 categories are in order.
- Theory card collisions: 0. Morph accuracy is within 0.12 of each state target.
- Depth counter is monotonic (000m to -500m, 00/64 to 64/64). States read 01 to 09.
- TEMP bio contains no em dashes and is labelled TEMP DRAFT, never as Venom's words. The TEMP inquiry placeholder is present.

## Notes and limits
- **Pass 7 local work:** the uncommitted Pass 7 work on your machine is not visible to this cloud session, so it was not touched. Rebase or merge it onto this branch locally. The conflict surface is `index.astro`, `venom-elevator.ts` and `glass-cards.ts`.
- **Refraction:** true screen-space refraction behind the cards is approximated with translucency, rim light and the RGB split while cards move. Real refraction would need an extra render pass, which exceeds the mobile budget.
- **Fixed in the QA harness:** the per-route console error came from the harness itself. Its init script read `sessionStorage` on `about:blank`. It is now guarded.
- **Deploy:** not done. The Cloudflare credential and the environment switch were declined earlier, so this session cannot deploy. §12 passes, so the branch is ready to deploy from your machine.
