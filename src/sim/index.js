// The sim's front door: newGame, step, save, load.
import {
  STEP, SAVE_VERSION, CAMP_RADIUS, FOUND_MAX_SLOPE, START_DIST, START_SQUADS, KIND_BY_ID,
} from '../config/battle.js';
import { systems as defaultSystems } from './systems.js';
import { battleStep } from './battle.js';
import { makeRng } from './rng.js';
import {
  createState, emit, addCastle, addSquad, squadById, sweepFallen, makeUnits, makeShots, UNIT_FIELDS, SHOT_FIELDS,
} from './state.js';

const TOWN_ORDERS = new Set(['build', 'recruit', 'expand', 'move', 'solve']);
const STATUSES = new Set(['site', 'play', 'won', 'lost']);

// Kept off the enumerable keys so it is never saved.
function attach(state, systems) {
  Object.defineProperty(state, 'systems', { value: { ...defaultSystems, ...systems }, enumerable: false });
  return state;
}

export function newGame({ seed = 1, color, systems } = {}) {
  const map = (systems?.makeMap ?? defaultSystems.makeMap)(seed >>> 0);
  return attach(createState({ seed: seed >>> 0, color, map }), systems);
}

function refuse(state, order, why) {
  const x = Number.isFinite(order?.x) ? order.x : 0;
  const z = Number.isFinite(order?.z) ? order.z : 0;
  emit(state, 'refused', x, z, { order, why });
}

const onMap = (map, x, z) => Number.isFinite(x) && Number.isFinite(z) && map.inside?.(x, z) !== false;

function found(state, order) {
  const { map } = state;
  const { x, z } = order;
  if (state.status !== 'site') return refuse(state, order, 'already_founded');
  if (!onMap(map, x, z)) return refuse(state, order, 'off_map');
  if (map.isWater(x, z)) return refuse(state, order, 'water');
  if (map.slope(x, z) > FOUND_MAX_SLOPE) return refuse(state, order, 'slope');
  const player = state.sides[0];
  const castle = addCastle(state, { side: player.id, x, z });
  player.castleId = castle.id;
  for (const { kind, count, angle } of START_SQUADS) {
    let sx = x + Math.sin(angle) * (CAMP_RADIUS + START_DIST);
    let sz = z + Math.cos(angle) * (CAMP_RADIUS + START_DIST);
    if (!onMap(map, sx, sz) || map.isWater(sx, sz)) [sx, sz] = [x, z];
    addSquad(state, { side: player.id, kind, count, x: sx, z: sz, h: angle });
  }
  state.status = 'play';
  emit(state, 'found', x, z, { castle: castle.id });
  state.systems.found?.(state, castle);
}

function flag(state, order) {
  const squad = squadById(state, order.squad);
  if (!squad || squad.side !== state.sides[0].id) return refuse(state, order, 'not_your_squad');
  if (order.x === null) {
    squad.flag = null;
    squad.order = 'hold';
    return;
  }
  if (!onMap(state.map, order.x, order.z)) return refuse(state, order, 'off_map');
  const dx = order.x - squad.x;
  const dz = order.z - squad.z;
  if (dx || dz) squad.h = Math.atan2(dx, dz);
  squad.flag = { x: order.x, z: order.z };
  squad.order = 'march';
}

function apply(state, order) {
  const type = order?.type;
  if (type === 'found') return found(state, order);
  if (type !== 'flag' && !TOWN_ORDERS.has(type)) return refuse(state, order, 'unknown_order');
  if (state.status !== 'play') return refuse(state, order, 'not_playing');
  if (type === 'flag') return flag(state, order);
  if (!state.systems.townOrder) return refuse(state, order, 'not_available');
  state.systems.townOrder(state, order);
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
    for (const order of orders) apply(state, order);
    return state;
  }
  state.t += dt;
  for (const order of orders) apply(state, order);
  battleStep(state, dt);
  state.systems.townStep?.(state, dt);
  state.systems.directorStep?.(state, dt);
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
  need(allObjects(data.castles) && data.castles.every((c) => allObjects(c.rings) && c.rings.every((r) => Array.isArray(r.segs))), 'castles');
  need(allObjects(data.squads), 'squads');
  need(Array.isArray(data.events), 'events');
  const units = unpackSlots(data.units, UNIT_FIELDS, makeUnits, 'units');
  need(data.units.kind.every((id) => KIND_BY_ID[id] !== undefined), 'unit kind');
  const shots = unpackSlots(data.shots, SHOT_FIELDS, makeShots, 'shots');

  const rng = makeRng(0);
  rng.s = data.rng.s >>> 0;
  const map = (systems?.makeMap ?? defaultSystems.makeMap)(data.seed);
  const sides = data.sides.map((s) => ({ ...s, unlocked: new Set(s.unlocked) }));
  return attach({ ...data, rng, map, sides, units, shots }, systems);
}
