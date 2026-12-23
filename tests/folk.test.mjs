import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFolk } from '../src/render/folk.js';
const map = { height: () => 2 }, person = (id, x, act = 'walk') => ({ id, x, z: 0, h: 1, speed: 1, act, actT: 0 });
const state = (people, caravan = null) => ({ map, castles: [{ id: 3, side: 0, town: { people } }, { id: 4, side: 1, town: {} }], caravan });
const at = (s, x) => [...s.x.subarray(0, s.n)].findIndex((v, i) => v === x && s.kind[i]);

test('a person keeps their slot when somebody before them leaves', () => {
  const f = createFolk(8); f.take(state([person(1, 10), person(2, 20), person(3, 30)])); const was = at(f.slots, 30);
  f.take(state([person(2, 20), person(3, 31)])); assert.equal(at(f.slots, 31), was); assert.equal(at(f.slots, 10), -1);
});
test('empty slots are reused, the count shrinks, and nothing passes the cap', () => {
  const f = createFolk(3), many = [1, 2, 3, 4, 5].map((i) => person(i, i * 10)); f.take(state(many)); assert.equal(f.slots.n, 3);
  f.take(state([])); assert.equal(f.slots.n, 0); f.take(state([person(9, 90)])); assert.equal(at(f.slots, 90), 0);
});
test('carts are drawn on the caravan’s side, broken ones are not', () => {
  const f = createFolk(8); f.take(state([], { castle: 4, phase: 'walk', carts: [{ x: 5, z: 1, h: 0, hp: 10 }, { x: 6, z: 1, h: 0, hp: 0 }] }));
  assert.equal(f.slots.n, 1); assert.equal(f.slots.kind[0], 2); assert.equal(f.slots.side[0], 1); assert.equal(f.slots.y[0], 2);
});
