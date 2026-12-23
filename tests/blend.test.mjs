import { test } from 'node:test';
import assert from 'node:assert';
import { createBlend, poseOf, SNAP } from '../src/render/blend.js';
import { ACT_NAMES } from './fixtures/fake_state.mjs';

const units = (list) => ({
  n: list.length,
  ...Object.fromEntries(['x', 'y', 'z', 'h', 'actT', 'act', 'kind', 'side'].map((k) => [k, list.map((u) => u[k] ?? 0)])),
});
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-5, `${msg ?? ''} ${a} != ${b}`);

test('positions blend between the last two steps', () => {
  const b = createBlend(4);
  b.take(units([{ x: 1, y: 2, z: 3 }]));
  b.take(units([{ x: 2, y: 4, z: 5 }]));
  const o = b.at(0.25, 0.016);
  assert.strictEqual(o.n, 1);
  near(o.x[0], 1.25); near(o.y[0], 2.5); near(o.z[0], 3.5);
  near(b.at(1.7, 0.016).x[0], 2, 'alpha is held to 1');
});

test('a big jump, a new kind, a new side or a new slot snaps', () => {
  const b = createBlend(8);
  b.take(units([{}, {}, {}]));
  b.take(units([{ x: SNAP + 0.5 }, { x: 1, kind: 2 }, { x: 1, side: 1 }, { x: 3 }]));
  const o = b.at(0, 0.016);
  near(o.x[0], SNAP + 0.5); near(o.x[1], 1); near(o.x[2], 1); near(o.x[3], 3);
});

test('the snap distance can be set', () => {
  const b = createBlend(2, { snap: 100 });
  b.take(units([{}]));
  b.take(units([{ x: 50 }]));
  near(b.at(0.5, 0.016).x[0], 25);
});

test('heading turns the short way round', () => {
  const b = createBlend(2, { turnRate: 100 });
  b.take(units([{ h: 3.0 }]));
  b.take(units([{ h: -3.0 }]));
  const h = b.at(0.5, 0.1).h[0];
  assert.ok(Math.abs(h) > 3.0, `went through the back, got ${h}`);
});

test('heading turns no faster than the limit', () => {
  const b = createBlend(2, { turnRate: 2 });
  b.take(units([{ h: 0 }]));
  b.take(units([{ h: 2 }]));
  near(b.at(1, 0.1).h[0], 0.2);
  near(b.at(1, 0.1).h[0], 0.4);
});

test('a slot emptied and filled again does not slide', () => {
  const b = createBlend(4);
  b.take(units([{ kind: 1 }, { kind: 1, x: 1 }]));
  b.take(units([{ kind: 1 }, { kind: 0, x: 1 }]));
  b.take(units([{ kind: 1 }, { kind: 1, x: 4 }]));
  near(b.at(0, 0.016).x[1], 4);
});

test('the act clock blends while the act goes on, and restarts cleanly', () => {
  const b = createBlend(2);
  b.take(units([{ act: 3, actT: 0.2 }]));
  b.take(units([{ act: 3, actT: 0.3 }]));
  near(b.at(0.5, 0.016).actT[0], 0.25);
  b.take(units([{ act: 6, actT: 0 }]));
  near(b.at(0.5, 0.016).actT[0], 0);
});

test('at() reuses its arrays, or fills the ones it is given; extra units are dropped', () => {
  const b = createBlend(2);
  assert.strictEqual(b.cap, 2);
  b.take(units([{ x: 1 }, { x: 2 }, { x: 3 }]));
  const o = b.at(0, 0.016);
  assert.strictEqual(o, b.at(1, 0.016));
  assert.strictEqual(o.n, 2);
  const mine = { x: new Float32Array(2), y: new Float32Array(2), z: new Float32Array(2), h: new Float32Array(2) };
  assert.strictEqual(b.at(0, 0.016, mine), mine);
  near(mine.x[1], 2);
  const clock = mine.actT;
  assert.strictEqual(b.at(1, 0.016, mine).actT, clock, 'made once');
});

const pose = (act, actT, t = 0, seed = 0) => ({ ...poseOf(act, actT, t, seed, {}) });

test('every act gives finite numbers and writes into the object given', () => {
  const out = {};
  for (const act of [...ACT_NAMES, 'something else']) {
    for (let i = 0; i < 40; i++) {
      assert.strictEqual(poseOf(act, i * 0.07, i * 0.11, i, out), out);
      for (const v of Object.values(out)) assert.ok(Number.isFinite(v), act);
    }
  }
});

test('every act moves its own way', () => {
  const trace = (act) => JSON.stringify(Array.from({ length: 12 }, (_, i) => pose(act, i * 0.13, i * 0.13, 3)));
  assert.strictEqual(new Set(ACT_NAMES.map(trace)).size, ACT_NAMES.length);
});

test('a falling figure tips over and stays down', () => {
  assert.strictEqual(pose('fall', 0).fall, 0);
  const down = pose('fall', 2);
  assert.strictEqual(down.fall, 1);
  assert.ok(down.rx < -1.3);
  assert.deepStrictEqual(pose('fall', 6, 99), down);
});

test('running leans further than walking; attack lunges; shooting and hits lean back', () => {
  assert.ok(pose('run', 0, 1).rx > pose('walk', 0, 1).rx);
  let reach = 0, back = 0;
  for (let i = 0; i < 90; i++) {
    reach = Math.max(reach, pose('attack', i / 100).z);
    back = Math.min(back, pose('shoot', i / 100).rx);
  }
  assert.ok(reach > 0.3, `reach ${reach}`);
  assert.ok(back < -0.15);
  assert.ok(pose('hit', 0).rx < -0.3);
  near(pose('hit', 1).rx, 0);
});

test('neighbours do not move in step', () => {
  assert.notStrictEqual(pose('walk', 0, 1, 0).y, pose('walk', 0, 1, 1).y);
});
