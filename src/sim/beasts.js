// Horses and elephants: the charge and the ride through, trampling, the archers on the howdah, panic.
import { CHARGE, BEAST, KIND_BY_ID, STEP } from '../config/battle.js';
import { ACT, isAlive } from './state.js';
import { ctx, eachNear, emitCapped, isEnemy } from './ctx.js';
import { walkTo, halt } from './move.js';
import { loose } from './shots.js';

const EPS = 1e-6;

/** Throws j back `by` metres, away from (x,z). Applied with the step's damage. */
function knock(u, j, x, z, by) {
  const dx = ctx.px[j] - x;
  const dz = ctx.pz[j] - z;
  const d = Math.hypot(dx, dz) || 1;
  ctx.knockX[j] = (dx / d) * by;
  ctx.knockZ[j] = (dz / d) * by;
}

/** A horse at speed builds its run; one standing loses it. */
export function gather(u, i, dt) {
  const kind = KIND_BY_ID[u.kind[i]];
  if (u.speed[i] >= kind.speed * CHARGE.fast) u.runup[i] += u.speed[i] * dt;
  else if (u.speed[i] === 0 && u.act[i] !== ACT.attack) u.runup[i] = 0;
}

/** Is t a spear standing, facing i itself or with its squad's front toward it? */
function braced(state, i, t) {
  const u = state.units;
  if (!CHARGE.braces.includes(KIND_BY_ID[u.kind[t]].name) || u.speed[t] > 0) return false;
  const dx = u.x[i] - ctx.px[t];
  const dz = u.z[i] - ctx.pz[t];
  const d = Math.hypot(dx, dz) || 1;
  if ((Math.sin(u.h[t]) * dx + Math.cos(u.h[t]) * dz) / d >= CHARGE.braceFace) return true;
  const squad = state.squads[ctx.squadOf[t]];
  return squad !== undefined && (Math.sin(squad.h) * dx + Math.cos(squad.h) * dz) / d >= CHARGE.braceFace;
}

/** A hit after a long enough run is a charge: true when it was one (or was stopped by spears). */
export function charges(state, i, t, strike) {
  const u = state.units;
  if (KIND_BY_ID[u.kind[i]].name !== 'cavalry' || u.runup[i] < CHARGE.run) return false;
  u.runup[i] = 0;
  u.speed[i] = 0;
  u.act[i] = ACT.attack;
  u.actT[i] = KIND_BY_ID[u.kind[i]].period * 0.5; // the blow has landed: this is the follow through
  if (braced(state, i, t)) {
    // the horse runs onto the point and stops dead
    ctx.dmg[i] += KIND_BY_ID[u.kind[t]].dmg * CHARGE.braceDmg;
    ctx.dmgBy[i] = u.side[t];
    return true;
  }
  strike(state, i, t, CHARGE.bonus);
  if (CHARGE.light.includes(KIND_BY_ID[u.kind[t]].name)) knock(u, t, u.x[i], u.z[i], CHARGE.knock);
  u.timer[i] = CHARGE.through;
  emitCapped(state, 'charge', u.x[i], u.z[i]);
  return true;
}

/** After a charge the horse rides on, then turns for another. True while riding. */
export function ridingThrough(state, i, dt) {
  const u = state.units;
  if (!(u.timer[i] > 0)) return false;
  const { run } = KIND_BY_ID[u.kind[i]];
  walkTo(state, i, u.x[i] + Math.sin(u.h[i]) * 3, u.z[i] + Math.cos(u.h[i]) * 3, run, true, dt);
  u.timer[i] = u.speed[i] > 0 ? Math.max(0, u.timer[i] - u.speed[i] * dt) : 0;
  u.runup[i] = 0; // the next run starts at the turn
  return true;
}

const tread = { i: 0, t: 0, left: 0, strike: null };

function underfoot(state, j, d, arg) {
  const u = state.units;
  const { i, t } = arg;
  if (!arg.left || j === t || !isEnemy(state, u.side[i], u.side[j])) return;
  if (!BEAST.foot.includes(KIND_BY_ID[u.kind[j]].name)) return;
  const dx = ctx.px[j] - u.x[i];
  const dz = ctx.pz[j] - u.z[i];
  if (d > 0 && (Math.sin(u.h[i]) * dx + Math.cos(u.h[i]) * dz) / d < BEAST.arc) return;
  arg.left--;
  arg.strike(state, i, j);
  knock(u, j, u.x[i], u.z[i], BEAST.knock);
}

/** An elephant's blow takes the men beside its target with it. */
export function trample(state, i, t, strike) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  if (kind.name !== 'elephant') return;
  tread.i = i;
  tread.t = t;
  tread.left = BEAST.trample;
  tread.strike = strike;
  eachNear(state, u.x[i], u.z[i], kind.reach, underfoot, tread);
  if (BEAST.foot.includes(KIND_BY_ID[u.kind[t]].name)) knock(u, t, u.x[i], u.z[i], BEAST.knock);
  emitCapped(state, 'trample', u.x[i], u.z[i]);
}

const seek = { i: 0, best: -1, d: Infinity, foes: true };

function nearest(state, j, d, arg) {
  const u = state.units;
  if (j === arg.i || d >= arg.d) return;
  if (arg.foes && !isEnemy(state, u.side[arg.i], u.side[j])) return;
  arg.best = j;
  arg.d = d;
}

function find(state, i, r, foes) {
  seek.i = i;
  seek.best = -1;
  seek.d = Infinity;
  seek.foes = foes;
  eachNear(state, state.units.x[i], state.units.z[i], r, nearest, seek);
  return seek.best;
}

/** The archers on top loose an arrow now and then. */
export function howdah(state, i, dt) {
  const u = state.units;
  u.cool[i] -= dt;
  if (u.cool[i] > EPS) return;
  u.cool[i] = BEAST.archerEvery;
  const t = find(state, i, BEAST.archerRange, true);
  if (t >= 0) loose(state, i, t, 1, 0, BEAST.archerDmg);
}

function crush(state, j, d, i) {
  const u = state.units;
  if (j === i || KIND_BY_ID[u.kind[j]].name === 'elephant') return;
  ctx.dmg[j] += BEAST.panicDmg;
  ctx.dmgBy[j] = isEnemy(state, u.side[i], u.side[j]) ? u.side[i] : -1; // its own side earns nobody XP
  knock(u, j, u.x[i], u.z[i], BEAST.knock);
}

/** Badly hurt, it may run wild through whoever is near, friend or foe. True while it does. */
export function panicking(state, i, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  if (!(u.timer[i] > 0)) {
    if (u.hp[i] >= kind.hp * BEAST.panicBelow || state.rng.next() >= BEAST.panicPerS * dt) return false;
    u.timer[i] = BEAST.panicS;
    emitCapped(state, 'trample', u.x[i], u.z[i], { panic: true });
  }
  u.timer[i] = Math.max(0, u.timer[i] - dt);
  u.target[i] = -1;
  const t = find(state, i, BEAST.panicSight, false);
  let h = u.h[i];
  // turns toward the nearest body only now and then, so it runs through rather than stopping on it
  const beat = Math.round(state.t / STEP) % Math.round((BEAST.panicEvery * 4) / STEP) === 0;
  if (t >= 0 && beat) h = Math.atan2(ctx.px[t] - u.x[i], ctx.pz[t] - u.z[i]);
  walkTo(state, i, u.x[i] + Math.sin(h) * 3, u.z[i] + Math.cos(h) * 3, kind.run, true, dt);
  if (u.speed[i] === 0) { halt(u, i); u.h[i] = h + 2; }
  if (Math.round(state.t / STEP) % Math.round(BEAST.panicEvery / STEP) === 0 && isAlive(u, i)) {
    eachNear(state, u.x[i], u.z[i], kind.radius + 1, crush, i);
  }
  return true;
}
