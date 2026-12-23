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
