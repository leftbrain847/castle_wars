import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../src/clock.js';
import { createSaves } from '../src/saves.js';

const run = (fps, seconds, rate = 1) => { const c = createClock(0.1); let n = 0, a = 0; for (let i = 0; i < fps * seconds; i++) a = c.advance(1 / fps, rate, () => n++); return { n, a }; };

test('the same number of sim steps at any frame rate', () => {
  for (const fps of [24, 30, 60, 120]) assert.ok(Math.abs(run(fps, 10).n - 100) <= 1, `${fps} fps gave ${run(fps, 10).n}`);
});
test('double speed doubles the steps and pause stops them', () => {
  assert.ok(Math.abs(run(60, 5, 2).n - 100) <= 1); assert.equal(run(60, 5, 0).n, 0);
});
test('alpha stays between 0 and 1', () => {
  const c = createClock(0.1); for (let i = 0; i < 500; i++) { const a = c.advance((i % 7) * 0.013, 1, () => {}); assert.ok(a >= 0 && a <= 1); }
});
test('coming back after a minute does not race through the backlog', () => {
  const c = createClock(0.1); let n = 0; c.advance(60, 1, () => n++); assert.equal(n, 5); c.advance(0.05, 1, () => n++); assert.equal(n, 5);
});
test('saves survive a round trip and a storage that throws', () => {
  const m = new Map(), s = createSaves({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) });
  assert.equal(s.read(), null); assert.equal(s.write('{"v":1}'), true); assert.equal(s.read(), '{"v":1}'); s.clear(); assert.equal(s.read(), null);
  const bad = createSaves({ getItem() { throw new Error('off'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('off'); } });
  assert.equal(bad.read(), null); assert.equal(bad.write('x'), false); assert.equal(bad.clear(), false);
});
