// Crocodiles: they live in their castle's wet moat, swim round it, lunge at enemies at the water and rest.
import { CROC, FIGHT, KIND_BY_ID, KINDS } from '../config/battle.js';
import { ACT, addUnit } from './state.js';
import { ctx, eachNear, emitCapped, isEnemy } from './ctx.js';
import { moatOf, isWet, turn } from './moat.js';

const TAU = Math.PI * 2;

function homeOf(state, i) {
  const id = state.units.aux[i];
  for (let c = 0; c < state.castles.length; c++) if (state.castles[c].id === id) return state.castles[c];
  return null;
}

/** As many swim as the castle owns; the town buys them, and a dead one stays dead. */
export function spawnCrocs(state) {
  const u = state.units;
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (!(castle.crocs > 0)) continue;
    const moat = moatOf(castle);
    if (!moat || !isWet(state, castle)) continue;
    let have = 0;
    for (let i = 0; i < u.n; i++) if (u.kind[i] === KINDS.croc.id && u.hp[i] > 0 && u.aux[i] === castle.id) have++;
    for (let k = have; k < castle.crocs; k++) {
      const angle = (k / castle.crocs) * TAU;
      const i = addUnit(state, { kind: 'croc', side: castle.side, x: castle.x + Math.sin(angle) * moat.r, z: castle.z + Math.cos(angle) * moat.r, h: angle + Math.PI / 2 });
      if (i < 0) return;
      u.aux[i] = castle.id;
    }
  }
}

export function crocDied(state, i) {
  const castle = homeOf(state, i);
  if (castle && castle.crocs > 0) castle.crocs--;
}

const prey = { i: 0, castle: null, moat: null, best: -1, d: Infinity };

function sniff(state, j, d, arg) {
  const u = state.units;
  if (d >= arg.d || !isEnemy(state, u.side[arg.i], u.side[j])) return;
  const from = Math.hypot(ctx.px[j] - arg.castle.x, ctx.pz[j] - arg.castle.z);
  if (from < arg.moat.inner - CROC.bank || from > arg.moat.outer + CROC.bank) return;
  arg.best = j;
  arg.d = d;
}

/** Can the croc's jaws get to j from where it lies? Only people at the water or in it. */
function inJaws(state, i, j, castle, moat) {
  const u = state.units;
  const from = Math.hypot(ctx.px[j] - castle.x, ctx.pz[j] - castle.z);
  return from >= moat.inner - CROC.bank && from <= moat.outer + CROC.bank
    && Math.hypot(ctx.px[j] - u.x[i], ctx.pz[j] - u.z[i]) <= moat.width / 2 + CROC.lunge;
}

export function croc(state, i, prevT, dt) {
  const u = state.units;
  const kind = KIND_BY_ID[u.kind[i]];
  const castle = homeOf(state, i);
  const moat = castle && moatOf(castle);
  if (!moat) { u.speed[i] = 0; u.act[i] = ACT.idle; return; }
  u.timer[i] = Math.max(0, u.timer[i] - dt);
  if (u.act[i] === ACT.attack && u.actT[i] < kind.period) {
    const at = kind.period * FIGHT.blowAt;
    const t = u.target[i];
    if (prevT < at && u.actT[i] >= at && t >= 0 && u.hp[t] > 0 && inJaws(state, i, t, castle, moat)) {
      ctx.dmg[t] += Math.max(FIGHT.minDmg, kind.dmg - KIND_BY_ID[u.kind[t]].armour);
      ctx.dmgBy[t] = u.side[i];
      emitCapped(state, 'clash', ctx.px[t], ctx.pz[t]);
      u.timer[i] = CROC.restS;
    }
    u.speed[i] = 0;
    return;
  }
  const here = Math.atan2(u.x[i] - castle.x, u.z[i] - castle.z);
  let step = (kind.speed * dt) / moat.r; // lazing round
  let speed = kind.speed;
  u.target[i] = -1;
  if (u.timer[i] <= 0) {
    prey.i = i; prey.castle = castle; prey.moat = moat; prey.best = -1; prey.d = Infinity;
    eachNear(state, u.x[i], u.z[i], CROC.notice, sniff, prey);
    const t = prey.best;
    if (t >= 0) {
      if (inJaws(state, i, t, castle, moat)) {
        u.target[i] = t;
        u.act[i] = ACT.attack;
        u.actT[i] = 0;
        u.speed[i] = 0;
        u.h[i] = Math.atan2(ctx.px[t] - u.x[i], ctx.pz[t] - u.z[i]);
        return;
      }
      const off = turn(here, Math.atan2(ctx.px[t] - castle.x, ctx.pz[t] - castle.z));
      speed = kind.run;
      step = Math.max(-(speed * dt) / moat.r, Math.min((speed * dt) / moat.r, off));
    }
  }
  const angle = here + step;
  u.x[i] = castle.x + Math.sin(angle) * moat.r;
  u.z[i] = castle.z + Math.cos(angle) * moat.r;
  u.y[i] = state.map.height(u.x[i], u.z[i]);
  u.h[i] = angle + (step < 0 ? -Math.PI / 2 : Math.PI / 2);
  u.speed[i] = speed;
  u.act[i] = speed === kind.run ? ACT.run : ACT.walk;
}
