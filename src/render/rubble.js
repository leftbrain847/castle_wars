// What a fallen castle leaves behind: broken stone and charred beams where its walls and houses stood. One draw for all of
// them, laid down once per ruin (state.director.ruins) and never touched again.
import * as THREE from 'three';
import { RUBBLE } from '../config/render.js';

const dice = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function createRubble({ map }) {
  // a block with its corners knocked about, so no two faces are square
  const g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.14 * Math.sin(x * 7.1 + y * 5.3 + z * 9.7), l = Math.hypot(x, y, z) || 1, round = 0.62 / l; p.setXYZ(i, x * k * (0.6 + 0.4 * round), y * k * (0.6 + 0.4 * round), z * k * (0.6 + 0.4 * round)); } g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), RUBBLE.ruins * RUBBLE.pieces); mesh.name = 'rubble'; mesh.count = 0; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false;
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3);
  const O = new THREE.Object3D(), tone = new THREE.Color(), stone = new THREE.Color(RUBBLE.stone), wood = new THREE.Color(RUBBLE.wood); let laid = '';
  return {
    group: mesh,
    /** Cheap to call every step: does something only when a castle has fallen. */
    update(ruins = []) {
      const list = ruins.slice(-RUBBLE.ruins), sign = list.map((r) => `${Math.round(r.x)},${Math.round(r.z)},${Math.round(r.t ?? 0)}`).join(';'); if (sign === laid) return; laid = sign; let n = 0;
      for (const r of list) {
        const R = dice(Math.round(r.x * 31 + r.z * 17) ^ 0x5bd1e995), reach = Math.max(6, r.r ?? 12);
        for (let i = 0; i < RUBBLE.pieces; i++) {
          const wall = i < RUBBLE.pieces * 0.6, a = R() * Math.PI * 2, d = wall ? reach * (0.93 + R() * 0.16) : reach * 0.8 * Math.sqrt(R()), x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d, beam = !wall && R() < 0.55, s = RUBBLE.size[0] + R() * R() * (RUBBLE.size[1] - RUBBLE.size[0]);
          O.position.set(x, map.height(x, z) + (beam ? 0.12 : s * 0.22), z); O.rotation.set(beam ? (R() - 0.5) * 0.25 : R() * 0.7, R() * 6.28, beam ? (R() - 0.5) * 0.2 : R() * 0.7); if (beam) O.scale.set(0.24, 0.24, 1.6 + R() * 2.4); else O.scale.set(s, s * (0.55 + R() * 0.4), s * (0.7 + R() * 0.6)); O.updateMatrix();
          mesh.setMatrixAt(n, O.matrix); mesh.setColorAt(n, tone.copy(beam ? wood : stone).multiplyScalar(0.8 + R() * 0.35)); n++;
        }
      }
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
    dispose() { g.dispose(); mesh.material.dispose(); mesh.dispose(); mesh.removeFromParent(); },
  };
}
