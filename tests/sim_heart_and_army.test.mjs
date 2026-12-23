// The heart of a castle under attack, and the most squads an enemy may lead.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/index.js';
import { addCastle } from '../src/sim/state.js';
import { damageHeart, damageBuilding } from '../src/sim/walls.js';
import { armyLimit } from '../src/sim/army.js';
import { ARMY, KINDS, STEP } from '../src/config/battle.js';

const game = (systems) => {
  const s = newGame({ seed: 2, systems: { townOrder: null, townStep: null, directorInit: null, directorStep: null, ...systems } });
  s.status = 'play';
  return s;
};
const building = (id, kind, hp, done) => ({ id, kind, x: 0, z: 0, ry: 0, done, hp });

test('blows land on the yurt until the new keep is finished', () => {
  const s = game();
  const c = addCastle(s, { side: 0, x: 0, z: 0 });
  c.keepHp = 600;
  c.buildings.push(building(1, 'yurt', 600, 1), building(2, 'keep', 3000, 0.5));
  damageHeart(s, c, 100);
  assert.equal(c.buildings[1].hp, 3000, 'the building site takes none of it');
  assert.ok(c.keepHp < 600 && c.keepHp === c.buildings[0].hp);
  const before = c.keepHp;
  damageBuilding(s, c, c.buildings[1], 1e6);
  assert.equal(c.buildings[1].hp, 0, 'the site can be wrecked');
  assert.equal(c.keepHp, before, 'and that does not lose the castle');
  c.buildings[1] = building(3, 'keep', 3000, 1);
  damageHeart(s, c, 100);
  assert.ok(c.buildings[1].hp < 3000 && c.keepHp === c.buildings[1].hp, 'a finished keep is the heart');
});

test('an enemy side stops at its ceiling, uncharged, and a finished keep raises it', () => {
  let orders = [];
  const s = game({ directorStep: () => orders });
  const foe = s.sides[1];
  foe.xp = 1e5;
  foe.unlocked.add('trebuchet');
  const hire = { type: 'recruit', side: 1, kind: 'trebuchet', x: 60, z: 60 };
  orders = Array(ARMY.squads + 3).fill(hire);
  step(s, STEP);
  const mine = () => s.squads.filter((q) => q.side === 1).length;
  assert.equal(mine(), ARMY.squads);
  assert.equal(s.events.filter((e) => e.why === 'army_full').length, 3);
  assert.equal(foe.xp, 1e5 - ARMY.squads * KINDS.trebuchet.cost);
  const c = addCastle(s, { side: 1, x: 150, z: 150 });
  c.buildings.push(building(1, 'keep', 3000, 0.9));
  assert.equal(armyLimit(s, 1), ARMY.squads);
  c.buildings[0].done = 1;
  assert.equal(armyLimit(s, 1), ARMY.withKeep);
});
