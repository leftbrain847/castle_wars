// One siege on the real map: a castle on a plateau, attackers coming up from below the ramp.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/index.js';
import { addCastle, addSquad, isAlive } from '../src/sim/state.js';
import { makeMap, findPath } from '../src/map/index.js';
import { STEP } from '../src/config/battle.js';
import { send } from './sim_helpers.mjs';

test('a castle on a plateau can be stormed by way of its ramp', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = newGame({ seed, systems: { makeMap, findPath, directorStep: null } });
    s.status = 'play';
    const plateau = s.map.features.plateaus[0];
    const tier = plateau.tiers[0];
    const { foot, top } = plateau.ramps[0];
    const out = Math.hypot(foot.x - top.x, foot.z - top.z);
    const from = { x: foot.x + ((foot.x - top.x) / out) * 15, z: foot.z + ((foot.z - top.z) / out) * 15 };
    const castle = addCastle(s, { side: 0, x: tier.x, z: tier.z, r: 14, wall: 'palisade' });
    s.sides[0].castleId = castle.id;
    addSquad(s, { side: 0, kind: 'spear', count: 8, x: tier.x, z: tier.z });
    send(s, { side: 1, kind: 'sword', count: 30, x: from.x, z: from.z, to: { x: tier.x, z: tier.z } });
    send(s, { side: 1, kind: 'ram', count: 1, x: from.x, z: from.z, to: { x: tier.x, z: tier.z } });
    const u = s.units;
    const attackers = () => s.squads.some((q) => q.side === 1);
    let at = null;
    let t = 0;
    for (; t < 9000 && s.status === 'play' && castle.keepHp > 0 && attackers(); t++) {
      step(s, STEP);
      if (t % 10) continue;
      for (let i = 0; i < u.n; i++) {
        if (!isAlive(u, i)) continue;
        assert.ok(Number.isFinite(u.x[i] + u.z[i] + u.y[i]), `seed ${seed}: NaN`);
        assert.ok(!s.map.isWater(u.x[i], u.z[i]), `seed ${seed}: unit in water at t=${s.t}`);
        if (at === null && u.side[i] === 1 && Math.hypot(u.x[i] - tier.x, u.z[i] - tier.z) < 18) at = Math.round(s.t);
      }
    }
    const fell = castle.keepHp <= 0;
    console.log(`plateau seed ${seed}: at the wall ${at} s, ${fell ? 'keep fell' : 'attackers gone'} ${Math.round(t * STEP)} s`);
    assert.ok(at !== null, `seed ${seed}: never got up to the wall`);
    assert.ok(fell || !attackers(), `seed ${seed}: still going after 15 minutes`);
  }
});
