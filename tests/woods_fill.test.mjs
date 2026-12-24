// The picture's extra trees: only where the woods are, never on top of the map's own, never seen by the rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMap } from '../src/map/index.js';
import { WOODS } from '../src/config/woods.js';
import { fillWoods } from '../src/render/woods_fill.js';

const ownOf = (map) => { const T = map.forest.trees; return Array.from({ length: T.n }, (_, i) => ({ x: T.x[i], z: T.z[i] })); };

test('fillers stand in the woods, on dry gentle ground, clear of the map\'s own trees, and under the cap', () => {
  for (const seed of [1, 11, 222, 3333]) {
    const map = makeMap(seed), own = ownOf(map), before = map.forest.trees.n, fill = fillWoods(map, own);
    assert.ok(fill.length > 300 && fill.length <= WOODS.most, `seed ${seed}: ${fill.length}`);
    for (const t of fill) {
      const k = Math.round((t.z + map.size / 2) / map.cell) * map.n + Math.round((t.x + map.size / 2) / map.cell);
      assert.ok(map.forest.density[k] > 0.05, `seed ${seed}: a filler in the open`);
      assert.ok(!map.isWater(t.x, t.z) && map.slope(t.x, t.z) < 0.6);
      assert.ok(Number.isFinite(t.y) && Math.abs(t.y - map.height(t.x, t.z)) < 0.5);
      assert.ok(own.every((o) => Math.hypot(o.x - t.x, o.z - t.z) >= WOODS.keep - 1e-9), `seed ${seed}: on top of another tree`);
    }
    assert.equal(map.forest.trees.n, before);
  }
});

test('the same map is filled the same way', () => {
  const a = makeMap(5), b = makeMap(5);
  assert.deepEqual(fillWoods(a, ownOf(a)), fillWoods(b, ownOf(b)));
});
