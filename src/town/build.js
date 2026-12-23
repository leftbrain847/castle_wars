// The build list, the orders that start and stop a job, and what happens when one is done.
import { BUILDINGS, TOWN, WALLS, WALL_ORDER, WORKS } from '../config/town.js';
import { canPlace, freeGate, suggestSpot } from './place.js';
import { recruitOptions } from './recruit.js';
import {
  TAU, around, castleOf, countOf, emit, heartOf, makeRing, missing, nextId, no, ok, outerRing, pay,
  ringLength, sideOf, stageOf,
} from './util.js';

export { canPlace, suggestSpot };

const tableOf = (kind) => [BUILDINGS, WALLS, WORKS].find((t) => kind !== 'none' && Object.hasOwn(t, kind)) || null;
const pending = (castle, kind, ring) => castle.town.work.some((w) => w.kind === kind && (ring === undefined || w.ring === ring));
const nextWall = (ring) => WALL_ORDER[WALL_ORDER.indexOf(ring.wall) + 1];
const replaced = (castle, kind) => castle.buildings.some((b) => BUILDINGS[b.kind]?.replaces === kind);

export function costOf(castle, kind, ringIndex = castle.rings.length - 1) {
  const def = tableOf(kind)[kind];
  if (def.costPerM === undefined) return def.cost;
  const ring = tableOf(kind) === WALLS ? castle.rings[ringIndex] : outerRing(castle);
  return Math.round(def.costPerM * ringLength(ring.r));
}

export function waterNear(map, castle, within = WORKS.moat.waterWithin) {
  const r = outerRing(castle).r;
  for (let k = 0; k < 48; k++) {
    for (let d = 0; d <= within; d += 3) {
      const p = around(castle, k * TAU / 48, r + d);
      if (map.isWater(p.x, p.z)) return true;
    }
  }
  return false;
}

// Why this kind can't be started at all, as a reason code; null when only XP and a spot are left to check.
function fault(state, castle, kind, ringIndex) {
  if (castle.town.away) return 'moving';
  const table = tableOf(kind);
  const def = table[kind];
  if (table === WALLS) {
    const ring = castle.rings[ringIndex];
    // An inner ring that never got a wall is open ground now, and may be built over.
    if (!ring || (ring.wall === 'none' && ringIndex < castle.rings.length - 1)) return 'bad_ring';
    if (WALL_ORDER.indexOf(kind) <= WALL_ORDER.indexOf(ring.wall)) return 'at_max';
    if (pending(castle, 'wall', ringIndex)) return 'busy';
    if (kind !== nextWall(ring)) return 'not_next';
  } else if (table === WORKS) {
    if (kind === 'moat' && castle.moat >= 1) return 'at_max';
    if (kind === 'great_castle' && castle.town.great >= 1) return 'at_max';
    if (kind === 'crocs' && castle.crocs >= def.max) return 'at_max';
    if (pending(castle, kind)) return 'busy';
  } else if (countOf(castle, kind) >= def.max || replaced(castle, kind)) return 'at_max';
  const need = missing(castle, def.needs);
  if (need) return `needs_${need.replace('stage:', '')}`;
  if (kind === 'moat' && !waterNear(state.map, castle)) return 'no_water';
  if (def.spot === 'gate' && !freeGate(castle)) return 'no_gate';
  return null;
}

const whyWords = (code, def) => TOWN.why[code]
  ?? (code.startsWith('needs_') ? `Needs ${TOWN.needWords[def.needs.find((n) => n.endsWith(code.slice(6)))]}` : '');

function row(state, castle, kind, group) {
  const def = tableOf(kind)[kind];
  const cost = costOf(castle, kind);
  const code = fault(state, castle, kind, castle.rings.length - 1)
    ?? (sideOf(state, castle).xp < cost ? 'xp' : null);
  return { kind, name: def.name, what: def.what, cost, group, ok: !code, why: code ? whyWords(code, def) : '' };
}

export function buildOptions(state, sideId = 0) {
  const castle = castleOf(state, state.sides.find((s) => s.id === sideId)?.castleId);
  if (!castle) return [];
  const rows = [];
  for (const [kind, def] of Object.entries(BUILDINGS)) {
    if (countOf(castle, kind) >= def.max || replaced(castle, kind)) continue;
    rows.push(row(state, castle, kind, def.spot === 'inside' ? 'town' : 'walls'));
  }
  const wall = nextWall(outerRing(castle));
  if (wall) rows.push(row(state, castle, wall, 'walls'));
  if (!(castle.moat >= 1)) rows.push(row(state, castle, 'moat', 'walls'));
  if (castle.crocs < WORKS.crocs.max) rows.push(row(state, castle, 'crocs', 'walls'));
  if (!(castle.town.great >= 1)) rows.push(row(state, castle, 'great_castle', 'walls'));
  return rows.concat(recruitOptions(state, castle));
}

function findSpot(state, castle, order) {
  const given = Number.isFinite(order.x) && Number.isFinite(order.z);
  if (given && order.placed !== false) return canPlace(state, castle, order.kind, order.x, order.z);
  const spot = suggestSpot(state, castle, order.kind, given ? order : undefined);
  return spot ? ok(spot) : no('no_room');
}

export function build(state, castle, order) {
  const { kind } = order;
  const table = typeof kind === 'string' ? tableOf(kind) : null;
  if (!table) return no('unknown_kind');
  const ringIndex = table === WALLS ? order.ring ?? castle.rings.length - 1 : castle.rings.length - 1;
  if (!Number.isInteger(ringIndex)) return no('bad_ring');
  const code = fault(state, castle, kind, ringIndex);
  if (code) return no(code);
  const spot = table === BUILDINGS ? findSpot(state, castle, order) : null;
  if (spot && !spot.ok) return spot;
  const paid = costOf(castle, kind, ringIndex);
  if (!pay(state, castle, paid)) return no('xp');
  if (!spot) {
    const job = { kind, done: 0, paid, at: state.t };
    if (table === WALLS) Object.assign(job, { kind: 'wall', ring: ringIndex, to: kind });
    castle.town.work.push(job);
    return ok({ cost: paid });
  }
  const b = {
    id: nextId(castle), kind, x: spot.x, z: spot.z, ry: spot.ry, done: 0, hp: BUILDINGS[kind].hp,
    site: true, paid, at: state.t,
  };
  castle.buildings.push(b);
  return ok({ id: b.id, x: b.x, z: b.z, cost: paid });
}

export function cancel(state, castle, order) {
  const byWork = Number.isInteger(order.work);
  const list = byWork ? castle.town.work : castle.buildings;
  const i = byWork ? order.work : list.findIndex((b) => b.id === order.id);
  const job = list[i];
  if (!job) return no('no_job');
  if (job.done >= 1) return no('finished');
  list.splice(i, 1);
  const back = Math.round(job.paid * TOWN.refundOnCancel);
  sideOf(state, castle).xp += back;
  return ok({ back });
}

const told = (state, castle, kind, x = castle.x, z = castle.z) => emit(state, 'built', x, z, { castle: castle.id, kind });

// The heart moves into the new building and keeps the same share of its health.
function takeOver(castle, b) {
  const def = BUILDINGS[b.kind];
  const old = castle.buildings.findIndex((o) => o.kind === def.replaces);
  if (old >= 0) castle.buildings.splice(old, 1);
  const share = Math.min(1, castle.keepHp / castle.keepMax);
  castle.keepMax = def.hp;
  castle.keepHp = def.hp * share;
  b.hp = castle.keepHp;
  delete b.seen;
}

function finishBuildings(state, castle) {
  for (const b of castle.buildings) {
    if (!b.site || b.done < 1) continue;
    delete b.site;
    if (BUILDINGS[b.kind].replaces) takeOver(castle, b);
    told(state, castle, b.kind, b.x, b.z);
  }
}

function finishWork(state, castle) {
  const { work } = castle.town;
  for (let i = work.length - 1; i >= 0; i--) {
    const job = work[i];
    if (job.done < 1) continue;
    work.splice(i, 1);
    if (job.kind === 'wall') {
      const ring = castle.rings[job.ring];
      Object.assign(ring, makeRing(ring.r, ring.gates, job.to));
      delete ring.seen;
    } else if (job.kind === 'moat') castle.moat = 1;
    else if (job.kind === 'crocs') castle.crocs = Math.min(WORKS.crocs.max, castle.crocs + WORKS.crocs.adds);
    else castle.town.great = 1;
    told(state, castle, job.kind === 'wall' ? job.to : job.kind);
  }
}

// Remembers each thing's health so repairs can wait for the knocking to stop.
function noteDamage(state, castle, thing) {
  if (thing.hp < thing.seen) castle.town.knockedAt = state.t;
  thing.seen = thing.hp;
}

export function refreshCastle(state, castle) {
  finishBuildings(state, castle);
  finishWork(state, castle);
  const heart = heartOf(castle);
  if (heart) heart.hp = castle.keepHp;
  for (let i = castle.buildings.length - 1; i >= 0; i--) {
    const b = castle.buildings[i];
    noteDamage(state, castle, b);
    if (b.hp > 0 || b === heart) continue;
    castle.buildings.splice(i, 1);
    emit(state, 'razed', b.x, b.z, { castle: castle.id, kind: b.kind });
  }
  for (const ring of castle.rings) noteDamage(state, castle, ring);
  castle.stage = stageOf(castle);
}

