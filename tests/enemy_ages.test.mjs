import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AGES, AGES_ON, AGE_MINUTES, REACH_MAX } from '../src/config/ages.js';
import { KINDS } from '../src/config/battle.js';
import { ageAt, agesStep, unlocksFor, unitById, worth, ageProgress } from '../src/enemy/ages.js';

const ORDER = ['medieval', 'high_medieval', 'early_gunpowder', 'muskets', 'industrial',
  'first_world_war', 'second_world_war', 'modern'];
const ROLES = ['line', 'ranged', 'siege', 'mobile', 'heavy'];
const NUMBERS = ['cost', 'squad', 'hp', 'armour', 'damage', 'reach', 'rate', 'speed', 'splash', 'crew', 'run', 'radius', 'sight', 'spacing', 'xp'];
const allUnits = AGES.flatMap((a) => a.units);

// a stand-in for the sim's state
function game(ages) {
  return { t: 0, settings: ages && { ages }, events: [], clock: { age: 0, nextAt: 0 },
    sides: [{ id: 0, unlocked: new Set(['spear']) }, { id: 1, unlocked: new Set() }] };
}
function run(state, until, dt = 0.5) {
  while (state.t < until) { state.t += dt; agesStep(state, dt); }
  return state;
}
const lists = (state) => state.sides.map((s) => [...s.unlocked].sort());

test('defaults', () => {
  assert.equal(AGES_ON, true);
  assert.equal(AGE_MINUTES, 8);
});

test('eight ages in order, each with a plain card', () => {
  assert.deepEqual(AGES.map((a) => a.id), ORDER);
  for (const a of AGES) assert.ok(a.name && a.about && a.walls.strength >= 1, a.id);
});

test('ids are unique and lowercase_with_underscores', () => {
  const ids = AGES.flatMap((a) => [a.id, ...a.units.map((u) => u.id), ...a.buildings.map((b) => b.id)]);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z]+(_[a-z]+)*$/);
});

test('medieval units are exactly the agreed six', () => {
  assert.deepEqual(AGES[0].units.map((u) => u.id),
    ['spear', 'sword', 'archer', 'trebuchet', 'cavalry', 'elephant']);
});

test('first-age units are the numbers the battle really uses', () => {
  for (const u of AGES[0].units) {
    const k = KINDS[u.id];
    for (const key of ['cost', 'squad', 'hp', 'armour', 'speed', 'run', 'radius', 'sight', 'spacing', 'xp']) {
      assert.equal(u[key], k[key], `${u.id} ${key}`);
    }
    assert.equal(u.damage, k.dmg, u.id);
    assert.equal(u.rate, 1 / k.period, u.id);
    assert.equal(u.reach, k.range?.max ?? k.reach, u.id);
    assert.equal(u.limits.minRange, k.range?.min, u.id);
  }
});

test('every age has 3 to 6 units, with a line and a ranged one', () => {
  for (const a of AGES) {
    assert.ok(a.units.length >= 3 && a.units.length <= 6, a.id);
    for (const role of ['line', 'ranged']) assert.ok(a.units.some((u) => u.role === role), `${a.id} ${role}`);
  }
});

test('every unit has all its fields, finite and sensible', () => {
  for (const u of allUnits) {
    assert.ok(u.name && ROLES.includes(u.role) && typeof u.limits === 'object', u.id);
    for (const key of NUMBERS) assert.ok(Number.isFinite(u[key]) && u[key] >= 0, `${u.id} ${key}`);
    for (const key of ['cost', 'squad', 'hp', 'damage', 'reach', 'rate', 'speed', 'crew', 'run', 'radius', 'sight', 'spacing', 'xp']) {
      assert.ok(u[key] > 0, `${u.id} ${key}`);
    }
    if (u.limits.minRange !== undefined) assert.ok(u.limits.minRange < u.reach, u.id);
  }
});

test('reach stays within the caps', () => {
  for (const u of allUnits) {
    assert.ok(u.reach <= (u.role === 'siege' ? REACH_MAX.siege : REACH_MAX.other), u.id);
  }
});

test('walls get stronger and old stone weaker, from gunpowder on', () => {
  AGES.forEach((a, i) => {
    if (i < 2) assert.equal(a.walls.oldStoneDamage, 1);
    else assert.ok(a.walls.oldStoneDamage > AGES[i - 1].walls.oldStoneDamage, a.id);
    if (i) assert.ok(a.walls.strength > AGES[i - 1].walls.strength, a.id);
  });
});

test('worth rises 1.2 to 1.7 times per age per role, and cost does not fall', () => {
  const of = (age, role) => age.units.filter((u) => u.role === role);
  let steps = 0;
  for (let i = 1; i < AGES.length; i++) {
    for (const role of ROLES) {
      const before = of(AGES[i - 1], role);
      const after = of(AGES[i], role);
      if (!before.length || !after.length) continue;
      steps++;
      // checked against both the best and the weakest of the older kind
      for (const old of before) {
        for (const u of after) {
          const step = worth(u) / worth(old);
          assert.ok(step >= 1.2 && step <= 1.7, `${old.id} to ${u.id}: ${step.toFixed(2)}`);
          assert.ok(u.cost >= old.cost, `${u.id} costs less than ${old.id}`);
        }
      }
    }
  }
  assert.equal(steps, 35);
});

test('the clock', () => {
  assert.equal(ageAt(0), 0);
  assert.equal(ageAt(479.9), 0);
  assert.equal(ageAt(480), 1);
  assert.equal(ageAt(1e9), 7);
  assert.equal(ageAt(1e9, { on: false }), 0);
  assert.equal(ageAt(120, { minutes: 1 }), 2);
  assert.equal(ageAt(480, { minutes: 0 }), 1);
});

test('unlocks are cumulative and units can be looked up', () => {
  for (let i = 1; i < AGES.length; i++) {
    const now = new Set(unlocksFor(i));
    assert.ok(unlocksFor(i - 1).every((id) => now.has(id)));
  }
  assert.ok(unlocksFor(1).includes('knight') && unlocksFor(1).includes('spear'));
  assert.equal(unitById('knight').role, 'mobile');
  assert.equal(unitById('nothing'), null);
});

test('the first age unlocks nothing by itself', () => {
  const state = run(game(), 479);
  assert.deepEqual(lists(state), [['spear'], []]);
  assert.equal(state.events.length, 0);
});

test('every side gets the same additions in the same step, over 70 minutes', () => {
  const state = game();
  const opened = [];
  while (state.t < 70 * 60) {
    const before = state.sides.map((s) => new Set(s.unlocked));
    state.t += 0.5;
    agesStep(state, 0.5);
    const added = state.sides.map((s, i) => [...s.unlocked].filter((id) => !before[i].has(id)));
    assert.deepEqual(added[0], added[1]);
    for (const e of state.events.splice(0)) opened.push({ ...e, t: state.t, added: added[0] });
  }
  assert.deepEqual(opened.map((e) => [e.type, e.age, e.id, e.t]),
    ORDER.slice(1).map((id, i) => ['age_opened', i + 1, id, (i + 1) * 480]));
  for (const e of opened) {
    const a = AGES[e.age];
    assert.equal(e.name, a.name);
    assert.deepEqual(e.added, [...a.units, ...a.buildings].map((x) => x.id));
  }
  assert.equal(state.clock.nextAt, null);
});

test('off: nothing ever opens', () => {
  const state = run(game({ on: false }), 70 * 60, 5);
  assert.deepEqual(lists(state), [['spear'], []]);
  assert.equal(state.events.length, 0);
  assert.equal(state.clock.age, 0);
  assert.equal(ageProgress(state), 0);
});

test('one big jump catches up, one event per age, once', () => {
  const state = game();
  state.t = 3 * 480 + 1;
  agesStep(state, state.t);
  agesStep(state, 0.1);
  assert.deepEqual(state.events.map((e) => e.age), [1, 2, 3]);
  assert.ok(state.sides.every((s) => s.unlocked.has('hussar') && s.unlocked.has('knight')));
  assert.equal(state.clock.nextAt, 4 * 480);
});

test('a side that joins late gets what the others have', () => {
  const state = run(game(), 1000);
  state.sides.push({ id: 2, unlocked: new Set() });
  agesStep(state, 0.1);
  assert.deepEqual(lists(state)[2], lists(state)[1]);
});

test('per-game minutes', () => {
  const state = run(game({ minutes: 2 }), 250);
  assert.equal(state.clock.age, 2);
});

test('a JSON round trip midway gives the same future', () => {
  const straight = run(game(), 70 * 60);
  const half = run(game(), 1234);
  const copy = JSON.parse(JSON.stringify({ ...half, sides: half.sides.map((s) => ({ ...s, unlocked: [...s.unlocked] })) }));
  copy.sides.forEach((s) => { s.unlocked = new Set(s.unlocked); });
  const resumed = run(copy, 70 * 60);
  assert.deepEqual(resumed.clock, straight.clock);
  assert.deepEqual(resumed.events, straight.events);
  assert.deepEqual(lists(resumed), lists(straight));
});

test('progress through the age, for the HUD', () => {
  assert.equal(ageProgress(run(game(), 240)), 0.5);
  assert.equal(ageProgress(run(game(), 720)), 0.5);
  assert.equal(ageProgress(run(game(), 4000, 10)), 1);
});
