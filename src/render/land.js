// The ground and the water on screen. One material each; pieces go coarse when far from the eye.
import * as THREE from 'three';
import { LAND_LOOK } from '../config/render.js';
import { gridNormals, gridSize, chunkRanges, buildChunk, buildWater, noise } from './land_mesh.js';

function geometry(data) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(data.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(data.color, 3));
  g.setIndex(new THREE.BufferAttribute(data.index, 1));
  g.computeBoundingSphere();
  return g;
}

// a tiling ripple normal map made once: a handful of whole-number waves, so the edges meet
function rippleMap(size = 256) {
  const data = new Uint8Array(size * size * 4), waves = [];
  for (let i = 0; i < 24; i++) {
    const a = noise(i * 7.3, 1.5) * Math.PI * 2, k = 3 + Math.floor(noise(2.5, i * 5.1) * 14);
    waves.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), i * 2.4, 1 / k ** 0.7]);
  }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let dx = 0, dy = 0;
    for (const [a, b, p, m] of waves) { const c = Math.cos(((a * i + b * j) / size) * Math.PI * 2 + p) * m; dx += c * a; dy += c * b; }
    const q = (j * size + i) * 4;
    data[q] = Math.max(0, Math.min(255, 128 + dx * 2.6)); data[q + 1] = Math.max(0, Math.min(255, 128 + dy * 2.6)); data[q + 2] = 255; data[q + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Rippled see-through water, coloured by its vertices: the plain lakes' and the moats'. */
export function createRipples(look = LAND_LOOK) {
  const ripple = rippleMap(), W = look.water3, material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: W.roughness, metalness: 0.05, normalMap: ripple, normalScale: new THREE.Vector2(W.normal, W.normal), transparent: true, depthWrite: false });
  return { material, update(seconds) { ripple.offset.set((seconds * W.drift[0]) % 1, (seconds * W.drift[1]) % 1); }, dispose() { material.dispose(); ripple.dispose(); } };
}

/** The lakes: one see-through sheet over the wet cells, with a ripple that drifts. */
export function createWater(map, look = LAND_LOOK) {
  const ripples = createRipples(look), waterMaterial = ripples.material;
  const water = new THREE.Mesh(new THREE.BufferGeometry(), waterMaterial);
  water.receiveShadow = true; water.renderOrder = -1; // under anything else see-through
  const fillWater = () => {
    const d = buildWater(map, look), g = new THREE.BufferGeometry(), up = new Float32Array(d.position.length);
    for (let i = 1; i < up.length; i += 3) up[i] = 1;
    g.setAttribute('position', new THREE.BufferAttribute(d.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(d.color, 4));
    g.setIndex(new THREE.BufferAttribute(d.index, 1));
    g.computeBoundingSphere();
    water.geometry.dispose(); water.geometry = g; water.visible = d.index.length > 0;
  };
  fillWater();

  return {
    group: water, fill: fillWater,
    update: ripples.update,
    dispose() { water.geometry.dispose(); ripples.dispose(); water.removeFromParent(); },
  };
}

export function createLand(map, look = LAND_LOOK) {
  const group = new THREE.Group();
  const n = gridSize(map), normals = gridNormals(map);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const make = (range) => {
    const near = buildChunk(map, normals, range, 1, look), far = buildChunk(map, normals, range, look.lodStep, look);
    return { near: geometry(near), far: geometry(far), min: near.min, max: near.max };
  };
  const chunks = chunkRanges(n, look.chunk).map((range) => {
    const c = { range, ...make(range) };
    c.mesh = new THREE.Mesh(c.near, material);
    c.mesh.receiveShadow = true; c.mesh.castShadow = true; // hills and banks shade the ground beyond them
    group.add(c.mesh);
    return c;
  });

  const water = createWater(map, look); group.add(water.group);

  return {
    group,
    update(camera, seconds = performance.now() / 1000) {
      const p = camera.position;
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i];
        const dx = Math.max(c.min[0] - p.x, 0, p.x - c.max[0]), dy = Math.max(c.min[1] - p.y, 0, p.y - c.max[1]), dz = Math.max(c.min[2] - p.z, 0, p.z - c.max[2]);
        const d = Math.hypot(dx, dy, dz), far = c.mesh.geometry === c.far;
        c.mesh.geometry = d > (far ? look.lodDist - look.lodBand : look.lodDist) ? c.far : c.near;
      }
      water.update(seconds);
    },
    /** Call after map.h or map.kinds changed inside this box (metres): for digging. */
    rebuild(x0, z0, x1, z1) {
      const g = (v) => Math.round((v + map.size / 2) / map.cell);
      const i0 = g(x0) - 4, j0 = g(z0) - 4, i1 = g(x1) + 4, j1 = g(z1) + 4; // colours blend a few points out
      gridNormals(map, normals, i0, j0, i1, j1);
      for (const c of chunks) {
        const r = c.range;
        if (r.i1 < i0 || r.i0 > i1 || r.j1 < j0 || r.j0 > j1) continue;
        const far = c.mesh.geometry === c.far;
        c.near.dispose(); c.far.dispose();
        Object.assign(c, make(r));
        c.mesh.geometry = far ? c.far : c.near;
      }
      water.fill();
    },
    dispose() {
      for (const c of chunks) { c.near.dispose(); c.far.dispose(); }
      water.dispose(); material.dispose();
      group.removeFromParent(); group.clear();
    },
  };
}
