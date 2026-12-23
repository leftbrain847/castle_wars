// Moving house: pack onto carts, walk there, set up again. Stone stays behind.
// While the caravan is out, the castle keeps one small open ring that follows the heart cart (so everything
// that reads outerRing() still works) and castle.town.away is set.
import { BUILDINGS, MOVE, TOWN } from '../config/town.js';
import { measureGround } from './crowd.js';
import { campRadius, left, setUp, stripStone } from './pack.js';
import { lengthOf, pointAt, route } from './route.js';
import { enemiesInside, goodGate, overlapsCastle, ringOnMap, survey } from './expand.js';
import { castleOf, dist, emit, makeRing, no, ok, outerRing, pay, sideOf } from './util.js';

const at = { x: 0, z: 0 }, ahead = { x: 0, z: 0 }; // scratch

function spotFault(state, castle, x, z) {
  const { map } = state;
  if (state.caravan) return 'caravan_out';
  if (!(castle.keepHp > 0)) return 'fallen';
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 'bad_spot';
  if (!ringOnMap(map, x, z, TOWN.startRing)) return 'off_map';
  if (dist(x, z, castle.x, castle.z) < MOVE.minDistance) return 'too_close';
  if (map.isWater(x, z)) return 'water';
  if (map.slope(x, z) > TOWN.maxSlope) return 'steep';
  if (survey(map, x, z, 0, TOWN.startRing).share < MOVE.minFlat) return 'no_room';
  if (overlapsCastle(state, castle, x, z, TOWN.startRing)) return 'overlap';
  if (enemiesInside(state, castle)) return 'enemies_inside';
  if (sideOf(state, castle).xp < MOVE.cost) return 'xp';
  return null;
}

// { code } if refused, else { path }.
function plan(state, castle, x, z) {
  const code = spotFault(state, castle, x, z);
  if (code) return { code };
  const path = route(state, castle, { x: castle.x, z: castle.z }, { x, z });
  return path ? { path } : { code: 'no_route' };
}

const totalSeconds = (metres) => MOVE.packSec + metres / MOVE.speed + MOVE.unpackSec;

export function moveReport(state, castleId, x, z) {
  const castle = castleOf(state, castleId);
  if (!castle) return { ok: false, why: '', cost: MOVE.cost, back: 0, x, z, seconds: 0 };
  const { code, path } = plan(state, castle, x, z);
  return {
    ok: !code, why: code ? MOVE.why[code] : '', cost: MOVE.cost, back: left(castle), x, z,
    seconds: path ? totalSeconds(lengthOf(path)) : 0,
  };
}

function cart(kind, x, z, h, hp, load) {
  return { kind, x, z, h, hp, hpMax: hp, speed: 0, heart: false, lag: 0, ox: x, oz: z, load };
}

// The heart cart leads; granaries get a cart each and tents share the rest.
function loadCarts(castle, h) {
  const heart = cart('yurt', castle.x, castle.z, h, MOVE.heartCartHp, []);
  heart.heart = true;
  heart.hp *= Math.min(1, castle.keepHp / castle.keepMax);
  const goods = castle.buildings.filter((b) => BUILDINGS[b.kind].portable && !BUILDINGS[b.kind].heart && b.hp > 0);
  const tents = goods.filter((b) => b.kind === 'tent');
  const singles = goods.filter((b) => b.kind !== 'tent');
  const perCart = Math.max(2, Math.ceil(tents.length / Math.max(1, MOVE.maxCarts - 1 - singles.length)));
  const carts = [heart];
  const add = (group) => carts.push(cart(group[0].kind, group[0].x, group[0].z, h, MOVE.cartHp, group.map((b) => b.id)));
  for (const b of singles) add([b]);
  for (let i = 0; i < tents.length; i += perCart) add(tents.slice(i, i + perCart));
  carts.forEach((c, i) => { c.lag = i * MOVE.spacing; });
  return carts;
}

// The camp's ring at the new site: as wide as the people need, or as wide as fits there.
function roomAt(state, castle, x, z) {
  let r = campRadius(castle);
  while (r > TOWN.startRing && (!ringOnMap(state.map, x, z, r) || overlapsCastle(state, castle, x, z, r))) r--;
  return Math.max(r, TOWN.startRing);
}

export function move(state, castle, x, z) {
  const { code, path } = plan(state, castle, x, z);
  if (code) return no(code);
  if (!pay(state, castle, MOVE.cost)) return no('xp');
  pointAt(path, 1, at);
  const h = Math.atan2(at.x - castle.x, at.z - castle.z);
  const len = lengthOf(path);
  state.caravan = {
    castle: castle.id, phase: 'pack', x: castle.x, z: castle.z, h, toX: x, toZ: z, t: 0,
    path, len, carts: loadCarts(castle, h), left: totalSeconds(len), back: left(castle), gate: outerRing(castle).gates[0] ?? 0, ring: roomAt(state, castle, x, z),
  };
  castle.town.away = true;
  for (const p of castle.town.people) p.job = null;
  emit(state, 'packing', castle.x, castle.z, { castle: castle.id });
  return ok({ cost: MOVE.cost });
}

function syncKeep(castle, heart) {
  // Damage may arrive on either: the cart (hurtCaravan) or the castle's keepHp.
  heart.hp = Math.min(heart.hp, (heart.hpMax * Math.max(0, castle.keepHp)) / castle.keepMax);
}

export function hurtCaravan(state, i, damage) {
  const c = state.caravan;
  const hit = c && Number.isInteger(i) ? c.carts[i] : null;
  const castle = hit && castleOf(state, c.castle);
  if (!castle || !(damage > 0)) return;
  if (hit.heart) syncKeep(castle, hit);
  hit.hp = Math.max(0, hit.hp - damage);
  if (hit.heart) castle.keepHp = (castle.keepMax * hit.hp) / hit.hpMax;
  if (hit.hp > 0) return;
  c.carts.splice(i, 1);
  emit(state, 'cart_lost', hit.x, hit.z, { castle: castle.id, kind: hit.kind, heart: hit.heart });
  if (hit.heart) endCaravan(state, castle);
}

function endCaravan(state, castle) {
  state.caravan = null;
  castle.town.away = false;
}

// Stand-in until the battle sim attacks carts itself: remove this and its call then.
function enemiesBite(state, side, dt) {
  const u = state.units;
  for (let i = 0; i < u.n && state.caravan; i++) {
    if (!u.kind[i] || !(u.hp[i] > 0) || u.side[i] === side) continue;
    const { carts } = state.caravan;
    for (let k = 0; k < carts.length; k++) {
      if (dist(carts[k].x, carts[k].z, u.x[i], u.z[i]) > MOVE.biteReach) continue;
      hurtCaravan(state, k, MOVE.biteDps * dt);
      break;
    }
  }
}

// Moves a person towards (x, z); true once there. `busy` is what they do on arrival.
// They stop at the water's edge rather than cut a corner through it.
function stride(map, p, x, z, dt, busy) {
  const d = dist(p.x, p.z, x, z);
  const reach = TOWN.folk.hurry * dt;
  const there = d <= reach;
  if (d > 1e-6) p.h = Math.atan2(x - p.x, z - p.z);
  const nx = there ? x : p.x + ((x - p.x) / d) * reach, nz = there ? z : p.z + ((z - p.z) / d) * reach;
  const held = map.isWater(nx, nz) && !map.isWater(p.x, p.z);
  if (!held) { p.x = nx; p.z = nz; }
  p.speed = held ? 0 : Math.min(d, reach) / dt;
  const act = held ? 'idle' : there && d < 0.01 ? busy : 'walk';
  p.actT = p.act === act ? p.actT + dt : 0;
  p.act = act;
  return there && !held;
}

function crowdTheCarts(map, c, people, dt) {
  for (let j = 0; j < people.length; j++) {
    const cart = c.carts[j % c.carts.length];
    const a = j * 2.4; // spreads them round the cart
    stride(map, people[j], cart.x + Math.sin(a) * 1.8, cart.z + Math.cos(a) * 1.8, dt, 'carry');
  }
}

// Two loose files, one each side, strung out the length of the train.
function walkAlongside(state, c, people, s, dt) {
  const perFile = Math.ceil(people.length / 2);
  const train = Math.max(MOVE.spacing, c.carts[c.carts.length - 1].lag);
  for (let j = 0; j < people.length; j++) {
    const p = people[j];
    const along = s - ((Math.floor(j / 2) + 0.5) * train) / perFile;
    if (along <= 0) { stride(state.map, p, p.x, p.z, dt, 'idle'); continue; } // not their turn to set off
    pointAt(c.path, along + 0.5, ahead);
    pointAt(c.path, along - 0.5, at);
    const h = Math.atan2(ahead.x - at.x, ahead.z - at.z);
    const out = (j % 2 ? 1 : -1) * (MOVE.fileOut + (j % 3) * 0.4);
    pointAt(c.path, along, at);
    const x = at.x + Math.cos(h) * out, z = at.z - Math.sin(h) * out;
    const wet = state.map.isWater(x, z);
    stride(state.map, p, wet ? at.x : x, wet ? at.z : z, dt, 'idle');
  }
}

function turnTo(h, want, most) {
  const off = Math.atan2(Math.sin(want - h), Math.cos(want - h));
  return h + Math.max(-most, Math.min(most, off));
}

// Where a cart is when the leader has gone `s` metres: parked, rolling to the start, or on the road.
function placeCart(c, cart, s, dt) {
  const d = s - cart.lag;
  const start = c.path[0];
  if (d >= 0) pointAt(c.path, d, at);
  else {
    const off = dist(cart.ox, cart.oz, start.x, start.z);
    const f = off > 0 ? Math.max(0, 1 + d / off) : 0;
    at.x = cart.ox + (start.x - cart.ox) * f;
    at.z = cart.oz + (start.z - cart.oz) * f;
  }
  const dx = at.x - cart.x, dz = at.z - cart.z;
  const gone = Math.hypot(dx, dz);
  cart.speed = gone / dt;
  if (gone > 1e-6) cart.h = turnTo(cart.h, Math.atan2(dx, dz), MOVE.turnRate * dt);
  cart.x = at.x;
  cart.z = at.z;
}

// The castle's own spot moves in hops: enemies work out their ground afresh each time it changes.
function anchor(castle, x, z) {
  castle.x = x;
  castle.z = z;
}

function walk(state, castle, c, dt) {
  const s = Math.min(c.len, c.t * MOVE.speed);
  for (const cart of c.carts) placeCart(c, cart, s, dt);
  const lead = c.carts[0];
  c.x = lead.x;
  c.z = lead.z;
  c.h = lead.h;
  if (dist(c.x, c.z, castle.x, castle.z) > MOVE.anchorHop) anchor(castle, c.x, c.z);
  walkAlongside(state, c, castle.town.people, s, dt);
  if (s < c.len) return;
  anchor(castle, c.toX, c.toZ);
  for (const cart of c.carts) cart.speed = 0;
  c.phase = 'unpack';
  c.t = 0;
}

function pack(state, castle, c, dt) {
  crowdTheCarts(state.map, c, castle.town.people, dt);
  if (c.t < MOVE.packSec) return;
  c.back = stripStone(state, castle, c);
  c.phase = 'walk';
  c.t = 0;
}

function unpack(state, castle, c, dt) {
  const people = castle.town.people;
  for (let j = 0; j < people.length; j++) {
    const a = j * 2.4, r = TOWN.startRing * (0.35 + 0.5 * ((j % 5) / 4));
    stride(state.map, people[j], c.toX + Math.sin(a) * r, c.toZ + Math.cos(a) * r, dt, 'carry');
  }
  if (c.t < MOVE.unpackSec) return;
  const r = c.ring ?? TOWN.startRing; // saves from before camps had a size
  castle.rings = [makeRing(r, [goodGate(state.map, castle, r, c.gate)])];
  setUp(state, castle, c);
  endCaravan(state, castle);
  measureGround(state, castle);
  emit(state, 'moved', castle.x, castle.z, { castle: castle.id });
}

const PHASES = { pack, walk, unpack };

export function moveStep(state, dt) {
  const c = state.caravan;
  if (!c || !(dt > 0)) return;
  const castle = castleOf(state, c.castle);
  if (!castle) { state.caravan = null; return; }
  syncKeep(castle, c.carts[0]);
  c.t += dt;
  c.left = Math.max(0, c.left - dt);
  PHASES[c.phase](state, castle, c, dt);
  if (state.caravan) enemiesBite(state, castle.side, dt);
}
