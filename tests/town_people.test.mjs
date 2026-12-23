import { test } from 'node:test';
import assert from 'node:assert';
import { addPeople, peopleStep, removePeople } from '../src/town/people.js';
import { townOrder, townStep } from '../src/town/index.js';
import { solid } from '../src/town/util.js';
import { BUILDINGS, TOWN, WALLS } from '../src/config/town.js';
import { addEnemies, fakeMap, run, townGame } from './town_help.mjs';

const order = (s, kind) => townOrder(s, { type: 'build', castle: s.castles[0].id, kind, placed: false });

function crowdedTown({ folk = 40, wall = 'none', r = 40 } = {}) {
  const s = townGame({ xp: 100000 });
  const c = s.castles[0];
  const hp = WALLS[wall].hp;
  Object.assign(c.rings[0], { r, wall, hpMax: hp, hp: hp * 24, segs: new Array(24).fill(hp) });
  addPeople(s, c, folk - c.town.people.length);
  return s;
}
// Deepest any person is inside a footprint, ignoring footprints younger than a few seconds.
function deepest(s, born) {
  const c = s.castles[0];
  let worst = 0;
  for (const b of c.buildings) {
    if (!solid(c, b) || s.t - (born.get(b.id) ?? 0) < 4) continue;
    for (const p of c.town.people) worst = Math.max(worst, BUILDINGS[b.kind].r - Math.hypot(p.x - b.x, p.z - b.z));
  }
  return worst;
}

test('a crowded town finishes every job with nobody inside a footprint or through the wall', () => {
  const s = crowdedTown({ wall: 'stakes' });
  const c = s.castles[0];
  const born = new Map();
  const queue = ['barracks', 'granary', 'well', 'well', 'range', 'market', 'market', 'well', 'granary', 'barracks'];
  for (let i = 0; i < 14; i++) queue.push('house', 'tent');
  queue.push('watchtower', 'watchtower', 'watchtower', 'palisade');
  let refused = 0;
  let worst = 0;
  let through = 0;
  const was = new Map();
  for (let step = 0; step < 3000; step++) {
    if (step % 25 === 0 && queue.length) {
      const got = order(s, queue.shift());
      if (!got.ok) refused++;
      else if (got.id) born.set(got.id, s.t);
    }
    run(s, 0.1);
    worst = Math.max(worst, deepest(s, born));
    for (const p of c.town.people) {
      const d = Math.hypot(p.x, p.z);
      const gate = Math.abs(Math.atan2(p.x, p.z)) * 40 < 1.6;
      if (was.has(p.id) && (was.get(p.id) < 40) !== (d < 40) && !gate) through++;
      was.set(p.id, d);
    }
  }
  const left = c.buildings.filter((b) => b.done < 1).length + c.town.work.length;
  console.log(`buildings ${c.buildings.length}, refused ${refused}, unfinished ${left}, deepest overlap ${worst.toFixed(3)} m`);
  assert.equal(queue.length, 0);
  assert.equal(left, 0);
  assert.ok(c.buildings.length > 30);
  assert.ok(worst < 0.05, `someone stood ${worst} m inside`);
  assert.equal(through, 0);
});
test('walkers turn and move smoothly', () => {
  const s = crowdedTown();
  for (const k of ['barracks', 'tent', 'tent', 'well']) order(s, k);
  const c = s.castles[0];
  const last = new Map();
  for (let i = 0; i < 600; i++) {
    run(s, 0.1);
    for (const p of c.town.people) {
      const q = last.get(p.id);
      if (q) {
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) <= TOWN.folk.hurry * 0.2 + 0.3, 'jumped');
        const turn = Math.abs(Math.atan2(Math.sin(p.h - q.h), Math.cos(p.h - q.h)));
        assert.ok(turn <= TOWN.folk.turn * 0.1 + 1e-9, 'snapped round');
      }
      last.set(p.id, { x: p.x, z: p.z, h: p.h });
    }
  }
});
test('builders carry from the store and hammer', () => {
  const s = townGame();
  order(s, 'barracks');
  const acts = new Set();
  for (let i = 0; i < 400; i++) { run(s, 0.1); for (const p of s.castles[0].town.people) acts.add(p.act); }
  assert.deepEqual([...acts].sort(), ['carry', 'cheer', 'hammer', 'idle', 'walk']);
});
test('townsfolk hurry to the heart while enemies are close, then go back to work', () => {
  const s = townGame();
  order(s, 'barracks');
  run(s, 5);
  addEnemies(s, 6, 0, -(TOWN.startRing + 3));
  s.units.speed.fill(0);
  const done = () => s.castles[0].buildings.find((b) => b.kind === 'barracks').done;
  const c = s.castles[0];
  for (let i = 0; i < 100; i++) peopleStep(s, c, 0.1);
  const held = done();
  for (let i = 0; i < 100; i++) peopleStep(s, c, 0.1);
  assert.equal(done(), held);
  assert.ok(c.town.people.every((p) => Math.hypot(p.x, p.z) < 8));
  s.units.hp.fill(0);
  for (let i = 0; i < 200; i++) peopleStep(s, c, 0.1);
  assert.ok(done() > held);
});
test('damage is repaired for free once the knocking stops', () => {
  const s = crowdedTown({ folk: 8, wall: 'stakes', r: 20 });
  const c = s.castles[0];
  const ring = c.rings[0];
  run(s, 1);
  ring.segs[12] = 0;
  ring.hp -= 60;
  c.keepHp -= 100;
  const xp = s.sides[0].xp;
  run(s, TOWN.repairDelay - 1);
  assert.equal(ring.segs[12], 0);
  run(s, 70); // before the first town problem
  assert.equal(ring.segs[12], 60);
  assert.equal(ring.hp, 60 * 24);
  assert.equal(c.keepHp, c.keepMax);
  assert.equal(s.sides[0].xp, xp);
});
test('nobody mends a building while it burns', () => {
  const s = townGame();
  const c = s.castles[0];
  c.keepHp -= 100;
  s.problems.push({ id: 1, kind: 'fire', castle: c.id, building: c.buildings[0].id, x: 0, z: 0, endsAt: 1e9 });
  for (let i = 0; i < 300; i++) { s.t += 0.1; peopleStep(s, c, 0.1); }
  assert.ok(!c.town.people.some((p) => p.job));
});
test('a town that has moved off neither walks nor builds', () => {
  const s = townGame();
  const c = s.castles[0];
  order(s, 'tent');
  c.town.away = true;
  const before = JSON.stringify([c.town.people, c.buildings]);
  for (let i = 0; i < 100; i++) peopleStep(s, c, 0.1);
  assert.equal(JSON.stringify([c.town.people, c.buildings]), before);
});
test('people who leave walk out; the sick just go', () => {
  const s = crowdedTown({ folk: 10 });
  const c = s.castles[0];
  assert.equal(removePeople(s, c, 3, { vanish: true }), 3);
  assert.equal(c.town.people.length, 7);
  removePeople(s, c, 2);
  const going = c.town.people.filter((p) => p.leave).map((p) => p.id);
  assert.equal(going.length, 2);
  run(s, 45);
  assert.ok(!c.town.people.some((p) => going.includes(p.id)));
});
test('a step with 90 people and 40 buildings stays well under a millisecond', () => {
  const s = crowdedTown({ folk: 90, wall: 'stakes', r: 50 });
  const c = s.castles[0];
  for (let i = 0; i < 39; i++) order(s, i % 2 ? 'tent' : 'house');
  for (let i = 0; i < 100; i++) townStep(s, 0.1);
  const t0 = performance.now();
  for (let i = 0; i < 1000; i++) { s.t += 0.1; townStep(s, 0.1); }
  const ms = (performance.now() - t0) / 1000;
  console.log(`townStep: ${ms.toFixed(3)} ms with ${c.town.people.length} people, ${c.buildings.length} buildings`);
  assert.ok(ms < 1, `${ms} ms`);
});
test('in a wide town only the side under attack takes shelter', () => {
  const s = crowdedTown({ folk: 40, wall: 'stakes', r: 60 });
  const c = s.castles[0];
  c.town.work.push({ kind: 'wall', ring: 0, to: 'palisade', done: 0, paid: 0, at: 0 });
  run(s, 10);
  addEnemies(s, 6, 0, -62);
  s.units.speed.fill(0);
  const before = c.town.work[0].done;
  for (let i = 0; i < 100; i++) peopleStep(s, c, 0.1);
  assert.ok(c.town.work[0].done > before, 'the far side should keep building');
  assert.ok(!c.town.people.some((p) => p.act === 'hammer' && Math.hypot(p.x, p.z + 62) < TOWN.folk.flee));
});
test('townsfolk keep out of a lake inside the walls and still build the wall over it', () => {
  const s = townGame({ xp: 10000, map: fakeMap({ water: (x, z) => Math.hypot(x - 14, z - 3) < 6 }) });
  const c = s.castles[0];
  for (const kind of ['stakes', 'barracks', 'tent', 'tent']) assert.ok(order(s, kind).ok, kind);
  for (let i = 0; i < 2400; i++) {
    run(s, 0.1);
    for (const p of c.town.people) assert.ok(!s.map.isWater(p.x, p.z), `${p.act} in the lake at ${s.t}`);
  }
  assert.equal(c.rings[0].wall, 'stakes');
  assert.ok(c.buildings.every((b) => b.done >= 1));
});
test('a tent gets hands at once although a great wall was ordered first', () => {
  const s = crowdedTown({ folk: 30, r: 60 });
  const c = s.castles[0];
  c.town.work.push({ kind: 'wall', ring: 0, to: 'stakes', done: 0, paid: 0, at: 0 });
  run(s, 3);
  c.town.people.length = 20;
  for (const p of c.town.people) p.job = null;
  const tent = order(s, 'tent');
  run(s, 3);
  assert.equal(c.town.people.filter((p) => p.job?.id === tent.id).length >= 2, true);
});
