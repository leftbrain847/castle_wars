// Engines: the trebuchet's aim and throw, and where its stones come down.
import { SIEGE, ARCHERY, FIGHT, KIND_BY_ID, WALL } from '../config/battle.js';
import { ACT, isAlive, damageRing, segAt } from './state.js';
import { ctx, eachNear, emitCapped, isEnemy } from './ctx.js';
import { angleOf, damageBuilding, damageHeart } from './walls.js';
import { walkTo, halt, setAct } from './move.js';
import { freeShot, SHOT } from './shots.js';

const TAU = Math.PI * 2;
const spot = { x: 0, z: 0 };

/** The outer standing ring's index if no part of it is down, else -1. */
function wholeRing(castle) {
  let best = -1;
  for (let n = 0; n < castle.rings.length; n++) {
    const ring = castle.rings[n];
    if (ring.wall === 'none' || !ring.segs) continue;
    if (best < 0 || ring.r > castle.rings[best].r) best = n;
  }
  if (best < 0) return -1;
  const { segs } = castle.rings[best];
  for (let s = 0; s < segs.length; s++) if (segs[s] <= 0) return -1;
  return best;
}

const inRange = (d, range) => d >= range.min && d <= range.max;

/** What to throw at from (x,z): an enemy's wall, else the thickest knot of men, else a keep. */
function aim(state, side, x, z, range) {
  const { castles, squads } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (!isEnemy(state, side, castle.side) || castle.keepHp <= 0) continue;
    const n = wholeRing(castle);
    if (n < 0) continue;
    const ring = castle.rings[n];
    const seg = segAt(ring, angleOf(castle, x, z));
    const mid = ((seg + 0.5) / ring.segs.length) * TAU;
    spot.x = castle.x + Math.sin(mid) * ring.r;
    spot.z = castle.z + Math.cos(mid) * ring.r;
    if (inRange(Math.hypot(spot.x - x, spot.z - z), range)) return true;
  }
  let best = 0;
  for (let k = 0; k < squads.length; k++) {
    const info = ctx.info[k];
    if (!info.n || squads[k].broken || !isEnemy(state, side, squads[k].side)) continue;
    const score = info.n / (info.rad + 3);
    if (score <= best || !inRange(Math.hypot(info.cx - x, info.cz - z), range)) continue;
    best = score;
    spot.x = info.cx;
    spot.z = info.cz;
  }
  if (best) return true;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (!isEnemy(state, side, castle.side) || castle.keepHp <= 0) continue;
    if (!inRange(Math.hypot(castle.x - x, castle.z - z), range)) continue;
    spot.x = castle.x;
    spot.z = castle.z;
    return true;
  }
  return false;
}

/** Looses the stone at `spot`, tighter for each throw at the same place. */
function throwStone(state, i, squad) {
  const u = state.units;
  const { shots, rng } = state;
  const s = freeShot(shots);
  if (s < 0) return;
  squad.aim ??= { x: spot.x, z: spot.z, n: 0 };
  const mark = squad.aim;
  if (Math.hypot(mark.x - spot.x, mark.z - spot.z) > SIEGE.sameSpot) mark.n = 0;
  mark.x = spot.x;
  mark.z = spot.z;
  const dist = Math.hypot(spot.x - u.x[i], spot.z - u.z[i]);
  const off = (SIEGE.scatter + dist * SIEGE.scatterPerM)
    * Math.max(SIEGE.settleMin, SIEGE.settle ** mark.n) * Math.sqrt(rng.next());
  const a = rng.range(0, TAU);
  mark.n++;
  const tx = spot.x + Math.sin(a) * off;
  const tz = spot.z + Math.cos(a) * off;
  const flight = Math.max(SIEGE.minFlight, Math.hypot(tx - u.x[i], tz - u.z[i]) / SIEGE.speed);
  const y = u.y[i] + SIEGE.height;
  shots.kind[s] = SHOT.stone;
  shots.side[s] = u.side[i];
  shots.from[s] = i;
  shots.dmg[s] = KIND_BY_ID[u.kind[i]].dmg;
  shots.x[s] = u.x[i];
  shots.y[s] = y;
  shots.z[s] = u.z[i];
  shots.vx[s] = (tx - u.x[i]) / flight;
  shots.vz[s] = (tz - u.z[i]) / flight;
  shots.vy[s] = (state.map.height(tx, tz) - y + 0.5 * ARCHERY.gravity * flight * flight) / flight;
  shots.life[s] = flight;
  emitCapped(state, 'stone_throw', u.x[i], u.z[i]);
}

/** Where an engine with nothing in range heads: the nearest enemy castle, else the nearest enemy squad. */
function quarry(state, side, x, z) {
  let best = Infinity;
  for (let c = 0; c < state.castles.length; c++) {
    const castle = state.castles[c];
    if (!isEnemy(state, side, castle.side) || castle.keepHp <= 0) continue;
    const d = Math.hypot(castle.x - x, castle.z - z);
    if (d < best) { best = d; spot.x = castle.x; spot.z = castle.z; }
  }
  if (best < Infinity) return best;
  for (let k = 0; k < state.squads.length; k++) {
    const info = ctx.info[k];
    if (!info.n || state.squads[k].broken || !isEnemy(state, side, state.squads[k].side)) continue;
    const d = Math.hypot(info.cx - x, info.cz - z);
    if (d < best) { best = d; spot.x = info.cx; spot.z = info.cz; }
  }
  return best;
}

/** One trebuchet's turn when it is not marching: load, throw, or close up. True while on the move. */
export function trebuchet(state, i, squad, info, prevT, dt, keepPlace) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  const load = kind.period * SIEGE.loadShare;
  const swingS = kind.period - load;
  if (u.act[i] === ACT.load) {
    if (u.actT[i] >= load) { u.act[i] = ACT.shoot; u.actT[i] = 0; }
    return false;
  }
  if (u.act[i] === ACT.shoot && u.actT[i] < swingS) {
    const at = swingS * SIEGE.releaseAt;
    if (prevT < at && u.actT[i] >= at && aim(state, u.side[i], u.x[i], u.z[i], kind.range)) throwStone(state, i, squad);
    return false;
  }
  if (aim(state, u.side[i], u.x[i], u.z[i], kind.range)) {
    u.speed[i] = 0;
    u.h[i] = Math.atan2(spot.x - u.x[i], spot.z - u.z[i]);
    setAct(u, i, ACT.load);
    return false;
  }
  if (squad.order === 'attack') {
    const d = quarry(state, u.side[i], u.x[i], u.z[i]);
    if (d < Infinity && d > kind.range.max * SIEGE.advance) {
      walkTo(state, i, spot.x, spot.z, kind.speed, false, dt);
      return true;
    }
    halt(u, i);
    return false;
  }
  return keepPlace(state, i, squad, info, prevT, dt);
}

const blast = { side: 0, dmg: 0 };

function struck(state, j, d, arg) {
  const u = state.units;
  if (!isEnemy(state, arg.side, u.side[j]) || !isAlive(u, j)) return;
  const kind = KIND_BY_ID[u.kind[j]];
  const engine = kind.name === 'ram' || kind.name === 'trebuchet' ? SIEGE.vsSiege : 1;
  const spread = 1 + state.rng.range(-FIGHT.spread, FIGHT.spread);
  const dmg = arg.dmg * (1 - SIEGE.falloff * (d / SIEGE.splash)) * engine * spread - kind.armour;
  ctx.dmg[j] += Math.max(FIGHT.minDmg, dmg);
  ctx.dmgBy[j] = arg.side;
  u.act[j] = ACT.hit; // knocked off its feet
  u.actT[j] = 0;
  u.speed[j] = 0;
}

function land(state, s) {
  const { shots, castles } = state;
  const x = shots.x[s];
  const z = shots.z[s];
  const dmg = shots.dmg[s];
  blast.side = shots.side[s];
  blast.dmg = dmg;
  emitCapped(state, 'stone_land', x, z, { r: SIEGE.splash });
  eachNear(state, x, z, SIEGE.splash, struck, blast);
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (!isEnemy(state, blast.side, castle.side)) continue;
    const from = Math.hypot(x - castle.x, z - castle.z);
    for (let n = 0; n < castle.rings.length; n++) {
      const ring = castle.rings[n];
      if (ring.wall === 'none' || !ring.segs || Math.abs(from - ring.r) > SIEGE.wallNear) continue;
      const angle = angleOf(castle, x, z);
      const seg = segAt(ring, angle);
      ring.hitAt ??= new Array(ring.segs.length).fill(-1000);
      ring.hitAt[seg] = state.t;
      emitCapped(state, 'wall_hit', x, z, { castle: castle.id, ring: n, seg });
      damageRing(state, castle, n, angle, dmg * (SIEGE.wall[ring.wall] ?? 1));
    }
    for (let b = 0; b < castle.buildings.length; b++) {
      const it = castle.buildings[b];
      if (it.hp > 0 && !WALL.hearts.includes(it.kind) && Math.hypot(it.x - x, it.z - z) <= SIEGE.splash) {
        damageBuilding(state, castle, it, dmg * SIEGE.building);
      }
    }
    if (from <= SIEGE.splash) damageHeart(state, castle, dmg * SIEGE.keep);
  }
}

/** Flies every stone over whatever is in the way. */
export function stepStones(state, dt) {
  const { shots } = state;
  const g = ARCHERY.gravity;
  for (let s = 0; s < shots.n; s++) {
    if (shots.kind[s] !== SHOT.stone) continue;
    const t = Math.min(dt, shots.life[s]);
    shots.x[s] += shots.vx[s] * t;
    shots.z[s] += shots.vz[s] * t;
    shots.y[s] += shots.vy[s] * t - 0.5 * g * t * t;
    shots.vy[s] -= g * t;
    shots.life[s] -= t;
    if (shots.life[s] > 1e-4) continue;
    land(state, s);
    shots.kind[s] = SHOT.empty;
    shots.from[s] = -1;
  }
  while (shots.n && shots.kind[shots.n - 1] === SHOT.empty) shots.n--;
}
