// The sim's front door: newGame, step, save, load.
import {
  STEP, SAVE_VERSION, CAMP_RADIUS, FOUND_MAX_SLOPE, START_DIST, START_SQUADS, WARM_SHARE, KINDS, KIND_BY_ID,
} from '../config/battle.js';
import { systems as defaultSystems } from './systems.js';
import { battleStep } from './battle.js';
import { makeRng } from './rng.js';
import { armyLimit, squadsOf } from './army.js';
import { musterPlace } from './muster.js';
import {
  createState, emit, addCastle, addSquad, squadById, sweepFallen, makeUnits, makeShots, UNIT_FIELDS, SHOT_FIELDS,
  LATE_FIELDS,
} from './state.js';

const FLAG_ORDERS = new Set(['march', 'attack', 'fall_back']);
const TOWN_ORDERS = new Set(['build', 'cancel', 'recruit', 'expand', 'move', 'solve']);
const STATUSES = new Set(['site', 'play', 'won', 'lost']);

// Kept off the enumerable keys so it is never saved.
function attach(state, systems) {
  Object.defineProperty(state, 'systems', { value: { ...defaultSystems, ...systems }, enumerable: false });
  return state;
}

/** The first long paths on a map are slow (its search grid is built then): walk a few while loading, not in battle. */
function warm(state) {
  const { map, systems } = state;
  const far = map.size * WARM_SHARE;
  for (const [x, z] of [[far, far], [far, -far], [-far, far], [-far, -far]]) {
    systems.findPath?.(map, { x, z }, { x: -x, z: -z }, []);
  }
  return state;
}

export function newGame({ seed = 1, color, foe, systems } = {}) {
  const map = (systems?.makeMap ?? defaultSystems.makeMap)(seed >>> 0);
  const state = attach(createState({ seed: seed >>> 0, color, foe, map }), systems);
  if (state.systems.townOrder) state.sides[0].xp = 0; // the town gives the starting XP
  state.systems.directorInit?.(state);
  return warm(state);
}

function refuse(state, order, why) {
  const x = Number.isFinite(order?.x) ? order.x : 0;
  const z = Number.isFinite(order?.z) ? order.z : 0;
  emit(state, 'refused', x, z, { order, why });
}

const onMap = (map, x, z) => Number.isFinite(x) && Number.isFinite(z) && map.inside?.(x, z) !== false;

const sideOf = (state, order) => state.sides.find((s) => s.id === (order.side ?? 0));

/** A bare camp, for when no town is wired. */
function campHere(state, side, { x, z }) {
  if (state.map.isWater(x, z)) return { ok: false, reason: 'water' };
  if (state.map.slope(x, z) > FOUND_MAX_SLOPE) return { ok: false, reason: 'steep' };
  const castle = addCastle(state, { side: side.id, x, z });
  side.castleId ??= castle.id;
  emit(state, 'founded', x, z, { castle: castle.id });
  return { ok: true, castle: castle.id };
}

/** Sends an order to the town. An enemy's order never carries free XP. */
function askTown(state, side, order) {
  if (!state.systems.townOrder) return { ok: false, reason: 'not_available' };
  return state.systems.townOrder(state, { ...order, xp: side.isPlayer ? undefined : 0 }, side.id);
}

function found(state, side, order) {
  const { map } = state;
  const { x, z } = order;
  if (side.isPlayer ? state.status !== 'site' : state.status !== 'play') return refuse(state, order, 'not_now');
  if (!onMap(map, x, z)) return refuse(state, order, 'off_map');
  const made = state.systems.townOrder ? askTown(state, side, order) : campHere(state, side, order);
  if (!made.ok) return refuse(state, order, made.reason);
  if (!side.isPlayer) return;
  const castle = state.castles.find((c) => c.id === side.castleId);
  for (const { kind, count, angle } of START_SQUADS) {
    const at = {
      x: x + Math.sin(angle) * (CAMP_RADIUS + START_DIST),
      z: z + Math.cos(angle) * (CAMP_RADIUS + START_DIST),
      h: angle,
    };
    // the nearest ground to that where they can stand; beside the yurt if there is none
    const place = musterPlace(state, castle, KINDS[kind].id, count, at);
    const dry = onMap(map, place.x, place.z) && !map.isWater(place.x, place.z);
    addSquad(state, { side: side.id, kind, count, x: dry ? place.x : x, z: dry ? place.z : z, h: place.h });
  }
  state.status = 'play';
}

function flag(state, side, order) {
  const squad = squadById(state, order.squad);
  if (!squad || squad.side !== side.id) return refuse(state, order, 'not_your_squad');
  if (order.x === null) {
    squad.flag = null;
    squad.order = 'hold';
    return;
  }
  if (!onMap(state.map, order.x, order.z)) return refuse(state, order, 'off_map');
  const how = order.order ?? 'march';
  if (!FLAG_ORDERS.has(how)) return refuse(state, order, 'unknown_order');
  const dx = order.x - squad.x;
  const dz = order.z - squad.z;
  if (dx || dz) squad.h = Math.atan2(dx, dz);
  squad.flag = { x: order.x, z: order.z };
  squad.order = how;
  squad.siegeSince = null;
}

function roomFor(units, count) {
  let free = units.kind.length - units.n;
  for (let i = 0; i < units.n && free < count; i++) if (units.kind[i] === 0) free++;
  return free >= count;
}

/** A side with no castle musters at the map's edge: same unlock list, same price. */
function hireAtEdge(state, side, order) {
  const stats = KINDS[order.kind];
  if (!onMap(state.map, order.x, order.z) || state.map.isWater(order.x, order.z)) return { ok: false, reason: 'off_map' };
  if (!side.unlocked.has(order.kind)) return { ok: false, reason: 'locked' };
  if (side.xp < stats.cost) return { ok: false, reason: 'xp' };
  side.xp -= stats.cost;
  return { ok: true, kind: order.kind, count: stats.squad, x: order.x, z: order.z };
}

function recruit(state, side, order) {
  const stats = Object.hasOwn(KINDS, order.kind ?? '') ? KINDS[order.kind] : null;
  if (!stats?.squad) return refuse(state, order, 'unknown_kind');
  // Both before anyone is charged. The player's ceiling is the town's (`armySize`), which also counts people.
  if (!side.isPlayer && squadsOf(state, side.id) >= armyLimit(state, side.id)) return refuse(state, order, 'army_full');
  if (!roomFor(state.units, stats.squad)) return refuse(state, order, 'field_full');
  const edge = !side.isPlayer && order.x !== undefined;
  const hired = edge ? hireAtEdge(state, side, order) : askTown(state, side, order);
  if (!hired.ok) return refuse(state, order, hired.reason);
  const castle = edge ? null : state.castles.find((c) => c.id === (order.castle ?? side.castleId));
  const { x, z, h } = musterPlace(state, castle, KINDS[hired.kind].id, hired.count, hired);
  const squad = addSquad(state, { side: side.id, kind: hired.kind, count: hired.count, x, z, h });
  emit(state, 'recruited', x, z, { squad: squad.id, side: side.id, kind: hired.kind });
}

function apply(state, order) {
  const type = order?.type;
  if (type !== 'found' && type !== 'flag' && !TOWN_ORDERS.has(type)) return refuse(state, order, 'unknown_order');
  const side = sideOf(state, order);
  if (!side) return refuse(state, order, 'unknown_side');
  if (type === 'found') return found(state, side, order);
  if (state.status !== 'play') return refuse(state, order, 'not_playing');
  if (type === 'flag') return flag(state, side, order);
  if (type === 'recruit') return recruit(state, side, order);
  const done = askTown(state, side, order);
  if (!done.ok) refuse(state, order, done.reason);
}

/** Orders from the page are always the player's, whatever side they name. */
function applyPlayer(state, orders) {
  for (const order of orders) apply(state, order && order.side ? { ...order, side: 0 } : order);
}

function checkLost(state) {
  const castle = state.castles.find((c) => c.id === state.sides[0].castleId);
  if (!castle || castle.keepHp > 0) return;
  state.status = 'lost';
  emit(state, 'lost', castle.x, castle.z);
}

export function step(state, dt = STEP, orders = []) {
  state.events.length = 0;
  if (state.status === 'won' || state.status === 'lost') return state;
  // While choosing ground the world stands still.
  if (state.status === 'site') {
    applyPlayer(state, orders);
    return state;
  }
  state.t += dt;
  applyPlayer(state, orders);
  battleStep(state, dt);
  state.systems.townStep?.(state, dt);
  for (const order of state.systems.directorStep?.(state, dt) ?? []) apply(state, order);
  sweepFallen(state, dt);
  checkLost(state);
  return state;
}

function packSlots(slots, fields) {
  const out = { ...slots };
  for (const [name] of fields) out[name] = Array.from(slots[name].subarray(0, slots.n));
  return out;
}

/** The map and the systems are not saved: both come back from the seed and the code. */
export function save(state) {
  const { map, ...rest } = state;
  const data = { ...rest, units: packSlots(state.units, UNIT_FIELDS), shots: packSlots(state.shots, SHOT_FIELDS) };
  return JSON.stringify(data, (key, value) => (value instanceof Set ? [...value] : value));
}

function need(ok, what) {
  if (!ok) throw new Error(`save is damaged: ${what}`);
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const allObjects = (v) => Array.isArray(v) && v.every(isObject);

function unpackSlots(saved, fields, make, name) {
  need(isObject(saved), name);
  const slots = make();
  const { n } = saved;
  need(Number.isInteger(n) && n >= 0 && n <= slots[fields[0][0]].length, `${name}.n`);
  Object.assign(slots, saved, Object.fromEntries(fields.map(([field]) => [field, slots[field]])));
  for (const [field] of fields) {
    const values = saved[field];
    if (values === undefined && LATE_FIELDS.includes(field)) continue;
    need(Array.isArray(values) && values.length === n && values.every(Number.isFinite), `${name}.${field}`);
    slots[field].set(values);
  }
  return slots;
}

/** Throws a clear Error on anything it cannot read; never returns a partial state. */
export function load(json, { systems } = {}) {
  let data;
  try {
    data = JSON.parse(json);
  } catch (err) {
    throw new Error(`save is damaged: not JSON (${err.message})`);
  }
  need(isObject(data), 'not a game');
  if (data.v !== SAVE_VERSION) throw new Error(`unknown save version ${data.v}; this game reads ${SAVE_VERSION}`);
  need(Number.isInteger(data.seed) && Number.isFinite(data.t), 'seed or time');
  need(STATUSES.has(data.status), 'status');
  need(Number.isInteger(data.rng?.s), 'rng');
  need(Number.isInteger(data.nextId), 'nextId');
  need(allObjects(data.sides) && data.sides.length >= 2 && data.sides.every((s) => Array.isArray(s.unlocked)), 'sides');
  need(allObjects(data.castles) && data.castles.every((c) => allObjects(c.rings)), 'castles');
  need(allObjects(data.squads), 'squads');
  need(Array.isArray(data.events), 'events');
  const units = unpackSlots(data.units, UNIT_FIELDS, makeUnits, 'units');
  need(data.units.kind.every((id) => KIND_BY_ID[id] !== undefined), 'unit kind');
  const shots = unpackSlots(data.shots, SHOT_FIELDS, makeShots, 'shots');

  const rng = makeRng(0);
  rng.s = data.rng.s >>> 0;
  const map = (systems?.makeMap ?? defaultSystems.makeMap)(data.seed);
  const sides = data.sides.map((s) => ({ ...s, unlocked: new Set(s.unlocked) }));
  return warm(attach({ ...data, rng, map, sides, units, shots }, systems));
}
