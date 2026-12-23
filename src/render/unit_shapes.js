// One smooth plastic figure per kind, in real metres, facing +z with feet at y = 0 (right hand at -x).
// Plain stand-ins until the engine's animated armies arrive: what matters is the silhouette at game distance.
// Each vertex carries a grey shade (darker low down and underneath), so one team colour still shows its shape.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (p) => new THREE.Vector3(p[0], p[1], p[2]);

/** Rings of points joined up and closed by a point at each end; shared corners give smooth normals. */
function skin(rings, start, end, shade) {
  const seg = rings[0].length, pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  const a = rings.length * seg, last = (rings.length - 1) * seg;
  pos.push(start.x, start.y, start.z, end.x, end.y, end.z);
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < seg; k++) {
    const i = r * seg + k, j = r * seg + ((k + 1) % seg);
    idx.push(i, j, i + seg, j, j + seg, i + seg);
  }
  for (let k = 0; k < seg; k++) idx.push(a, (k + 1) % seg, k, a + 1, last + k, last + ((k + 1) % seg));
  return finish(pos, idx, shade);
}
function finish(pos, idx, shade) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length).fill(shade), 3));
  return g;
}
/** A round bar through points, a radius at each: limbs, trunks, shafts, horse bodies. sx/sy squash its section. */
function tube(points, radii, seg = 6, { shade = 1, sx = 1, sy = 1, cap = 0.7 } = {}) {
  const p = points.map(V), rings = [], dirs = p.map((_, i) => p[Math.min(i + 1, p.length - 1)].clone().sub(p[Math.max(i - 1, 0)]).normalize());
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(dirs[0].x) > 0.9) u.set(0, 0, -1);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.length; i++) {
    u.addScaledVector(dirs[i], -u.dot(dirs[i])).normalize(); // carried along so the bar never twists
    v.crossVectors(dirs[i], u);
    const r = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, c = Math.cos(a) * radii[i], s = Math.sin(a) * radii[i];
      r.push(new THREE.Vector3(p[i].x + (u.x * c + v.x * s) * sx, p[i].y + (u.y * c + v.y * s) * sy, p[i].z + (u.z * c + v.z * s)));
    }
    rings.push(r);
  }
  const n = p.length - 1;
  return skin(rings, p[0].clone().addScaledVector(dirs[0], -radii[0] * cap), p[n].clone().addScaledVector(dirs[n], radii[n] * cap), shade);
}
/** Upright stack of ovals [y, rx, rz, cz]: tunics, helmets, baskets. square < 1 rounds it towards a box. */
function loft(levels, seg = 10, { shade = 1, x = 0, z = 0, square = 1, lip = 0.3 } = {}) {
  const pw = (c) => Math.sign(c) * Math.abs(c) ** square;
  const rings = levels.map(([y, rx, rz = rx, cz = 0]) => Array.from({ length: seg }, (_, k) => {
    const a = (k / seg) * Math.PI * 2 + (square < 1 ? Math.PI / seg : 0); // so a box keeps its flat sides
    return new THREE.Vector3(x + pw(Math.cos(a)) * rx, y, z + cz - pw(Math.sin(a)) * rz);
  }));
  const a = levels[0], b = levels[levels.length - 1];
  return skin(rings, new THREE.Vector3(x, a[0] - a[1] * lip * 0.3, z + (a[3] || 0)), new THREE.Vector3(x, b[0] + b[1] * lip, z + (b[3] || 0)), shade);
}
function ball([x, y, z], rx, ry = rx, rz = rx, seg = 8, rings = 3, shade = 1) {
  const levels = [];
  for (let i = 1; i <= rings; i++) {
    const a = -Math.PI / 2 + (i / (rings + 1)) * Math.PI;
    levels.push([y + Math.sin(a) * ry, Math.cos(a) * rx, Math.cos(a) * rz]);
  }
  const g = loft(levels, seg, { shade, x, z, lip: 0 });
  const p = g.attributes.position;
  p.setY(p.count - 2, y - ry); p.setY(p.count - 1, y + ry);
  g.computeVertexNormals();
  return g;
}
/** A domed plate from an outline in its own x,y: shields, ears, capes. Front and back keep their own normals. */
function plate(outline, [x, y, z], yaw, dome, thick, shade = 1) {
  const n = outline.length, sides = [];
  for (const face of [1, -1]) {
    const pos = [], idx = [];
    for (const [px, py] of outline) pos.push(px, py, 0);
    if (face > 0) {
      for (const [px, py] of outline) pos.push(px * 0.6, py * 0.6, dome * 0.8 + thick);
      pos.push(0, 0, dome + thick);
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; idx.push(k, n + k, j, j, n + k, n + j, n + k, 2 * n, n + j); }
    } else {
      pos.push(0, 0, dome * 0.5);
      for (let k = 0; k < n; k++) idx.push(k, (k + 1) % n, n);
    }
    const g = finish(pos, idx, face > 0 ? shade : shade * 0.75);
    g.rotateY(yaw).translate(x, y, z);
    sides.push(g);
  }
  return sides;
}
// outlines run clockwise seen from the front, to face +z
const KITE = [[-0.27, 0.34], [0, 0.42], [0.27, 0.34], [0.23, -0.08], [0, -0.55], [-0.23, -0.08]];
const ROUND = Array.from({ length: 8 }, (_, k) => [-Math.cos((k / 8) * Math.PI * 2) * 0.34, Math.sin((k / 8) * Math.PI * 2) * 0.34]);
const EAR = [[-0.42, 0.45], [0, 0.66], [0.42, 0.5], [0.5, 0], [0.3, -0.5], [0, -0.68], [-0.25, -0.4], [-0.46, 0]];
const CAPE = [[-0.24, 0.48], [0.24, 0.48], [0.36, -0.05], [0.44, -0.62], [0, -0.55], [-0.44, -0.62], [-0.36, -0.05]];

// ---- people -------------------------------------------------------------------------------------------------
const leg = (s, fz) => [
  tube([[s * 0.11, 0.9, 0], [s * 0.13, 0.5, fz * 0.6 + 0.03], [s * 0.14, 0.1, fz]], [0.105, 0.082, 0.068], 6, { shade: 0.84 }),
  tube([[s * 0.14, 0.065, fz - 0.03], [s * 0.15, 0.055, fz + 0.15]], [0.08, 0.07], 4, { shade: 0.62 }),
];
const legs = () => [...leg(1, 0.14), ...leg(-1, -0.14)];
const arm = (s, elbow, hand, dy = 0, dz = 0, seg = 5) => tube([[s * 0.23, 1.42 + dy, dz], [elbow[0], elbow[1] + dy, elbow[2] + dz], [hand[0], hand[1] + dy, hand[2] + dz]], [0.1, 0.07, 0.066], seg, { shade: 0.94 });
const torso = (hem = 0.66, dy = 0, dz = 0) => loft([[hem + dy, 0.26, 0.2], [0.98 + dy, 0.175, 0.13], [1.22 + dy, 0.21, 0.15], [1.42 + dy, 0.27, 0.15], [1.52 + dy, 0.12, 0.1]], 8, { z: dz });
const face = (dy = 0, dz = 0, seg = 8) => ball([0, 1.63 + dy, 0.015 + dz], 0.12, 0.13, 0.125, seg, 2, 0.86);
const helm = (dy = 0, dz = 0) => loft([[1.67 + dy, 0.17], [1.76 + dy, 0.13], [1.87 + dy, 0.055]], 8, { z: dz, shade: 1.06, lip: 0.8 });
const kettle = (dy = 0) => loft([[1.68 + dy, 0.24], [1.72 + dy, 0.14], [1.82 + dy, 0.11]], 8, { shade: 1.06, lip: 0.5 });
const spearShaft = (x, z, from, to) => [
  tube([[x, from, z], [x, to, z]], [0.034, 0.034], 4, { shade: 0.8 }),
  tube([[x, to, z], [x, to + 0.12, z], [x, to + 0.36, z]], [0.05, 0.08, 0.004], 4, { sx: 1.2 }),
];
const swordArm = () => [
  arm(-1, [-0.46, 1.34, 0], [-0.44, 1.6, 0.22]),
  tube([[-0.44, 1.6, 0.22], [-0.45, 1.74, 0.25], [-0.53, 2.42, 0.33], [-0.54, 2.52, 0.34]], [0.04, 0.062, 0.05, 0.004], 4, { sy: 0.4, shade: 1.1 }),
  tube([[-0.6, 1.71, 0.245], [-0.3, 1.74, 0.245]], [0.03, 0.03], 4),
];

const spear = () => [
  ...legs(), torso(), face(), helm(),
  arm(-1, [-0.36, 1.12, 0], [-0.36, 1.12, 0.22]), arm(1, [0.36, 1.13, 0.04], [0.2, 1.12, 0.24]),
  ...spearShaft(-0.36, 0.22, 0.08, 2.5),
  ...plate(KITE, [0.19, 1.02, 0.29], 0.22, 0.09, 0.015),
];
const sword = () => [
  ...legs(), torso(), face(), helm(), ...swordArm(),
  arm(1, [0.36, 1.13, 0.04], [0.22, 1.12, 0.24]),
  ...plate(ROUND, [0.24, 1.12, 0.3], 0.3, 0.11, 0.015),
];
const captain = () => [ // a swordsman with a cape and a tall plume, no shield
  ...legs(), torso(), face(0, 0, 6), helm(), ...swordArm(),
  arm(1, [0.4, 1.16, 0.02], [0.3, 0.96, 0.18]),
  ...plate(CAPE, [0, 0.98, -0.27], Math.PI, 0.09, 0.02, 0.78),
  tube([[0, 1.86, 0.02], [0, 2.18, -0.14], [0, 1.94, -0.42]], [0.05, 0.14, 0.025], 4, { sx: 0.55, shade: 1.15 }),
];
const bowArc = () => tube(
  [[0.08, 0.78, 0.4], [0.08, 1.08, 0.63], [0.08, 1.46, 0.6], [0.08, 1.84, 0.63], [0.08, 2.14, 0.4]],
  [0.018, 0.038, 0.052, 0.038, 0.018], 4, { shade: 0.88 });
const archer = () => [
  ...legs(), torso(), face(), kettle(),
  arm(1, [0.2, 1.43, 0.3], [0.09, 1.46, 0.58]), arm(-1, [-0.46, 1.48, -0.08], [-0.1, 1.5, 0.1]),
  bowArc(),
  tube([[0.08, 0.79, 0.4], [-0.09, 1.5, 0.11], [0.08, 2.13, 0.4]], [0.008, 0.008, 0.008], 3),
  tube([[-0.09, 1.5, 0.11], [0.09, 1.47, 0.82]], [0.013, 0.013], 3),
  tube([[0.14, 0.98, -0.2], [-0.12, 1.54, -0.22]], [0.07, 0.095], 5, { shade: 0.72, cap: 0.3 }),
];
const worker = () => [
  ...legs(), torso(0.5), face(),
  loft([[1.6, 0.15, 0.15, -0.045], [1.72, 0.135, 0.14, -0.03], [1.8, 0.07, 0.08, -0.04]], 8, { shade: 0.8 }), // hood
  arm(-1, [-0.42, 1.28, 0.14], [-0.3, 1.55, 0.08]), arm(1, [0.33, 1.12, 0], [0.34, 0.86, 0.08]),
  ball([-0.28, 1.66, -0.1], 0.2, 0.18, 0.27, 8, 3, 0.74), // sack on the shoulder
];

// ---- horse and rider ----------------------------------------------------------------------------------------
const horseLeg = (x, z, kz, hz, ky = 0.58, hy = 0.08) => tube([[x * 0.85, 1.14, z], [x, ky, kz], [x, hy, hz]], [0.15, 0.072, 0.068], 5, { shade: 0.84 });
const cavalry = () => [
  tube([[0, 1.26, -0.82], [0, 1.25, -0.5], [0, 1.18, 0.1], [0, 1.27, 0.66]], [0.24, 0.39, 0.31, 0.28], 9, { sx: 0.86 }),
  tube([[0, 1.34, 0.6], [0, 1.72, 0.92], [0, 2.02, 1.02]], [0.27, 0.16, 0.12], 7, { sx: 0.7 }),
  tube([[0, 2.04, 1.0], [0, 1.88, 1.22], [0, 1.66, 1.45]], [0.14, 0.11, 0.075], 6, { sx: 0.85 }),
  ...[1, -1].map((s) => tube([[s * 0.07, 2.08, 1.0], [s * 0.1, 2.27, 0.98]], [0.055, 0.008], 3)),
  tube([[0, 2.1, 0.93], [0, 1.57, 0.52]], [0.06, 0.09], 4, { sx: 0.5, shade: 0.68 }), // mane
  tube([[0, 1.38, -0.95], [0, 1.18, -1.24], [0, 0.55, -1.3]], [0.07, 0.13, 0.03], 4, { shade: 0.68 }),
  horseLeg(0.2, 0.55, 0.78, 0.66), horseLeg(-0.2, 0.55, 1.0, 0.86, 0.86, 0.46),
  horseLeg(0.21, -0.62, -0.86, -0.72), horseLeg(-0.21, -0.62, -0.66, -1.0),
  loft([[1.05, 0.36, 0.34], [1.55, 0.24, 0.31]], 8, { shade: 0.72, z: -0.06, square: 0.7 }), // saddle cloth
  ...[1, -1].map((s) => tube([[s * 0.14, 1.62, -0.08], [s * 0.4, 1.4, 0.24], [s * 0.43, 0.92, 0.12]], [0.11, 0.085, 0.07], 4, { shade: 0.9 })),
  torso(0.9, 0.62, -0.08), face(0.62, -0.08), helm(0.62, -0.08),
  arm(-1, [-0.38, 1.14, 0], [-0.38, 1.16, 0.28], 0.62, -0.08, 4), arm(1, [0.36, 1.13, 0.04], [0.24, 1.12, 0.28], 0.62, -0.08, 4),
  tube([[-0.4, 1.52, -0.55], [-0.4, 2.02, 1.8]], [0.042, 0.032], 4, { shade: 0.8 }), // lance
  tube([[-0.4, 2.02, 1.8], [-0.4, 2.1, 2.16]], [0.07, 0.004], 4),
  ...plate(KITE, [0.42, 1.78, 0.12], 1.25, 0.08, 0.015),
];

// ---- elephant -----------------------------------------------------------------------------------------------
const elephant = () => [
  tube([[0, 2.05, -1.45], [0, 2.1, -1.05], [0, 1.98, -0.15], [0, 2.16, 0.7], [0, 2.3, 1.2]], [0.55, 0.96, 0.9, 0.98, 0.62], 12, { sx: 0.93 }),
  ball([0, 2.58, 1.68], 0.55, 0.68, 0.56, 10, 4),
  tube([[0, 2.45, 2.0], [0, 1.95, 2.34], [0, 1.3, 2.45], [0, 0.78, 2.54], [0, 0.64, 2.82], [0, 0.82, 3.02]], [0.32, 0.23, 0.17, 0.13, 0.11, 0.085], 7),
  ...[1, -1].flatMap((s) => [
    ...plate(EAR, [s * 0.82, 2.46, 1.5], s * 0.42, 0.14, 0.04, 0.92),
    tube([[s * 0.25, 2.12, 2.04], [s * 0.4, 1.66, 2.42], [s * 0.42, 1.6, 2.8], [s * 0.36, 1.82, 3.06]], [0.11, 0.095, 0.07, 0.012], 4, { shade: 1.15 }),
    tube([[s * 0.48, 1.85, 0.8], [s * 0.54, 0.95, 0.9], [s * 0.54, 0.14, 0.92]], [0.42, 0.29, 0.31], 8, { shade: 0.88, cap: 0.4 }),
    tube([[s * 0.5, 1.95, -0.95], [s * 0.55, 0.95, -1.08], [s * 0.54, 0.14, -0.96]], [0.5, 0.29, 0.31], 8, { shade: 0.82, cap: 0.4 }),
  ]),
  tube([[0, 2.35, -1.55], [0, 1.85, -1.95], [0, 1.15, -1.92]], [0.12, 0.07, 0.06], 6, { shade: 0.8 }),
  // tower: blanket, basket with a rim and four posts, and a man standing in it
  loft([[2.55, 0.99, 0.86], [2.85, 0.93, 0.84], [3.05, 0.6, 0.7]], 10, { shade: 0.66, z: -0.1, square: 0.75 }),
  loft([[2.98, 0.64, 0.76], [3.45, 0.73, 0.85], [3.6, 0.8, 0.92], [3.68, 0.74, 0.86]], 10, { shade: 0.9, z: -0.1, square: 0.45, lip: 0.02 }),
  ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => tube([[a * 0.62, 3.55, -0.1 + b * 0.74], [a * 0.64, 4.0, -0.1 + b * 0.76]], [0.095, 0.095], 4, { shade: 0.85 })),
  torso(0.9, 2.72, -0.1), face(2.72, -0.1), helm(2.72, -0.1),
  arm(-1, [-0.42, 1.28, 0.1], [-0.34, 1.34, 0.34], 2.72, -0.1), arm(1, [0.36, 1.13, 0.1], [0.24, 1.12, 0.3], 2.72, -0.1),
  tube([[-0.34, 3.4, 0.24], [-0.34, 5.2, 0.24]], [0.035, 0.035], 4, { shade: 0.8 }),
  tube([[-0.34, 5.2, 0.24], [-0.34, 5.5, 0.24]], [0.075, 0.004], 4),
];

// ---- siege engines ------------------------------------------------------------------------------------------
const beam = (a, b, r, shade = 0.8, r2 = r, seg = 6) => tube([a, b], [r, r2], seg, { shade, cap: 0.35 });
const wheel = (x, z) => {
  const g = loft([[-0.11, 0.52], [0.11, 0.52]], 9, { shade: 0.68, lip: 0.05 });
  g.rotateZ(Math.PI / 2).translate(x, 0.52, z);
  return [g, beam([x - 0.2, 0.52, z], [x + 0.2, 0.52, z], 0.11, 0.95, 0.11, 4)];
};
const trebuchet = () => [
  ...[1, -1].flatMap((s) => [
    beam([s * 0.95, 0.55, -2.1], [s * 0.95, 0.55, 2.1], 0.18, 0.74),
    beam([s * 0.95, 0.55, 1.35], [s * 0.9, 3.65, 0], 0.15, 0.82, 0.12),
    beam([s * 0.95, 0.55, -1.35], [s * 0.9, 3.65, 0], 0.15, 0.82, 0.12),
    beam([s * 0.93, 1.85, -0.78], [s * 0.93, 1.85, 0.78], 0.09),
    ...wheel(s * 1.22, 1.5), ...wheel(s * 1.22, -1.5),
  ]),
  beam([-1.05, 0.55, 1.75], [1.05, 0.55, 1.75], 0.14, 0.72), beam([-1.05, 0.55, -1.75], [1.05, 0.55, -1.75], 0.14, 0.72),
  beam([-1.18, 3.5, 0], [1.18, 3.5, 0], 0.13, 0.7),
  tube([[0, 2.75, 0.85], [0, 3.5, 0], [0, 5.9, -2.7]], [0.2, 0.19, 0.08], 6, { shade: 0.95, cap: 0.35 }), // throwing arm
  beam([-0.42, 2.78, 0.85], [0.42, 2.78, 0.85], 0.07),
  loft([[1.35, 0.46, 0.4], [1.45, 0.54, 0.46], [2.45, 0.6, 0.52], [2.55, 0.5, 0.44]], 12, { shade: 1.08, z: 0.9, square: 0.4, lip: 0.05 }), // counterweight
  tube([[0, 5.9, -2.7], [0, 4.75, -2.95]], [0.035, 0.035], 4, { shade: 0.7 }),
  ball([0, 4.6, -2.98], 0.27, 0.25, 0.27, 8, 3, 0.9),
];
const ramWheel = (x, z) => {
  const g = loft([[-0.11, 0.48], [0.11, 0.48]], 10, { shade: 0.66, lip: 0.06 });
  g.rotateZ(Math.PI / 2).translate(x, 0.48, z);
  return [g, beam([x - 0.2, 0.48, z], [x + 0.2, 0.48, z], 0.1, 0.95, 0.1, 4)];
};
const ram = () => [
  tube([[0, 1.15, -2.1], [0, 1.15, 0.4], [0, 1.15, 2.2]], [0.27, 0.27, 0.27], 8, { shade: 0.92, cap: 0.2 }), // the log
  tube([[0, 1.15, 2.15], [0, 1.15, 2.55], [0, 1.15, 2.85]], [0.36, 0.34, 0.12], 8, { shade: 1.15, cap: 0.4 }),   // iron head
  tube([[0, 2.05, -1.65], [0, 2.14, 0], [0, 2.05, 1.65]], [0.9, 0.98, 0.9], 10, { sy: 0.7, shade: 0.82, cap: 0.08 }), // hide roof
  tube([[0, 2.86, -1.8], [0, 2.86, 1.8]], [0.09, 0.09], 3, { shade: 1.1 }), // ridge pole
  ...[1, -1].flatMap((s) => [
    beam([s * 0.8, 0.62, -1.75], [s * 0.8, 0.62, 1.75], 0.14, 0.74),
    ...[1.35, -1.35].flatMap((z) => [beam([s * 0.8, 0.62, z], [s * 0.8, 2.0, z], 0.1, 0.8, 0.1, 3), ...ramWheel(s * 1.02, z)]),
  ]),
];

// ---- the moat's croc, built round the waterline ----------------------------------------------------------------
const croc = () => [
  tube([[0, 0.06, -1.0], [0, 0.1, -0.45], [0, 0.11, 0.3], [0, 0.13, 0.82]], [0.17, 0.35, 0.36, 0.22], 10, { sx: 1.2, sy: 0.7 }),
  tube([[0, 0.16, 0.82], [0, 0.18, 1.14], [0, 0.13, 1.55], [0, 0.13, 1.98]], [0.23, 0.21, 0.11, 0.095], 8, { sy: 0.62, shade: 1.05 }),
  ...[1, -1].map((s) => ball([s * 0.13, 0.32, 1.1], 0.075, 0.085, 0.09, 6, 2, 1.15)),
  tube([[0, 0.08, -0.98], [0.14, 0.07, -1.55], [0.42, 0.06, -2.05], [0.72, 0.05, -2.4]], [0.19, 0.13, 0.075, 0.015], 6, { sy: 0.8 }),
  ...[1, -1].flatMap((s) => [0.5, -0.6].map((z) => tube([[s * 0.28, 0.08, z], [s * 0.6, 0.05, z + 0.02], [s * 0.68, -0.02, z + 0.27]], [0.13, 0.09, 0.07], 5, { shade: 0.86 }))),
  ...[0.45, 0.15, -0.15, -0.45, -0.75, -1.05].map((z) => tube([[0, 0.3, z], [0, 0.45 - Math.max(0, -z) * 0.12, z - 0.07]], [0.085, 0.006], 4, { sx: 1.4, shade: 0.78 })),
];

// ---- a loaded cart for a town on the move ----------------------------------------------------------------------
const cart = () => [
  tube([[0, 1.0, -1.35], [0, 1.0, 1.35]], [0.62, 0.62], 8, { sy: 0.45, shade: 0.78, cap: 0.1 }), // the bed
  tube([[0, 1.45, -1.1], [0, 1.6, 0], [0, 1.45, 1.1]], [0.5, 0.62, 0.5], 9, { sy: 0.85, shade: 1.05, cap: 0.3 }), // the load under its cloth
  ...[1, -1].flatMap((s) => [beam([s * 0.35, 0.9, 1.3], [s * 0.3, 0.75, 2.9], 0.07, 0.8, 0.07, 3), ...ramWheel(s * 0.78, -0.75), ...ramWheel(s * 0.78, 0.75)]),
];

const PARTS = { spear, sword, archer, cavalry, trebuchet, elephant, ram, captain, croc, worker, townsfolk: worker, cart };

/** The one merged geometry for a kind; an unknown kind gets the swordsman. */
export function unitGeometry(kind) {
  const list = (Object.hasOwn(PARTS, kind) ? PARTS[kind] : sword)();
  const g = mergeGeometries(list);
  for (const part of list) part.dispose();
  // baked shade: feet and undersides sit in their own shadow
  const p = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const low = kind === 'croc' ? 1 : 0.86 + 0.14 * Math.min(1, p.getY(i) / 1.3);
    // gentle: the paint must stay as bright as the side's colour
    const k = (0.3 + 0.7 * col.getX(i)) * low * (0.93 + 0.07 * Math.min(1, nor.getY(i) + 1));
    col.setXYZ(i, k, k, k);
  }
  return g;
}
