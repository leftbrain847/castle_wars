// Small helpers every town file shares. Pure: no three.js, no DOM, no Math.random, no Date.
import { WALL_SEGS } from '../config/battle.js';
import { BUILDINGS, STAGES, TOWN, WALLS, WALL_ORDER } from '../config/town.js';

export const ok = (extra) => ({ ok: true, ...extra });
export const no = (reason) => ({ ok: false, reason });

export const castleOf = (state, id) => state.castles.find((c) => c.id === id) || null;
export const sideOf = (state, castle) => state.sides.find((s) => s.id === castle.side) || null;
export const outerRing = (castle) => castle.rings[castle.rings.length - 1];
// Not Math.hypot: it is many times slower, and the walkers ask this thousands of times a step.
export const dist = (ax, az, bx, bz) => Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz));
export const ringLength = (r) => 2 * Math.PI * r;

// A ring in the sim's shape: hp of each of its parts in segs, and their sum in hp.
export function makeRing(r, gates, wall = 'none') {
  const hpMax = WALLS[wall].hp;
  return { r, wall, gates: [...gates], hp: hpMax * WALL_SEGS, hpMax, segs: new Array(WALL_SEGS).fill(hpMax) };
}

// The next free building id. Kept on the town so a save and load carries on counting.
export const nextId = (castle) => { castle.town.nextId = (castle.town.nextId || 0) + 1; return castle.town.nextId; };

export const finished = (castle, kind) => castle.buildings.some((b) => b.kind === kind && b.done >= 1 && b.hp > 0);
export const countOf = (castle, kind) => castle.buildings.reduce((n, b) => n + (b.kind === kind ? 1 : 0), 0);
export const heartOf = (castle) => castle.buildings.find((b) => BUILDINGS[b.kind]?.heart && b.done >= 1) || null;

// The outer moat, or one left round an older wall.
const hasMoat = (castle) => castle.moat >= 1 || castle.rings.some((g) => g.moat);

export function stageOf(castle) {
  let s = 'yurt';
  let wall = 0;
  for (const g of castle.rings) wall = Math.max(wall, WALL_ORDER.indexOf(g.wall));
  if (wall > 0) s = WALL_ORDER[wall];
  if (finished(castle, 'keep')) {
    s = 'keep';
    if (hasMoat(castle)) s = 'moat';
    if (castle.town.great >= 1) s = 'great';
  }
  return s;
}
export const atLeast = (stage, want) => STAGES.indexOf(stage) >= STAGES.indexOf(want);

// needs: 'stage:x' (that stage or later), 'moat', or a finished building. Returns the first one missing, or null.
export function missing(castle, needs = []) {
  for (const n of needs) {
    if (n.startsWith('stage:')) { if (!atLeast(stageOf(castle), n.slice(6))) return n; }
    else if (n === 'moat') { if (!hasMoat(castle)) return n; }
    else if (!finished(castle, n)) return n;
  }
  return null;
}

export function pay(state, castle, xp) {
  const side = sideOf(state, castle);
  if (!side || side.xp < xp) return false;
  side.xp -= xp;
  return true;
}

export const buildable = (map, x, z) => !map.isWater(x, z) && map.slope(x, z) <= TOWN.maxSlope;

export const emit = (state, type, x, z, more) => { state.events.push({ type, x, z, ...more }); };

export const newTown = () => ({
  people: [],        // { id, x, z, h, speed, act, actT, job, ... } plain objects, safe to save
  nextId: 0,
  flat: 0,           // square metres of usable ground inside the outer ring
  soldiers: 0,       // counted once a second
  arriveIn: 0,
  great: 0,          // great castle progress, 0..1
  work: [],          // castle-wide jobs in hand: { kind: 'wall'|'moat'|'crocs'|'great_castle', ring?, to?, done }
  effects: [],       // { kind, until, buildSpeed?, arrivals? } left by town problems
  ruins: [],         // what a moved town left behind: { x, z, rings, buildings }
});

export const TAU = Math.PI * 2;
// The short way round from heading b to heading a.
export const angleDiff = (a, b) => { const d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export const headingTo = (ax, az, bx, bz) => Math.atan2(bx - ax, bz - az);
// The point `r` metres from the middle of a castle along heading `a`.
export const around = (castle, a, r) => ({ x: castle.x + Math.sin(a) * r, z: castle.z + Math.cos(a) * r });
export function segmentDist(x, z, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return dist(x, z, a.x + dx * t, a.z + dz * t);
}

// Footprints people walk round. A gatehouse is a way through, and a yurt under a new keep is covered by it.
const REPLACED = new Set(Object.values(BUILDINGS).map((d) => d.replaces));
export function solid(castle, b) {
  if (b.kind === 'gatehouse') return false;
  if (!REPLACED.has(b.kind)) return true;
  for (const o of castle.buildings) {
    const def = BUILDINGS[o.kind];
    if (def.replaces === b.kind && dist(o.x, o.z, b.x, b.z) + BUILDINGS[b.kind].r <= def.r) return false;
  }
  return true;
}

// What people walk round, and the people themselves, copied into plain number arrays: every walker looks at
// all of them every step. Worked out once a step by `lookRound`, and again for any call from outside a step.
const around_ = { castle: null, n: 0, x: new Float64Array(256), z: new Float64Array(256), r: new Float64Array(256), id: new Float64Array(256) };
const folk_ = { n: 0, x: new Float64Array(256), z: new Float64Array(256) };
const grown = (a, n) => (a.length >= n ? a : new Float64Array(n * 2));

function footprints(castle) {
  const s = around_;
  if (s.castle === castle) return s;
  const { buildings } = castle;
  for (const k of ['x', 'z', 'r', 'id']) s[k] = grown(s[k], buildings.length);
  s.n = 0;
  for (const b of buildings) {
    if (!solid(castle, b)) continue;
    s.x[s.n] = b.x;
    s.z[s.n] = b.z;
    s.r[s.n] = BUILDINGS[b.kind].r + TOWN.folk.r;
    s.id[s.n++] = b.id;
  }
  return s;
}

export function lookRound(castle) {
  around_.castle = null;
  footprints(castle);
  around_.castle = castle;
  const { people } = castle.town;
  for (const k of ['x', 'z']) folk_[k] = grown(folk_[k], people.length);
  folk_.n = people.length;
  for (let i = 0; i < people.length; i++) { folk_.x[i] = people[i].x; folk_.z[i] = people[i].z; }
}
export function doneLooking() { around_.castle = null; folk_.n = 0; }

// The nearest point to (x, z) that a person can stand on.
export function freeSpot(castle, x, z) {
  const s = footprints(castle);
  for (let i = 0; i < s.n; i++) {
    const R = s.r[i];
    const dx = x - s.x[i];
    const dz = z - s.z[i];
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) continue; // nearly always: far away
    const d = Math.sqrt(d2);
    x = s.x[i] + (d ? dx / d : 1) * R;
    z = s.z[i] + (d ? dz / d : 0) * R;
  }
  return { x, z };
}

// Walking: through gates, round footprints and walls, turning no faster than a person can.
const GATE_HALF = 1.3;   // half the width of a gateway
const GATE_REACH = 1.6;  // how far either side of the wall a walker lines up with a gate

// The next point to make for: a gate when a wall lies between here and the goal.
function via(castle, p, gx, gz) {
  const from = dist(p.x, p.z, castle.x, castle.z);
  const to = dist(gx, gz, castle.x, castle.z);
  let ring = null;
  for (const g of castle.rings) {
    if (g.wall === 'none' || (from < g.r) === (to < g.r)) continue;
    if (!ring || (from < g.r ? g.r < ring.r : g.r > ring.r)) ring = g;
  }
  if (!ring) return null;
  const side = from < ring.r ? -1 : 1;
  let best = null;
  let bestD = Infinity;
  for (const gate of ring.gates) {
    const near = around(castle, gate, ring.r + side * GATE_REACH);
    const d = dist(p.x, p.z, near.x, near.z) + dist(near.x, near.z, gx, gz);
    if (d >= bestD) continue;
    const off = Math.abs(angleDiff(headingTo(castle.x, castle.z, p.x, p.z), gate)) * ring.r;
    const lined = off < GATE_HALF * 0.6 && Math.abs(from - ring.r) < GATE_REACH + 0.4;
    best = lined ? around(castle, gate, ring.r - side * (GATE_REACH + 0.5)) : near;
    bestD = d;
  }
  return best;
}

// Turns the wanted heading to run past whatever round thing is first in the way.
function steerRound(castle, p, want, tx, tz) {
  const reach = dist(p.x, p.z, tx, tz);
  let hit = null;
  let gap = Math.min(TOWN.folk.look, reach);
  const test = (x, z, R, id) => {
    const d = dist(p.x, p.z, x, z);
    if (d - R >= gap) return;
    const a = headingTo(p.x, p.z, x, z);
    const half = d > R ? Math.asin(R / d) : Math.PI / 2;
    if (Math.abs(angleDiff(want, a)) >= half) return;
    hit = { id, a, half, R, x, z };
    gap = d - R;
  };
  const s = footprints(castle);
  for (let i = 0; i < s.n; i++) {
    const R = s.r[i];
    const dx = p.x - s.x[i];
    const dz = p.z - s.z[i];
    if (dx * dx + dz * dz < (gap + R) * (gap + R)) test(s.x[i], s.z[i], R, s.id[i]); // the far ones drop out first
  }
  // A wall is one more round thing when both ends of the walk lie outside it.
  const out = Math.min(dist(p.x, p.z, castle.x, castle.z), dist(tx, tz, castle.x, castle.z));
  for (let i = 0; i < castle.rings.length; i++) {
    const g = castle.rings[i];
    if (g.wall !== 'none' && out > g.r) test(castle.x, castle.z, g.r + TOWN.folk.r + 0.1, -1 - i);
  }
  if (!hit) { p.round = 0; return want; }
  if (p.round !== hit.id) {
    p.round = hit.id;
    p.turn = pickSide(castle, hit, want);
  }
  return hit.a + p.turn * (hit.half + 0.05);
}

// The shorter way round, except past a wall tower, where only the inner side is open.
function pickSide(castle, hit, want) {
  const out = dist(hit.x, hit.z, castle.x, castle.z);
  if (out > outerRing(castle).r - hit.R - 0.5 && out > 1) {
    const radial = headingTo(castle.x, castle.z, hit.x, hit.z);
    return Math.cos(hit.a + hit.half - radial) <= Math.cos(hit.a - hit.half - radial) ? 1 : -1;
  }
  return angleDiff(want, hit.a) < 0 ? -1 : 1;
}

// A small sidestep so walkers pass each other instead of through.
// Others are where they stood when the step began; within a hair of (0, 0) it is the walker's own place.
function sidestep(p, want) {
  const { n, x, z } = folk_;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - p.x;
    const dz = z[i] - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 0.8 || d2 < 1e-12) continue;
    const d = angleDiff(Math.atan2(dx, dz), want);
    if (Math.abs(d) < 1) return want + (d > 0 ? -0.4 : 0.4);
  }
  return want;
}

export function turnToward(p, want, dt) {
  const d = angleDiff(want, p.h);
  p.h = angleDiff(p.h + Math.max(-TOWN.folk.turn * dt, Math.min(TOWN.folk.turn * dt, d)), 0);
  return angleDiff(want, p.h);
}

// Out of any footprint (gently, when one has just been put down on them) and never through a wall.
function keepClear(castle, p, wasX, wasZ, dt) {
  const free = freeSpot(castle, p.x, p.z);
  const off = dist(p.x, p.z, free.x, free.z);
  if (off > 0) {
    const share = Math.min(1, TOWN.folk.hurry * dt / off);
    p.x += (free.x - p.x) * share;
    p.z += (free.z - p.z) * share;
  }
  const before = dist(wasX, wasZ, castle.x, castle.z);
  const after = dist(p.x, p.z, castle.x, castle.z);
  for (const g of castle.rings) {
    if (g.wall === 'none' || (before < g.r) === (after < g.r)) continue;
    const a = headingTo(castle.x, castle.z, p.x, p.z);
    if (g.gates.some((gate) => Math.abs(angleDiff(a, gate)) * g.r < GATE_HALF)) continue;
    const held = around(castle, a, g.r + (before < g.r ? -0.05 : 0.05));
    p.x = held.x;
    p.z = held.z;
  }
}

const wetAhead = (map, p, h) => map.isWater(p.x + Math.sin(h) * 0.7, p.z + Math.cos(h) * 0.7)
  || map.isWater(p.x + Math.sin(h) * 1.6, p.z + Math.cos(h) * 1.6);

// Turns the wanted heading along the shore while there is water in the way. The side is kept until the way is clear.
function alongShore(map, p, want) {
  if (!wetAhead(map, p, want)) { p.shore = 0; return want; }
  if (!p.shore) p.shore = clearTurn(map, p, want, 1) <= clearTurn(map, p, want, -1) ? 1 : -1;
  return want + p.shore * clearTurn(map, p, want, p.shore);
}
function clearTurn(map, p, want, side) {
  for (let turn = 0.3; turn < 2.9; turn += 0.3) if (!wetAhead(map, p, want + side * turn)) return turn;
  return Math.PI;
}

// One step toward (gx, gz). True once there. With a map, they keep out of the water,
// unless they have been at it so long that there can be no dry way: then they wade.
export function walkTo(castle, p, gx, gz, speed, dt, map) {
  const left = dist(p.x, p.z, gx, gz);
  if (left < 0.3) { p.speed = 0; p.stuck = 0; return true; }
  if (p.gx !== gx || p.gz !== gz) { p.gx = gx; p.gz = gz; p.markX = p.x; p.markZ = p.z; p.stuck = 0; p.leg = 0; }
  p.leg = (p.leg || 0) + dt;
  const dry = map && p.leg < TOWN.folk.wadeAfter && !map.isWater(p.x, p.z) ? map : null;
  const step = via(castle, p, gx, gz);
  const tx = step ? step.x : gx;
  const tz = step ? step.z : gz;
  let want = steerRound(castle, p, headingTo(p.x, p.z, tx, tz), tx, tz);
  if (left > 1.5 && !p.round) want = sidestep(p, want);
  if (dry) want = alongShore(dry, p, want);
  const err = turnToward(p, want, dt);
  const top = Math.min(speed * p.pace, left * 2.5 + 0.3) * Math.max(0, Math.cos(err));
  p.speed += Math.max(-TOWN.folk.accel * dt * 2, Math.min(TOWN.folk.accel * dt, top - p.speed));
  const wasX = p.x;
  const wasZ = p.z;
  p.x += Math.sin(p.h) * p.speed * dt;
  p.z += Math.cos(p.h) * p.speed * dt;
  keepClear(castle, p, wasX, wasZ, dt);
  if (dry?.isWater(p.x, p.z)) { p.x = wasX; p.z = wasZ; p.speed = 0; }
  noteHeadway(p, dt);
  return false;
}

// Someone who stops getting anywhere tries the other way past whatever is holding them.
function noteHeadway(p, dt) {
  if (dist(p.x, p.z, p.markX, p.markZ) > 1) { p.markX = p.x; p.markZ = p.z; p.stuck = 0; return; }
  p.stuck += dt;
  if (p.stuck % TOWN.folk.stuckSec < dt) { p.turn = -p.turn; p.shore = -(p.shore || 0); }
}
