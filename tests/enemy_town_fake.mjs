// Stand-ins for the enemy castle tests: a town just big enough for the "Town" contract (at the real
// prices), a light sim built on enemy_helpers.mjs, and helpers for short runs of the real sim.
import { STEP, WALL_HP, KINDS } from '../src/config/battle.js';
import { BUILDINGS, WALLS, WALL_ORDER, EXPAND, STAGES, TOWN } from '../src/config/town.js';
import { newGame, step, load } from '../src/sim/index.js';
import { newState, step as fakeStep, kill } from './enemy_helpers.mjs';

const no = (reason) => ({ ok: false, reason });
const ring = (r, wall = 'none') => ({ r, wall, gates: [0], hp: WALL_HP[wall] * 24, hpMax: WALL_HP[wall], segs: new Array(24).fill(WALL_HP[wall]) });
const outerOf = (castle) => castle.rings[castle.rings.length - 1];

export function priceOf(castle, order) {
  if (order.type === 'expand') return EXPAND.costPerM * 2 * Math.PI * order.r;
  if (WALLS[order.kind]) return WALLS[order.kind].costPerM * 2 * Math.PI * outerOf(castle).r;
  return BUILDINGS[order.kind]?.cost;
}

function found(state, order, sideId) {
  const hp = BUILDINGS.yurt.hp;
  const castle = { id: state.nextId++, side: sideId, x: order.x, z: order.z, stage: 'yurt', rings: [ring(TOWN.startRing)],
    moat: 0, crocs: 0, keepHp: hp, keepMax: hp, buildings: [], town: { nextId: 0, work: [] } };
  state.castles.push(castle);
  const side = state.sides.find((s) => s.id === sideId);
  side.castleId ??= castle.id;
  side.xp += order.xp ?? TOWN.startXp;
  return { ok: true, castle: castle.id };
}

function raise(castle, stage) {
  if (STAGES.indexOf(stage) > STAGES.indexOf(castle.stage)) castle.stage = stage;
}

function grow(state, order, sideId) {
  const castle = state.castles.find((c) => c.id === order.castle);
  if (!castle || castle.side !== sideId) return no('not_yours');
  const side = state.sides.find((s) => s.id === sideId);
  const cost = priceOf(castle, order);
  if (cost === undefined) return no('unknown_kind');
  const wall = order.type === 'build' && WALLS[order.kind];
  if (wall && WALL_ORDER.indexOf(order.kind) <= WALL_ORDER.indexOf(outerOf(castle).wall)) return no('built');
  if (side.xp < cost) return no('xp');
  side.xp -= cost;
  if (order.type === 'expand') castle.rings.push(ring(order.r));
  else if (wall) {
    castle.rings[castle.rings.length - 1] = ring(outerOf(castle).r, order.kind);
    raise(castle, order.kind);
  } else {
    castle.buildings.push({ id: ++castle.town.nextId, kind: order.kind, done: 1, hp: 100 });
    if (order.kind === 'keep') raise(castle, 'keep');
  }
  return { ok: true };
}

// `stub`: every build is answered not_ready, like the town before its building lands.
export const makeTown = ({ stub = false, noFound = false } = {}) => (state, order, sideId = 0) => {
  if (order.type === 'found') return noFound && sideId !== 0 ? no('steep') : found(state, order, sideId);
  if ((order.type === 'build' || order.type === 'expand') && !stub) return grow(state, order, sideId);
  return no('not_ready');
};

export const costOf = (state, order) => {
  if (order.type === 'recruit') return KINDS[order.kind].cost;
  if (order.type !== 'build' && order.type !== 'expand') return 0;
  return priceOf(state.castles.find((c) => c.id === order.castle), order);
};

export const theirs = (state) => state.castles.filter((c) => c.side === 1);

// Kills the squads of a wave `life` seconds after it began, so later waves have room.
export function thin(state, life = 60) {
  const old = state.director.waves.filter((w) => state.t - w.began >= life).flatMap((w) => w.squads.map((s) => s.id));
  if (old.length) kill(state, old);
}

// --- the light sim: no fighting, half-second steps ---

export const DT = 0.5;

export function light({ seed, map, unlocked = ['spear', 'sword', 'archer'], town = {} }) {
  const state = newState({ seed, map, unlocked });
  state.nextId = 2;
  Object.defineProperty(state, 'townFake', { value: makeTown(town) }); // hidden, so it is not saved
  return state;
}

export function lightStep(state) {
  const s = fakeStep(state, DT);
  s.cost = s.orders.reduce((sum, o) => sum + costOf(state, o), 0); // priced before the town changes anything
  for (const order of s.orders) {
    if (!['found', 'build', 'expand'].includes(order.type)) continue;
    const done = state.townFake(state, order, order.side);
    if (!done.ok) s.events.push({ type: 'refused', why: done.reason, order });
  }
  return s;
}

// Runs for some minutes, gathering events.
export function lightRun(state, minutes, { life = 60, each } = {}) {
  const events = [];
  for (let i = 0; i < Math.round((minutes * 60) / DT); i++) {
    const s = lightStep(state);
    thin(state, life);
    for (const e of s.events) events.push({ ...e, t: s.t });
    each?.(state, s);
  }
  return events;
}

export function lightUntil(state, ready, seconds = 1500) {
  for (let i = 0; i < seconds / DT && !ready(); i++) lightStep(state);
  if (!ready()) throw new Error(`not within ${seconds} s`);
}

// --- the real sim ---

// `town: null` gives the bare camps.
export function start(seed, { town = {} } = {}) {
  const systems = town ? { townOrder: makeTown(town) } : {};
  const state = newGame({ seed, systems });
  step(state, STEP, [{ type: 'found', x: 0, z: 0 }]);
  for (const kind of ['spear', 'sword', 'archer']) state.sides[0].unlocked.add(kind);
  return { state, systems };
}

export const reload = (json, systems) => load(json, { systems });

// Steps the real sim. The player never defends here, so `hold` keeps their keep standing.
export function play(state, seconds, { hold = true, each } = {}) {
  for (let i = 0; i < Math.round(seconds / STEP) && state.status === 'play'; i++) {
    if (hold) state.castles[0].keepHp = BUILDINGS.yurt.hp;
    step(state);
    each?.(state);
  }
}

export function until(state, ready, seconds = 600) {
  for (let i = 0; i < seconds / STEP && !ready() && state.status === 'play'; i++) play(state, STEP);
  if (!ready()) throw new Error(`not by ${Math.round(state.t)} s, game ${state.status}`);
}
