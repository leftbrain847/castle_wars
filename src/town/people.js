// The townsfolk: who comes and goes, what each does this step, and how they walk without bumping into things.
import { BUILDINGS, TOWN } from '../config/town.js';
import { crowding } from './crowd.js';
import { addWork, assign, canRepairInDanger, finishJob, jobOpen, release, standFor, storeFor } from './works.js';
import { TAU, around, dist, doneLooking, freeSpot, headingTo, heartOf, lookRound, outerRing, turnToward, walkTo } from './util.js';

const F = TOWN.folk;

export function addPeople(state, castle, n, from) {
  const { town } = castle;
  const ring = outerRing(castle);
  const at = from ?? around(castle, ring.gates[0] ?? 0, ring.r - 1.6);
  for (let i = 0; i < n && town.people.length < F.max; i++) {
    const spot = freeSpot(castle, at.x + state.rng.range(-1.2, 1.2), at.z + state.rng.range(-1.2, 1.2));
    town.folkId = (town.folkId || 0) + 1;
    town.people.push({
      id: town.folkId, ...spot, h: headingTo(spot.x, spot.z, castle.x, castle.z), speed: 0, act: 'idle', actT: 0, job: null,
      pace: 1 + state.rng.range(-F.paceSpread, F.paceSpread), wait: state.rng.range(0, 2),
      gx: null, gz: null, face: null, stroll: null, round: 0, turn: 1, stuck: 0, markX: spot.x, markZ: spot.z, leave: 0,
    });
  }
}

// `vanish` takes them at once (sickness); otherwise they walk out through a gate first. Idle hands go first.
export function removePeople(state, castle, n, { vanish = false } = {}) {
  const { people } = castle.town;
  let left = n;
  for (const busy of [false, true]) {
    for (let i = people.length - 1; i >= 0 && left > 0; i--) {
      const p = people[i];
      if (p.leave || !!p.job !== busy) continue;
      left--;
      release(p);
      if (vanish) people.splice(i, 1);
      else p.leave = F.leaveSec;
    }
  }
  return n - left;
}

function show(p, act, dt) {
  if (p.act !== act) { p.act = act; p.actT = 0; }
  p.actT += dt;
}

const moving = (p, act) => (p.speed > 0.08 ? act : 'idle');

function stand(p, face, dt, act = 'idle') {
  p.speed = 0;
  if (face) turnToward(p, headingTo(p.x, p.z, face.x, face.z), dt);
  show(p, act, dt);
}

// Worked out once for each leg of the trip, and again only if something is put down on it.
function spotFor(state, castle, job) {
  const { spot } = job;
  if (spot && freeSpot(castle, spot.x, spot.z).x === spot.x) return spot;
  job.spot = job.phase === 'fetch' ? storeFor(castle, standFor(state, castle, job)) : standFor(state, castle, job);
  return job.spot;
}

// go → hammer → fetch → back (carrying) → hammer ...
function work(state, castle, p, dt, speed) {
  const { job } = p;
  if (!jobOpen(state, castle, job)) return finishJob(castle, p);
  const atStore = job.phase === 'fetch';
  const spot = spotFor(state, castle, job);
  if (job.phase === 'hammer') {
    if (dist(p.x, p.z, spot.x, spot.z) > 0.8) { job.phase = 'go'; return; }
    stand(p, spot.face, dt, 'hammer');
    addWork(state, castle, job, dt, speed);
    job.t += dt;
    // The further the haul, the longer each stint, so far-off walls still get built.
    if (job.t >= Math.max(F.hammerSec, dist(p.x, p.z, castle.x, castle.z) * F.hammerPerMetre)) { job.phase = 'fetch'; job.spot = null; job.t = 0; }
    return;
  }
  if (job.t > 0) { // picking up the load
    stand(p, spot.face, dt);
    job.t -= dt;
    if (job.t <= 0) { job.phase = 'back'; job.spot = null; job.t = 0; }
    return;
  }
  const carrying = job.phase === 'back';
  if (!walkTo(castle, p, spot.x, spot.z, carrying ? F.carry : F.walk, dt, state.map)) {
    show(p, moving(p, carrying ? 'carry' : 'walk'), dt);
  } else if (atStore) job.t = F.restSec;
  else { job.phase = 'hammer'; job.t = 0; stand(p, spot.face, dt); }
}

const wallsBetween = (castle, a, b) => {
  const from = dist(a.x, a.z, castle.x, castle.z);
  const to = dist(b.x, b.z, castle.x, castle.z);
  return castle.rings.some((g) => g.wall !== 'none' && (from < g.r) !== (to < g.r));
};

// A new place to wander to: beside a building, by a gate, or over to a neighbour.
function pickStroll(state, castle, p) {
  const ring = outerRing(castle);
  const pick = state.rng.int(10);
  const a = state.rng.range(0, TAU);
  let at;
  let r;
  if (pick < 6 && castle.buildings.length) {
    at = castle.buildings[state.rng.int(castle.buildings.length)];
    r = BUILDINGS[at.kind].r + 0.8;
  } else if (pick < 8) {
    at = around(castle, ring.gates[state.rng.int(ring.gates.length)] ?? 0, ring.r - 3);
    r = 1.5;
  } else {
    at = castle.town.people[state.rng.int(castle.town.people.length)];
    r = 1.2;
  }
  const to = freeSpot(castle, at.x + Math.sin(a) * r, at.z + Math.cos(a) * r);
  if (dist(to.x, to.z, castle.x, castle.z) > ring.r - 0.8 || state.map.isWater(to.x, to.z)) return;
  if (wallsBetween(castle, p, to) && state.rng() > F.farStroll) { // a long way round, so just amble nearby
    const by = freeSpot(castle, p.x + Math.sin(a) * F.amble, p.z + Math.cos(a) * F.amble);
    if (wallsBetween(castle, p, by) || dist(by.x, by.z, castle.x, castle.z) > ring.r - 0.8 || state.map.isWater(by.x, by.z)) p.wait = 0.5;
    else { p.stroll = by; p.face = null; }
    return;
  }
  p.stroll = { x: to.x, z: to.z };
  p.face = { x: at.x, z: at.z };
}

function idle(state, castle, p, dt) {
  if (p.stroll) {
    p.wait -= dt; // a stroll that drags on is given up
    if (!walkTo(castle, p, p.stroll.x, p.stroll.z, F.walk, dt, state.map) && p.wait > -F.strollSec) {
      show(p, moving(p, 'walk'), dt);
      return;
    }
    p.stroll = null;
    p.wait = state.rng.range(...F.idleSec);
  }
  stand(p, p.face, dt, p.act === 'cheer' && p.wait > 0 ? 'cheer' : 'idle');
  p.wait -= dt;
  if (p.wait <= 0) pickStroll(state, castle, p);
}

// Everyone has their own place round the heart, so they gather instead of stacking.
function shelter(state, castle, p, dt) {
  const heart = heartOf(castle) ?? castle;
  const r = (BUILDINGS[heart.kind]?.r ?? 2) + 0.6 + (p.id % 3) * 0.6;
  const to = freeSpot(castle, heart.x + Math.sin(p.id * 2.4) * r, heart.z + Math.cos(p.id * 2.4) * r);
  p.stroll = null;
  if (dist(p.x, p.z, to.x, to.z) < 1.2 && p.stuck > 1) return stand(p, null, dt);
  if (walkTo(castle, p, to.x, to.z, F.hurry, dt, state.map)) return stand(p, null, dt);
  show(p, moving(p, 'walk'), dt);
}

// Walks out of the nearest way; true once gone.
function leave(state, castle, p, dt) {
  const ring = outerRing(castle);
  const out = around(castle, ring.gates[0] ?? 0, ring.r + 5);
  p.leave -= dt;
  const there = walkTo(castle, p, out.x, out.z, F.walk, dt, state.map);
  show(p, moving(p, 'walk'), dt);
  return there || p.leave <= 0;
}

// Enemies at or inside the outer wall, as a flat list of x, z. Reused every step.
const raiders = [];
function spotRaiders(state, castle) {
  const u = state.units;
  const range = outerRing(castle).r + F.danger;
  raiders.length = 0;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] === 0 || u.hp[i] <= 0 || u.side[i] === castle.side) continue;
    if ((u.x[i] - castle.x) ** 2 + (u.z[i] - castle.z) ** 2 < range * range) raiders.push(u.x[i], u.z[i]);
  }
}

const near = (x, z) => {
  for (let i = 0; i < raiders.length; i += 2) if ((raiders[i] - x) ** 2 + (raiders[i + 1] - z) ** 2 < F.flee * F.flee) return true;
  return false;
};

// In a wide town only those near the fighting run, or near it at the place they work: the far side carries on.
const inDanger = (p) => raiders.length > 0 && (near(p.x, p.z) || (!!p.job?.spot && near(p.job.spot.x, p.job.spot.z)));

function workSpeed(state, castle) {
  let speed = crowding(castle).buildSpeed;
  for (const e of castle.town.effects) if (e.until > state.t) speed *= e.buildSpeed ?? 1;
  return speed;
}

export function peopleStep(state, castle, dt) {
  const { town } = castle;
  if (town.away) return;
  town.assignIn = (town.assignIn ?? 0) - dt;
  if (town.assignIn <= 0) {
    assign(state, castle);
    town.assignIn = TOWN.assignSec;
  }
  spotRaiders(state, castle);
  const speed = workSpeed(state, castle);
  const { people } = town;
  lookRound(castle);
  for (let i = people.length - 1; i >= 0; i--) {
    const p = people[i];
    if (p.leave) { if (leave(state, castle, p, dt)) people.splice(i, 1); }
    else if (inDanger(p) && !canRepairInDanger(state, castle, p)) shelter(state, castle, p, dt);
    else if (p.job) work(state, castle, p, dt, speed);
    else idle(state, castle, p, dt);
  }
  doneLooking();
}
