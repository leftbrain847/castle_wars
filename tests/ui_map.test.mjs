import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI } from '../src/config/ui.js';
import { PROBLEMS } from '../src/config/town.js';
import { KIND, MAP } from '../src/config/map.js';
import { newGame, save, step } from '../src/sim/index.js';
import { ICONS } from '../src/ui/icons.js';
import { attackNews, compass, describeSave, fromMap, minutes, paintGround, tally, toMap } from '../src/ui/map_logic.js';
import { fakeMap } from './ui_demo/fake.js';

test('every town problem has words, a verb and an icon', () => {
  for (const k of Object.keys(PROBLEMS.kinds)) { assert.equal(UI.problems[k]?.length, 2, k); assert.ok(ICONS.includes(k), k); }
});
test('every kind of ground has a colour', () => assert.equal(UI.minimap.kinds.length, Object.keys(KIND).length));
test('compass: z runs south, x runs east', () => {
  assert.deepEqual([[0, -9], [9, 0], [0, 9], [-9, 0], [9, -9], [-9, 9]].map(([x, z]) => compass(x, z)), ['north', 'east', 'south', 'west', 'north-east', 'south-west']);
});
test('the attack notice says how big and from where', () => {
  const state = { castles: [{ id: 4, x: 10, z: 10 }], sides: [{ castleId: 4 }] };
  assert.equal(attackNews({ type: 'attack_coming', size: 'large', x: 10, z: -200 }, state), 'A large force is coming from the north.');
  assert.equal(attackNews({ type: 'recruited' }, state), null);
});
test('the painted map puts water where the map has it', () => {
  const map = fakeMap(), n = 40, px = paintGround(map, n), water = [0x3f, 0x82, 0x99];
  let wet = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const is = map.isWater((i + 0.5) * map.size / n - map.size / 2, (j + 0.5) * map.size / n - map.size / 2), k = (j * n + i) * 4;
    assert.equal(water.every((v, a) => px[k + a] === v), is); wet += is;
  }
  assert.ok(wet > 0);
});
test('a tap on the map comes back to the same place, and stays on it', () => {
  const map = { size: MAP.size }, [u, v] = toMap(map, 120, -40, 1), p = fromMap(map, u, v);
  assert.ok(Math.abs(p.x - 120) < 1e-9 && Math.abs(p.z + 40) < 1e-9);
  assert.deepEqual(fromMap(map, -3, 9), { x: -MAP.size / 2, z: MAP.size / 2 });
});
test('a real save is described; a finished, unstarted or broken one is not offered', () => {
  const s = newGame({ seed: 3 });
  assert.equal(describeSave(save(s)), null);
  step(s, 0.1, [{ type: 'found', x: 0, z: 0 }]);
  assert.equal(s.status, 'play'); s.t = 14 * 60 + 5;
  assert.equal(describeSave(save(s)), '14 minutes in');
  s.status = 'lost';
  assert.equal(describeSave(save(s)), null);
  assert.equal(describeSave('{oops'), null);
  assert.equal(minutes(61), '1 minute');
  assert.equal(tally({ t: 5, director: {} }).waves, 0);
  assert.equal(tally({ t: 5, director: { wave: 6 } }).waves, 6);
});
