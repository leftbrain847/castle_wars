// What each unit does this step: walk, swing, shoot, hit a wall; then the blows land and the dead fall.
import {
  FIGHT, ARCHERY, MATCHUP, MOVE, SQUAD, WALL, CHARGE, CLIMB, RETARGET_EVERY, STEP, KIND_BY_ID,
} from '../config/battle.js';
import { ACT, emit, isAlive } from './state.js';
import { ctx, emitCapped, isEnemy } from './ctx.js';
import { outer } from './garrison.js';
import { setAct, halt, walkTo, keepDry, tryStep, queued } from './move.js';
import { fillMoat } from './moat.js';
import { tryClimb, climbing } from './climb.js';
import { croc, crocDied } from './crocs.js';
import { trebuchet } from './siege.js';
import { charges, ridingThrough, gather, trample, howdah, panicking, watchHorses, setSpear } from './beasts.js';
import { slotOffset } from './squads.js';
import {
  route, onWall, atWall, hitWall, walledOff, damageHeart, damageBuilding, buildingAt,
} from './walls.js';
import { pickTarget, nearFoe, rangeBonus } from './targeting.js';
import { loose } from './shots.js';

const offset = { x: 0, z: 0 };

function heightFactor(dy) {
  return 1 + FIGHT.heightBonus * Math.max(-1, Math.min(1, dy / FIGHT.heightFull));
}

/** How much higher i stands than t, counting a wall under either of them. */
function rise(state, i, t) {
  const u = state.units;
  let dy = u.y[i] - u.y[t];
  if (onWall(state, i)) dy += WALL.wallHeight;
  if (onWall(state, t)) dy -= WALL.wallHeight;
  return dy;
}

function formOf(state, i) {
  const k = ctx.squadOf[i];
  return k < 0 ? 1 : state.squads[k].form ?? 1;
}

function strike(state, i, t, factor = 1) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  const other = KIND_BY_ID[u.kind[t]];
  const match = MATCHUP[kind.name]?.[other.name] ?? 1;
  const weak = kind.range ? FIGHT.weakMelee : 1;
  const spread = 1 + state.rng.range(-FIGHT.spread, FIGHT.spread);
  const open = u.act[t] === ACT.climb ? CLIMB.exposed : 1;
  const dmg = kind.dmg * formOf(state, i) * weak * match * factor * open * heightFactor(rise(state, i, t)) * spread - other.armour;
  ctx.dmg[t] += Math.max(FIGHT.minDmg, dmg);
  ctx.dmgBy[t] = u.side[i];
  emitCapped(state, 'clash', (u.x[i] + u.x[t]) / 2, (u.z[i] + u.z[t]) / 2);
}

const face = (u, i, x, z) => { u.h[i] = Math.atan2(x - u.x[i], z - u.z[i]); };

/** Starts or carries on a swing or a draw; true on the step the blow lands or the arrow leaves. */
function swing(u, i, act, prevT, at) {
  const { period } = KIND_BY_ID[u.kind[i]];
  u.speed[i] = 0;
  if (u.act[i] !== act || u.actT[i] >= period) {
    u.act[i] = act;
    u.actT[i] = 0;
    return false;
  }
  return prevT < period * at && u.actT[i] >= period * at;
}

/** Reeling, or following through after a blow. Before the blow lands the unit still has to deliver it. */
function busy(u, i, prevT) {
  const act = u.act[i];
  if (act === ACT.hit) return u.actT[i] < FIGHT.hitS;
  if (act !== ACT.attack && act !== ACT.shoot) return false;
  const { period } = KIND_BY_ID[u.kind[i]];
  const at = act === ACT.shoot ? ARCHERY.looseAt : FIGHT.blowAt;
  return prevT >= period * at && u.actT[i] < period * FIGHT.followThrough;
}

/** A defender at the wall may strike across it at whoever is hacking the other side. */
function overWall(state, i, t) {
  const u = state.units;
  return WALL.overKinds.includes(KIND_BY_ID[u.kind[i]].name) && onWall(state, i)
    && Math.hypot(ctx.px[t] - u.x[i], ctx.pz[t] - u.z[i]) <= reachTo(u, i, t) + WALL.over;
}

const reachTo = (u, i, t) => KIND_BY_ID[u.kind[i]].reach + KIND_BY_ID[u.kind[t]].radius - KIND_BY_ID[1].radius;

function inReach(state, i, t) {
  const u = state.units;
  return Math.hypot(ctx.px[t] - u.x[i], ctx.pz[t] - u.z[i]) <= reachTo(u, i, t)
    && !walledOff(state, u.x[i], u.z[i], ctx.px[t], ctx.pz[t]);
}

/** What hacking through is worth to someone heading from (x,z) to (gx,gz): set by the wall in the way. */
function hackOf(state, side, x, z, gx, gz) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (!isEnemy(state, side, castle.side)) continue;
    const ring = outer(castle);
    if (ring && Math.hypot(gx - castle.x, gz - castle.z) < ring.r && Math.hypot(x - castle.x, z - castle.z) >= ring.r) return WALL.hack[ring.wall];
  }
  return Infinity;
}

/** Walk toward (gx,gz) by way of gates and breaches, hitting a shut wall that bars the way. */
function goTo(state, i, gx, gz, speed, run, prevT, dt, inRanks = false) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  const hack = kind.name === 'ram' || kind.name === 'cavalry' ? Infinity : null;
  const w = route(state, u.side[i], u.x[i], u.z[i], gx, gz, hack ?? hackOf(state, u.side[i], u.x[i], u.z[i], gx, gz));
  if (w.fill && Math.hypot(w.x - u.x[i], w.z - u.z[i]) <= MOVE.queue + kind.radius) {
    u.speed[i] = 0;
    face(u, i, w.fill.x, w.fill.z);
    setAct(u, i, ACT.work);
    fillMoat(state, w.fill, dt);
    return false;
  }
  if (w.seg >= 0 && atWall(w.castle, w.ring, w.seg, u.x[i], u.z[i], kind.reach)) {
    face(u, i, w.castle.x, w.castle.z);
    if (kind.reach <= 0) halt(u, i);
    else if (tryClimb(state, i, w.castle, w.ring, w.seg)) return false;
    else if (swing(u, i, ACT.attack, prevT, FIGHT.blowAt)) hitWall(state, w.castle, w.ring, w.seg, kind.dmg, kind.name);
    return false;
  }
  if (!inRanks && queued(state, i, w.x, w.z)) {
    // someone is in the way: work round his side rather than pile up behind him
    const dx = w.x - u.x[i];
    const dz = w.z - u.z[i];
    const d = Math.hypot(dx, dz) || 1;
    const hand = i & 1 ? 1 : -1;
    const sx = u.x[i] + (hand * dz) / d;
    const sz = u.z[i] - (hand * dx) / d;
    if (queued(state, i, sx, sz)) halt(u, i);
    else walkTo(state, i, sx, sz, speed, false, dt);
    return false;
  }
  return walkTo(state, i, w.x, w.z, speed, run, dt);
}

function meleeFight(state, i, t, prevT, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  if (!inReach(state, i, t) && overWall(state, i, t)) {
    face(u, i, ctx.px[t], ctx.pz[t]);
    if (swing(u, i, ACT.attack, prevT, FIGHT.blowAt) && isAlive(u, t)) strike(state, i, t, WALL.overShare);
    return;
  }
  if (inReach(state, i, t)) {
    face(u, i, ctx.px[t], ctx.pz[t]);
    if (charges(state, i, t, strike)) return;
    if (swing(u, i, ACT.attack, prevT, FIGHT.blowAt) && isAlive(u, t)) {
      strike(state, i, t);
      trample(state, i, t, strike);
    }
    return;
  }
  const runIn = kind.name === 'cavalry' ? CHARGE.runIn : MOVE.runIn;
  const near = Math.hypot(ctx.px[t] - u.x[i], ctx.pz[t] - u.z[i]) <= runIn;
  goTo(state, i, ctx.px[t], ctx.pz[t], near ? kind.run : kind.speed, near, prevT, dt);
}

function shooter(state, i, t, squad, prevT, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  const dx = ctx.px[t] - u.x[i];
  const dz = ctx.pz[t] - u.z[i];
  const d = Math.hypot(dx, dz);
  if (d < ARCHERY.stepBack && !walledOff(state, u.x[i], u.z[i], ctx.px[t], ctx.pz[t])) {
    // give ground while the squad's ground allows it, else fight
    const room = Math.hypot(u.x[i] - squad.x, u.z[i] - squad.z) < ARCHERY.stepBackLeash;
    if (room && d > reachTo(u, i, t)) {
      walkTo(state, i, u.x[i] - (dx / d) * 2, u.z[i] - (dz / d) * 2, kind.run, true, dt);
      if (u.speed[i] > 0) return;
    }
    if (inReach(state, i, t)) {
      face(u, i, ctx.px[t], ctx.pz[t]);
      if (swing(u, i, ACT.attack, prevT, FIGHT.blowAt)) strike(state, i, t);
      return;
    }
  }
  const dy = rise(state, i, t);
  if (d > kind.range.max + rangeBonus(dy)) {
    if (squad.order === 'hold') halt(u, i);
    else goTo(state, i, ctx.px[t], ctx.pz[t], kind.speed, false, prevT, dt);
    return;
  }
  face(u, i, ctx.px[t], ctx.pz[t]);
  if (swing(u, i, ACT.shoot, prevT, ARCHERY.looseAt)) loose(state, i, t, heightFactor(dy) * formOf(state, i), dy);
}

/** A broken unit runs home, or off the map. */
function flee(state, i, squad, dt) {
  const u = state.units;
  const to = squad.flee;
  if (!to || (!to.off && Math.hypot(u.x[i] - to.x, u.z[i] - to.z) <= WALL.keepReach)) return halt(u, i);
  goTo(state, i, to.x, to.z, KIND_BY_ID[u.kind[i]].run, true, 0, dt);
}

function castleById(state, id) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) if (castles[c].id === id) return castles[c];
  return null;
}

/** Storming: break what stands in the way, then the heart. */
function storm(state, i, castle, prevT, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  const heart = Math.hypot(u.x[i] - castle.x, u.z[i] - castle.z) <= WALL.keepReach + kind.radius;
  const building = heart ? null : buildingAt(castle, u.x[i], u.z[i], kind.reach);
  if (kind.reach > 0 && (heart || building)) {
    const at = building ?? castle;
    if (!walledOff(state, u.x[i], u.z[i], at.x, at.z)) {
      face(u, i, at.x, at.z);
      if (swing(u, i, ACT.attack, prevT, FIGHT.blowAt)) {
        if (building) damageBuilding(state, castle, building, kind.dmg);
        else damageHeart(state, castle, kind.dmg);
      }
      return;
    }
  }
  goTo(state, i, castle.x, castle.z, kind.speed, false, prevT, dt);
}

/** Walk to the formation place (or storm a castle). True while still on the way. */
function keepPlace(state, i, squad, info, prevT, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  if (squad.siege !== null && squad.siege !== undefined && kind.reach > 0) {
    const castle = castleById(state, squad.siege);
    if (castle && castle.keepHp > 0) {
      storm(state, i, castle, prevT, dt);
      return true;
    }
  }
  if (squad.settled !== false) {
    halt(u, i);
    return false;
  }
  slotOffset(squad.kind, squad.dealt > 0 ? squad.dealt : info.n, Math.max(0, u.slot[i]), squad.h, offset);
  u.goalX[i] = squad.x + offset.x;
  u.goalZ[i] = squad.z + offset.z;
  const far = Math.hypot(u.goalX[i] - u.x[i], u.goalZ[i] - u.z[i]);
  const run = far > SQUAD.catchUp;
  // standing near enough (someone may be on the very spot) counts as there
  if ((far <= SQUAD.arrive && u.speed[i] === 0)
    || goTo(state, i, u.goalX[i], u.goalZ[i], run ? kind.run : kind.speed, run, prevT, dt, true)) {
    halt(u, i);
    u.h[i] = squad.h;
    return false;
  }
  return true;
}

function target(state, i, squad, info, stepNo) {
  const u = state.units;
  let t = u.target[i];
  const gone = t >= 0 && (!isAlive(u, t) || !isEnemy(state, u.side[i], u.side[t]));
  if (gone || (stepNo + u.slot[i]) % RETARGET_EVERY === 0) t = pickTarget(state, i, squad, info);
  if (!squad.engaged) t = -1;
  u.target[i] = t;
  return t;
}

/** One unit of a squad that still has its nerve. True while it is on the way to its place. */
function act(state, i, squad, info, stepNo, prevT, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  if (kind.name === 'ram' && squad.siege !== null && squad.siege !== undefined) {
    u.target[i] = -1; // a ram is for doors
    return keepPlace(state, i, squad, info, prevT, dt);
  }
  let t = target(state, i, squad, info, stepNo);
  // not looking for a fight, but one that walks up is answered
  if (t < 0 && !squad.engaged && info.gap <= kind.reach && kind.reach > 0) t = nearFoe(state, i);
  if (t >= 0) {
    if (kind.range && kind.reach > 0) shooter(state, i, t, squad, prevT, dt);
    else meleeFight(state, i, t, prevT, dt);
    return false;
  }
  if (squad.engaged && squad.order === 'attack') {
    // nobody it can get at: make for the enemy, breaking through if need be
    const foe = ctx.info[info.foe];
    goTo(state, i, foe.cx, foe.cz, kind.speed, false, prevT, dt);
    return false;
  }
  if (squad.engaged && squad.order === 'march') {
    halt(u, i);
    return false;
  }
  return keepPlace(state, i, squad, info, prevT, dt);
}

const waiting = [];

/** Every unit's turn. Returns, per squad, whether anyone is still on the way to their place. */
export function actUnits(state, dt) {
  const u = state.units;
  const { squads } = state;
  const stepNo = Math.round(state.t / STEP);
  for (let k = 0; k < squads.length; k++) waiting[k] = false;
  watchHorses(state);
  for (let i = 0; i < u.n; i++) {
    if (!isAlive(u, i)) continue; // the fallen are sweepFallen's
    const prevT = u.actT[i];
    u.actT[i] += dt;
    const k = ctx.squadOf[i];
    if (k < 0) {
      if (KIND_BY_ID[u.kind[i]].name === 'croc') croc(state, i, prevT, dt);
      continue; // another lane's unit: it only takes blows here
    }
    keepDry(state, i);
    const squad = squads[k];
    const { name } = KIND_BY_ID[u.kind[i]];
    if (climbing(state, i, squad)) continue;
    if (name === 'elephant') {
      howdah(state, i, dt);
      if (panicking(state, i, dt)) continue;
    } else if (name === 'cavalry') {
      gather(state, i, dt);
      if (!squad.broken && ridingThrough(state, i, dt)) continue;
    } else if (name === 'trebuchet' && !squad.broken && squad.order !== 'march' && squad.order !== 'fall_back') {
      if (trebuchet(state, i, squad, ctx.info[k], prevT, dt, keepPlace)) waiting[k] = true;
      continue;
    }
    if (busy(u, i, prevT)) {
      if (!squad.broken) setSpear(state, i);
      waiting[k] = true;
      continue;
    }
    if (squad.broken) {
      u.target[i] = -1;
      flee(state, i, squad, dt);
    } else {
      if (act(state, i, squad, ctx.info[k], stepNo, prevT, dt)) waiting[k] = true;
      setSpear(state, i);
    }
  }
  return waiting;
}

function kill(state, i, by) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  u.hp[i] = 0;
  u.act[i] = ACT.fall;
  u.actT[i] = 0; // from here sweepFallen owns it
  u.speed[i] = 0;
  u.target[i] = -1;
  if (kind.name === 'croc') crocDied(state, i);
  emit(state, 'death', u.x[i], u.z[i], { kind: kind.id, side: u.side[i], by });
  const winner = state.sides[by];
  if (!winner) return;
  winner.xp += kind.xp;
  emit(state, 'xp', u.x[i], u.z[i], { side: by, xp: kind.xp });
}

/** All of this step's blows at once, so neither side strikes first. `onDeath` gets the squad index. */
export function resolveDamage(state, onDeath) {
  const u = state.units;
  for (let i = 0; i < u.n; i++) {
    if ((!ctx.knockX[i] && !ctx.knockZ[i]) || !isAlive(u, i) || u.act[i] === ACT.climb) continue;
    tryStep(state, i, ctx.knockX[i], ctx.knockZ[i]);
    u.speed[i] = 0;
    u.act[i] = ACT.hit;
    u.actT[i] = 0;
  }
  for (let i = 0; i < u.n; i++) {
    if (!ctx.dmg[i] || !isAlive(u, i)) continue;
    u.hp[i] -= ctx.dmg[i];
    if (u.hp[i] <= 0) {
      kill(state, i, ctx.dmgBy[i]);
      if (ctx.squadOf[i] >= 0) onDeath(state, ctx.squadOf[i]);
    } else if (ctx.squadOf[i] >= 0 && (u.act[i] === ACT.idle || u.act[i] === ACT.walk || u.act[i] === ACT.run)) {
      setAct(u, i, ACT.hit);
      u.speed[i] = 0;
    }
  }
}
