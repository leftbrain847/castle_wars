// The way a caravan goes, and points along it.
import { MOVE, TOWN } from '../config/town.js';
import { wallsOf } from '../map/path.js';
import { buildable, dist } from './util.js';

function straight(map, a, b) {
  const steps = Math.max(1, Math.ceil(dist(a.x, a.z, b.x, b.z) / MOVE.lineStep));
  for (let s = 0; s <= steps; s++) {
    const x = a.x + ((b.x - a.x) * s) / steps, z = a.z + ((b.z - a.z) * s) / steps;
    if (!map.inside(x, z) || map.isWater(x, z) || map.slope(x, z) > TOWN.maxSlope) return null;
  }
  return [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
}

// A point `by` metres from p towards q, no further than half way.
function toward(p, q, by) {
  const f = Math.min(0.5, by / (dist(p.x, p.z, q.x, q.z) || 1));
  return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f };
}

// Rounds each turn with a short curve, unless the curve would get wet.
function rounded(map, path) {
  const out = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const corner = path[i];
    const a = toward(corner, path[i - 1], MOVE.corner), b = toward(corner, path[i + 1], MOVE.corner);
    const curve = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * corner.x + t * t * b.x,
      z: (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * corner.z + t * t * b.z,
    }));
    if (curve.some((p) => map.isWater(p.x, p.z))) out.push(corner);
    else out.push(...curve);
  }
  out.push(path[path.length - 1]);
  return out;
}

/** Waypoints from a to b, or null if the caravan cannot get all the way. */
export function route(state, castle, a, b) {
  const find = state.systems?.findPath;
  if (!find) return straight(state.map, a, b);
  const blocks = state.castles.filter((c) => c !== castle).flatMap((c) => wallsOf(c, false));
  const path = find(state.map, a, b, blocks);
  if (!path?.length) return null;
  const end = path[path.length - 1];
  if (dist(end.x, end.z, b.x, b.z) > MOVE.shortOf) return null; // stops short of the spot
  return rounded(state.map, path.map((p) => ({ x: p.x, z: p.z })));
}

export function lengthOf(path) {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += dist(path[i - 1].x, path[i - 1].z, path[i].x, path[i].z);
  return total;
}

/** Writes the point `s` metres along the path into `out`. */
export function pointAt(path, s, out) {
  let left = Math.max(0, s);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const leg = dist(a.x, a.z, b.x, b.z);
    if (left <= leg && leg > 0) {
      out.x = a.x + ((b.x - a.x) * left) / leg;
      out.z = a.z + ((b.z - a.z) * left) / leg;
      return out;
    }
    left -= leg;
  }
  out.x = path[path.length - 1].x;
  out.z = path[path.length - 1].z;
  return out;
}
