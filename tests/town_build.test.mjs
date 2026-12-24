import { test } from 'node:test';
import assert from 'node:assert';
import { buildOptions, canPlace, costOf, suggestSpot } from '../src/town/build.js';
import { townOrder } from '../src/town/index.js';
import { BUILDINGS, TOWN, WALLS, WORKS } from '../src/config/town.js';
import { load, save } from '../src/sim/index.js';
import { fakeMap, run, townGame } from './town_help.mjs';

const order = (s, o) => townOrder(s, { type: 'build', castle: s.castles[0].id, ...o });
const has = (s, kind) => s.castles[0].buildings.find((b) => b.kind === kind);
// Steps until `done` holds; answers the sim seconds it took.
function until(s, done, limit = 900) {
  const start = s.t;
  while (!done() && s.t - start < limit) run(s, 1);
  assert.ok(done(), 'never finished');
  return Math.round(s.t - start);
}
// A town with every need already met, so one job can be looked at on its own.
function grown({ map, wall = 'stone', r = 45 } = {}) {
  const s = townGame({ map, xp: 100000 });
  const c = s.castles[0];
  Object.assign(c.rings[0], { r, wall, hpMax: WALLS[wall].hp, hp: WALLS[wall].hp * 24, segs: new Array(24).fill(WALLS[wall].hp) });
  return s;
}
const stand = (s, kind, x, z) => {
  const c = s.castles[0];
  c.buildings.push({ id: 100 + c.buildings.length, kind, x, z, ry: 0, done: 1, hp: BUILDINGS[kind].hp });
};

test('the starting XP builds stakes, a barracks and a tent in under three minutes', () => {
  const s = townGame();
  const c = s.castles[0];
  const times = {};
  for (const kind of ['stakes', 'barracks', 'tent']) assert.ok(order(s, { kind, placed: false }).ok, kind);
  const done = { stakes: () => c.rings[0].wall === 'stakes', barracks: () => has(s, 'barracks').done >= 1, tent: () => has(s, 'tent').done >= 1 };
  const built = [];
  while (Object.keys(times).length < 3 && s.t < 180) {
    built.push(...run(s, 1).filter((e) => e.type === 'built').map((e) => e.kind));
    for (const [k, f] of Object.entries(done)) if (!times[k] && f()) times[k] = Math.round(s.t);
  }
  console.log('sim seconds to finish:', JSON.stringify(times));
  assert.equal(Object.keys(times).length, 3);
  assert.deepEqual(built.sort(), ['barracks', 'stakes', 'tent']);
});
test('rows say what can be built and why not, in plain words', () => {
  const s = townGame();
  const rows = Object.fromEntries(buildOptions(s).map((r) => [r.kind, r]));
  assert.ok(rows.tent.ok && rows.stakes.ok && !rows.yurt && !rows.palisade);
  assert.equal(rows.range.why, 'Needs a barracks');
  assert.equal(rows.house.why, 'Needs a stake fence');
  assert.equal(rows.tent.group, 'town');
  assert.equal(rows.moat.group, 'walls');
  for (const r of Object.values(rows)) assert.ok(r.name && r.what && !r.why.includes('_'), r.kind);
  s.sides[0].xp = 0;
  assert.equal(buildOptions(s).find((r) => r.kind === 'tent').why, 'Not enough XP');
});
test('a bad order is refused and nothing is charged', () => {
  const s = townGame();
  for (const kind of [undefined, 'none', 'constructor', '__proto__', 5]) assert.equal(order(s, { kind }).reason, 'unknown_kind');
  assert.equal(order(s, { kind: 'range' }).reason, 'needs_barracks');
  assert.equal(order(s, { kind: 'tent', x: 500, z: 500 }).reason, 'outside');
  assert.equal(order(s, { kind: 'palisade' }).reason, 'not_next');
  assert.equal(order(s, { kind: 'stakes', ring: 7 }).reason, 'bad_ring');
  s.castles[0].town.away = true;
  assert.equal(order(s, { kind: 'tent' }).reason, 'moving');
  assert.equal(s.sides[0].xp, TOWN.startXp);
});
test('buildings keep clear of each other, the wall and the way in', () => {
  const s = townGame();
  const c = s.castles[0];
  assert.equal(canPlace(s, c, 'tent', 0, 0).reason, 'overlap');
  assert.equal(canPlace(s, c, 'tent', 0, 19).reason, 'outside');
  assert.equal(canPlace(s, c, 'tent', 0, 11).reason, 'blocks_gate');
  assert.equal(canPlace(s, c, 'tent', NaN, 0).reason, 'bad_spot');
  assert.ok(canPlace(s, c, 'tent', 0, -11).ok);
  assert.deepEqual(suggestSpot(s, c, 'barracks'), suggestSpot(s, c, 'barracks'));
});
test('towers snap to the wall away from the gate, and a gatehouse to a gate', () => {
  const s = grown();
  const c = s.castles[0];
  const tower = canPlace(s, c, 'tower', -5, -12);
  assert.ok(tower.ok);
  assert.ok(Math.abs(Math.hypot(tower.x, tower.z) - 45) < 1e-6);
  assert.equal(canPlace(s, c, 'tower', 0, 30).reason, 'near_gate');
  const house = canPlace(s, c, 'gatehouse', 20, 20);
  assert.ok(Math.abs(house.x) < 1e-6 && Math.abs(house.z - 45) < 1e-6);
  stand(s, 'gatehouse', 0, 45);
  assert.equal(order(s, { kind: 'gatehouse', placed: false }).reason, 'no_gate');
});
test('cancel gives most of the XP back, only while unfinished', () => {
  const s = townGame();
  const { id } = order(s, { kind: 'tent', placed: false });
  order(s, { kind: 'stakes' });
  const c = s.castles[0];
  assert.ok(townOrder(s, { type: 'cancel', castle: c.id, id }).ok);
  assert.ok(townOrder(s, { type: 'cancel', castle: c.id, work: 0 }).ok);
  assert.equal(townOrder(s, { type: 'cancel', castle: c.id, id: c.buildings[0].id }).reason, 'finished');
  assert.equal(townOrder(s, { type: 'cancel', castle: c.id, id: 999 }).reason, 'no_job');
  const spent = BUILDINGS.tent.cost + costOf(c, 'stakes');
  assert.equal(s.sides[0].xp, TOWN.startXp - spent + Math.round(10 * TOWN.refundOnCancel) + Math.round(costOf(c, 'stakes') * TOWN.refundOnCancel));
});
test('a finished keep takes over from the yurt with the same share of health', () => {
  const s = grown();
  const c = s.castles[0];
  c.keepHp = c.keepMax / 2;
  assert.ok(order(s, { kind: 'keep', x: 0, z: 0 }).ok);
  until(s, () => c.keepMax === BUILDINGS.keep.hp);
  assert.ok(!has(s, 'yurt'));
  assert.ok(c.keepHp >= BUILDINGS.keep.hp / 2 && has(s, 'keep').hp === c.keepHp);
  assert.equal(c.stage, 'keep');
});
test('a moat needs water near, then fills with crocodiles', () => {
  const dry = grown();
  stand(dry, 'keep', -20, -20);
  assert.equal(order(dry, { kind: 'moat' }).reason, 'no_water');
  const s = grown({ map: fakeMap({ water: (x) => x > 70 }) });
  const c = s.castles[0];
  stand(s, 'keep', -20, -20);
  assert.ok(order(s, { kind: 'moat' }).ok);
  const moat = until(s, () => c.moat === 1);
  assert.ok(order(s, { kind: 'crocs' }).ok);
  until(s, () => c.crocs === WORKS.crocs.adds);
  console.log('sim seconds for a moat round 45 m with 8 folk:', moat);
  assert.equal(c.stage, 'moat');
});
test('a building with no health left is cleared away', () => {
  const s = townGame();
  order(s, { kind: 'tent', placed: false });
  has(s, 'tent').hp = 0;
  const seen = run(s, 0.1);
  assert.ok(!has(s, 'tent'));
  assert.equal(seen.find((e) => e.type === 'razed').kind, 'tent');
});
test('work half done survives a save and load and carries on the same', () => {
  const s = townGame();
  for (const kind of ['stakes', 'barracks', 'tent']) order(s, { kind, placed: false });
  run(s, 20);
  const back = load(save(s), { systems: s.systems });
  assert.deepEqual(back.castles, s.castles);
  run(s, 30);
  run(back, 30);
  assert.deepEqual(back.castles, s.castles);
});
test('the town leaves a walkway round what it places and keeps the yurt door clear', () => {
  for (const near of [undefined, { x: 2, z: 4 }, { x: -6, z: 6 }]) {
    const s = townGame({ xp: 1000 });
    const c = s.castles[0];
    const spot = suggestSpot(s, c, 'barracks', near);
    const clear = Math.hypot(spot.x - c.x, spot.z - c.z) - BUILDINGS.yurt.r - BUILDINGS.barracks.r;
    assert.ok(clear >= TOWN.walkway - 1e-9, `${clear}`);
    assert.ok(spot.z < 0 || Math.abs(spot.x) >= BUILDINGS.barracks.r + TOWN.forecourt.half - 1e-9, `in front of the door at ${spot.x}, ${spot.z}`);
  }
});
test('a gate on tight ground still takes a gatehouse, so a great castle is never out of reach', () => {
  // dry only in a lane three metres wide under the gate, whichever way it is turned
  const s = townGame({ xp: 9000, map: fakeMap({ slope: (x, z) => (Math.abs(x) > 1.5 && Math.hypot(x, z) > 13 ? 2 : 0) }) });
  const c = s.castles[0];
  Object.assign(c.rings[0], { wall: 'stone' });
  const got = townOrder(s, { type: 'build', kind: 'gatehouse', placed: false });
  assert.equal(got.ok, true, got.reason);
});
test('ground kept free round a gate is enough for a gatehouse', () => {
  assert.ok(TOWN.gateApron >= BUILDINGS.gatehouse.r + TOWN.gap);
});
