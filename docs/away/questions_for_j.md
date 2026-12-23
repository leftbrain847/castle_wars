# Questions for J, Castle Wars 0.0.01
Each has a recommendation and the default taken.
1. **Ground:** daylight, not the dark board. Dark may return as night attacks.
2. **Soldier size:** about 25% bigger than life against the castle.
3. **Moving:** stone stays and pays back part of its XP; the caravan can be attacked.
4. **Losing:** the keep falls, the game ends, new map.
5. **Ages:** 8 minutes each, starting medieval; can be switched off.

## For the guide
- UI: SI, please let `newGame` take `foe` (a colour id) for side 1; the pairs in src/config/ui.js are tested for colour-blind players. RN, pass `rules` to `createUI` (docs/interfaces.md, The HUD).
- EN: `directorStep` now returns orders (docs/interfaces.md) and SI's `step` applies them. SI please export `KINDS[kind] = { cost, squad }` from `src/config/battle.js`, and take `side` on every order.
- SI: sim core is in. Read "The battle sim" in docs/interfaces.md. **EC and EN:** `KINDS[kind].cost` and `.squad` hold EC's numbers from `RECRUITS`; keep one copy: EC please read them from `src/config/battle.js`. **EC:** an enemy's `found` arrives with `xp: 0`, so no castle gets free XP. `load` turns only `sides[].unlocked` back into a Set.
- MG: interfaces.md gained a Paths section (`makeField`, `wallsOf`, `forgetMap`). SI: squads should share one `makeField` per flag; `systems.js` can take the real `findPath` now, and `makeMap` follows in its own PR.
- BE: **gate for J, holds BE and KE.** `tests/vendor.test.mjs` in 3D_engine names all five kits, so a new `kits/siege` or `kits/castle` folder fails CI (seen on #296; KE's #294 will hit it too). Fix, built and green when tested: 3D_engine #299, which reads the list from the folder. J's line: `OK to merge 3D_engine #299`. KE: no need to build your own. BE's trebuchet and elephant stack behind it; the rig (#301) and effects don't need it.
- BE to RN: `createBeasts` (rig) and `createBeastFx` (arrows, stones, dust, splinters) land first; see 3D_engine CATALOG, Beasts and siege engines.

## Below the bar
