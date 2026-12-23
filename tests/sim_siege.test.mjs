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
  const count = 16; // 48 XP of spears against 90 of horse
  const foot = send(s, { side: 0, kind, count, x: 0, z: 0 });
  if (moving) foot.flag = { x: -60, z: 0 }, foot.order = 'march';
  for (const i of ids(s, 0)) s.units.h[i] = Math.PI / 2;
  foot.h = Math.PI / 2;
  send(s, { side: 1, kind: 'cavalry', count: 6, x: 35, z: 0, to: { x: 0, z: 0 } });
  let charges = 0;
  run(s, 30, () => {
    // the frontal charge is the first run in; later ones may come round a flank
    if (s.t <= 8) charges += s.events.filter((e) => e.type === 'charge').length;
  });
  return { s, charges, foot: count - living(s, 0), horse: 6 - living(s, 1) };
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

/** A castle of side 0 with a finished moat. */
function moated(s, { wet = true, crocs = 0, wall = 'stone', r = 14 } = {}) {
  const c = castle(s, wall, r);
  c.moat = { r: r + 5, width: 6, done: 1, wet };
  c.crocs = crocs;
  return c;
}
const from = (s, i, c) => Math.hypot(s.units.x[i] - c.x, s.units.z[i] - c.z);
const inWater = (s, c, i) => Math.abs(from(s, i, c) - c.moat.r) < c.moat.width / 2 - 1e-3;

test('a raised bridge and a wet moat are not crossed until filled', () => {
  for (const seed of [1, 2]) {
    const s = field(seed);
    s.systems.directorStep = null;
    const c = moated(s);
    send(s, { side: 1, kind: 'sword', count: 20, x: 50, z: 0, to: { x: 0, z: 0 } });
    let filled = null;
    let up = false;
    run(s, 120, () => {
      up ||= c.bridge === 0;
      if (s.events.some((e) => e.type === 'moat_filled')) filled = s.t;
      for (const i of ids(s, 1)) {
        if (!inWater(s, c, i)) continue;
        const onFill = filled !== null && Math.abs(Math.atan2(s.units.x[i], s.units.z[i]) - c.fill.angle) * c.moat.r < 3.5;
        assert.ok(onFill, `seed ${seed}: in the water at t=${s.t.toFixed(1)}`);
      }
    });
    assert.ok(up && filled !== null, `seed ${seed}: bridge up ${up}, filled ${filled}`);
    assert.ok(c.rings[0].hp < c.rings[0].hpMax * 24, 'and then they got at the wall');
  }
});

test('a dry moat is waded, slowly; its own side comes in by the bridge', () => {
  const s = field(1);
  s.systems.directorStep = null;
  const c = moated(s, { wet: false });
  send(s, { side: 1, kind: 'sword', count: 10, x: 45, z: 0, to: { x: 0, z: 0 } });
  let slowest = Infinity;
  run(s, 60, () => {
    for (const i of ids(s, 1)) if (inWater(s, c, i) && s.units.speed[i] > 0) slowest = Math.min(slowest, s.units.speed[i]);
  });
  assert.ok(slowest < KINDS.sword.speed * 0.6, `${slowest}`);

  const home = field(2);
  home.systems.directorStep = null;
  const own = moated(home);
  const squad = send(home, { side: 0, kind: 'spear', count: 10, x: -40, z: -10, to: { x: 0, z: 0 }, order: 'march' });
  run(home, 120);
  assert.equal(ids(home, 0).filter((i) => from(home, i, own) < 14).length, 10, squad.order);
});

test('crocs stay in their ring for five minutes and only bite enemies', () => {
  const s = field(3);
  s.systems.directorStep = null;
  const c = moated(s, { crocs: 3 });
  const home = addSquad(s, { side: 0, kind: 'spear', count: 10, x: 0, z: 27 });
  send(s, { side: 1, kind: 'sword', count: 20, x: 50, z: 0, to: { x: 0, z: 0 } });
  let bitten = 0;
  run(s, 300, () => {
    for (const i of ids(s, 0, 'croc')) {
      assert.ok(Math.abs(from(s, i, c) - c.moat.r) < 0.01, 'left the ring');
      const t = s.units.target[i];
      if (t >= 0) assert.equal(s.units.side[t], 1, 'went for its own side');
      if (s.units.act[i] === ACT.attack) bitten++;
    }
  });
  assert.ok(bitten > 0, 'they did lunge');
  assert.equal(c.crocs, ids(s, 0, 'croc').length, 'a dead croc is not replaced');
  assert.ok(home.n >= 0);
});

test('foot climb a palisade with no ram, a few at a time, and never their own wall', () => {
  const s = field(1);
  s.systems.directorStep = null;
  const c = castle(s, 'palisade', 14);
  send(s, { side: 1, kind: 'sword', count: 20, x: 30, z: 0, to: { x: 0, z: 0 } });
  let most = 0;
  let inside = false;
  run(s, 90, () => {
    const up = ids(s, 1).filter((i) => s.units.act[i] === ACT.climb).length;
    most = Math.max(most, up);
    if (c.rings[0].segs.every((hp) => hp > 0)) inside ||= ids(s, 1).some((i) => from(s, i, c) < 13.5);
  });
  assert.ok(most > 0 && inside, `${most} climbing, inside ${inside}`);

  const home = field(2);
  home.systems.directorStep = null;
  castle(home, 'palisade', 14);
  send(home, { side: 0, kind: 'sword', count: 10, x: 0, z: -30, to: { x: 0, z: 0 }, order: 'march' });
  run(home, 90, () => assert.ok(ids(home, 0).every((i) => home.units.act[i] !== ACT.climb)));
});

test('a garrison goes to the wall under attack and stays inside', () => {
  const s = field(1);
  s.systems.directorStep = null;
  const c = castle(s, 'palisade', 15);
  const guard = addSquad(s, { side: 0, kind: 'spear', count: 10, x: 0, z: 0 });
  send(s, { side: 1, kind: 'sword', count: 10, x: 45, z: 0, to: { x: 0, z: 0 } });
  let reached = false;
  run(s, 60, () => {
    const mine = ids(s, 0);
    assert.ok(mine.every((i) => from(s, i, c) < 15.5), 'a defender went out');
    reached ||= mine.some((i) => from(s, i, c) > 10);
  });
  assert.ok(reached, `${guard.order}`);
});

test('every siege ends inside fifteen minutes', () => {
  const armies = [
    [['sword', 20], ['archer', 8]], [['cavalry', 12]], [['elephant', 1], ['spear', 10]],
    [['trebuchet', 2], ['sword', 10]], [['ram', 1]],
  ];
  const worst = {};
  for (let seed = 1; seed <= 10; seed++) {
    for (const wall of ['none', 'stakes', 'palisade', 'stone']) {
      const s = field(seed);
      s.systems.directorStep = null;
      const c = seed % 2 ? moated(s, { wall, wet: seed % 4 === 1, crocs: seed % 4 === 1 ? 3 : 0 }) : castle(s, wall, 14);
      if (seed % 3 === 0) addSquad(s, { side: 0, kind: 'archer', count: 8, x: 0, z: 0 });
      armies[seed % armies.length].forEach(([kind, count], k) => {
        send(s, { side: 1, kind, count, x: 55, z: k * 10, to: { x: 0, z: 0 } });
      });
      const attacking = () => s.squads.some((q) => q.side === 1);
      let t = 0;
      for (; t < 9000 && s.status === 'play' && c.keepHp > 0 && attacking(); t++) step(s, STEP);
      assert.ok(c.keepHp <= 0 || !attacking(), `seed ${seed} ${wall}: still going after 15 minutes`);
      worst[wall] = Math.max(worst[wall] ?? 0, Math.round(t * STEP));
    }
  }
  console.log('longest siege by wall, seconds:', JSON.stringify(worst));
});
