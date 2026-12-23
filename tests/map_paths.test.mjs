// The real map and the path finder together: attackers from every side can climb to every top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMap, findPath, makeField } from '../src/map/index.js';

test('every plateau top can be walked to from all four map edges', () => {
  for (let seed = 101; seed <= 112; seed++) {
    const map = makeMap(seed);
    const e = map.size / 2 - 6;
    for (const p of map.features.plateaus) {
      for (const tier of p.tiers) {
        // the ramp heads and tops are flat, but a tier's middle can hold the next tier's cliff
        const top = tier === p.tiers.at(-1) ? tier : p.ramps[0].top;
        const field = makeField(map, top, []);
        for (const [x, z] of [[-e, 0], [e, 0], [0, -e], [0, e]]) {
          const path = findPath(map, { x, z }, top);
          const end = path?.at(-1);
          assert.ok(end && Math.hypot(end.x - top.x, end.z - top.z) < 6, `seed ${seed}: no way from ${x},${z} to ${top.x},${top.z}`);
          assert.ok(field.dist(x, z) < 3000, `seed ${seed}: field does not reach ${x},${z}`);
        }
      }
    }
    assert.equal(map.inside(0, 0), true);
    assert.equal(map.inside(map.size, 0), false);
  }
});
