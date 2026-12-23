// What the builders do: which jobs there are, who takes them, where they stand and what their work adds.
import { BUILDINGS, TOWN, WALLS, WORKS } from '../config/town.js';
import { TAU, angleDiff, around, dist, heartOf, headingTo, freeSpot, outerRing, ringLength } from './util.js';

const perimeterCrew = (r) => Math.max(TOWN.folk.perJob, Math.round(ringLength(r) / TOWN.wallPerWorker));

export function enemyNear(state, castle, x, z, range) {
  const u = state.units;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] === 0 || u.hp[i] <= 0 || u.side[i] === castle.side) continue;
    if ((u.x[i] - x) ** 2 + (u.z[i] - z) ** 2 < range * range) return true;
  }
  return false;
}

const building = (castle, id) => {
  for (const b of castle.buildings) if (b.id === id) return b;
  return null;
};

const hurt = (castle, b) => b.done >= 1 && b.hp < (BUILDINGS[b.kind].heart && b === heartOf(castle) ? castle.keepMax : BUILDINGS[b.kind].hp);

// Nobody mends what is still burning: the fire has to be put out first.
const burning = (state, b) => (state.problems ?? []).some((q) => q.kind === 'fire' && q.building === b.id);

const rested = (state, castle) => state.t - (castle.town.knockedAt ?? -Infinity) >= TOWN.repairDelay;

const segHurt = (castle, ring, seg) => {
  const g = castle.rings[ring];
  return !!g && g.wall !== 'none' && g.segs[seg] < g.hpMax && !castle.town.work.some((w) => w.kind === 'wall' && w.ring === ring);
};

const segMid = (ring, seg) => (seg + 0.5) / ring.segs.length * TAU;

// Whether this job is still worth standing at.
export function jobOpen(state, castle, job) {
  if (job.type === 'work') return castle.town.work.some((w) => w.kind === job.kind && w.ring === job.ring && w.done < 1);
  if (job.type === 'seg') {
    if (!rested(state, castle) || !segHurt(castle, job.ring, job.seg)) return false;
    const ring = castle.rings[job.ring];
    if (ring.segs[job.seg] > 0) return true;
    const p = around(castle, segMid(ring, job.seg), ring.r);
    return !enemyNear(state, castle, p.x, p.z, TOWN.holeClear);
  }
  const b = building(castle, job.id);
  if (!b) return false;
  return job.type === 'build' ? b.done < 1 : hurt(castle, b) && !burning(state, b) && rested(state, castle);
}

// Unfinished things oldest first, then repairs.
function listJobs(state, castle) {
  const fresh = [];
  for (const b of castle.buildings) if (b.done < 1) fresh.push({ type: 'build', id: b.id, cap: TOWN.folk.perJob, at: b.at ?? 0 });
  for (const w of castle.town.work) {
    const r = w.kind === 'wall' ? castle.rings[w.ring].r : outerRing(castle).r;
    const cap = w.kind === 'wall' || w.kind === 'moat' ? perimeterCrew(r) : TOWN.folk.perJob;
    fresh.push({ type: 'work', kind: w.kind, ...(w.kind === 'wall' && { ring: w.ring }), cap, at: w.at });
  }
  fresh.sort((a, b) => a.at - b.at);
  if (!rested(state, castle)) return fresh;
  for (const b of castle.buildings) if (hurt(castle, b) && !burning(state, b)) fresh.push({ type: 'mend', id: b.id, cap: TOWN.folk.perJob });
  castle.rings.forEach((ring, i) => {
    for (let seg = 0; seg < ring.segs.length; seg++) {
      const job = { type: 'seg', ring: i, seg, cap: 1 };
      if (segHurt(castle, i, seg) && jobOpen(state, castle, job)) fresh.push(job);
    }
  });
  return fresh;
}

const sameJob = (a, b) => a.type === b.type && a.id === b.id && a.kind === b.kind && a.ring === b.ring && a.seg === b.seg;

// Somewhere on the wall line, clear of the gates and of anything standing there.
function wallSpot(castle, ring, a, offset) {
  for (const gate of ring.gates) {
    const d = angleDiff(a, gate);
    if (Math.abs(d) * ring.r < TOWN.lane) a = gate + (d < 0 ? -1 : 1) * TOWN.lane / ring.r;
  }
  const p = around(castle, a, ring.r + offset);
  return freeSpot(castle, p.x, p.z);
}

// The same, moved along the wall to the nearest dry ground: a stretch over water is built from its ends.
function dryWallSpot(state, castle, ring, a, offset) {
  for (let k = 0; k <= 40; k++) {
    const spot = wallSpot(castle, ring, a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1, offset);
    if (!state.map.isWater(spot.x, spot.z)) return spot;
  }
  return wallSpot(castle, ring, a, offset);
}

function besideBuilding(castle, b, slot, cap) {
  const r = BUILDINGS[b.kind].r + TOWN.folk.r + 0.05;
  const limit = outerRing(castle).r - 0.5;
  for (let k = 0; k < 16; k++) {
    const a = b.ry + 0.6 + slot * TAU / cap + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * TAU / 16;
    const x = b.x + Math.sin(a) * r;
    const z = b.z + Math.cos(a) * r;
    const free = freeSpot(castle, x, z);
    if (dist(x, z, castle.x, castle.z) <= limit && dist(x, z, free.x, free.z) < 0.01) return free;
  }
  return freeSpot(castle, b.x, b.z);
}

// Where a builder stands, and what they face.
export function standFor(state, castle, job) {
  if (job.type === 'seg') {
    const ring = castle.rings[job.ring];
    const a = segMid(ring, job.seg);
    return { ...dryWallSpot(state, castle, ring, a, -1.1), face: around(castle, a, ring.r) };
  }
  if (job.type === 'work' && job.kind !== 'great_castle') {
    const ring = job.kind === 'wall' ? castle.rings[job.ring] : outerRing(castle);
    const cap = job.kind === 'crocs' ? TOWN.folk.perJob : perimeterCrew(ring.r);
    const a = (ring.gates[0] ?? 0) + (job.slot + 0.5) * TAU / cap;
    let offset = job.kind === 'wall' ? -1.1 : 1.5;
    const out = around(castle, a, ring.r + offset);
    if (state.map.isWater(out.x, out.z)) offset = -1.1;
    return { ...dryWallSpot(state, castle, ring, a, offset), face: around(castle, a, ring.r) };
  }
  const b = job.type === 'work' ? heartOf(castle) : building(castle, job.id);
  return { ...besideBuilding(castle, b, job.slot, TOWN.folk.perJob), face: { x: b.x, z: b.z } };
}

// Wood and stone come from the granary, or from the heart while there is none.
export function storeFor(castle, p) {
  const store = castle.buildings.find((b) => b.kind === 'granary' && b.done >= 1) ?? heartOf(castle);
  const a = headingTo(store.x, store.z, p.x, p.z);
  const r = BUILDINGS[store.kind].r + TOWN.folk.r + 0.05;
  return { ...freeSpot(castle, store.x + Math.sin(a) * r, store.z + Math.cos(a) * r), face: { x: store.x, z: store.z } };
}

export function release(p) {
  p.job = null;
  p.stroll = null;
  p.gx = null;
  p.wait = 0;
}

// Lets go of a job that is over, with a cheer when something has just been made.
export function finishJob(castle, p) {
  const { type, id } = p.job;
  release(p);
  const made = type === 'work' || (type === 'build' && building(castle, id)?.done >= 1);
  if (!made) return;
  Object.assign(p, { wait: TOWN.folk.cheerSec, face: null, act: 'cheer', actT: 0 });
}

function freeHand(people, x, z) {
  let best = null;
  let bestD = Infinity;
  for (const p of people) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    const cheering = p.act === 'cheer' && p.wait > 0;
    if (!p.job && !p.leave && !cheering && d < bestD) { best = p; bestD = d; }
  }
  return best;
}

// Keeps everyone already at work, then hands out places job by job up to the builders' share.
export function assign(state, castle) {
  const { people } = castle.town;
  let busy = 0;
  for (const p of people) {
    if (p.job && !jobOpen(state, castle, p.job)) finishJob(castle, p);
    if (p.job) busy++;
  }
  const limit = Math.ceil(people.length * TOWN.folk.builders);
  if (busy >= limit) return;
  const jobs = listJobs(state, castle);
  // A great wall would swallow every hand for minutes, so small jobs get a start first.
  for (const share of [TOWN.folk.firstHands, Infinity]) {
    for (const { cap, at, ...what } of jobs) {
      busy = fill(state, castle, what, Math.min(cap, share), busy, limit);
      if (busy >= limit) return;
    }
  }
}

// Sends the nearest free hands to a job's empty places. Returns how many are busy now, or `limit` if no one is left.
function fill(state, castle, what, places, busy, limit) {
  const { people } = castle.town;
  const taken = [];
  let on = 0;
  for (const p of people) if (p.job && sameJob(p.job, what)) { taken[p.job.slot] = true; on++; }
  for (let slot = 0; on < places && busy < limit; slot++) {
    if (taken[slot]) continue;
    const spot = standFor(state, castle, { ...what, slot });
    const p = freeHand(people, spot.x, spot.z);
    if (!p) return limit;
    p.job = { ...what, slot, phase: 'go', t: 0 };
    p.gx = null;
    busy++;
    on++;
  }
  return busy;
}

const workNeeded = (castle, w) => (w.kind === 'wall' ? WALLS[w.to].workPerM * ringLength(castle.rings[w.ring].r)
  : w.kind === 'moat' ? WORKS.moat.workPerM * ringLength(outerRing(castle).r) : WORKS[w.kind].work);

// One step of one person's hammering. `speed` is crowding and town events together.
export function addWork(state, castle, job, dt, speed) {
  if (job.type === 'work') {
    const w = castle.town.work.find((o) => o.kind === job.kind && o.ring === job.ring);
    if (w) w.done = Math.min(1, w.done + dt * speed / workNeeded(castle, w));
    return;
  }
  const mend = TOWN.repairPerSec * dt;
  if (job.type === 'seg') {
    const ring = castle.rings[job.ring];
    const added = Math.min(mend, ring.hpMax - ring.segs[job.seg]);
    ring.segs[job.seg] += added;
    ring.hp = ring.segs.reduce((sum, hp) => sum + hp, 0);
    return;
  }
  const b = building(castle, job.id);
  if (job.type === 'build') b.done = Math.min(1, b.done + dt * speed / BUILDINGS[b.kind].work);
  else if (b === heartOf(castle)) b.hp = castle.keepHp = Math.min(castle.keepMax, castle.keepHp + mend);
  else b.hp = Math.min(BUILDINGS[b.kind].hp, b.hp + mend);
}

export const canRepairInDanger = (state, castle, p) => (p.job?.type === 'mend' || p.job?.type === 'seg')
  && !enemyNear(state, castle, p.x, p.z, outerRing(castle).r);

