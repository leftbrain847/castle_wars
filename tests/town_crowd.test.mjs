import { test } from 'node:test';
import assert from 'node:assert';
import { performance } from 'node:perf_hooks';
import { load, save } from '../src/sim/index.js';
import { crowding, crowdStep, measureGround } from '../src/town/crowd.js';
import { addPeople } from '../src/town/people.js';
import { BUILDINGS, CROWD, TOWN } from '../src/config/town.js';
import { addEnemies, fakeMap, run, townGame } from './town_help.mjs';

// Pushed straight on, so these tests don't lean on the build and people files.
function setup(options) {
  const s = townGame(options);
  const c = s.castles[0];
  c.town.people.length = 0;
  return { s, c };
}
const settle = (c, n) => { for (let i = 0; i < n; i++) c.town.people.push({ id: 1000 + i, x: c.x, z: c.z, h: 0, speed: 0, act: 'idle', actT: 0 }); };
const put = (c, kind, dx = 0, dz = 0) => c.buildings.push({ id: 100 + c.buildings.length, kind, x: c.x + dx, z: c.z + dz, ry: 0, done: 1, hp: BUILDINGS[kind].hp });
function tick(s, c, seconds) {
  const seen = [];
  for (let i = 0; i < seconds * 10; i++) { s.events.length = 0; s.t += 0.1; crowdStep(s, c, 0.1); seen.push(...s.events); }
  return seen;
}

test('flat ground is what is dry and level inside the outer ring', () => {
  const { c } = setup();
  assert.ok(Math.abs(c.town.flat - Math.PI * 15 ** 2) < 40, `${c.town.flat}`);
  const half = setup({ map: fakeMap({ water: (x) => x > 0.5 }) });
  assert.ok(half.c.town.flat < c.town.flat * 0.6);
});
test('more people than homes fills the ground and changes the mood', () => {
  const { c } = setup();
  settle(c, 8);
  const calm = crowding(c);
  assert.equal(calm.mood, 'roomy');
  assert.deepEqual(calm.suggest, []);
  settle(c, 80);
  const packed = crowding(c);
  assert.equal(packed.mood, 'full');
  assert.equal(packed.canRecruit, false);
  assert.deepEqual(packed.suggest, ['expand', 'move']);
  assert.ok(packed.buildSpeed < calm.buildSpeed && packed.problemRate > calm.problemRate);
});
test('no flat ground is level zero, not a division by zero', () => {
  const { c } = setup();
  c.town.flat = 0;
  assert.equal(crowding(c).level, 0);
});
test('a wider ring eases the crowding', () => {
  const { s, c } = setup();
  settle(c, 50);
  const before = crowding(c).level;
  c.rings.push({ ...c.rings[0], r: 25 });
  measureGround(s, c);
  assert.ok(crowding(c).level < before / 2);
});
test('soldiers near the castle take up room', () => {
  const { s, c } = setup();
  settle(c, 8);
  addEnemies(s, 6, 20, 20);
  for (let i = 0; i < s.units.n; i++) if (s.units.side[i] === 1) s.units.side[i] = 0;
  tick(s, c, 2);
  assert.ok(c.town.soldiers >= 6);
});
test('newcomers arrive one at a time, sooner with a granary', () => {
  const plain = setup();
  assert.equal(tick(plain.s, plain.c, CROWD.arriveSec * 2 + 1).filter((e) => e.type === 'arrived').length, 2);
  const fed = setup();
  put(fed.c, 'granary', 8, 0);
  assert.ok(tick(fed.s, fed.c, CROWD.arriveSec * 2 + 1).filter((e) => e.type === 'arrived').length > 1);
  assert.ok(fed.c.town.arriveIn < CROWD.arriveSec);
});
test('nobody arrives while enemies are inside the wall, or the town is on carts', () => {
  const raided = setup();
  addEnemies(raided.s, 1, 0, 0);
  assert.equal(tick(raided.s, raided.c, 60).filter((e) => e.type === 'arrived').length, 0);
  const moving = setup();
  moving.c.town.away = true;
  assert.equal(tick(moving.s, moving.c, 60).length, 0);
});
test('nobody arrives once the town is well past full or at its limit', () => {
  const { s, c } = setup();
  settle(c, TOWN.folk.max);
  assert.equal(tick(s, c, 60).filter((e) => e.type === 'arrived').length, 0);
});
test('each worsening mood is announced once', () => {
  const { s, c } = setup();
  settle(c, 45);
  const seen = tick(s, c, 3).filter((e) => e.type === 'crowded');
  assert.equal(seen.length, 1);
  assert.equal(tick(s, c, 3).filter((e) => e.type === 'crowded').length, 0);
});
test('a market pays its castle side', () => {
  const { s, c } = setup({ xp: 0 });
  put(c, 'market', 8, 0);
  tick(s, c, 20);
  assert.ok(Math.abs(s.sides[0].xp - 20 * BUILDINGS.market.xpPerSec) < 0.5, `${s.sides[0].xp}`);
});
test('crowding state survives a save and load', () => {
  const { s, c } = setup();
  run(s, 25.5);
  const back = load(save(s), { systems: s.systems });
  run(s, 10);
  run(back, 10);
  assert.deepEqual(back.castles, s.castles);
  assert.equal(c.town.flat, back.castles[0].town.flat);
});
test('a big town is quick to step', () => {
  const { s, c } = setup();
  settle(c, 90);
  for (let i = 0; i < 40; i++) put(c, 'tent', (i % 7) - 3, Math.floor(i / 7) - 3);
  const t = performance.now();
  for (let i = 0; i < 1000; i++) { s.t += 0.1; crowdStep(s, c, 0.1); crowding(c); }
  assert.ok((performance.now() - t) / 1000 < 0.5);
});
test('housing newcomers earns XP; people sleeping rough earn none', () => {
  const s = townGame({ xp: 0 });
  const c = s.castles[0];
  addPeople(s, c, 10);
  run(s, 5);
  assert.equal(s.sides[0].xp, 0);
  for (let i = 0; i < 2; i++) c.buildings.push({ id: 90 + i, kind: 'tent', x: 8, z: 6 * i, ry: 0, done: 1, hp: 60 });
  run(s, 10);
  assert.ok(s.sides[0].xp > 0.5, `${s.sides[0].xp}`);
});
test('a town with no new homes slows, then stops growing a little past its homes', () => {
  const s = townGame();
  const c = s.castles[0];
  run(s, 60);
  const early = c.town.people.length;
  assert.ok(early > TOWN.startFolk, `${early} after a minute`);
  run(s, 60 * 9);
  const { people, homes } = crowding(c);
  assert.ok(people > homes && people <= Math.ceil(homes * (1 + CROWD.overHomes)), `${people}/${homes}`);
});
test('people want more room as the castle grows grander', () => {
  const s = townGame();
  const c = s.castles[0];
  const at = (stage) => { c.stage = stage; return crowding(c).used; };
  assert.ok(at('yurt') < at('palisade') && at('palisade') < at('stone') && at('stone') < at('keep') && at('keep') < at('great'));
});
