// Scratch for one step. Nothing here carries over: all of it is rebuilt from the state, so saves stay whole.
import { UNIT_CAP, HASH_CELL, EVENT_CAP } from '../config/battle.js';
import { emit, isAlive } from './state.js';

export const ctx = {
  px: new Float32Array(UNIT_CAP), // positions at the start of the step, so no side moves "first"
  pz: new Float32Array(UNIT_CAP),
  squadOf: new Int16Array(UNIT_CAP), // index into state.squads, -1 for none
  dmg: new Float32Array(UNIT_CAP),
  dmgBy: new Int16Array(UNIT_CAP), // side that struck
  pushX: new Float32Array(UNIT_CAP),
  pushZ: new Float32Array(UNIT_CAP),
  knockX: new Float32Array(UNIT_CAP), // metres a blow throws a unit back, applied with the damage
  knockZ: new Float32Array(UNIT_CAP),
  next: new Int32Array(UNIT_CAP),
  head: new Int32Array(1),
  cols: 1,
  half: 0,
  info: [], // per squad: { n, cx, cz, rad, foe, gap }
  sent: Object.fromEntries(Object.keys(EVENT_CAP).map((k) => [k, 0])),
};

/** Every other side is an enemy unless both carry the same team. */
export function isEnemy(state, a, b) {
  if (a === b) return false;
  const team = state.sides[a]?.team;
  return team === undefined || team === null || team !== state.sides[b]?.team;
}

export function emitCapped(state, type, x, z, extra) {
  if (ctx.sent[type] >= EVENT_CAP[type]) return;
  ctx.sent[type]++;
  emit(state, type, x, z, extra);
}

export function cellOf(v) {
  const c = Math.floor((v + ctx.half) / HASH_CELL);
  return c < 0 ? 0 : c >= ctx.cols ? ctx.cols - 1 : c;
}

function sizeGrid(map) {
  ctx.half = map.size / 2;
  ctx.cols = Math.ceil(map.size / HASH_CELL) + 1;
  if (ctx.head.length !== ctx.cols * ctx.cols) ctx.head = new Int32Array(ctx.cols * ctx.cols);
}

function info(k) {
  while (ctx.info.length <= k) ctx.info.push({ n: 0, cx: 0, cz: 0, rad: 0, foe: -1, gap: Infinity });
  return ctx.info[k];
}

/** Positions, spatial hash and each squad's count, middle and spread. */
export function beginStep(state) {
  const u = state.units;
  const { squads } = state;
  sizeGrid(state.map);
  ctx.head.fill(-1);
  for (const key in ctx.sent) ctx.sent[key] = 0;
  for (let k = 0; k < squads.length; k++) {
    const s = info(k);
    s.n = 0; s.cx = 0; s.cz = 0; s.rad = 0; s.foe = -1; s.gap = Infinity;
  }
  let lastId = -1;
  let lastK = -1;
  for (let i = 0; i < u.n; i++) {
    ctx.px[i] = u.x[i];
    ctx.pz[i] = u.z[i];
    ctx.dmg[i] = 0;
    ctx.knockX[i] = 0;
    ctx.knockZ[i] = 0;
    ctx.squadOf[i] = -1;
    if (!isAlive(u, i)) continue;
    const cell = cellOf(u.z[i]) * ctx.cols + cellOf(u.x[i]);
    ctx.next[i] = ctx.head[cell];
    ctx.head[cell] = i;
    const id = u.squad[i];
    if (id < 0) continue;
    if (id !== lastId) {
      lastId = id;
      lastK = -1;
      for (let k = 0; k < squads.length; k++) if (squads[k].id === id) { lastK = k; break; }
    }
    if (lastK < 0) continue;
    ctx.squadOf[i] = lastK;
    const s = ctx.info[lastK];
    s.n++;
    s.cx += u.x[i];
    s.cz += u.z[i];
  }
  for (let k = 0; k < squads.length; k++) {
    const s = ctx.info[k];
    if (s.n) { s.cx /= s.n; s.cz /= s.n; }
  }
  for (let i = 0; i < u.n; i++) {
    const k = ctx.squadOf[i];
    if (k < 0) continue;
    const s = ctx.info[k];
    const d = Math.hypot(u.x[i] - s.cx, u.z[i] - s.cz);
    if (d > s.rad) s.rad = d;
  }
  findFoes(state);
}

/** For each squad: the nearest enemy squad and the gap between their edges. */
function findFoes(state) {
  const { squads } = state;
  for (let k = 0; k < squads.length; k++) {
    const a = ctx.info[k];
    if (!a.n) continue;
    for (let j = 0; j < squads.length; j++) {
      const b = ctx.info[j];
      if (!b.n || !isEnemy(state, squads[k].side, squads[j].side)) continue;
      const gap = Math.hypot(b.cx - a.cx, b.cz - a.cz) - a.rad - b.rad;
      if (gap < a.gap) { a.gap = gap; a.foe = j; }
    }
  }
}

/** Calls fn(state, j, distance, arg) for every unit within r of (x,z) as the step began. */
export function eachNear(state, x, z, r, fn, arg) {
  const { cols, head, next } = ctx;
  for (let row = cellOf(z - r); row <= cellOf(z + r); row++) {
    for (let col = cellOf(x - r); col <= cellOf(x + r); col++) {
      for (let j = head[row * cols + col]; j >= 0; j = next[j]) {
        const d = Math.hypot(ctx.px[j] - x, ctx.pz[j] - z);
        if (d <= r && state.units.hp[j] > 0) fn(state, j, d, arg);
      }
    }
  }
}
