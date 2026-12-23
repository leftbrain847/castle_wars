// The map behind the title is the one played, and nothing slow is left for later.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMap, castleSites, forgetMap } from '../src/map/index.js';
import { keepMap } from '../src/map/ready.js';
import { newGame, step, save, load } from '../src/sim/game.js';

test('the same seed gives the same map without making it again, another seed makes another', () => {
  let made = 0;
  const get = keepMap((seed) => { made++; return makeMap(seed); });
  const a = get(5);
  assert.equal(get(5), a);
  assert.equal(made, 1);
  assert.notEqual(get(6), a);
  assert.notEqual(get(5), a, 'only the last one is kept');
  assert.equal(made, 3);
});

test('ground that was dug up is not handed to a new game', () => {
  const get = keepMap(makeMap), a = get(5), before = a.h[1000];
  a.h[1000] -= 3;
  forgetMap(a);
  const b = get(5);
  assert.notEqual(b, a);
  assert.equal(b.h[1000], before);
  assert.equal(get(5), b);
});

test('a kept map is not changed by playing on it, and plays exactly like a fresh one', () => {
  const kept = { makeMap: keepMap(makeMap) }, fresh = makeMap(9);
  const play = (systems) => {
    const state = newGame({ seed: 9, systems }), site = castleSites(state.map)[0];
    step(state, 0.1, [{ type: 'found', x: site.x, z: site.z }]);
    for (let i = 0; i < 1500 && state.status === 'play'; i++) step(state, 0.1, []);
    return state;
  };
  const one = play(kept), two = play(kept), alone = play({ makeMap });
  assert.equal(one.map, two.map);
  for (const key of ['h', 'kinds', 'walk']) assert.deepEqual(one.map[key], fresh[key], key);
  assert.equal(JSON.stringify(save(two)), JSON.stringify(save(alone)));
  assert.equal(load(save(two), { systems: kept }).map, one.map);
});
