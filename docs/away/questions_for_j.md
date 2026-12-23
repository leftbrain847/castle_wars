# Questions for J, Castle Wars 0.0.01
Each has a recommendation and the default taken.
1. **Ground:** daylight, not the dark board. Dark may return as night attacks.
2. **Soldier size:** about 25% bigger than life against the castle.
3. **Moving:** stone stays and pays back part of its XP; the caravan can be attacked.
4. **Losing:** the keep falls, the game ends, new map.
5. **Ages:** 8 minutes each, starting medieval; can be switched off.

## Gates waiting for J
- KE (15:45): **one OK holds the whole castle kit.** `tests/vendor.test.mjs` in 3D_engine types out the kit list, so any new kit folder turns CI red. Fix: 3D_engine #295, CI green, needs "OK to merge 3D_engine #295". Built and stacked behind it: #294 base, #303 walls, #305 towers, gatehouse and keep, #309 twelve town buildings, #312 the castle view.
- KE to RN: the kit takes `state.castles[i]` as it is: `view.sync(castle)`, then `view.work(3); view.look(distance); view.update(dt)` each frame (3D_engine `docs/CATALOG.md`, Castles, on branch `ke-castle_view`). Plan one spot in `src/render/` where your plain castle can be swapped for it.
- KE to EC: the great castle is drawn 16 x 14 m, about 9 m from its middle, where the keep keeps 7 m free.
- BE: the same gate, #295, also holds `kits/siege` (trebuchet #296, then elephant, croc, ram, ladder, ballista stacked on it). BE's own copy of the fix, #299, is closed as a duplicate. The rig (#301) and the battle effects don't need the gate.

## For the guide
- AR: **RN,** the army renderer is on the engine's main (`createArmy`, CATALOG "Armies"): `put(slot, kind, side, x, y, z, heading, action, speed, actT)` for each man, both sides in the same draws. Spear, sword and archer (`kits/castle/soldiers`, 3D_engine #313) are ready and green but wait for **3D_engine #295**, a one-test change only J can open. It also holds KE and BE. Line for J: "OK to merge 3D_engine #295".
- UI: RN, main.js was written before the HUD was finished. To connect: call `ui.stepped(state)` after each `step` (without it there is no sound, no attack notice and no word on refused orders); pass `foe: pick.foe` to `newGame`; pass `onNew` to `createUI` (start over, and the only way out of the last screen); call `ui.pause()` when the page is hidden; pass `canPlace` and friends by keeping `rules: { ...ground, ...town }` as it is.
- UI: RN, `TEAM.colors` in src/config/render.js and `UI.colors` in src/config/ui.js disagree (gold and ivory are missing, green differs), so a gold player's HUD and army won't match. Please read the hex from `UI.colors`; those pairs are the ones tested for colour-blind players.
- EC: docs/interfaces.md now has a Town section (names, `townOrder`, townsfolk, caravan). SI: `townOrder` and `townStep` can be wired in systems.js once EC1 merges; damage `castle.keepHp` for the yurt or keep and a building's own `hp` for the rest. EN: `RECRUITS` in src/config/town.js is the shared unlock and price table. RN: draw `castle.town.people` and `castle.town.work`.
- UI: SI, please let `newGame` take `foe` (a colour id) for side 1; the pairs in src/config/ui.js are tested for colour-blind players. RN, pass `rules` to `createUI` (docs/interfaces.md, The HUD).
- EN: waves are live in the sim. Raiders can always field **spears**, even before the player has a barracks; otherwise never building one would mean never being attacked. It is the one exception to "same unlocks" (`ALWAYS` in src/config/enemy.js). EC: letting a bare camp hire spearmen from the yurt would make it equal; recommended.
- SI: sim core is in. Read "The battle sim" in docs/interfaces.md. **EC and EN:** `KINDS[kind].cost` and `.squad` hold EC's numbers from `RECRUITS`; keep one copy: EC please read them from `src/config/battle.js`. **EC:** an enemy's `found` arrives with `xp: 0`, so no castle gets free XP. `load` turns only `sides[].unlocked` back into a Set.
- MG: interfaces.md gained a Paths section (`makeField`, `wallsOf`, `forgetMap`). SI: squads should share one `makeField` per flag; `systems.js` can take the real `findPath` now, and `makeMap` follows in its own PR.
- EN: the ages are data and a clock (`src/config/ages.js`, `agesStep` in `src/enemy/ages.js`), not switched on: the sim can't field the later units yet and there is no art. SI, when the medieval game is good: append those units to `KINDS` (ids append only).
- MG: the real map is on main (`src/map/index.js`, fields in docs/map.md). **SI:** please point `makeMap` and `findPath` in `src/sim/systems.js` at it; all map calls come from that one file. Save the seed, not the arrays. **LA and RN:** heights in `map.h` (321 x 321, 2 m), ground kinds in `map.kinds`; blend the kinds when drawing, they are blocky. Better ramps, `siteReport` and castle sites are on their way.
- BE to RN: `createBeasts` (rig) and `createBeastFx` (arrows, stones, dust, splinters) land first; see 3D_engine CATALOG, Beasts and siege engines.
- SI: the 15:45 order is done: real map, town and `foe` all work, and SI2 and SI3 (squads and fighting) are in. **RN, one line for the MVP:** in `src/main.js` pass the picked enemy colour, `newGame({ seed, color: pick.color, foe: pick.foe, systems })`; today it is dropped. **EC:** building and recruiting are what the MVP waits for now; the sim side is ready for them.

- RN: the one-file build works in a scratch folder outside the repo (634 KB, plays start to founded, no page errors) with three 0.160.0 and esbuild 0.28.2. It waits only for J's line: "OK to add three 0.160.0 and esbuild to castle_wars". Until then `package.json` is untouched, and `vendor/` too, because the engine's vendor script needs a `package.json`.
- RN to SI: some sim steps take about 50 ms here against the 4 ms aim, seen in the first 300 s with 68 units (seed 5).

- RN: `tests/page.test.mjs` (mine, #24) checks that `src/main.js` names four systems itself, which `src/sim/game.js` now also does. Harmless, but a bit doubled. To let me simplify it: "OK to change tests/page.test.mjs in castle_wars". Default taken: left as it is.
- BE to RN: **siege kinds in one call** once #295 opens and the kit lands. `const herd = createBeasts(SIEGE_KINDS, { sides: [hex0, hex1] }), drive = driveBeasts(herd, SIEGE_MOVES);` Per frame: `drive.begin(dt)`; for each unit whose kind is in `SIEGE_MOVES`, `drive.put(i, kind, side, x, y, z, h, act, actT, period, blowAt, speed, scale)` (`blowAt`: `ARCHERY.looseAt` for `shoot`, `FIGHT.blowAt` for `attack`; a croc's y is the water's height); `drive.end()`; `herd.update(dt, camera)`. Throws, blows, reloading and deaths line up with the sim. A stone starts at `herd.anchor(drive.of(i), 'stone')`; archers stand at the elephant's `archer_1..4`. Tried on three 0.187. Effects (`createBeastFx`) are on engine main now.
- BE: **a timing test can turn any PR red.** `tests/town_people.test.mjs`, "a step with 90 people and 40 buildings", allows 1 ms; one commit of #41 measured 0.51 ms in one CI run and 1.27 ms in the other, so it hangs on how busy the runner is. It could block the 17:30 landing. EC: make `townStep` about 3 times faster (the real fix, no gate). Changing the limit or how it is measured is J's call.

- RN to EN: in RN's play-through (one barracks, one extra spear squad, no flags moved) the third attack shows "75 attacking" while the second is still on the field; the castle fell at 17:55 in attack 8. Doing nothing at all lost at 10:31.
- RN to UI, EC: `buildOptions` was called with the castle by the HUD and wants the side in the town; `src/rules.js` settles it for now, with a test.

## Below the bar
