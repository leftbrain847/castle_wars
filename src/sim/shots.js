// Arrows: loosed on a true arc to where they are aimed, striking the first enemy near the landing place.
import { ARCHERY, FIGHT, WALL, CLIMB, MATCHUP, KIND_BY_ID, HASH_CELL } from '../config/battle.js';
import { ACT, isAlive } from './state.js';
import { ctx, cellOf, emitCapped, isEnemy } from './ctx.js';
import { onWall } from './walls.js';

export const SHOT = Object.freeze({ empty: 0, arrow: 1, stone: 2, bolt: 3 });

export function freeShot(shots) {
  let s = 0;
  while (s < shots.n && shots.kind[s] !== SHOT.empty) s++;
  if (s >= shots.kind.length) return -1;
  if (s === shots.n) shots.n++;
  return s;
}

/** Unit i looses at unit t, leading it a little, with scatter that grows with distance. */
export function loose(state, i, t, heightFactor, dy, dmg) {
  const u = state.units;
  const { shots, rng } = state;
  const s = freeShot(shots);
  if (s < 0) return;
  let flight = Math.max(ARCHERY.minFlight, Math.hypot(ctx.px[t] - u.x[i], ctx.pz[t] - u.z[i]) / ARCHERY.speed);
  const lead = u.speed[t] * flight * ARCHERY.lead;
  let tx = ctx.px[t] + Math.sin(u.h[t]) * lead;
  let tz = ctx.pz[t] + Math.cos(u.h[t]) * lead;
  const dist = Math.hypot(tx - u.x[i], tz - u.z[i]);
  const steady = Math.max(ARCHERY.scatterMin, Math.min(ARCHERY.scatterMax, 1 - dy * ARCHERY.scatterHeight));
  const off = (ARCHERY.scatter + dist * ARCHERY.scatterPerM) * steady * Math.sqrt(rng.next());
  const a = rng.range(0, Math.PI * 2);
  tx += Math.sin(a) * off;
  tz += Math.cos(a) * off;
  flight = Math.max(ARCHERY.minFlight, Math.hypot(tx - u.x[i], tz - u.z[i]) / ARCHERY.speed);
  const y = u.y[i] + ARCHERY.eye;
  const ty = state.map.height(tx, tz) + ARCHERY.body;
  shots.kind[s] = SHOT.arrow;
  shots.side[s] = u.side[i];
  shots.from[s] = i;
  shots.dmg[s] = (dmg ?? KIND_BY_ID[u.kind[i]].dmg) * heightFactor;
  shots.x[s] = u.x[i];
  shots.y[s] = y;
  shots.z[s] = u.z[i];
  shots.vx[s] = (tx - u.x[i]) / flight;
  shots.vz[s] = (tz - u.z[i]) / flight;
  shots.vy[s] = (ty - y + 0.5 * ARCHERY.gravity * flight * flight) / flight;
  shots.life[s] = flight;
  emitCapped(state, 'arrow_loose', u.x[i], u.z[i]);
}

/** Nearest enemy of `side` within touching distance of (x,z). */
function victim(state, side, x, z) {
  const u = state.units;
  const { cols, head, next } = ctx;
  let best = -1;
  let bestD = Infinity;
  const cx = cellOf(x);
  const cz = cellOf(z);
  for (let row = Math.max(0, cz - 1); row <= Math.min(cols - 1, cz + 1); row++) {
    for (let col = Math.max(0, cx - 1); col <= Math.min(cols - 1, cx + 1); col++) {
      for (let j = head[row * cols + col]; j >= 0; j = next[j]) {
        if (!isEnemy(state, side, u.side[j]) || !isAlive(u, j)) continue;
        const d = Math.hypot(u.x[j] - x, u.z[j] - z);
        if (d <= Math.min(HASH_CELL, KIND_BY_ID[u.kind[j]].radius + ARCHERY.hitNear) && d < bestD) {
          bestD = d;
          best = j;
        }
      }
    }
  }
  return best;
}

function land(state, s) {
  const u = state.units;
  const { shots, rng } = state;
  const x = shots.x[s];
  const z = shots.z[s];
  const j = victim(state, shots.side[s], x, z);
  // a defender on the wall is often saved by it
  const shrug = j < 0 ? 0 : ARCHERY.shrug[KIND_BY_ID[u.kind[j]].name] ?? 0;
  if (j < 0 || (onWall(state, j) && rng.next() >= WALL.cover) || (shrug > 0 && rng.next() < shrug)) {
    emitCapped(state, 'arrow_miss', x, z);
    return;
  }
  const spread = 1 + rng.range(-FIGHT.spread, FIGHT.spread);
  const open = u.act[j] === ACT.climb ? CLIMB.exposed : 1;
  ctx.dmg[j] += Math.max(FIGHT.minDmg, shots.dmg[s] * (MATCHUP.archer[KIND_BY_ID[u.kind[j]].name] ?? 1) * open * spread - KIND_BY_ID[u.kind[j]].armour);
  ctx.dmgBy[j] = shots.side[s];
  emitCapped(state, 'arrow_hit', x, z);
}

/** Flies every arrow. Other shot kinds are siege's business. */
export function stepShots(state, dt) {
  const { shots } = state;
  const g = ARCHERY.gravity;
  for (let s = 0; s < shots.n; s++) {
    if (shots.kind[s] !== SHOT.arrow) continue;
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
