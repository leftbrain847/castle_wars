// Small helpers every town file shares. Pure: no three.js, no DOM, no Math.random, no Date.
import { WALL_SEGS } from '../config/battle.js';
import { BUILDINGS, STAGES, TOWN, WALLS, WALL_ORDER } from '../config/town.js';

export const ok = (extra) => ({ ok: true, ...extra });
export const no = (reason) => ({ ok: false, reason });

export const castleOf = (state, id) => state.castles.find((c) => c.id === id) || null;
export const sideOf = (state, castle) => state.sides.find((s) => s.id === castle.side) || null;
export const outerRing = (castle) => castle.rings[castle.rings.length - 1];
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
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

export function stageOf(castle) {
  let s = 'yurt';
  let wall = 0;
  for (const g of castle.rings) wall = Math.max(wall, WALL_ORDER.indexOf(g.wall));
  if (wall > 0) s = WALL_ORDER[wall];
  if (finished(castle, 'keep')) {
    s = 'keep';
    if (castle.moat >= 1) s = 'moat';
    if (castle.town.great >= 1) s = 'great';
  }
  return s;
}
export const atLeast = (stage, want) => STAGES.indexOf(stage) >= STAGES.indexOf(want);

// needs: 'stage:x' (that stage or later), 'moat', or a finished building. Returns the first one missing, or null.
export function missing(castle, needs = []) {
  for (const n of needs) {
    if (n.startsWith('stage:')) { if (!atLeast(stageOf(castle), n.slice(6))) return n; }
    else if (n === 'moat') { if (!(castle.moat >= 1)) return n; }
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
