// The shape of the game state (docs/interfaces.md) and the only helpers that build it.
import {
  UNIT_CAP, SHOT_CAP, CORPSE_S, SAVE_VERSION, WALL_SEGS, WALL_HP, KEEP_HP, CAMP_RADIUS,
  START_XP, START_UNLOCKED, SIDE_COLORS, FORM_ASPECT, KINDS, KIND_BY_ID, FIGHT,
} from '../config/battle.js';
import { makeRng } from './rng.js';
import { syncRing } from './walls.js';

export const ACT = Object.freeze({
  idle: 0, walk: 1, run: 2, attack: 3, shoot: 4, hit: 5, fall: 6, climb: 7, cheer: 8, work: 9, load: 10,
});

const TAU = Math.PI * 2;
const EPS = 1e-3;

// [name, array type, value of an empty slot]
export const UNIT_FIELDS = Object.freeze([
  ['x', Float32Array, 0], ['z', Float32Array, 0], ['y', Float32Array, 0], ['h', Float32Array, 0],
  ['speed', Float32Array, 0], ['hp', Float32Array, 0], ['actT', Float32Array, 0],
  ['kind', Uint8Array, 0], ['side', Uint8Array, 0], ['act', Uint8Array, 0],
  ['squad', Int16Array, -1], ['target', Int16Array, -1], ['cool', Float32Array, 0],
  ['goalX', Float32Array, 0], ['goalZ', Float32Array, 0], ['morale', Float32Array, 0], ['slot', Int16Array, -1],
  ['runup', Float32Array, 0], // metres a horse has run at speed
  ['timer', Float32Array, 0], // riding through, panicking or resting: what is left of it
  ['aux', Float32Array, 0], // a croc's castle
]);
/** Fields a save from before may lack; they start empty. */
export const LATE_FIELDS = Object.freeze(['runup', 'timer', 'aux']);
export const SHOT_FIELDS = Object.freeze([
  ['x', Float32Array, 0], ['y', Float32Array, 0], ['z', Float32Array, 0],
  ['vx', Float32Array, 0], ['vy', Float32Array, 0], ['vz', Float32Array, 0], ['life', Float32Array, 0],
  ['kind', Uint8Array, 0], ['side', Uint8Array, 0], ['dmg', Float32Array, 0], ['from', Int16Array, -1],
]); // kind: 0 empty, 1 arrow, 2 stone, 3 bolt

function makeSlots(fields, cap) {
  const slots = { n: 0 };
  for (const [name, Type, empty] of fields) slots[name] = new Type(cap).fill(empty);
  return slots;
}
export const makeUnits = (cap = UNIT_CAP) => makeSlots(UNIT_FIELDS, cap);
export const makeShots = (cap = SHOT_CAP) => makeSlots(SHOT_FIELDS, cap);

export function createState({ seed, color = SIDE_COLORS[0], foe, map }) {
  const enemyColor = foe ?? SIDE_COLORS.find((c) => c !== color);
  const side = (id, sideColor, isPlayer) => ({
    id, color: sideColor, xp: isPlayer ? START_XP : 0, isPlayer, unlocked: new Set(START_UNLOCKED), castleId: null,
  });
  return {
    v: SAVE_VERSION, seed, t: 0, rng: makeRng(seed), status: 'site', map,
    sides: [side(0, color, true), side(1, enemyColor, false)],
    castles: [], units: makeUnits(), squads: [], shots: makeShots(),
    director: {}, problems: [], caravan: null, clock: { age: 0, nextAt: 0 },
    events: [], nextId: 1,
  };
}

export function emit(state, type, x, z, extra) {
  state.events.push({ ...extra, type, x, z });
}

/** Kind id for a name or an id; 0 when it is not a real kind. */
export function kindId(kind) {
  if (typeof kind === 'string') return Object.hasOwn(KINDS, kind) ? KINDS[kind].id : 0;
  return KIND_BY_ID[kind] ? kind : 0;
}

export function squadById(state, id) {
  const { squads } = state;
  for (let k = 0; k < squads.length; k++) if (squads[k].id === id) return squads[k];
  return null;
}

export const isAlive = (units, i) => i >= 0 && i < units.n && units.kind[i] !== 0 && units.hp[i] > 0;

/** World offset of place `slot` in a formation of `size` facing `h`; written into `out`. */
export function formationOffset(size, slot, spacing, h, out) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(size * FORM_ASPECT)));
  const rows = Math.max(1, Math.ceil(size / cols));
  const across = slot < 0 ? 0 : ((slot % cols) - (cols - 1) / 2) * spacing;
  const back = slot < 0 ? 0 : (Math.floor(slot / cols) - (rows - 1) / 2) * spacing;
  const sin = Math.sin(h);
  const cos = Math.cos(h);
  out.x = -cos * across - sin * back;
  out.z = sin * across - cos * back;
  return out;
}

function freePlace(units, squad) {
  for (let place = 0; ; place++) {
    let taken = false;
    for (let i = 0; i < units.n && !taken; i++) {
      taken = units.squad[i] === squad && units.slot[i] === place && isAlive(units, i);
    }
    if (!taken) return place;
  }
}

/** Puts a unit in the lowest free slot. Returns its index, or -1 when full or the kind is unknown. */
export function addUnit(state, { kind, side, x, z, h = 0, squad = -1, slot }) {
  const id = kindId(kind);
  if (!id) return -1;
  const u = state.units;
  let i = 0;
  while (i < u.n && u.kind[i] !== 0) i++;
  if (i >= u.kind.length) return -1;
  const place = slot ?? (squad < 0 ? -1 : freePlace(u, squad));
  if (i === u.n) u.n++;
  u.kind[i] = id;
  u.side[i] = side;
  u.x[i] = x;
  u.z[i] = z;
  u.y[i] = state.map.height(x, z);
  u.h[i] = h;
  u.hp[i] = KIND_BY_ID[id].hp;
  u.goalX[i] = x;
  u.goalZ[i] = z;
  u.morale[i] = 1;
  u.squad[i] = squad;
  u.slot[i] = place;
  return i;
}

/** Empties a slot and drops every reference to it, so a newcomer is not mistaken for the old unit. */
export function freeUnit(state, i) {
  const u = state.units;
  for (const [name, , empty] of UNIT_FIELDS) u[name][i] = empty;
  for (let j = 0; j < u.n; j++) if (u.target[j] === i) u.target[j] = -1;
  const { shots } = state;
  for (let j = 0; j < shots.n; j++) if (shots.from[j] === i) shots.from[j] = -1;
}

/** A squad and its units in formation. `n` may be short of `count` near the cap; null if nothing fits. */
export function addSquad(state, { side, kind, x, z, h = 0, count }) {
  const id = kindId(kind);
  if (!id) return null;
  const stats = KIND_BY_ID[id];
  const size = count ?? stats.squad;
  const squad = {
    id: state.nextId, side, kind: id, flag: null, order: 'hold', broken: false,
    x, z, h, morale: 1, n: 0, size, path: null, goal: null,
    // some companies are simply better on the day: it scales the harm they do
    form: 1 + state.rng.range(-FIGHT.form, FIGHT.form),
  };
  const off = { x: 0, z: 0 };
  for (let slot = 0; slot < size; slot++) {
    formationOffset(size, slot, stats.spacing, h, off);
    if (addUnit(state, { kind: id, side, x: x + off.x, z: z + off.z, h, squad: squad.id, slot }) < 0) break;
    squad.n++;
  }
  if (!squad.n) return null;
  state.nextId++;
  state.squads.push(squad);
  return squad;
}

export function addCastle(state, {
  side, x, z, stage = 0, r = CAMP_RADIUS, wall = 'none', gates = [0], keepHp = KEEP_HP,
}) {
  const hpMax = WALL_HP[wall];
  const castle = {
    id: state.nextId++, side, x, z, stage,
    rings: [{ r, wall, gates: [...gates], hp: hpMax * WALL_SEGS, hpMax, segWall: wall, segs: new Array(WALL_SEGS).fill(hpMax) }],
    moat: false, crocs: 0, keepHp, buildings: [], town: {},
  };
  state.castles.push(castle);
  return castle;
}

/** Segment at `angle`: 0 looks along +z and grows toward +x, like headings. */
export function segAt(ring, angle) {
  const n = ring.segs.length;
  const turn = ((angle % TAU) + TAU) % TAU;
  return Math.floor((turn / TAU) * n) % n;
}

/** Damages the segment at `angle`, keeps ring.hp in step, and reports a breach once. */
export function damageRing(state, castle, ringIndex, angle, dmg) {
  const ring = castle.rings[ringIndex];
  if (!ring || !(dmg > 0) || !Number.isFinite(angle)) return;
  syncRing(ring);
  const seg = segAt(ring, angle);
  const before = ring.segs[seg];
  if (before <= 0) return;
  const after = Math.max(0, before - dmg);
  ring.segs[seg] = after;
  ring.hp -= before - after;
  if (after > 0) return;
  const mid = ((seg + 0.5) / ring.segs.length) * TAU;
  emit(state, 'breach', castle.x + Math.sin(mid) * ring.r, castle.z + Math.cos(mid) * ring.r,
    { castle: castle.id, ring: ringIndex, seg });
}

/**
 * The fallen lie for CORPSE_S, then their slot is freed; squad counts are refreshed.
 * This owns actT for units at hp 0: battle code must leave their actT alone.
 */
export function sweepFallen(state, dt) {
  const u = state.units;
  const { squads } = state;
  for (let k = 0; k < squads.length; k++) squads[k].n = 0;
  for (let i = 0; i < u.n; i++) {
    if (u.kind[i] === 0) continue;
    if (u.hp[i] > 0) {
      const squad = squadById(state, u.squad[i]);
      if (squad) squad.n++;
      continue;
    }
    u.hp[i] = 0;
    if (u.act[i] !== ACT.fall) {
      u.act[i] = ACT.fall;
      u.actT[i] = 0;
      u.speed[i] = 0;
    }
    u.actT[i] += dt;
    if (u.actT[i] >= CORPSE_S - EPS) freeUnit(state, i);
  }
}
