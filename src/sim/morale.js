// Nerve: losses, odds and elephants wear it down; quiet and home restore it.
import { MORALE, BEAST, KINDS, KIND_BY_ID } from '../config/battle.js';
import { emit, freeUnit, isAlive } from './state.js';
import { ctx, isEnemy } from './ctx.js';
import { inside } from './move.js';
import { walledOff } from './walls.js';

export function lose(state, k) {
  const squad = state.squads[k];
  squad.morale = Math.max(0, squad.morale - MORALE.loss / Math.max(1, squad.size));
  squad.lostAt = state.t;
}

function homeOf(state, side) {
  const { castles } = state;
  const own = state.sides[side]?.castleId;
  let other = null;
  for (let c = 0; c < castles.length; c++) {
    if (castles[c].side !== side) continue;
    if (castles[c].id === own) return castles[c];
    other ??= castles[c];
  }
  return other;
}

/** The point on the map edge straight away from the enemy. */
function edgeAway(state, info) {
  const half = state.map.size / 2 - 1;
  const foe = info.foe >= 0 ? ctx.info[info.foe] : null;
  let dx = foe ? info.cx - foe.cx : info.cx;
  let dz = foe ? info.cz - foe.cz : info.cz;
  const len = Math.hypot(dx, dz);
  if (len < 1e-3) { dx = 1; dz = 0; } else { dx /= len; dz /= len; }
  const toX = dx ? (Math.sign(dx) * half - info.cx) / dx : Infinity;
  const toZ = dz ? (Math.sign(dz) * half - info.cz) / dz : Infinity;
  const far = Math.max(0, Math.min(toX, toZ));
  return { x: info.cx + dx * far, z: info.cz + dz * far, off: true, at: state.t };
}

function headFor(state, squad, info) {
  const home = homeOf(state, squad.side);
  return home ? { x: home.x, z: home.z, off: false, at: state.t } : edgeAway(state, info);
}

const routed = [];

/** Applied after every squad has been weighed, so neither side's panic spreads first. */
function shock(state) {
  const { squads } = state;
  for (let n = 0; n < routed.length; n++) {
    const gone = squads.indexOf(routed[n]);
    for (let k = 0; k < squads.length; k++) {
      const it = squads[k];
      if (it.broken || !ctx.info[k].n || isEnemy(state, it.side, routed[n].side)) continue;
      if (Math.hypot(ctx.info[k].cx - ctx.info[gone].cx, ctx.info[k].cz - ctx.info[gone].cz) <= MORALE.shockNear) {
        it.morale = Math.max(0, it.morale - MORALE.shock);
      }
    }
  }
  routed.length = 0;
}

function breakSquad(state, squad, info) {
  squad.broken = true;
  routed.push(squad);
  squad.siegeSince = null;
  squad.order = 'fall_back';
  squad.flag = null;
  squad.goal = null;
  squad.marching = false;
  squad.engaged = false;
  squad.flee = headFor(state, squad, info);
  emit(state, 'broken', info.cx, info.cz, { squad: squad.id, side: squad.side });
}

function rally(state, squad, info) {
  squad.broken = false;
  squad.order = 'hold';
  squad.flag = null;
  squad.flee = null;
  squad.x = info.cx;
  squad.z = info.cz;
  squad.dealt = -1;
  squad.settled = false;
  squad.wait = 0;
  emit(state, 'rallied', info.cx, info.cz, { squad: squad.id, side: squad.side });
}

/** Gone over the edge of the map (or hopelessly stuck on the way). */
function leave(state, k, squad) {
  const u = state.units;
  const { map } = state;
  const late = state.t - squad.flee.at > MORALE.fleeMaxS;
  for (let i = 0; i < u.n; i++) {
    if (ctx.squadOf[i] !== k || !isAlive(u, i)) continue;
    const x = u.x[i] + Math.sign(u.x[i]) * MORALE.edge;
    const z = u.z[i] + Math.sign(u.z[i]) * MORALE.edge;
    if (late || ctx.info[k].gap > MORALE.leaveGap || !inside(map, x, z)) freeUnit(state, i);
  }
}

/** Odds are weighed by what the men cost, so one elephant is not one man. */
const worth = (squad, n) => (n * KIND_BY_ID[squad.kind].cost) / KIND_BY_ID[squad.kind].squad;

/** How fast being outnumbered or near elephants wears a squad down, per second. */
function dread(state, k) {
  const squad = state.squads[k];
  const me = ctx.info[k];
  let friends = 0;
  let foes = 0;
  let elephant = false;
  for (let j = 0; j < state.squads.length; j++) {
    const other = state.squads[j];
    const them = ctx.info[j];
    if (!them.n || other.broken) continue;
    const gap = Math.hypot(them.cx - me.cx, them.cz - me.cz) - me.rad - them.rad;
    if (!isEnemy(state, squad.side, other.side)) {
      if (gap <= MORALE.near) friends += worth(other, them.n);
      continue;
    }
    // nobody is daunted by the numbers on the far side of a wall
    if (walledOff(state, me.cx, me.cz, them.cx, them.cz)) continue;
    if (gap <= MORALE.near) foes += worth(other, them.n);
    if (other.kind === KINDS.elephant.id && gap <= MORALE.elephantNear) elephant = true;
  }
  const over = friends ? foes / friends - MORALE.outnumber : 0;
  let drain = Math.min(MORALE.outnumberMax, Math.max(0, over) * MORALE.outnumberPerS);
  if (elephant) drain += MORALE.elephantPerS * (BEAST.fear[KIND_BY_ID[squad.kind].name] ?? 0);
  return drain;
}

const drains = [];

export function updateMorale(state, dt) {
  const { squads } = state;
  // every squad takes stock before any of them breaks, so no side goes first
  for (let k = 0; k < squads.length; k++) drains[k] = ctx.info[k].n && !squads[k].broken ? dread(state, k) : 0;
  for (let k = 0; k < squads.length; k++) {
    const squad = squads[k];
    const info = ctx.info[k];
    if (!info.n) continue;
    const home = homeOf(state, squad.side);
    const atHome = home !== null && Math.hypot(info.cx - home.x, info.cz - home.z) <= MORALE.homeRadius;
    // men still falling to arrows from far off is not quiet
    const calm = info.gap > MORALE.calm && state.t - (squad.lostAt ?? -MORALE.quietS) >= MORALE.quietS;
    let gain = calm ? MORALE.recoverPerS : 0;
    if (atHome && (calm || squad.broken)) gain = MORALE.homePerS;
    squad.morale = Math.max(0, Math.min(1, squad.morale + (gain - drains[k]) * dt));
    if (!squad.broken) {
      if (squad.morale < MORALE.breakAt) breakSquad(state, squad, info);
      continue;
    }
    squad.order = 'fall_back';
    squad.flag = null;
    if (!home) {
      if (!squad.flee?.off) squad.flee = edgeAway(state, info);
      leave(state, k, squad);
    } else if (squad.morale >= MORALE.rallyAt) rally(state, squad, info);
    else if (!squad.flee || squad.flee.off) squad.flee = headFor(state, squad, info);
  }
  shock(state);
}
