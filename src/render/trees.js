// Forests from map.forest: solid far away, see-through near where the player is looking.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREES, LAND_LOOK } from '../config/render.js';
import { waterLevelOf } from './land_mesh.js';

const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// trunk and crown are one geometry told apart by vertex colour, so one material draws both
function paint(g, color, shadeFrom, shadeTo) {
  const c = new THREE.Color(color), p = g.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = shadeTo > shadeFrom ? Math.max(0, Math.min(1, (p.getY(i) - shadeFrom) / (shadeTo - shadeFrom))) : 1;
    const k = 0.68 + 0.42 * t; // darker underneath: a baked stand-in for the shade inside a crown
    out[i * 3] = c.r * k; out[i * 3 + 1] = c.g * k; out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  g.deleteAttribute('uv');
  return g;
}

function roundTree(look) {
  const R = rng(3), parts = [paint(new THREE.CylinderGeometry(0.17, 0.3, 3, 6, 1, true).translate(0, 1.5, 0), look.trunk, 0, 0)];
  const blobs = [[0, 4.7, 0, 1.7], [1.05, 3.8, 0.2, 1.25], [-0.85, 3.9, 0.7, 1.2], [-0.25, 3.75, -1.05, 1.2]];
  for (let b = 0; b < blobs.length; b++) {
    const [x, y, z, r] = blobs[b], g = new THREE.SphereGeometry(r, 9, 7), p = g.attributes.position, nrm = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { // lumpy, the same at both sides of the seam because it depends on position only
      const f = 1 + 0.12 * Math.sin(p.getX(i) * 3.6 + b) * Math.cos(p.getY(i) * 3.3 + p.getZ(i) * 2.8);
      p.setXYZ(i, p.getX(i) * f + x, p.getY(i) * f * 0.9 + y, p.getZ(i) * f + z);
      // normals lean out from the middle of the whole crown, so it lights as one soft mass
      const ox = p.getX(i), oy = p.getY(i) - 4.1, oz = p.getZ(i), l = Math.hypot(ox, oy, oz) || 1;
      const nx = nrm.getX(i) * 0.6 + (ox / l) * 0.4, ny = nrm.getY(i) * 0.6 + (oy / l) * 0.4, nz = nrm.getZ(i) * 0.6 + (oz / l) * 0.4, m = Math.hypot(nx, ny, nz);
      nrm.setXYZ(i, nx / m, ny / m, nz / m);
    }
    parts.push(paint(g, new THREE.Color(look.leaf).multiplyScalar(0.92 + R() * 0.16), 2.8, 6));
  }
  return mergeGeometries(parts);
}

function pineTree(look) {
  const parts = [paint(new THREE.CylinderGeometry(0.15, 0.25, 2, 6, 1, true).translate(0, 0.9, 0), look.trunk, 0, 0)];
  const leaf = new THREE.Color(look.leaf).multiplyScalar(0.82);
  for (let i = 0; i < 4; i++) {
    const r = 1.85 - i * 0.37, y = 1.5 + i * 1.2;
    parts.push(paint(new THREE.ConeGeometry(r, 2.2, 11, 1, true).translate(0, y + 1.1, 0), leaf, y, y + 1.6));
  }
  return mergeGeometries(parts);
}

/** Where the trees stand: the map's own list when it has one, else a jittered grid over the forest, thinned evenly if there are too many. */
function place(map, look) {
  const T = map.forest?.trees;
  if (T) {
    const R = rng(look.seed), step = Math.max(1, T.n / look.max), list = [];
    for (let k = 0; k < Math.min(T.n, look.max); k++) { const i = Math.floor(k * step); list.push({ x: T.x[i], y: map.height(T.x[i], T.z[i]) - 0.15, z: T.z[i], pine: T.kind[i] === 1, size: T.s[i], turn: R() * Math.PI * 2 }); }
    return list;
  }
  const R = rng(look.seed), n = Math.round(map.size / map.cell) + 1, level = waterLevelOf(map, LAND_LOOK), list = [];
  const half = map.size / 2;
  for (let gz = -half + look.every / 2; gz < half; gz += look.every) for (let gx = -half + look.every / 2; gx < half; gx += look.every) {
    const x = gx + (R() - 0.5) * look.every * 0.85, z = gz + (R() - 0.5) * look.every * 0.85;
    const pine = R() < look.pine, size = look.scale[0] + R() * (look.scale[1] - look.scale[0]), turn = R() * Math.PI * 2, key = R();
    const i = Math.max(0, Math.min(n - 1, Math.round((x + half) / map.cell))), j = Math.max(0, Math.min(n - 1, Math.round((z + half) / map.cell)));
    if (!(map.forest[j * n + i] > 0) || map.height(x, z) < level + 0.4 || map.slope(x, z) > look.maxSlope) continue;
    list.push({ x, y: map.height(x, z) - 0.15, z, pine, size, turn, key });
  }
  if (list.length > look.max) { list.sort((a, b) => a.key - b.key); list.length = look.max; }
  return list;
}

export function createTrees(map, look = TREES) {
  const group = new THREE.Group(), trees = place(map, look), shapes = [roundTree(look), pineTree(look)];
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const ghost = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, transparent: true, opacity: look.seeThrough, depthWrite: false });
  const O = new THREE.Object3D();
  for (const t of trees) {
    O.position.set(t.x, t.y, t.z); O.rotation.set(0, t.turn, 0); O.scale.setScalar(t.size); O.updateMatrix();
    t.m = Float32Array.from(O.matrix.elements); t.see = false;
  }
  const mesh = (shape, material, count) => {
    const m = new THREE.InstancedMesh(shapes[shape], material, Math.max(1, count));
    group.add(m);
    return m;
  };
  const cells = new Map();
  for (const t of trees) {
    const shape = t.pine ? 1 : 0, key = `${Math.floor(t.x / look.sector)},${Math.floor(t.z / look.sector)},${shape}`;
    if (!cells.has(key)) cells.set(key, { shape, list: [], dirty: false });
    cells.get(key).list.push(t);
    t.cell = cells.get(key);
  }
  const sectors = [...cells.values()];
  for (const s of sectors) {
    s.mesh = mesh(s.shape, solid, s.list.length);
    s.mesh.castShadow = true; s.mesh.receiveShadow = true;
    for (let i = 0; i < s.list.length; i++) s.mesh.instanceMatrix.array.set(s.list[i].m, i * 16);
    s.mesh.computeBoundingSphere(); // over the whole sector: stays right when some turn see-through
  }
  const ghosts = [0, 1].map((shape) => {
    const g = mesh(shape, ghost, trees.filter((t) => (t.pine ? 1 : 0) === shape).length);
    g.count = 0; g.frustumCulled = false; g.visible = false;
    return g;
  });

  const put = (target, i, m) => { const a = target.instanceMatrix.array, o = i * 16; for (let k = 0; k < 16; k++) a[o + k] = m[k]; };
  let cleared = 0;
  function refresh() {
    ghosts[0].count = ghosts[1].count = 0;
    for (let s = 0; s < sectors.length; s++) {
      const S = sectors[s];
      let k = 0;
      for (let i = 0; i < S.list.length; i++) {
        const t = S.list[i];
        if (t.gone) continue;
        if (t.see) { const g = ghosts[S.shape]; put(g, g.count++, t.m); } else if (S.dirty) put(S.mesh, k++, t.m);
      }
      if (S.dirty) { S.mesh.count = k; S.mesh.visible = k > 0; S.mesh.instanceMatrix.needsUpdate = true; S.dirty = false; }
    }
    for (let i = 0; i < 2; i++) { ghosts[i].visible = ghosts[i].count > 0; ghosts[i].instanceMatrix.needsUpdate = true; }
  }

  return {
    group,
    count: trees.length,
    /** Fell the trees inside castles (and let them stand again once a castle has moved). Cheap to call every step. */
    clear(castles) {
      let sig = castles.length + 1;
      for (let c = 0; c < castles.length; c++) {
        const C = castles[c];
        sig = Math.imul(sig ^ (C.x * 10), 16777619) ^ (C.z * 10);
        for (let r = 0; r < C.rings.length; r++) sig = Math.imul(sig ^ (C.rings[r].r * 10), 16777619);
        for (let b = 0; b < C.buildings.length; b++) sig = Math.imul(sig ^ (C.buildings[b].x * 10), 16777619) ^ (C.buildings[b].z * 10);
      }
      if (sig === cleared) return;
      cleared = sig;
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i];
        let gone = false;
        for (let c = 0; c < castles.length && !gone; c++) {
          const C = castles[c];
          let r = 0;
          for (let k = 0; k < C.rings.length; k++) r = Math.max(r, C.rings[k].r);
          gone = r > 0 && Math.hypot(t.x - C.x, t.z - C.z) < r + look.keepClear;
          for (let b = 0; b < C.buildings.length && !gone; b++) gone = Math.hypot(t.x - C.buildings[b].x, t.z - C.buildings[b].z) < look.keepClear + 3;
        }
        if (gone !== !!t.gone) { t.gone = gone; t.cell.dirty = true; }
      }
      refresh();
    },
    update(focus) {
      const near = look.clearNear, out = near + look.band;
      let changed = false;
      for (let i = 0; i < trees.length; i++) {
        const t = trees[i], dx = t.x - focus.x, dz = t.z - focus.z, d = dx * dx + dz * dz;
        const see = t.see ? d < out * out : d < near * near;
        if (see !== t.see) { t.see = see; t.cell.dirty = true; changed = true; }
      }
      if (changed) refresh();
    },
    dispose() {
      for (const m of group.children) m.dispose();
      shapes.forEach((g) => g.dispose()); solid.dispose(); ghost.dispose();
      group.removeFromParent(); group.clear();
    },
  };
}
