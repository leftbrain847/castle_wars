import { test } from 'node:test';
import assert from 'node:assert';
import { townOrder, townStep } from '../src/town/index.js';
import { BUILDINGS, RECRUITS, STAGES, TOWN, WALLS, WORKS } from '../src/config/town.js';
import { stageOf } from '../src/town/util.js';
import { fakeMap, fakeState, run } from './town_help.mjs';

test('planting the yurt makes a castle and pays the starting XP', () => {
  const s = fakeState();
  assert.equal(townOrder(s, { type: 'found', x: 10, z: -4 }).ok, true);
  const c = s.castles[0];
  assert.equal(c.buildings[0].kind, 'yurt');
  assert.equal(stageOf(c), 'yurt');
  assert.equal(s.sides[0].xp, TOWN.startXp);
  assert.equal(s.sides[0].castleId, c.id);
  run(s, 2, townStep);
});
test('no yurt in a lake or on a cliff', () => {
  assert.equal(townOrder(fakeState({ map: fakeMap({ water: () => true }) }), { type: 'found', x: 0, z: 0 }).reason, 'water');
  assert.equal(townOrder(fakeState({ map: fakeMap({ slope: () => 2 }) }), { type: 'found', x: 0, z: 0 }).reason, 'steep');
});
test("one side cannot order another side's castle", () => {
  const s = fakeState();
  townOrder(s, { type: 'found', x: 0, z: 0 });
  assert.equal(townOrder(s, { type: 'build', castle: 0, kind: 'tent' }, 1).reason, 'not_yours');
});
test('every need in the config names something that exists', () => {
  const known = (n) => n === 'moat' || (n.startsWith('stage:') ? STAGES.includes(n.slice(6)) : n in BUILDINGS);
  for (const t of [BUILDINGS, WALLS, WORKS, RECRUITS]) for (const [k, v] of Object.entries(t)) for (const n of v.needs || []) assert.ok(known(n), `${k} needs ${n}`);
  for (const [k, v] of Object.entries(RECRUITS)) assert.ok(v.from in BUILDINGS, k);
});
