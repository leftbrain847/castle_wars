import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI } from '../src/config/ui.js';
import { KINDS } from '../src/config/battle.js';
import { ACT } from '../src/sim/state.js';
import { step } from '../src/sim/index.js';
import { doing, fightingSquads, kindName, pickPin, spreadFlags, squadName } from '../src/ui/squad_logic.js';
import { makeFake } from './ui_demo/fake.js';

const play = () => { const s = makeFake({}); step(s, 0.1, [{ type: 'found', x: 0, z: 0 }]); assert.equal(s.status, 'play'); return s; };

test('every kind of unit has a name on its card', () => {
  for (const k of Object.values(KINDS)) if (k.id) assert.ok(UI.squads.names[k.name], k.name);
  assert.equal(squadName({ kind: KINDS.archer.id }), 'Archers');
  assert.equal(kindName('spear'), 'spear');
});
test('the card says what the squad is doing', () => {
  const q = { x: 0, z: 0, order: 'hold', flag: null, broken: false };
  assert.equal(doing(q), 'hold');
  assert.equal(doing({ ...q, flag: { x: 50, z: 0 } }), 'march');
  assert.equal(doing({ ...q, flag: { x: 2, z: 0 } }), 'hold');
  assert.equal(doing({ ...q, flag: { x: 50, z: 0 } }, true), 'fight');
  assert.equal(doing({ ...q, order: 'fall_back' }, true), 'back');
  assert.equal(doing({ ...q, broken: true, order: 'fall_back' }), 'broken');
});
test('only living fighters make a squad count as fighting', () => {
  const s = play(), u = s.units, [a, b] = s.squads, acts = new Set([ACT.attack, ACT.shoot]);
  const first = (q) => { for (let i = 0; i < u.n; i++) if (u.squad[i] === q.id) return i; };
  u.act[first(a)] = ACT.attack; u.act[first(b)] = ACT.shoot; u.hp[first(b)] = 0;
  assert.deepEqual([...fightingSquads(u, acts, new Set([99]))], [a.id]);
});
test('a tap picks the nearest squad it can see, or none', () => {
  const pins = [{ id: 1, sx: 100, sy: 100, seen: true }, { id: 2, sx: 120, sy: 100, seen: true }, { id: 3, sx: 112, sy: 100, seen: false }];
  assert.equal(pickPin(pins, 113, 100, 46).id, 2);
  assert.equal(pickPin(pins, 300, 300, 46), null);
});
test('sending everyone gives each squad its own flag, in the order they stand', () => {
  const qs = [{ id: 1, x: 10, z: 0 }, { id: 2, x: -10, z: 0 }, { id: 3, x: 0, z: 0 }];
  const f = spreadFlags(qs, 0, 100, 9), x = Object.fromEntries(f.map((k) => [k.squad, k.x]));
  assert.ok(x[2] < x[3] && x[3] < x[1], 'nobody crosses over');
  assert.ok(f.every((k) => Math.abs(k.z - 100) < 1e-6));
  assert.deepEqual(spreadFlags([qs[0]], 5, 6), [{ squad: 1, x: 5, z: 6 }]);
  const same = spreadFlags([{ id: 1, x: 5, z: 6 }], 5, 6)[0];
  assert.ok(Number.isFinite(same.x) && Number.isFinite(same.z));
});
test('the sim accepts the flags the HUD plants', () => {
  const s = play(), own = s.squads.filter((q) => q.side === 0);
  step(s, 0.1, spreadFlags(own, 20, 60).map((f) => ({ type: 'flag', ...f, order: 'march' })));
  assert.ok(!s.events.some((e) => e.type === 'refused'));
  for (const q of own) assert.ok(q.flag && Math.hypot(q.flag.x - 20, q.flag.z - 60) < 30);
});
