// siteReport(map, x, z): what a spot offers a castle. See docs/map.md.
// Heights are read from the ground itself, never from map.features, so dug or changed ground counts.
import { MAP, SITE } from '../config/map.js';
import { smooth } from './noise.js';

const WHY = {
  edge: 'Too close to the map’s edge.',
  water: 'That is in the water.',
  steep: 'Too steep to build here.',
  flat: 'Not enough flat ground here.',
  shut: 'No way in or out.',
};

const caches = new WeakMap();

/** Call after heights, water, walking or forest change. */
export function forgetSites(map) { caches.delete(map); }

// ---------- once per map ----------

// Metres from every grid point to the nearest water point (exact, Felzenszwalb and Huttenlocher).
function waterDistance(map) {
  const { n, cell, water } = map;
  const FAR = 1e12;
  const d = new Float64Array(n * n);
  for (let k = 0; k < n * n; k++) d[k] = water.mask[k] ? 0 : FAR;
  const f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const line = (start, stride) => {
    for (let q = 0; q < n; q++) f[q] = d[start + q * stride];
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s;
      for (;;) {
        const p = v[k];
        s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p));
        if (s > z[k]) break;
        k--;
      }
      v[++k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[start + q * stride] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let i = 0; i < n; i++) line(i, n);
  for (let j = 0; j < n; j++) line(j * n, 1);
  const out = new Float32Array(n * n);
  for (let k = 0; k < n * n; k++) out[k] = d[k] >= FAR / 2 ? Infinity : Math.sqrt(d[k]) * cell;
  return out;
}

// Running totals of forest density, so any square's mean is four reads.
function forestTotals(map) {
  const { n, forest } = map;
  const w = n + 1;
  const sum = new Float64Array(w * w);
  for (let j = 0; j < n; j++) {
    let row = 0;
    for (let i = 0; i < n; i++) {
      row += forest.density[j * n + i];
      sum[(j + 1) * w + i + 1] = sum[j * w + i + 1] + row;
    }
  }
  return sum;
}

// The judging grid: heights, what is level, and which neighbours a person can walk between.
const EAST = 1, SOUTH = 2, WEST = 4, NORTH = 8; // waysDown counts on this order

function gridOf(map) {
  const stride = Math.max(1, Math.round(SITE.step / map.cell));
  const m = Math.floor((map.n - 1) / stride) + 1;
  const step = stride * map.cell;
  const half = map.size / 2;
  const h = new Float32Array(m * m);
  const level = new Uint8Array(m * m);
  const link = new Uint8Array(m * m);
  const maxRise = MAP.maxWalkSlope * map.cell + 1e-5;
  const open = (from, to) => {
    let prev = from;
    for (let s = 1; s <= stride; s++) {
      const next = from + ((to - from) / stride) * s;
      if (!map.walk[next] || Math.abs(map.h[next] - map.h[prev]) > maxRise) return false;
      prev = next;
    }
    return !!map.walk[from];
  };
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) {
      const c = j * m + i, k = j * stride * map.n + i * stride;
      h[c] = map.h[k];
      level[c] = map.walk[k] && map.slope(-half + i * step, -half + j * step) <= SITE.levelSlope ? 1 : 0;
      if (i < m - 1 && open(k, k + stride)) { link[c] |= EAST; link[c + 1] |= WEST; }
      if (j < m - 1 && open(k, k + stride * map.n)) { link[c] |= SOUTH; link[c + m] |= NORTH; }
    }
  }
  return { m, step, h, level, link };
}

// 1 on the largest joined patch of the grid: the land attackers walk in over.
function mainLand({ m, link }) {
  const label = new Int32Array(m * m);
  const stack = new Int32Array(m * m);
  let id = 0, best = 0, most = 0;
  for (let start = 0; start < m * m; start++) {
    if (label[start] || !link[start]) continue;
    label[start] = ++id;
    stack[0] = start;
    let top = 1, size = 0;
    const visit = (q) => { if (!label[q]) { label[q] = id; stack[top++] = q; } };
    while (top) {
      const c = stack[--top];
      size++;
      if (link[c] & EAST) visit(c + 1);
      if (link[c] & WEST) visit(c - 1);
      if (link[c] & SOUTH) visit(c + m);
      if (link[c] & NORTH) visit(c - m);
    }
    if (size > most) { most = size; best = id; }
  }
  return Uint8Array.from(label, (l) => (l && l === best ? 1 : 0));
}

function cacheOf(map) {
  let c = caches.get(map);
  if (c) return c;
  const grid = gridOf(map);
  const { rings, samples } = SITE.around;
  const offsets = [];
  for (const r of rings) {
    for (let s = 0; s < samples; s++) {
      const a = ((s + (r === rings[1] ? 0.5 : 0)) * 2 * Math.PI) / samples;
      offsets.push(Math.sin(a) * r, Math.cos(a) * r);
    }
  }
  const rays = [];
  for (let s = 0; s < SITE.ways.rays; s++) {
    const a = (s * 2 * Math.PI) / SITE.ways.rays;
    rays.push(Math.sin(a), Math.cos(a));
  }
  let ringNodes = 0;
  const rr = Math.floor(SITE.startRing / grid.step);
  for (let j = -rr; j <= rr; j++) {
    for (let i = -rr; i <= rr; i++) if (Math.hypot(i, j) * grid.step <= SITE.startRing) ringNodes++;
  }
  const count = grid.m * grid.m;
  c = {
    grid, offsets, rays, ringNodes,
    main: mainLand(grid),
    water: waterDistance(map),
    forest: forestTotals(map),
    // scratch space, reused by every call
    seen: new Int32Array(count), stamp: 0,
    queue: new Int32Array(count),
    exits: new Int32Array(count),
    land: new Float64Array(offsets.length / 2),
  };
  caches.set(map, c);
  return c;
}

// ---------- each call ----------

// The grid point to start from: the nearest usable one at about the spot's own height.
function startNode({ grid }, half, x, z, h0, usable) {
  const { m, step, h } = grid;
  const i = Math.round((x + half) / step), j = Math.round((z + half) / step);
  let best = -1, bestCost = Infinity;
  for (let b = Math.max(0, j - 1); b <= Math.min(m - 1, j + 1); b++) {
    for (let a = Math.max(0, i - 1); a <= Math.min(m - 1, i + 1); a++) {
      const c = b * m + a;
      if (!usable[c] || Math.abs(h[c] - h0) > SITE.band) continue;
      const cost = Math.hypot(-half + a * step - x, -half + b * step - z) + 2 * Math.abs(h[c] - h0);
      if (cost < bestCost) { bestCost = cost; best = c; }
    }
  }
  return best;
}

// Metres above the middle value of the ground on rings well outside the site.
function heightAbove(map, c, x, z, h0) {
  const { offsets, land } = c;
  const half = map.size / 2;
  let count = 0;
  for (let p = 0; p < offsets.length; p += 2) {
    const a = x + offsets[p], b = z + offsets[p + 1];
    if (Math.abs(a) > half || Math.abs(b) > half) continue;
    const v = Math.max(map.water.level, map.height(a, b));
    let at = count++;
    while (at > 0 && land[at - 1] > v) { land[at] = land[at - 1]; at--; }
    land[at] = v;
  }
  if (!count) return 0;
  return h0 - (land[(count - 1) >> 1] + land[count >> 1]) / 2;
}

// Level ground joined to the spot, at about its height, within roomRadius. Also how much of it is near.
function roomAt(map, c, x, z, h0) {
  const { grid, seen, queue, ringNodes } = c;
  const { m, step, h, level, link } = grid;
  const half = map.size / 2;
  const start = startNode(c, half, x, z, h0, level);
  if (start < 0) return { room: 0, flat: 0 };
  const stamp = ++c.stamp;
  const far = SITE.roomRadius ** 2, near = SITE.startRing ** 2;
  let count = 1, close = 0;
  seen[start] = stamp;
  queue[0] = start;
  const visit = (q) => {
    if (seen[q] === stamp || !level[q] || Math.abs(h[q] - h0) > SITE.band) return;
    const dx = -half + (q % m) * step - x, dz = -half + Math.floor(q / m) * step - z;
    if (dx * dx + dz * dz > far) return;
    seen[q] = stamp;
    queue[count++] = q;
  };
  for (let head = 0; head < count; head++) {
    const q = queue[head];
    const dx = -half + (q % m) * step - x, dz = -half + Math.floor(q / m) * step - z;
    if (dx * dx + dz * dz <= near) close++;
    if (link[q] & EAST) visit(q + 1);
    if (link[q] & WEST) visit(q - 1);
    if (link[q] & SOUTH) visit(q + m);
    if (link[q] & NORTH) visit(q - m);
  }
  return { room: count * step * step, flat: Math.min(1, close / ringNodes) };
}

// Separate ways up onto the spot's ground. Walk everywhere not below it, note where a path drops
// away, then follow each path down: a ledge that ends at a cliff is not a way up.
// -1 if the spot's ground runs so far that it is just open land.
function waysDown(map, c, x, z, h0, height) {
  const { grid, seen, queue, exits } = c;
  const { m, step, h, link } = grid;
  const half = map.size / 2;
  const start = startNode(c, half, x, z, h0, link);
  if (start < 0) return 0;
  const s = SITE.ways;
  const top = ++c.stamp, down = ++c.stamp;
  const floor = h0 - s.drop, foot = h0 - Math.max(s.drop + s.least, height * s.down);
  const far = s.reach ** 2;
  const cap = s.area / (step * step);
  let count = 1, found = 0;
  seen[start] = top;
  queue[0] = start;
  for (let head = 0; head < count; head++) {
    const q = queue[head];
    let drops = false;
    for (let d = 0; d < 4; d++) {
      if (!(link[q] & (1 << d))) continue;
      const to = q + (d === 0 ? 1 : d === 1 ? m : d === 2 ? -1 : -m);
      if (h[to] < floor) { drops = true; continue; }
      if (seen[to] === top) continue;
      const dx = -half + (to % m) * step - x, dz = -half + Math.floor(to / m) * step - z;
      if (dx * dx + dz * dz > far) return -1;
      seen[to] = top;
      queue[count++] = to;
    }
    if (drops) exits[found++] = q;
    if (count > cap) return -1;
  }

  // Each joined stretch of slope between the top and its foot is one way, or more if it is wide.
  let ways = 0;
  for (let e = 0; e < found; e++) {
    let size = 0, upper = 0, lower = 0;
    const follow = (q) => {
      for (let d = 0; d < 4; d++) {
        if (!(link[q] & (1 << d))) continue;
        const to = q + (d === 0 ? 1 : d === 1 ? m : d === 2 ? -1 : -m);
        if (h[to] >= floor || h[to] < foot || seen[to] === down) continue;
        seen[to] = down;
        queue[size++] = to;
      }
    };
    follow(exits[e]);
    for (let head = 0; head < size; head++) {
      const q = queue[head];
      let above = false, below = false;
      for (let d = 0; d < 4; d++) {
        if (!(link[q] & (1 << d))) continue;
        const to = q + (d === 0 ? 1 : d === 1 ? m : d === 2 ? -1 : -m);
        if (seen[to] === top) above = true;
        if (h[to] < foot) below = true;
      }
      upper += above ? 1 : 0;
      lower += below ? 1 : 0;
      follow(q);
    }
    if (upper && lower) ways += Math.max(1, Math.round((Math.min(upper, lower) * step) / s.width));
  }
  return ways;
}

// On open land: the share of directions someone can walk straight in from.
function openWays(map, c, x, z) {
  const { rays } = c;
  const { n, cell, walk, h } = map;
  const half = map.size / 2;
  const { from, to, most } = SITE.ways;
  const rise = MAP.maxWalkSlope * SITE.step;
  let clear = 0;
  for (let r = 0; r < rays.length; r += 2) {
    let prev = NaN, d = from;
    for (; d <= to; d += SITE.step) {
      const a = x + rays[r] * d, b = z + rays[r + 1] * d;
      if (Math.abs(a) > half || Math.abs(b) > half) { d = to + 1; break; } // open to the map's edge
      const k = Math.round((b + half) / cell) * n + Math.round((a + half) / cell);
      if (!walk[k] || Math.abs(h[k] - prev) > rise) break;
      prev = h[k];
    }
    if (d > to) clear++;
  }
  return Math.round((clear / (rays.length / 2)) * most);
}

function forestAt(map, c, x, z) {
  const { n, cell } = map;
  const half = map.size / 2, w = n + 1;
  const at = (v) => Math.max(0, Math.min(n - 1, Math.round((v + half) / cell)));
  const r = SITE.forestRadius;
  const i0 = at(x - r), i1 = at(x + r) + 1, j0 = at(z - r), j1 = at(z + r) + 1;
  const s = c.forest;
  const total = s[j1 * w + i1] - s[j0 * w + i1] - s[j1 * w + i0] + s[j0 * w + i0];
  return Math.max(0, Math.min(1, total / ((i1 - i0) * (j1 - j0))));
}

function waterAt(map, c, x, z) {
  const { n, cell } = map;
  if (map.isWater(x, z)) return 0;
  const half = map.size / 2;
  const i = Math.max(0, Math.min(n - 1, Math.round((x + half) / cell)));
  const j = Math.max(0, Math.min(n - 1, Math.round((z + half) / cell)));
  // from the nearest grid point, corrected for how far the spot is from it
  const d = c.water[j * n + i];
  return d === Infinity ? d : Math.max(0, d + Math.hypot(x - (i * cell - half), z - (j * cell - half)) / 2);
}

function scoreOf(height, water, room, ways, flat) {
  const s = SITE.score, w = s.weight;
  const merit = w.height * smooth(s.height[0], s.height[1], height)
    + w.water * (1 - smooth(s.water[0], s.water[1], water))
    + w.ways * (1 - (Math.max(1, ways) - 1) / (SITE.ways.most - 1))
    + w.room * smooth(s.room[0], s.room[1], room)
    - s.sprawlCost * smooth(s.sprawl[0], s.sprawl[1], room);
  return Math.max(0, Math.min(1, merit * (1 - s.squeeze * (1 - flat))));
}

export function siteReport(map, x, z) {
  const c = cacheOf(map);
  const half = map.size / 2;
  // off the map (or not a number) reads as the nearest point on it, and is refused
  const px = Math.max(-half, Math.min(half, x || 0)), pz = Math.max(-half, Math.min(half, z || 0));
  const h0 = map.height(px, pz);

  const height = heightAbove(map, c, px, pz, h0);
  const water = waterAt(map, c, px, pz);
  const { room, flat } = roomAt(map, c, px, pz, h0);
  const forest = forestAt(map, c, px, pz);
  const down = waysDown(map, c, px, pz, h0, height);
  const ways = Math.min(SITE.ways.most, down < 0 ? openWays(map, c, px, pz) : down);

  const node = startNode(c, half, px, pz, h0, c.main);
  const limit = half - SITE.edge;
  let why = '';
  if (!(Math.abs(x) <= limit && Math.abs(z) <= limit)) why = WHY.edge;
  else if (map.isWater(px, pz)) why = WHY.water;
  else if (map.slope(px, pz) > SITE.maxSlope) why = WHY.steep;
  else if (flat < SITE.minFlat) why = WHY.flat;
  else if (node < 0 || ways === 0) why = WHY.shut;

  const ok = why === '';
  return { ok, why, score: ok ? scoreOf(height, water, room, ways, flat) : 0, height, water, room, forest, ways };
}
