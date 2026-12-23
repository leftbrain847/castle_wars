import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPath, forgetMap, makeField, wallsOf } from '../src/map/path.js';
import { MAP, PATHS } from '../src/config/map.js';
import { rng } from '../src/map/noise.js';

// ---------- a small stand-in for makeMap ----------

// shape(x, z) returns { h, water, wood } for one height point; anything left out is 0 / false.
function stubMap(shape = () => ({}), size = 160, cell = 2) {
  const n = size / cell + 1;
  const h = new Float32Array(n * n), wet = new Uint8Array(n * n), walk = new Uint8Array(n * n);
  const density = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const p = shape(-size / 2 + i * cell, -size / 2 + j * cell);
      h[j * n + i] = p.h ?? 0;
      wet[j * n + i] = p.water ? 1 : 0;
      density[j * n + i] = p.wood ?? 0;
    }
  }
  const at = (i, j) => Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i));
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const sx = (h[at(i + 1, j)] - h[at(i - 1, j)]) / (2 * cell);
      const sz = (h[at(i, j + 1)] - h[at(i, j - 1)]) / (2 * cell);
      const set = shape(-size / 2 + i * cell, -size / 2 + j * cell).walk; // a shape may say outright
      walk[j * n + i] = set ?? (!wet[j * n + i] && Math.hypot(sx, sz) <= MAP.maxWalkSlope) ? 1 : 0;
    }
  }
  const node = (x, z) => at(Math.round((x + size / 2) / cell), Math.round((z + size / 2) / cell));
  return {
    size, cell, n, h, walk, forest: { density },
    height: (x, z) => h[node(x, z)],
    slope: () => 0,
    isWater: (x, z) => wet[node(x, z)] === 1,
  };
}

// ---------- an independent referee ----------

// Restated here on purpose: a point is bad on unwalkable ground or inside stone.
function fault(map, blocks, x, z) {
  const i = Math.round((x + map.size / 2) / map.cell), j = Math.round((z + map.size / 2) / map.cell);
  if (!map.walk[j * map.n + i]) return 'ground';
  for (const b of blocks) {
    const d = Math.hypot(x - b.x, z - b.z);
    if (b.solid) { if (d < b.r) return 'disc'; continue; }
    if (Math.abs(d - b.r) >= (b.thick ?? PATHS.thick) / 2) continue;
    const inGate = (b.gates ?? []).some((angle) => {
      const along = (x - b.x) * Math.sin(angle) + (z - b.z) * Math.cos(angle);
      const aside = (x - b.x) * Math.cos(angle) - (z - b.z) * Math.sin(angle);
      return along > 0 && Math.abs(aside) <= (b.gateWidth ?? PATHS.gateWidth) / 2;
    });
    const part = b.segs && Math.floor(((Math.atan2(x - b.x, z - b.z) / (2 * Math.PI) + 1) % 1) * b.segs.length);
    if (!inGate && !(b.segs && b.segs[part] <= 0)) return 'wall';
  }
  return null;
}

function checkPath(map, blocks, path, label = '') {
  assert.ok(path, `no path ${label}`);
  for (let k = 1; k < path.length; k++) {
    const p = path[k - 1], q = path[k];
    const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.5));
    for (let s = 0; s <= steps; s++) {
      const x = p.x + (q.x - p.x) * s / steps, z = p.z + (q.z - p.z) * s / steps;
      const bad = fault(map, blocks, x, z);
      assert.equal(bad, null, `${label} segment ${k} hits ${bad} at ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
}

const gap = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
const length = (path) => path.reduce((sum, p, k) => (k ? sum + gap(p, path[k - 1]) : 0), 0);
const reaches = (path, b) => assert.ok(gap(path.at(-1), b) < 1e-9, `ends at ${JSON.stringify(path.at(-1))}`);

// Walks a unit along a field; returns where it stopped, and fails if it ever enters bad ground.
function follow(map, blocks, field, from, target, stride = 0.5) {
  const p = { x: from.x, z: from.z }, out = { x: 0, z: 0 };
  const limit = Math.ceil((field.dist(p.x, p.z) * 2 + 50) / stride);
  for (let s = 0; s < limit; s++) {
    if (gap(p, target) <= stride) return target;
    assert.ok(field.dir(p.x, p.z, out), `lost at ${p.x},${p.z}`);
    assert.ok(Math.abs(Math.hypot(out.x, out.z) - 1) < 1e-5, 'not a unit heading');
    p.x += out.x * stride;
    p.z += out.z * stride;
    assert.equal(fault(map, blocks, p.x, p.z), null, `unit from ${from.x},${from.z} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
  }
  return p;
}

// ---------- the ground ----------

test('open ground is one straight line', () => {
  const map = stubMap();
  assert.deepEqual(findPath(map, { x: -60, z: -40 }, { x: 55, z: 33 }), [{ x: -60, z: -40 }, { x: 55, z: 33 }]);
});

test('goes around a lake', () => {
  const map = stubMap((x, z) => ({ water: Math.hypot(x, z) < 30 }));
  const a = { x: -60, z: 1 }, b = { x: 60, z: 0 };
  const path = findPath(map, a, b);
  checkPath(map, [], path);
  reaches(path, b);
  assert.ok(length(path) < 145, `long way round: ${length(path)}`);
  assert.ok(path.length < 10, `not smoothed: ${path.length} points`);
});

test('a target in water ends at the shore', () => {
  const map = stubMap((x, z) => ({ water: Math.hypot(x, z) < 30 }));
  const path = findPath(map, { x: -60, z: 0 }, { x: -10, z: 0 });
  checkPath(map, [], path);
  assert.ok(gap(path.at(-1), { x: -10, z: 0 }) < 22);
  assert.ok(map.walk && !map.isWater(path.at(-1).x, path.at(-1).z));
});

// A 20 m plateau ringed by cliff, with one ramp 6 m across cut into it, running out at `angle`.
function plateau(angle, shift = 0) {
  const sx = Math.sin(angle), sz = Math.cos(angle);
  return stubMap((x, z) => {
    const along = x * sx + z * sz, aside = x * sz - z * sx - shift, out = Math.hypot(x, z);
    if (along > 14 && along < 58 && Math.abs(aside) <= 3) return { h: 20 * (58 - along) / 44, walk: true };
    if (out <= 26) return { h: 20 };
    if (out < 34) return { h: 10, walk: false };
    return {};
  });
}

test('climbs a plateau only by its 6 m ramp, at any angle', () => {
  for (let k = 0; k < 48; k++) {
    const angle = k * Math.PI / 24 + 0.013 * k, shift = (k % 4) * 0.5;
    const map = plateau(angle, shift);
    const a = { x: -Math.sin(angle) * 70, z: -Math.cos(angle) * 70 }, b = { x: 0, z: 0 };
    const label = `ramp ${angle.toFixed(2)} shift ${shift}`;
    const path = findPath(map, a, b);
    checkPath(map, [], path, label);
    reaches(path, b);
    assert.ok(path.some((p) => p.x * Math.sin(angle) + p.z * Math.cos(angle) > 40), `${label}: did not use the ramp`);
    follow(map, [], makeField(map, b), a, b);
  }
});

test('an uphill climb costs more than the same walk on the flat', () => {
  const hill = stubMap((x) => ({ h: Math.max(0, x) * 0.4 }));
  const up = makeField(hill, { x: 60, z: 0 }).dist(0, 0);
  const down = makeField(hill, { x: 0, z: 0 }).dist(60, 0);
  assert.ok(Math.abs(down - 60) < 0.1, `downhill ${down}`);
  assert.ok(Math.abs(up - (60 + PATHS.climb * 24)) < 0.5, `uphill ${up}`);
});

test('steps round a wood when that is cheaper', () => {
  const map = stubMap((x, z) => ({ wood: Math.abs(x) < 20 && Math.abs(z) < 12 ? 1 : 0 }));
  const path = findPath(map, { x: -40, z: 4 }, { x: 40, z: 4 });
  assert.ok(path.some((p) => p.z > 11), JSON.stringify(path));
});

// ---------- walls ----------

const ring = (r, gates, more = {}) => ({ x: 0, z: 0, r, gates, ...more });

test('enters a ring only by its 6 m gate, at any angle and offset', () => {
  const map = stubMap();
  for (let k = 0; k < 48; k++) {
    const angle = k * Math.PI / 24 + 0.013 * k;
    const blocks = [{ x: (k % 5) * 0.4, z: (k % 7) * 0.3, r: 20 + (k % 4) * 0.55, gates: [angle], gateWidth: 6 }];
    const a = { x: -Math.sin(angle) * 60, z: -Math.cos(angle) * 60 }, b = { x: 0, z: 0 };
    const path = findPath(map, a, b, blocks);
    checkPath(map, blocks, path, `gate ${k}`);
    reaches(path, b);
    const out = findPath(map, b, a, blocks);
    checkPath(map, blocks, out, `way out ${k}`);
    reaches(out, a);
    assert.deepEqual(follow(map, blocks, makeField(map, b, blocks), a, b), b, `field through gate ${k}`);
  }
});

test('nested rings are passed gate by gate', () => {
  const map = stubMap();
  const blocks = [ring(45, [0]), ring(30, [Math.PI]), ring(15, [Math.PI / 2])];
  const a = { x: 0, z: -70 }, b = { x: 0, z: 0 };
  const path = findPath(map, a, b, blocks);
  checkPath(map, blocks, path);
  reaches(path, b);
  assert.ok(length(path) > 180, `too short to have used all three gates: ${length(path)}`);
});

test('a ring with no gate stops the walker outside it', () => {
  const map = stubMap();
  const blocks = [ring(20, [])];
  const path = findPath(map, { x: -60, z: 0 }, { x: 0, z: 0 }, blocks);
  checkPath(map, blocks, path);
  assert.ok(gap(path.at(-1), { x: 0, z: 0 }) < 24);
});

test('a filled disc is walked around', () => {
  const map = stubMap();
  const blocks = [{ x: 0, z: 0, r: 12, solid: true }];
  const path = findPath(map, { x: -40, z: 0 }, { x: 40, z: 0 }, blocks);
  checkPath(map, blocks, path);
  reaches(path, { x: 40, z: 0 });
});

test('ignoreBlocks walks straight through', () => {
  const map = stubMap();
  const path = findPath(map, { x: -60, z: 0 }, { x: 0, z: 0 }, [ring(20, [])], { ignoreBlocks: true });
  assert.equal(path.length, 2);
});

test('shut in completely gives null', () => {
  const map = stubMap((x, z) => ({ water: Math.hypot(x, z) < 30 }));
  assert.equal(findPath(map, { x: 0, z: 0 }, { x: 60, z: 0 }), null);
  assert.equal(findPath(stubMap(), { x: 0, z: 0 }, { x: 60, z: 0 }, [{ x: 0, z: 0, r: 20, solid: true }]), null);
});

test('a walker already at the closest point gets a path, not null', () => {
  const map = stubMap((x, z) => ({ water: Math.hypot(x, z) < 30 }));
  const shore = findPath(map, { x: -60, z: 0 }, { x: 0, z: 0 }).at(-1);
  assert.ok(findPath(map, shore, { x: 0, z: 0 }));
});

test('a changed wall layout is seen on the same map', () => {
  const map = stubMap();
  const a = { x: -60, z: 0 }, b = { x: 0, z: 0 };
  const blocks = [ring(20, [-Math.PI / 2])];
  const west = length(findPath(map, a, b, blocks));
  blocks[0].gates[0] = Math.PI / 2;
  const path = findPath(map, a, b, blocks);
  checkPath(map, blocks, path);
  assert.ok(length(path) > west + 20);
});

// ---------- many random maps ----------

function randomWorld(seed) {
  const r = rng(seed), spread = () => (r() - 0.5) * 140;
  const blobs = (count, size) => Array.from({ length: count }, () => ({ x: spread(), z: spread(), r: 5 + r() * size }));
  const lakes = blobs(4, 14), hills = blobs(5, 20), woods = blobs(4, 20);
  const inAny = (list, x, z) => list.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
  const map = stubMap((x, z) => ({
    water: inAny(lakes, x, z),
    wood: inAny(woods, x, z) ? 0.8 : 0,
    h: hills.reduce((h, c) => h + Math.max(0, c.r - Math.hypot(x - c.x, z - c.z)) * (c.r > 14 ? 0.9 : 0.4), 0),
  }));
  const centre = { x: spread() / 3, z: spread() / 3 };
  const blocks = [
    { ...centre, r: 28 + r() * 8, gates: [r() * 6.28, r() * 6.28], thick: 1 + r() * 2 },
    { ...centre, r: 12 + r() * 6, gates: [r() * 6.28] },
    { x: spread(), z: spread(), r: 3 + r() * 6, solid: true },
  ];
  const point = () => {
    for (;;) {
      const p = { x: spread(), z: spread() };
      // well clear of stone, so the walker does not start inside a wall's margin
      if (![-1, 0, 1].some((dx) => [-1, 0, 1].some((dz) => fault(map, blocks, p.x + dx, p.z + dz)))) return p;
    }
  };
  return { map, blocks, point };
}

test('40 random maps: no segment crosses a wall or bad ground', () => {
  let found = 0, arrived = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { map, blocks, point } = randomWorld(seed);
    for (let k = 0; k < 12; k++) {
      const a = point(), b = point();
      const path = findPath(map, a, b, blocks);
      if (!path) continue;
      found++;
      if (gap(path.at(-1), b) < 1e-9) arrived++;
      assert.ok(gap(path[0], a) < 1e-9);
      checkPath(map, blocks, path, `seed ${seed} #${k}`);
    }
  }
  assert.ok(found > 450 && arrived > 300, `found ${found}, arrived ${arrived}`);
});

test('following a field from random starts reaches the target', () => {
  let walked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { map, blocks, point } = randomWorld(seed);
    const target = point();
    const field = makeField(map, target, blocks);
    for (let k = 0; k < 10; k++) {
      const from = point();
      if (field.dist(from.x, from.z) === Infinity) {
        const path = findPath(map, from, target, blocks);
        assert.ok(!path || gap(path.at(-1), target) > 1e-9, `seed ${seed}: field and findPath disagree`);
        continue;
      }
      walked++;
      assert.deepEqual(follow(map, blocks, field, from, target), target, `seed ${seed}: never arrived from ${from.x},${from.z}`);
    }
  }
  assert.ok(walked > 250, `only ${walked} walks`);
});

test('a field says no where the target cannot be reached', () => {
  const map = stubMap();
  const field = makeField(map, { x: 0, z: 0 }, [ring(20, [])]);
  const out = { x: 9, z: 9 };
  assert.equal(field.dir(50, 0, out), false);
  assert.deepEqual(out, { x: 0, z: 0 });
  assert.equal(field.dist(50, 0), Infinity);
  assert.equal(field.dir(5, 5, out), true);
});

test('same input, same paths and arrows, with or without the cache', () => {
  const run = () => {
    const { map, blocks, point } = randomWorld(7);
    const a = point(), b = point(), field = makeField(map, b, blocks), arrows = [];
    for (let k = 0; k < 200; k++) {
      const p = point(), out = { x: 0, z: 0 };
      field.dir(p.x, p.z, out);
      arrows.push(out, field.dist(p.x, p.z));
    }
    return { first: findPath(map, a, b, blocks), again: findPath(map, a, b, blocks), arrows };
  };
  const one = run();
  assert.deepEqual(one.first, one.again);
  assert.deepEqual(run(), one);
});

test('someone pressed against a wall steps away on their own side, never through it', () => {
  const map = stubMap();
  const ring = { x: 0.7, z: -0.4, r: 30, gates: [0] };
  const target = { x: 0, z: -70 }; // outside, on the far side from the gate
  const field = makeField(map, target, [ring]);
  const out = { x: 0, z: 0 };
  for (let a = 0.4; a < 5.9; a += 0.05) { // everywhere but the gate
    for (const off of [-1.4, -1.05, -0.3, 0.3, 1.05, 1.4]) { // in the margin, and in the stone itself
      const from = { x: ring.x + Math.sin(a) * (ring.r + off), z: ring.z + Math.cos(a) * (ring.r + off) };
      const side = (p) => Math.sign(gap(p, ring) - ring.r);
      const label = `angle ${a.toFixed(2)} off ${off}`;
      const path = findPath(map, from, target, [ring]);
      assert.equal(side(path[1]), side(from), `path, ${label}`);
      checkPath(map, [ring], path.slice(1), label);
      reaches(path, target);
      const p = { ...from };
      for (let s = 0; s < 6; s++) {
        assert.ok(field.dir(p.x, p.z, out), `field lost, ${label}`);
        p.x += out.x * 0.5; p.z += out.z * 0.5;
        assert.equal(side(p), side(from), `field, ${label}`);
      }
    }
  }
});

test('dug ground is seen after forgetMap', () => {
  const map = stubMap();
  const a = { x: -50, z: 0 }, b = { x: 50, z: 0 };
  assert.equal(findPath(map, a, b).length, 2);
  for (let j = 10; j < map.n; j++) map.walk[j * map.n + 40] = 0; // a ditch along x = 0
  forgetMap(map);
  const path = findPath(map, a, b);
  checkPath(map, [], path);
  reaches(path, b);
  assert.ok(path.length > 2);
});

test('attackers are kept out by shut gates and get in only where the wall has fallen', () => {
  const map = stubMap();
  const outside = { x: 0, z: 70 }, keep = { x: 0, z: 0 }, out = { x: 0, z: 0 };
  for (let hole = 0; hole < 24; hole++) {
    const segs = new Array(24).fill(100);
    const castle = { x: 0, z: 0, rings: [{ r: 30, wall: 'stone', gates: [0], segs }, { r: 45, wall: 'none', gates: [], segs }] };
    const friend = findPath(map, outside, keep, wallsOf(castle));
    checkPath(map, wallsOf(castle), friend);
    reaches(friend, keep);
    const kept = findPath(map, outside, keep, wallsOf(castle, false));
    assert.ok(gap(kept.at(-1), keep) > 30, 'walked through a shut gate');
    assert.equal(makeField(map, keep, wallsOf(castle, false)).dir(outside.x, outside.z, out), false);

    segs[hole] = 0; // the same castle object, so this also proves the change is noticed
    const walls = wallsOf(castle, false);
    const path = findPath(map, outside, keep, walls);
    checkPath(map, walls, path, `hole ${hole}`);
    reaches(path, keep);
    assert.equal(follow(map, walls, makeField(map, keep, walls), outside, keep), keep);
  }
});
