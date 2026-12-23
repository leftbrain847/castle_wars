// Is a map playable? Largest walkable area, plateau tops, map edges, roomy high ground by water.
import { MAP } from '../config/map.js';

// The largest 4-connected patch of walkable points.
function largestArea(walk, n) {
  const label = new Int32Array(n * n);
  const stack = new Int32Array(n * n);
  let best = 0, bestSize = 0, id = 0;
  for (let start = 0; start < n * n; start++) {
    if (!walk[start] || label[start]) continue;
    label[start] = ++id;
    stack[0] = start;
    let top = 1, size = 0;
    while (top) {
      const k = stack[--top];
      size++;
      const i = k % n;
      const visit = (q) => {
        if (walk[q] && !label[q]) { label[q] = id; stack[top++] = q; }
      };
      if (i > 0) visit(k - 1);
      if (i < n - 1) visit(k + 1);
      if (k >= n) visit(k - n);
      if (k < n * (n - 1)) visit(k + n);
    }
    if (size > bestSize) { bestSize = size; best = id; }
  }
  return { main: label.map((l) => (l && l === best ? 1 : 0)), size: bestSize };
}

// Every tier's top must belong to the main area.
function topsJoined(map, main) {
  const { n, h, cell, size } = map;
  const tiers = map.features.plateaus.flatMap((p) => p.tiers);
  return tiers.every((t) => {
    let on = 0, joined = 0;
    for (let k = 0; k < n * n; k++) {
      const x = -size / 2 + (k % n) * cell, z = -size / 2 + Math.floor(k / n) * cell;
      if (!map.walk[k] || Math.abs(h[k] - t.height) > 0.6 || Math.hypot(x - t.x, z - t.z) > t.r) continue;
      on++;
      joined += main[k];
    }
    return on > 0 && joined >= on * MAP.play.topShare;
  });
}

function touchesEdges(main, n) {
  const sides = [(i) => i, (i) => n * (n - 1) + i, (i) => i * n, (i) => i * n + n - 1];
  return sides.every((at) => {
    for (let i = 0; i < n; i++) if (main[at(i)]) return true;
    return false;
  });
}

// A flat, joined disc on a plateau or hill, with water close to its centre.
function roomByWater(map, main) {
  const { n, cell, size, h, water } = map;
  const p = MAP.play;
  const rr = Math.floor(p.flatRadius / cell), wr = Math.floor(p.waterDist / cell);
  const offsets = (r, radius) => {
    const out = [];
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) if (Math.hypot(i, j) * cell <= radius) out.push([i, j]);
    }
    return out;
  };
  const disc = offsets(rr, p.flatRadius), near = offsets(wr, p.waterDist);
  const inMap = (i, j) => i >= 0 && j >= 0 && i < n && j < n;
  const flat = (ci, cj) => {
    let lo = 1e9, hi = -1e9;
    for (const [di, dj] of disc) {
      const i = ci + di, j = cj + dj;
      if (!inMap(i, j) || !main[j * n + i]) return false;
      lo = Math.min(lo, h[j * n + i]);
      hi = Math.max(hi, h[j * n + i]);
      if (hi - lo > p.flatRange) return false;
    }
    return true;
  };
  const wet = (ci, cj) => near.some(([di, dj]) => inMap(ci + di, cj + dj) && water.mask[(cj + dj) * n + ci + di]);
  const high = [...map.features.plateaus, ...map.features.hills];
  return high.some((f) => {
    const fi = Math.round((f.x + size / 2) / cell), fj = Math.round((f.z + size / 2) / cell);
    const span = Math.ceil(f.r / cell);
    for (let dj = -span; dj <= span; dj += 2) {
      for (let di = -span; di <= span; di += 2) {
        const i = fi + di, j = fj + dj;
        if (inMap(i, j) && wet(i, j) && flat(i, j)) return true;
      }
    }
    return false;
  });
}

// Returns '' when the map is playable, else what is wrong with it.
export function fault(map) {
  const { main, size } = largestArea(map.walk, map.n);
  const land = map.n * map.n - map.water.mask.reduce((a, v) => a + v, 0);
  if (size < land * MAP.play.landShare) return 'walkable area too small';
  if (!touchesEdges(main, map.n)) return 'walkable area misses a map edge';
  if (!topsJoined(map, main)) return 'a plateau top is cut off';
  if (!roomByWater(map, main)) return 'no roomy high ground near water';
  return '';
}
