import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMap, findPath, castleSites, enemySites } from '../src/map/index.js';
import { SITES } from '../src/config/map.js';
import { TOWN } from '../src/config/town.js';

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const maps = SEEDS.map((s) => makeMap(s));
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const [near] = SITES.enemy.near;

// The test's own flood fill: the biggest patch of walkable points.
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
  return new Set(best);
}

test('every map has 6 to 10 sites, spaced out, inland, on high and low ground', () => {
  for (const m of maps) {
    const sites = castleSites(m);
    const label = `seed ${m.seed}`;
    assert.ok(sites.length >= 6 && sites.length <= 10, `${label}: ${sites.length} sites`);
    sites.forEach((s, i) => {
      assert.deepEqual(Object.keys(s).sort(), ['height', 'kind', 'r', 'x', 'z']);
      assert.ok(['plateau', 'hill', 'meadow'].includes(s.kind));
      assert.ok(s.r >= 22, `${label}: radius ${s.r}`);
      assert.ok(Math.max(Math.abs(s.x), Math.abs(s.z)) <= m.size / 2 - SITES.edge, `${label}: by the edge`);
      assert.equal(s.height, m.h[Math.round((s.z + m.size / 2) / m.cell) * m.n + Math.round((s.x + m.size / 2) / m.cell)]);
      for (const t of sites.slice(i + 1)) assert.ok(gap(s, t) >= SITES.spacing.at(-1), `${label}: sites ${gap(s, t)} m apart`);
    });
    assert.ok(sites.some((s) => s.kind !== 'meadow'), `${label}: no high ground`);
    assert.ok(sites.some((s) => s.kind === 'meadow'), `${label}: no low ground`);
  }
});

test('the room round each site is dry, buildable, level and joined', () => {
  for (const m of maps) {
    const main = mainArea(m);
    for (const s of castleSites(m)) {
      let points = 0;
      for (let k = 0; k < m.h.length; k++) {
        const x = -m.size / 2 + (k % m.n) * m.cell, z = -m.size / 2 + Math.floor(k / m.n) * m.cell;
        if (Math.hypot(x - s.x, z - s.z) > s.r) continue;
        points++;
        const where = `seed ${m.seed}: ${s.kind} at ${s.x},${s.z}, point ${x},${z}`;
        assert.ok(!m.water.mask[k] && main.has(k), where);
        assert.ok(m.slope(x, z) <= TOWN.maxSlope, `${where} is steep`);
        assert.ok(Math.abs(m.h[k] - s.height) <= SITES.rise + 1e-6, `${where} is not level`);
      }
      assert.ok(points > 300);
    }
  }
});

test('one can walk between any two sites', () => {
  for (const m of maps.slice(0, 8)) {
    const [from, ...rest] = castleSites(m);
    for (const to of rest) {
      for (const [a, b] of [[from, to], [to, from]]) {
        const end = findPath(m, a, b)?.at(-1);
        assert.ok(end && gap(end, b) < 1, `seed ${m.seed}: no way from ${a.x},${a.z} to ${b.x},${b.z}`);
      }
    }
  }
});

test('the same seed gives the same sites and the same enemy order', () => {
  for (const m of maps.slice(0, 4)) {
    const again = makeMap(m.seed);
    assert.deepEqual(castleSites(again), castleSites(m));
    const home = { x: 40, z: -70 };
    assert.deepEqual(enemySites(again, home), enemySites(m, home));
  }
});

function checkOrder(m, home, taken = []) {
  const list = enemySites(m, home, taken);
  const label = `seed ${m.seed}, home ${home.x},${home.z}`;
  for (const s of list) {
    const clear = Math.min(...[home, ...taken].map((c) => gap(c, s)));
    if (s.close) assert.ok(clear >= SITES.enemy.near.at(-1) && clear < near, `${label}: close site ${clear}`);
    else assert.ok(clear >= near, `${label}: ${clear} m`);
  }
  assert.ok(list.every((s, i) => !i || !list[i - 1].close || s.close), `${label}: a close site ranked early`);
  return list;
}

test('the enemy keeps its distance from a home in the middle, on a site or in a corner', () => {
  for (const m of maps) {
    const corner = m.size / 2 - 20;
    assert.ok(checkOrder(m, { x: 0, z: 0 }).length >= 2);
    for (const s of castleSites(m)) assert.ok(checkOrder(m, { x: s.x, z: s.z }).length >= 2);
    for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      assert.ok(checkOrder(m, { x: x * corner, z: z * corner }).length >= 2);
    }
    const [a, b] = checkOrder(m, { x: 0, z: 0 });
    const left = checkOrder(m, { x: 0, z: 0 }, [a]);
    assert.ok(left.length >= 1 && left.every((s) => gap(s, a) > 0));
    assert.ok(!checkOrder(m, { x: 0, z: 0 }, [a, b]).some((s) => gap(s, b) === 0));
  }
});

test('a home in the very middle leaves at least two sites on 200 maps', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const m = seed <= maps.length ? maps[seed - 1] : makeMap(seed);
    assert.ok(castleSites(m).length >= 6, `seed ${seed}: ${castleSites(m).length} sites`);
    assert.ok(checkOrder(m, { x: 0, z: 0 }).length >= 2, `seed ${seed}`);
  }
});

// flat ground, and sites at set distances east of the middle
const plain = { water: { lakes: [] }, height: () => 0 };
const line = (...distances) => distances.map((x) => ({ x, z: 0, r: 30, height: 0, kind: 'meadow' }));

test('the distance is eased only when too few sites are left, and says so', () => {
  const home = { x: 0, z: 0 };
  assert.deepEqual(enemySites(plain, home, [], line(150, 200, 260)).map((s) => [s.x, !!s.close]), [[260, false], [200, false]]);
  assert.deepEqual(enemySites(plain, home, [], line(120, 150, 260)).map((s) => [s.x, !!s.close]), [[260, false], [150, true]]);
  assert.deepEqual(enemySites(plain, home, [], line(100, 120, 130)).map((s) => [s.x, !!s.close]), [[130, true], [120, true]]);
  assert.deepEqual(enemySites(plain, home, [], line(50, 80)), []);
});

test('a grown castle is given more room', () => {
  const sites = line(180, 250, 300);
  const xs = (home, taken) => enemySites(plain, home, taken, sites).map((s) => s.x).sort((a, b) => a - b);
  assert.deepEqual(xs({ x: 0, z: 0 }), [180, 250, 300]);
  assert.deepEqual(xs({ x: 0, z: 0, rings: [{ r: TOWN.startRing }, { r: TOWN.startRing + 30 }] }), [250, 300]);
  assert.deepEqual(xs({ x: 0, z: 0 }, [{ x: 480, z: 0, r: TOWN.startRing + 20 }]), [180, 250]);
});
