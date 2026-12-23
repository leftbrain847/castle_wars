// The director in the real sim, not the fake one: its orders must be accepted, paid for and obeyed.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step, save, load } from '../src/sim/index.js';
import { STEP, KINDS } from '../src/config/battle.js';

function start(seed) {
  const state = newGame({ seed });
  step(state, STEP, [{ type: 'found', x: 0, z: 0 }]);
  assert.equal(state.status, 'play', `seed ${seed} founded`);
  return state;
}

test('the first wave musters at the edge, is paid for and walks at the castle', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const state = start(seed);
    const seen = [];
    let squad = null;
    let before = 0;
    let far = 0;
    let near = Infinity;
    while (state.t < 420 && state.status === 'play') {
      before = state.sides[1].xp;
      step(state);
      for (const e of state.events) {
        seen.push(e.type);
        assert.notEqual(e.type, 'refused', `seed ${seed}: ${JSON.stringify(e)}`);
      }
      const mine = state.squads.find((s) => s.side === 1);
      if (mine && !squad) {
        squad = mine.id;
        assert.equal(mine.kind, KINDS.spear.id);
        assert.ok(state.sides[1].xp < before, 'the squad was paid for');
        far = Math.hypot(mine.x, mine.z);
      }
      if (squad && mine?.id === squad) near = Math.min(near, Math.hypot(mine.x, mine.z));
    }
    assert.ok(seen.indexOf('attack_coming') < seen.indexOf('attack_started') && seen.includes('attack_coming'), `seed ${seed}`);
    assert.ok(far > 100, `seed ${seed}: mustered ${far} m out`);
    assert.ok(near < 40, `seed ${seed}: came within ${near} m`);
  }
});

test('a game saved in the middle of a wave carries on the same', () => {
  const a = start(4);
  while (!a.director.waves.length && a.t < 400) step(a);
  for (let i = 0; i < 100; i++) step(a);
  const b = load(save(a));
  for (let i = 0; i < 2000; i++) { step(a); step(b); }
  assert.equal(save(b), save(a));
});
