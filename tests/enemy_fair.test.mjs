import { test } from 'node:test';
import assert from 'node:assert';
import { reach } from '../src/enemy/ground.js';
import { ALL, KINDS, fakeMap, newState, recruits, run } from './enemy_helpers.mjs';

test('orders in one step never cost more than the purse, over 50 seeds', () => {
  for (let seed = 0; seed < 50; seed++) {
    const state = newState({ seed, unlocked: ALL, wall: 'stone', difficulty: ['easy', 'normal', 'hard'][seed % 3] });
    run(state, 20, { life: 45, each: (s) => {
      const cost = recruits([s]).reduce((sum, o) => sum + KINDS[o.kind].cost, 0);
      assert.ok(cost <= s.purse, `${cost} > ${s.purse}`);
    } });
  }
});

test('nothing locked is ordered, and a new unlock shows up later', () => {
  for (let seed = 0; seed < 25; seed++) {
    const state = newState({ seed });
    assert.ok(recruits(run(state, 10)).every((o) => o.kind === 'spear'));
    state.sides[0].unlocked.add('archer');
    const later = recruits(run(state, 15));
    assert.ok(later.some((o) => o.kind === 'archer'), `seed ${seed}`);
    assert.ok(later.every((o) => o.kind === 'spear' || o.kind === 'archer'));
    assert.deepEqual([...state.sides[1].unlocked].sort(), ['archer', 'spear']);
  }
});

test('a player with nothing unlocked is still attacked by spears, and keeps nothing', () => {
  const state = newState({ unlocked: [] });
  const orders = recruits(run(state, 10));
  assert.ok(orders.length && orders.every((o) => o.kind === 'spear'));
  assert.equal(state.sides[0].unlocked.size, 0);
  assert.deepEqual([...state.sides[1].unlocked], ['spear']);
});

test('siege comes only against real walls, and never alone', () => {
  let trebuchets = 0;
  for (let seed = 0; seed < 20; seed++) {
    for (const wall of ['none', 'stakes', 'palisade', 'stone']) {
      for (const s of run(newState({ seed, wall, unlocked: ['spear', 'trebuchet'] }), 25, { life: 45 })) {
        const wave = recruits([s]).map((o) => o.kind);
        if (!wave.includes('trebuchet')) continue;
        trebuchets++;
        assert.ok(wall === 'palisade' || wall === 'stone');
        assert.ok(wave.includes('spear'));
      }
    }
  }
  assert.ok(trebuchets > 0);
});

// Is there a dry walk between two points? Checked here on a finer grid than the director's.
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

test('muster points are dry, on the map edge and connected to the castle', () => {
  // A river on the east side, and a lake that swallows the whole west edge.
  const map = fakeMap({ water: (x) => (x > 104 && x < 128) || x < -290 });
  for (let seed = 0; seed < 30; seed++) {
    const orders = recruits(run(newState({ seed, map, unlocked: ALL }), 20, { life: 45 }));
    assert.ok(orders.length);
    for (const o of orders) {
      assert.ok(!map.isWater(o.x, o.z));
      assert.ok(Math.abs(o.z) > 310, `${o.x},${o.z} is not on an open edge`);
      assert.ok(connected(map, { x: 0, z: 0 }, o));
    }
  }
});

test('ground too steep to walk is not used', () => {
  const map = fakeMap({ slope: (x) => (x > 100 && x < 124 ? 0.7 : 0.5) });
  assert.ok(reach(map, { x: 0, z: 0 }).cells.every((c) => map.slope(c.x, c.z) <= 0.6 && c.x < 108));
});

test('squads of one wave do not stand on each other', () => {
  for (let seed = 0; seed < 20; seed++) {
    for (const s of run(newState({ seed, unlocked: ALL }), 25, { life: 45 })) {
      for (const list of [recruits([s]), s.orders.filter((o) => o.order === 'march')]) {
        list.forEach((a, i) => list.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 8)));
      }
    }
  }
});

test('large waves from wave 8 sometimes come from two sides', () => {
  let split = 0;
  for (let seed = 0; seed < 20; seed++) {
    for (const s of run(newState({ seed }), 25, { life: 45 })) {
      const wave = recruits([s]);
      const xs = wave.map((o) => o.x), zs = wave.map((o) => o.z);
      if (wave.length && Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) > 320) split++;
    }
  }
  assert.ok(split > 0);
});

test('a castle on an island still gets attacked, from dry ground on the island', () => {
  const map = fakeMap({ water: (x, z) => Math.hypot(x, z) > 90 });
  assert.ok(reach(map, { x: 0, z: 0 }).landlocked);
  const orders = recruits(run(newState({ map }), 10));
  assert.ok(orders.length);
  for (const o of orders) assert.ok(!map.isWater(o.x, o.z) && Math.hypot(o.x, o.z) > 40);
});

test('difficulty changes the purse and nothing else', () => {
  const [easy, hard] = ['easy', 'hard'].map((difficulty) => {
    const state = newState({ seed: 5, difficulty });
    const start = state.sides[1].xp;
    const log = run(state, 15, { life: 45 });
    const coming = log.flatMap((s) => s.events.filter((e) => e.type === 'attack_coming'));
    const cost = recruits(log).reduce((sum, o) => sum + KINDS[o.kind].cost, 0);
    return { start, cost, total: cost + state.sides[1].xp, coming, rng: state.director.rng };
  });
  assert.ok(Math.abs(hard.start / easy.start - 2) < 1e-9);
  assert.ok(Math.abs(hard.total / easy.total - 2) < 1e-6);
  assert.ok(hard.cost > easy.cost);
  assert.deepEqual(hard.coming, easy.coming);
  assert.equal(hard.rng, easy.rng);
});
