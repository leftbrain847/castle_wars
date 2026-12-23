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
