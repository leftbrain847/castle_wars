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
