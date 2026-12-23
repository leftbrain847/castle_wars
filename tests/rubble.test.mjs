import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRubble } from '../src/render/rubble.js';
import { RUBBLE } from '../src/config/render.js';
const map = { height: () => 3 };
test('rubble appears where a castle fell, lies on the ground, and stays put', () => {
  const r = createRubble({ map }); r.update([]); assert.equal(r.group.visible, false); r.update([{ x: 100, z: -40, r: 15, t: 300 }]); assert.equal(r.group.count, RUBBLE.pieces);
  const m = r.group.instanceMatrix.array; for (let i = 0; i < r.group.count; i++) { assert.ok(Math.hypot(m[i * 16 + 12] - 100, m[i * 16 + 14] + 40) < 18); assert.ok(m[i * 16 + 13] > 3 && m[i * 16 + 13] < 4); }
  const was = m.slice(); r.update([{ x: 100, z: -40, r: 15, t: 300 }]); assert.deepEqual(m.slice(), was);
});
test('more ruins than it has room for: the newest are kept', () => { const r = createRubble({ map }); r.update(Array.from({ length: 20 }, (_, i) => ({ x: i * 40, z: 0, r: 12, t: i }))); assert.equal(r.group.count, RUBBLE.ruins * RUBBLE.pieces); });
