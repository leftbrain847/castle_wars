import { test } from 'node:test';
import assert from 'node:assert';
import { step, save, load } from '../src/sim/index.js';
import { addCastle, addSquad, isAlive, ACT } from '../src/sim/state.js';
import { STEP, KINDS, PATHS_PER_STEP } from '../src/config/battle.js';
import { field, send, run, living, flatGround } from './sim_helpers.mjs';

const ids = (s, side, kind) => [...s.units.kind.keys()]
  .filter((i) => isAlive(s.units, i) && s.units.side[i] === side && (!kind || s.units.kind[i] === KINDS[kind].id));
const castle = (s, wall, r = 15) => {
  const c = addCastle(s, { side: 0, x: 0, z: 0, r, wall });
  s.sides[0].castleId = c.id;
  return c;
};

test('a trebuchet opens stone after minutes of fire', () => {
  for (const seed of [1, 2, 3]) {
    const s = field(seed);
    const c = castle(s, 'stone');
    send(s, { side: 1, kind: 'trebuchet', count: 1, x: 80, z: 0, to: { x: 0, z: 0 } });
    let first = null;
    let breach = null;
    let throws = 0;
    let loaded = false;
    for (let i = 0; i < 6000 && breach === null; i++) {
      step(s, STEP);
      loaded ||= s.units.act[0] === ACT.load;
      for (const e of s.events) {
        if (e.type === 'stone_throw') { throws++; first ??= s.t; }
        if (e.type === 'breach') breach = s.t;
        if (e.type === 'stone_land') assert.ok(e.r > 0);
      }
    }
    assert.ok(breach !== null && loaded, `seed ${seed}: no breach`);
    console.log(`trebuchet seed ${seed}: stone breached after ${Math.round(breach - first)} s of fire, ${throws} stones`);
    assert.ok(breach - first >= 120 && breach - first <= 360, `${breach - first} s`);
    assert.ok(Math.hypot(s.units.x[0], s.units.z[0]) > KINDS.trebuchet.range.min, 'it keeps its distance');
    assert.ok(c.keepHp > 0);
  }
});

test('a stone knocks down and hurts the men it lands among', () => {
  const s = field(2);
  send(s, { side: 0, kind: 'trebuchet', count: 1, x: 0, z: 0 });
  send(s, { side: 1, kind: 'spear', count: 20, x: 70, z: 0 });
  let hit = false;
  run(s, 60, () => { hit ||= ids(s, 1).some((i) => s.units.act[i] === ACT.hit); });
  assert.ok(hit && living(s, 1) < 20);
});

/** `n` cavalry ride at a squad of `kind` standing and facing them. */
function ride(seed, kind, moving) {
  const s = field(seed);
  const foot = send(s, { side: 0, kind, count: 10, x: 0, z: 0 });
  if (moving) foot.flag = { x: -60, z: 0 }, foot.order = 'march';
  for (const i of ids(s, 0)) s.units.h[i] = Math.PI / 2;
  foot.h = Math.PI / 2;
  send(s, { side: 1, kind: 'cavalry', count: 6, x: 35, z: 0, to: { x: 0, z: 0 } });
  let charges = 0;
  let lostFoot = null;
  run(s, 30, () => {
    charges += s.events.filter((e) => e.type === 'charge').length;
    if (lostFoot === null && s.events.some((e) => e.type === 'death')) lostFoot = s.events.find((e) => e.type === 'death').side;
  });
  return { s, charges, foot: 10 - living(s, 0), horse: 6 - living(s, 1) };
}

test('standing spears stop a frontal charge; moving archers do not', () => {
  for (const seed of [1, 2, 3]) {
    const spears = ride(seed, 'spear');
    const archers = ride(seed, 'archer', true);
    assert.equal(spears.charges, 0, `seed ${seed}: charged through standing spears`);
    assert.ok(spears.horse > spears.foot, `seed ${seed}: spears lost ${spears.foot}, horse ${spears.horse}`);
    assert.ok(archers.charges > 0 && archers.foot > archers.horse, `seed ${seed}: ${archers.charges} charges, ${archers.foot} v ${archers.horse}`);
  }
});

test('a panicked elephant hurts its own side too', () => {
  let own = 0;
  for (const seed of [1, 2, 3]) {
    const s = field(seed);
    send(s, { side: 0, kind: 'elephant', count: 1, x: 0, z: 0 });
    send(s, { side: 0, kind: 'spear', count: 20, x: 6, z: 0 });
    const e = ids(s, 0, 'elephant')[0];
    s.units.hp[e] = KINDS.elephant.hp * 0.1;
    const before = () => ids(s, 0, 'spear').reduce((sum, i) => sum + s.units.hp[i], 0);
    const hp = before();
    let panic = false;
    run(s, 40, () => { panic ||= s.events.some((ev) => ev.panic); });
    if (panic && before() < hp) own++;
  }
  assert.equal(own, 3);
});

test('arrows mostly glance off a ram', () => {
  const s = field(1);
  send(s, { side: 0, kind: 'ram', count: 1, x: 0, z: 0 });
  send(s, { side: 1, kind: 'archer', count: 8, x: 30, z: 0 });
  run(s, 30);
  assert.ok(s.units.hp[0] > KINDS.ram.hp * 0.85, `${s.units.hp[0]}`);
});

test('a siege that gets nowhere is given up', () => {
  const s = field(1);
  s.systems.directorStep = null; // no waves: only these six
  castle(s, 'stone');
  send(s, { side: 1, kind: 'cavalry', count: 6, x: 45, z: 0, to: { x: 0, z: 0 } });
  run(s, 900);
  assert.equal(living(s, 1), 0);
});

test(`at most ${PATHS_PER_STEP} path a step, in turn, and a load changes nothing`, () => {
  let calls = 0;
  const findPath = (map, a, b) => { calls++; return [a, b]; };
  const make = () => {
    const s = field(1);
    s.systems.findPath = findPath;
    for (let k = 0; k < 4; k++) send(s, { side: 0, kind: 'spear', count: 10, x: -30, z: k * 12, to: { x: 30, z: k * 12 }, order: 'march' });
    return s;
  };
  const s = make();
  for (let i = 0; i < 4; i++) {
    calls = 0;
    step(s, STEP);
    assert.equal(calls, PATHS_PER_STEP);
    assert.deepEqual(s.squads.map((q) => q.path !== null), [0, 1, 2, 3].map((k) => k <= i), 'first come, first served');
  }
  const half = make();
  step(half, STEP);
  const back = load(save(half), { systems: { makeMap: flatGround(), findPath } });
  run(half, 20);
  run(back, 20);
  assert.equal(save(back), save(half));
});

test('a battle with every kind stays sane, repeats and survives a save', () => {
  const make = () => {
    const s = field(5);
    castle(s, 'palisade', 18);
    for (const side of [0, 1]) {
      ['spear', 'sword', 'archer', 'cavalry', 'elephant', 'trebuchet', 'ram'].forEach((kind, k) => {
        const x = side ? 55 : -5;
        const z = (k - 3) * (side ? 11 : 3);
        send(s, { side, kind, count: KINDS[kind].squad, x, z, to: side ? { x: 0, z: 0 } : undefined });
      });
    }
    return s;
  };
  const check = (s) => {
    const u = s.units;
    for (let i = 0; i < u.n; i++) {
      if (u.kind[i]) assert.ok(Number.isFinite(u.x[i] + u.z[i] + u.y[i] + u.h[i] + u.hp[i] + u.actT[i] + u.speed[i] + u.runup[i] + u.timer[i]));
    }
  };
  const a = make();
  run(a, 120, () => check(a));
  const straight = save(a);
  const b = make();
  run(b, 120);
  assert.equal(save(b), straight);
  const half = run(make(), 41.3);
  const back = load(save(half), { systems: { makeMap: flatGround() } });
  assert.equal(save(run(back, 120 - 41.3)), straight);
});
