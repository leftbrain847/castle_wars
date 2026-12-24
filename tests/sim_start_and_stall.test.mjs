// Start squads stand on firm ground, and nobody runs on the spot for ever.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame as realGame, step } from '../src/sim/game.js';
import { newGame } from '../src/sim/index.js';
import { addSquad } from '../src/sim/state.js';
import { makeRng } from '../src/sim/rng.js';
import { makeMap } from '../src/sim/flat_map.js';
import { STEP } from '../src/config/battle.js';

test('wherever the yurt goes, the first soldiers stand on ground a man can stand on', () => {
  let games = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const s = realGame({ seed });
    const r = makeRng(seed * 97);
    for (let k = 0; k < 300 && s.status === 'site'; k++) {
      step(s, STEP, [{ type: 'found', x: r.range(-250, 250), z: r.range(-250, 250) }]);
    }
    if (s.status !== 'play') continue;
    games++;
    const u = s.units;
    assert.equal(s.squads.length, 3);
    for (let i = 0; i < u.n; i++) {
      assert.ok(!s.map.isWater(u.x[i], u.z[i]) && s.map.slope(u.x[i], u.z[i]) <= 0.5, `seed ${seed}: slope ${s.map.slope(u.x[i], u.z[i]).toFixed(2)}`);
    }
  }
  assert.ok(games >= 10);
});

test('horses that can only gallop on the spot give it up and go on to their flag', () => {
  // A strip of cliff too wide to strike across. The squads are so near that they count as touching.
  const map = (seed) => {
    const m = makeMap(seed);
    return { ...m, height: () => 0, slope: (x, z) => (Math.abs(x) < 2 && Math.abs(z) < 60 ? 9 : 0), isWater: () => false };
  };
  const s = newGame({ seed: 1, systems: { makeMap: map, townOrder: null, townStep: null, directorInit: null, directorStep: null } });
  s.status = 'play';
  addSquad(s, { side: 0, kind: 'spear', x: 5.5, z: 0, h: -Math.PI / 2 });
  const foe = addSquad(s, { side: 1, kind: 'cavalry', x: -6, z: 0, h: Math.PI / 2 });
  foe.flag = { x: -8, z: 45 };
  foe.order = 'attack';
  let gone = false;
  for (let i = 0; i < 300 && !gone; i++) {
    step(s, STEP);
    gone = foe.z > 30;
  }
  assert.ok(gone, `still at ${foe.x.toFixed(0)},${foe.z.toFixed(0)}, engaged ${foe.engaged}, n ${foe.n}`);
});
