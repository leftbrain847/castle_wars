// Walking: ground, water, slopes, walls, and the soft push between bodies.
import { MOVE, KIND_BY_ID, HASH_CELL } from '../config/battle.js';
import { ACT, isAlive } from './state.js';
import { ctx, cellOf } from './ctx.js';
import { blocked } from './walls.js';
import { moatDrag } from './moat.js';

// directions tried when the straight way is shut: a little aside first, then along the obstacle
const TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.6, -1.6];

export function setAct(u, i, act) {
  if (u.act[i] === act) return;
  u.act[i] = act;
  u.actT[i] = 0;
}

export function halt(u, i) {
  u.speed[i] = 0;
  if (u.act[i] !== ACT.hit) setAct(u, i, ACT.idle);
}

/** Is one of its own standing close in the way toward (gx,gz)? */
export function queued(state, i, gx, gz) {
  const u = state.units;
  const { cols, head, next } = ctx;
  const dx = gx - u.x[i];
  const dz = gz - u.z[i];
  const len = Math.hypot(dx, dz) || 1;
  const cx = cellOf(u.x[i]);
  const cz = cellOf(u.z[i]);
  for (let row = Math.max(0, cz - 1); row <= Math.min(cols - 1, cz + 1); row++) {
    for (let col = Math.max(0, cx - 1); col <= Math.min(cols - 1, cx + 1); col++) {
      for (let j = head[row * cols + col]; j >= 0; j = next[j]) {
        if (j === i || u.side[j] !== u.side[i] || u.speed[j] > 0 || u.hp[j] <= 0) continue;
        const ax = u.x[j] - u.x[i];
        const az = u.z[j] - u.z[i];
        const d = Math.hypot(ax, az);
        if (d < MOVE.queue && (ax * dx + az * dz) / (len * (d || 1)) > 0.7) return true;
      }
    }
  }
  return false;
}

export function inside(map, x, z) {
  if (map.inside) return map.inside(x, z);
  return Math.abs(x) <= map.size / 2 && Math.abs(z) <= map.size / 2;
}

/**
 * May nobody step from here to there? Walking along a hillside feels no slope, so the ground itself counts too:
 * without that, men drift onto a cliff face and are stuck there. Whoever is on one may always go somewhere gentler.
 */
function tooSteep(map, x, z, nx, nz, y) {
  const there = map.slope(nx, nz);
  if (there > MOVE.cliff) return there >= map.slope(x, z);
  const run = Math.hypot(nx - x, nz - z);
  if (run <= 1e-3 || Math.abs(y - map.height(x, z)) / run <= MOVE.scramble) return false;
  return map.slope(x, z) <= MOVE.cliff;
}

/** Moves unit i by (dx,dz) if the ground and walls allow; true if it moved. */
export function tryStep(state, i, dx, dz) {
  const u = state.units;
  const { map } = state;
  const x = u.x[i];
  const z = u.z[i];
  const nx = Math.fround(x + dx);
  const nz = Math.fround(z + dz);
  if (!Number.isFinite(nx) || !Number.isFinite(nz) || !inside(map, nx, nz) || map.isWater(nx, nz)) return false;
  const y = map.height(nx, nz);
  if (tooSteep(map, x, z, nx, nz, y)) return false;
  if (blocked(state, u.side[i], x, z, nx, nz)) return false;
  u.x[i] = nx;
  u.z[i] = nz;
  u.y[i] = y;
  return true;
}

/** Walks unit i toward (gx,gz) at `speed`, sliding along what is in the way. True when it stands there. */
export function walkTo(state, i, gx, gz, speed, run, dt) {
  const u = state.units;
  const dx = gx - u.x[i];
  const dz = gz - u.z[i];
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) { halt(u, i); return true; }
  const ux = dx / dist;
  const uz = dz / dist;
  const probe = Math.min(1, dist);
  const grade = (state.map.height(u.x[i] + ux * probe, u.z[i] + uz * probe) - u.y[i]) / probe;
  const slow = 1 - MOVE.climbSlow * Math.max(0, Math.min(1, grade / MOVE.maxSlope));
  const drag = slow * moatDrag(state, u.x[i], u.z[i]);
  const stride = Math.min(dist, speed * drag * dt);
  // the side tried first depends on the unit, so a crowd splits round an obstacle
  const hand = i & 1 ? -1 : 1;
  for (let k = 0; k < TURNS.length; k++) {
    const a = TURNS[k] * hand;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const mx = (ux * cos + uz * sin) * stride;
    const mz = (uz * cos - ux * sin) * stride;
    if (!tryStep(state, i, mx, mz)) continue;
    u.h[i] = Math.atan2(mx, mz);
    u.speed[i] = speed * drag;
    setAct(u, i, run ? ACT.run : ACT.walk);
    return k === 0 && stride >= dist;
  }
  halt(u, i);
  return false;
}

/** A unit found standing in water (mustered at a shore) is put on the nearest dry ground. */
export function keepDry(state, i) {
  const u = state.units;
  const { map } = state;
  if (!map.isWater(u.x[i], u.z[i])) return;
  for (let ring = 1; ring <= MOVE.dryRings; ring++) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = Math.fround(u.x[i] + Math.sin(a) * ring * MOVE.dryStep);
      const z = Math.fround(u.z[i] + Math.cos(a) * ring * MOVE.dryStep);
      if (!inside(map, x, z) || map.isWater(x, z)) continue;
      u.x[i] = x;
      u.z[i] = z;
      u.y[i] = map.height(x, z);
      return;
    }
  }
}

function overlap(u, i, j) {
  const ri = KIND_BY_ID[u.kind[i]].radius;
  const rj = KIND_BY_ID[u.kind[j]].radius;
  let dx = u.x[j] - u.x[i];
  let dz = u.z[j] - u.z[i];
  const d2 = dx * dx + dz * dz;
  if (d2 >= (ri + rj) * (ri + rj)) return;
  let d = Math.sqrt(d2);
  if (d < 1e-4) { dx = Math.sin(i + j); dz = Math.cos(i + j); d = 1; }
  const by = (ri + rj - Math.min(d, ri + rj)) * MOVE.push;
  // the smaller gives way more; its own men get right out of the way of anything big
  let share = rj / (ri + rj);
  if (u.side[i] === u.side[j] && Math.max(ri, rj) >= MOVE.big) share = ri > rj ? 0 : ri < rj ? 1 : 0.5;
  ctx.pushX[i] -= (dx / d) * by * share;
  ctx.pushZ[i] -= (dz / d) * by * share;
  ctx.pushX[j] += (dx / d) * by * (1 - share);
  ctx.pushZ[j] += (dz / d) * by * (1 - share);
}

const BIGGEST = Math.max(...KIND_BY_ID.map((k) => k.radius));

/** Soft push so no two bodies share a spot. Units without a squad belong to other lanes and stay put. */
export function pushApart(state) {
  for (let pass = 0; pass < MOVE.passes; pass++) pushOnce(state);
}

function pushOnce(state) {
  const u = state.units;
  const { cols, head, next } = ctx;
  ctx.pushX.fill(0, 0, u.n);
  ctx.pushZ.fill(0, 0, u.n);
  for (let i = 0; i < u.n; i++) {
    if (!isAlive(u, i)) continue;
    const span = Math.ceil((KIND_BY_ID[u.kind[i]].radius + BIGGEST) / HASH_CELL);
    const cx = cellOf(u.x[i]);
    const cz = cellOf(u.z[i]);
    for (let row = Math.max(0, cz - span); row <= Math.min(cols - 1, cz + span); row++) {
      for (let col = Math.max(0, cx - span); col <= Math.min(cols - 1, cx + span); col++) {
        // each pair is met from both ends; the lower index does the work
        for (let j = head[row * cols + col]; j >= 0; j = next[j]) if (j > i && isAlive(u, j)) overlap(u, i, j);
      }
    }
  }
  for (let i = 0; i < u.n; i++) {
    if (ctx.squadOf[i] < 0) continue;
    let dx = ctx.pushX[i];
    let dz = ctx.pushZ[i];
    const d = Math.hypot(dx, dz);
    if (d < 1e-4) continue;
    if (d > MOVE.maxPush) { dx *= MOVE.maxPush / d; dz *= MOVE.maxPush / d; }
    if (!tryStep(state, i, dx, dz) && !tryStep(state, i, dx, 0)) tryStep(state, i, 0, dz);
  }
}
