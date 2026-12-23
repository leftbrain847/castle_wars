// Squads holding inside their walls answer an attack on them, and never sally out on their own.
import { GARRISON, KIND_BY_ID, WALL_SEGS } from '../config/battle.js';
import { press } from './walls.js';
import { ctx } from './ctx.js';

const TAU = Math.PI * 2;

/** The castle of its side that a holding squad is inside, or null. */
function wardOf(state, squad, info) {
  if (squad.broken || squad.order === 'march' || squad.order === 'fall_back') return null;
  const { castles } = state;
  const at = squad.post ?? squad;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    if (castle.side !== squad.side) continue;
    const ring = outer(castle);
    if (!ring) continue;
    const flag = squad.flag;
    if (flag && Math.hypot(flag.x - castle.x, flag.z - castle.z) >= ring.r) continue;
    if (squad.ward === castle.id) return castle;
    if (Math.hypot(at.x - castle.x, at.z - castle.z) < ring.r && Math.hypot(info.cx - castle.x, info.cz - castle.z) < ring.r) return castle;
  }
  return null;
}

/** The outermost standing ring. */
export function outer(castle) {
  let best = null;
  for (let n = 0; n < castle.rings.length; n++) {
    const ring = castle.rings[n];
    if (ring.wall !== 'none' && ring.segs && (!best || ring.r > best.r)) best = ring;
  }
  return best;
}

/** The stretch under attack: where most enemies are at the wall, holding on to `was` unless clearly beaten. */
function alarm(state, castle, was) {
  const c = state.castles.indexOf(castle) * WALL_SEGS;
  if (c < 0 || c >= press.length) return -1;
  let seg = -1;
  let most = 0;
  for (let s = 0; s < WALL_SEGS; s++) if (press[c + s] > most) { most = press[c + s]; seg = s; }
  if (was >= 0 && press[c + was] > 0 && press[c + was] * GARRISON.switchAt >= most) return was;
  return seg;
}

const near = (a, b) => {
  const d = Math.abs(a - b);
  return Math.min(d, WALL_SEGS - d) <= GARRISON.sameStretch;
};

function stand(squad, x, z, h) {
  squad.x = x;
  squad.z = z;
  squad.h = h;
  squad.settled = false;
  squad.dealt = -1;
  squad.wait = 0;
  squad.goal = null;
}

/** Sets `ward` on squads inside their walls and moves their post to the trouble, and back after. */
export function garrisons(state) {
  const { squads } = state;
  let turnAt = 0;
  for (let k = 0; k < squads.length; k++) {
    const squad = squads[k];
    const info = ctx.info[k];
    if (!info.n) continue;
    const castle = wardOf(state, squad, info);
    if (!castle) {
      squad.ward = null;
      squad.post = null;
      continue;
    }
    squad.ward = castle.id;
    const ring = outer(castle);
    const was = squad.post ? squad.alarm : -1;
    const seg = alarm(state, castle, was);
    if (seg < 0) {
      // quiet for a while before falling back to the old post
      if (squad.post && state.t - squad.alarmAt > GARRISON.calmS) {
        stand(squad, squad.post.x, squad.post.z, squad.post.h);
        squad.post = null;
        squad.alarm = -1;
      }
      continue;
    }
    const n = turnAt++;
    squad.alarmAt = state.t;
    // the neighbouring stretch is near enough: no need to shuffle along
    if (squad.post && near(squad.alarm, seg)) continue;
    squad.post ??= { x: squad.x, z: squad.z, h: squad.h };
    squad.alarm = seg;
    // squads take places side by side along the wall; bowmen stand further back
    const aside = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * GARRISON.spread;
    const angle = ((seg + 0.5) / ring.segs.length) * TAU + aside / ring.r;
    const kind = KIND_BY_ID[squad.kind];
    const back = kind.range ? GARRISON.archerBack : kind.radius + GARRISON.meleeBack;
    const r = Math.max(2, ring.r - back);
    stand(squad, castle.x + Math.sin(angle) * r, castle.z + Math.cos(angle) * r, angle);
  }
}

/** May a man of this squad go after someone at (x,z)? Garrisons keep to their side of the wall. */
export function inWard(state, squad, x, z) {
  if (squad.ward === null || squad.ward === undefined) return true;
  for (let c = 0; c < state.castles.length; c++) {
    const castle = state.castles[c];
    if (castle.id !== squad.ward) continue;
    const ring = outer(castle);
    return !ring || Math.hypot(x - castle.x, z - castle.z) <= ring.r + GARRISON.out;
  }
  return true;
}
