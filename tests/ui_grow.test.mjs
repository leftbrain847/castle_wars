import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI } from '../src/config/ui.js';
import { CROWD, EXPAND } from '../src/config/town.js';
import { crowding } from '../src/town/index.js';
import { caravanLine, circle, hasTown, ready, moodOf, moveCost, peopleText, ringRange } from '../src/ui/grow_logic.js';

test('the HUD has words for every mood the town can report', () => {
  for (const l of CROWD.levels) assert.ok(UI.grow.moods[l.mood ?? l.level], l.mood ?? l.level);
  assert.equal(moodOf(crowding({ town: { people: [] }, rings: [] })), 'roomy');
});
test('placeholders and empty towns are left out', () => {
  assert.equal(ready({ ok: false, why: 'not_ready' }), false); assert.equal(ready(undefined), false);
  assert.equal(ready({ ok: false, why: 'too_close' }), true);
  assert.equal(hasTown({ people: 0, homes: 0 }), false); assert.equal(hasTown({ people: 0, homes: 8 }), true);
});
test('mood falls back to the level when the town names none', () => {
  assert.deepEqual([0.1, 0.65, 0.85, 1.2].map((level) => moodOf({ level })), ['roomy', 'busy', 'crowded', 'full']);
});
test('people are shown against homes when homes are known', () => {
  assert.equal(peopleText({ people: 12, homes: 20 }), '12/20');
  assert.equal(peopleText({ people: 12, homes: 0 }), '12');
});
test('the slider stays inside what the town allows, and stops at the largest ring', () => {
  const g = ringRange({ rings: [{ r: 15 }, { r: 25 }] });
  assert.deepEqual(g, { now: 25, min: 25 + EXPAND.minStep, max: 25 + EXPAND.maxStep, start: 25 + EXPAND.suggestStep });
  assert.equal(ringRange({ rings: [{ r: EXPAND.maxRing - 8 }] }).max, EXPAND.maxRing);
  assert.equal(ringRange({ rings: [{ r: EXPAND.maxRing }] }), null);
});
test('the ring circle closes evenly and reuses its points', () => {
  const out = [], a = circle(5, 6, 10, 8, out)[0];
  assert.equal(circle(5, 6, 20, 8, out)[0], a);
  assert.ok(out.every((p) => Math.abs(Math.hypot(p.x - 5, p.z - 6) - 20) < 1e-9));
});
test('moving says what it costs, what comes back and the risk', () => {
  assert.equal(moveCost({ cost: 30, back: 85.9 }), 'Costs 30 XP. You get 85 back for what stays. The carts can be attacked on the way.');
  assert.match(moveCost({}), /^Costs nothing\. The carts/);
});
test('the caravan says where it is up to', () => {
  assert.equal(caravanLine({ phase: 'walk', x: 0, z: 0, toX: 0, toZ: 243 }), 'On the road, 240 m to go');
  assert.equal(caravanLine({ phase: 'pack' }), 'Loading the carts');
});
