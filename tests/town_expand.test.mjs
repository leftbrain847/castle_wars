import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandReport, townOrder } from '../src/town/index.js';
import { EXPAND, TOWN } from '../src/config/town.js';
import { load, save } from '../src/sim/index.js';
import { addEnemies, fakeMap, run, townGame } from './town_help.mjs';

const setup = (opts) => {
  const s = townGame({ xp: 1000, ...opts });
  return [s, s.castles[0]];
};
const grow = (s, c, r, side) => townOrder(s, { type: 'expand', castle: c.id, r }, side ?? c.side);
const outer = (c) => c.rings[c.rings.length - 1];

test('expanding draws a new open ring, keeps the old one and charges by the metre', () => {
  const [s, c] = setup();
  const cost = Math.round(EXPAND.costPerM * 2 * Math.PI * 25);
  s.events.length = 0;
  assert.equal(grow(s, c).ok, true);
  assert.deepEqual(c.rings.map((g) => [g.r, g.wall]), [[TOWN.startRing, 'none'], [25, 'none']]);
  assert.deepEqual(outer(c).gates, c.rings[0].gates);
  assert.equal(s.sides[0].xp, 1000 - cost);
  assert.deepEqual([s.events[0].type, s.events[0].r, s.events[0].castle], ['expanded', 25, c.id]);
});

test('a wide ring gets a second gate', () => {
  const [s, c] = setup();
  grow(s, c, 30);
  assert.equal(outer(c).gates.length, 2);
  assert.ok(Math.abs(outer(c).gates[1] - outer(c).gates[0] - Math.PI) < 1e-9);
});

test('a gate that would open into water is moved along the wall', () => {
  const [s, c] = setup({ map: fakeMap({ water: (x, z) => Math.abs(x) < 6 && z > 20 }) });
  grow(s, c, 25);
  const g = outer(c).gates[0];
  assert.notEqual(g, 0);
  assert.ok(Math.abs(Math.sin(g) * 25) >= 6);
});

test('the report matches the order and gives plain words when refused', () => {
  const [s, c] = setup();
  const good = expandReport(s, c.id);
  assert.deepEqual([good.ok, good.why, good.r, good.back], [true, '', 25, 0]);
  assert.ok(good.flatAfter > good.flatNow);
  const bad = expandReport(s, c.id, 18);
  assert.deepEqual([bad.ok, bad.why], [false, EXPAND.why.too_small]);
});

test('bad sizes, poor sides and unknown castles are refused without charge', () => {
  const [s, c] = setup();
  for (const [r, why] of [[NaN, 'bad_size'], ['constructor', 'bad_size'], [18, 'too_small'], [60, 'too_big']]) {
    assert.equal(grow(s, c, r).reason, why);
  }
  s.sides[0].xp = 1;
  assert.equal(grow(s, c).reason, 'xp');
  assert.equal(s.sides[0].xp, 1);
  assert.equal(c.rings.length, 1);
});

test('ground, the map edge and neighbours can all stop a ring', () => {
  const cases = [
    [{ map: fakeMap({ slope: (x, z) => (Math.hypot(x, z) > 16 ? 2 : 0) }) }, 'no_ground'],
    [{ at: { x: 280, z: 0 } }, 'off_map'],
  ];
  for (const [opts, why] of cases) {
    const [s, c] = setup(opts);
    assert.equal(grow(s, c).reason, why);
  }
  const [s, c] = setup();
  townOrder(s, { type: 'found', x: 40, z: 0 }, 1);
  assert.equal(grow(s, c).reason, 'overlap');
});

test('wall work, enemies inside and a caravan all stop a ring', () => {
  const [s, c] = setup();
  c.town.work.push({ kind: 'wall', ring: 0, to: 'stakes', done: 0.5 });
  assert.equal(grow(s, c).reason, 'wall_unfinished');
  c.town.work.length = 0;
  addEnemies(s, 1, 3, 3);
  assert.equal(grow(s, c).reason, 'enemies_inside');
  s.units.hp[s.units.n - 1] = 0;
  s.caravan = { castle: c.id, toX: 200, toZ: 0 };
  assert.equal(grow(s, c).reason, 'caravan_out');
});

test('a finished moat must be cleared, and then stays as an inner moat', () => {
  const [s, c] = setup();
  c.moat = 1;
  c.crocs = 3;
  const need = TOWN.startRing + TOWN.moatWidth + EXPAND.minStep;
  assert.equal(grow(s, c, need - 1).reason, 'inside_moat');
  assert.equal(grow(s, c).r, need);
  assert.deepEqual([c.rings[0].moat, c.moat, c.crocs], [true, 0, 3]);
});

test('an enemy castle expands with its own XP', () => {
  const [s] = setup();
  townOrder(s, { type: 'found', x: 150, z: 0, xp: 500 }, 1);
  const theirs = s.castles[1];
  assert.equal(grow(s, theirs).ok, true);
  assert.equal(s.sides[0].xp, 1000);
  assert.ok(s.sides[1].xp < 500);
});

test('an expanded town survives a save and load', () => {
  const [s, c] = setup();
  grow(s, c, 30);
  const back = load(save(s), { systems: s.systems });
  run(s, 5);
  run(back, 5);
  assert.equal(save(back), save(s));
});
test('a second gate is cut through the older walls too, unless something stands there', () => {
  const [s, c] = setup();
  grow(s, c, 30);
  assert.equal(c.rings[0].gates.length, 2);
  const [s2, c2] = setup();
  c2.buildings.push({ id: 90, kind: 'tent', x: 0, z: -12, ry: 0, done: 1, hp: 60 });
  grow(s2, c2, 30);
  assert.equal(c2.rings[0].gates.length, 1);
});
