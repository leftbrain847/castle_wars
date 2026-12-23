import { test } from 'node:test';
import assert from 'node:assert';
import { gridNormals, gridSize, chunkRanges, buildChunk, buildWater, pointColor, hexLinear } from '../src/render/land_mesh.js';
import { LAND_LOOK } from '../src/config/render.js';
import { fakeMap } from './fixtures/fake_state.mjs';

const map = fakeMap(), n = gridSize(map), normals = gridNormals(map), ranges = chunkRanges(n, LAND_LOOK.chunk);

test('pieces cover every cell once', () => {
  let cells = 0;
  for (const r of ranges) cells += (r.i1 - r.i0) * (r.j1 - r.j0);
  assert.equal(cells, (n - 1) * (n - 1));
  assert.deepEqual(chunkRanges(11, 4).map((r) => r.i1).slice(0, 3), [4, 8, 10]); // a short last piece
});

test('normals are unit length and point up', () => {
  for (let k = 0; k < n * n; k += 97) {
    assert.ok(Math.abs(Math.hypot(normals[k * 3], normals[k * 3 + 1], normals[k * 3 + 2]) - 1) < 1e-5);
    assert.ok(normals[k * 3 + 1] > 0);
  }
});

test('neighbouring pieces agree exactly along their shared edge', () => {
  const a = buildChunk(map, normals, ranges[0], 1, LAND_LOOK), b = buildChunk(map, normals, ranges[1], 1, LAND_LOOK);
  const w = ranges[0].i1 - ranges[0].i0 + 1;
  for (let j = 0; j <= ranges[0].j1 - ranges[0].j0; j++) {
    const p = (j * w + w - 1) * 3, q = j * w * 3;
    for (const key of ['position', 'normal', 'color']) assert.deepEqual([...a[key].slice(p, p + 3)], [...b[key].slice(q, q + 3)]);
  }
});

test('indices are in range and the top faces upwards at both levels', () => {
  for (const step of [1, LAND_LOOK.lodStep]) {
    const c = buildChunk(map, normals, ranges[9], step, LAND_LOOK), count = c.position.length / 3;
    assert.ok(c.index.every((i) => i < count));
    for (let t = 0; t < c.top; t += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => c.index[t + k] * 3), P = c.position;
      assert.ok((P[q + 2] - P[p + 2]) * (P[r] - P[p]) - (P[q] - P[p]) * (P[r + 2] - P[p + 2]) > 0);
    }
  }
});

test('the far level is much lighter, keeps the edges, and hangs a skirt that faces out', () => {
  const near = buildChunk(map, normals, ranges[0], 1, LAND_LOOK), far = buildChunk(map, normals, ranges[0], LAND_LOOK.lodStep, LAND_LOOK);
  assert.ok(far.index.length * 8 < near.index.length);
  assert.deepEqual([far.min[0], far.min[2], far.max[0], far.max[2]], [near.min[0], near.min[2], near.max[0], near.max[2]]);
  const mid = [(far.min[0] + far.max[0]) / 2, (far.min[2] + far.max[2]) / 2], P = far.position;
  for (let t = far.top; t < far.index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => far.index[t + k] * 3);
    const u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const nx = u[1] * v[2] - u[2] * v[1], nz = u[0] * v[1] - u[1] * v[0];
    assert.ok(nx * (P[a] - mid[0]) + nz * (P[a + 2] - mid[1]) > 0);
  }
});

const flat = (kind, h = () => 1) => {
  const size = 40, cell = 2, m = size / cell + 1, map = { size, cell, h: new Float32Array(m * m), kinds: new Uint8Array(m * m).fill(kind) };
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) map.h[j * m + i] = h(i, j);
  return map;
};

test('colours are linear, deterministic, and steep ground turns to rock', () => {
  assert.ok(Math.abs(hexLinear('#808080')[0] - 0.2159) < 0.001);
  const still = { ...LAND_LOOK, speckle: 0, mottle: 0 };
  const level = flat(0), steep = flat(0, (i) => i * 4);
  const a = pointColor(level, gridNormals(level), 10, 10, still, [0, 0, 0]), b = pointColor(steep, gridNormals(steep), 10, 10, still, [0, 0, 0]);
  hexLinear(LAND_LOOK.colors.grass).forEach((v, i) => assert.ok(Math.abs(a[i] - v) < 1e-6));
  const shade = b[0] / hexLinear(LAND_LOOK.colors.rock)[0]; // rock keeps its hue; strata only lighten or darken it
  assert.ok(shade > 0.75 && shade < 1.25);
  hexLinear(LAND_LOOK.colors.rock).forEach((v, i) => assert.ok(Math.abs(b[i] - v * shade) < 1e-6));
  assert.deepEqual(pointColor(map, normals, 30, 40, LAND_LOOK, [0, 0, 0]), pointColor(map, normals, 30, 40, LAND_LOOK, [0, 0, 0]));
});

test('water covers only wet cells and fades out at the shore', () => {
  const dry = buildWater({ ...flat(0), waterLevel: 0 }, LAND_LOOK);
  assert.equal(dry.index.length, 0);
  const pond = { ...flat(5, (i, j) => (Math.hypot(i - 10, j - 10) < 5 ? -3 : 1)), waterLevel: 0 };
  const w = buildWater(pond, LAND_LOOK);
  assert.ok(w.index.length > 0 && w.index.length < 10 * 10 * 6);
  assert.equal(w.color.length / 4, w.position.length / 3);
  const alpha = [...w.color].filter((_, i) => i % 4 === 3);
  assert.equal(Math.min(...alpha), 0);
  assert.ok(Math.abs(Math.max(...alpha) - LAND_LOOK.waterOpacity) < 1e-6);
});

test('a one-point ditch between coarse marks still gets water', () => {
  const ditch = { ...flat(5, (i) => (i === 7 ? -2 : 1)), waterLevel: 0 };
  assert.ok(buildWater(ditch, LAND_LOOK).index.length > 0);
});

test('the real map says where its water is, and the made-up one still works', async () => {
  const { waterLevelOf } = await import('../src/render/land_mesh.js'), { MAP } = await import('../src/config/map.js');
  assert.equal(waterLevelOf({ water: { level: 3 } }, { waterLevel: -1 }), 3); assert.equal(waterLevelOf({ waterLevel: 2 }, { waterLevel: -1 }), 2); assert.equal(waterLevelOf({}, { waterLevel: MAP.waterLevel }), MAP.waterLevel);
});
