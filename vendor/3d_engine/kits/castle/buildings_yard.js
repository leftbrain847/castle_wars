// The elephant yard, meant to say elephants from 60 m: a tall open arch of two great posts that an elephant with its tower walks under (3.4 m at the shoulder, 6 m with the tower),
// a bright elephant head and tusks on top of it, a howdah waiting on its rack, a ring of heavy logs, a great round trough and a mountain of hay.
import { BUILDINGS, STEP, small, between, beam, ball, rubble, flagPole, barrel } from './buildings_parts.js';

const C = BUILDINGS, TAU = Math.PI * 2;
const GATE = { x: 2.6, z: -3.5, h: 5.7, rise: 1.3, r: 0.55 }; // the arch: posts at +-x, straight to h, then up by rise
// the log ring, round from the arch's right post to its left; the gap at the front is the way in
const PEN = [[3.6, -3.5], [5.05, -1.6], [5.1, 1.1], [4.2, 3.5], [1.9, 4.9], [-1.9, 4.9], [-4.2, 3.5], [-5.1, 1.1], [-5.05, -1.6], [-3.6, -3.5]];

/** The head on the arch: domed brow, great ears, trunk hanging, two tusks. */
function head(p, y, z) {
  const far = p.level > 1;
  if (far) { // a domed brow, wide ears and a trunk that tapers away, in a dozen triangles
    p.drum('flag', 0, y, z + 0.2, [[0.02, -1.75], [0.75, 0], [0.02, 0.85]], { seg: 4 }); // brow to trunk tip in one
    p.sheet('flag', (u, v) => [(u - 0.5) * (1.8 + v * 1.2), y - 0.5 + v * 1.1, z], { nu: 1, nv: 1, one: true }); return; }
  ball(p, 'flag', 0, y, z, 0.75, 0.85, 0.65);
  for (const s of [-1, 1]) p.turn(s * 1.05, y + 0.02, z - 0.25, Math.PI / 2, 0, 0, () => p.drum('flag', 0, 0, 0, [[0.01, 0], [0.7, 0], [0.66, 0.2], [0.01, 0.24]], { seg: p.level ? 7 : 16, sz: 1.2 }));
  const trunk = [[0, y - 0.25, z + 0.45], [0, y - 0.85, z + 0.85], [0, y - 1.5, z + 0.85], [0.05, y - 1.85, z + 1.12]];
  for (let i = 0; i < 3; i++) beam(p, 'flag', trunk[i], trunk[i + 1], 0.27 - i * 0.055, { r1: (0.215 - i * 0.055) * 1.2, seg: p.level ? 5 : 9 });
  for (const s of [-1, 1]) { beam(p, 'plaster', [s * 0.4, y - 0.45, z + 0.45], [s * 0.6, y - 1.05, z + 1.05], 0.13, { r1: 0.1 }); beam(p, 'plaster', [s * 0.6, y - 1.05, z + 1.05], [s * 0.55, y - 0.95, z + 1.65], 0.085, { r1: 0.01 });
    if (p.near) ball(p, 'void', s * 0.34, y + 0.2, z + 0.58, 0.09, 0.09, 0.07); }
}

/** The howdah, a small crenellated wooden tower, standing on its rack with the saddle cloth hung over the rail. */
function howdah(p, damage) {
  const far = p.level > 1, down = damage > 1;
  p.at(3.2, 0, 1.3, -0.35, () => {
    p.step(STEP.frame); if (!far) for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.block('wood', sx * 0.8, -0.1, sz * 0.8, 0.24, down ? between(p, 0.5, 1) : 1.5, 0.24, small({ k: [0.6, 1] }));
    p.step(STEP.walls); if (!down && !far) for (const sz of [-1, 1]) p.block('wood', 0, 1.2, sz * 0.8, 1.9, 0.2, 0.16, small());
    p.step(STEP.roof);
    if (down) { p.block('planks', 0.1, 0.05, 0.2, 1.8, 0.5, 1.6, small({ ry: 0.6, rz: 0.18, k: 0.4 })); return; }
    const y = far ? 0 : 1.4;
    p.block('planks', 0, y, 0, 1.9, far ? 2.6 : 1.05, 1.9, small({ k: [0.7, 1] }));
    if (far) return;
    p.block('wood', 0, y - 0.04, 0, 2.05, 0.18, 2.05, small()).block('wood', 0, y + 0.95, 0, 2.08, 0.16, 2.08, small()).block('void', 0, y + 1.12, 0, 1.6, 0.02, 1.6, small());
    p.step(STEP.trim);
    for (const x of [-0.82, 0, 0.82]) for (const z of [-0.82, 0, 0.82]) if (x || z) p.block('planks', x, y + 1.1, z, 0.42, 0.42, 0.42, small({ k: damage && x > 0 ? 0.3 : 1 }));
    for (const s of [-1, 1]) { p.block('cloth', s * 1.0, 0.55, 0, 0.07, 0.86, 1.45, small()); p.block('flag', s * 1.05, 0.55, 0, 0.05, 0.14, 1.45, small()); }
    beam(p, 'wood', [0.75, y + 1.1, -0.75], [0.75, y + 2.45, -0.75], 0.05); p.sheet('banner', (u, v) => [0.75 + u * 0.9, y + 2.4 - v * 0.55 * (1 - u * 0.5), -0.75], { nu: 4, nv: 1, w: 0.9, h: 0.55 });
  });
}

export function elephant_yard(p, { damage }) {
  const far = p.level > 1, down = damage > 1, { x: X, z: Z, h: H, rise, r } = GATE;
  p.step(STEP.base); p.drum('thatch', 0, -C.deep, 0, [[5.1, 0], [5.1, C.deep + 0.05], [0, C.deep + 0.05]], { seg: far ? 8 : p.level ? 14 : 28, k: 0.55, sz: 0.96 });
  // the arch
  for (const s of [-1, 1]) {
    const h = down && s > 0 ? 2.4 : H, seg = far ? 5 : p.level ? 8 : 14;
    p.step(STEP.base); if (!far) p.drum('stone', s * X, -0.2, Z, [[r + 0.3, 0], [r + 0.2, 0.75], [0, 0.75]], { seg: p.level ? 6 : seg, k: [0.6, 1, 1] });
    p.step(STEP.frame); p.drum('wood', s * X, 0, Z, [[r, 0], [r * 0.93, h * 0.5]], { seg, k: [0.6, damage ? 0.7 : 1] });
    p.step(STEP.walls); p.drum('wood', s * X, h * 0.5, Z, [[r * 0.93, 0], [r * 0.86, h * 0.5], [0, h * 0.5]], { seg, k: down ? [0.5, 0.25, 0.25] : 1 });
    if (p.near && !down) { p.step(STEP.trim); for (const y of [2.2, H - 0.5]) p.drum('iron', s * X, y, Z, [[r * 0.99, 0], [r * 0.99, 0.18]], { seg }); }
  }
  p.step(STEP.rafters);
  if (!down) {
    const n = far ? 2 : p.level ? 4 : 8, at = (i) => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * X, H - 0.15 + Math.sin(a) * rise, Z]; };
    for (let i = 0; i < n; i++) if (!(damage && i === n - 2 && !far)) beam(p, 'wood', at(i), at(i + 1), 0.34, { seg: far ? 4 : 6 });
    if (!far) { beam(p, 'wood', [-X - 0.4, H - 0.35, Z], [X + 0.4, H - 0.35, Z], 0.17);
      p.step(STEP.roof); head(p, H + rise + 0.35, Z + 0.1);
      p.step(STEP.trim); for (const s of [-1, 1]) p.sheet('cloth', (u, v) => [s * (X - 0.05) + (u - 0.5) * 0.9, H - 0.6 - v * (2.6 + 0.3 * Math.sin(u * Math.PI)), Z + r + 0.04], { nu: 2, nv: p.level ? 1 : 2, w: 0.9, h: 2.8 }); }
    else { p.step(STEP.roof); head(p, H + rise + 0.35, Z + 0.1); }
  } else { beam(p, 'wood', [-X, H - 0.4, Z], [X - 1.2, 0.4, Z + 1.6], 0.3, { k: C.charred * 1.4 }); if (!far) ball(p, 'flag', 0.6, 0.55, Z + 2.2, 0.75, 0.7, 0.65); }
  howdah(p, damage);
  // the ring: stout posts and two courses of logs as thick as a man's thigh
  if (far) { p.step(STEP.trim); for (const [a, b] of [[0, 2], [2, 4], [5, 7], [7, 9]]) if (!(down && a % 2 === 0 || damage === 1 && a === 5)) beam(p, 'wood', [PEN[a][0], 0.8, PEN[a][1]], [PEN[b][0], 0.8, PEN[b][1]], 0.36); }
  else for (let i = 0; i < PEN.length; i++) {
    const [x, z] = PEN[i], h = down ? between(p, 0.6, 1.5) : 1.9;
    p.step(STEP.frame);
    p.drum('wood', x, -0.5, z, [[0.36, 0], [0.32, h + 0.5], [0, h + 0.7]], { seg: p.level ? 5 : 10, k: [0.55, down ? 0.4 : 1, 0.95] });
    if (i === PEN.length - 1 || i === 4) continue;
    const [u, v] = PEN[i + 1];
    p.step(STEP.walls);
    for (const y of [0.62, 1.45]) {
      if (down && i % 2 === 0 || damage === 1 && i === 5) { if (y < 1) beam(p, 'wood', [x, 0.9, z], [(x + u) / 2, 0.15, (z + v) / 2], 0.2, { k: 0.3, seg: p.level ? 4 : 7 }); continue; }
      beam(p, 'wood', [x, y, z], [u, y, v], 0.2, { seg: p.level ? 4 : 7 });
    }
  }
  p.step(STEP.trim);
  // the hay mountain, back left
  const heap = (x, z, rr, h, seg) => p.drum('thatch', x, 0.02, z, [[rr, 0], [rr * 0.93, h * 0.34], [rr * 0.7, h * 0.66], [rr * 0.36, h * 0.9], [0.05, h]], { seg, k: down ? [0.3, 0.4, 0.45, 0.4, 0.3] : [0.65, 0.85, 1, 1, 0.9] });
  if (far) p.drum('thatch', -3.1, 0, -1.2, [[1.8, 0], [0.05, 2.8]], { seg: 6 }); else { heap(-3.1, -1.3, 1.8, 2.9, p.level ? 9 : 16); if (p.near) heap(-3.6, 0.3, 1.15, 1.6, p.level ? 7 : 12); }
  // the trough, front left: round and great
  const tx = -2.4, tz = 2.4, seg = far ? 6 : p.level ? 12 : 22;
  p.drum('planks', tx, 0, tz, far ? [[1.35, 0], [1.45, 0.8]] : [[1.3, 0], [1.45, 0.8], [1.22, 0.8], [1.18, 0.55]], { seg, k: far ? [0.6, 1] : [0.6, 1, 1, 0.5] });
  p.drum('cloth', tx, 0.66, tz, [[1.25, 0], [0.01, 0.01]], { seg, k: 0.9 });
  if (!far) {
    for (const y of p.near ? [0.15, 0.62] : []) p.drum('iron', tx, y, tz, [[1.34 + y * 0.19, 0], [1.34 + y * 0.19, 0.1]], { seg });
    for (let i = 0; i < 3; i++) p.block('thatch', -0.6 - (i % 2) * 0.9, i === 2 ? 0.62 : 0.05, -2.3, 0.95, 0.62, 0.75, { b: 0.1, ry: between(p, -0.3, 0.3) });
    barrel(p, -4.3, 0, 1.7, 0.45, 1.1);
  }
  if (damage && !far) rubble(p, -1.4, -2.4, 1.0, down ? 9 : 3);
  if (down) { rubble(p, 2.2, Z + 0.6, 1.6, 11); rubble(p, 0.5, 1.5, 1.5); }
  return { door: [0, 0, 4.6], smoke: down ? [0, 1.4, Z] : undefined, flag: flagPole(p, -4.6, 0, -2.7, down ? 4 : 6.8, { damage: 0, size: 1.3 }) };
}
