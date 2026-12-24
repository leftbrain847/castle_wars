// A castle on a plateau is strong, not untouchable: attackers come round by the ramp instead of standing below to be shot.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/index.js';
import { addCastle, addSquad } from '../src/sim/state.js';
import { makeMap, findPath } from '../src/map/index.js';
import { STEP } from '../src/config/battle.js';

// Spots high on real maps where the straight way up is a cliff.
const SPOTS = [[12, 39, 214], [2, -75, 37], [5, 0, -112]];

test('attackers sent at a castle on a plateau reach it', () => {
  for (const [seed, x, z] of SPOTS) {
    const s = newGame({ seed, systems: { makeMap, findPath, townOrder: null, townStep: null, directorInit: null, directorStep: null } });
    s.status = 'play';
    addCastle(s, { side: 0, x, z });
    // defenders who only watch from the top, so the enemy sees someone up there
    addSquad(s, { side: 0, kind: 'worker', x: x + 14, z, count: 4 });
    const { map } = s;
    let sent = 0;
    for (let a = 0; a < 8; a++) {
      const from = { x: x + Math.sin(a * 0.785) * 95, z: z + Math.cos(a * 0.785) * 95 };
      if (!map.inside(from.x, from.z) || map.isWater(from.x, from.z) || map.slope(from.x, from.z) > 0.3) continue;
      const end = findPath(map, from, { x, z }, [])?.at(-1);
      if (!end || Math.hypot(end.x - x, end.z - z) > 1) continue;
      const squad = addSquad(s, { side: 1, kind: 'spear', ...from });
      squad.flag = { x, z };
      squad.order = 'attack';
      sent++;
    }
    assert.ok(sent >= 3, `seed ${seed}: only ${sent} could set off`);
    const there = new Set();
    for (let i = 0; i < 2400 && there.size < sent && s.status === 'play'; i++) {
      s.castles[0].keepHp = 1000; // the castle stands, so every squad has time to arrive
      step(s, STEP);
      const u = s.units;
      for (let k = 0; k < u.n; k++) if (u.side[k] === 1 && Math.hypot(u.x[k] - x, u.z[k] - z) < 12) there.add(u.squad[k]);
    }
    assert.equal(there.size, sent, `seed ${seed}: ${there.size} of ${sent} squads got there in four minutes`);
  }
});
