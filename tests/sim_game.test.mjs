import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step, save, load } from '../src/sim/index.js';
import { ACT, isAlive } from '../src/sim/state.js';
import { makeMap } from '../src/sim/flat_map.js';
import { STEP, FOUND_MAX_SLOPE, KINDS } from '../src/config/battle.js';

const FOUND = { type: 'found', x: 0, z: 0 };
// Founds, then sends the three start squads off at different times.
const orders = (s, i) => {
  if (i === 0) return [FOUND];
  if (i === 5 || i === 250 || i === 410) {
    const k = i === 5 ? 0 : i === 250 ? 1 : 2;
    return [{ type: 'flag', squad: s.squads[k].id, x: 30 - 20 * k, z: 40 }];
  }
  return [];
};
const play = (s, from, to) => { for (let i = from; i < to; i++) step(s, STEP, orders(s, i)); return s; };

test('same seed and orders give the same save; another seed does not', () => {
  const a = save(play(newGame({ seed: 3 }), 0, 600));
  assert.equal(a, save(play(newGame({ seed: 3 }), 0, 600)));
  const other = JSON.parse(save(play(newGame({ seed: 4 }), 0, 600)));
  assert.notDeepEqual(other.units.y, JSON.parse(a).units.y);
});

test('loading mid-run changes nothing about what follows', () => {
  const straight = save(play(newGame({ seed: 9 }), 0, 600));
  const half = save(play(newGame({ seed: 9 }), 0, 300));
  const loaded = load(half);
  assert.equal(save(loaded), half);
  assert.ok(loaded.sides[0].unlocked instanceof Set);
  assert.equal(save(play(loaded, 300, 600)), straight);
});

test('other lanes keys survive, the map and systems are not saved', () => {
  const s = play(newGame({ seed: 2 }), 0, 3);
  s.economy = { grain: 4, list: [1, 2] };
  s.sides[0].unlocked.add('cavalry');
  s.director.wave = 3;
  const json = save(s);
  assert.equal('map' in JSON.parse(json), false);
  assert.equal('systems' in JSON.parse(json), false);
  const back = load(json);
  assert.deepEqual(back.economy, s.economy);
  assert.equal(back.director.wave, 3);
  assert.ok(back.sides[0].unlocked.has('cavalry'));
  assert.equal(back.map.height(12, 34), s.map.height(12, 34));
});

test('a damaged or unknown save throws a clear error', () => {
  const good = save(play(newGame({ seed: 2 }), 0, 3));
  const broken = (change) => { const d = JSON.parse(good); change(d); return JSON.stringify(d); };
  assert.throws(() => load(good.slice(0, good.length / 2)), /save is damaged/);
  assert.throws(() => load('null'), /save is damaged/);
  assert.throws(() => load(broken((d) => { d.v = 99; })), /unknown save version 99/);
  assert.throws(() => load(broken((d) => { d.units.x.pop(); })), /units\.x/);
  assert.throws(() => load(broken((d) => { d.units.n = 1e9; })), /units\.n/);
  assert.throws(() => load(broken((d) => { d.units.kind[0] = 200; })), /unit kind/);
  assert.throws(() => load(broken((d) => { delete d.sides; })), /sides/);
});

test('founding is refused on water and steep ground, and only founding works before it', () => {
  const s = newGame({ seed: 6 });
  const map = makeMap(6);
  let water = null;
  for (let x = -198; x <= 198 && !water; x += 4) {
    for (let z = -198; z <= 198 && !water; z += 4) if (map.isWater(x, z)) water = { x, z };
  }
  step(s, STEP, [{ type: 'found', ...water }]);
  assert.deepEqual([s.status, s.events[0].type, s.events[0].why], ['site', 'refused', 'water']);
  step(s, STEP, [{ type: 'recruit', kind: 'spear' }]);
  assert.equal(s.t, 0);
  assert.equal(s.castles.length, 0);

  const steep = newGame({ systems: { makeMap: (seed) => ({ ...makeMap(seed), slope: () => FOUND_MAX_SLOPE + 0.01 }) } });
  step(steep, STEP, [FOUND]);
  assert.deepEqual([steep.status, steep.events[0].why], ['site', 'steep']);
});

test('founding makes a camp with its squads', () => {
  const s = newGame({ seed: 1, color: 'red' });
  step(s, STEP, [FOUND]);
  assert.equal(s.status, 'play');
  assert.notEqual(s.sides[1].color, 'red');
  assert.equal(s.sides[0].castleId, s.castles[0].id);
  assert.equal(s.castles[0].rings[0].wall, 'none');
  assert.ok(s.squads.length > 0);
  assert.equal(s.units.n, s.squads.reduce((sum, q) => sum + q.n, 0));
});

test('a flag marches the squad there, in formation, then holds', () => {
  const s = play(newGame({ seed: 5 }), 0, 1);
  const squad = s.squads[0];
  const u = s.units;
  const x0 = u.x[0];
  const z0 = u.z[0];
  step(s, STEP, [{ type: 'flag', squad: squad.id, x: 40, z: 40 }]);
  assert.equal(squad.order, 'march');
  assert.equal(u.act[0], ACT.walk);
  assert.ok(Math.abs(Math.hypot(u.x[0] - x0, u.z[0] - z0) - KINDS.spear.speed * STEP) < 1e-4);
  for (let i = 0; i < 1000 && squad.order === 'march'; i++) step(s, STEP);
  assert.equal(squad.order, 'hold');
  const mine = [...u.squad.keys()].filter((i) => isAlive(u, i) && u.squad[i] === squad.id);
  const mid = (a) => mine.reduce((sum, i) => sum + a[i], 0) / mine.length;
  assert.ok(Math.hypot(mid(u.x) - 40, mid(u.z) - 40) < 1.5);
  assert.equal(new Set(mine.map((i) => `${u.x[i]},${u.z[i]}`)).size, mine.length);
  for (const i of mine) {
    assert.equal(u.act[i], ACT.idle);
    assert.ok(Math.abs(u.y[i] - s.map.height(u.x[i], u.z[i])) < 1e-5);
  }
});

test('clearing a flag mid-march stops the squad', () => {
  const s = play(newGame({ seed: 5 }), 0, 1);
  const squad = s.squads[0];
  step(s, STEP, [{ type: 'flag', squad: squad.id, x: 40, z: 40 }]);
  step(s, STEP, [{ type: 'flag', squad: squad.id, x: null }]);
  assert.deepEqual([squad.order, squad.flag, s.units.act[0]], ['hold', null, ACT.idle]);
});

test('bad orders are refused, not thrown; town orders reach the town', () => {
  const s = play(newGame({ seed: 5 }), 0, 1);
  const bad = [null, {}, { type: 'dance' }, { type: 'flag', squad: 999, x: 1, z: 1 },
    { type: 'flag', squad: s.squads[0].id, x: NaN, z: 1 }, { type: 'build', kind: 'house' }, FOUND];
  step(s, STEP, bad);
  assert.equal(s.events.filter((e) => e.type === 'refused').length, bad.length);
});

// A town that says yes to everything and remembers what it was asked.
function yesTown(got) {
  return (state, o, sideId) => {
    got.push([o.type, sideId, o.xp]);
    if (o.type === 'found') state.castles.push({ id: 0, side: sideId, x: o.x, z: o.z, rings: [], keepHp: 9, buildings: [], town: {} });
    return o.type === 'recruit' ? { ok: true, kind: o.kind, count: 3, x: 5, z: 5 } : { ok: true };
  };
}

test('the town answers its orders; a recruit it accepts becomes a squad', () => {
  const got = [];
  const t = newGame({ systems: { townOrder: yesTown(got) } });
  assert.equal(t.sides[0].xp, 0);
  step(t, STEP, [FOUND]);
  const squads = t.squads.length;
  const types = ['build', 'cancel', 'recruit', 'expand', 'move', 'solve'];
  step(t, STEP, types.map((type) => ({ type, kind: 'spear' })));
  assert.deepEqual(got.map((g) => g[0]), ['found', ...types]);
  assert.equal(t.squads.length, squads + 1);
  assert.equal(t.squads.at(-1).n, 3);
  const no = newGame({ systems: { townOrder: () => ({ ok: false, reason: 'xp' }) } });
  step(no, STEP, [FOUND]);
  assert.deepEqual([no.status, no.events[0].why], ['site', 'xp']);
});

test('enemy orders go through the same checks and prices as the player', () => {
  let next = [];
  const got = [];
  const s = newGame({ systems: { townOrder: yesTown(got), directorStep: () => next } });
  step(s, STEP, [FOUND]);
  const foe = s.sides[1];
  const hire = { type: 'recruit', side: 1, kind: 'spear', x: 50, z: 50 };
  const send = (...orders) => { next = orders; step(s, STEP); next = []; return s.events.filter((e) => e.type === 'refused').map((e) => e.why); };
  foe.xp = KINDS.spear.cost + 1;
  assert.deepEqual(send(hire), ['locked']);
  foe.unlocked.add('spear');
  assert.deepEqual(send(hire, hire), ['xp']);
  assert.equal(foe.xp, 1);
  const squad = s.squads.at(-1);
  assert.deepEqual([squad.side, squad.n], [1, KINDS.spear.squad]);
  assert.deepEqual(send({ type: 'flag', side: 1, squad: squad.id, x: 0, z: 0, order: 'attack' }), []);
  assert.equal(squad.order, 'attack');
  assert.deepEqual(send({ type: 'flag', side: 1, squad: s.squads[0].id, x: 0, z: 0 }), ['not_your_squad']);
  send({ type: 'found', side: 1, x: 60, z: 0, xp: 5000 });
  assert.deepEqual(got.at(-1), ['found', 1, 0]); // no free XP
});

test('the page cannot give orders for the enemy, or hire past the unit cap', () => {
  const s = play(newGame({ seed: 5 }), 0, 1);
  s.sides[1].unlocked.add('spear');
  s.sides[1].xp = 999;
  step(s, STEP, [{ type: 'recruit', side: 1, kind: 'spear', x: 50, z: 50 }]);
  assert.equal(s.events.at(-1).why, 'not_available'); // treated as the player's, who has no town here
  const u = s.units;
  u.n = u.kind.length;
  u.kind.fill(KINDS.spear.id);
  u.hp.fill(5);
  step(s, STEP, [{ type: 'recruit', kind: 'spear' }]);
  assert.ok(s.events.some((e) => e.why === 'field_full'));
});

test('the game is lost when the keep falls, and then stands still', () => {
  const s = play(newGame({ seed: 5 }), 0, 2);
  s.castles[0].keepHp = 0;
  step(s, STEP);
  assert.equal(s.status, 'lost');
  const frozen = s.t;
  step(s, STEP, [FOUND]);
  assert.deepEqual([s.t, s.events.length], [frozen, 0]);
});
