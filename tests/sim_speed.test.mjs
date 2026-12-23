import { test } from 'node:test';
import assert from 'node:assert';
import { step } from '../src/sim/index.js';
import { STEP } from '../src/config/battle.js';
import { armies, living } from './sim_helpers.mjs';

/** Average ms a step over the first 30 s of the clash. */
function time(squads) {
  const s = armies(1, { squads, count: 20, gap: 30 });
  const units = s.units.n;
  for (let i = 0; i < 20; i++) step(s, STEP);
  const from = performance.now();
  let steps = 0;
  let alive = 0;
  for (; steps < 300; steps++) { step(s, STEP); alive += living(s, 0) + living(s, 1); }
  return { units, ms: (performance.now() - from) / steps, alive: Math.round(alive / steps) };
}

test('400 units step fast', () => {
  time(4); // warm up
  for (const squads of [10, 20]) {
    const r = time(squads);
    console.log(`${r.units} units (${r.alive} alive on average): ${r.ms.toFixed(2)} ms a step`);
    if (r.units <= 420) assert.ok(r.ms < 12, `${r.ms} ms`);
  }
});
