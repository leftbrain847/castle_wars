import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMap } from '../src/map/index.js';
import { MAP, KIND } from '../src/config/map.js';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
const maps = SEEDS.map((s) => makeMap(s));
const at = (m, k) => [-m.size / 2 + (k % m.n) * m.cell, -m.size / 2 + Math.floor(k / m.n) * m.cell];
const idx = (m, x, z) => Math.round((z + m.size / 2) / m.cell) * m.n + Math.round((x + m.size / 2) / m.cell);

// The test's own flood fill: a queue over walkable points, keeping the biggest patch.
function mainArea(m) {
  const seen = new Uint8Array(m.walk.length);
  let best = [];
  for (let s = 0; s < m.walk.length; s++) {
    if (!m.walk[s] || seen[s]) continue;
    const q = [s];
    seen[s] = 1;
    for (let head = 0; head < q.length; head++) {
      const i = q[head] % m.n, j = Math.floor(q[head] / m.n);
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (a < 0 || b < 0 || a >= m.n || b >= m.n) continue;
        const k = b * m.n + a;
        if (m.walk[k] && !seen[k]) { seen[k] = 1; q.push(k); }
      }
    }
    if (q.length > best.length) best = q;
  }
  const inMain = new Uint8Array(m.walk.length);
  for (const k of best) inMain[k] = 1;
  return { inMain, count: best.length };
}

function flatRoomByWater(m, inMain) {
  const R = 25;
  for (const f of [...m.features.plateaus, ...m.features.hills]) {
    for (let cz = f.z - f.r; cz <= f.z + f.r; cz += 4) {
      for (let cx = f.x - f.r; cx <= f.x + f.r; cx += 4) {
        if (Math.max(Math.abs(cx), Math.abs(cz)) > m.size / 2 - R) continue;
        const [x, z] = at(m, idx(m, cx, cz));
        let lo = 1e9, hi = -1e9, ok = true;
        for (let dz = -R; ok && dz <= R; dz += m.cell) {
          for (let dx = -R; ok && dx <= R; dx += m.cell) {
            if (Math.hypot(dx, dz) > R) continue;
            const k = idx(m, x + dx, z + dz);
            lo = Math.min(lo, m.h[k]);
            hi = Math.max(hi, m.h[k]);
            ok = !!inMain[k] && hi - lo <= 1.5;
          }
        }
        if (!ok) continue;
        for (let k = 0; k < m.h.length; k++) {
          if (!m.water.mask[k]) continue;
          const [wx, wz] = at(m, k);
          if (Math.hypot(wx - x, wz - z) <= 60) return true;
        }
      }
    }
  }
  return false;
}

function assertPlayable(m) {
  const label = `seed ${m.seed}`;
  const { inMain, count } = mainArea(m);
  const land = m.water.mask.filter((v) => !v).length;
  assert.ok(count >= land * 0.6, `${label}: walkable ${(count / land).toFixed(2)} of land`);

  let west = 0, east = 0, north = 0, south = 0;
  for (let i = 0; i < m.n; i++) {
    north += inMain[i];
    south += inMain[m.n * (m.n - 1) + i];
    west += inMain[i * m.n];
    east += inMain[i * m.n + m.n - 1];
  }
  assert.ok(west && east && north && south, `${label}: misses an edge`);

  for (const p of m.features.plateaus) {
    for (const t of p.tiers) {
      let on = 0, joined = 0;
      for (let k = 0; k < m.h.length; k++) {
        const [x, z] = at(m, k);
        if (!m.walk[k] || Math.abs(m.h[k] - t.height) > 0.6 || Math.hypot(x - t.x, z - t.z) > t.r) continue;
        on++;
        joined += inMain[k];
      }
      assert.ok(on > 50, `${label}: a plateau top has almost no standing room (${on})`);
      assert.ok(joined >= on * 0.95, `${label}: a plateau top is cut off (${joined}/${on})`);
    }
  }
  assert.ok(flatRoomByWater(m, inMain), `${label}: no flat room by water`);
}

test('the same seed gives the same map', () => {
  for (const seed of [1, 42, 987654321]) {
    const a = makeMap(seed), b = makeMap(seed);
    for (const key of ['h', 'kinds', 'walk']) assert.deepEqual(a[key], b[key], key);
    assert.deepEqual(a.water.mask, b.water.mask);
    assert.deepEqual(a.forest, b.forest);
    assert.deepEqual(a.features, b.features);
    assert.equal(a.tries, b.tries);
  }
});

test('different seeds give different ground', () => {
  const seen = new Set(maps.map((m) => m.h.join()));
  assert.equal(seen.size, maps.length);
});

test('every map is playable', () => {
  for (const m of maps) {
    assert.ok(m.tries >= 1 && m.tries <= MAP.tries, `seed ${m.seed}: tries ${m.tries}`);
    assertPlayable(m);
  }
});

test('the gentle fallback is playable too', () => {
  const { tries } = MAP;
  MAP.tries = 0;
  try {
    for (const seed of [1, 2, 3]) {
      const m = makeMap(seed);
      assert.equal(m.fallback, true);
      assertPlayable(m);
    }
  } finally {
    MAP.tries = tries;
  }
});

test('shape of the result', () => {
  const m = maps[0];
  assert.equal(m.n, m.size / m.cell + 1);
  for (const a of [m.h, m.kinds, m.walk, m.water.mask, m.forest.density]) assert.equal(a.length, m.n * m.n);
  assert.ok(m.h instanceof Float32Array);
  assert.deepEqual(m.sites, []);
});

test('plateaus and lakes are as described', () => {
  for (const m of maps) {
    const { plateaus, lakes, dunes, hills } = m.features;
    assert.ok(plateaus.length >= 3 && plateaus.length <= 5);
    for (const p of plateaus) {
      assert.ok(p.height >= 9 && p.height <= 18);
      for (const t of p.tiers) assert.ok(t.height <= 18 && t.r > 12 && t.r < 75, `tier ${t.height} ${t.r}`);
      assert.ok(p.ramps.length >= 1);
    }
    assert.ok(lakes.length >= 2 && lakes.length <= 4);
    assert.equal(m.water.lakes, lakes);
    for (const l of lakes) assert.ok(l.r > 12, `seed ${m.seed}: a lake of radius ${l.r}`);
    assert.ok(dunes.length <= 2 && hills.length > 0);
    // water only where a lake is
    for (let k = 0; k < m.h.length; k++) {
      if (!m.water.mask[k]) continue;
      const [x, z] = at(m, k);
      assert.ok(lakes.some((l) => Math.hypot(x - l.x, z - l.z) < l.r * 2.5), `seed ${m.seed}: stray water`);
    }
  }
  assert.ok(maps.filter((m) => m.features.dunes.length).length > maps.length * 0.9, 'dune fields are missing');
  assert.ok(maps.some((m) => m.features.plateaus.some((p) => p.tiers.length === 2)), 'no two-tier plateau');
});

test('forest is light, clumped and stands on firm ground', () => {
  for (const m of maps) {
    const { density, trees } = m.forest;
    assert.ok(density.every((d) => d >= 0 && d <= 1));
    assert.ok(density.filter((d) => d === 0).length > density.length * 0.4, 'too few glades');
    assert.ok(density.some((d) => d > 0.8), 'no clumps');
    assert.ok(trees.n > 200 && trees.n <= MAP.forest.cap, `seed ${m.seed}: ${trees.n} trees`);
    for (const a of [trees.x, trees.z, trees.s, trees.kind]) assert.equal(a.length, trees.n);
    assert.ok(trees.kind.every((k) => k === 0 || k === 1));
    const pines = trees.kind.reduce((a, k) => a + k, 0);
    assert.ok(pines > 0 && pines < trees.n);
    for (let t = 0; t < trees.n; t++) {
      assert.ok(!m.isWater(trees.x[t], trees.z[t]), 'tree in water');
      assert.ok(m.slope(trees.x[t], trees.z[t]) <= MAP.maxWalkSlope, 'tree on a cliff');
      for (let u = t + 1; u < trees.n; u++) {
        const d = Math.hypot(trees.x[t] - trees.x[u], trees.z[t] - trees.z[u]);
        if (d < MAP.forest.gap[0] - 0.001) assert.fail(`seed ${m.seed}: trees ${d.toFixed(2)} m apart`);
      }
    }
  }
});

test('kinds match the ground', () => {
  const known = new Set(Object.values(KIND));
  for (const m of maps) {
    const seen = new Set();
    for (let k = 0; k < m.h.length; k++) {
      assert.ok(known.has(m.kinds[k]));
      seen.add(m.kinds[k]);
      assert.equal(m.kinds[k] === KIND.bed, !!m.water.mask[k]);
    }
    for (const kind of [KIND.grass, KIND.high, KIND.rock, KIND.shore, KIND.bed, KIND.wood]) {
      assert.ok(seen.has(kind), `seed ${m.seed}: kind ${kind} never used`);
    }
  }
});

test('height, slope and isWater agree with the arrays', () => {
  const m = maps[4];
  const half = m.size / 2;
  for (let k = 0; k < m.h.length; k += 7) {
    const [x, z] = at(m, k);
    const i = k % m.n, j = Math.floor(k / m.n);
    assert.equal(m.height(x, z), m.h[k]);
    assert.equal(m.isWater(x, z), !!m.water.mask[k]);
    assert.equal(m.water.mask[k], m.h[k] < m.water.level ? 1 : 0);
    const i0 = Math.max(0, i - 1), i1 = Math.min(m.n - 1, i + 1);
    const j0 = Math.max(0, j - 1), j1 = Math.min(m.n - 1, j + 1);
    const rise = Math.hypot(
      (m.h[j * m.n + i1] - m.h[j * m.n + i0]) / ((i1 - i0) * m.cell),
      (m.h[j1 * m.n + i] - m.h[j0 * m.n + i]) / ((j1 - j0) * m.cell),
    );
    assert.ok(Math.abs(m.slope(x, z) - rise) < 1e-6);
    assert.equal(m.walk[k], !m.water.mask[k] && rise <= MAP.maxWalkSlope ? 1 : 0);
  }
  // half way between four points is their mean
  const k = 100 * m.n + 57;
  const [x, z] = at(m, k);
  const mean = (m.h[k] + m.h[k + 1] + m.h[k + m.n] + m.h[k + m.n + 1]) / 4;
  assert.ok(Math.abs(m.height(x + m.cell / 2, z + m.cell / 2) - mean) < 1e-6);
  // clamped outside the map
  assert.equal(m.height(-half - 50, -half - 50), m.h[0]);
  assert.equal(m.height(half + 50, half + 50), m.h[m.h.length - 1]);
  assert.equal(m.slope(half + 50, 0), m.slope(half, 0));
});
