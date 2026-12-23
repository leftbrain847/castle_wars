import { test } from 'node:test';
import assert from 'node:assert';
import { townOrder } from '../src/town/index.js';
import { addPeople } from '../src/town/people.js';
import { armySize, recruitOptions, refreshUnlocks } from '../src/town/recruit.js';
import { BUILDINGS, MUSTER, RECRUITS } from '../src/config/town.js';
import { armyLine } from '../src/ui/build_logic.js';
import { rules } from '../src/rules.js';
import { fakeMap, run, townGame } from './town_help.mjs';

const put = (c, kind, dx = 8, dz = 0) => c.buildings.push({ id: 100 + c.buildings.length, kind, x: c.x + dx, z: c.z + dz, ry: 0, done: 1, hp: BUILDINGS[kind].hp });
const hire = (s, kind, side = 0) => townOrder(s, { type: 'recruit', kind }, side);

function barracksTown(options) {
  const s = townGame({ xp: 200, ...options });
  const c = s.castles[0];
  c.town.people.length = 0;
  put(c, 'barracks');
  return { s, c };
}

test('a barracks trains spearmen outside the gate and charges for them', () => {
  const { s, c } = barracksTown();
  const got = hire(s, 'spear');
  assert.equal(got.ok, true);
  assert.equal(got.count, RECRUITS.spear.squad);
  assert.equal(s.sides[0].xp, 200 - RECRUITS.spear.cost);
  assert.ok(Math.hypot(got.x - c.x, got.z - c.z) > c.rings[0].r);
  assert.ok(Math.abs(got.h - c.rings[0].gates[0]) < 1e-9);
});
test('the order makes a squad in the game', () => {
  const { s } = barracksTown();
  const before = s.squads.length;
  run(s, 0.1, [{ type: 'recruit', kind: 'spear' }]);
  assert.equal(s.squads.length, before + 1);
});
test('squads do not form up in water', () => {
  const { s } = barracksTown({ map: fakeMap({ water: (x, z) => z > 17 }) });
  const got = hire(s, 'spear');
  assert.equal(got.ok, true);
  assert.ok(!s.map.isWater(got.x, got.z));
});
test('refused recruits say why and charge nothing', () => {
  const { s, c } = barracksTown();
  for (const kind of [undefined, NaN, 'dragon', 'constructor', '__proto__']) assert.equal(hire(s, kind).reason, 'unknown_kind');
  assert.equal(hire(s, 'archer').reason, 'locked');
  assert.equal(hire(s, 'sword').reason, 'locked');
  c.town.flat = 1;
  assert.equal(hire(s, 'spear').reason, 'full');
  assert.equal(s.sides[0].xp, 200);
  c.town.flat = 700;
  s.sides[0].xp = 1;
  assert.equal(hire(s, 'spear').reason, 'xp');
  c.town.away = true;
  assert.equal(hire(s, 'spear').reason, 'moving');
});
test('the army list names what is missing', () => {
  const { s, c } = barracksTown();
  const rows = Object.fromEntries(recruitOptions(s, c).map((r) => [r.kind, r]));
  assert.equal(rows.spear.ok, true);
  assert.equal(rows.spear.group, 'army');
  assert.equal(rows.archer.why, 'Needs an archery range');
  assert.equal(rows.sword.why, 'Needs a palisade');
});
test("the player's unlocks follow the buildings, leaving other names alone", () => {
  const { s, c } = barracksTown();
  s.sides[0].unlocked.add('wizard');
  refreshUnlocks(s, c);
  assert.deepEqual([...s.sides[0].unlocked].sort(), ['spear', 'wizard']);
  c.buildings.pop();
  refreshUnlocks(s, c);
  assert.deepEqual([...s.sides[0].unlocked], ['wizard']);
});
test('an enemy castle needs both its own barracks and the unlock, and its list is left alone', () => {
  const { s } = barracksTown();
  townOrder(s, { type: 'found', x: 100, z: 100, xp: 0 }, 1);
  const theirs = s.castles[1];
  put(theirs, 'barracks');
  s.sides[1].xp = 100;
  assert.equal(hire(s, 'spear', 1).reason, 'locked');
  s.sides[1].unlocked.add('spear');
  s.sides[1].unlocked.add('cavalry');
  assert.equal(hire(s, 'spear', 1).ok, true);
  assert.equal(s.sides[1].xp, 100 - RECRUITS.spear.cost);
  refreshUnlocks(s, theirs);
  assert.ok(s.sides[1].unlocked.has('cavalry'));
});
test('a town keeps only as many squads as its people can feed, and more people allow more', () => {
  const { s, c } = barracksTown({ xp: 5000 });
  c.town.flat = 1e6; // room is not the question here
  const { limit } = armySize(s, c);
  assert.equal(limit, MUSTER.army.base + Math.floor(c.town.people.length / MUSTER.army.peoplePerSquad));
  let last;
  for (let i = 0; i < 12; i++) last = run(s, 0.1, [{ type: 'recruit', kind: 'spear' }]).find((e) => e.type === 'refused') ?? last;
  assert.equal(armySize(s, c).squads, limit);
  assert.equal(last.why, 'army_full');
  const xp = s.sides[0].xp;
  assert.equal(hire(s, 'spear').ok, false);
  assert.equal(s.sides[0].xp, xp);
  addPeople(s, c, MUSTER.army.peoplePerSquad);
  assert.equal(hire(s, 'spear').ok, true);
  addPeople(s, c, 100);
  assert.equal(armySize(s, c).limit, MUSTER.army.most);
});
test('the Army tab can say how many squads the town keeps', () => {
  assert.equal(armyLine(townGame({ at: null }), rules), '');
  const { s, c } = barracksTown();
  const { squads, limit } = armySize(s, c);
  assert.ok(armyLine(s, rules).startsWith(`${squads} of ${limit} squads`), armyLine(s, rules));
});
