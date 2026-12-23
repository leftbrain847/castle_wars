// Marks that make the land easy to read (lane MG). Nothing here changes the map or the rules.
//   const marks = groundMarks(map);            // { path, tint }: painted tracks, and settings for the engine's land
//   engineLand(grid, { sand, rock, path: marks.path, config: { ...marks.tint } })
//   const beyond = createBeyond(map, land.material); land.group.add(beyond.mesh);   // hills past the map's edge
// The land beyond borrows the ground's own material, so it matches at the seam and adds no shader.
import * as THREE from 'three';
import { MARKS } from '../config/ground_marks.js';
import { findPath } from '../map/path.js';
import { fbm, smooth } from '../map/noise.js';

const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Rounds the corners of a line of points; its ends stay where they are.
function soften(points, times) {
  let line = points;
  for (let n = 0; n < times; n++) {
    const next = [line[0]];
    for (let k = 0; k + 1 < line.length; k++) next.push(between(line[k], line[k + 1], 0.25), between(line[k], line[k + 1], 0.75));
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/** The line people would wear up one ramp: from the open ground below to the flat ground above. */
export function trackLine(map, plateau, ramp, C = MARKS.track) {
  const { top, foot } = ramp, run = gap(top, foot) || 1, half = map.size / 2 - 4;
  // onwards from the head towards the middle of the tier it climbs to
  const y = map.height(top.x, top.z);
  const tier = plateau.tiers.reduce((a, b) => (Math.abs(b.height - y) < Math.abs(a.height - y) ? b : a));
  const inward = Math.min(1, C.lead / (gap(top, tier) || 1));
  const out = { x: foot.x + ((foot.x - top.x) / run) * C.lead, z: foot.z + ((foot.z - top.z) / run) * C.lead };
  const start = { x: Math.max(-half, Math.min(half, out.x)), z: Math.max(-half, Math.min(half, out.z)) };
  const line = findPath(map, start, between(top, tier, inward));
  // a way round by another ramp is not this ramp's track
  if (!line || line.length < 2 || line.reduce((sum, p, k) => (k ? sum + gap(p, line[k - 1]) : 0), 0) > (run + 2 * C.lead) * 1.8) return null;
  return soften(line, C.soften);
}

// Paints a line into the grid, thinning at both ends.
function wear(map, path, line, C) {
  const { n, cell, size } = map, half = size / 2, reach = C.width / 2 + cell;
  const total = line.reduce((sum, p, k) => (k ? sum + gap(p, line[k - 1]) : 0), 0);
  let gone = 0;
  for (let s = 0; s + 1 < line.length; s++) {
    const a = line[s], b = line[s + 1], long = gap(a, b), steps = Math.max(1, Math.ceil(long / C.every));
    for (let q = 0; q <= steps; q++) {
      const p = between(a, b, q / steps), at = gone + (long * q) / steps;
      const strong = C.amount * smooth(0, C.fade, Math.min(at, total - at));
      const i0 = Math.max(0, Math.ceil((p.x - reach + half) / cell)), i1 = Math.min(n - 1, Math.floor((p.x + reach + half) / cell));
      const j0 = Math.max(0, Math.ceil((p.z - reach + half) / cell)), j1 = Math.min(n - 1, Math.floor((p.z + reach + half) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * n + i, d = Math.hypot(i * cell - half - p.x, j * cell - half - p.z);
        if (map.walk[k]) path[k] = Math.max(path[k], strong * (1 - smooth(C.width / 2 - cell / 2, reach, d)));
      }
    }
    gone += long;
  }
}

/** Painted tracks (0..1 per grid point) and the tint, for the engine's createLand. */
export function groundMarks(map, look = MARKS) {
  const path = new Float32Array(map.n * map.n);
  for (const p of map.features?.plateaus ?? []) {
    for (const ramp of p.ramps) {
      const line = trackLine(map, p, ramp, look.track);
      if (line) wear(map, path, line, look.track);
    }
  }
  return { path, tint: look.tint };
}

/** Country past the map's edge: square rings of ground that rise into far hills and end in the haze. One draw. */
export function createBeyond(map, material, C = MARKS.beyond) {
  const half = map.size / 2, side = Math.round(map.size / C.along), round = side * 4, rings = C.rings.length;
  const level = map.water?.level ?? 0, seed = (map.seed ?? 1) + 71;
  const pos = new Float32Array(rings * round * 3), nor = new Float32Array(rings * round * 3), index = [];
  // walks the edge of a square from -1 to 1, clockwise seen from above
  const edge = (k) => { const s = Math.floor(k / side), t = -1 + (2 * (k % side)) / side; return s === 0 ? [t, -1] : s === 1 ? [1, t] : s === 2 ? [-t, 1] : [-1, -t]; };
  for (let r = 0; r < rings; r++) {
    const far = C.rings[r], hills = smooth(C.from, C.full, far);
    for (let k = 0; k < round; k++) {
      const [ex, ez] = edge(k), x = ex * (half + far), z = ez * (half + far), o = (r * round + k) * 3;
      const base = map.height(Math.max(-half, Math.min(half, x)), Math.max(-half, Math.min(half, z)));
      const y = far <= 0 ? base - C.tuck : Math.max(level + 1.5 + C.least, base + hills * C.roll * (fbm(x / C.rollSpan, z / C.rollSpan, seed, 3) * 1.6 - 0.35));
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o + 1] = 1;
      if (r + 1 < rings) { const a = r * round + k, b = r * round + ((k + 1) % round), c = a + round, d = b + round; index.push(a, b, c, b, d, c); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'beyond';
  mesh.receiveShadow = true;
  return { mesh, triangles: index.length / 3, dispose() { mesh.removeFromParent(); g.dispose(); } }; // the material belongs to the land
}
