// Where castles can stand: flat, dry, joined spots, and the order an enemy takes them in.
import { SITES } from '../config/map.js';
import { TOWN } from '../config/town.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Grid points of the largest 4-connected walkable patch: the ground everyone shares.
function mainArea(walk, n) {
  const label = new Uint8Array(n * n); // 1 = seen, 2 = in the best patch so far
  let patch = new Int32Array(n * n), best = new Int32Array(n * n), bestSize = 0;
  for (let start = 0; start < n * n; start++) {
    if (!walk[start] || label[start]) continue;
    let size = 0;
    const visit = (k) => {
      if (walk[k] && !label[k]) { label[k] = 1; patch[size++] = k; }
    };
    visit(start);
    for (let head = 0; head < size; head++) {
      const k = patch[head], i = k % n;
      if (i > 0) visit(k - 1);
      if (i < n - 1) visit(k + 1);
      if (k >= n) visit(k - n);
      if (k < n * (n - 1)) visit(k + n);
    }
    if (size > bestSize) {
      for (let q = 0; q < bestSize; q++) label[best[q]] = 1;
      for (let q = 0; q < size; q++) label[patch[q]] = 2;
      [best, patch, bestSize] = [patch, best, size];
    }
  }
  return label;
}

// Grid offsets within the largest radius, nearest first. `every` 2 skips to every other point.
// Kept in flat arrays because the search walks them thousands of times.
function disc(n, cell, every) {
  const reach = Math.floor(SITES.radius[1] / cell);
  const list = [];
  for (let dj = -reach; dj <= reach; dj++) {
    for (let di = -reach; di <= reach; di++) {
      const d = Math.hypot(di, dj) * cell;
      if (di % every === 0 && dj % every === 0 && d <= SITES.radius[1]) list.push({ di, dj, d });
    }
  }
  list.sort((a, b) => a.d - b.d || a.dj - b.dj || a.di - b.di);
  return {
    at: Int32Array.from(list, (o) => o.dj * n + o.di),
    room: Float64Array.from(list, (o) => Math.floor(o.d - 0.01)), // just inside this point
  };
}

// Flat room round grid point k: how far out every point is buildable, joined and level with it.
// Centres are at least SITES.edge (not less than the largest radius) from the edge, so no offset wraps.
function roomAt(h, ground, offsets, k) {
  const { at, room } = offsets;
  const y = h[k], rise = SITES.rise;
  for (let o = 0; o < at.length; o++) {
    const q = k + at[o];
    if (!ground[q] || h[q] > y + rise || h[q] < y - rise) return room[o];
  }
  return SITES.radius[1];
}

// Metres a spot stands above the land round it.
function above(map, x, z) {
  let sum = 0;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    sum += map.height(x + Math.sin(a) * SITES.ringRadius, z + Math.cos(a) * SITES.ringRadius);
  }
  return map.height(x, z) - sum / 16;
}

function kindAt(map, x, z) {
  const y = map.height(x, z);
  const onTier = map.features.plateaus.some((p) => p.tiers.some((t) =>
    Math.abs(y - t.height) <= SITES.rise && Math.hypot(x - t.x, z - t.z) <= t.r + SITES.plateauReach));
  if (onTier) return 'plateau';
  return above(map, x, z) >= SITES.hillRise ? 'hill' : 'meadow';
}

// 0 to 1: height over the land, room, and water close by.
function strength(map, site) {
  const s = SITES.strength;
  const wet = map.water.lakes.some((l) => Math.hypot(site.x - l.x, site.z - l.z) - l.r <= s.water);
  return s.weight.rise * clamp01(above(map, site.x, site.z) / s.rise)
    + s.weight.room * clamp01(site.r / s.room)
    + s.weight.water * (wet ? 1 : 0);
}

// Takes the roomiest spots first, turn about from high and low ground, keeping them `gap` apart.
// Among spots about equally roomy it takes the one furthest from those already picked, so that
// wide open ground does not fill from one corner.
function pick(spots, gap, isHigh, exact) {
  const picked = [];
  const dead = new Set(); // spots that turned out too tight when measured in full
  const apart = (c) => picked.reduce((d, p) => Math.min(d, Math.hypot(p.x - c.x, p.z - c.z)), Infinity);
  const best = (high) => {
    let found = null, far = 0;
    for (const c of spots) {
      if (found && c.r < found.r - SITES.tie) break;
      if (dead.has(c)) continue;
      const d = apart(c);
      if (d < gap || isHigh(c) !== high || (found && d <= far)) continue;
      found = c;
      far = d;
    }
    return found;
  };
  for (let turn = 0, idle = 0; picked.length < SITES.count[1] && idle < 2; turn++) {
    let site = null;
    for (let c; !site && (c = best(turn % 2 === 0)); dead.add(c)) site = exact(c);
    if (site) picked.push(site);
    idle = site ? 0 : idle + 1;
  }
  return picked;
}

const known = new WeakMap(); // sites already worked out, by map

/** The map's castle sites, best first: [{ x, z, r, height, kind }]. Worked out on the first call. */
export function castleSites(map) {
  if (!known.has(map)) known.set(map, findSites(map));
  return known.get(map);
}

function findSites(map) {
  const { n, cell, size, h, walk } = map;
  const half = size / 2, [minR] = SITES.radius;
  // ground[k] = 1: joined to the main area and flat enough to build on
  const ground = mainArea(walk, n);
  // the same central differences as map.slope at a grid point, without the blending
  const limit = (TOWN.maxSlope * 2 * cell) ** 2;
  for (let k = 0; k < n * n; k++) {
    if (ground[k] !== 2) { ground[k] = 0; continue; }
    const i = k % n;
    const gx = i === 0 || i === n - 1 ? 0 : h[k + 1] - h[k - 1];
    const gz = k < n || k >= n * (n - 1) ? 0 : h[k + n] - h[k - n];
    ground[k] = gx * gx + gz * gz <= limit ? 1 : 0;
  }

  const quick = disc(n, cell, 2), full = disc(n, cell, 1);
  const first = Math.ceil(SITES.edge / cell), last = n - 1 - first;
  const spots = [];
  for (let j = first; j <= last; j += SITES.step) {
    for (let i = first; i <= last; i += SITES.step) {
      const k = j * n + i;
      if (!ground[k]) continue;
      const r = roomAt(h, ground, quick, k);
      if (r >= minR) spots.push({ k, r, x: i * cell - half, z: j * cell - half });
    }
  }
  spots.sort((a, b) => b.r - a.r || a.k - b.k);

  // worked out only for spots that get as far as being considered
  const kinds = new Map();
  const kindOf = (c) => {
    if (!kinds.has(c.k)) kinds.set(c.k, kindAt(map, c.x, c.z));
    return kinds.get(c.k);
  };
  const isHigh = (c) => kindOf(c) !== 'meadow';
  // the search skips points, so a chosen spot is measured again in full
  const exact = (c) => {
    const r = roomAt(h, ground, full, c.k);
    return r >= minR ? { x: c.x, z: c.z, r, height: h[c.k], kind: kindOf(c) } : null;
  };

  let sites = [];
  for (const gap of SITES.spacing) {
    sites = pick(spots, gap, isHigh, exact);
    if (sites.length >= SITES.count[0]) break;
  }
  const score = new Map(sites.map((s) => [s, strength(map, s)]));
  return sites.sort((a, b) => score.get(b) - score.get(a) || a.z - b.z || a.x - b.x);
}

// How much further off to stay from a castle that has grown past its first ring.
const grown = (castle) => {
  if (castle.kind) return 0; // one of our own sites: its r is open room, not walls
  const r = Math.max(castle.r ?? 0, ...(castle.rings ?? []).map((ring) => ring.r));
  return Math.max(0, r - TOWN.startRing);
};

/**
 * The sites in the order an enemy should use them. `home` is the player's castle and `taken` the
 * others standing: { x, z } plus `rings` or `r` if grown. None is nearer to any of them than the
 * first distance of SITES.enemy.near; if fewer than `atLeast` are that far off, the distance is
 * eased a step at a time and the sites that needed it carry `close: true`.
 */
export function enemySites(map, home, taken = [], sites = castleSites(map)) {
  const c = SITES.enemy;
  const castles = [home, ...taken];
  const spare = sites.map((site) => ({
    site,
    // metres of room to every castle, after allowing for its size
    clear: Math.min(...castles.map((o) => Math.hypot(site.x - o.x, site.z - o.z) - grown(o))),
    value: c.weight.fair * clamp01(1 - Math.abs(Math.hypot(site.x - home.x, site.z - home.z) - c.fair) / c.fair)
      + c.weight.strong * strength(map, site),
  }));
  let fit = [];
  for (const near of c.near) {
    fit = spare.filter((s) => s.clear >= near);
    if (fit.length >= c.atLeast) break;
  }
  const far = c.near[0];
  return fit
    .sort((a, b) => (b.clear >= far) - (a.clear >= far) || b.value - a.value || a.site.z - b.site.z || a.site.x - b.site.x)
    .map((s) => (s.clear >= far ? { ...s.site } : { ...s.site, close: true }));
}
