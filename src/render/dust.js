// Not used by the game any more (src/render/effects.js took over); kept until J says it can go.
// Soft puffs of dust from a fixed pool, all in one draw: camera-facing squares rewritten each frame.
import * as THREE from 'three';

function softDot(px = 64) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'), r = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, px, px);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const CORNERS = [-1, -1, 1, -1, 1, 1, -1, 1];

export function createDust(D) {
  const cap = D.cap, group = new THREE.Group(); group.name = 'dust';
  // per puff: x y z, speed x y z, age, life, size
  const P = new Float32Array(cap * 9), pos = new Float32Array(cap * 12), col = new Float32Array(cap * 16).fill(1);
  const uv = new Float32Array(cap * 8), index = new Uint16Array(cap * 6);
  for (let i = 0; i < cap; i++) {
    for (let k = 0; k < 4; k++) { uv[i * 8 + k * 2] = (CORNERS[k * 2] + 1) / 2; uv[i * 8 + k * 2 + 1] = (CORNERS[k * 2 + 1] + 1) / 2; }
    index.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position); geometry.setAttribute('color', color);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.setDrawRange(0, 0);
  const texture = softDot();
  const material = new THREE.MeshBasicMaterial({ color: D.color, map: texture, vertexColors: true, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh);

  let next = 0, seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // repeatable, and no allocation

  /** A kick of dust at a point; power about 0.5 for a blow, 3 for a wall coming down. */
  function puff(x, y, z, power = 1) {
    const count = Math.max(1, Math.min(10, Math.round(1 + power * 2.5))), big = Math.sqrt(power);
    for (let c = 0; c < count; c++) {
      const o = next * 9, a = rnd() * Math.PI * 2, out = (0.3 + rnd()) * big;
      next = (next + 1) % cap; // the oldest puff makes way
      P[o] = x + Math.cos(a) * out * 0.4; P[o + 1] = y + 0.2 + rnd() * 0.4 * big; P[o + 2] = z + Math.sin(a) * out * 0.4;
      P[o + 3] = Math.cos(a) * out; P[o + 4] = D.rise * (0.4 + rnd()); P[o + 5] = Math.sin(a) * out;
      P[o + 6] = 0; P[o + 7] = D.life * (0.7 + rnd() * 0.6); P[o + 8] = D.size * big * (0.7 + rnd() * 0.6);
    }
  }

  function update(dt, camera) {
    const e = camera.matrixWorld.elements; // columns 0 and 1: the camera's right and up
    let live = 0;
    for (let i = 0; i < cap; i++) {
      const o = i * 9;
      if (P[o + 6] >= P[o + 7]) continue;
      P[o + 6] += dt;
      const k = P[o + 6] / P[o + 7];
      if (k >= 1) continue;
      const slow = Math.exp(-2.2 * dt);
      for (let j = 0; j < 3; j++) { P[o + j] += P[o + 3 + j] * dt; P[o + 3 + j] *= slow; }
      const half = (P[o + 8] / 2) * (0.6 + k), alpha = D.opacity * Math.min(1, k * 7) * (1 - k * k);
      const near = half * 1.8; // drawn towards the camera, or the ground slices the puff with a hard edge
      for (let c = 0; c < 4; c++) {
        const u = CORNERS[c * 2] * half, v = CORNERS[c * 2 + 1] * half, p = live * 12 + c * 3;
        pos[p] = P[o] + e[0] * u + e[4] * v + e[8] * near; pos[p + 1] = P[o + 1] + e[1] * u + e[5] * v + e[9] * near; pos[p + 2] = P[o + 2] + e[2] * u + e[6] * v + e[10] * near;
        col[live * 16 + c * 4 + 3] = alpha;
      }
      live++;
    }
    geometry.setDrawRange(0, live * 6);
    if (live) position.needsUpdate = color.needsUpdate = true;
  }

  function dispose() { geometry.dispose(); material.dispose(); texture.dispose(); group.clear(); }
  return { group, puff, update, dispose };
}
