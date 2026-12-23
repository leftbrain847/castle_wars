import { test } from 'node:test';
import assert from 'node:assert';
import { townOrder } from '../src/town/index.js';
import { BUILDINGS, RECRUITS, STAGES, TOWN, WALLS, WORKS } from '../src/config/town.js';
import { missing, stageOf } from '../src/town/util.js';
import { load, save } from '../src/sim/index.js';
import { fakeMap, run, townGame } from './town_help.mjs';

test('planting the yurt makes a castle and pays the starting XP', () => {
  const s = townGame({ at: { x: 10, z: -4 } });
  const c = s.castles[0];
  assert.equal(c.buildings[0].kind, 'yurt');
  assert.equal(stageOf(c), 'yurt');
  assert.equal(s.sides[0].xp, TOWN.startXp);
  assert.equal(s.sides[0].castleId, c.id);
  run(s, 2);
  assert.equal(s.status, 'play');
});
test('no yurt in a lake or on a cliff', () => {
  for (const [map, why] of [[fakeMap({ water: () => true }), 'water'], [fakeMap({ slope: () => 2 }), 'steep']]) {
    const s = townGame({ map, at: null });
    const seen = run(s, 0.1, [{ type: 'found', x: 0, z: 0 }]);
    assert.equal(seen[0].why, why);
    assert.equal(s.castles.length, 0);
  }
});
test("one side cannot order another side's castle", () => {
  const s = townGame();
  assert.equal(townOrder(s, { type: 'build', castle: s.castles[0].id, kind: 'tent' }, 1).reason, 'not_yours');
});
test('a town survives a save and load', () => {
  const s = townGame();
  const back = load(save(s), { systems: s.systems });
  assert.deepEqual(back.castles, s.castles);
});
test('every need in the config names something that exists', () => {
  const known = (n) => n === 'moat' || (n.startsWith('stage:') ? STAGES.includes(n.slice(6)) : n in BUILDINGS);
  for (const t of [BUILDINGS, WALLS, WORKS, RECRUITS]) for (const [k, v] of Object.entries(t)) for (const n of v.needs || []) assert.ok(known(n), `${k} needs ${n}`);
  for (const [k, v] of Object.entries(RECRUITS)) { assert.ok(v.from in BUILDINGS, k); assert.ok(v.cost > 0 && v.squad > 0, k); }
});
test('a moat round an older wall still counts as having a moat', () => {
  const s = townGame();
  const c = s.castles[0];
  assert.equal(missing(c, ['moat']), 'moat');
  c.rings[0].moat = true;
  assert.equal(missing(c, ['moat']), null);
});
test('the gate faces the way it is asked to, or the nearest way that is dry', () => {
  const s = townGame({ at: { x: 0, z: 0, gateAngle: Math.PI } });
  assert.equal(s.castles[0].rings[0].gates[0], Math.PI);
  assert.equal(s.castles[0].buildings[0].ry, Math.PI);
  const wet = townGame({ map: fakeMap({ water: (x, z) => z > 12 && Math.abs(x) < 6 }) });
  const g = wet.castles[0].rings[0].gates[0];
  assert.ok(g !== 0 && !wet.map.isWater(Math.sin(g) * 18, Math.cos(g) * 18), `${g}`);
  assert.equal(townGame({ at: { x: 0, z: 0, gateAngle: NaN } }).castles[0].rings[0].gates[0], 0);
});
