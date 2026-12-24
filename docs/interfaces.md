# How the pieces fit (read before writing code)
Metres, seconds, radians. x east, z south, y up. Heading 0 looks along +z. **The sim is pure JavaScript**: no three.js, no DOM, no `Math.random` or `Date` (use `rng` from the state). Same seed and orders, same result. The sim runs at 10 steps a second; drawing blends between steps.

## State: `src/sim/state.js` (lane SI owns it; others add fields under their own key)
```js
state = {
  v: 1, seed, t, rng, status: 'site' | 'play' | 'won' | 'lost',
  map,                         // from makeMap(seed)
  sides: [{ id: 0, color, xp, isPlayer, unlocked: Set, castleId }],
  castles: [{ id, side, x, z, stage, rings: [{ r, wall: 'none'|'stakes'|'palisade'|'stone', gates: [angle], hp }], moat, crocs, keepHp, buildings: [{ id, kind, x, z, ry, done: 0..1, hp }], town: {} }],
  units: { n, x, z, y, h, speed, kind, side, squad, hp, act, actT, target }, // typed arrays, fixed cap, no per-step allocation
  squads: [{ id, side, kind, flag: { x, z } | null, order: 'hold'|'march'|'attack'|'fall_back', broken }],
  shots: { ... },              // typed arrays: arrows, stones
  director: {}, problems: [], caravan: null, clock: { age: 0, nextAt },
  events: [],                  // this step's happenings, for sound, dust and the HUD: { type, x, z, ... }
}
```
## Calls
| File | Lane | Exports |
|---|---|---|
| `src/sim/game.js` | SI | `newGame({ seed, color, foe, systems? })`, `step(state, dt, orders)`, `save(state)`, `load(json)`; helpers in `state.js` |
| `src/sim/battle.js` | SI | squads, targeting, damage, morale |
| `src/map/index.js` | MG | `makeMap(seed) -> { size, cell, h: Float32Array, water, forest, kinds, sites, height(x,z), slope(x,z), isWater(x,z) }`, `siteReport(map, x, z)`, `findPath(map, a, b, blocks)` |
| `src/town/index.js` | EC | `buildOptions(state)`, `townStep(state, dt)`, `crowding(castle)`, `expand`, `move`, problems |
| `src/enemy/index.js` | EN | `directorInit(state)` (adds the enemy sides), `directorStep(state, dt) -> orders[]` |
| `src/render/*`, `src/main.js`, `scripts/build.mjs` | RN | draws the state; owns the page |
| `src/ui/*` | UI | reads the state, returns orders |

## Town (lane EC): what others read
`townOrder(state, order, sideId = 0)` runs `found`, `build`, `cancel`, `recruit`, `expand`, `move`, `solve` and always answers `{ ok, reason? }`. SI calls it for every order of those types; EN calls it for enemy castles, which play by the same table. All names, costs and needs: `src/config/town.js`.
- **Recruits** (`RECRUITS`): `spear`, `sword`, `archer`, `cavalry`, `trebuchet`, `elephant`. A good `recruit` has already charged the XP and answers `{ ok, kind, count, x, z }`; SI makes the squad there. Finished buildings fill `side.unlocked` with these names.
- **Later ages** (`LATER_RECRUITS`): `handgunner` (trained at the archery range) and `cannon` (workshop). They show only once `state.clock.age` has reached their age and `KINDS` has the kind, so nothing changes while the ages are off. The age clock puts the names on every side's `unlocked`; the town never adds or removes them. Ask `recruitSpec(state, kind)` for any kind's price, squad and trainer.
- **Townsfolk** are `castle.town.people`: `{ id, x, z, h, speed, act, actT }`, `act` is `idle | walk | carry | hammer | cheer`. They are not in `units`.
- **Walls going up:** `castle.town.work` holds `{ kind: 'wall', ring, to, done }`; the ring keeps its old wall until `done` reaches 1. Moat, crocs and great castle use the same list. `castle.moat` is 0..1.
- `castle.keepHp` (of `keepMax`) is the yurt's or keep's hit points: take damage off it, and the town copies it to that building. Every other building: take it off its own `hp`; at 0 the town clears it away.
- `crowding(castle)` -> `{ people, homes, level, mood: 'roomy'|'busy'|'crowded'|'full', buildSpeed, problemRate, canRecruit, suggest: ['expand', 'move'] }`; `level` 1 is full.
- **Caravan:** `state.caravan = { castle, phase: 'pack'|'walk'|'unpack', x, z, h, toX, toZ, carts: [{ kind, x, z, h, hp }] }`; hit a cart with `hurtCaravan(state, i, damage)`.
- `build` with `placed: false` lets the town pick the spot; `castle.stage` is one of `STAGES`.

**Orders** (UI to sim, plain objects): `{ type: 'found', x, z }`, `flag { squad, x, z }`, `build { castle, kind, x, z }`, `recruit { kind }`, `expand { castle, r }`, `move { castle, x, z }`, `solve { problem }`.

**Enemies use the same orders as the player**, so one set of checks and one price list covers everyone. An order may carry `side` (missing means 0, the player). `step` runs `directorStep` once a step and applies what it returns exactly like the player's orders: same unlock check, same price taken from `sides[side].xp`, refused if it can't be paid.
- `recruit { side, kind, x, z }`: one squad. `x, z` is where it musters; only sides other than 0 may give it (attackers walk in from the map's edge). The squad joins `state.squads` in the same step.
- `flag { side, squad, x, z, order }`: `order` is optional: `march`, `attack` (default for enemies) or `fall_back`.
- `found`, `build`, `expand` with `side` make and grow an enemy castle.
- Prices and squad sizes are read from `src/config/battle.js`: `KINDS[kind] = { cost, squad, ... }`. The director never adds units itself and never lowers a price.

Until another lane's piece lands, write a tiny stub in your own tests. Changing this file: small PR, tell the guide.

## The battle sim (lane SI): what others read
- **The page imports `newGame`, `load`, `step` and `save` from `src/sim/game.js`**: the real game with every lane connected. `src/sim/index.js` alone is the bare sim on a stand-in map with no town, for small tests; pass a piece with `newGame({ systems: { ... } })`. To connect a lane, change its line in `game.js`, not in `systems.js`.
- **Step order:** player orders, battle, `townStep`, `directorStep` and its orders, the fallen, win or lose. `state.events` holds only this step's events.
- **A refused order never throws.** It becomes the event `{ type: 'refused', order, why }`. Every `why` from the town passes through unchanged.
- **Units** never change index while alive, so drawing can blend by index. `kind` 0 is an empty slot; `n` is the high-water mark. Kinds: `KINDS`, `KIND_BY_ID` in `src/config/battle.js`. A fallen unit has `hp` 0 and `act` fall for `CORPSE_S`, then its slot is freed.
- **Draw a unit from `act` and `actT`** (seconds since the act began). `ACT` in `src/sim/state.js`: idle, walk, run, attack, shoot, hit, fall, climb, cheer, work, load.
- **Shots:** `kind` 0 empty, 1 arrow, 2 stone, 3 bolt, with position and velocity.
- **Squads:** also `x, z, h` (where the squad is), `kind` (number), `n` (alive), `morale` 0..1. `order: 'hold'` with a flag means it has arrived.
- **Rings** gain `segs`, hit points of 24 equal parts (part 0 starts at +z and they run toward +x). A part at 0 is a hole. `ring.hp` stays their sum.
- **Battle events:** `clash`, `arrow_loose`, `arrow_hit`, `arrow_miss`, `wall_hit`, `breach`, `keep_hit`, `building_hit`, `building_down`, `death { kind, side, by }`, `xp`, `broken`, `rallied`. The noisy ones are limited per step.
- **Siege and beasts:** a trebuchet's `act` is `load`, then `shoot`. Events: `stone_throw`, `stone_land { r }`, `charge`, `trample { panic? }`.
- **Moat:** a finished one (`castle.moat` 1) lies outside the outer ring; `moatOf(castle)` in `src/sim/moat.js` gives `{ r, width, inner, outer }` or null, `isWet(state, castle)` says whether it holds water. `castle.bridge` is 0 up to 1 down: it goes up when enemies are close and none of your own are at the gate. Attackers fill one place in time: event `moat_filled`. Crocs are units of kind `croc` that swim in it. Foot on a ladder have `act` climb.
- **Damage:** `damageHeart(state, castle, dmg)` and `damageBuilding(state, castle, building, dmg)` in `src/sim/walls.js`. A ring made without `segs` gets them on the next step; raising `ring.hp` mends the worst parts first.
- **Making things:** `addSquad(state, { side, kind, x, z, h, count })`, `addUnit`, `emit(state, type, x, z, extra)`. Chance: `state.rng()`, `.range(a, b)`, `.int(n)`.
- **Recruiting:** the town answers `{ ok, kind, count, x, z }` and the sim makes the squad. A side with no castle gives `x, z` and pays `KINDS[kind].cost` if the kind is in its `unlocked`.
- **Only JSON-safe fields** in your own keys (no Sets, Maps or typed arrays): they are saved as they are.

## The HUD (lane UI) and what it reads
`src/ui/index.js` exports `createUI({ root, view, rules, onNew })`. `onNew()` is called when the player starts over (from pause, or after losing): clear the save, then `ui.choose()` again. Left out, the page reloads. If `stepped` is never called, `update` listens for events itself. It is plain DOM over the canvas; RN owns the canvas, the camera and the frame loop. It never changes the state: it only returns orders.

| RN calls | When |
|---|---|
| `ui.choose({ saved }) -> Promise<{ color, foe, seed } \| { load: json }>` | after "Tap to start": the colour pick, or carry on |
| `ui.update(state, dt)` | every drawn frame, real seconds |
| `ui.stepped(state)` | after every sim step, so no event is missed |
| `ui.pause()` | the page was hidden: opens the pause screen |
| `ui.takeOrders() -> orders[]` | before each sim step; empties the list |
| `ui.rate` | 0 paused, 1, 2: sim steps to run per step due |
| `ui.tap({ x, z, clientX, clientY })` | a tap on the ground (not a drag, pinch or turn) |
| `ui.marks` | read each frame: what to draw on the ground (below) |

`view` (RN supplies): `project(x, y, z) -> { x, y, visible }` in CSS pixels, `lookAt(x, z, { r }?)` (with `r`, also pull back until a circle of `r` metres fits), `focus() -> { x, z, r }` (what the camera is over, for the minimap), `yaw` (the heading the camera looks along). A `found` order without `gateAngle` gets one from the page, so the gate faces the player.

`rules` (RN passes them in): the read-only questions the HUD may ask, by name: `{ siteReport, ...town exports, save }`, that is MG's `siteReport`, everything `src/town/index.js` exports, and SI's `save`. One that is missing just hides what needs it.

Colours are ids from `UI.colors` in `src/config/ui.js` (`colorById(id).hex` in `src/ui/palette.js`). `newGame({ seed, color, foe })` should give side 1 the `foe` colour: each pair is tested to stay apart for colour-blind players.

For a saved game, call `ui.choose({ saved: what && { json, what } })` with `what = describeSave(json)`, also exported here; it is null for a save not worth carrying on.

Try the HUD alone: serve the repo root and open `tests/ui_demo/index.html`.

`ui.marks = { selected: squadId | -1, all: bool (every squad is selected), site: { x, z, ok } | null, ghost: { kind, x, z, ok } | null, ring: { x, z, r, ok } | null }`. The HUD draws its own simple pins for all of these, so RN can add the 3D versions later.

**Fields the HUD shows.** Extra fields are welcome; a missing one is simply not shown.
- `siteReport(map, x, z) -> { ok, why, score: 0..1, height, water, room, forest: 0..1, ways }`: `height` metres above the land around it, `water` metres to the nearest water, `room` square metres of flat ground, `ways` how many ways in, `why` a few plain words when `ok` is false.
- `buildOptions(state) -> [{ kind, name, what, cost, group: 'town' | 'walls' | 'army', ok, why }]`. The HUD calls EC's `buildOptions(state)`, whose list already holds the army rows: the HUD needs `kind`, `name`, `cost`, `ok`, `reason` and `spot` (`src/ui/build_logic.js` reads them). A row with a `spot` is placed by tapping, checked with `canPlace(state, castle, kind, x, z) -> { ok, reason }`, starting from `suggestSpot(state, castle, kind) -> { x, z }`.
- **Ages.** `rules.ages = { on: boolean }` (EN sets it, `src/rules.js` passes it on) is the master switch: while it is false or missing the HUD shows nothing about ages. When true, the colour screen offers the choice and `ui.choose()` also returns `ages: true | false`; RN passes it to `newGame({ ages })`, which keeps `state.settings = { ages: { on } }`. The card under the small map reads `state.clock = { age, nextAt }` and `ageProgress(state)`; `age_opened` gives the notice and its sound.
- `armySize(state, castle) -> { squads, limit }` (the town's): the Army tab shows "4 of 12 squads". Refuse one too many with `army_full`, which already has words.
- `crowding(castle) -> { people, homes, level }`: `level` 1 is full.
- `expandReport(state, castleId, r)` and `moveReport(state, castleId, x, z) -> { ok, why, cost, back }`: `back` is XP returned for stone left behind.
- `state.problems[] = { id, kind, name, what, cost, x, z, endsAt }`, `state.director = { nextAt, size: 'small' | 'medium' | 'large' }` in sim seconds, `state.caravan = { castle, x, z, toX, toZ }`.

## Paths (lane MG): `src/map/path.js`
- `makeField(map, target, blocks) -> { dir(x, z, out), dist(x, z) }`: one arrow field for everyone heading to a flag. Use this for squads. Make a new one only when the flag or the walls change. `dir` returns false where the target can't be reached.
- `findPath(map, a, b, blocks)`: one walker's waypoints, starting with `a`. If `b` can't be reached, it ends at the nearest place that can. Null if there is no way at all.
- `wallsOf(castle, gatesOpen)`: the `blocks` for a castle's rings. Its own side passes the gates; send `false` for everyone else, who then get in only where a `segs` part is at 0.
- `forgetMap(map)`: call after changing heights or `walk` (a dug moat).
- The first call on a map builds its grid, so make one while loading.

## The enemy (lane EN): what others read
Numbers in `src/config/enemy.js`. One enemy side owns the attacks and every enemy castle.
- **`state.director`:** `nextAt` and `size` (`'small' | 'large'`) of the next attack; `attack` (`'none' | 'small' | 'large'`) while one is on; `attackers`, soldiers in it (garrisons at home left out); `wave`, attacks so far; `ruins`, the last fallen castles as `{ x, z, stage, r, t }`, to draw rubble.
- **Events:** `attack_coming { x, z, size, wave, inSeconds }`, `attack_started`, `attack_over`, `enemy_castle { x, z, castle }` when one goes up, `castle_fallen { x, z, castle, side, jackpot }`. The jackpot is already paid.
- **Enemy castles** are ordinary entries in `state.castles` with `side` 1: they build with the town's own rules and prices, and never pass the player's stage. A fallen one is removed from the list in the same step as its event.
- `playGame` in `src/enemy/bots.js` plays whole games with no screen; `node scripts/bot_report.mjs` compares starts.
