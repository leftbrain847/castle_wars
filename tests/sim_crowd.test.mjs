// Men in a fight keep room between them.
import { test } from 'node:test';
import assert from 'node:assert';
import { step } from '../src/sim/index.js';
import { setUpFight } from '../src/sim/match.js';
import { STEP, KINDS } from '../src/config/battle.js';

test('in a melee with horses, men on foot do not stand inside each other', () => {
  const s = setUpFight({
    seed: 3,
    a: [{ kind: 'spear', count: 40 }, { kind: 'archer', count: 16 }],
    b: [{ kind: 'sword', count: 30 }, { kind: 'cavalry', count: 12 }],
  });
  const u = s.units;
  let close = 0;
  let looked = 0;
  for (let i = 0; i < 700; i++) {
    step(s, STEP);
    if (i < 100 || i % 10) continue;
    for (let j = 0; j < u.n; j++) {
      if (u.hp[j] <= 0 || u.kind[j] === KINDS.cavalry.id) continue;
      looked++;
      for (let k = 0; k < u.n; k++) {
        if (k === j || u.hp[k] <= 0 || u.kind[k] === KINDS.cavalry.id) continue;
        if (Math.hypot(u.x[j] - u.x[k], u.z[j] - u.z[k]) < 0.8) { close++; break; }
      }
    }
  }
  assert.ok(looked > 1000);
  assert.ok(close / looked < 0.01, `${(100 * close / looked).toFixed(1)}% stood closer than 0.8 m`);
});
