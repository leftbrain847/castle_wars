import { test } from 'node:test';
import assert from 'node:assert';
import { ENEMY } from '../src/config/enemy.js';
import { kill, newState, recruits, run } from './enemy_helpers.mjs';

test('the attackers count follows the attack and ignores everyone else on that side', () => {
  const state = newState();
  assert.equal(state.director.attackers, 0);
  const log = run(state, (ENEMY.waves.first + 10) / 60, { life: 1e9 });
  const soldiers = recruits(log).length * 10; // the first attack is all spears, ten to a squad
  assert.equal(state.director.attackers, soldiers);
  // a garrison: same side, in no attack
  const u = state.units, i = u.n++;
  u.hp[i] = 1; u.side[i] = 1; u.squad[i] = 999;
  state.squads.push({ id: 999, side: 1, kind: 1, order: 'march', flag: null, broken: false });
  run(state, 2 / 60, { life: 1e9 });
  assert.equal(state.director.attackers, soldiers);
  kill(state, state.director.waves[0].squads.map((s) => s.id));
  run(state, 2 / 60, { life: 1e9 });
  assert.equal(state.director.attackers, 0);
});
