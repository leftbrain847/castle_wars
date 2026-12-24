import { test } from 'node:test';
import assert from 'node:assert';
import { AGES } from '../src/config/ages.js';
import { KINDS } from '../src/config/battle.js';
import { BUILDINGS, LATER_RECRUITS, RECRUITS } from '../src/config/town.js';
import { townOrder } from '../src/town/index.js';
import { recruitOptions, recruitSpec, refreshUnlocks } from '../src/town/recruit.js';
import { townGame } from './town_help.mjs';

const later = Object.keys(LATER_RECRUITS);
const ageOf = (kind) => AGES.findIndex((a) => a.id === LATER_RECRUITS[kind].age);
function town(age) {
  const s = townGame({ xp: 1000 });
  const c = s.castles[0];
  for (const kind of ['barracks', 'range', 'workshop']) c.buildings.push({ id: 100 + c.buildings.length, kind, x: 8, z: 0, ry: 0, done: 1, hp: BUILDINGS[kind].hp });
  c.rings[0].wall = 'palisade';
  s.clock.age = age;
  return { s, c };
}

test('in the first age the list is the medieval one, and guns are unknown', () => {
  const { s, c } = town(0);
  assert.deepEqual(recruitOptions(s, c).map((r) => r.kind), Object.keys(RECRUITS));
  for (const kind of later) assert.equal(townOrder(s, { type: 'recruit', kind }).reason, 'unknown_kind');
});
test('later units name a real age and trainer, and cost what the battle says', () => {
  for (const kind of later) {
    assert.ok(ageOf(kind) > 0, kind);
    assert.ok(LATER_RECRUITS[kind].from in BUILDINGS, kind);
    if (KINDS[kind]) assert.deepEqual([KINDS[kind].cost, KINDS[kind].squad], [LATER_RECRUITS[kind].cost, LATER_RECRUITS[kind].squad], kind);
  }
});
test('once their age opens, units the battle knows are trained where the table says, and no others', () => {
  for (const kind of later) {
    const { s, c } = town(ageOf(kind));
    const known = kind in KINDS;
    assert.equal(recruitOptions(s, c).some((r) => r.kind === kind && r.ok), known, kind);
    assert.equal(!!recruitSpec(s, kind), known);
    if (!known) continue;
    const got = townOrder(s, { type: 'recruit', kind });
    assert.deepEqual([got.ok, got.count, s.sides[0].xp], [true, LATER_RECRUITS[kind].squad, 1000 - LATER_RECRUITS[kind].cost]);
    c.buildings = c.buildings.filter((b) => b.kind !== LATER_RECRUITS[kind].from);
    assert.equal(townOrder(s, { type: 'recruit', kind }).reason, 'locked');
  }
});
test("the town leaves the age clock's unlocks alone", () => {
  const { s, c } = town(2);
  for (const kind of later) s.sides[0].unlocked.add(kind);
  refreshUnlocks(s, c);
  for (const kind of later) assert.ok(s.sides[0].unlocked.has(kind), kind);
});
