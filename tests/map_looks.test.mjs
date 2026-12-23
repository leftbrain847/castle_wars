// The looks of the ground that can be measured: broad ramps, gentle lake banks, a forest with cores and strays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMap } from '../src/map/index.js';
import { randomPlan } from '../src/map/layout.js';
import { MAP, KIND } from '../src/config/map.js';

// seeds whose first layout is the one that was built, so the plan matches the map
const maps = Array.from({ length: 30 }, (_, i) => makeMap(i + 1)).filter((m) => m.tries === 1 && !m.fallback);

// walkable metres across a ramp at one of its points
function across(m, a, b) {
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
  let wide = 0;
  for (const side of [1, -1]) {
    for (let d = side > 0 ? 0 : 0.5; d <= 6; d += 0.5) {
      const x = a.x + nx * d * side, z = a.z + nz * d * side;
      if (m.slope(x, z) > MAP.maxWalkSlope || m.isWater(x, z)) break;
      wide += 0.5;
    }
  }
  return wide;
}

test('every ramp can be walked at least 6 m wide all the way', () => {
  assert.ok(maps.length > 20);
  for (const m of maps) {
    for (const p of randomPlan(m.seed).plateaus) {
      for (const r of p.ramps.concat(p.upper?.ramps ?? [])) {
        for (let i = 0; i < r.points.length - 1; i++) {
          const wide = across(m, r.points[i], r.points[i + 1]);
          assert.ok(wide >= 6, `seed ${m.seed}: a ramp is ${wide} m wide`);
        }
      }
    }
  }
});

test('lake banks are rarely steep', () => {
  let shore = 0, steep = 0;
  for (const m of maps) {
    const { n, kinds, water } = m;
    for (let j = 5; j < n - 5; j++) {
      for (let i = 5; i < n - 5; i++) {
        const k = j * n + i;
        if (water.mask[k] || ![k - 5, k + 5, k - 5 * n, k + 5 * n].some((q) => water.mask[q])) continue;
        shore++;
        if (kinds[k] === KIND.rock) steep++;
      }
    }
  }
  assert.ok(steep < shore * 0.025, `${steep} of ${shore} points by water are steep`);
});

test('the forest has close-set hearts and trees on their own', () => {
  for (const m of maps.slice(0, 10)) {
    const { n, x, z } = m.forest.trees;
    let close = 0, alone = 0;
    for (let t = 0; t < n; t++) {
      let near = 1e9;
      for (let u = 0; u < n; u++) if (u !== t) near = Math.min(near, Math.hypot(x[t] - x[u], z[t] - z[u]));
      if (near < 6) close++;
      if (near > 14) alone++;
    }
    assert.ok(close > n * 0.2, `seed ${m.seed}: ${close} of ${n} trees are close set`);
    assert.ok(alone >= 5, `seed ${m.seed}: ${alone} trees stand alone`);
  }
});
