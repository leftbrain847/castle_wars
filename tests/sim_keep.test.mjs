// A stone keep stands up to swords far longer than a yurt does.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/index.js';
import { addCastle, addSquad } from '../src/sim/state.js';
import { STEP } from '../src/config/battle.js';

// Seconds ten swordsmen need, with nobody defending and no wall.
function secondsToFall(kind, hp) {
  const s = newGame({ seed: 3, systems: { townOrder: null, townStep: null, directorInit: null, directorStep: null } });
  s.status = 'play';
  const c = addCastle(s, { side: 0, x: 0, z: 0 });
  c.keepHp = hp;
  c.buildings.push({ id: 1, kind, x: 0, z: 0, ry: 0, done: 1, hp });
  const squad = addSquad(s, { side: 1, kind: 'sword', x: 12, z: 0 });
  squad.flag = { x: 0, z: 0 };
  squad.order = 'attack';
  for (let i = 0; i < 6000; i++) {
    step(s, STEP);
    if (c.keepHp <= 0) return i * STEP;
  }
  return Infinity;
}

test('ten swordsmen tear down a yurt quickly and a keep slowly', () => {
  const yurt = secondsToFall('yurt', 600);
  const keep = secondsToFall('keep', 3000);
  assert.ok(yurt < 40, `yurt ${yurt} s`);
  assert.ok(keep > 75 && keep < 300, `keep ${keep} s`);
});
