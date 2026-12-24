// Drawing the next ring outward. The old ring stays as an inner wall.
import { BUILDINGS, CROWD, EXPAND, TOWN } from '../config/town.js';
import { measureGround } from './crowd.js';
import { goodGround } from './place.js';
import { buildable, dist, emit, makeRing, no, ok, outerRing, pay, ringLength, sideOf } from './util.js';

const TAU = Math.PI * 2;

// Samples of the ground between radius `from` and `to`: how many there are and how many can be built on.
export function survey(map, x, z, from, to) {
  const step = CROWD.sample;
  let total = 0, good = 0;
  for (let dx = -to; dx <= to; dx += step) {
    for (let dz = -to; dz <= to; dz += step) {
      const d = Math.hypot(dx, dz);
      if (d > to || d < from) continue;
      total++;
      if (map.inside(x + dx, z + dz) && buildable(map, x + dx, z + dz)) good++;
    }
  }
  return { total, good, share: total ? good / total : 0, area: good * step * step };
}

export function ringOnMap(map, x, z, r) {
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    if (!map.inside(x + Math.sin(a) * r, z + Math.cos(a) * r)) return false;
  }
  return true;
}

// Would a ring of radius r at (x, z) run into any castle but `castle`?
export function overlapsCastle(state, castle, x, z, r) {
  return state.castles.some((other) => {
    if (other === castle) return false;
    const reach = outerRing(other).r + (other.moat > 0 ? TOWN.moatWidth : 0);
    return dist(x, z, other.x, other.z) < r + reach + TOWN.wallGap;
  });
}

export function enemiesInside(state, castle) {
  const u = state.units;
  const r = outerRing(castle).r;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] && u.hp[i] > 0 && u.side[i] !== castle.side && dist(u.x[i], u.z[i], castle.x, castle.z) < r) return true;
  }
  return false;
}

// A gate needs ground under it and on both sides.
function gateGround(map, castle, r, angle) {
  return [r - 3, r, r + 3].every((d) => {
    const x = castle.x + Math.sin(angle) * d, z = castle.z + Math.cos(angle) * d;
    return map.inside(x, z) && buildable(map, x, z);
  });
}

// The wanted direction, or the nearest one to it with good ground.
export function goodGate(map, castle, r, wanted) {
  const turn = (EXPAND.gateTurn * Math.PI) / 180;
  const fits = (angle) => goodGround(map, castle.x + Math.sin(angle) * r, castle.z + Math.cos(angle) * r, BUILDINGS.gatehouse.r);
  for (const roomy of [true, false]) { // a place with room for a gatehouse too, if there is one
    for (let k = 0; k * turn <= Math.PI; k++) {
      if (roomy && k * turn > EXPAND.gateSwing) break;
      for (const angle of [wanted + k * turn, wanted - k * turn]) {
        if (gateGround(map, castle, r, angle) && (!roomy || fits(angle))) return angle;
      }
    }
  }
  return wanted;
}

function flattestGate(map, castle, r, taken) {
  let best = null, bestSlope = Infinity;
  for (let k = 0; k < 72; k++) {
    const angle = (k / 72) * TAU;
    if (taken.some((t) => Math.cos(angle - t) > 0) || !gateGround(map, castle, r, angle)) continue;
    const slope = map.slope(castle.x + Math.sin(angle) * r, castle.z + Math.cos(angle) * r);
    if (slope < bestSlope) { best = angle; bestSlope = slope; }
  }
  return best;
}

function newGates(map, castle, r) {
  const gates = outerRing(castle).gates.map((g) => goodGate(map, castle, r, g));
  if (r >= EXPAND.secondGateAt && gates.length === 1) {
    const opposite = gates[0] + Math.PI;
    const second = gateGround(map, castle, r, opposite) ? opposite : flattestGate(map, castle, r, gates);
    if (second !== null) gates.push(second);
  }
  return gates;
}

// A new way out needs a way through the older walls too, or the town walks right round them.
function openInner(map, castle, ring, gates) {
  for (const gate of gates) {
    if (ring.gates.some((g) => Math.cos(g - gate) > 0.5) || !gateGround(map, castle, ring.r, gate)) continue;
    const x = castle.x + Math.sin(gate) * ring.r, z = castle.z + Math.cos(gate) * ring.r;
    if (castle.buildings.some((b) => dist(b.x, b.z, x, z) < BUILDINGS[b.kind].r + EXPAND.innerGate)) continue;
    ring.gates.push(gate);
  }
}

const clearsMoat = (castle) => outerRing(castle).r + TOWN.moatWidth + EXPAND.minStep;

function defaultRadius(castle) {
  const from = outerRing(castle).r;
  const step = Math.min(EXPAND.maxStep, Math.max(EXPAND.suggestStep, Math.round(from * EXPAND.suggestShare)));
  let r = from + step;
  if (castle.moat >= 1) r = Math.max(r, clearsMoat(castle));
  return Math.min(r, EXPAND.maxRing);
}

function sizeFault(castle, r) {
  const from = outerRing(castle).r;
  if (!Number.isFinite(r)) return 'bad_size';
  if (r > EXPAND.maxRing || r > from + EXPAND.maxStep) return 'too_big';
  if (r < from + EXPAND.minStep) return from + EXPAND.minStep > EXPAND.maxRing ? 'too_big' : 'too_small';
  if (castle.moat >= 1 && r < clearsMoat(castle)) return 'inside_moat';
  return null;
}

function workFault(state, castle) {
  if (state.caravan?.castle === castle.id) return 'caravan_out';
  const work = castle.town.work;
  if (work.some((w) => w.kind === 'wall' && w.ring === castle.rings.length - 1)) return 'wall_unfinished';
  if ((castle.moat > 0 && castle.moat < 1) || work.some((w) => w.kind === 'moat')) return 'moat_unfinished';
  if (enemiesInside(state, castle)) return 'enemies_inside';
  return null;
}

// A castle on the road elsewhere has already claimed the ground it is heading for.
function claimed(state, castle, r) {
  const c = state.caravan;
  return Boolean(c) && dist(castle.x, castle.z, c.toX, c.toZ) < r + (c.ring ?? TOWN.startRing) + TOWN.wallGap;
}

function groundFault(state, castle, r) {
  const { map } = state;
  if (!ringOnMap(map, castle.x, castle.z, r)) return 'off_map';
  if (overlapsCastle(state, castle, castle.x, castle.z, r) || claimed(state, castle, r)) return 'overlap';
  if (survey(map, castle.x, castle.z, outerRing(castle).r, r).share < EXPAND.minFlat) return 'no_ground';
  return null;
}

const costOf = (r) => Math.round(EXPAND.costPerM * ringLength(r));

function fault(state, castle, r) {
  const found = workFault(state, castle) || sizeFault(castle, r) || groundFault(state, castle, r);
  if (found) return found;
  return sideOf(state, castle).xp < costOf(r) ? 'xp' : null;
}

export function expandReport(state, castleId, r) {
  const castle = state.castles.find((c) => c.id === castleId);
  if (!castle) return { ok: false, why: '', cost: 0, back: 0, r: 0, flatNow: 0, flatAfter: 0 };
  const want = r ?? defaultRadius(castle);
  const code = fault(state, castle, want);
  const size = Number.isFinite(want) ? Math.min(Math.max(want, 0), EXPAND.maxRing) : 0;
  const from = outerRing(castle).r;
  const flatNow = castle.town.flat || survey(state.map, castle.x, castle.z, 0, from).area;
  const added = size > from ? survey(state.map, castle.x, castle.z, from, size).area : 0;
  return { ok: !code, why: code ? EXPAND.why[code] : '', cost: costOf(size), back: 0, r: size, flatNow, flatAfter: flatNow + added };
}

export function expand(state, castle, r) {
  const want = r ?? defaultRadius(castle);
  const code = fault(state, castle, want);
  if (code) return no(code);
  const cost = costOf(want);
  if (!pay(state, castle, cost)) return no('xp');
  const gates = newGates(state.map, castle, want);
  if (castle.moat >= 1) {
    outerRing(castle).moat = true; // it stays as an inner moat; the new wall starts dry
    castle.moat = 0;
  }
  for (const ring of castle.rings) openInner(state.map, castle, ring, gates);
  castle.rings.push(makeRing(want, gates));
  measureGround(state, castle);
  emit(state, 'expanded', castle.x, castle.z, { castle: castle.id, r: want });
  return ok({ r: want, cost });
}
