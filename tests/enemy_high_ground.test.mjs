// Strong ground: the attackers climb to it, and enemy castles keep away from the player's men.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/game.js';
import { castleSites, enemySites } from '../src/map/index.js';
import { CASTLES } from '../src/config/enemy.js';
import { rampTop, uneven } from '../src/enemy/ground.js';
import { addSquad } from '../src/sim/state.js';
import { fakeMap } from './enemy_helpers.mjs';

// A table 12 m high round the middle, with one ramp to the east.
const table = () => {
  const height = (x, z) => {
    if (Math.abs(z) < 12 && x > 0) return Math.max(0, Math.min(12, 12 - (x - 50) * 0.4));
    return Math.hypot(x, z) < 50 ? 12 : 0;
  };
  const cliff = (x, z) => Math.abs(Math.hypot(x, z) - 50) < 8 && !(Math.abs(z) < 12 && x > 0);
  return { ...fakeMap({ slope: (x, z) => (cliff(x, z) ? 3 : 0.2) }), height };
};

test('the way up a table of high ground is found from any side', () => {
  const castle = { x: 0, z: 0 }, map = table();
  for (const [x, z] of [[-120, 0], [0, 130], [20, -140], [150, 10]]) {
    const top = rampTop(map, castle, x, z);
    assert.ok(top && !uneven(map, castle, top.x, top.z), `${x},${z}`);
    assert.ok(top.x > 40 && Math.abs(top.z) < 16, `${JSON.stringify(top)} is not the top of the ramp`);
  }
  assert.equal(rampTop(map, castle, 20, 5), null, 'already up');
  assert.equal(rampTop(fakeMap(), castle, 100, 0), null, 'flat ground needs no ramp');
});

test('on a real plateau the attackers get up, and doing nothing loses', () => {
  const state = newGame({ seed: 10 });
  const site = castleSites(state.map).find((s) => s.kind === 'plateau');
  step(state, 0.1, [{ type: 'found', x: site.x, z: site.z }]);
  let up = false;
  while (state.t < 1500 && state.status === 'play') {
    step(state);
    up ||= state.squads.some((q) => q.side === 1 && q.n && Math.hypot(q.x - site.x, q.z - site.z) < 40 && !uneven(state.map, site, q.x, q.z));
  }
  assert.ok(up, 'someone reached the top');
  assert.equal(state.status, 'lost');
});

test('an enemy castle is never planted among the player\'s squads', () => {
  const state = newGame({ seed: 5 });
  const [home] = castleSites(state.map);
  step(state, 0.1, [{ type: 'found', x: home.x, z: home.z }]);
  const guarded = enemySites(state.map, home, []).slice(0, 2);
  for (const s of guarded) addSquad(state, { side: 0, kind: 'spear', x: s.x + 10, z: s.z });
  while (state.t < CASTLES.first + 120 && state.status === 'play') {
    state.castles[0].keepHp = 600;
    step(state);
    for (const e of state.events) {
      if (e.type !== 'enemy_castle') continue;
      for (const q of state.squads) if (q.side === 0 && q.n) assert.ok(Math.hypot(q.x - e.x, q.z - e.z) > CASTLES.site.fromSquads - 5);
    }
  }
  assert.ok(state.castles.some((c) => c.side === 1), 'one still went up');
});
