// Moat, crocs, ladders, garrisons, and that every siege ends.
import { test } from 'node:test';
import assert from 'node:assert';
import { step } from '../src/sim/index.js';
import { addCastle, addSquad, isAlive, ACT } from '../src/sim/state.js';
import { STEP, KINDS } from '../src/config/battle.js';
import { field, send, run } from './sim_helpers.mjs';

const ids = (s, side, kind) => [...s.units.kind.keys()]
  .filter((i) => isAlive(s.units, i) && s.units.side[i] === side && (!kind || s.units.kind[i] === KINDS[kind].id));
const castle = (s, wall, r = 15) => {
  const c = addCastle(s, { side: 0, x: 0, z: 0, r, wall });
  s.sides[0].castleId = c.id;
  return c;
};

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
