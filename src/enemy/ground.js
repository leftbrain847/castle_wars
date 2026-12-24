// Where the enemy can stand: a coarse flood fill out from the castle. Cached outside `state`,
// since it can always be worked out again from the map and the castle's spot.
import { ENEMY } from '../config/enemy.js';

const cache = new WeakMap();

export function reach(map, castle) {
  let byCastle = cache.get(map);
  if (!byCastle) cache.set(map, (byCastle = new Map()));
  const key = `${castle.x},${castle.z}`;
  if (!byCastle.has(key)) byCastle.set(key, flood(map, castle));
  return byCastle.get(key);
}

function flood(map, castle) {
  const { cell, maxSlope } = ENEMY.ground;
  const min = map.min ?? -map.size / 2;
  const width = (map.max ?? min + map.size) - min;
  const n = Math.ceil(width / cell), step = width / n;
  const index = (v) => Math.max(0, Math.min(n - 1, Math.floor((v - min) / step)));
  const at = (i) => min + (i + 0.5) * step;
  // The real map marks every point a person can stand on; a bare test map is asked about water and slope.
  const open = map.walk
    ? (x, z) => map.walk[Math.round((z - min) / map.cell) * map.n + Math.round((x - min) / map.cell)] === 1
    : (x, z) => !map.isWater(x, z) && map.slope(x, z) <= maxSlope;
  const seen = new Uint8Array(n * n);
  const back = new Int32Array(n * n).fill(-1); // the square before this one, on the way home to the castle
  const queue = [index(castle.z) * n + index(castle.x)];
  seen[queue[0]] = 1;
  const cells = [], edge = [];
  const steps = new Uint16Array(n * n); // squares walked from the castle
  for (let head = 0; head < queue.length; head++) {
    const c = queue[head], i = c % n, j = (c - i) / n;
    const spot = { x: at(i), z: at(j) };
    cells.push(spot);
    const side = i === 0 ? 'west' : i === n - 1 ? 'east' : j === 0 ? 'north' : j === n - 1 ? 'south' : null;
    if (side && open(spot.x, spot.z)) edge.push({ ...spot, side, walk: steps[c] * step });
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || b < 0 || a >= n || b >= n || seen[b * n + a] || !open(at(a), at(b))) continue;
      seen[b * n + a] = 1;
      steps[b * n + a] = steps[c] + 1;
      back[b * n + a] = c;
      queue.push(b * n + a);
    }
  }
  // Cells come out nearest first, so the last one is the farthest walk from the castle.
  const far = { ...cells[cells.length - 1], side: 'inland', walk: 0 };
  /** Squares to walk through from (x, z) to the castle; empty if there is no way. */
  const way = (x, z) => {
    const list = [];
    for (let c = index(z) * n + index(x); c >= 0 && seen[c]; c = back[c]) list.push({ x: at(c % n), z: at((c - (c % n)) / n) });
    return list;
  };
  return { cells, way, edge: edge.length ? edge : [far], landlocked: !edge.length };
}

const above = (map, castle, x, z) => Math.abs(map.height(x, z) - map.height(castle.x, castle.z));

/** True where the castle stands well above (or below) this spot. */
export const uneven = (map, castle, x, z) => above(map, castle, x, z) > ENEMY.march.climb;

// The first spot on the way in from (x, z) that is level with the castle: the top of the ramp. Null if it is level already.
export function rampTop(map, castle, x, z) {
  if (!uneven(map, castle, x, z)) return null;
  const list = reach(map, castle).way(x, z);
  for (let i = list.length - 1; i >= 0; i--) if (uneven(map, castle, list[i].x, list[i].z)) return list[i + 1] ?? null;
  return null;
}

// The edge spots with the shortest walk in: `share` of them, so that nobody marches for minutes.
export function nearest(edge, share) {
  const byWalk = [...edge].sort((a, b) => a.walk - b.walk);
  return byWalk.slice(0, Math.max(1, Math.ceil(byWalk.length * share)));
}

// The spot in `spots` closest to `ideal` that keeps its distance from the ones already taken.
export function freeSpot(spots, ideal, taken) {
  const room = ENEMY.march.spacing;
  let best = null, bestD = Infinity, any = spots[0], anyD = Infinity;
  for (const s of spots) {
    const d = Math.hypot(s.x - ideal.x, s.z - ideal.z);
    if (d < anyD) { any = s; anyD = d; }
    if (d < bestD && taken.every((t) => Math.hypot(s.x - t.x, s.z - t.z) >= room)) { best = s; bestD = d; }
  }
  const spot = best ?? any;
  taken.push(spot);
  return { x: spot.x, z: spot.z };
}

// Where one squad gathers before the charge: outside the walls, on the side it came from.
export function rallySpot(map, castle, from, { slot, count, rear }, taken) {
  const m = ENEMY.march;
  const outer = Math.max(0, ...(castle.rings ?? []).map((ring) => ring.r));
  const dx = from.x - castle.x, dz = from.z - castle.z, len = Math.hypot(dx, dz) || 1;
  const far = uneven(map, castle, castle.x + (dx / len) * (outer + m.standOff), castle.z + (dz / len) * (outer + m.standOff));
  const out = outer + m.standOff + (rear ? m.rearBehind : 0) + (far ? m.belowHigh : 0);
  const along = (slot - (count - 1) / 2) * m.spacing;
  const ideal = {
    x: castle.x + (dx / len) * out - (dz / len) * along,
    z: castle.z + (dz / len) * out + (dx / len) * along,
  };
  return freeSpot(reach(map, castle).cells, ideal, taken);
}
