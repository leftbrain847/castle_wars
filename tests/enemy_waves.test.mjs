import { test } from 'node:test';
import assert from 'node:assert';
import { performance } from 'node:perf_hooks';
import { directorInit, directorStep } from '../src/enemy/index.js';
import { ENEMY } from '../src/config/enemy.js';
import { ALL, DT, KINDS, fakeMap, foundCastle, newState, recruits, run, step } from './enemy_helpers.mjs';

const spent = (log) => log.map((s) => recruits([s])).filter((r) => r.length)
  .map((r) => r.reduce((sum, o) => sum + KINDS[o.kind].cost, 0));

test('init adds one enemy side once', () => {
  const state = newState();
  directorInit(state);
  directorStep(state, DT);
  assert.equal(state.sides.length, 2);
  const [player, enemy] = state.sides;
  assert.equal(enemy.isPlayer, false);
  assert.equal(enemy.castleId, null);
  assert.notEqual(enemy.color, player.color);
  assert.deepEqual([...enemy.unlocked], [...player.unlocked]);
});

test('an enemy side the game already made is adopted, colour and all', () => {
  const state = newState();
  state.director = {};
  Object.assign(state.sides[1], { id: 3, color: '#00ff00', xp: 0, unlocked: new Set() });
  directorInit(state);
  assert.equal(state.sides.length, 2);
  assert.equal(state.director.side, 3);
  assert.equal(state.sides[1].color, '#00ff00');
  assert.equal(state.sides[1].xp, ENEMY.purse.start);
});

test('no attack before a castle is founded, then about 150 s after', () => {
  const state = newState({ found: false });
  assert.equal(run(state, 10).length, 0);
  foundCastle(state);
  const founded = state.t;
  const log = run(state, 4);
  const first = log.find((s) => recruits([s]).length);
  assert.ok(Math.abs(first.t - founded - ENEMY.waves.first) < 2, `${first.t - founded}`);
});

test('nextAt and size always describe the next wave', () => {
  const state = newState();
  const promised = [];
  run(state, 30, { life: 45, each: (s, st) => {
    const d = st.director;
    if (!recruits([s]).length) promised[0] = { at: d.nextAt, size: d.size };
    else {
      assert.ok(Math.abs(s.t - promised[0].at) <= DT + 1e-9);
      assert.equal(s.events.find((e) => e.type === 'attack_started').size, promised[0].size);
    }
    assert.ok(d.nextAt > st.t - 1e-9);
    assert.equal(d.size, (d.wave + 1) % ENEMY.waves.largeEvery === 0 ? 'large' : 'small');
  } });
  assert.ok(state.director.wave >= 8);
});

test('same seed gives the same orders for 20 minutes; other seeds differ', () => {
  for (const seed of [1, 7, 99]) {
    const play = (s) => run(newState({ seed: s, unlocked: ALL, wall: 'stone' }), 20);
    assert.deepEqual(play(seed), play(seed));
    assert.notDeepEqual(play(seed), play(seed + 1));
  }
});

test('saving the director midway gives the same future', () => {
  for (const seed of [2, 13, 40]) {
    for (const cut of [140, 151, 600]) {
      const a = newState({ seed, unlocked: ALL, wall: 'stone' });
      const b = newState({ seed, unlocked: ALL, wall: 'stone' });
      run(a, cut / 60, { life: 1e9 });
      run(b, cut / 60, { life: 1e9 });
      b.director = JSON.parse(JSON.stringify(b.director));
      assert.deepEqual(run(b, 8, { life: 90 }), run(a, 8, { life: 90 }));
    }
  }
});

test('wave 1 is small and wave 12 costs at least 3 times as much', () => {
  for (let seed = 0; seed < 20; seed++) {
    const waves = spent(run(newState({ seed }), 30, { life: 40 }));
    const first = recruits(run(newState({ seed }), 3));
    assert.ok(first.length >= 1 && first.length <= 2 && first.every((o) => o.kind === 'spear'));
    assert.ok(waves.length >= 12, `${waves.length} waves`);
    assert.ok(waves[11] >= 3 * waves[0], `${waves[0]} then ${waves[11]}`);
  }
});

test('caps hold when nothing dies', () => {
  const state = newState({ unlocked: ALL, wall: 'stone', difficulty: 'hard' });
  run(state, 40, { life: 1e9, each: (s, st) => {
    let soldiers = 0;
    for (let i = 0; i < st.units.n; i++) if (st.units.hp[i] > 0) soldiers++;
    assert.ok(soldiers <= ENEMY.waves.soldiersAlive, `${soldiers}`);
    assert.ok(st.squads.length <= ENEMY.waves.squadsAlive);
  } });
});

test('warning, start and over come in order, and attack shows the size', () => {
  const state = newState({ unlocked: ALL });
  const seen = {};
  run(state, 20, { life: 50, each: (s, st) => {
    for (const e of s.events) (seen[e.wave] ??= []).push({ ...e, t: s.t });
    const sizes = st.director.waves.map((w) => w.size);
    const want = sizes.includes('large') ? 'large' : sizes.length ? 'small' : 'none';
    assert.equal(st.director.attack, want);
  } });
  const done = Object.values(seen).filter((e) => e.length === 3);
  assert.ok(done.length >= 8);
  for (const [coming, started, over] of done) {
    assert.deepEqual([coming.type, started.type, over.type], ['attack_coming', 'attack_started', 'attack_over']);
    assert.equal(coming.size, coming.wave % 4 === 0 ? 'large' : 'small');
    assert.ok(started.t - coming.t >= ENEMY.waves.warn[coming.size] - 0.2);
    assert.ok(Math.abs(coming.inSeconds - (started.t - coming.t)) < 0.2);
    assert.ok(over.t > started.t);
  }
});

test('squads march to a rally point outside the walls, then charge', () => {
  const state = newState();
  const flags = run(state, 5, { life: 1e9 }).flatMap((s) => s.orders.filter((o) => o.type === 'flag').map((o) => ({ ...o, t: s.t })));
  const march = flags.filter((f) => f.order === 'march'), attack = flags.filter((f) => f.order === 'attack');
  assert.ok(march.length && attack.length);
  for (const f of march) assert.ok(Math.abs(Math.hypot(f.x, f.z) - 80) < 25, `${Math.hypot(f.x, f.z)}`);
  for (const f of attack) assert.deepEqual([f.x, f.z], [0, 0]);
  assert.ok(attack[0].t > march[0].t + 5);
});

test('a broken squad is told to fall back once, to where it mustered', () => {
  const state = newState();
  const log = [];
  while (!state.squads.length) log.push(step(state));
  state.squads[0].broken = true;
  log.push(...run(state, 2, { life: 1e9 }));
  const id = state.squads[0].id;
  const back = log.flatMap((s) => s.orders).filter((o) => o.order === 'fall_back');
  const from = recruits(log)[0];
  assert.equal(back.length, 1);
  assert.deepEqual([back[0].squad, back[0].x, back[0].z], [id, from.x, from.z]);
});

test('an attack ends after the maximum time even if squads live', () => {
  const state = newState();
  const events = run(state, 10, { life: 1e9 }).flatMap((s) => s.events.map((e) => ({ ...e, t: s.t })));
  const of = (type) => events.find((e) => e.type === type && e.wave === 1);
  assert.ok(Math.abs(of('attack_over').t - of('attack_started').t - ENEMY.waves.maxTime) < 1);
});

test('a step is cheap with 400 units on the field', () => {
  const state = newState({ unlocked: ALL, wall: 'stone', map: fakeMap() });
  run(state, 9, { life: 1e9 });
  const u = state.units;
  for (let i = u.n; i < 400; i++) { u.hp[i] = 1; u.side[i] = 0; u.squad[i] = 9999; }
  u.n = Math.max(u.n, 400);
  const steps = 6000;
  const start = performance.now();
  for (let i = 0; i < steps; i++) { state.t += DT; directorStep(state, DT); state.events.length = 0; }
  const each = (performance.now() - start) / steps;
  assert.ok(each < 0.1, `${each} ms`);
});
