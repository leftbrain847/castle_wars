// Enemy castles: many seeds in the light sim, a few short runs in the real one.
import { test } from 'node:test';
import assert from 'node:assert';
import { save, step } from '../src/sim/index.js';
import { addSquad } from '../src/sim/state.js';
import { directorStep } from '../src/enemy/index.js';
import { BUILDINGS } from '../src/config/town.js';
import { CASTLES, ENEMY } from '../src/config/enemy.js';
import { price, roomy, stageRank } from '../src/enemy/castles.js';
import { fakeMap, kill } from './enemy_helpers.mjs';
import {
  DT, light, lightRun, lightStep, lightUntil, play, priceOf, reload, start, theirs, until,
} from './enemy_town_fake.mjs';

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const PLAYER = { x: 0, z: 0 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FLAT = fakeMap();
// Too steep to build on in the east (though walkable), a river in the west with a way round it.
const ROUGH = fakeMap({
  slope: (x) => (x > 60 ? 0.3 : 0),
  water: (x, z) => x > -100 && x < -76 && z < 120,
});

// A dry walk, checked on a finer grid than the director's.
function connected(map, from, to) {
  const cell = 4, half = map.size / 2, n = map.size / cell;
  const key = (p) => Math.floor((p.z + half) / cell) * n + Math.floor((p.x + half) / cell);
  const seen = new Set([key(from)]), queue = [key(from)];
  for (const c of queue) {
    for (const d of [c - 1, c + 1, c - n, c + n]) {
      const x = ((d % n) + 0.5) * cell - half, z = (Math.floor(d / n) + 0.5) * cell - half;
      if (d < 0 || d >= n * n || Math.abs((d % n) - (c % n)) > 1 || seen.has(d) || map.isWater(x, z)) continue;
      seen.add(d);
      queue.push(d);
    }
  }
  return seen.has(key(to));
}

test('castles appear about every 5 minutes on dry, gentle, reachable ground, never past the cap', () => {
  let appeared = 0;
  for (const seed of SEEDS.slice(0, 20)) {
    const map = seed % 2 ? FLAT : ROUGH;
    const state = light({ seed, map, town: { stub: true } });
    const events = lightRun(state, 18, { each: (s) => assert.ok(theirs(s).length <= CASTLES.max) });
    const seen = events.filter((e) => e.type === 'enemy_castle');
    appeared += seen.length;
    assert.ok(seen.length && seen[0].t >= CASTLES.first, `seed ${seed}`);
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i].t - seen[i - 1].t >= CASTLES.every[0]);
    for (const c of theirs(state)) {
      assert.ok(roomy(map, c));
      for (let a = 0; a < 6.28; a += 0.4) {
        const x = c.x + Math.sin(a) * 15, z = c.z + Math.cos(a) * 15;
        assert.ok(!map.isWater(x, z) && map.slope(x, z) <= CASTLES.site.maxSlope, `seed ${seed}: ${c.x},${c.z}`);
      }
      const d = dist(c, PLAYER);
      assert.ok(d >= CASTLES.site.near && d <= CASTLES.site.far, `seed ${seed}: ${d}`);
      assert.ok(connected(map, PLAYER, c), `seed ${seed}: cut off`);
      for (const other of theirs(state)) if (other !== c) assert.ok(dist(c, other) >= CASTLES.site.apart);
    }
  }
  assert.ok(appeared >= 55, `${appeared} castles over 20 seeds`);
});

test('a map with its own enemy sites is used', () => {
  const map = { ...fakeMap(), enemySites: [{ x: 200, z: 0 }, { x: -200, z: 0 }] };
  for (const seed of SEEDS.slice(0, 5)) {
    const state = light({ seed, map, town: { stub: true } });
    lightRun(state, 12);
    assert.ok(theirs(state).length);
    for (const c of theirs(state)) assert.deepEqual([Math.abs(c.x), c.z], [200, 0]);
  }
});

test('prices come from the town table', () => {
  const castle = { rings: [{ r: 15, wall: 'none' }] };
  for (const item of CASTLES.grow.plan) {
    const order = item.kind === 'expand' ? { type: 'expand', r: 15 + item.step } : { type: 'build', kind: item.kind };
    assert.ok(Math.abs(price(item, castle) - priceOf(castle, order)) < 1e-9, item.kind);
  }
});

test('50 seeds, 25 minutes: no step overspends, no castle outgrows the player, waves keep their time', () => {
  let builds = 0, raids = 0, joined = 0, highest = 0, garrisons = 0;
  for (const seed of SEEDS) {
    const state = light({ seed, map: FLAT });
    const player = state.castles[0];
    let due = 0, late = 0, waves = 0, size = 'small';
    const events = lightRun(state, 25, {
      each: (s, out) => {
        assert.ok(out.cost <= out.purse + 1e-9, `seed ${seed}: ${out.cost} of ${out.purse}`);
        assert.ok(s.sides[1].xp >= -1e-9);
        builds += out.orders.filter((o) => o.type === 'build' || o.type === 'expand').length;
        for (const c of theirs(s)) {
          assert.ok(stageRank(c) <= stageRank(player), `seed ${seed}: ${c.stage} past ${player.stage}`);
          highest = Math.max(highest, stageRank(c));
        }
        if (s.director.coming?.raid) raids += 1;
        if (s.director.wave > waves) {
          if (s.t - due > DT + 1e-9) late += 1;
          waves = s.director.wave;
          if (size === 'large') joined += s.director.waves.at(-1).squads.length;
        }
        due = s.director.nextAt;
        size = s.director.size;
        for (const r of s.director.fort?.list ?? []) garrisons = Math.max(garrisons, r.squads.length);
        // The player's castle grows a stage every four minutes.
        player.stage = ['yurt', 'stakes', 'palisade', 'stone', 'keep'][Math.min(4, Math.floor(s.t / 240))];
      },
    });
    assert.ok(waves >= 8, `seed ${seed}: ${waves} waves`);
    assert.equal(late, 0, `seed ${seed}`);
    const bad = events.filter((e) => e.type === 'refused');
    assert.ok(bad.length <= 10, `seed ${seed}: ${bad.length} refused, ${JSON.stringify(bad[0])}`);
    assert.ok(bad.every((e) => e.why !== 'xp'), `seed ${seed}`);
  }
  assert.ok(builds > 200, `${builds} builds`);
  assert.ok(raids > 0 && joined > 0 && highest >= 2 && garrisons === CASTLES.garrison.squads, `${raids} ${joined} ${highest} ${garrisons}`);
});

test('a town that cannot build, or refuses the spot, is never spammed', () => {
  for (const town of [{ stub: true }, { noFound: true }]) {
    for (const seed of SEEDS.slice(0, 8)) {
      const events = lightRun(light({ seed, map: FLAT, town }), 25);
      const refused = events.filter((e) => e.type === 'refused');
      assert.ok(refused.length > 0);
      for (let m = 0; m < 25; m++) {
        const n = refused.filter((e) => e.t > m * 60 && e.t <= (m + 1) * 60).length;
        assert.ok(n <= 6, `seed ${seed}: ${n} in minute ${m}`);
      }
      assert.ok(refused.length <= 60, `${refused.length}`);
    }
  }
});

test('a garrison that is wiped out is bought again', () => {
  const state = light({ seed: 2, map: FLAT });
  const held = () => state.director.fort?.list[0]?.squads ?? [];
  lightUntil(state, () => held().length === CASTLES.garrison.squads);
  const old = [...held()];
  // Nothing dies by itself in the light sim, so waves are cleared too: at the squad cap nobody can be hired.
  const waves = () => state.director.waves.flatMap((w) => w.squads.map((q) => q.id));
  kill(state, [...old, ...waves()]);
  assert.ok(state.squads.filter((q) => q.side !== 0).length < ENEMY.waves.squadsAlive);
  lightUntil(state, () => { kill(state, waves()); return held().length === CASTLES.garrison.squads && held().every((id) => !old.includes(id)); }, 600);
});

test('a fallen castle leaves a ruin, a sally and no pointer; only the last ruins are kept', () => {
  const state = light({ seed: 3, map: FLAT });
  lightUntil(state, () => state.director.fort?.list[0]?.squads.length > 0);
  const castle = theirs(state)[0];
  const garrison = [...state.director.fort.list[0].squads];
  castle.keepHp = 0;
  const out = lightStep(state);
  assert.equal(out.events.filter((e) => e.type === 'castle_fallen').length, 1);
  assert.ok(!state.castles.includes(castle));
  assert.equal(state.sides[1].castleId, theirs(state)[0]?.id ?? null);
  assert.deepEqual([state.director.ruins[0].x, state.director.ruins[0].z], [castle.x, castle.z]);
  assert.ok(!state.director.fort.list.some((r) => r.id === castle.id));
  for (const id of garrison) assert.equal(state.squads.find((s) => s.id === id).order, 'attack');
  for (let i = 0; i < CASTLES.ruinsKept + 2; i++) {
    lightUntil(state, () => theirs(state).length > 0, 700);
    for (const c of theirs(state)) c.keepHp = 0;
    lightStep(state);
  }
  assert.equal(state.director.ruins.length, CASTLES.ruinsKept);
});

test('real sim: a strong army takes a camp, and the jackpot is paid once', () => {
  const { state } = start(1);
  until(state, () => state.director.fort?.list[0]?.squads.length > 0);
  const castle = theirs(state)[0];
  const [player, enemy] = state.sides;
  const army = ['sword', 'sword', 'sword', 'sword', 'spear', 'spear', 'cavalry', 'cavalry'].map((kind, i) =>
    addSquad(state, { side: 0, kind, x: castle.x - 35 + i * 10, z: castle.z - Math.sign(castle.z) * 35 }));
  const orders = army.map((q) => ({ type: 'flag', squad: q.id, x: castle.x, z: castle.z, order: 'attack' }));
  const paid = [];
  let before;
  step(state, 0.1, orders);
  for (let i = 0; i < 3000 && !paid.length; i++) {
    state.castles[0].keepHp = BUILDINGS.yurt.hp;
    before = { player: player.xp, enemy: enemy.xp };
    step(state);
    paid.push(...state.events.filter((e) => e.type === 'castle_fallen'));
  }
  assert.equal(paid.length, 1, `keep ${castle.keepHp}, ${state.status}`);
  const kills = state.events.filter((e) => e.type === 'xp' && e.side === 0).reduce((sum, e) => sum + e.xp, 0);
  const prize = CASTLES.jackpot.base + CASTLES.jackpot.perStage * stageRank(castle);
  assert.ok(Math.abs(player.xp - before.player - kills - paid[0].jackpot) < 1e-6);
  assert.ok(paid[0].jackpot > prize, 'some came out of the enemy purse');
  assert.ok(enemy.xp < before.enemy, 'and left it');
  assert.ok(!state.castles.includes(castle));
  let again = 0;
  play(state, 30, { each: (s) => { again += s.events.filter((e) => e.type === 'castle_fallen').length; } });
  assert.equal(again, 0);
});

test('real sim: a game saved in the middle gives the same future', () => {
  const { state: a, systems } = start(2);
  a.castles[0].stage = 'stone';
  for (const cut of [300.05, 345, 420]) {
    play(a, cut - a.t);
    const b = reload(save(a), systems);
    play(a, 40);
    play(b, 40);
    assert.equal(a.status, 'play');
    assert.equal(save(b), save(a), `cut ${cut}`);
  }
  assert.ok(theirs(a).length);
});

test('a save from before there were castles carries on', () => {
  const state = light({ seed: 5, map: FLAT });
  lightRun(state, 8);
  delete state.director.fort;
  delete state.director.ruins;
  state.castles.length = 1;
  lightRun(state, 6);
  assert.ok(theirs(state).length);
});

test('the director stays cheap with castles standing', () => {
  const state = light({ seed: 1, map: FLAT });
  lightUntil(state, () => theirs(state).length === CASTLES.max, 2400);
  const steps = 3000, began = performance.now();
  for (let i = 0; i < steps; i++) { state.t += DT; directorStep(state, DT); state.events.length = 0; }
  const each = (performance.now() - began) / steps;
  assert.ok(each < 0.1, `${each} ms`);
});
