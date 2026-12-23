# The map: `makeMap(seed)` (`src/map/index.js`)

Pure JavaScript: the same seed gives identical arrays. Metres; x east, z south, y up. Numbers live in `MAP` in `src/config/map.js`.

## Use
```js
import { makeMap } from './map/index.js';
const map = makeMap(1234);
map.height(x, z);   // ground height, blended between grid points, clamped at the edges
map.slope(x, z);    // rise over run (0.6 is the walking limit), same blending and clamping
map.isWater(x, z);  // height(x, z) < water.level
```
The three calls allocate nothing.

## Grid
`n = size / cell + 1` points per side (321). Point `(i, j)` is at index `j * n + i`, with `x = -size/2 + i * cell`, `z = -size/2 + j * cell`.

## Fields
| Field | What it is |
|---|---|
| `seed` | the seed you gave |
| `tries` | layouts tried, 1 to `MAP.tries` |
| `fallback` | true if every try failed and the fixed gentle layout was used |
| `size`, `cell`, `n` | side of the square (640 m), grid spacing (2 m), points per side |
| `h` | `Float32Array(n*n)`, ground height, m |
| `water.level` | height of every lake surface, m |
| `water.mask` | `Uint8Array(n*n)`, 1 where the ground is under water |
| `water.lakes` | `[{x, z, r}]`, r = radius of a circle with the lake's area |
| `walk` | `Uint8Array(n*n)`, 1 where a person can stand: dry and slope <= `maxWalkSlope`. Trees do not block |
| `kinds` | `Uint8Array(n*n)` of `KIND`: grass, high, sand, rock (too steep), shore (sand by a lake), bed (under water), wood |
| `forest.density` | `Float32Array(n*n)`, 0 (glade) to 1 |
| `forest.trees` | `{n, x, z, s, kind}`: count, positions (m), scale (0.75 to 1.3), kind 0 round, 1 pine |
| `features.plateaus` | `[{x, z, r, height, tiers, ramps}]`; `height` is the lower top (m, above zero); `r` its area radius |
| `...tiers` | `[{x, z, r, height}]`, one or two flat tops |
| `...ramps` | `[{top: {x,z}, foot: {x,z}, width}]`; the ramp curves between them; `width` is the road, with earth banks spreading beyond it. Part is cut into the top as a gully, the rest is a fan widening to the foot. Includes the ramp to an upper tier |
| `features.hills` | `[{x, z, r, height}]`, height added to the meadow. Hills are placed clear of plateaus and lakes where they fit; the small rises and swells of the meadow are not listed |
| `features.dunes` | `[{x, z, r, rx, rz, angle}]`, half-lengths and turn (radians) |
| `features.lakes` | same array as `water.lakes` |
| `sites` | `[]` until enemy castle sites are built |

## Always playable
Checked in `src/map/check.js` before a map is returned (`MAP.play`):
- the largest 4-connected walkable area is at least 60% of the land and touches all four edges;
- at least 95% of the standing room on every plateau tier belongs to it;
- some plateau or hill has a flat, joined disc of radius 25 m (height range 1.5 m) whose centre is within 60 m of water.

A failed layout is retried with a derived seed. After `MAP.tries` the gentle fallback is used (the same ground for every seed, its own forest). If that fails too, `makeMap` throws.
