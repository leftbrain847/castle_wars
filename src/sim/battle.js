// Minimal for now: marching squads walk to their flag in formation. No fighting yet.
import { KIND_BY_ID } from '../config/battle.js';
import { ACT, formationOffset, isAlive } from './state.js';

const offset = { x: 0, z: 0 };

function setAct(units, i, act) {
  if (units.act[i] === act) return;
  units.act[i] = act;
  units.actT[i] = 0;
}

function halt(units, i) {
  units.speed[i] = 0;
  if (units.act[i] === ACT.walk || units.act[i] === ACT.run) setAct(units, i, ACT.idle);
}

/** Moves one unit toward its place at the flag; true once it stands there. */
function walk(state, i, squad, dt) {
  const u = state.units;
  const stats = KIND_BY_ID[u.kind[i]];
  formationOffset(squad.size, u.slot[i], stats.spacing, squad.h, offset);
  u.goalX[i] = squad.flag.x + offset.x;
  u.goalZ[i] = squad.flag.z + offset.z;
  const dx = u.goalX[i] - u.x[i];
  const dz = u.goalZ[i] - u.z[i];
  const dist = Math.hypot(dx, dz);
  const stride = stats.speed * dt;
  const arrived = dist <= stride;
  if (arrived) {
    u.x[i] = u.goalX[i];
    u.z[i] = u.goalZ[i];
    u.h[i] = squad.h;
    halt(u, i);
  } else {
    u.x[i] += (dx / dist) * stride;
    u.z[i] += (dz / dist) * stride;
    u.h[i] = Math.atan2(dx, dz);
    u.speed[i] = stats.speed;
    setAct(u, i, ACT.walk);
  }
  u.y[i] = state.map.height(u.x[i], u.z[i]);
  return arrived;
}

function moveAnchor(squad, dt) {
  const dx = squad.flag.x - squad.x;
  const dz = squad.flag.z - squad.z;
  const dist = Math.hypot(dx, dz);
  const stride = KIND_BY_ID[squad.kind].speed * dt;
  const part = dist <= stride ? 1 : stride / dist;
  squad.x += dx * part;
  squad.z += dz * part;
}

export function battleStep(state, dt) {
  const u = state.units;
  for (let i = 0; i < u.n; i++) if (isAlive(u, i)) u.actT[i] += dt;
  for (let k = 0; k < state.squads.length; k++) {
    const squad = state.squads[k];
    const marching = squad.order === 'march' && squad.flag !== null;
    if (marching) moveAnchor(squad, dt);
    let arrived = true;
    for (let i = 0; i < u.n; i++) {
      if (u.squad[i] !== squad.id || !isAlive(u, i)) continue;
      if (!marching) halt(u, i);
      else if (!walk(state, i, squad, dt)) arrived = false;
    }
    if (marching && arrived) {
      squad.order = 'hold';
      squad.x = squad.flag.x;
      squad.z = squad.flag.z;
    }
  }
}
