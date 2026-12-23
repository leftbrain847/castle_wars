// The connected game: town, enemies and battle in one state.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step, save, load } from '../src/sim/game.js';
import { STEP } from '../src/config/battle.js';
import { TOWN, BUILDINGS } from '../src/config/town.js';

// Tries spots outward from the middle until the town accepts one.
function founded(seed) {
  const s = newGame({ seed });
  for (let r = 0; r < s.map.size / 2 && s.status === 'site'; r += 12) {
    for (let a = 0; a < 8 && s.status === 'site'; a++) {
      step(s, STEP, [{ type: 'found', x: Math.sin(a) * r, z: Math.cos(a) * r }]);
    }
  }
  return s;
}

test('founding makes a real town with squads and its own XP', () => {
  const s = founded(3);
  assert.equal(s.status, 'play');
  const castle = s.castles[0];
  assert.equal(castle.id, s.sides[0].castleId);
  assert.equal(castle.buildings[0].kind, 'yurt');
  assert.equal(castle.keepHp, BUILDINGS.yurt.hp);
  assert.equal(s.sides[0].xp, TOWN.startXp);
  assert.ok(s.squads.length > 0);
});

test('a long connected game repeats exactly, and survives a save in the middle', () => {
  const run = (s, n) => { for (let i = 0; i < n; i++) step(s, STEP); return s; };
  const straight = save(run(founded(4), 2400));
  assert.equal(straight, save(run(founded(4), 2400)));
  const half = save(run(founded(4), 1300));
  assert.equal(save(run(load(half), 1100)), straight);
  assert.ok(JSON.parse(straight).director.wave > 0, 'an attack mustered');
});

test('the real map is connected and squads find their way on it', () => {
  const s = founded(5);
  assert.ok(s.map.walk && s.map.features, 'not the stand-in map');
  const squad = s.squads[0];
  const { x, z } = s.castles[0];
  // A place some way off that can be stood on and walked to.
  let goal = null;
  for (let a = 0; a < 16 && !goal; a++) {
    const to = { x: x + Math.sin(a) * 70, z: z + Math.cos(a) * 70 };
    if (!s.map.inside(to.x, to.z) || s.map.isWater(to.x, to.z)) continue;
    const end = s.systems.findPath(s.map, { x: squad.x, z: squad.z }, to, [])?.at(-1);
    if (end && Math.hypot(end.x - to.x, end.z - to.z) < 1) goal = to;
  }
  assert.ok(goal);
  step(s, STEP, [{ type: 'flag', squad: squad.id, ...goal }]);
  for (let i = 0; i < 1400 && squad.order === 'march'; i++) step(s, STEP);
  assert.equal(squad.order, 'hold');
  assert.ok(Math.hypot(squad.x - goal.x, squad.z - goal.z) < 3);
});
