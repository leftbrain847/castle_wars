// Rings painted on the ground for what the HUD is asking about: the spot being weighed up, a building's footprint, a new
// wall ring, and the squads that are chosen. They lie on the slope, and are only worked out again when they move.
import * as THREE from 'three';
import { RINGS, teamColor } from '../config/render.js';

export function createGroundRings({ map, sides }) {
  const group = new THREE.Group(); group.name = 'ground_rings'; group.renderOrder = 3;
  const N = RINGS.points, paint = new THREE.Color(teamColor(sides[0].color)), good = new THREE.Color('#ffffff'), bad = new THREE.Color(RINGS.bad), lit = paint.clone().lerp(good, RINGS.lift), pool = [], index = [];
  for (let i = 0; i < N; i++) { const a = i * 3, b = ((i + 1) % N) * 3; index.push(a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2); }
  const ring = () => {
    const g = new THREE.BufferGeometry(), alpha = new Float32Array(N * 3 * 4).fill(1); for (let i = 0; i < N * 3; i++) alpha[i * 4 + 3] = i % 3 === 0 ? RINGS.inner : i % 3 === 1 ? 1 : 0; // soft inside, crisp outside
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 9), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(alpha, 4)); g.setIndex(index);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.frustumCulled = false; m.renderOrder = 3; m.visible = false; m.userData = { x: NaN, z: NaN, r: NaN }; group.add(m); pool.push(m); return m;
  };
  for (let i = 0; i < RINGS.most; i++) ring(); // all made before play, all with one shader
  let used = 0;
  const lay = (x, z, r, color, strength) => {
    if (used >= pool.length || !Number.isFinite(x + z + r)) return; const m = pool[used++], u = m.userData; m.visible = true; m.material.color.copy(color); m.material.opacity = strength;
    if (Math.abs(u.x - x) + Math.abs(u.z - z) + Math.abs(u.r - r) < 0.05) return; u.x = x; u.z = z; u.r = r;
    const p = m.geometry.attributes.position, w = Math.max(RINGS.width, r * RINGS.widthShare);
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); for (let k = 0; k < 3; k++) { const q = r + (k === 0 ? -w * 2.2 : k === 1 ? -w * 0.4 : 0), X = x + s * q, Z = z + c * q; p.setXYZ(i * 3 + k, X, map.height(X, Z) + RINGS.over, Z); } }
    p.needsUpdate = true;
  };
  return {
    group,
    /** marks: the HUD's (docs/interfaces.md, ui.marks). squads: the state's. sizes: building footprints by kind. */
    update(marks, squads, sizes, t) {
      used = 0; const beat = 0.82 + 0.18 * Math.sin(t * RINGS.beat);
      if (marks) {
        if (marks.site) lay(marks.site.x, marks.site.z, RINGS.siteR, marks.site.ok ? good : bad, beat);
        if (marks.ghost) lay(marks.ghost.x, marks.ghost.z, sizes[marks.ghost.kind]?.r ?? 3, marks.ghost.ok ? good : bad, beat);
        if (marks.ring) lay(marks.ring.x, marks.ring.z, marks.ring.r, marks.ring.ok ? good : bad, beat);
        if (marks.all || marks.selected >= 0) for (let i = 0; i < squads.length; i++) { const q = squads[i]; if (q.side || !(q.n > 0) || !(marks.all || q.id === marks.selected)) continue; lay(q.x, q.z, RINGS.squadR + Math.sqrt(q.n) * RINGS.perMan, lit, 0.9); if (q.flag) lay(q.flag.x, q.flag.z, RINGS.flagR, lit, beat); }
      }
      for (let i = used; i < pool.length; i++) pool[i].visible = false;
    },
    dispose() { for (const m of pool) { m.geometry.dispose(); m.material.dispose(); } group.removeFromParent(); },
  };
}
