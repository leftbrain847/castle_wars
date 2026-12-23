// Ladders: foot at a whole wall may go over it, slowly, a few to a stretch, and come down inside.
import { CLIMB, WALL, KIND_BY_ID } from '../config/battle.js';
import { ACT, segAt } from './state.js';
import { isEnemy } from './ctx.js';

/** Starts unit i up the wall it is standing at, if there is a ladder's place for it. */
export function tryClimb(state, i, castle, ringIndex, seg) {
  const u = state.units;
  const ring = castle.rings[ringIndex];
  const { name } = KIND_BY_ID[u.kind[i]];
  if (!CLIMB.wall[ring.wall] || !CLIMB.kinds.includes(name) || !isEnemy(state, u.side[i], castle.side)) return false;
  const d = Math.hypot(u.x[i] - castle.x, u.z[i] - castle.z);
  if (d < ring.r || d - ring.r > CLIMB.close || ring.segs[seg] <= 0) return false;
  let taken = 0;
  for (let j = 0; j < u.n; j++) {
    if (u.kind[j] === 0 || u.hp[j] <= 0 || u.side[j] !== u.side[i]) continue;
    if (KIND_BY_ID[u.kind[j]].name === 'ram'
      && Math.hypot(u.x[j] - u.x[i], u.z[j] - u.z[i]) <= CLIMB.ramNear) return false;
    if (u.act[j] !== ACT.climb || u.aux[j] !== castle.id) continue;
    if (segAt(ring, Math.atan2(u.x[j] - castle.x, u.z[j] - castle.z)) === seg) taken++;
  }
  if (taken >= CLIMB.perSeg) return false;
  u.act[i] = ACT.climb;
  u.actT[i] = 0;
  u.speed[i] = 0;
  u.aux[i] = castle.id;
  u.h[i] = Math.atan2(castle.x - u.x[i], castle.z - u.z[i]);
  return true;
}

/** Carries a climber on. True while the unit is busy with its ladder. */
export function climbing(state, i, squad) {
  const u = state.units;
  if (u.act[i] !== ACT.climb) return false;
  let castle = null;
  for (let c = 0; c < state.castles.length; c++) if (state.castles[c].id === u.aux[i]) castle = state.castles[c];
  const d = castle ? Math.hypot(u.x[i] - castle.x, u.z[i] - castle.z) : 0;
  let ring = null;
  for (let n = 0; castle && n < castle.rings.length; n++) {
    const it = castle.rings[n];
    if (it.wall !== 'none' && d >= it.r && d - it.r <= CLIMB.close + WALL.standOff) ring = it;
  }
  // the ladder goes with the wall, and a broken squad drops it
  const angle = ring ? Math.atan2(u.x[i] - castle.x, u.z[i] - castle.z) : 0;
  if (!ring || squad.broken || ring.segs[segAt(ring, angle)] <= 0) {
    u.act[i] = ACT.idle;
    u.actT[i] = 0;
    return false;
  }
  if (u.actT[i] < CLIMB.seconds[ring.wall]) return true;
  const r = ring.r - WALL.standOff;
  u.x[i] = castle.x + Math.sin(angle) * r;
  u.z[i] = castle.z + Math.cos(angle) * r;
  u.y[i] = state.map.height(u.x[i], u.z[i]);
  u.act[i] = ACT.idle;
  u.actT[i] = 0;
  return false;
}
