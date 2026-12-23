// The two ends of a move: what stays behind (and pays back XP), and setting the carts' loads down again.
import { BUILDINGS, CROWD, MOVE, TOWN, WALLS, WALL_ORDER, WORKS } from '../config/town.js';
import { measureGround } from './crowd.js';
import { around, buildable, dist, makeRing, nextId, outerRing, ringLength, segmentDist, sideOf } from './util.js';

const standing = (b) => b.hp > 0 || b.done < 1;
const priceOf = (b) => b.paid ?? BUILDINGS[b.kind].cost; // tents pitched for nothing pay nothing back
const paid = (b) => priceOf(b) * b.done;

// XP sunk into a wall up to `level`: every level was bought in turn.
function wallCost(level, r) {
  let perM = 0;
  for (let i = 1; i <= WALL_ORDER.indexOf(level); i++) perM += WALLS[WALL_ORDER[i]].costPerM;
  return perM * ringLength(r);
}

// Moat, crocs, great castle and walls going up, finished or part done.
function worksCost(castle) {
  const { work, great } = castle.town;
  const doing = (kind) => work.find((w) => w.kind === kind)?.done || 0;
  const moat = (r, done) => WORKS.moat.costPerM * ringLength(r) * done;
  let total = 0;
  for (const ring of castle.rings) total += wallCost(ring.wall, ring.r) + (ring.moat ? moat(ring.r, 1) : 0);
  for (const w of work) {
    if (w.kind === 'wall') total += WALLS[w.to].costPerM * ringLength(castle.rings[w.ring].r) * w.done;
  }
  total += moat(outerRing(castle).r, Math.max(Number(castle.moat), doing('moat')));
  total += WORKS.crocs.cost * (castle.crocs / WORKS.crocs.adds + doing('crocs'));
  total += WORKS.great_castle.cost * Math.max(great, doing('great_castle'));
  return total;
}

/** XP handed back for everything that cannot be carried off. */
export function left(castle) {
  let total = worksCost(castle);
  for (const b of castle.buildings) if (!BUILDINGS[b.kind].portable && standing(b)) total += paid(b);
  return Math.round(MOVE.refund * total);
}

const copyRing = (ring) => ({ ...ring, gates: [...ring.gates], segs: [...ring.segs] });

function remember(castle) {
  const rings = castle.rings.filter((ring) => ring.wall !== 'none' || ring.moat).map(copyRing);
  const buildings = castle.buildings.filter((b) => !BUILDINGS[b.kind].portable && standing(b)).map((b) => ({ ...b }));
  if (!rings.length && !buildings.length) return;
  castle.town.ruins.push({ x: castle.x, z: castle.z, rings, buildings });
  if (castle.town.ruins.length > MOVE.ruinsKept) castle.town.ruins.shift();
}

const load = (b) => ({
  kind: b.kind, done: b.done, share: b.hp / BUILDINGS[b.kind].hp, paid: priceOf(b), ...(b.site && { site: true }),
});

// Turns each cart's list of building ids into what is really on it now.
function fillCarts(castle, c) {
  const byId = new Map(castle.buildings.map((b) => [b.id, b]));
  const listed = new Set(c.carts.flatMap((cart) => cart.load));
  for (const cart of c.carts) cart.load = cart.load.map((id) => byId.get(id)).filter((b) => b && standing(b)).map(load);
  c.carts = c.carts.filter((cart) => cart.heart || cart.load.length);
  return listed;
}

/** End of packing: loads the carts, strips the site and pays the refund. Returns the XP paid. */
export function stripStone(state, castle, c) {
  let back = left(castle);
  const listed = fillCarts(castle, c);
  // Anything portable put up after the carts were counted is left too, and paid for.
  for (const b of castle.buildings) {
    const spec = BUILDINGS[b.kind];
    if (spec.portable && !spec.heart && !listed.has(b.id)) back += Math.round(paid(b));
  }
  remember(castle);
  sideOf(state, castle).xp += back;
  const share = Math.max(0, castle.keepHp) / castle.keepMax;
  castle.keepMax = BUILDINGS.yurt.hp;
  castle.keepHp = castle.keepMax * share;
  castle.buildings = [];
  castle.rings = [makeRing(MOVE.caravanRing, [c.h])];
  castle.moat = 0;
  castle.crocs = 0;
  castle.stage = 'yurt';
  castle.town.work = [];
  castle.town.great = 0;
  measureGround(state, castle);
  return back;
}

function fits(map, placed, x, z, r) {
  if (placed.some((b) => dist(x, z, b.x, b.z) < r + BUILDINGS[b.kind].r + TOWN.gap)) return false;
  if (!buildable(map, x, z)) return false;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    if (!buildable(map, x + Math.sin(a) * r, z + Math.cos(a) * r)) return false;
  }
  return true;
}

// The free spot nearest the heart, or null. `from` remembers, for each size, how far out the ground is already full.
function spotFor(map, castle, r, from) {
  const ring = outerRing(castle);
  const reach = ring.r - TOWN.wallGap - r;
  const gate = around(castle, ring.gates[0] ?? 0, ring.r);
  for (let d = from.get(r) ?? BUILDINGS.yurt.r + r + TOWN.gap; d <= reach; d += 0.5) {
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const x = castle.x + Math.sin(a) * d, z = castle.z + Math.cos(a) * d;
      if (segmentDist(x, z, castle, gate) < r + TOWN.lane / 2 || !fits(map, castle.buildings, x, z, r)) continue;
      from.set(r, d);
      return { x, z };
    }
  }
  from.set(r, Infinity);
  return null;
}

function raise(state, castle, kind, x, z, done, hp, more) {
  const ry = Math.atan2(castle.x - x, castle.z - z);
  castle.buildings.push({ id: nextId(castle), kind, x, z, ry, done, hp, at: state.t, ...more });
}

/** How wide a ring the new site needs so that everyone who came along has ground to live on. */
export function campRadius(castle) {
  const wide = Math.sqrt((MOVE.campGround + MOVE.campPerPerson * castle.town.people.length) / Math.PI);
  return Math.round(Math.min(Math.max(TOWN.startRing, outerRing(castle).r), Math.max(TOWN.startRing, wide)));
}

// Houses stay behind, so those left without a bed get tents. A few can squeeze in.
function pitchTents(state, castle, full) {
  const { r, hp, homes } = BUILDINGS.tent;
  let beds = 0;
  for (const b of castle.buildings) beds += BUILDINGS[b.kind].homes;
  for (; beds + CROWD.overLeast < castle.town.people.length; beds += homes) {
    const spot = spotFor(state.map, castle, r, full);
    if (!spot) return;
    raise(state, castle, 'tent', spot.x, spot.z, 1, hp, { paid: 0 });
  }
}

/** Sets the yurt and every load down round it. What will not fit pays its cost back. */
export function setUp(state, castle, c) {
  const [heart, ...carts] = c.carts;
  castle.keepMax = BUILDINGS.yurt.hp;
  castle.keepHp = (castle.keepMax * heart.hp) / heart.hpMax;
  raise(state, castle, 'yurt', castle.x, castle.z, 1, castle.keepHp);
  castle.buildings[0].ry = c.gate;
  const goods = carts.flatMap((cart) => cart.load.map((l) => ({ ...l, share: l.share * (cart.hp / cart.hpMax) })));
  goods.sort((a, b) => BUILDINGS[b.kind].r - BUILDINGS[a.kind].r);
  const full = new Map();
  for (const g of goods) {
    const spec = BUILDINGS[g.kind];
    const spot = spotFor(state.map, castle, spec.r, full);
    if (!spot) { sideOf(state, castle).xp += Math.round(g.paid * g.done); continue; }
    const hp = Math.max(g.done >= 1 ? 1 : 0, spec.hp * g.share);
    raise(state, castle, g.kind, spot.x, spot.z, g.done, hp, { paid: g.paid, ...(g.site && { site: true }) });
  }
  pitchTents(state, castle, full);
}
