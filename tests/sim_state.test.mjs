import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { newGame, step } from '../src/sim/index.js';
import { ACT, addUnit, addCastle, damageRing, segAt, isAlive } from '../src/sim/state.js';
import { makeRng } from '../src/sim/rng.js';
import { UNIT_CAP, STEP, CORPSE_S, WALL_SEGS, WALL_HP, KINDS, KIND_BY_ID } from '../src/config/battle.js';

const started = (seed = 7) => step(newGame({ seed }), STEP, [{ type: 'found', x: 0, z: 0 }]);
const run = (state, steps) => { for (let i = 0; i < steps; i++) step(state, STEP); return state; };

test('kind ids match their place in the table', () => {
  KIND_BY_ID.forEach((k, i) => assert.equal(k.id, i));
  assert.equal(KINDS.worker.id, 10);
  assert.ok(Object.isFrozen(KINDS) && Object.isFrozen(KINDS.spear));
});

test('rng repeats from its saved number', () => {
  const a = makeRng(5);
  a.next();
  const b = makeRng(0);
  b.s = JSON.parse(JSON.stringify(a)).s;
  assert.deepEqual([a.next(), a.int(10), a.range(2, 3)], [b.next(), b.int(10), b.range(2, 3)]);
});

test('the fallen keep their slot for the corpse time, then it is reused', () => {
  const s = started();
  const u = s.units;
  const squad = s.squads[0];
  const before = [u.x[5], u.z[5]];
  u.target[5] = 2;
  u.hp[2] = 0;
  step(s, STEP);
  assert.equal(u.act[2], ACT.fall);
  assert.equal(isAlive(u, 2), false);
  assert.equal(squad.n, KINDS.spear.squad - 1);
  assert.equal(addUnit(s, { kind: 'spear', side: 0, x: 0, z: 0 }), u.n - 1, 'a corpse slot is not free yet');
  run(s, Math.round(CORPSE_S / STEP) - 2);
  assert.equal(u.kind[2], KINDS.spear.id);
  step(s, STEP);
  assert.equal(u.kind[2], 0);
  assert.equal(u.target[5], -1);
  assert.deepEqual([u.x[5], u.z[5]], before, 'others stay put');
  assert.equal(addUnit(s, { kind: 'sword', side: 0, x: 1, z: 1 }), 2);
});

test('a full field returns -1 and keeps running', () => {
  const s = started();
  while (s.units.n < UNIT_CAP) assert.notEqual(addUnit(s, { kind: 'spear', side: 1, x: 0, z: 0 }), -1);
  assert.equal(addUnit(s, { kind: 'spear', side: 1, x: 0, z: 0 }), -1);
  assert.equal(s.units.n, UNIT_CAP);
  step(s, STEP);
});

test('a segment breaches once and the ring keeps its sum', () => {
  const s = started();
  const castle = addCastle(s, { side: 1, x: 50, z: 50, r: 10, wall: 'stakes' });
  const ring = castle.rings[0];
  assert.equal(segAt(ring, 0), 0);
  assert.equal(segAt(ring, Math.PI / 2), WALL_SEGS / 4);
  assert.equal(segAt(ring, -0.01), WALL_SEGS - 1);
  s.events.length = 0;
  damageRing(s, castle, 0, Math.PI / 2, WALL_HP.stakes - 1);
  assert.equal(s.events.length, 0);
  damageRing(s, castle, 0, Math.PI / 2, 500);
  damageRing(s, castle, 0, Math.PI / 2, 500);
  assert.equal(s.events.length, 1);
  const [e] = s.events;
  assert.deepEqual([e.type, e.castle, e.ring, e.seg], ['breach', castle.id, 0, WALL_SEGS / 4]);
  assert.ok(e.x > 59 && Math.abs(e.z - 50) < 2, 'the breach is on the east side');
  assert.equal(ring.hp, WALL_HP.stakes * (WALL_SEGS - 1));
});

test('nothing in src/sim reads the clock or unseeded chance', () => {
  const dir = new URL('../src/sim/', import.meta.url);
  for (const name of readdirSync(dir)) {
    assert.doesNotMatch(readFileSync(new URL(name, dir), 'utf8'), /Math\.random|\bDate\b|performance\.now/, name);
  }
});
