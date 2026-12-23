import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moatLevels, digMoat, levelAt } from '../src/render/moat_plan.js';
import { MOATS } from '../src/config/render.js';
const SIZE = 160, CELL = 2, N = 81, make = (f) => { const h = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = f(i * CELL - 80, j * CELL - 80); return { size: SIZE, cell: CELL, h, height: f }; }, M = { x: 0, z: 0, r: 37, inner: 34, outer: 40 };
const at = (h, x, z) => h[Math.round((z + 80) / CELL) * N + Math.round((x + 80) / CELL)];

test('the ditch is under water in the middle, and the castle and the land outside are untouched', () => {
  const map = make(() => 6), L = moatLevels(map, M, MOATS), h = map.h.slice(); digMoat(h, map, M, L, MOATS); assert.ok(Math.abs(L[0] - (6 - MOATS.under)) < 1e-6);
  for (let a = 0; a < 6.2; a += 0.2) { const s = Math.sin(a), c = Math.cos(a); assert.ok(at(h, s * 37, c * 37) < levelAt(L, a) - 0.3, `dry at ${a}`); assert.equal(at(h, s * 30, c * 30), 6); assert.equal(at(h, s * 44, c * 44), 6); } assert.equal(map.h[0], 6, 'the map itself is never changed');
});
test('on a slope the water never stands above its lower bank, and never steps', () => {
  const map = make((x) => 10 + x * 0.12), L = moatLevels(map, M, MOATS);
  for (let i = 0; i < L.length; i++) { const a = (i / L.length) * Math.PI * 2, bank = Math.min(...[34, 37, 40].map((r) => map.height(Math.sin(a) * r, 0))); assert.ok(L[i] < bank, `over the bank at ${i}`); assert.ok(Math.abs(L[i] - L[(i + 1) % L.length]) < 0.5); }
});
test('where it has been filled, the ground stays', () => { const map = make(() => 6), L = moatLevels(map, M, MOATS), h = map.h.slice(); digMoat(h, map, { ...M, fill: { angle: 0, half: 3 } }, L, MOATS); assert.equal(at(h, 0, 37), 6); assert.ok(at(h, 0, -37) < 6); });
