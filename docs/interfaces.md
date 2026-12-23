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
| `src/enemy/index.js` | EN | `directorStep(state, dt)` |
| `src/render/*`, `src/main.js`, `scripts/build.mjs` | RN | draws the state; owns the page |
| `src/ui/*` | UI | reads the state, returns orders |

## Town (lane EC): what others read
`townOrder(state, order, sideId = 0)` runs `found`, `build`, `cancel`, `recruit`, `expand`, `move`, `solve` and always answers `{ ok, reason? }`. SI calls it for every order of those types; EN calls it for enemy castles, which play by the same table. All names, costs and needs: `src/config/town.js`.
- **Recruits** (`RECRUITS`): `spear`, `sword`, `archer`, `cavalry`, `trebuchet`, `elephant`. A good `recruit` has already charged the XP and answers `{ ok, kind, count, x, z }`; SI makes the squad there. Finished buildings fill `side.unlocked` with these names.
- **Townsfolk** are `castle.town.people`: `{ id, x, z, h, speed, act, actT }`, `act` is `idle | walk | carry | hammer | cheer`. They are not in `units`.
- **Walls going up:** `castle.town.work` holds `{ kind: 'wall', ring, to, done }`; the ring keeps its old wall until `done` reaches 1. Moat, crocs and great castle use the same list. `castle.moat` is 0..1.
- `castle.keepHp` mirrors the hit points of the yurt or keep; damage that building's `hp`.
- `crowding(castle)` -> `{ value, level: 'roomy'|'busy'|'crowded'|'full', buildSpeed, problemRate, canRecruit, suggest }`.
- **Caravan:** `state.caravan = { castle, phase: 'pack'|'walk'|'unpack', x, z, h, carts: [{ kind, x, z, h, hp }] }`; hit a cart with `hurtCaravan(state, i, damage)`.
- **Needs from others:** `state.rng()` gives 0..1; `map.slope` is rise over run.

**Orders** (UI to sim, plain objects): `{ type: 'found', x, z }`, `flag { squad, x, z }`, `build { castle, kind, x, z }`, `recruit { kind }`, `expand { castle, r }`, `move { castle, x, z }`, `solve { problem }`.

Until another lane's piece lands, write a tiny stub in your own tests. Changing this file: small PR, tell the guide.
