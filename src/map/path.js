// Finding ways over the ground and around walls (lane MG).
// The ground becomes a grid graph once per map; each wall layout is a mask laid on top of it.
// findPath runs A* for one walker, makeField runs Dijkstra outward from a target for a crowd.
import { MAP, PATHS } from '../config/map.js';

// Eight directions; d ^ 4 points the opposite way.
const DI = [1, 1, 0, -1, -1, -1, 0, 1];
const DJ = [0, 1, 1, 1, 0, -1, -1, -1];
const NONE = 255;
const EPS = 1e-9;
const TAU = Math.PI * 2;

// ---------- ground (cached per map) ----------

const grounds = new WeakMap();
const changed = new WeakSet(); // maps whose ground is no longer as makeMap left it

function groundOf(map) {
  let g = grounds.get(map);
  if (g) return g;
  const stride = Math.max(1, Math.round(PATHS.coarse / map.cell));
  const m = Math.floor((map.n - 1) / stride) + 1;
  const count = m * m;
  g = {
    map, stride, m, count,
    step: stride * map.cell,
    half: map.size / 2,
    maxRise: MAP.maxWalkSlope * map.cell + 1e-5, // between neighbouring height points
    offset: DI.map((di, d) => DJ[d] * m + di),
    cost: new Float32Array(count * 8).fill(Infinity),
    walls: new Map(),
    heap: makeHeap(count),
    g: new Float32Array(count),
    from: new Uint8Array(count),
  };
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < m; i++) {
      for (let d = 0; d < 4; d++) { // the other four are the same edges seen from the far end
        const a = i + DI[d], b = j + DJ[d];
        if (a < 0 || b < 0 || a >= m || b >= m) continue;
        edge(g, j * m + i, i, j, d, a, b);
      }
    }
  }
  // ways[k]: bit d is set when the ground lets you leave node k in direction d
  g.ways = new Uint8Array(count);
  for (let k = 0; k < count; k++) {
    for (let d = 0; d < 8; d++) if (g.cost[k * 8 + d] !== Infinity) g.ways[k] |= 1 << d;
  }
  grounds.set(map, g);
  return g;
}

// An edge is open only if every height point in the box it spans can be stood on (so no corner
// cutting) and no step along it is too steep.
function edge(g, k, i, j, d, a, b) {
  const { map, stride, cost, step } = g;
  const { n, walk, h } = map;
  const x0 = Math.min(i, a) * stride, x1 = Math.max(i, a) * stride;
  const z0 = Math.min(j, b) * stride, z1 = Math.max(j, b) * stride;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!walk[z * n + x]) return;
  const run = DI[d] && DJ[d] ? Math.SQRT2 : 1;
  let prev = j * stride * n + i * stride;
  let up = 0, down = 0, wood = map.forest.density[prev];
  for (let s = 1; s <= stride; s++) {
    const next = (j * stride + DJ[d] * s) * n + i * stride + DI[d] * s;
    const rise = h[next] - h[prev];
    if (Math.abs(rise) > g.maxRise * run) return;
    if (rise > 0) up += rise; else down -= rise;
    wood += map.forest.density[next];
    prev = next;
  }
  const length = step * run;
  const thick = 1 + PATHS.forest * wood / (stride + 1);
  const other = b * g.m + a;
  cost[k * 8 + d] = (length + PATHS.climb * up) * thick;
  cost[other * 8 + (d ^ 4)] = (length + PATHS.climb * down) * thick;
}

// ---------- walls ----------

// Is this point in a wall, keeping PATHS.clearance away from stone and gate posts?
function inBlock(b, x, z) {
  const room = PATHS.clearance;
  const dx = x - b.x, dz = z - b.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (b.solid) return d <= b.r + room;
  if (Math.abs(d - b.r) > (b.thick ?? PATHS.thick) / 2 + room) return false;
  const open = (b.gateWidth ?? PATHS.gateWidth) / 2 - room;
  const gates = b.gates;
  for (let n = 0; gates && n < gates.length; n++) {
    const sx = Math.sin(gates[n]), sz = Math.cos(gates[n]);
    if (dx * sx + dz * sz > 0 && Math.abs(dx * sz - dz * sx) < open) return false;
  }
  return !(b.segs && inBreach(b, dx, dz, d));
}

// Has the wall fallen here? segs are hit points of equal parts, part 0 starting at +z and running
// towards +x (as in the sim's rings). Room is kept from parts still standing on either side.
function inBreach(b, dx, dz, d) {
  const parts = b.segs.length, wide = TAU / parts;
  const angle = (Math.atan2(dx, dz) + TAU) % TAU;
  const at = Math.min(parts - 1, Math.floor(angle / wide));
  if (b.segs[at] > 0) return false;
  const along = (angle - at * wide) * d, room = PATHS.clearance;
  return (along >= room || b.segs[(at + parts - 1) % parts] <= 0)
    && (wide * d - along >= room || b.segs[(at + 1) % parts] <= 0);
}

function inWall(blocks, x, z) {
  for (let n = 0; n < blocks.length; n++) if (inBlock(blocks[n], x, z)) return true;
  return false;
}

// Does the straight line from (ax,az) to (bx,bz) touch a wall?
function crossesWall(blocks, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const len2 = vx * vx + vz * vz;
  for (const b of blocks) {
    const half = b.solid ? 0 : (b.thick ?? PATHS.thick) / 2;
    const outer = b.r + half + PATHS.clearance;
    const t = len2 ? Math.max(0, Math.min(1, ((b.x - ax) * vx + (b.z - az) * vz) / len2)) : 0;
    if (Math.hypot(ax + vx * t - b.x, az + vz * t - b.z) > outer) continue; // passes outside
    if (!b.solid) {
      const inner = b.r - half - PATHS.clearance;
      if (Math.hypot(ax - b.x, az - b.z) < inner && Math.hypot(bx - b.x, bz - b.z) < inner) continue;
    }
    const steps = Math.max(1, Math.ceil(Math.sqrt(len2) / PATHS.sample));
    for (let s = 0; s <= steps; s++) if (inBlock(b, ax + vx * s / steps, az + vz * s / steps)) return true;
  }
  return false;
}

// Is there a ring wall between two points, other than through its gate? Used for someone standing
// too close to a wall, who must step away on their own side of it.
function wallBetween(blocks, ax, az, bx, bz) {
  for (const b of blocks) {
    if (b.solid) continue;
    const aIn = Math.hypot(ax - b.x, az - b.z) < b.r;
    if (aIn === Math.hypot(bx - b.x, bz - b.z) < b.r) continue;
    let near = 0, far = 1; // close in on where the line meets the middle of the wall
    for (let n = 0; n < 12; n++) {
      const t = (near + far) / 2;
      if (Math.hypot(ax + (bx - ax) * t - b.x, az + (bz - az) * t - b.z) < b.r === aIn) near = t; else far = t;
    }
    if (inBlock(b, ax + (bx - ax) * near, az + (bz - az) * near)) return true;
  }
  return false;
}

const signature = (blocks) => blocks.map((b) => (b.solid
  ? `d${b.x},${b.z},${b.r}`
  : `r${b.x},${b.z},${b.r},${b.thick},${b.gateWidth},${(b.gates ?? []).join(':')},${(b.segs ?? []).map((hp) => (hp > 0 ? 1 : 0)).join('')}`)).join(';');

// The ground with one wall layout on it: which edges are shut and which nodes connect.
function layer(g, blocks) {
  const key = signature(blocks);
  let w = g.walls.get(key);
  if (w) return w;
  const { m, count, step, half, cost, offset } = g;
  const shut = new Uint8Array(count); // bit d: the edge in direction d crosses a wall
  for (const b of blocks) {
    const reach = (b.solid ? 0 : (b.thick ?? PATHS.thick) / 2) + PATHS.clearance + step * 1.5;
    const outer = b.r + reach;
    const clampI = (v) => Math.max(0, Math.min(m - 1, v));
    for (let j = clampI(Math.floor((b.z - outer + half) / step)); j <= clampI(Math.ceil((b.z + outer + half) / step)); j++) {
      for (let i = clampI(Math.floor((b.x - outer + half) / step)); i <= clampI(Math.ceil((b.x + outer + half) / step)); i++) {
        const x = i * step - half, z = j * step - half;
        const d0 = Math.hypot(x - b.x, z - b.z);
        if (d0 > outer || (!b.solid && d0 < b.r - reach)) continue;
        const k = j * m + i;
        for (let d = 0; d < 8; d++) {
          if (cost[k * 8 + d] === Infinity || shut[k] & (1 << d)) continue;
          if (crossesWall([b], x, z, x + DI[d] * step, z + DJ[d] * step)) {
            shut[k] |= 1 << d;
            shut[k + offset[d]] |= 1 << (d ^ 4);
          }
        }
      }
    }
  }
  // What is left to walk on: the ground's own ways, less those a wall shuts.
  const ways = new Uint8Array(count), open = new Uint8Array(count); // open: all eight ways
  for (let k = 0; k < count; k++) {
    ways[k] = g.ways[k] & ~shut[k];
    open[k] = ways[k] === 255 ? 1 : 0;
  }
  // Label the connected areas, so "can a reach b" costs nothing later. 0 = nowhere to go from here.
  // A node with ways out is always standable; one with none still counts if a person fits there.
  const area = new Int32Array(count);
  const stack = g.heap.items; // scratch space, idle between searches
  const o0 = offset[0], o1 = offset[1], o2 = offset[2], o3 = offset[3];
  let areas = 0;
  for (let start = 0; start < count; start++) {
    if (area[start] || !g.map.walk[nodePoint(g, start)] || !isStandable(g, blocks, start)) continue;
    area[start] = ++areas;
    if (!ways[start]) continue;
    let top = 0;
    stack[top++] = start;
    while (top) {
      const k = stack[--top], w8 = ways[k];
      let q;
      if (w8 & 1 && !area[q = k + o0]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 2 && !area[q = k + o1]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 4 && !area[q = k + o2]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 8 && !area[q = k + o3]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 16 && !area[q = k - o0]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 32 && !area[q = k - o1]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 64 && !area[q = k - o2]) { area[q] = areas; stack[top++] = q; }
      if (w8 & 128 && !area[q = k - o3]) { area[q] = areas; stack[top++] = q; }
    }
  }
  w = { blocks: blocks.map((b) => ({ ...b, gates: b.gates && [...b.gates], segs: b.segs && [...b.segs] })), shut, area, open };
  if (g.walls.size >= PATHS.keepWalls) g.walls.delete(g.walls.keys().next().value);
  g.walls.set(key, w);
  return w;
}

const nodePoint = (g, k) => Math.floor(k / g.m) * g.stride * g.map.n + (k % g.m) * g.stride;

function isStandable(g, blocks, k) {
  const i = k % g.m, j = (k - i) / g.m;
  return g.map.walk[j * g.stride * g.map.n + i * g.stride] === 1
    && !inWall(blocks, i * g.step - g.half, j * g.step - g.half);
}

// ---------- straight lines ----------

const nodeX = (g, k) => (k % g.m) * g.step - g.half;
const nodeZ = (g, k) => Math.floor(k / g.m) * g.step - g.half;

function standsAt(g, blocks, x, z) {
  const { n, cell, walk } = g.map;
  const i = Math.round((x + g.half) / cell), j = Math.round((z + g.half) / cell);
  return i >= 0 && j >= 0 && i < n && j < n && walk[j * n + i] === 1 && !inWall(blocks, x, z);
}

// Visits every height point's square that the line passes through, both ones at an exact corner.
function groundClear(g, ax, az, bx, bz) {
  const { n, cell, walk, h } = g.map;
  const u0 = (ax + g.half) / cell + 0.5, v0 = (az + g.half) / cell + 0.5;
  const u1 = (bx + g.half) / cell + 0.5, v1 = (bz + g.half) / cell + 0.5;
  let i = Math.floor(u0), j = Math.floor(v0);
  if (u0 < 0 || v0 < 0 || u1 < 0 || v1 < 0 || u0 >= n || v0 >= n || u1 >= n || v1 >= n || !walk[j * n + i]) return false;
  const du = u1 - u0, dv = v1 - v0;
  const si = du > 0 ? 1 : -1, sj = dv > 0 ? 1 : -1;
  const ti = du ? Math.abs(1 / du) : Infinity, tj = dv ? Math.abs(1 / dv) : Infinity;
  let nextI = du ? (du > 0 ? i + 1 - u0 : u0 - i) * ti : Infinity;
  let nextJ = dv ? (dv > 0 ? j + 1 - v0 : v0 - j) * tj : Infinity;
  const endI = Math.floor(u1), endJ = Math.floor(v1);
  let at = j * n + i;
  for (let guard = Math.abs(endI - i) + Math.abs(endJ - j); guard > 0; guard--) {
    let run = 1;
    if (Math.abs(nextI - nextJ) < EPS) {
      if (!walk[j * n + i + si] || !walk[(j + sj) * n + i]) return false;
      i += si; j += sj; nextI += ti; nextJ += tj;
      run = Math.SQRT2; guard--;
    } else if (nextI < nextJ) {
      i += si; nextI += ti;
    } else {
      j += sj; nextJ += tj;
    }
    const to = j * n + i;
    if (!walk[to] || Math.abs(h[to] - h[at]) > g.maxRise * run) return false;
    at = to;
  }
  return true;
}

const clear = (g, blocks, ax, az, bx, bz) =>
  groundClear(g, ax, az, bx, bz) && !crossesWall(blocks, ax, az, bx, bz);

// Cost of walking a straight line, on the same terms as the grid edges.
function lineCost(g, ax, az, bx, bz) {
  const { n, cell, h, forest } = g.map;
  const length = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(1, Math.ceil(length / cell));
  let total = 0, prev = 0;
  for (let s = 0; s <= steps; s++) {
    const x = ax + (bx - ax) * s / steps, z = az + (bz - az) * s / steps;
    const k = Math.round((z + g.half) / cell) * n + Math.round((x + g.half) / cell);
    if (s) total += (length / steps + PATHS.climb * Math.max(0, h[k] - h[prev])) * (1 + PATHS.forest * forest.density[k]);
    prev = k;
  }
  return total;
}

// ---------- picking nodes ----------

// The node nearest (x,z) that passes `ok`, looking no further than `limit` metres; -1 if none.
function nearestNode(g, x, z, limit, ok) {
  const { m, step, half } = g;
  const ci = Math.max(0, Math.min(m - 1, Math.round((x + half) / step)));
  const cj = Math.max(0, Math.min(m - 1, Math.round((z + half) / step)));
  let best = -1, bestD = limit * limit;
  const look = (i, j) => {
    if (i < 0 || j < 0 || i >= m || j >= m) return;
    const d = (i * step - half - x) ** 2 + (j * step - half - z) ** 2;
    if (d <= bestD && (best < 0 || d < bestD) && ok(j * m + i)) { best = j * m + i; bestD = d; }
  };
  for (let r = 0; r < m; r++) {
    if (r > 0 && ((r - 1) * step) ** 2 > bestD) break;
    if (r === 0) { look(ci, cj); continue; }
    for (let s = -r; s <= r; s++) { look(ci + s, cj - r); look(ci + s, cj + r); }
    for (let s = -r + 1; s < r; s++) { look(ci - r, cj + s); look(ci + r, cj + s); }
  }
  return best;
}

const canLeave = (g, w, k) => {
  for (let d = 0; d < 8; d++) if (g.cost[k * 8 + d] !== Infinity && !(w.shut[k] & (1 << d))) return true;
  return false;
};

// A node that can be walked to in a straight line from (x,z).
const linkNode = (g, w, x, z, area) => nearestNode(g, x, z, g.step * 2, (k) =>
  w.area[k] > 0 && (!area || w.area[k] === area) && clear(g, w.blocks, x, z, nodeX(g, k), nodeZ(g, k)));

// ---------- search ----------

// A binary heap of node numbers ordered by key, ties by node number.
function makeHeap(count) {
  return { items: new Int32Array(count), at: new Int32Array(count), key: new Float64Array(count), size: 0 };
}

const before = (key, a, b) => key[a] < key[b] || (key[a] === key[b] && a < b);

function push(heap, node, value) { // adds the node, or moves it up if it is already in
  const { items, at, key } = heap;
  key[node] = value;
  let i = at[node] >= 0 ? at[node] : heap.size++;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (!before(key, node, items[up])) break;
    items[i] = items[up]; at[items[i]] = i; i = up;
  }
  items[i] = node; at[node] = i;
}

function pop(heap) {
  const { items, at, key } = heap;
  const top = items[0], last = items[--heap.size];
  at[top] = -1;
  if (!heap.size) return top;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= heap.size) break;
    if (c + 1 < heap.size && before(key, items[c + 1], items[c])) c++;
    if (!before(key, items[c], last)) break;
    items[i] = items[c]; at[items[i]] = i; i = c;
  }
  items[i] = last; at[last] = i;
  return top;
}

const reset = (heap) => { heap.size = 0; heap.at.fill(-1); };

// A* from start to goal (known to be connected). Returns the nodes from start to goal.
function search(g, w, start, goal) {
  const { heap, cost, offset, from, m, step } = g;
  const dist = g.g;
  const gi = goal % m, gj = (goal - gi) / m;
  const left = (k) => {
    const di = Math.abs((k % m) - gi), dj = Math.abs(Math.floor(k / m) - gj);
    return (Math.max(di, dj) + (Math.SQRT2 - 1) * Math.min(di, dj)) * step;
  };
  reset(heap);
  dist.fill(Infinity);
  dist[start] = 0;
  from[start] = NONE;
  push(heap, start, left(start));
  while (heap.size) {
    const k = pop(heap);
    if (k === goal) break;
    for (let d = 0; d < 8; d++) {
      const c = cost[k * 8 + d];
      if (c === Infinity || w.shut[k] & (1 << d)) continue;
      const next = k + offset[d];
      const total = Math.fround(dist[k] + c);
      if (total < dist[next]) {
        dist[next] = total;
        from[next] = d;
        push(heap, next, total + left(next));
      }
    }
  }
  const nodes = [goal];
  for (let k = goal; from[k] !== NONE;) { k -= offset[from[k]]; nodes.push(k); }
  return nodes.reverse();
}

// Pull the string tight: from each point jump to the furthest one that can be walked straight to
// without paying more than the grid route did.
function smooth(g, blocks, points, costs) {
  const sees = (s, t) => {
    const p = points[s], q = points[t];
    return clear(g, blocks, p.x, p.z, q.x, q.z)
      && lineCost(g, p.x, p.z, q.x, q.z) <= (costs[t] - costs[s]) * (1 + PATHS.tolerance) + 0.01;
  };
  const out = [points[0]];
  const end = points.length - 1;
  for (let s = 0; s < end;) {
    let good = s + 1, bad = end + 1;
    for (let jump = 2; good < end; jump *= 2) {
      const t = Math.min(end, s + jump);
      if (!sees(s, t)) { bad = t; break; }
      good = t;
    }
    while (bad - good > 1 && good < end) {
      const mid = (good + bad) >> 1;
      if (sees(s, mid)) good = mid; else bad = mid;
    }
    out.push(points[good]);
    s = good;
  }
  return out;
}

// ---------- public ----------

/**
 * A castle's standing walls as blocks. Its own people pass its gates; for everyone else send
 * gatesOpen = false, and they get in only where the wall has fallen.
 */
export const wallsOf = (castle, gatesOpen = true) => castle.rings
  .filter((ring) => ring.wall !== 'none')
  .map((ring) => ({ x: castle.x, z: castle.z, r: ring.r, segs: ring.segs, gates: gatesOpen ? ring.gates : [] }));

/** Call after changing a map's heights, walk or forest (a dug moat, say), so paths see the new ground. */
export function forgetMap(map) {
  changed.add(map);
  return grounds.delete(map);
}
/** Has this map's ground been changed since it was made? */
export const groundChanged = (map) => changed.has(map);

/**
 * Waypoints [{x,z}, ...] from a (first) to b (last). If b cannot be stood on or reached, the last
 * point is the reachable one nearest to it. Null if there is no way at all from a.
 * blocks: ring walls { x, z, r, gates, gateWidth, thick, segs } and discs { x, z, r, solid: true }.
 * A part of segs at 0 is a hole that can be walked through. See wallsOf for a castle's rings.
 */
export function findPath(map, a, b, blocks, opts) {
  const g = groundOf(map);
  const walls = opts?.ignoreBlocks ? [] : blocks ?? [];
  const first = { x: a.x, z: a.z }, last = { x: b.x, z: b.z };
  const aOk = standsAt(g, walls, a.x, a.z), bOk = standsAt(g, walls, b.x, b.z);

  // Open ground: no search needed.
  if (aOk && bOk && clear(g, walls, a.x, a.z, b.x, b.z)
    && lineCost(g, a.x, a.z, b.x, b.z) <= Math.hypot(b.x - a.x, b.z - a.z) * (1 + PATHS.tolerance)) {
    return [first, last];
  }

  const w = layer(g, walls);
  let start = aOk ? linkNode(g, w, a.x, a.z) : -1;
  if (start < 0) start = nearestNode(g, a.x, a.z, PATHS.snap, (k) =>
    w.area[k] > 0 && !wallBetween(walls, a.x, a.z, nodeX(g, k), nodeZ(g, k)));
  if (start < 0) return null;
  const area = w.area[start];

  let goal = bOk ? linkNode(g, w, b.x, b.z, area) : -1;
  const exact = goal >= 0;
  if (!exact) goal = nearestNode(g, b.x, b.z, Infinity, (k) => w.area[k] === area);
  if (!exact && !canLeave(g, w, start)) return null; // shut in on a single spot

  const nodes = search(g, w, start, goal);
  const points = [first], costs = [0];
  const head = lineCost(g, a.x, a.z, nodeX(g, start), nodeZ(g, start));
  for (const k of nodes) {
    points.push({ x: nodeX(g, k), z: nodeZ(g, k) });
    costs.push(head + g.g[k]);
  }
  if (exact) {
    const p = points[points.length - 1];
    points.push(last);
    costs.push(costs[costs.length - 1] + lineCost(g, p.x, p.z, b.x, b.z));
  }
  const out = smooth(g, walls, points, costs);
  // a or b sitting right on a node would otherwise appear twice.
  return out.filter((p, i) => i === 0 || Math.hypot(p.x - out[i - 1].x, p.z - out[i - 1].z) > 1e-6);
}

/**
 * A flow field towards one target, shared by everyone heading there.
 * dir(x, z, out) writes a unit heading into out.x/out.z (0,0 on the spot) and returns false where
 * the target cannot be reached. dist(x, z) is the path cost left in metres, or Infinity.
 * A target that cannot be stood on becomes the nearest ground that can.
 */
export function makeField(map, target, blocks) {
  const g = groundOf(map);
  const w = layer(g, blocks ?? []);
  const { m, count, cost, offset, step, half, heap } = g;
  const dist = new Float32Array(count).fill(Infinity);
  const next = new Uint8Array(count).fill(NONE);
  const ready = new Uint8Array(count); // arrow worked out yet?
  const ax = new Float32Array(count), az = new Float32Array(count);

  let tx = target.x, tz = target.z;
  reset(heap);
  const seed = (k, value) => { if (value < dist[k]) { dist[k] = value; push(heap, k, dist[k]); } };
  if (standsAt(g, w.blocks, tx, tz)) {
    const ci = Math.floor((tx + half) / step), cj = Math.floor((tz + half) / step);
    for (let j = cj; j <= cj + 1; j++) {
      for (let i = ci; i <= ci + 1; i++) {
        const k = j * m + i;
        if (i < 0 || j < 0 || i >= m || j >= m || !w.area[k]) continue;
        if (clear(g, w.blocks, nodeX(g, k), nodeZ(g, k), tx, tz)) seed(k, lineCost(g, nodeX(g, k), nodeZ(g, k), tx, tz));
      }
    }
  }
  if (!heap.size) {
    const k = nearestNode(g, tx, tz, Infinity, (n) => w.area[n] > 0);
    if (k >= 0) { tx = nodeX(g, k); tz = nodeZ(g, k); seed(k, 0); }
  }
  while (heap.size) {
    const k = pop(heap);
    for (let d = 0; d < 8; d++) {
      if (cost[k * 8 + d] === Infinity || w.shut[k] & (1 << d)) continue;
      const u = k + offset[d];
      const total = Math.fround(dist[k] + cost[u * 8 + (d ^ 4)]); // the walker goes u -> k
      if (total < dist[u]) { dist[u] = total; next[u] = d ^ 4; push(heap, u, total); }
    }
  }

  // The node a point reads from: its own, or for a point beside a wall or shore whose own node
  // is shut, a neighbour it can see with the least left to walk, else the nearest on its side of the wall.
  let beside = false; // set by nodeAt: walk to that node first
  const nodeAt = (x, z) => {
    const i = Math.round((x + half) / step), j = Math.round((z + half) / step);
    beside = false;
    if (i >= 0 && j >= 0 && i < m && j < m && dist[j * m + i] !== Infinity) return j * m + i;
    beside = true;
    let best = -1, bestCost = Infinity;
    for (let d = 0; d < 8; d++) {
      const a = i + DI[d], b = j + DJ[d];
      if (a < 0 || b < 0 || a >= m || b >= m) continue;
      const k = b * m + a;
      if (dist[k] === Infinity) continue;
      const gx = nodeX(g, k) - x, gz = nodeZ(g, k) - z;
      const value = Math.sqrt(gx * gx + gz * gz) + dist[k];
      if (value < bestCost && clear(g, w.blocks, x, z, x + gx, z + gz)) { best = k; bestCost = value; }
    }
    if (best < 0) {
      best = nearestNode(g, x, z, PATHS.snap, (k) =>
        dist[k] !== Infinity && !wallBetween(w.blocks, x, z, nodeX(g, k), nodeZ(g, k)));
    }
    return best;
  };

  // In open ground the arrow points some steps ahead, so crowds don't march in staircases.
  const aim = (k) => {
    const x = nodeX(g, k), z = nodeZ(g, k);
    let far = k + offset[next[k]], p = far;
    for (let s = 1; s < PATHS.lookAhead && next[p] !== NONE; s++) {
      p += offset[next[p]];
      const px = nodeX(g, p), pz = nodeZ(g, p);
      if (!clear(g, w.blocks, x, z, px, pz)
        || lineCost(g, x, z, px, pz) > (dist[k] - dist[p]) * (1 + PATHS.tolerance) + 0.01) break;
      far = p;
    }
    const dx = nodeX(g, far) - x, dz = nodeZ(g, far) - z;
    const len = Math.sqrt(dx * dx + dz * dz);
    ax[k] = dx / len;
    az[k] = dz / len;
    ready[k] = 1;
  };

  const dir = (x, z, out) => {
    const k = nodeAt(x, z);
    if (k < 0) { out.x = 0; out.z = 0; return false; }
    const d = beside ? NONE : next[k];
    if (d !== NONE && w.open[k]) {
      if (!ready[k]) aim(k);
      out.x = ax[k];
      out.z = az[k];
      return true;
    }
    // Near walls, shores and cliffs: walk node to node. Next to the target: walk to it.
    const to = d === NONE ? k : k + offset[d];
    const last = d === NONE && !beside;
    let dx = (last ? tx : nodeX(g, to)) - x;
    let dz = (last ? tz : nodeZ(g, to)) - z;
    let len = Math.sqrt(dx * dx + dz * dz);
    if (d !== NONE && len < 1e-6) { dx = DI[d]; dz = DJ[d]; len = Math.sqrt(dx * dx + dz * dz); }
    out.x = len > 1e-6 ? dx / len : 0;
    out.z = len > 1e-6 ? dz / len : 0;
    return true;
  };

  return {
    dir,
    dist: (x, z) => {
      const k = nodeAt(x, z);
      return k < 0 ? Infinity : dist[k];
    },
  };
}
