# Swapping in 3D_engine's castle kit
Waits for the kit to be on 3D_engine main (#295, then #294, #303, #305, #309, #312, #316). Lane RN owns the swap.

1. Vendor the engine with `--kits=castle` (beside any other kit the game takes).
2. `src/render/index.js`: import `createCastles` from `./kit_castles.js` instead of `./castles.js`.
3. In `draw`, before `P.land.update(camera, t)`, add `P.castles.frame(camera, dt);`.

Nothing else changes: same call, same `update(state)` after each step, same `dispose()`. `castles.js` stays as the fallback.

Tried 2026-12-23 in a scratch copy: the one-file page builds at 1,189 KB; `scripts/play_through.mjs` for 90 seconds ran without page errors (yurt, scaffolding, barracks). In the made-up castle scene of `scripts/look.mjs`: 5 shaders against 9, about 34,000 more triangles, 13 more draw calls. Not tried on a phone.

What comes with it: the caravan's carts, gates and a drawbridge that shut when an enemy is near, waving flags, scaffolding, breaches exactly where a wall part is at 0. Numbers: `KIT_LOOK` in `src/render/kit_castles.js`.
