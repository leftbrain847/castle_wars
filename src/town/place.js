// Where a building may stand, and finding it a spot.
import { BUILDINGS, TOWN } from '../config/town.js';
import { TAU, angleDiff, around, buildable, dist, headingTo, no, ok, outerRing, segmentDist } from './util.js';

const onGround = (map, x, z) => map.inside?.(x, z) !== false && buildable(map, x, z);

export function goodGround(map, x, z, r) {
  if (!onGround(map, x, z)) return false;
  for (let k = 0; k < 8; k++) {
    if (!onGround(map, x + Math.sin(k * TAU / 8) * r, z + Math.cos(k * TAU / 8) * r)) return false;
  }
  return true;
}

// The way from a gate toward the middle. A heart building stands at its end, not across it.
const laneEnds = (castle, ring, gate, def) => [
  around(castle, gate, ring.r),
  around(castle, gate, def.heart ? Math.max(TOWN.square, def.r + TOWN.lane / 2 + TOWN.gap) : TOWN.square),
];

function blocksGate(castle, def, x, z) {
  const outer = outerRing(castle);
  for (const ring of castle.rings) {
    for (const gate of ring.gates) {
      const [from, to] = laneEnds(castle, ring, gate, def);
      if (segmentDist(x, z, from, to) < def.r + TOWN.lane / 2) return true;
      if (ring === outer && dist(x, z, from.x, from.z) < def.r + TOWN.gateApron) return true;
    }
  }
  return false;
}

// The building a new one would overlap. The one it replaces may be covered completely.
function overlaps(castle, def, x, z) {
  return castle.buildings.some((b) => {
    const br = BUILDINGS[b.kind]?.r ?? 0;
    const d = dist(x, z, b.x, b.z);
    if (b.kind === def.replaces && d + br <= def.r) return false;
    return d < def.r + br + TOWN.gap;
  });
}

function insideFault(castle, def, x, z) {
  const d = dist(x, z, castle.x, castle.z);
  if (d + def.r > outerRing(castle).r - TOWN.wallGap) return 'outside';
  for (let i = 0; i < castle.rings.length - 1; i++) {
    const ring = castle.rings[i];
    if (ring.wall !== 'none' && Math.abs(d - ring.r) < def.r + TOWN.innerGap) return 'on_wall';
  }
  if (overlaps(castle, def, x, z)) return 'overlap';
  return blocksGate(castle, def, x, z) ? 'blocks_gate' : null;
}

function ringFault(castle, def, x, z) {
  const ring = outerRing(castle);
  const a = headingTo(castle.x, castle.z, x, z);
  if (ring.gates.some((g) => Math.abs(angleDiff(a, g)) * ring.r < def.r + TOWN.towerGateClear)) return 'near_gate';
  const crowded = castle.buildings.some((b) => BUILDINGS[b.kind]?.spot !== 'inside'
    && dist(x, z, b.x, b.z) < def.r + BUILDINGS[b.kind].r + TOWN.towerGap);
  return crowded || overlaps(castle, def, x, z) ? 'overlap' : null;
}

// The nearest gate that has no gatehouse yet, or null.
export function freeGate(castle, x = castle.x, z = castle.z) {
  const ring = outerRing(castle);
  let best = null;
  for (const gate of ring.gates) {
    const p = around(castle, gate, ring.r);
    if (castle.buildings.some((b) => b.kind === 'gatehouse' && dist(b.x, b.z, p.x, p.z) < 1)) continue;
    const d = dist(x, z, p.x, p.z);
    if (!best || d < best.d) best = { ...p, ry: gate, d };
  }
  return best;
}

// Faces a lane when one runs close by, else the middle, so towns look planned.
function facing(castle, def, x, z) {
  const ring = outerRing(castle);
  if (def.heart) return ring.gates[0] ?? 0;
  for (const gate of ring.gates) {
    const [from, to] = laneEnds(castle, ring, gate, def);
    if (segmentDist(x, z, from, to) > def.r + TOWN.lane / 2 + 2.5) continue;
    const ux = Math.sin(gate);
    const uz = Math.cos(gate);
    const t = (x - castle.x) * ux + (z - castle.z) * uz;
    return headingTo(x, z, castle.x + ux * t, castle.z + uz * t);
  }
  return headingTo(x, z, castle.x, castle.z);
}

function snap(castle, def, x, z) {
  if (def.spot === 'gate') return freeGate(castle, x, z);
  if (def.spot === 'ring') {
    const a = headingTo(castle.x, castle.z, x, z);
    return { ...around(castle, a, outerRing(castle).r), ry: a };
  }
  return { x, z, ry: null };
}

function fault(state, castle, def, p) {
  let why = null;
  if (def.spot === 'inside') why = insideFault(castle, def, p.x, p.z);
  else if (def.spot === 'ring') why = ringFault(castle, def, p.x, p.z);
  else if (overlaps(castle, def, p.x, p.z)) why = 'overlap';
  // A gate already stands there, so its gatehouse can: a corner over rough ground must not rule out a great castle.
  if (def.spot === 'gate') return why || (onGround(state.map, p.x, p.z) ? null : 'bad_ground');
  return why || (goodGround(state.map, p.x, p.z, def.r) ? null : 'bad_ground');
}

// Ring and gate kinds are moved onto their wall or gate; the answer says where.
export function canPlace(state, castle, kind, x, z) {
  if (!Object.hasOwn(BUILDINGS, kind)) return no('unknown_kind');
  if (!Number.isFinite(x) || !Number.isFinite(z)) return no('bad_spot');
  const def = BUILDINGS[kind];
  const p = snap(castle, def, x, z);
  if (!p) return no('no_gate');
  const why = fault(state, castle, def, p);
  if (why) return no(why);
  return ok({ x: p.x, z: p.z, ry: p.ry ?? facing(castle, def, p.x, p.z) });
}

// Tries points ever further from `near`, starting away from the gate. The same town gives the same spot.
// A roomy spot first, with a walkway round it and the yurt's door left clear; a tight one if that is all there is.
export function suggestSpot(state, castle, kind, near) {
  if (!Object.hasOwn(BUILDINGS, kind)) return null;
  const roomy = BUILDINGS[kind].spot === 'inside' && !BUILDINGS[kind].heart
    && search(state, castle, kind, near, (p) => comfortable(castle, BUILDINGS[kind], p));
  return roomy || search(state, castle, kind, near, () => true);
}

function comfortable(castle, def, { x, z }) {
  for (const b of castle.buildings) {
    const { r, heart } = BUILDINGS[b.kind];
    if (dist(x, z, b.x, b.z) < def.r + r + TOWN.walkway) return false;
    if (!heart) continue;
    const door = { x: b.x + Math.sin(b.ry) * TOWN.forecourt.long, z: b.z + Math.cos(b.ry) * TOWN.forecourt.long };
    if (segmentDist(x, z, b, door) < def.r + TOWN.forecourt.half) return false;
  }
  return true;
}

function search(state, castle, kind, near, fits) {
  const def = BUILDINGS[kind];
  const ring = outerRing(castle);
  const step = Math.max(TOWN.spotStep, ring.r * TOWN.spotCoarse);
  const from = near && Number.isFinite(near.x) && Number.isFinite(near.z) ? near : castle;
  const back = (ring.gates[0] ?? 0) + Math.PI;
  const tryAt = (x, z) => {
    const found = canPlace(state, castle, kind, x, z);
    return found.ok && fits(found) ? { x: found.x, z: found.z, ry: found.ry } : null;
  };
  if (def.spot === 'gate') return tryAt(from.x, from.z);
  const onRing = def.spot === 'ring';
  const start = onRing && from !== castle ? headingTo(castle.x, castle.z, from.x, from.z) : back;
  const reach = onRing ? 0 : ring.r + dist(from.x, from.z, castle.x, castle.z);
  for (let rho = 0; rho <= reach; rho += step) {
    const spot = sweep(tryAt, from, rho, start, step);
    if (spot) return spot;
  }
  return onRing ? sweep(tryAt, castle, ring.r, start, step) : null;
}

// Round a circle, alternating sides of the starting heading.
function sweep(tryAt, centre, rho, start, step) {
  const n = Math.max(1, Math.ceil(TAU * rho / step));
  for (let k = 0; k < n; k++) {
    const a = start + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * TAU / n;
    const spot = tryAt(centre.x + Math.sin(a) * rho, centre.z + Math.cos(a) * rho);
    if (spot) return spot;
  }
  return null;
}
