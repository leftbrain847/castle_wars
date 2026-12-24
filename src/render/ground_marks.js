// Marks that make the land easy to read (lane MG). Nothing here changes the map or the rules.
//   const marks = groundMarks(map);            // { path, tint }: painted tracks, and settings for the engine's land
//   engineLand(grid, { sand, rock, path: marks.path, config: { ...marks.tint } })
//   const far = beyondMaterial(map, land.material);                    // the ground's own shader, shaded for out there
//   const beyond = createBeyond(map, far.material); land.group.add(beyond.mesh);    // hills past the map's edge
// The land beyond uses the ground's own shader, so it matches at the seam and compiles nothing new.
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

// How high the land is past the edge: it leaves the map as it is there, settles to a plain, then rises in far hills.
const plains = new WeakMap();
function plainOf(map) { // the middling height along the map's edge
  if (!plains.has(map)) {
    const half = map.size / 2, all = [];
    for (let t = -half; t <= half; t += 8) all.push(map.height(t, -half), map.height(t, half), map.height(-half, t), map.height(half, t));
    plains.set(map, all.sort((a, b) => a - b)[all.length >> 1]);
  }
  return plains.get(map);
}
export function beyondHeight(map, x, z, C = MARKS.beyond) {
  const half = map.size / 2, far = Math.max(Math.abs(x), Math.abs(z)) - half;
  const edge = map.height(Math.max(-half, Math.min(half, x)), Math.max(-half, Math.min(half, z)));
  if (far <= 0) return edge;
  const base = edge + (plainOf(map) - edge) * smooth(0, C.settle, far);
  const hills = smooth(C.from, C.full, far) * C.roll * (fbm(x / C.rollSpan, z / C.rollSpan, (map.seed ?? 1) + 71, 3) * 1.6 - 0.35);
  return Math.max((map.water?.level ?? 0) + 1.5 + C.least, base + hills);
}

/**
 * The ground's material with its own shading for the land past the edge. The map's own shading stops at the edge, and
 * stretching its last row outwards draws stripes to the horizon. Same shader; the painted detail is shared.
 */
export function beyondMaterial(map, ground, C = MARKS.beyond) {
  const reach = map.size / 2 + C.rings[C.rings.length - 1], n = 2 * Math.ceil(reach / C.cell) + 1, size = (n - 1) * C.cell;
  const h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = beyondHeight(map, i * C.cell - size / 2, j * C.cell - size / 2, C);
  const texture = (data, type, format) => {
    const t = new THREE.DataTexture(data, n, n, format, type);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    return t;
  };
  const tex = {
    shape: texture(new Uint16Array(n * n * 4), THREE.HalfFloatType, THREE.RGBAFormat),
    kind: texture(new Uint8Array(n * n * 4), THREE.UnsignedByteType, THREE.RGBAFormat),
    shore: texture(new Uint8Array(n * n), THREE.UnsignedByteType, THREE.RedFormat),
  };
  // only the lean of the ground: out there no cliff needs shade, a lit rim or rock, so the engine's fuller bake is not needed
  const out = tex.shape.image.data, half = THREE.DataUtils.toHalfFloat, one = half(1), last = n - 1;
  for (let j = 0, k = 0; j < n; j++) {
    const up = (j > 0 ? j - 1 : 0) * n, down = (j < last ? j + 1 : last) * n;
    for (let i = 0; i < n; i++, k++) {
      const nx = h[j * n + (i > 0 ? i - 1 : 0)] - h[j * n + (i < last ? i + 1 : last)], nz = h[up + i] - h[down + i], l = Math.sqrt(nx * nx + nz * nz + 4 * C.cell * C.cell);
      out[k * 4] = half(nx / l); out[k * 4 + 1] = half(nz / l); out[k * 4 + 2] = one;
    }
  }
  for (const t of Object.values(tex)) t.needsUpdate = true;
  const own = { uShape: { value: tex.shape }, uKind: { value: tex.kind }, uShore: { value: tex.shore }, uGrid: { value: new THREE.Vector3(size / 2, C.cell, n) } };
  const material = new THREE.MeshStandardMaterial({ roughness: ground.roughness, metalness: ground.metalness, envMapIntensity: ground.envMapIntensity });
  material.name = 'land_beyond';
  material.onBeforeCompile = (shader) => { ground.onBeforeCompile(shader); Object.assign(shader.uniforms, own); };
  material.customProgramCacheKey = () => ground.customProgramCacheKey();
  return { material, dispose() { material.dispose(); for (const t of Object.values(tex)) t.dispose(); } };
}

/** Country past the map's edge: square rings of ground that rise into far hills and end in the haze. One draw. */
export function createBeyond(map, material, C = MARKS.beyond) {
  const half = map.size / 2, side = Math.round(map.size / C.along), round = side * 4, rings = C.rings.length;
  const pos = new Float32Array(rings * round * 3), nor = new Float32Array(rings * round * 3), index = [];
  // walks the edge of a square from -1 to 1, clockwise seen from above
  const edge = (k) => { const s = Math.floor(k / side), t = -1 + (2 * (k % side)) / side; return s === 0 ? [t, -1] : s === 1 ? [1, t] : s === 2 ? [-t, 1] : [-1, -t]; };
  for (let r = 0; r < rings; r++) {
    const far = C.rings[r];
    for (let k = 0; k < round; k++) {
      const [ex, ez] = edge(k), x = ex * (half + far), z = ez * (half + far), o = (r * round + k) * 3;
      const y = beyondHeight(map, x, z, C) - (far <= 0 ? C.tuck : 0);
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
  return { mesh, triangles: index.length / 3, dispose() { mesh.removeFromParent(); g.dispose(); } }; // the material is the caller's
}
