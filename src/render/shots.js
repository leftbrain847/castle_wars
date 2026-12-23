// Not used by the game any more (src/render/effects.js took over); kept until J says it can go.
// Arrows, bolts and stones in the air. The sim moves them ten times a second; here they fly on by their speed in between.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DUST, PLASTIC, SHOTS, SIM_STEP, teamColor } from '../config/render.js';

const ARROW = 1, STONE = 2, BOLT = 3; // 0 is an empty slot
const TRAIL = 4, TRAIL_GAP = 0.05;    // puffs behind a stone, and seconds of flight between them

const white = (g) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
function arrowGeometry([r, len]) {
  const along = (g, z) => g.rotateX(Math.PI / 2).translate(0, 0, z);
  const parts = [
    along(new THREE.CylinderGeometry(r, r, len, 5, 1, true), 0),
    along(new THREE.ConeGeometry(r * 3, len * 0.18, 5), len * 0.55),
    new THREE.BoxGeometry(r * 7, r * 0.6, len * 0.2).translate(0, 0, -len * 0.42),
    new THREE.BoxGeometry(r * 0.6, r * 7, len * 0.2).translate(0, 0, -len * 0.42),
  ];
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  white(g);
  return g;
}

export function createShots({ sides }) {
  const group = new THREE.Group(); group.name = 'shots';
  // a shade lighter than the figures, or a volley vanishes over its own side's men
  const paint = sides.map((s) => new THREE.Color(teamColor(s.color)).lerp(new THREE.Color('#ffffff'), 0.1)), dust = new THREE.Color(DUST.color), faded = new THREE.Color();
  // same kind of material as the figures, so no extra shader
  const solid = new THREE.MeshStandardMaterial({ roughness: PLASTIC.roughness, metalness: PLASTIC.metalness, vertexColors: true });
  const smoke = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false });
  const make = (geometry, material, cap, name) => {
    const m = new THREE.InstancedMesh(geometry, material, cap);
    m.name = name; m.count = 0; m.frustumCulled = false;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
    return m;
  };
  const ball = new THREE.SphereGeometry(SHOTS.stone, 14, 10); white(ball);
  const arrows = make(arrowGeometry(SHOTS.arrow), solid, SHOTS.cap, 'arrows');
  const stones = make(ball, solid, SHOTS.cap, 'stones');
  const trail = make(new THREE.SphereGeometry(SHOTS.stone, 8, 6), smoke, SHOTS.cap, 'trails');

  const forward = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), at = new THREE.Vector3(), size = new THREE.Vector3();
  const turn = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const put = (mesh, k, color) => { mesh.setMatrixAt(k, matrix.compose(at, turn, size)); mesh.setColorAt(k, color); };
  const done = (mesh, n) => { mesh.count = n; if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; };

  /** alpha: how far from the last sim step to the next (0..1). */
  function update(shots, alpha, camera) {
    let a = 0, s = 0, p = 0;
    const n = shots?.n || 0, ahead = Math.max(0, Math.min(1, alpha || 0)) * SIM_STEP;
    for (let i = 0; i < n; i++) {
      const kind = shots.kind ? shots.kind[i] : ARROW;
      if (!kind) continue;
      const vx = shots.vx?.[i] || 0, vy = shots.vy?.[i] || 0, vz = shots.vz?.[i] || 0, color = paint[shots.side?.[i] || 0] || paint[0];
      const x = shots.x[i] + vx * ahead, y = shots.y[i] + vy * ahead, z = shots.z[i] + vz * ahead;
      at.set(x, y, z);
      if (kind === STONE) {
        if (s >= SHOTS.cap) continue;
        turn.identity(); size.setScalar(1); put(stones, s++, color);
        const moving = vx || vy || vz;
        for (let k = 1; k <= TRAIL && moving && p < SHOTS.cap; k++) {
          at.set(x - vx * TRAIL_GAP * k, y - vy * TRAIL_GAP * k, z - vz * TRAIL_GAP * k);
          size.setScalar(0.85 - k * 0.14);
          put(trail, p++, faded.copy(color).lerp(dust, k / TRAIL));
        }
      } else {
        if (a >= SHOTS.cap) continue;
        if (dir.set(vx, vy, vz).lengthSq() > 1e-6) turn.setFromUnitVectors(forward, dir.normalize()); else turn.identity();
        // a real arrow is thinner than a pixel from far off: fatten it with distance so volleys can be seen
        const fat = Math.max(1, camera ? camera.position.distanceTo(at) / 38 : 1) * (kind === BOLT ? 2.4 : 1);
        size.set(fat, fat, kind === BOLT ? 1.35 : 1);
        put(arrows, a++, color);
      }
    }
    done(arrows, a); done(stones, s); done(trail, p);
  }

  function dispose() {
    for (const m of [arrows, stones, trail]) { m.geometry.dispose(); m.dispose(); }
    solid.dispose(); smoke.dispose(); group.clear();
  }
  return { group, update, dispose };
}
