import { test } from 'node:test';
import assert from 'node:assert';
import { townOrder } from '../src/town/index.js';
import { load, save } from '../src/sim/index.js';
import { problemStep } from '../src/town/problems.js';
import { BUILDINGS, PROBLEMS } from '../src/config/town.js';
import { addEnemies, fakeMap, run, townGame } from './town_help.mjs';

const put = (c, kind, dx = 8, dz = 0) => {
  const b = { id: 100 + c.buildings.length, kind, x: c.x + dx, z: c.z + dz, ry: 0, done: 1, hp: BUILDINGS[kind].hp };
  c.buildings.push(b);
  return b;
};
function setup(options) {
  const s = townGame({ xp: 200, ...options });
  return { s, c: s.castles[0] };
}
// Runs until a problem is open, or the time is up.
function until(s, seconds = 200) {
  for (let i = 0; i < seconds * 10 && !s.problems.length; i++) run(s, 0.1);
  return s.problems[0];
}
// Puts one kind of problem on the table, whatever the dice would have said.
function force(s, c, kind, extra) {
  s.problems.length = 0;
  c.town.nextProblem = Infinity;
  const p = { id: 900, kind, castle: c.id, name: kind, what: '', cost: PROBLEMS.kinds[kind].cost, x: c.x, z: c.z, endsAt: s.t + PROBLEMS.kinds[kind].limit, ...extra };
  s.problems.push(p);
  return p;
}
const answer = (s, id) => townOrder(s, { type: 'solve', problem: id });

test('the first trouble waits, then comes alone', () => {
  const { s } = setup();
  assert.equal(until(s, PROBLEMS.firstAfter - 1), undefined);
  const seen = run(s, 3);
  assert.equal(seen.filter((e) => e.type === 'problem').length, 1);
  run(s, 5);
  assert.equal(s.problems.length, 1);
});
test('solving costs XP and says so', () => {
  const { s } = setup();
  const p = until(s);
  const xp = s.sides[0].xp;
  const seen = run(s, 0.1, [{ type: 'solve', problem: p.id }]);
  assert.ok(seen.some((e) => e.type === 'problem_solved'));
  assert.ok(Math.abs(s.sides[0].xp - (xp - p.cost)) < 1e-9);
  assert.equal(s.problems.length, 0);
});
test('a bad or unaffordable solve is refused and charges nothing', () => {
  const { s, c } = setup();
  const p = force(s, c, 'feud');
  for (const id of [undefined, NaN, 'constructor', '__proto__', 1]) assert.equal(answer(s, id).reason, 'no_problem');
  s.sides[0].xp = 1;
  assert.equal(answer(s, p.id).reason, 'xp');
  assert.equal(s.sides[0].xp, 1);
});
test('fire burns a tent but leaves it standing', () => {
  const { s, c } = setup();
  const tent = put(c, 'tent');
  force(s, c, 'fire', { building: tent.id });
  const seen = run(s, PROBLEMS.kinds.fire.limit + 1);
  assert.ok(seen.some((e) => e.type === 'problem_lost'));
  assert.ok(tent.hp > 0 && tent.hp < BUILDINGS.tent.hp);
});
test('a well slows a fire', () => {
  const hurt = (well) => {
    const { s, c } = setup();
    const tent = put(c, 'tent');
    if (well) put(c, 'well', -8);
    force(s, c, 'fire', { building: tent.id });
    run(s, 10);
    return BUILDINGS.tent.hp - tent.hp;
  };
  assert.ok(hurt(true) < hurt(false));
});
test('fire never takes the yurt below its floor', () => {
  const { s, c } = setup();
  const floor = c.keepMax * PROBLEMS.kinds.fire.heartFloor;
  c.keepHp = floor + 5;
  force(s, c, 'fire', { building: c.buildings[0].id });
  run(s, PROBLEMS.kinds.fire.limit);
  assert.equal(c.keepHp, floor);
});
test('unsolved theft takes a capped share of XP; an unsolved feud slows building for a while', () => {
  const { s, c } = setup({ xp: 1000 });
  force(s, c, 'theft');
  run(s, PROBLEMS.kinds.theft.limit + 1);
  assert.equal(s.sides[0].xp, 1000 - PROBLEMS.kinds.theft.stealMax);
  force(s, c, 'feud');
  run(s, PROBLEMS.kinds.feud.limit + 1);
  assert.equal(c.town.effects[0].buildSpeed, PROBLEMS.kinds.feud.slow);
  run(s, PROBLEMS.kinds.feud.slowFor + 1);
  assert.equal(c.town.effects.length, 0);
});
test('a festival speeds building if paid for and costs nothing if ignored', () => {
  const { s, c } = setup();
  const p = force(s, c, 'festival');
  assert.equal(answer(s, p.id).ok, true);
  assert.ok(c.town.effects[0].buildSpeed > 1);
  c.town.effects.length = 0;
  force(s, c, 'festival');
  const xp = s.sides[0].xp;
  run(s, PROBLEMS.kinds.festival.limit + 1);
  assert.equal(s.sides[0].xp, xp);
  assert.equal(c.town.effects.length, 0);
});
test('a town by water or with a well is never thirsty', () => {
  const dry = setup();
  const wet = setup({ map: fakeMap({ water: (x) => x > 25 }) });
  const seen = ({ s, c }) => {
    const kinds = new Set();
    for (let i = 0; i < 60; i++) {
      c.town.nextProblem = 0;
      c.town.lastProblem = null;
      s.problems.length = 0;
      run(s, 0.1);
      kinds.add(s.problems[0].kind);
    }
    return kinds;
  };
  assert.ok(seen(dry).has('thirst'));
  assert.ok(!seen(wet).has('thirst'));
  put(dry.c, 'well');
  assert.ok(!seen(dry).has('thirst'));
});
test('a large attack clears the open problem without penalty and starts none', () => {
  const { s, c } = setup();
  force(s, c, 'theft');
  addEnemies(s, PROBLEMS.largeAttack, 60, 0);
  const seen = run(s, 0.1);
  assert.equal(s.problems.length, 0);
  assert.ok(!seen.some((e) => e.type === 'problem_lost'));
  c.town.nextProblem = 0;
  run(s, 0.1);
  assert.equal(s.problems.length, 0);
});
test('the director calling a large attack, or a town on the move, also means quiet', () => {
  for (const hush of [(s) => { s.director.attack = 'large'; }, (s, c) => { c.town.away = true; }, (s, c) => { s.caravan = { castle: c.id }; }]) {
    const { s, c } = setup();
    hush(s, c);
    c.town.nextProblem = 0;
    s.t = 100;
    // problemStep alone: these stand-ins are not a whole caravan or director
    problemStep(s, 0.1);
    assert.equal(s.problems.length, 0);
  }
});
test('the same seed brings the same troubles, through a save and load', () => {
  const { s } = setup({ seed: 7 });
  until(s);
  const back = load(save(s), { systems: s.systems });
  assert.deepEqual(back.problems, s.problems);
  run(s, 300);
  run(back, 300);
  assert.deepEqual(back.problems, s.problems);
  assert.deepEqual(back.castles, s.castles);
});
test('a town in sight of a lake never runs dry', () => {
  const { s, c } = setup({ map: fakeMap({ water: (x) => x > 50 }) });
  c.buildings = c.buildings.filter((b) => b.kind !== 'well');
  const seen = run(s, 1200).filter((e) => e.type === 'problem').map((e) => e.kind);
  assert.ok(seen.length > 3);
  assert.ok(!seen.includes('thirst'), seen.join());
});
