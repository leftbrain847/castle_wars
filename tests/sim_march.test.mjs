// Squads get where they are sent on real ground, and nobody ends up on a cliff face.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/index.js';
import { addCastle, addSquad } from '../src/sim/state.js';
import { makeMap, findPath } from '../src/map/index.js';
import { makeRng } from '../src/sim/rng.js';
import { STEP, MOVE } from '../src/config/battle.js';

const game = (seed, systems) => {
  const s = newGame({ seed, systems: { townOrder: null, townStep: null, directorInit: null, directorStep: null, ...systems } });
  s.status = 'play';
  return s;
};

test('squads arrive across cliffs and hills, and stay off the cliff faces', () => {
  let sent = 0;
  const late = [];
  for (const seed of [2, 4, 8, 11, 15]) {
    const s = game(seed, { makeMap, findPath });
    const { map } = s;
    const r = makeRng(seed * 31);
    const dry = () => {
      for (;;) {
        const p = { x: r.range(-220, 220), z: r.range(-220, 220) };
        if (!map.isWater(p.x, p.z) && map.slope(p.x, p.z) < 0.3) return p;
      }
    };
    for (let k = 0; k < 6; k++) {
      const from = dry();
      const to = dry();
      const end = findPath(map, from, to, [])?.at(-1);
      if (!end || Math.hypot(end.x - to.x, end.z - to.z) > 1) continue;
      const squad = addSquad(s, { side: 0, kind: ['spear', 'archer', 'cavalry'][k % 3], ...from });
      squad.flag = { ...to };
      squad.order = 'march';
      sent++;
    }
    for (let i = 0; i < 6000 && s.squads.some((q) => q.order === 'march'); i++) {
      step(s, STEP);
      if (i % 20) continue;
      for (let j = 0; j < s.units.n; j++) {
        if (s.units.speed[j] > 0) assert.ok(map.slope(s.units.x[j], s.units.z[j]) <= MOVE.cliff + 0.05, `seed ${seed}: walking on a cliff`);
      }
    }
    for (const q of s.squads) if (q.order === 'march') late.push(`seed ${seed} squad ${q.id}`);
  }
  assert.ok(sent > 15, `${sent} sent`);
  assert.deepEqual(late, []);
});

test('a squad told to march does not stop for an enemy behind a wall', () => {
  const s = game(1);
  addCastle(s, { side: 0, x: 0, z: 0, r: 30, wall: 'stone' });
  addSquad(s, { side: 1, kind: 'spear', x: 36, z: 0 }); // stands outside, never attacks
  const mine = addSquad(s, { side: 0, kind: 'spear', x: 22, z: -14 });
  mine.flag = { x: 22, z: 16 };
  mine.order = 'march';
  // 30 m at a walk is about 18 s; after that the two may well fight across the wall
  let there = false;
  for (let i = 0; i < 400 && !there; i++) {
    step(s, STEP);
    there = Math.hypot(mine.x - 22, mine.z - 16) < 3;
  }
  assert.ok(there, `stopped at ${mine.x.toFixed(0)},${mine.z.toFixed(0)}`);
});
