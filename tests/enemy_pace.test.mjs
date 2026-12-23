// The pace of the first minutes, and nobody left standing about.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/game.js';
import { castleSites } from '../src/map/index.js';
import { ENEMY } from '../src/config/enemy.js';
import { nearest, reach } from '../src/enemy/ground.js';
import { newState, run, step as fakeStep } from './enemy_helpers.mjs';

test('attackers come from the part of the edge with the shortest walk', () => {
  const state = newState();
  const { edge } = reach(state.map, state.castles[0]);
  const near = nearest(edge, ENEMY.waves.nearShare);
  const longest = Math.max(...near.map((s) => s.walk));
  assert.ok(near.length >= edge.length * ENEMY.waves.nearShare);
  assert.ok(edge.filter((s) => !near.includes(s)).every((s) => s.walk >= longest));
});

test('on the real map the first enemies are at the walls within five minutes', () => {
  for (const seed of [2, 5]) {
    const state = newGame({ seed });
    const [site] = castleSites(state.map);
    step(state, 0.1, [{ type: 'found', x: site.x, z: site.z }]);
    assert.equal(state.status, 'play');
    let arrived = null;
    while (state.t < 300 && arrived === null) {
      step(state);
      if (state.squads.some((q) => q.side === 1 && q.n && Math.hypot(q.x - site.x, q.z - site.z) < 60)) arrived = state.t;
    }
    assert.ok(arrived > 90, `seed ${seed}: ${arrived}`);
  }
});

test('a squad that stopped, or outlived its attack, is sent in again', () => {
  const state = newState();
  run(state, 1 + (ENEMY.waves.first + ENEMY.waves.maxTime) / 60, { life: 1e9 });
  const [squad] = state.squads.filter((q) => q.side !== 0);
  assert.ok(!state.director.waves.some((w) => w.squads.some((s) => s.id === squad.id)), 'its attack is over');
  Object.assign(squad, { order: 'hold', x: 90, z: 0 });
  const sent = [];
  for (let t = 0; t < ENEMY.march.pushEvery + 1; t += 0.1) sent.push(...fakeStep(state).orders);
  assert.ok(sent.some((o) => o.type === 'flag' && o.squad === squad.id && o.order === 'attack'));
});

test('the next attack waits for the last to be beaten, but not for ever', () => {
  const starts = (life) => run(newState(), 20, { life }).filter((s) => s.events.some((e) => e.type === 'attack_started')).map((s) => s.t);
  const quick = starts(30), slow = starts(1e9);
  assert.ok(quick[1] - quick[0] < ENEMY.waves.gap[1] + 1, 'a beaten attack holds nothing up');
  assert.ok(slow[1] - slow[0] >= ENEMY.waves.waitForLast);
  assert.ok(slow[1] - slow[0] < ENEMY.waves.waitForLast + ENEMY.waves.warn.large + ENEMY.waves.retry + 1, 'and it does come');
});

test('an attack is over when all that is left of it is on the run', () => {
  const state = newState();
  run(state, (ENEMY.waves.first + 5) / 60, { life: 1e9 });
  assert.equal(state.director.waves.length, 1);
  const squads = state.squads.filter((q) => q.side !== 0);
  squads[0].broken = true;
  if (squads.length > 1) {
    run(state, 2 / 60, { life: 1e9 });
    assert.equal(state.director.waves.length, 1, 'the others still fight');
  }
  for (const q of squads) q.broken = true;
  const log = run(state, 2 / 60, { life: 1e9 });
  assert.equal(state.director.waves.length, 0);
  assert.equal(log.flatMap((s) => s.events).filter((e) => e.type === 'attack_over').length, 1);
});
