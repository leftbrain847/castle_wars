# Queue, Castle Wars 0.0.01 (2026-12-23)
**Done by 20:30 (counted from PRs by the guide):** AR1 to AR5; LA1 to LA4, moats of LA5; KE1 to KE5; BE1 to BE5; SI1 to SI5; MG1 to MG5; EC1 to EC5; EN1 to EN4; RN1 to RN5 and RN7; RN6 landed at 17:09 and 19:36, final in review; UI1 to UI5. Left: EN5, the ages, beyond data.

Work your lane top to bottom. **First playable on main by 20:00; the day snapshot merged by 22:00** (hard deadline midnight ET). Land a plain working version first, then make it beautiful.

## AR: armies (3D_engine) · files `src/army*.js`, `kits/castle/soldiers/`
- [ ] AR1 An army renderer: hundreds of figures from few draws. Engine bodies and motions baked to compact animation data, instanced, one paint colour per side, near / middle / far levels (aim about 1,500 / 400 / 80 triangles). Budget in config with a test.
- [ ] AR2 Spear, sword and shield, bow: hold, march, run, attack, shoot, hit, fall. Poses in docs/look/mock/army.js are a start.
- [ ] AR3 Townsfolk: walk, carry, hammer, idle, cheer. AR4 Cavalry on the engine's detailed horse. AR5 Captain and banner carrier.
## LA: land and water (3D_engine) · files `src/land*.js`, `src/shore_water.js`, `src/toy_trees.js`
- [ ] LA1 Terrain from a height grid: chunks with levels of detail, ground kinds blended by slope and height, cliffs that look like rock. LA2 Lakes, rivers and a ring moat of any shape, with shallows and foam.
- [ ] LA3 Trees that fade near units and the player's focus. LA4 Dunes, rocks, reeds, paths worn where people walk. LA5 Changing ground at runtime (dig a moat, level a site).
## KE: castle kit (3D_engine) · files `kits/castle/` except `soldiers/`
- [ ] KE1 Walls along any ring, corners, gates, for stakes, palisade and stone; each piece has build progress and damage states. KE2 Yurt, tents, houses, well, market, barracks, archery range, stables, workshop, granary.
- [ ] KE3 Towers, gatehouse with drawbridge, keep. KE4 Great castle, banners. KE5 Packed carts for a moving town. Muted team tones from one palette function.
## BE: beasts and siege (3D_engine) · files `kits/siege/`, `src/beast*.js`
- [ ] BE1 Trebuchet that loads and throws. BE2 War elephant with a tower: walk, charge, fall. BE3 Croc: swim, lunge. BE4 Ram, ladders, ballista. BE5 Stones, arrows, dust, splinters, smoke as shared effects.
## SI: battle rules (castle_wars) · files `src/sim/`, `src/config/battle.js`
- [ ] SI1 State, step, save and load, deterministic. Land this first: others build on it. SI2 Squads, flags, formations. SI3 Fighting: reach, height bonus, walls, shots, morale, death, XP. SI4 Siege, moat, crocs, cavalry, elephants. SI5 A headless match runner with balance reports; 400 units a step under 4 ms here.
## MG: maps (castle_wars) · files `src/map/`, `src/config/map.js`
- [ ] MG1 `makeMap(seed)`: plateaus, hills, dunes, light forest, lakes, always playable. MG2 `siteReport`: height, water, room, ways in; the best spots are small. MG3 Paths over ground and round walls. MG4 Enemy castle sites. MG5 A test over 500 seeds and a sheet of map pictures.
## EC: town and economy (castle_wars) · files `src/town/`, `src/config/town.js`
- [ ] EC1 Build list, costs, townsfolk doing the work. EC2 Population and crowding. EC3 Expand a ring. EC4 Move the castle by caravan. EC5 Town problems, one at a time.
## EN: enemies (castle_wars) · files `src/enemy/`, `src/config/enemy.js`, later `src/config/ages.js`
- [ ] EN1 Waves bought from a purse, small to large. EN2 Enemy castles that grow, raid and fall for a jackpot. EN3 Same unlocks as the player, tested. EN4 Bots that play the player's side, to find dull or impossible starts.
- [ ] EN5 Free time: the ages (docs/spec.md), data and rules only.
## RN: the game on screen (castle_wars) · files `src/render/`, `src/main.js`, `scripts/build.mjs`, `package.json`, `vendor/`
- [ ] RN1 Page, build and engine copy, as Undercover does (one-file and split builds). RN2 Draw the state with plain shapes, then swap in each engine piece as it lands. RN3 Camera: pan, pinch, turn. RN4 Title screen and start-up. RN5 Light, shadows, contact shadow, dust.
- [ ] RN6 **Land the day:** `node scripts/snapshot.mjs <page> --public`, independent review, merged by 22:00, then index_engine's `check_day.py` says OK. RN7 A play-through script.
## UI: hands and HUD (castle_wars) · files `src/ui/`, `src/config/ui.js`
- [ ] UI1 Colour pick, then choose-your-ground with the site report. UI2 Tap a squad, plant a flag. UI3 Build sheet, XP, next attack. UI4 Crowding, expand and move. UI5 Town problems, minimap, pause, saves, sound made in code.

## When your lane is done
Take the next unticked item from the lane with the most left, after writing it in the guide's section of questions_for_j.md and seeing an order. Otherwise polish your lowest-scored item.
