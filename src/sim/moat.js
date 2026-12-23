// The moat: a ring of ground outside the wall. A wet one is crossed at a lowered bridge or where it has been
// filled; a dry one is waded, slowly. The town writes castle.moat as 0..1; { r, width, done, wet } works too.
import { MOAT, WALL } from '../config/battle.js';
import { ctx, eachNear, isEnemy } from './ctx.js';
import { emit } from './state.js';

const TAU = Math.PI * 2;
export const turn = (from, to) => {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
};

// Derived from the castle and the map, so never saved.
const shapes = new WeakMap();
const fedCache = new WeakMap();

function outerR(castle) {
  let r = 0;
  for (let n = 0; n < castle.rings.length; n++) if (castle.rings[n].r > r) r = castle.rings[n].r;
  return r;
}

/** The finished moat of a castle as { r, width, inner, outer }, or null. A shared object per castle. */
export function moatOf(castle) {
  const m = castle.moat;
  if (!m) return null;
  const own = typeof m === 'object';
  if (!((own ? m.done : Number(m)) >= 1)) return null;
  let out = shapes.get(castle);
  if (!out) shapes.set(castle, (out = { r: 0, width: 0, inner: 0, outer: 0 }));
  out.width = (own && m.width) || MOAT.width;
  out.r = (own && m.r) || outerR(castle) + MOAT.gap + out.width / 2;
  out.inner = out.r - out.width / 2;
  out.outer = out.r + out.width / 2;
  return out;
}

/** Is there water near enough to fill it? A moat or castle that says `wet` is believed. */
export function isWet(state, castle) {
  const said = castle.moat?.wet ?? castle.wet;
  if (said !== undefined) return said;
  let memo = fedCache.get(castle);
  if (memo && memo.x === castle.x && memo.z === castle.z && memo.map === state.map) return memo.wet;
  const from = outerR(castle);
  let wet = false;
  for (let r = from; r <= from + MOAT.feed && !wet; r += MOAT.probe) {
    for (let a = 0; a < TAU && !wet; a += MOAT.probe / r) {
      wet = state.map.isWater(castle.x + Math.sin(a) * r, castle.z + Math.cos(a) * r);
    }
  }
  fedCache.set(castle, (memo = { x: castle.x, z: castle.z, map: state.map, wet }));
  return wet;
}

export function atGateOf(castle, angle, r, half) {
  for (let n = 0; n < castle.rings.length; n++) {
    const { gates } = castle.rings[n];
    for (let g = 0; g < gates.length; g++) if (Math.abs(turn(gates[g], angle)) * r <= half) return true;
  }
  return false;
}

export const filledAt = (castle, moat, angle) => castle.fill !== undefined && castle.fill.done >= 1
  && Math.abs(turn(castle.fill.angle, angle)) * moat.r <= MOAT.fillHalf;

/** May anyone step onto the moat at this angle? The bridge serves whoever is on it while it is down. */
export function crossable(state, castle, moat, angle) {
  return !isWet(state, castle) || filledAt(castle, moat, angle)
    || ((castle.bridge ?? 1) >= 0.5 && atGateOf(castle, angle, moat.r, MOAT.bridgeHalf));
}

/** Whether a step from a to b goes into water it may not. Someone already in it may always get out. */
export function moatBlocks(state, ax, az, bx, bz) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    const moat = moatOf(castle);
    if (!moat) continue;
    const db = Math.hypot(bx - castle.x, bz - castle.z);
    if (db <= moat.inner || db >= moat.outer) {
      // no stepping clean over it either
      const da = Math.hypot(ax - castle.x, az - castle.z);
      if (!((da <= moat.inner && db >= moat.outer) || (da >= moat.outer && db <= moat.inner))) continue;
    }
    if (crossable(state, castle, moat, Math.atan2(bx - castle.x, bz - castle.z))) continue;
    const da = Math.hypot(ax - castle.x, az - castle.z);
    const wasIn = da > moat.inner && da < moat.outer;
    if (!wasIn || crossable(state, castle, moat, Math.atan2(ax - castle.x, az - castle.z))) return true;
  }
  return false;
}

/** Share of walking speed kept at (x,z): wading a dry moat is slow. */
export function moatDrag(state, x, z) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const moat = moatOf(castles[c]);
    if (!moat || isWet(state, castles[c])) continue;
    const d = Math.hypot(x - castles[c].x, z - castles[c].z);
    if (d > moat.inner && d < moat.outer) return MOAT.wade;
  }
  return 1;
}

function ownNearGate(state, castle, moat, ringR) {
  near.side = castle.side;
  near.castle = castle;
  near.min = ringR;
  near.found = false;
  for (let n = 0; n < castle.rings.length && !near.found; n++) {
    const { gates } = castle.rings[n];
    for (let g = 0; g < gates.length && !near.found; g++) {
      const x = castle.x + Math.sin(gates[g]) * moat.outer;
      const z = castle.z + Math.cos(gates[g]) * moat.outer;
      eachNear(state, x, z, MOAT.ownNear, seen, near);
    }
  }
  return near.found;
}
const near = { side: 0, castle: null, min: 0, found: false };
function seen(state, j, d, arg) {
  const u = state.units;
  if (u.side[j] === arg.side && u.squad[j] >= 0
    && Math.hypot(ctx.px[j] - arg.castle.x, ctx.pz[j] - arg.castle.z) > arg.min) arg.found = true;
}

/** The bridge goes up when enemies are close and none of its own is coming in; down again after. */
export function bridges(state, dt) {
  const { castles, squads } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    const moat = moatOf(castle);
    if (!moat) continue;
    let threat = false;
    for (let k = 0; k < squads.length && !threat; k++) {
      const info = ctx.info[k];
      if (!info.n || squads[k].broken || !isEnemy(state, castle.side, squads[k].side)) continue;
      threat = Math.hypot(info.cx - castle.x, info.cz - castle.z) - info.rad <= moat.outer + MOAT.close;
    }
    const want = threat && !ownNearGate(state, castle, moat, outerR(castle)) ? 0 : 1;
    const at = castle.bridge ?? 1;
    castle.bridge = want > at ? Math.min(want, at + dt / MOAT.liftS) : Math.max(want, at - dt / MOAT.liftS);
  }
}

const way = { x: 0, z: 0, fill: null };
function onCircle(castle, angle, r) {
  way.x = castle.x + Math.sin(angle) * r;
  way.z = castle.z + Math.cos(angle) * r;
  return way;
}

/**
 * Where to walk when the moat lies between (x,z) and (gx,gz): round to a bridge or the filled place, or to the
 * bank where the filling is being done (`fill` set). Null when the moat is not in the way. A shared object.
 */
export function moatWay(state, side, x, z, gx, gz) {
  const { castles } = state;
  for (let c = 0; c < castles.length; c++) {
    const castle = castles[c];
    const moat = moatOf(castle);
    if (!moat || !isWet(state, castle)) continue;
    const d = Math.hypot(x - castle.x, z - castle.z);
    const goal = Math.hypot(gx - castle.x, gz - castle.z);
    const goingIn = d > moat.inner + 0.05 && goal < moat.outer - 0.05 && goal < d;
    const goingOut = d < moat.outer - 0.05 && goal > moat.inner + 0.05 && goal > d;
    if (!goingIn && !goingOut) continue;
    const here = Math.atan2(x - castle.x, z - castle.z);
    const friend = !isEnemy(state, side, castle.side);
    let at = null;
    let best = Infinity;
    for (let n = 0; n < castle.rings.length; n++) {
      const { gates } = castle.rings[n];
      for (let g = 0; g < gates.length; g++) {
        // its own side will wait at a raised bridge: coming near brings it down
        if (!friend && (castle.bridge ?? 1) < 0.5) continue;
        const off = Math.abs(turn(here, gates[g]));
        if (off < best) { best = off; at = gates[g]; }
      }
    }
    if (castle.fill?.done >= 1) {
      const off = Math.abs(turn(here, castle.fill.angle));
      if (off < best) { best = off; at = castle.fill.angle; }
    }
    way.fill = null;
    if (at === null) {
      // nowhere to cross: fill it, all at one place, starting where the first man stands
      castle.fill ??= { angle: here, done: 0 };
      at = castle.fill.angle;
      way.fill = castle;
    }
    const off = turn(here, at);
    const aligned = Math.abs(off) * moat.r <= 1;
    const inBand = d > moat.inner && d < moat.outer;
    const bank = goingIn ? moat.outer + MOAT.bank : moat.inner - MOAT.bank;
    if (aligned || inBand) {
      // across (or out of the water)
      if (!way.fill) return onCircle(castle, at, goingIn ? moat.inner - MOAT.bank : moat.outer + MOAT.bank);
      return onCircle(castle, at, bank);
    }
    way.fill = null;
    const arc = WALL.arcStep / 2;
    return onCircle(castle, here + Math.max(-arc, Math.min(arc, off)), goingIn ? moat.outer + MOAT.bank + 0.5 : moat.inner - MOAT.bank);
  }
  return null;
}

/** One man's work on the fill; reports when the way is made. */
export function fillMoat(state, castle, dt) {
  const { fill } = castle;
  if (!fill || fill.done >= 1) return;
  fill.done = Math.min(1, fill.done + dt / MOAT.fillWork);
  if (fill.done < 1) return;
  const r = moatOf(castle)?.r ?? 0;
  emit(state, 'moat_filled', castle.x + Math.sin(fill.angle) * r, castle.z + Math.cos(fill.angle) * r, { castle: castle.id });
}
