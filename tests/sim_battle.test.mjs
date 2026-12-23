import { test } from 'node:test';
import assert from 'node:assert';
import { step, save, load } from '../src/sim/index.js';
import { addCastle, addSquad, isAlive, segAt, ACT } from '../src/sim/state.js';
import { setFlag } from '../src/sim/battle.js';
import { syncRing, damageHeart, damageBuilding } from '../src/sim/walls.js';
import { STEP, KINDS, WALL_SEGS, WALL_HP } from '../src/config/battle.js';
import { field, send, fight, living, run, armies, flatGround } from './sim_helpers.mjs';

const SEEDS = [1, 2, 3, 4, 5, 6];

/** `a` against `b` head on; every seed is run from both ends and with either one placed first. */
function duel(seed, a, b, { flip = false, order = 'attack', seconds = 180, gap = 40 } = {}) {
  const s = field(seed);
  const place = (side, spec) => {
    const x = (side === 0) !== flip ? -gap / 2 : gap / 2;
    send(s, { side, ...spec, x, z: 0, to: { x: -x, z: 0 }, order });
  };
  place(0, a);
  place(1, b);
  return { s, ...fight(s, seconds) };
}

test('equal spears fight to an end inside three minutes', () => {
  for (const seed of SEEDS) {
    for (const flip of [false, true]) {
      const r = duel(seed, { kind: 'spear', count: 16 }, { kind: 'spear', count: 16 }, { flip });
      assert.ok(r.ended, `seed ${seed} still fighting after ${r.seconds} s`);
    }
  }
});

test('mirrored fights favour neither side', () => {
  const armiesOf = [['spear', 16], ['sword', 16], ['archer', 12], ['cavalry', 8]];
  for (const [kind, count] of armiesOf) {
    const wins = [0, 0];
    for (let n = 0; n < 40; n++) {
      const r = duel(100 + n, { kind, count }, { kind, count }, { flip: n % 2 === 1 });
      assert.ok(r.ended, `${kind} ${n}`);
      if (r.winner >= 0) wins[r.winner]++;
    }
    console.log(`mirrored ${kind}: side 0 won ${wins[0]}, side 1 won ${wins[1]} of 40`);
    for (const w of wins) assert.ok(w >= 14 && w <= 26, `${kind}: ${wins}`);
  }
});

function beats(name, strong, weak) {
  test(name, () => {
    let wins = 0;
    for (const seed of SEEDS) {
      for (const flip of [false, true]) if (duel(seed, strong, weak, { flip }).winner === 0) wins++;
    }
    console.log(`${name}: ${wins} of ${SEEDS.length * 2}`);
    assert.equal(wins, SEEDS.length * 2);
  });
}
test('16 spears and 6 cavalry are worth the same XP', () => {
  assert.equal(16 * KINDS.spear.xp, 6 * KINDS.cavalry.xp);
});
beats('spears beat cavalry of equal XP value', { kind: 'spear', count: 16 }, { kind: 'cavalry', count: 6 });
beats('swords beat spears', { kind: 'sword', count: 16 }, { kind: 'spear', count: 16 });

test('archers on a hill beat the same archers below', () => {
  const hill = (x) => 8 * Math.max(0, Math.min(1, (x - 5) / 25)); // rises toward +x
  let wins = 0;
  for (const seed of SEEDS) {
    for (const high of [0, 1]) {
      const s = field(seed, flatGround((x) => hill(high ? -x : x)));
      const top = high ? -30 : 30;
      send(s, { side: high, kind: 'archer', count: 12, x: top, z: 0 });
      send(s, { side: 1 - high, kind: 'archer', count: 12, x: top > 0 ? -15 : 15, z: 0 });
      const r = fight(s, 180);
      if (r.winner === high) wins++;
    }
  }
  console.log(`archers on the hill: ${wins} of ${SEEDS.length * 2}`);
  assert.ok(wins >= SEEDS.length * 2 - 1);
});

/** A castle of side 0 at the origin and attackers of side 1 coming from the east. */
function siege(seed, { wall = 'stone', gates = [0], r = 14, attackers = 16, kind = 'sword', defenders = 0 } = {}) {
  const s = field(seed);
  const castle = addCastle(s, { side: 0, x: 0, z: 0, wall, r, gates });
  s.sides[0].castleId = castle.id;
  if (defenders) addSquad(s, { side: 0, kind: 'archer', count: defenders, x: 0, z: 0 });
  const squad = send(s, { side: 1, kind, count: attackers, x: 45, z: 5, to: { x: 0, z: 0 } });
  return { s, castle, squad };
}

const outer = (s, i) => Math.hypot(s.units.x[i], s.units.z[i]);

test('a standing stone wall is never crossed by an enemy', () => {
  for (const seed of [1, 2, 3]) {
    const { s, castle } = siege(seed, { defenders: 8, attackers: 24 });
    const ring = castle.rings[0];
    let checked = 0;
    let hits = 0;
    run(s, 240, () => {
      if (ring.segs.some((hp) => hp <= 0)) return;
      for (let i = 0; i < s.units.n; i++) {
        if (!isAlive(s.units, i) || s.units.side[i] !== 1) continue;
        assert.ok(outer(s, i) >= ring.r - 1e-4, `seed ${seed}: an enemy got in at t=${s.t.toFixed(1)}`);
        checked++;
      }
      hits += s.events.filter((e) => e.type === 'wall_hit').length;
    });
    assert.ok(checked > 1000 && hits > 0, 'they did come and hit it');
  }
});

test('a broken segment lets them in and they go for the keep', () => {
  for (const seed of [1, 2, 3]) {
    const { s, castle } = siege(seed);
    const ring = castle.rings[0];
    syncRing(ring);
    const seg = segAt(ring, Math.PI / 2);
    ring.hp -= ring.segs[seg];
    ring.segs[seg] = 0;
    const before = castle.keepHp;
    let inside = false;
    let breachedElsewhere = false;
    run(s, 90, () => {
      breachedElsewhere ||= ring.segs.filter((hp) => hp <= 0).length > 1;
      for (let i = 0; i < s.units.n; i++) if (isAlive(s.units, i) && s.units.side[i] === 1 && outer(s, i) < 10) inside = true;
    });
    assert.ok(inside && !breachedElsewhere, `seed ${seed}`);
    assert.ok(castle.keepHp < before, 'the keep is being chipped');
  }
});

test('with nobody near, attackers break in and bring the keep down', () => {
  const { s, castle } = siege(4, { wall: 'stakes', attackers: 16 });
  castle.keepHp = 200;
  let breach = 0;
  for (let i = 0; i < 3000 && s.status === 'play'; i++) {
    step(s, STEP);
    breach += s.events.filter((e) => e.type === 'breach').length;
  }
  assert.equal(s.status, 'lost');
  assert.ok(breach > 0);
});

test('its own side passes the gate, both ways', () => {
  const s = field(3);
  const castle = addCastle(s, { side: 0, x: 0, z: 0, wall: 'stone', r: 14, gates: [0] });
  s.sides[0].castleId = castle.id;
  const squad = addSquad(s, { side: 0, kind: 'spear', count: 10, x: -30, z: -20 });
  const inside = () => [...s.units.kind.keys()].filter((i) => isAlive(s.units, i) && outer(s, i) < 14).length;
  setFlag(s, squad.id, 0, 0);
  run(s, 90);
  assert.equal(inside(), 10);
  setFlag(s, squad.id, 0, -40);
  run(s, 90);
  assert.equal(inside(), 0);
  assert.equal(castle.rings[0].hp, WALL_HP.stone * WALL_SEGS, 'nobody hit their own wall');
});

test('a ring the town wrote is cut into segments, mended worst first, and recut on a new level', () => {
  const ring = { r: 14, wall: 'stakes', gates: [0], hp: 300 };
  syncRing(ring);
  assert.equal(ring.segs.length, WALL_SEGS);
  assert.ok(Math.abs(ring.segs[0] - 300 / WALL_SEGS) < 1e-9);
  ring.hp -= ring.segs[3] + ring.segs[4] / 2;
  ring.segs[3] = 0;
  ring.segs[4] /= 2;
  ring.hp += 5;
  syncRing(ring);
  assert.deepEqual([ring.segs[3], ring.segs[4]], [5, 6.25], 'the fallen one first, and it stands again');
  ring.hp /= 2;
  syncRing(ring);
  assert.ok(Math.abs(ring.segs.reduce((a, b) => a + b) - ring.hp) < 1e-9);
  ring.wall = 'palisade';
  ring.hp = 900;
  syncRing(ring);
  assert.ok(ring.segs.every((hp) => Math.abs(hp - 900 / WALL_SEGS) < 1e-9));

  const s = field(1);
  s.castles.push({
    id: 0, side: 0, x: 0, z: 0, stage: 'yurt', moat: 0, keepHp: 600, buildings: [], town: {},
    rings: [{ r: 14, wall: 'none', gates: [0], hp: 0 }],
  });
  step(s, STEP);
  assert.equal(load(save(s)).castles[0].rings.length, 1);
});

test('the heart and the buildings', () => {
  const s = field(1);
  const castle = addCastle(s, { side: 0, x: 0, z: 0 });
  const yurt = { id: 1, kind: 'yurt', x: 0, z: 0, done: 1, hp: 600 };
  const tent = { id: 2, kind: 'tent', x: 6, z: 0, done: 1, hp: 30 };
  castle.buildings.push(yurt, tent);
  damageHeart(s, castle, 50);
  assert.deepEqual([yurt.hp, castle.keepHp], [550, 550]);
  s.events.length = 0;
  damageBuilding(s, castle, tent, 100);
  damageBuilding(s, castle, tent, 100);
  assert.deepEqual(s.events.map((e) => e.type), ['building_hit', 'building_down']);
});

test('attackers inside hit the buildings in their way', () => {
  const { s, castle } = siege(2, { wall: 'none' });
  castle.buildings.push({ id: 1, kind: 'tent', x: 9, z: 1, done: 1, hp: 60 });
  run(s, 60);
  assert.equal(castle.buildings[0].hp, 0);
});

test('a broken squad flees home and rallies', () => {
  for (const seed of [1, 2, 3]) {
    const s = field(seed);
    const home = addCastle(s, { side: 0, x: -60, z: 0 });
    s.sides[0].castleId = home.id;
    const mine = send(s, { side: 0, kind: 'spear', count: 16, x: 0, z: 0, to: { x: 20, z: 0 } });
    send(s, { side: 1, kind: 'sword', count: 16, x: 30, z: 0, to: { x: 0, z: 0 }, order: 'march' });
    const seen = [];
    run(s, 180, () => {
      for (const e of s.events) if ((e.type === 'broken' || e.type === 'rallied') && e.squad === mine.id) seen.push(e.type);
    });
    assert.deepEqual(seen.slice(0, 2), ['broken', 'rallied'], `seed ${seed}: ${seen}`);
  }
});

test('broken attackers with no castle leave the map', () => {
  const s = field(1);
  const them = send(s, { side: 1, kind: 'spear', count: 8, x: 20, z: 0 });
  them.morale = 0;
  send(s, { side: 0, kind: 'spear', count: 8, x: -20, z: 0 });
  run(s, 120);
  assert.equal(living(s, 1), 0);
  assert.equal(s.squads.length, 1);
});

test('XP totals equal the value of the dead', () => {
  for (const seed of [1, 2, 3]) {
    const s = armies(seed, { squads: 8, count: 12, kinds: ['spear', 'sword', 'archer', 'cavalry'] });
    const before = s.sides.map((side) => side.xp);
    const value = [0, 0];
    let deaths = 0;
    run(s, 150, () => {
      for (const e of s.events) {
        if (e.type !== 'death') continue;
        value[e.by] += KINDS[Object.keys(KINDS)[e.kind]].xp;
        deaths++;
      }
    });
    assert.ok(deaths > 20);
    assert.deepEqual(s.sides.map((side, k) => side.xp - before[k]), value);
  }
});

test('a squad closes its ranks as men fall, and every act is readable', () => {
  const s = field(1);
  const squad = send(s, { side: 0, kind: 'spear', count: 16, x: -20, z: 0, to: { x: 20, z: 0 }, order: 'march' });
  run(s, 2);
  for (const i of [0, 3, 5, 9]) s.units.hp[i] = 0;
  run(s, 40);
  const u = s.units;
  const slots = [...u.kind.keys()].filter((i) => isAlive(u, i)).map((i) => u.slot[i]).sort((a, b) => a - b);
  assert.deepEqual(slots, [...Array(12).keys()]);
  assert.equal(squad.order, 'hold');
  assert.ok([...u.kind.keys()].filter((i) => isAlive(u, i)).every((i) => u.act[i] === ACT.idle));
});

test('a 200 a side battle stays sane: no NaN, nobody in the water', () => {
  for (const seed of [1, 2]) {
    const s = field(seed);
    const wet = field(seed, (n) => {
      const map = flatGround()(n);
      return { ...map, isWater: (x, z) => Math.abs(x) < 4 && Math.abs(z) > 6 };
    });
    for (const game of [s, wet]) {
      for (const side of [0, 1]) {
        for (let k = 0; k < 13; k++) {
          const x = side ? 30 : -30;
          const z = (k - 6) * 9;
          const kind = ['spear', 'sword', 'archer'][k % 3];
          send(game, { side, kind, count: k === 12 ? 8 : 16, x, z, to: { x: -x, z } });
        }
      }
      assert.equal(game.units.n, 400);
      run(game, 180, () => {
        const u = game.units;
        for (let i = 0; i < u.n; i++) {
          if (u.kind[i] === 0) continue;
          assert.ok(Number.isFinite(u.x[i] + u.z[i] + u.y[i] + u.h[i] + u.hp[i] + u.actT[i] + u.speed[i]));
          assert.ok(!game.map.isWater(u.x[i], u.z[i]), 'in the water');
        }
      });
    }
  }
});

test('mid-battle save and load change nothing, and the same seed repeats', () => {
  const make = () => {
    const s = armies(8, { squads: 12, count: 12, kinds: ['spear', 'sword', 'archer', 'cavalry'] });
    const castle = addCastle(s, { side: 0, x: -30, z: 0, wall: 'palisade' });
    s.sides[0].castleId = castle.id;
    return s;
  };
  const straight = save(run(make(), 60));
  assert.equal(save(run(make(), 60)), straight);
  for (const at of [9.7, 31.3]) {
    const half = run(make(), at);
    const json = save(half);
    const back = load(json, { systems: { makeMap: flatGround() } });
    assert.equal(save(back), json);
    assert.equal(save(run(back, 60 - at)), straight);
  }
});
