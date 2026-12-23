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
| `src/sim/index.js` | SI | `newGame({ seed, color })`, `step(state, dt, orders)`, `save(state)`, `load(json)` |
| `src/sim/battle.js` | SI | squads, targeting, damage, morale |
| `src/map/index.js` | MG | `makeMap(seed) -> { size, cell, h: Float32Array, water, forest, kinds, sites, height(x,z), slope(x,z), isWater(x,z) }`, `siteReport(map, x, z)`, `findPath(map, a, b, blocks)` |
| `src/town/index.js` | EC | `buildOptions(state)`, `townStep(state, dt)`, `crowding(castle)`, `expand`, `move`, problems |
| `src/enemy/index.js` | EN | `directorInit(state)` (adds the enemy sides), `directorStep(state, dt) -> orders[]` |
| `src/render/*`, `src/main.js`, `scripts/build.mjs` | RN | draws the state; owns the page |
| `src/ui/*` | UI | reads the state, returns orders |

**Orders** (UI to sim, plain objects): `{ type: 'found', x, z }`, `flag { squad, x, z }`, `build { castle, kind, x, z }`, `recruit { kind }`, `expand { castle, r }`, `move { castle, x, z }`, `solve { problem }`.

**Enemies use the same orders as the player**, so one set of checks and one price list covers everyone. An order may carry `side` (missing means 0, the player). `step` runs `directorStep` once a step and applies what it returns exactly like the player's orders: same unlock check, same price taken from `sides[side].xp`, refused if it can't be paid.
- `recruit { side, kind, x, z }`: one squad. `x, z` is where it musters; only sides other than 0 may give it (attackers walk in from the map's edge). The squad joins `state.squads` in the same step.
- `flag { side, squad, x, z, order }`: `order` is optional: `march`, `attack` (default for enemies) or `fall_back`.
- `found`, `build`, `expand` with `side` make and grow an enemy castle.
- Prices and squad sizes are read from `src/config/battle.js`: `KINDS[kind] = { cost, squad, ... }`. The director never adds units itself and never lowers a price.

Until another lane's piece lands, write a tiny stub in your own tests. Changing this file: small PR, tell the guide.

## The HUD (lane UI) and what it reads
`src/ui/index.js` exports `createUI({ root, view, rules })`. It is plain DOM over the canvas; RN owns the canvas, the camera and the frame loop. It never changes the state: it only returns orders.

| RN calls | When |
|---|---|
| `ui.choose({ saved }) -> Promise<{ color, foe, seed } \| { load: json }>` | after "Tap to start": the colour pick, or carry on |
| `ui.update(state, dt)` | every drawn frame, real seconds |
| `ui.takeOrders() -> orders[]` | before each sim step; empties the list |
| `ui.rate` | 0 paused, 1, 2: sim steps to run per step due |
| `ui.tap({ x, z, clientX, clientY })` | a tap on the ground (not a drag, pinch or turn) |
| `ui.marks` | read each frame: what to draw on the ground (below) |

`view` (RN supplies): `project(x, y, z) -> { x, y, visible }` in CSS pixels, `lookAt(x, z)`, `focus() -> { x, z, r }` (what the camera is over, for the minimap).

`rules` (RN passes them in): the read-only questions the HUD may ask, by name: `{ siteReport, ...town exports, save }`, that is MG's `siteReport`, everything `src/town/index.js` exports, and SI's `save`. One that is missing just hides what needs it.

Colours are ids from `UI.colors` in `src/config/ui.js` (`colorById(id).hex` in `src/ui/palette.js`). `newGame({ seed, color, foe })` should give side 1 the `foe` colour: each pair is tested to stay apart for colour-blind players.

Try the HUD alone: serve the repo root and open `tests/ui_demo/index.html`.

`ui.marks = { selected: squadId | -1, site: { x, z, ok } | null, ghost: { kind, x, z, ok } | null, ring: { x, z, r, ok } | null }`. The HUD draws its own simple pins for all of these, so RN can add the 3D versions later.

**Fields the HUD shows.** Extra fields are welcome; a missing one is simply not shown.
- `siteReport(map, x, z) -> { ok, why, score: 0..1, height, water, room, forest: 0..1, ways }`: `height` metres above the land around it, `water` metres to the nearest water, `room` square metres of flat ground, `ways` how many ways in, `why` a few plain words when `ok` is false.
- `buildOptions(state) -> [{ kind, name, what, cost, group: 'town' | 'walls' | 'army', ok, why }]`. `group: 'army'` rows send `recruit { kind }`; the rest send `build` at a tapped spot, or at once with `placed: false`.
- `crowding(castle) -> { people, homes, level }`: `level` 1 is full.
- `expandReport(state, castleId, r)` and `moveReport(state, castleId, x, z) -> { ok, why, cost, back }`: `back` is XP returned for stone left behind.
- `state.problems[] = { id, kind, name, what, cost, x, z, endsAt }`, `state.director = { nextAt, size: 'small' | 'medium' | 'large' }` in sim seconds, `state.caravan = { castle, x, z, toX, toZ }`.
