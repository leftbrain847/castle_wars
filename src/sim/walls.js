// Castle rings, buildings and the heart: who may cross where, how to get round, and what breaks.
import { WALL, BLOWS, WALL_SEGS, WALL_HP, KIND_BY_ID } from '../config/battle.js';
import { damageRing, segAt, emit } from './state.js';
import { emitCapped, isEnemy } from './ctx.js';
import { moatOf, moatBlocks, moatWay, isWet } from './moat.js';

const TAU = Math.PI * 2;
const NEVER = -1000;
const SLOP = 1e-6;

export const angleOf = (c, x, z) => Math.atan2(x - c.x, z - c.z);
const turn = (from, to) => {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
};
const segMid = (ring, seg) => ((seg + 0.5) / ring.segs.length) * TAU;
const standing = (ring) => ring.wall !== 'none';

/**
 * Brings a ring's segments into step with what the town lane wrote: a new ring or wall level is cut into
 * equal parts of ring.hp, raised hp mends the worst segments first, lowered hp wears all alike.
 */
export function syncRing(ring) {
  const full = WALL_HP[ring.wall] ?? 0;
  if (!ring.segs || ring.segWall !== ring.wall) {
    const each = (ring.hp ?? 0) / WALL_SEGS;
    ring.segs = new Array(WALL_SEGS).fill(each);
    ring.hpMax = Math.max(full, each);
    ring.segWall = ring.wall;
    return;
  }
  const { segs } = ring;
  let sum = 0;
  for (let s = 0; s < segs.length; s++) sum += segs[s];
  if (Math.abs(ring.hp - sum) <= SLOP) return;
  if (ring.hp < sum) {
    const part = Math.max(0, ring.hp) / sum;
    for (let s = 0; s < segs.length; s++) segs[s] *= part;
    return;
  }
  let spare = ring.hp - sum;
  ring.hpMax = Math.max(ring.hpMax ?? full, ring.hp / segs.length);
  while (spare > SLOP) {
    let worst = 0;
    for (let s = 1; s < segs.length; s++) if (segs[s] < segs[worst]) worst = s;
    const room = ring.hpMax - segs[worst];
    if (room <= SLOP) break;
    const mend = Math.min(room, spare);
    segs[worst] += mend;
    spare -= mend;
  }
}

export function syncRings(state) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) for (let n = 0; n < castles[c].rings.length; n++) syncRing(castles[c].rings[n]);
}

function atGate(ring, angle) {
  const half = WALL.gateHalf / ring.r;
  for (let g = 0; g < ring.gates.length; g++) if (Math.abs(turn(ring.gates[g], angle)) <= half) return true;
  return false;
}

/** May `side` cross this ring at `angle`? Friends by the gates; anyone through a broken segment. */
export function passable(state, castle, ring, side, angle) {
  if (!standing(ring) || ring.segs[segAt(ring, angle)] <= 0) return true;
  return !isEnemy(state, side, castle.side) && atGate(ring, angle);
}

/** Whether a move from a to b crosses a wall it may not. Returns true when blocked. */
export function blocked(state, side, ax, az, bx, bz) {
  if (moatBlocks(state, ax, az, bx, bz)) return true;
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    for (let n = 0; n < castle.rings.length; n++) {
      const ring = castle.rings[n];
      if (!standing(ring)) continue;
      const wasIn = Math.hypot(ax - castle.x, az - castle.z) < ring.r;
      const isIn = Math.hypot(bx - castle.x, bz - castle.z) < ring.r;
      if (wasIn === isIn) continue;
      if (!passable(state, castle, ring, side, angleOf(castle, ax, az))
        || !passable(state, castle, ring, side, angleOf(castle, bx, bz))) return true;
    }
  }
  return false;
}

/** Is there a standing stretch of wall between two places (so no blow can pass)? */
export function walledOff(state, ax, az, bx, bz) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    for (let n = 0; n < castle.rings.length; n++) {
      const ring = castle.rings[n];
      if (!standing(ring)) continue;
      const aIn = Math.hypot(ax - castle.x, az - castle.z) < ring.r;
      const bIn = Math.hypot(bx - castle.x, bz - castle.z) < ring.r;
      if (aIn !== bIn && ring.segs[segAt(ring, angleOf(castle, (ax + bx) / 2, (az + bz) / 2))] > 0) return true;
    }
  }
  return false;
}

// How many of a castle's enemies are at each stretch of its outer wall, counted once a step.
const CASTLES = 32;
export const press = new Int16Array(CASTLES * WALL_SEGS);

export function countPress(state) {
  const u = state.units;
  const { castles } = state;
  press.fill(0);
  for (let c = 0; c < castles.length && c < CASTLES; c++) {
    const castle = castles[c];
    let ring = null;
    for (let n = 0; n < castle.rings.length; n++) {
      const it = castle.rings[n];
      if (standing(it) && (!ring || it.r > ring.r)) ring = it;
    }
    if (!ring) continue;
    for (let i = 0; i < u.n; i++) {
      if (u.kind[i] === 0 || u.hp[i] <= 0 || u.squad[i] < 0 || !isEnemy(state, u.side[i], castle.side)) continue;
      const d = Math.hypot(u.x[i] - castle.x, u.z[i] - castle.z) - ring.r;
      if (d < -0.5 || d > WALL.pressBand) continue;
      press[c * WALL_SEGS + segAt(ring, angleOf(castle, u.x[i], u.z[i]))]++;
    }
  }
}

/**
 * The stretch an enemy at angle `from` should make for: a hole, or the place where walking, hacking and
 * waiting behind others together cost least. `hack` is what a whole stretch is worth in metres of walking.
 * A man already at the wall stays where he is.
 */
function weakest(state, castle, ring, from, hack, depth) {
  if (!Number.isFinite(hack)) hack = 0; // horse and rams: gates and holes only
  const at = segAt(ring, from);
  const settled = depth <= WALL.atFront && (hack > 0 || hasGate(ring, at));
  const c = state.castles.indexOf(castle);
  let best = from;
  let bestCost = Infinity;
  for (let s = 0; s < ring.segs.length; s++) {
    const gate = hasGate(ring, s);
    const hole = ring.segs[s] <= 0;
    if (!hole && !gate && !hack) continue;
    const angle = gate ? gateIn(ring, s) : segMid(ring, s);
    const walk = Math.abs(turn(from, angle)) * ring.r;
    let cost = walk;
    if (!hole) {
      const left = Math.min(1, ring.segs[s] / (ring.hpMax || 1));
      cost += left * hack * (gate ? WALL.gateEase : 1);
      if (settled && s === at) cost = 0;
      else if (c >= 0 && c < CASTLES) cost += Math.max(0, press[c * WALL_SEGS + s] - WALL.room) * WALL.queueCost;
    }
    if (cost < bestCost) { bestCost = cost; best = angle; }
  }
  return best;
}

function gateIn(ring, seg) {
  for (let g = 0; g < ring.gates.length; g++) if (segAt(ring, ring.gates[g]) === seg) return ring.gates[g];
  return segMid(ring, seg);
}
const hasGate = (ring, seg) => {
  for (let g = 0; g < ring.gates.length; g++) if (segAt(ring, ring.gates[g]) === seg) return true;
  return false;
};

/** The way through, for someone at angle `from`. */
function opening(state, castle, ring, side, from, hack, depth) {
  // already in front of a hole: straight through, or big bodies shove each other off the middle of it for ever
  if (ring.segs[segAt(ring, from)] <= 0 && isEnemy(state, side, castle.side)) return from;
  if (isEnemy(state, side, castle.side)) return weakest(state, castle, ring, from, hack, depth);
  let best = null;
  let bestD = Infinity;
  for (let g = 0; g < ring.gates.length; g++) {
    const d = Math.abs(turn(from, ring.gates[g]));
    if (d < bestD) { bestD = d; best = ring.gates[g]; }
  }
  return best ?? from;
}

const way = { x: 0, z: 0, castle: null, ring: -1, seg: -1, fill: null };

function onCircle(castle, angle, r) {
  way.x = castle.x + Math.sin(angle) * r;
  way.z = castle.z + Math.cos(angle) * r;
}

/** Does the straight line from (x,z) to (gx,gz), both outside, cut through the ring? */
function cuts(castle, r, x, z, gx, gz) {
  const dx = gx - x;
  const dz = gz - z;
  const len2 = dx * dx + dz * dz;
  if (!len2) return false;
  const t = Math.max(0, Math.min(1, ((castle.x - x) * dx + (castle.z - z) * dz) / len2));
  return Math.hypot(x + dx * t - castle.x, z + dz * t - castle.z) < r;
}

/**
 * The next place to walk to on the way to (gx,gz). `seg` >= 0 in the answer means a standing
 * wall segment of an enemy is in the way there and should be hit. Returns a shared object.
 */
export function route(state, side, x, z, gx, gz, hack = Infinity) {
  way.x = gx; way.z = gz; way.castle = null; way.ring = -1; way.seg = -1; way.fill = null;
  const wet = moatWay(state, side, x, z, gx, gz);
  if (wet) {
    way.x = wet.x; way.z = wet.z; way.fill = wet.fill;
    return way;
  }
  const { castles } = state;
  let pick = null;
  let pickN = -1;
  let pickIn = false;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    for (let n = 0; n < castle.rings.length; n++) {
      const ring = castle.rings[n];
      if (!standing(ring)) continue;
      const isIn = Math.hypot(x - castle.x, z - castle.z) < ring.r;
      const goalIn = Math.hypot(gx - castle.x, gz - castle.z) < ring.r;
      if (isIn === goalIn) continue;
      // going in: the outermost ring first; going out: the innermost
      if (pick && (isIn ? ring.r >= pick.rings[pickN].r : ring.r <= pick.rings[pickN].r)) continue;
      pick = castle; pickN = n; pickIn = isIn;
    }
  }
  if (!pick) return roundWalls(state, x, z, gx, gz);
  const ring = pick.rings[pickN];
  const here = angleOf(pick, x, z);
  const at = opening(state, pick, ring, side, here, hack, Math.abs(Math.hypot(x - pick.x, z - pick.z) - ring.r));
  const open = passable(state, pick, ring, side, at);
  const d = turn(here, at);
  const s = pickIn ? -1 : 1;
  const tol = Math.min(WALL.gateHalf / 2, 1) / ring.r;
  if (Math.abs(d) > tol && Math.abs(d) * ring.r > 0.5) {
    onCircle(pick, here + Math.max(-WALL.arcStep, Math.min(WALL.arcStep, d)), ring.r + s * WALL.standOff);
  } else if (open) {
    onCircle(pick, at, ring.r - s * WALL.through);
  } else {
    onCircle(pick, at, ring.r + s * WALL.standOff);
  }
  if (!open) {
    way.castle = pick;
    way.ring = pickN;
    way.seg = segAt(ring, at);
  }
  return way;
}

function roundWalls(state, x, z, gx, gz) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    for (let n = castle.rings.length - 1; n >= 0; n--) {
      const ring = castle.rings[n];
      if (!standing(ring) || Math.hypot(x - castle.x, z - castle.z) < ring.r) continue;
      const moat = moatOf(castle);
      const wide = moat && isWet(state, castle) && Math.hypot(x - castle.x, z - castle.z) >= moat.outer;
      const round = wide ? moat.outer + 1 : ring.r + WALL.standOff;
      if (!cuts(castle, wide ? moat.outer : ring.r, x, z, gx, gz)) continue;
      const here = angleOf(castle, x, z);
      const d = turn(here, angleOf(castle, gx, gz));
      onCircle(castle, here + (d < 0 ? -WALL.arcStep : WALL.arcStep), round);
      return way;
    }
  }
  return way;
}

/** Is a unit at (x,z) close enough to strike this segment? */
export function atWall(castle, ringIndex, seg, x, z, reach) {
  const ring = castle.rings[ringIndex];
  const gap = Math.abs(Math.hypot(x - castle.x, z - castle.z) - ring.r);
  if (gap > reach + WALL.reach) return false;
  return Math.abs(turn(angleOf(castle, x, z), segMid(ring, seg))) <= (TAU / ring.segs.length);
}

export function hitWall(state, castle, ringIndex, seg, dmg, by) {
  const ring = castle.rings[ringIndex];
  if (ring.segs[seg] <= 0) return;
  const mid = segMid(ring, seg);
  ring.hitAt ??= new Array(ring.segs.length).fill(NEVER);
  ring.hitAt[seg] = state.t;
  emitCapped(state, 'wall_hit', castle.x + Math.sin(mid) * ring.r, castle.z + Math.cos(mid) * ring.r,
    { castle: castle.id, ring: ringIndex, seg });
  damageRing(state, castle, ringIndex, mid, dmg * ((BLOWS[by] ?? BLOWS.foot)[ring.wall] ?? 1));
}

function lower(state, castle, building, dmg) {
  if (!(building.hp > 0)) return;
  building.hp = Math.max(0, building.hp - dmg);
  if (building.hp === 0) {
    emit(state, 'building_down', building.x, building.z, { castle: castle.id, building: building.id, kind: building.kind });
  }
}

// A keep still being built is a building site, not yet the heart. (Things made without `done` count as finished.)
const heartOf = (castle) => WALL.hearts.map((kind) => castle.buildings.find((b) => b.kind === kind && (b.done ?? 1) >= 1)).find(Boolean);

/** The heart is the keep or yurt building; castle.keepHp only mirrors it. */
export function damageHeart(state, castle, dmg) {
  if (castle.keepHp <= 0) return;
  const heart = heartOf(castle);
  if (heart) {
    lower(state, castle, heart, dmg * WALL.keepFactor * (WALL.heartFactor[heart.kind] ?? 1));
    castle.keepHp = heart.hp;
  } else castle.keepHp = Math.max(0, castle.keepHp - dmg * WALL.keepFactor);
  emitCapped(state, 'keep_hit', castle.x, castle.z, { castle: castle.id });
}

export function damageBuilding(state, castle, building, dmg) {
  if (building === heartOf(castle)) return damageHeart(state, castle, dmg);
  if (!(building.hp > 0)) return;
  emitCapped(state, 'building_hit', building.x, building.z, { castle: castle.id, building: building.id });
  lower(state, castle, building, dmg * WALL.buildingFactor);
}

/** A standing building right by (x,z), inside the walls. */
export function buildingAt(castle, x, z, reach) {
  const { buildings, rings } = castle;
  let outer = 0;
  for (let n = 0; n < rings.length; n++) outer = Math.max(outer, rings[n].r);
  if (Math.hypot(x - castle.x, z - castle.z) >= outer) return null;
  for (let b = 0; b < buildings.length; b++) {
    const it = buildings[b];
    if (it.hp > 0 && Math.hypot(it.x - x, it.z - z) <= reach + WALL.buildingRadius) return it;
  }
  return null;
}

/** Is unit i defending from its own (or a friend's) wall: inside the ring, by an attacked segment? */
export function onWall(state, i) {
  const u = state.units;
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (isEnemy(state, u.side[i], castle.side)) continue;
    for (let n = 0; n < castle.rings.length; n++) {
      const ring = castle.rings[n];
      if (!standing(ring) || !ring.hitAt) continue;
      const d = Math.hypot(u.x[i] - castle.x, u.z[i] - castle.z);
      if (d >= ring.r || d < ring.r - WALL.onWallBand - KIND_BY_ID[u.kind[i]].radius) continue;
      const count = ring.segs.length;
      const seg = segAt(ring, angleOf(castle, u.x[i], u.z[i]));
      for (let k = -1; k <= 1; k++) {
        const s = (seg + k + count) % count;
        if (state.t - ring.hitAt[s] <= WALL.hotS && ring.segs[seg] > 0) return true;
      }
    }
  }
  return false;
}

/** An enemy castle with a living heart whose outer ring holds (x,z), if any. */
export function enemyCastleAt(state, side, x, z, margin) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (!isEnemy(state, side, castle.side) || castle.keepHp <= 0) continue;
    let outer = 0;
    for (let n = 0; n < castle.rings.length; n++) outer = Math.max(outer, castle.rings[n].r);
    if (Math.hypot(x - castle.x, z - castle.z) <= outer + margin) return castle;
  }
  return null;
}
