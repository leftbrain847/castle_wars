// Squads and flags: formation places, the anchor's march, and when a squad is fighting.
import { HOME_GUARD, MOVE, SQUAD, WALL, ARCHERY, SIEGE, PATHS_PER_STEP, KIND_BY_ID } from '../config/battle.js';
import { ACT, squadById, isAlive } from './state.js';
import { ctx, isEnemy } from './ctx.js';
import { enemyCastleAt } from './walls.js';
import { halt } from './move.js';
import { rangeBonus } from './targeting.js';
import { garrisons } from './garrison.js';

/** Plants a squad's flag. Broken squads do not listen. */
export function setFlag(state, squadId, x, z, order = 'march') {
  const squad = squadById(state, squadId);
  if (!squad || squad.broken || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  squad.flag = { x, z };
  squad.order = order;
  squad.goal = null;
  return true;
}

const ranksOf = (kind) => SQUAD.ranksByKind[KIND_BY_ID[kind].name] ?? SQUAD.ranks;
const spacingOf = (kind) => KIND_BY_ID[kind].spacing * (SQUAD.loose[KIND_BY_ID[kind].name] ?? 1);

const place = { row: 0, col: 0, wide: 1, rows: 1 };

/** Rank and file of slot number `slot` in a squad of `n`; rank 0 is the front. */
function rankFile(kind, n, slot) {
  const ranks = ranksOf(kind);
  if (ranks === 0) { // wedge: 1, 2, 3 ...
    let row = 0;
    let first = 0;
    while (slot >= first + row + 1) { first += row + 1; row++; }
    let rows = row;
    for (let used = first + row + 1; used < n; used += rows + 1) rows++;
    place.row = row;
    place.col = slot - first;
    place.wide = Math.min(row + 1, n - first);
    place.rows = rows + 1;
    return place;
  }
  const rows = Math.min(ranks, n);
  const wide = Math.ceil(n / rows);
  place.row = Math.floor(slot / wide);
  place.col = slot % wide;
  place.rows = Math.ceil(n / wide);
  place.wide = Math.min(wide, n - place.row * wide);
  return place;
}

/** World offset of a slot from the squad's anchor, facing `h`. */
export function slotOffset(kind, n, slot, h, out) {
  const p = rankFile(kind, n, slot);
  const gap = spacingOf(kind);
  const across = (p.col - (p.wide - 1) / 2) * gap;
  const back = (p.row - (p.rows - 1) / 2) * gap;
  const sin = Math.sin(h);
  const cos = Math.cos(h);
  out.x = -cos * across - sin * back;
  out.z = sin * across - cos * back;
  return out;
}

const members = [];
const byDepth = [];
const bySide = [];

/**
 * Deals the places afresh without anyone crossing: the units furthest forward take the front rank,
 * and each rank keeps its left to right order.
 */
function deal(state, squad) {
  const u = state.units;
  members.length = 0;
  for (let i = 0; i < u.n; i++) if (u.squad[i] === squad.id && isAlive(u, i)) members.push(i);
  const sin = Math.sin(squad.h);
  const cos = Math.cos(squad.h);
  for (const i of members) {
    byDepth[i] = u.x[i] * sin + u.z[i] * cos;
    bySide[i] = -u.x[i] * cos + u.z[i] * sin;
  }
  members.sort((a, b) => byDepth[b] - byDepth[a] || a - b);
  const n = members.length;
  for (let from = 0; from < n;) {
    const { wide } = rankFile(squad.kind, n, from);
    const rank = members.slice(from, from + wide).sort((a, b) => bySide[a] - bySide[b] || a - b);
    for (let k = 0; k < rank.length; k++) u.slot[rank[k]] = from + k;
    from += wide;
  }
  squad.dealt = n;
}

/** Only friendly rings are the path finder's business; enemy walls are walls.js's. */
function friendlyRings(state, side) {
  const blocks = [];
  for (const c of state.castles) {
    if (isEnemy(state, side, c.side)) continue;
    for (const ring of c.rings) {
      if (ring.wall === 'none') continue;
      blocks.push({ x: c.x, z: c.z, r: ring.r, gates: ring.gates, gateWidth: WALL.gateHalf * 2, thick: WALL.thick });
    }
  }
  return blocks;
}

/** Changes when a friendly wall goes up or down, so paths are planned again. */
function wallKey(state, side) {
  let key = 0;
  for (let c = 0; c < state.castles.length; c++) {
    const castle = state.castles[c];
    if (isEnemy(state, side, castle.side)) continue;
    for (let n = 0; n < castle.rings.length; n++) if (castle.rings[n].wall !== 'none') key += castle.rings[n].r;
  }
  return key;
}

function plan(state, squad, info) {
  const { flag } = squad;
  const from = { x: info.cx, z: info.cz };
  squad.x = from.x;
  squad.z = from.z;
  const find = state.systems.findPath;
  squad.askedAt = null;
  const path = find ? find(state.map, from, flag, friendlyRings(state, squad.side)) : null;
  squad.path = (path?.length ? path : [flag]).map((p) => ({ x: p.x, z: p.z }));
  squad.leg = 0;
  squad.goal = { x: flag.x, z: flag.z };
  squad.walls = wallKey(state, squad.side);
  squad.settled = false;
  squad.wait = 0;
  squad.stuck = 0;
  squad.closest = SQUAD.far;
  const next = squad.path.find((p) => p.x !== from.x || p.z !== from.z);
  if (next) squad.h = Math.atan2(next.x - from.x, next.z - from.z);
  deal(state, squad);
}

const stale = (state, squad) => !squad.goal || squad.goal.x !== squad.flag.x || squad.goal.z !== squad.flag.z
  || squad.walls !== wallKey(state, squad.side)
  || (state.systems.findPath !== null && squad.stuck > SQUAD.stuckS); // only a path finder can do better

/** Marching is a walk; an attack on a castle goes in at a jog. */
export function paceOf(squad) {
  const { speed, run } = KIND_BY_ID[squad.kind];
  return squad.order === 'attack' && squad.siege !== null && squad.siege !== undefined ? Math.max(speed, run * SQUAD.jog) : speed;
}

function advance(squad, dt) {
  let stride = paceOf(squad) * dt;
  while (squad.path && squad.leg < squad.path.length) {
    const p = squad.path[squad.leg];
    const dx = p.x - squad.x;
    const dz = p.z - squad.z;
    const dist = Math.hypot(dx, dz);
    if (dist > stride) {
      squad.x += (dx / dist) * stride;
      squad.z += (dz / dist) * stride;
      squad.h = Math.atan2(dx, dz);
      return;
    }
    squad.x = p.x;
    squad.z = p.z;
    stride -= dist;
    squad.leg++;
  }
}

const atEnd = (squad) => !squad.path || squad.leg >= squad.path.length;

export function engageOf(kind) {
  return SQUAD.engageByKind[KIND_BY_ID[kind].name] ?? SQUAD.engage;
}

/** A squad with no flag guards its castle: it goes for any enemy near the walls, whichever side they come from. */
function guards(state, squad, foe, slack) {
  for (let c = 0; c < state.castles.length; c++) {
    const castle = state.castles[c];
    if (castle.side !== squad.side || castle.keepHp <= 0 || !castle.rings.length) continue;
    const { r } = castle.rings[castle.rings.length - 1];
    if (Math.hypot(squad.x - castle.x, squad.z - castle.z) > r + HOME_GUARD.near) continue;
    if (Math.hypot(foe.cx - castle.x, foe.cz - castle.z) - foe.rad <= r + HOME_GUARD.out + slack) return true;
  }
  return false;
}

const busy = [];
const near = [];
const blows = [];

/** Which squads have someone moving, striking or being struck, and how many are near their marker? */
function lookOver(state) {
  const u = state.units;
  for (let k = 0; k < state.squads.length; k++) { busy[k] = false; near[k] = 0; blows[k] = false; }
  for (let i = 0; i < u.n; i++) {
    const k = ctx.squadOf[i];
    if (k < 0 || u.hp[i] <= 0) continue;
    if (u.speed[i] > 0 || u.act[i] !== ACT.idle) busy[k] = true;
    const act = u.act[i];
    if (act !== ACT.idle && act !== ACT.walk && act !== ACT.run) blows[k] = true;
    const squad = state.squads[k];
    if (Math.hypot(u.x[i] - squad.x, u.z[i] - squad.z) <= SQUAD.lead) near[k]++;
  }
}

/** Running on the spot: for `stallS` seconds nobody has struck, shot or been hit, nor come nearer to the enemy. */
function noNearer(state, squad, info, k, dt) {
  const foe = info.foe < 0 ? null : state.squads[info.foe].id;
  const { cx, cz } = info.foe < 0 ? info : ctx.info[info.foe];
  const away = Math.hypot(cx - info.cx, cz - info.cz);
  if (blows[k] || squad.stallFoe !== foe || away < squad.stallAt - SQUAD.progress) {
    squad.stallFoe = foe;
    squad.stallAt = away;
    squad.stallS = 0;
    return false;
  }
  squad.stallS = (squad.stallS ?? 0) + dt;
  return squad.stallS >= SQUAD.stallS;
}

/** A fight nobody can get at is no fight: after a few idle seconds the squad goes on with its orders for a while. */
function outOfReach(state, squad, info, k, dt) {
  if (squad.order === 'hold') return false; // it stands where it should already
  squad.idleS = squad.engaged && !busy[k] ? (squad.idleS ?? 0) + dt : 0;
  const stalled = squad.engaged && noNearer(state, squad, info, k, dt);
  if (squad.idleS >= SQUAD.futileS || stalled) {
    squad.idleS = 0;
    squad.stallS = 0;
    squad.awayTill = state.t + SQUAD.turnAwayS;
  }
  // someone is getting at them after all: fight
  return state.t < (squad.awayTill ?? 0) && state.t - (squad.lostAt ?? -Infinity) > SQUAD.hurtS;
}

/** Could men walk straight from here to there, without a cliff or water between? */
function openGround(map, ax, az, bx, bz) {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.ceil(dist / SQUAD.lookStep);
  for (let i = 1; i < steps; i++) {
    const x = ax + ((bx - ax) * i) / steps;
    const z = az + ((bz - az) * i) / steps;
    if (map.isWater(x, z) || map.slope(x, z) > MOVE.cliff) return false;
  }
  return true;
}

/**
 * Those who fight hand to hand break off only for an enemy they can walk to. With a cliff between, they keep to
 * their path and come round by the ramp; without this they stand below and are shot. Looked at twice a second.
 */
function canGetAt(state, squad, info) {
  if (KIND_BY_ID[squad.kind].range || info.gap <= SQUAD.touching) return true;
  const foe = state.squads[info.foe].id;
  if (squad.lookFoe !== foe || !(state.t < squad.lookAt)) {
    const { cx, cz } = ctx.info[info.foe];
    squad.lookFoe = foe;
    squad.lookAt = state.t + SQUAD.lookS;
    squad.open = openGround(state.map, info.cx, info.cz, cx, cz);
  }
  return squad.open;
}

/**
 * May a besieging squad leave its path and go straight for the walls, or for the keep where there are none?
 * Yes once the ground up to them is open, or the path has brought it there.
 */
function mayStorm(state, squad, info) {
  const castle = state.castles.find((c) => c.id === squad.siege);
  if (!castle || !squad.flag || atEnd(squad)) return true;
  let wall = 0;
  for (const ring of castle.rings) if (ring.wall !== 'none' && ring.r > wall) wall = ring.r;
  const dx = info.cx - castle.x;
  const dz = info.cz - castle.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= wall + SQUAD.atWall) return true;
  if (!(state.t < squad.stormAt)) {
    squad.stormAt = state.t + SQUAD.lookS;
    squad.clear = openGround(state.map, info.cx, info.cz, castle.x + (dx / dist) * wall, castle.z + (dz / dist) * wall);
  }
  return squad.clear;
}

function isEngaged(state, squad, info) {
  const kind = KIND_BY_ID[squad.kind];
  if (squad.broken || squad.order === 'fall_back' || info.foe < 0 || kind.reach <= 0) return false;
  const slack = squad.engaged ? SQUAD.chaseSlack : 0;
  if (squad.order === 'attack') return info.gap <= Math.max(kind.sight, engageOf(squad.kind)) + slack;
  if (squad.order === 'march') return info.gap <= engageOf(squad.kind) + slack;
  const foe = ctx.info[info.foe];
  if (!squad.flag && guards(state, squad, foe, slack)) return true;
  const post = squad.flag ?? squad;
  const reach = kind.range ? kind.range.max + rangeBonus(ARCHERY.rangeHeightMax) : SQUAD.leash;
  return Math.hypot(foe.cx - post.x, foe.cz - post.z) - foe.rad <= reach + slack;
}

/** Nothing left to fight: fall in where they stand. */
function reform(squad, info) {
  squad.order = 'hold';
  squad.flag = null;
  squad.goal = null;
  squad.marching = false;
  squad.x = info.cx;
  squad.z = info.cz;
  squad.settled = false;
  squad.dealt = -1;
  squad.wait = 0;
}

/** Is the flag planted on an enemy castle whose keep is already down? */
function overFallen(state, squad) {
  const { flag } = squad;
  for (let c = 0; c < state.castles.length; c++) {
    const castle = state.castles[c];
    if (castle.keepHp > 0 || !isEnemy(state, squad.side, castle.side)) continue;
    for (let n = 0; n < castle.rings.length; n++) {
      if (Math.hypot(flag.x - castle.x, flag.z - castle.z) <= castle.rings[n].r) return true;
    }
  }
  return false;
}

/** Where an attacking squad goes when it has no enemy in front of it. */
function hunt(state, squad, info) {
  let best = null;
  let bestD = Infinity;
  for (let c = 0; c < state.castles.length; c++) {
    const castle = state.castles[c];
    if (!isEnemy(state, squad.side, castle.side) || castle.keepHp <= 0) continue;
    const d = Math.hypot(castle.x - info.cx, castle.z - info.cz);
    if (d < bestD) { bestD = d; best = castle; }
  }
  if (best) { squad.siege = best.id; return; }
  if (info.foe < 0) return reform(squad, info);
  const foe = ctx.info[info.foe];
  setFlag(state, squad.id, foe.cx, foe.cz, 'attack');
}

// Squads waiting for a path carry `askedAt` (saved), so the longest waiting goes first after a load too.
const granted = [];
let spare = 0;

/** Hands this step's paths to those who have waited longest; ties go by the order of the squads. */
function grantPaths(state) {
  const { squads } = state;
  granted.length = 0;
  while (granted.length < PATHS_PER_STEP) {
    let best = null;
    for (let k = 0; k < squads.length; k++) {
      const s = squads[k];
      if (s.askedAt === null || s.askedAt === undefined || granted.includes(s)) continue;
      if (!best || s.askedAt < best.askedAt) best = s;
    }
    if (!best) break;
    granted.push(best);
  }
  spare = PATHS_PER_STEP - granted.length;
}

/** May this squad plan now? If not, it takes its place in the queue and stands for the moment. */
function myTurn(state, squad) {
  if (!state.systems.findPath || granted.includes(squad)) return true;
  if ((squad.askedAt === null || squad.askedAt === undefined) && spare > 0) {
    spare--;
    return true;
  }
  squad.askedAt ??= state.t;
  return false;
}

function march(state, squad, info, k, dt) {
  if (stale(state, squad)) {
    if (!myTurn(state, squad)) return;
    plan(state, squad, info);
  }
  // The way bends round cliffs and walls: the marker waits until half its men are near, so they walk the bends
  // and not straight at them. (Half, so one lost man cannot hold up the rest.)
  if (near[k] * 2 >= info.n) {
    advance(squad, dt);
    squad.stuck = 0;
    squad.closest = SQUAD.far;
    return;
  }
  const gap = Math.hypot(info.cx - squad.x, info.cz - squad.z);
  if (gap < squad.closest - SQUAD.progress) {
    squad.closest = gap;
    squad.stuck = 0;
  } else squad.stuck += dt;
}

/** One step of every squad's thinking; unit walking happens in fight.js. */
export function updateSquads(state, dt) {
  const { squads } = state;
  grantPaths(state);
  garrisons(state);
  lookOver(state);
  for (let k = 0; k < squads.length; k++) {
    const squad = squads[k];
    const info = ctx.info[k];
    if (!info.n) continue;
    const engaged = !outOfReach(state, squad, info, k, dt) && isEngaged(state, squad, info) && canGetAt(state, squad, info);
    const was = squad.engaged === true;
    squad.engaged = engaged;
    squad.siege = null;
    squad.storm = false;
    if (squad.broken) continue;
    const moving = squad.order !== 'hold' && squad.flag !== null;
    if (moving) squad.siege = enemyCastleAt(state, squad.side, squad.flag.x, squad.flag.z, 1)?.id ?? null;
    if (engaged) {
      // the formation is left behind: keep the anchor with the fight (a holding squad keeps its post)
      if (squad.order !== 'hold') { squad.x = info.cx; squad.z = info.cz; }
      squad.settled = false;
      squad.wait = 0;
    } else if (was) {
      squad.goal = null;
      squad.dealt = -1;
    }
    if (!moving || engaged) squad.askedAt = null; // no path wanted any more
    if (moving) squad.marching = true;
    else if (squad.marching) { // the order was withdrawn: stand where you are
      squad.marching = false;
      squad.x = info.cx;
      squad.z = info.cz;
      squad.goal = null;
      squad.settled = true;
    }
    if (!engaged || squad.post) {
      // a garrison takes its places with the enemy at the wall
      if (moving && !engaged) march(state, squad, info, k, dt);
      if (squad.dealt !== undefined && squad.dealt !== info.n) {
        deal(state, squad);
        squad.settled = false;
        squad.wait = 0;
      }
    }
    const queued = squad.askedAt !== null && squad.askedAt !== undefined;
    if (squad.order === 'attack' && !engaged && !queued && squad.siege === null
      && (!squad.flag || atEnd(squad) || overFallen(state, squad))) {
      hunt(state, squad, info);
    }
    squad.storm = squad.siege !== null && mayStorm(state, squad, info);
    if (squad.siege !== null) {
      squad.siegeSince ??= state.t;
      if (state.t - squad.siegeSince > SIEGE.giveUpS) squad.morale = 0;
    }
  }
}

/** Arrivals: a march ends in a hold, a reformed squad stands easy. */
export function finishSquads(state, waiting, dt) {
  const u = state.units;
  const { squads } = state;
  for (let k = 0; k < squads.length; k++) {
    const squad = squads[k];
    const info = ctx.info[k];
    if (!info.n || squad.broken || squad.engaged || squad.settled !== false) continue;
    if (squad.askedAt !== null && squad.askedAt !== undefined) continue; // not set off yet
    if (squad.order !== 'hold' && !atEnd(squad)) continue;
    squad.wait = (squad.wait ?? 0) + dt;
    if (waiting[k] && squad.wait < SQUAD.settleS) continue;
    squad.settled = true;
    if (squad.order !== 'march' && squad.order !== 'fall_back') continue;
    squad.order = 'hold';
    squad.marching = false;
    if (info.foe >= 0 && info.gap <= KIND_BY_ID[squad.kind].sight) {
      squad.h = Math.atan2(ctx.info[info.foe].cx - squad.x, ctx.info[info.foe].cz - squad.z);
    }
    for (let i = 0; i < u.n; i++) {
      if (ctx.squadOf[i] !== k || !isAlive(u, i)) continue;
      halt(u, i);
      u.h[i] = squad.h;
    }
  }
}
