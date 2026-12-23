// Terrain for a height grid: chunks with levels of detail, one ground material (src/land_ground.js), and exact heights.
//
//   const land = createLand({ n, cell, size, h }, { sand, path, rock, seed: 3, config: { waterLevel: -1.2 } });
//   scene.add(land.group);
//   land.update(camera);                              // once per frame: picks each chunk's level, allocates nothing
//   const y = land.height(x, z);                      // on the same triangles that are drawn
//   grid.h[k] -= 2; land.setHeights({ x0, z0, x1, z1 });   // world metres; only the touched chunks are rewritten
//   path[k] = 1; land.setKinds({ x0, z0, x1, z1 });
//
// The grid is (n x n) heights, row by row from -z to +z, each row from -x to +x, centred on 0,0. sand, path and rock are
// optional painted kinds (Float32Array(n*n), 0..1). Every chunk shares one index buffer holding all the levels, so a
// level change is only a new draw range. Skirts hide the cracks between levels. Full-resolution normals, occlusion and
// rims live in a texture, so far chunks keep their shading.
import * as THREE from 'three';
import { groundTextures, groundMaterial, bakeGround, bakeKinds } from './land_ground.js';

export const LAND = {
  chunk: 32,                        // cells along a chunk's side (must divide by 8)
  steps: [1, 2, 4, 8],              // grid cells per quad at each level
  minDist: [0, 75, 160, 270],       // no level is used closer than this (m)
  error: 0.0048,                    // height error allowed per metre of distance
  hysteresis: 0.12,                 // how far past a boundary the camera goes before the level changes
  skirt: 0.35,                      // skirt depth on top of the edge error (m)
  push: 0.75, pushRise: 1.1,        // cliff vertices go in and out up to this (m); "cliff" = a cell rising pushRise x cell
  shadowRange: 5,                   // only chunks with this much height in them cast shadows (m)
  waterLevel: -1.2,
  aoReach: 12, aoStrength: 0.85,    // occlusion search distance (cells) and how dark
  anisotropy: 4,
  colors: { low: '#77806a', grass: '#8b9174', high: '#9a9a80', sand: '#c2b490', path: '#a99b80', rock: '#8f8a80' },
  highFrom: 7, highTo: 15,          // grass turns to the high tone between these heights (m)
  envMap: 0.45, roughness: 0.95,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

/** One index buffer for every chunk and level: the surface, then the four skirts. ranges[level] = [start, count]. */
function chunkIndex(C, steps) {
  const V = C + 1, idx = [], ranges = [], at = (i, j) => j * V + i, skirt = (side, k) => V * V + side * V + k;
  for (const s of steps) {
    const start = idx.length;
    for (let j = 0; j < C; j += s) for (let i = 0; i < C; i += s) { const a = at(i, j), b = at(i, j + s), c = at(i + s, j + s), d = at(i + s, j); idx.push(a, b, d, b, c, d); }
    for (let k = 0; k < C; k += s) {
      const edges = [[at(k, 0), at(k + s, 0), false], [at(k, C), at(k + s, C), true], [at(0, k), at(0, k + s), true], [at(C, k), at(C, k + s), false]];
      edges.forEach(([a, b, flip], side) => { const c = skirt(side, k), d = skirt(side, k + s); if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); });
    }
    ranges.push([start, idx.length - start]);
  }
  return { index: new THREE.BufferAttribute(new Uint16Array(idx), 1), ranges };
}

export function createLand(grid, { sand = null, path = null, rock = null, seed = 1, config = {} } = {}) {
  const C = { ...LAND, ...config, colors: { ...LAND.colors, ...config.colors } };
  const { n, cell, size, h } = grid, half = size / 2, S = C.chunk, V = S + 1, levels = C.steps.length;
  const H = (i, j) => h[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
  const kinds = { sand, path, rock };

  const tex = groundTextures(n, seed, C);
  bakeGround(tex, grid, C, 0, 0, n - 1, n - 1); bakeKinds(tex, grid, kinds, 0, 0, n - 1, n - 1);
  const material = groundMaterial(tex, grid, C);

  const { index, ranges } = chunkIndex(S, C.steps);
  const group = new THREE.Group(); group.name = 'land';
  const across = Math.ceil((n - 1) / S), chunks = [];

  /** Is every cell around this grid point cliff? Only such points may be pushed, so walkable ground stays exact. */
  const cliffCell = (i, j) => { const a = H(i, j), b = H(i + 1, j), c = H(i, j + 1), d = H(i + 1, j + 1); return Math.max(a, b, c, d) - Math.min(a, b, c, d) > cell * C.pushRise; };
  const isFace = (i, j) => cliffCell(i - 1, j - 1) && cliffCell(i, j - 1) && cliffCell(i - 1, j) && cliffCell(i, j);

  function writeChunk(ch) {
    const { pos, nor } = ch; let lo = Infinity, hi = -Infinity;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const gi = Math.min(ch.i0 + i, n - 1), gj = Math.min(ch.j0 + j, n - 1), y = h[gj * n + gi], o = (j * V + i) * 3;
      let x = gi * cell - half, z = gj * cell - half;
      const nx = H(gi - 1, gj) - H(gi + 1, gj), ny = 2 * cell, nz = H(gi, gj - 1) - H(gi, gj + 1), l = Math.hypot(nx, ny, nz);
      // cliff faces bulge and cut back with height, so their outline breaks up; chunk borders stay put
      if (gi % S && gj % S && gi < n - 1 && gj < n - 1 && isFace(gi, gj)) {
        const flat = Math.hypot(nx, nz) || 1, ledge = hash(Math.floor(y / 2.6), seed, 1) - 0.5, p = C.push * clamp(ledge * 1.2 + (hash(gi, gj, seed) - 0.5), -1, 1);
        x += (nx / flat) * p; z += (nz / flat) * p;
      }
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = nz / l;
      if (y < lo) lo = y; if (y > hi) hi = y;
    }
    // how far each level strays from the full grid, over the whole chunk and along its border
    let edge = 0;
    for (let l = 0; l < levels; l++) {
      const s = C.steps[l]; let worst = 0;
      for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
        const d = Math.abs(levelY(ch, s, i, j) - H(ch.i0 + i, ch.j0 + j));
        if (d > worst) worst = d;
        if (d > edge && (i === 0 || j === 0 || i === S || j === S)) edge = d;
      }
      ch.err[l] = l ? Math.max(worst, ch.err[l - 1]) : worst;
    }
    ch.skirt = C.skirt + 2 * edge;
    for (let side = 0; side < 4; side++) for (let k = 0; k < V; k++) {
      const v = side === 0 ? k : side === 1 ? S * V + k : side === 2 ? k * V : k * V + S, o = (V * V + side * V + k) * 3;
      pos[o] = pos[v * 3]; pos[o + 1] = pos[v * 3 + 1] - ch.skirt; pos[o + 2] = pos[v * 3 + 2];
      nor[o] = nor[v * 3]; nor[o + 1] = nor[v * 3 + 1]; nor[o + 2] = nor[v * 3 + 2];
    }
    const g = ch.mesh.geometry, pad = C.push;
    g.boundingBox.min.set(ch.i0 * cell - half - pad, lo - ch.skirt, ch.j0 * cell - half - pad);
    g.boundingBox.max.set(Math.min(ch.i0 + S, n - 1) * cell - half + pad, hi, Math.min(ch.j0 + S, n - 1) * cell - half + pad);
    g.boundingBox.getBoundingSphere(g.boundingSphere);
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    ch.mesh.castShadow = hi - lo > C.shadowRange;
  }

  /** The height level step s draws at chunk vertex (i, j). */
  function levelY(ch, s, i, j) {
    const a = Math.min(Math.floor(i / s) * s, S - s), b = Math.min(Math.floor(j / s) * s, S - s);
    const x0 = Math.min(ch.i0 + a, n - 1), x1 = Math.min(ch.i0 + a + s, n - 1), z0 = Math.min(ch.j0 + b, n - 1), z1 = Math.min(ch.j0 + b + s, n - 1);
    const fx = x1 > x0 ? (Math.min(ch.i0 + i, n - 1) - x0) / (x1 - x0) : 0, fz = z1 > z0 ? (Math.min(ch.j0 + j, n - 1) - z0) / (z1 - z0) : 0;
    const p = h[z0 * n + x0], q = h[z0 * n + x1], r = h[z1 * n + x0], t = h[z1 * n + x1];
    return fx + fz <= 1 ? p + (q - p) * fx + (r - p) * fz : t + (r - t) * (1 - fx) + (q - t) * (1 - fz);
  }

  for (let cj = 0; cj < across; cj++) for (let ci = 0; ci < across; ci++) {
    const count = (V * V + 4 * V) * 3, pos = new Float32Array(count), nor = new Float32Array(count), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(index);
    g.setDrawRange(ranges[0][0], ranges[0][1]); g.boundingBox = new THREE.Box3(); g.boundingSphere = new THREE.Sphere();
    const mesh = new THREE.Mesh(g, material); mesh.name = `land_${ci}_${cj}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    const ch = { i0: ci * S, j0: cj * S, pos, nor, mesh, err: new Float32Array(levels), level: 0, skirt: 0 };
    chunks.push(ch); group.add(mesh); writeChunk(ch);
  }

  /** Coarsest level allowed at distance d. */
  function levelAt(ch, d) {
    for (let l = levels - 1; l > 0; l--) if (d >= C.minDist[l] && ch.err[l] <= d * C.error) return l;
    return 0;
  }
  let fresh = true;
  function update(camera) {
    const p = camera.position;
    for (let k = 0; k < chunks.length; k++) {
      const ch = chunks[k], b = ch.mesh.geometry.boundingBox;
      const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      let l = ch.level;
      if (fresh) l = levelAt(ch, d);
      else {
        const near = levelAt(ch, d * (1 - C.hysteresis)), far = levelAt(ch, d * (1 + C.hysteresis));
        if (l < near) l = near; else if (l > far) l = far;
      }
      ch.level = l; const range = ch.mesh.geometry.drawRange; range.start = ranges[l][0]; range.count = ranges[l][1];
    }
    fresh = false;
  }

  // ---- queries, on the triangles of the finest level ----
  function height(x, z) {
    const u = clamp((x + half) / cell, 0, n - 1), v = clamp((z + half) / cell, 0, n - 1), i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), fx = u - i, fz = v - j, k = j * n + i;
    const p = h[k], q = h[k + 1], r = h[k + n], t = h[k + n + 1];
    return fx + fz <= 1 ? p + (q - p) * fx + (r - p) * fz : t + (r - t) * (1 - fx) + (q - t) * (1 - fz);
  }
  /** Smooth ground normal at (x, z), written into out (a Vector3). */
  function normalAt(x, z, out) {
    const nx = height(x - cell, z) - height(x + cell, z), nz = height(x, z - cell) - height(x, z + cell);
    return out.set(nx, 2 * cell, nz).normalize();
  }
  /** Steepness of the drawn triangle at (x, z) in radians: 0 flat. */
  function slope(x, z) {
    const u = clamp((x + half) / cell, 0, n - 1), v = clamp((z + half) / cell, 0, n - 1), i = Math.min(u | 0, n - 2), j = Math.min(v | 0, n - 2), k = j * n + i;
    const low = u - i + (v - j) <= 1, gx = low ? h[k + 1] - h[k] : h[k + n + 1] - h[k + n], gz = low ? h[k + n] - h[k] : h[k + n + 1] - h[k + 1];
    return Math.atan(Math.hypot(gx, gz) / cell);
  }

  // ---- edits ----
  const toCells = (rect, pad) => {
    if (!rect) return [0, 0, n - 1, n - 1];
    return [clamp(Math.floor((rect.x0 + half) / cell) - pad, 0, n - 1), clamp(Math.floor((rect.z0 + half) / cell) - pad, 0, n - 1),
      clamp(Math.ceil((rect.x1 + half) / cell) + pad, 0, n - 1), clamp(Math.ceil((rect.z1 + half) / cell) + pad, 0, n - 1)];
  };
  /** Call after changing grid.h inside rect ({x0,z0,x1,z1} in metres; none = everything). */
  function setHeights(rect) {
    const [a, b, c, d] = toCells(rect, 2);   // normals and cliff pushing look two points around
    for (const ch of chunks) if (ch.i0 <= c && ch.i0 + S >= a && ch.j0 <= d && ch.j0 + S >= b) writeChunk(ch);
    const [e, f, g, k] = toCells(rect, C.aoReach + 1);
    bakeGround(tex, grid, C, e, f, g, k);
  }
  /** Call after changing sand, path or rock inside rect. */
  function setKinds(rect) { const [a, b, c, d] = toCells(rect, 1); bakeKinds(tex, grid, kinds, a, b, c, d); }

  function dispose() {
    group.removeFromParent();
    for (const ch of chunks) ch.mesh.geometry.dispose();
    group.clear(); material.dispose(); tex.shape.dispose(); tex.kind.dispose(); tex.detail.dispose();
  }

  const stats = {
    chunks: chunks.length,
    /** Triangles of every chunk at its present level, before frustum culling. */
    get triangles() { let t = 0; for (const ch of chunks) t += ranges[ch.level][1] / 3; return t; },
    get levels() { const c = new Array(levels).fill(0); for (const ch of chunks) c[ch.level]++; return c; },
  };
  return { group, material, chunks, textures: tex, height, normalAt, slope, update, setHeights, setKinds, dispose, stats };
}
