// A tiny fake map and fake sim, standing in for the sim and map lanes.
import { KINDS as REAL } from '../src/config/battle.js';
import { directorInit, directorStep } from '../src/enemy/index.js';

export const ALL = ['spear', 'sword', 'archer', 'cavalry', 'trebuchet', 'elephant'];
export const KINDS = Object.fromEntries(ALL.map((kind) => [kind, REAL[kind]]));
export const DT = 0.1;
const CAP = 800, SPEED = 4;

export const fakeMap = ({ water = () => false, slope = () => 0, size = 640 } = {}) =>
  ({ size, cell: 2, height: () => 0, slope, isWater: water });

export function newState({ seed = 1, map = fakeMap(), unlocked = ['spear'], difficulty, found = true, wall = 'none' } = {}) {
  const arr = (T) => new T(CAP);
  const state = {
    v: 1, seed, t: 0, status: 'play', map, difficulty,
    sides: [{ id: 0, color: '#2255cc', xp: 0, isPlayer: true, unlocked: new Set(unlocked), castleId: null }],
    castles: [],
    units: { n: 0, x: arr(Float32Array), z: arr(Float32Array), squad: arr(Int32Array), side: arr(Int8Array), hp: arr(Float32Array) },
    squads: [], director: {}, events: [], nextSquad: 1,
  };
  if (found) foundCastle(state, wall);
  directorInit(state);
  return state;
}

export function foundCastle(state, wall = 'none', x = 0, z = 0) {
  state.castles.push({ id: 1, side: 0, x, z, rings: [{ r: 20, wall, gates: [] }] });
}

function apply(state, order) {
  const side = state.sides.find((s) => s.id === order.side);
  if (order.type === 'recruit') {
    const { cost, squad } = KINDS[order.kind];
    if (!side.unlocked.has(order.kind) || side.xp < cost) throw new Error(`refused: ${order.kind}`);
    side.xp -= cost;
    const id = state.nextSquad++;
    state.squads.push({ id, side: side.id, kind: KINDS[order.kind].id, flag: null, order: 'hold', broken: false });
    const u = state.units;
    for (let added = 0, i = 0; added < squad; i++) {
      if (i < u.n && u.hp[i] > 0) continue;
      u.x[i] = order.x; u.z[i] = order.z; u.squad[i] = id; u.side[i] = side.id; u.hp[i] = 1;
      u.n = Math.max(u.n, i + 1);
      added++;
    }
  } else if (order.type === 'flag') {
    const squad = state.squads.find((s) => s.id === order.squad);
    squad.flag = { x: order.x, z: order.z };
    squad.order = order.order;
  }
}

function walk(state, dt) {
  const u = state.units;
  const flags = new Map(state.squads.map((s) => [s.id, s.flag]));
  for (let i = 0; i < u.n; i++) {
    const f = u.hp[i] > 0 && flags.get(u.squad[i]);
    if (!f) continue;
    const dx = f.x - u.x[i], dz = f.z - u.z[i], d = Math.hypot(dx, dz);
    const k = d > SPEED * dt ? (SPEED * dt) / d : 1;
    u.x[i] += dx * k; u.z[i] += dz * k;
  }
}

// One sim step. Returns copies of what happened.
export function step(state, dt = DT) {
  state.events.length = 0;
  state.t += dt;
  const orders = directorStep(state, dt).map((o) => ({ ...o }));
  const purse = state.sides[1].xp;
  for (const order of orders) apply(state, order);
  walk(state, dt);
  return { t: state.t, orders, purse, events: state.events.map((e) => ({ ...e })) };
}

export function kill(state, ids = state.squads.map((s) => s.id)) {
  const gone = new Set(ids), u = state.units;
  for (let i = 0; i < u.n; i++) if (gone.has(u.squad[i])) u.hp[i] = 0;
  state.squads = state.squads.filter((s) => !gone.has(s.id));
}

// Runs for some minutes. Every squad is killed `life` seconds after it appears.
export function run(state, minutes, { life = 60, each } = {}) {
  const born = new Map(), log = [];
  for (let i = 0; i < Math.round((minutes * 60) / DT); i++) {
    const s = step(state);
    for (const q of state.squads) if (!born.has(q.id)) born.set(q.id, state.t);
    const old = state.squads.filter((q) => state.t - born.get(q.id) >= life).map((q) => q.id);
    if (old.length) kill(state, old);
    each?.(s, state);
    if (s.orders.length || s.events.length) log.push(s);
  }
  return log;
}

export const recruits = (log) => log.flatMap((s) => s.orders.filter((o) => o.type === 'recruit'));
