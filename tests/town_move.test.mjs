import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hurtCaravan, moveReport, townOrder } from '../src/town/index.js';
import { BUILDINGS, CROWD, MOVE, TOWN, WALLS } from '../src/config/town.js';
import { load, save, step } from '../src/sim/index.js';
import { findPath } from '../src/map/path.js';
import { makeRing } from '../src/town/util.js';
import { crowding } from '../src/town/crowd.js';
import { addPeople } from '../src/town/people.js';
import { addEnemies, fakeMap, run, townGame } from './town_help.mjs';

function put(c, kind, x, z, done = 1) {
  const b = { id: ++c.town.nextId, kind, x, z, ry: 0, done, hp: BUILDINGS[kind].hp };
  c.buildings.push(b);
  return b;
}
function setup({ tents = 2, ...opts } = {}) {
  const s = townGame({ xp: 500, ...opts });
  const c = s.castles[0];
  for (let i = 0; i < tents; i++) put(c, 'tent', Math.sin(i) * 9, Math.cos(i) * 9);
  for (let i = 0; i < 6; i++) c.town.people.push({ id: 900 + i, x: i, z: 5, h: 0, speed: 0, act: 'idle', actT: 0, job: 1 });
  return [s, c];
}
const go = (s, c, x = 120, z = 0) => townOrder(s, { type: 'move', castle: c.id, x, z }, c.side);
// Steps until the caravan reaches `phase` (null: until it is gone). Returns the events seen.
function until(s, phase, each) {
  const seen = [];
  for (let i = 0; i < 4000 && (s.caravan?.phase ?? null) !== phase; i++) {
    step(s, 0.1);
    seen.push(...s.events);
    each?.();
  }
  assert.equal(s.caravan?.phase ?? null, phase);
  return seen;
}
const kinds = (c) => c.buildings.map((b) => b.kind).sort();

test('a move takes the town across and sets it up again', () => {
  const [s, c] = setup();
  put(c, 'granary', -8, -5);
  assert.equal(go(s, c).ok, true);
  assert.equal(s.sides[0].xp, 500 - MOVE.cost);
  assert.equal(c.town.away, true);
  const seen = until(s, null);
  assert.ok(seen.some((e) => e.type === 'moved' && e.castle === c.id));
  assert.deepEqual([c.x, c.z, c.town.away], [120, 0, false]);
  assert.deepEqual(kinds(c), ['granary', 'tent', 'tent', 'yurt']);
  assert.deepEqual(c.rings.map((g) => [g.r, g.wall]), [[TOWN.startRing, 'none']]);
  assert.ok(c.town.people.every((p) => Math.hypot(p.x - 120, p.z) <= TOWN.startRing && p.job === null));
  for (const a of c.buildings) {
    for (const b of c.buildings) {
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= BUILDINGS[a.kind].r + BUILDINGS[b.kind].r);
    }
  }
});

test('the train moves smoothly, people walk with it and the castle follows in hops', () => {
  const [s, c] = setup({ tents: 10 });
  go(s, c);
  until(s, 'walk');
  const spots = new Set();
  run(s, 30);
  const before = s.caravan.carts.map((k) => ({ x: k.x, z: k.z }));
  step(s, 0.1);
  s.caravan.carts.forEach((k, i) => assert.ok(Math.hypot(k.x - before[i].x, k.z - before[i].z) < MOVE.speed * 0.11));
  assert.ok(c.town.people.every((p) => p.act === 'walk' || p.act === 'idle'));
  assert.ok(c.town.people.some((p) => p.act === 'walk' && Math.abs(p.z) > 1));
  until(s, 'unpack', () => {
    spots.add(c.x);
    if (s.caravan?.phase === 'walk') assert.ok(Math.hypot(c.x - s.caravan.x, c.z - s.caravan.z) <= MOVE.anchorHop);
  });
  assert.ok(spots.size < 10, `${spots.size} hops`);
});

test('stone stays behind as a ruin and pays back its share', () => {
  const [s, c] = setup();
  c.rings = [makeRing(15, [0], 'stakes')];
  put(c, 'barracks', 0, -8);
  put(c, 'well', 8, 0, 0.5);
  const stakes = WALLS.stakes.costPerM * 2 * Math.PI * 15;
  const back = Math.round(MOVE.refund * (stakes + BUILDINGS.barracks.cost + BUILDINGS.well.cost * 0.5));
  assert.equal(moveReport(s, c.id, 120, 0).back, back);
  go(s, c);
  until(s, 'walk');
  assert.equal(s.sides[0].xp, 500 - MOVE.cost + back);
  const ruin = c.town.ruins[0];
  assert.deepEqual([ruin.x, ruin.z, ruin.rings[0].wall], [0, 0, 'stakes']);
  assert.deepEqual(ruin.buildings.map((b) => b.kind).sort(), ['barracks', 'well']);
  assert.equal(c.buildings.length, 0);
});

test('a keep is left behind and the castle is a yurt again', () => {
  const [s, c] = setup({ tents: 0 });
  c.buildings = [];
  put(c, 'keep', 0, 0);
  c.keepMax = BUILDINGS.keep.hp;
  c.keepHp = c.keepMax / 2;
  go(s, c);
  until(s, null);
  assert.deepEqual(kinds(c), ['yurt']);
  assert.deepEqual([c.keepMax, c.keepHp], [BUILDINGS.yurt.hp, BUILDINGS.yurt.hp / 2]);
});

test('many tents share carts, and what will not fit pays its cost back', () => {
  const [s, c] = setup({ tents: 30 });
  go(s, c);
  assert.ok(s.caravan.carts.length <= MOVE.maxCarts);
  until(s, null);
  const kept = c.buildings.length - 1;
  assert.ok(kept > 5 && kept < 30, `${kept} tents fitted`);
  assert.equal(s.sides[0].xp, 500 - MOVE.cost + (30 - kept) * BUILDINGS.tent.cost);
});

test('a damaged cart gives damaged buildings and a lost cart gives nothing', () => {
  const [s, c] = setup({ tents: 4 });
  go(s, c);
  until(s, 'walk');
  hurtCaravan(s, 1, MOVE.cartHp / 2);
  hurtCaravan(s, 2, MOVE.cartHp * 2);
  assert.deepEqual([s.events.at(-1).type, s.events.at(-1).kind], ['cart_lost', 'tent']);
  until(s, null);
  assert.deepEqual(c.buildings.filter((b) => b.kind === 'tent').map((b) => b.hp), [30, 30]);
});

test('losing the heart cart loses the game', () => {
  const [s, c] = setup();
  go(s, c);
  until(s, 'walk');
  hurtCaravan(s, 0, MOVE.heartCartHp);
  step(s, 0.1);
  assert.deepEqual([c.keepHp, s.status, s.caravan], [0, 'lost', null]);
});

test('enemies beside a cart hack at it', () => {
  const [s, c] = setup();
  go(s, c);
  until(s, 'walk');
  const cart = s.caravan.carts[0];
  addEnemies(s, 3, cart.x, cart.z + 0.5);
  run(s, 1);
  assert.ok(cart.hp < cart.hpMax);
  assert.ok(Math.abs(c.keepHp / c.keepMax - cart.hp / cart.hpMax) < 1e-9);
});

test('moves that cannot happen are refused without charge', () => {
  const map = fakeMap({ water: (x) => x > 195 && x < 205, slope: (x) => (x < -100 ? 2 : 0) });
  const [s, c] = setup({ map });
  const cases = [[NaN, 0, 'bad_spot'], ['120', 0, 'bad_spot'], [20, 0, 'too_close'], [200, 0, 'water'],
    [-150, 0, 'steep'], [295, 0, 'off_map']];
  for (const [x, z, why] of cases) assert.equal(go(s, c, x, z).reason, why);
  assert.equal(go(s, c, 250, 0).reason, 'no_route'); // straight across the river
  addEnemies(s, 1, 2, 2);
  assert.equal(go(s, c, 0, 120).reason, 'enemies_inside');
  assert.equal(moveReport(s, c.id, 0, 120).why, MOVE.why.enemies_inside);
  s.units.hp[s.units.n - 1] = 0;
  assert.equal(s.sides[0].xp, 500);
  assert.equal(go(s, c, 0, 120).ok, true);
  assert.equal(go(s, c, 0, -120).reason, 'caravan_out');
  assert.equal(hurtCaravan(s, 99, 5), undefined);
  hurtCaravan(s, '__proto__', 5);
});

test('enemies outside the walls do not stop a move, and a neighbour does not allow one onto it', () => {
  const [s, c] = setup();
  townOrder(s, { type: 'found', x: 100, z: 100 }, 1);
  assert.equal(go(s, c, 100, 100).reason, 'overlap');
  addEnemies(s, 3, 30, 0);
  assert.equal(go(s, c, 0, 120).ok, true);
});

test('saving in any phase carries on exactly the same', () => {
  for (const seconds of [3, MOVE.packSec + 0.5, 40, MOVE.packSec + 120 / MOVE.speed + 3]) {
    const [s, c] = setup({ tents: 7 });
    go(s, c);
    run(s, seconds);
    assert.ok(s.caravan, `still out at ${seconds}`);
    const back = load(save(s), { systems: s.systems });
    run(s, 100);
    run(back, 100);
    assert.equal(s.caravan, null);
    assert.equal(save(back), save(s), `saved at ${seconds}`);
  }
});

// A round lake between the two sites, in the shape the real path finder reads.
function lakeMap(size = 600, cell = 2) {
  const n = size / cell + 1;
  const wet = (x, z) => Math.hypot(x - 70, z) < 35;
  const walk = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) walk[j * n + i] = wet(i * cell - size / 2, j * cell - size / 2) ? 0 : 1;
  return { ...fakeMap({ water: wet }), n, h: new Float32Array(n * n), walk, forest: { density: new Float32Array(n * n) } };
}

test('a caravan walks round a lake with the real path finder', () => {
  const map = lakeMap();
  const [s, c] = setup({ map });
  s.systems.findPath = findPath;
  assert.equal(go(s, c, 140, 0).ok, true);
  assert.ok(s.caravan.len > 150, `${s.caravan.len} m`);
  until(s, null, () => s.caravan?.carts.forEach((k) => {
    if (s.caravan.phase === 'walk') assert.ok(!map.isWater(k.x, k.z), `wet at ${k.x},${k.z}`);
  }));
  assert.deepEqual([c.x, c.z], [140, 0]);
});
test('a big town that moves has ground and a bed for everyone at the other end', () => {
  const s = townGame({ xp: 5000 });
  const c = s.castles[0];
  c.rings.push(makeRing(38, [0]));
  addPeople(s, c, 80);
  for (let i = 0; i < 10; i++) c.buildings.push({ id: 200 + i, kind: 'house', x: 26 * Math.sin(i * 0.6), z: 26 * Math.cos(i * 0.6), ry: 0, done: 1, hp: 180 });
  const n = c.town.people.length;
  assert.equal(townOrder(s, { type: 'move', castle: c.id, x: 120, z: 0 }).ok, true);
  for (let i = 0; i < 4000 && s.caravan; i++) run(s, 0.1);
  assert.equal(s.caravan, null);
  const { people, homes, level } = crowding(c);
  assert.equal(people, n);
  assert.ok(homes + CROWD.overLeast >= people, `${people}/${homes}`);
  assert.ok(level < 0.8, `level ${level}`);
  const free = c.buildings.filter((b) => b.kind === 'tent' && b.paid === 0);
  assert.ok(free.length > 0);
});
