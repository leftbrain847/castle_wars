// The keep: size 1 a square stone keep with corner turrets, buttresses, tall windows and a stair up to a raised door; size 2 the great castle, with a stepped upper hall,
// four round towers of different heights and a high central spire.
//
//   const geo = castleKeep(THREE, { shapePen }, { size: 2, level: 1 });
//   geo.userData.posts -> where archers stand;  geo.userData.marks -> { door, flag, banners }
import { castlePen } from './pen.js';
import { roundTower, opening, hipRoof, coneRoof, finial, rubbleAt, flat, onWall, packed, cap } from './towers.js';

export const KEEP = {
  1: { w: 10.5, d: 9.5, h: 13, roof: 5.2, turret: { r: 1.5, over: 2.6, cone: 4.2 } },
  2: { w: 17, d: 13.5, h: 13, roof: 4.2, towers: { r: 2.5, x: 8.8, z: 7, h: [15.5, 17.5, 21, 18.5] }, hall: { w: 11, d: 9, h: 20 }, spire: { r: 2.3, z: -1.6, h: 32, cone: 9.4 }, stage: { r: 4.3, rise: 5, shoulder: 2.2 } },
  door: { y: 3.6, x: -2.2, w: 1.6, h: 2.5 }, step: { rise: 0.3, run: 0.44 },
  reveal: 0.42, batter: { y0: 1.25, y1: 3.4, out: 0.6 }, string: { out: 0.26, h: 0.36 }, pilaster: 0.7, // how deep the facade is
  shear: 0.56, // a broken keep stands to about this part of its height
};
const TAU = Math.PI * 2;

/** A frame on face f of a w x d block (0 front, 1 right, 2 back, 3 left): x along the wall, z 0 at its face. -> fn(length of the face) */
const face = (pen, w, d, f, fn) => pen.at(0, 0, 0, f * Math.PI / 2, () => pen.at(0, 0, (f % 2 ? w : d) / 2, 0, () => fn(f % 2 ? d : w)));

/** A block of masonry from y0 to y1, split into two so it rises in courses. */
function walls(pen, w, d, y0, y1, steps, k = [0.74, 1, 0.84]) {
  const mid = (y0 + y1) / 2;
  if (!pen.mid) { pen.step(steps[0]); pen.block('stone', 0, y0, 0, w, y1 - y0, d, { b: 0, k: [k[0], k[2]] }); return; }
  pen.step(steps[0]); pen.block('stone', 0, y0, 0, w, mid - y0, d, { b: 0, k: [k[0], k[1]] });
  pen.step(steps[1]); pen.block('stone', 0, mid, 0, w - 0.02, y1 - mid, d - 0.02, { b: 0, k: [k[1], k[2]] });
}
const band = (pen, w, d, y, out = KEEP.string.out, h = KEEP.string.h) => { if (pen.mid) pen.block('dark', 0, y, 0, w + out * 2, h, d + out * 2, { b: 0.06 }); };

/** Corbels, a parapet and capped merlons round the top of a block whose walk is at y. */
function parapet(pen, w, d, y, damage, steps) {
  const pw = w + 0.8, pd = d + 0.8;
  pen.step(steps[0]);
  if (pen.near) for (let f = 0; f < 4; f++) face(pen, w, d, f, (len) => { const n = Math.round(len / 1.45); for (let i = 0; i < n; i++) pen.block('stone', -len / 2 + (i + 0.5) * len / n, y - 0.72, 0.17, 0.38, 0.56, 0.42, { b: 0, k: 0.8 }); });
  pen.step(steps[1]);
  if (!pen.mid) { pen.block('stone', 0, y - 0.5, 0, pw, 1.1, pd, { b: 0, k: [0.75, 1] }); for (let f = 0; f < 2; f++) face(pen, pw, pd, f, (len) => { for (const x of [-0.25, 0.25]) pen.block('stone', x * len, y + 0.6, -0.25, len * 0.2, 0.75, 0.44, { b: 0 }); }); return; }
  pen.block('planks', 0, y - 0.18, 0, w - 0.04, 0.16, d - 0.04, { b: 0, k: 0.8 });
  for (let f = 0; f < 4; f++) face(pen, pw, pd, f, (len) => { pen.block('stone', -0.2, y - 0.18, -0.2, len - 0.4, 0.78, 0.4, { b: 0.05, k: [0.85, 1] });
    const n = Math.round(len / 2.1); for (let i = 0; i < n; i++) { const x = -len / 2 + 0.55 + i * (len - 1.1) / (n - 1); if (damage && f === 0 && (i === 1 || i === n - 2) || damage && f === 1 && i === 2) continue; const chip = damage && f === 0 && i === 3, mh = chip ? 0.4 : 0.76;
      pen.block('stone', x, y + 0.58, -0.22, 0.88, mh, 0.44, { b: 0.05, rz: chip ? 0.13 : 0 }); if (pen.near && !chip) pen.block('plaster', x, y + 0.57 + mh, -0.2, 1.02, 0.14, 0.56, { b: 0, k: 0.82 }); } });
}

/** A small round turret on a corner, from y0 up, with its own parapet and steep cone. */
function turret(pen, x, z, r, y0, top, cone, o = {}) {
  const seg = pen.near ? 16 : pen.mid ? 8 : 6, damage = o.damage ?? 0, cut = o.cut;
  pen.step(o.step ?? 1);
  if (!pen.mid) { pen.drum('stone', x, y0, z, cut ? [[r, 0], [r, cut - y0]] : [[r, 0], [r, top - 0.6 - y0], [r * 1.22, top - y0], [r * 1.22, top + 0.75 - y0]], { seg, k: cut ? [0.65, 1] : [0.65, 0.86, 0.95, 1] }); if (!cut) cap(pen, x, top + 0.74, z, r * 1.2, seg); } // far off the crown is just its flare
  else { pen.drum('dark', x, y0, z, [[r * 1.22, 0], [r * 1.18, 1.8], [r, 2.6]], { seg, k: [0.55, 0.75, 0.92] }); pen.step(o.step ?? 2); pen.drum('stone', x, y0 + 2.6, z, [[r, 0], [r * 0.97, (cut ?? top - 0.5) - y0 - 2.6]], { seg, k: [0.85, cut ? 1 : 0.7] }); if (!cut) cap(pen, x, top - 0.51, z, r * 0.96, seg); }
  if (cut) { pen.step(3); pen.drum('rubble', x, cut - 0.1, z, [[r * 0.97, 0.1], [r * 0.5, 0.45], [0, 0.3]], { seg }); if (pen.mid) for (let i = 0; i < 4; i++) { const a = 1.9 + i * 0.55; onWall(pen, x, z, a, cut - 0.1, r - 0.25, () => pen.block('stone', 0, 0, 0, 0.55, 0.3 + (i % 3) * 0.35, 0.4, { b: 0.06, rz: (pen.R() - 0.5) * 0.3 })); } return; }
  if (pen.near) for (const [y, da] of [[top - 4.6, 0.1]]) { const [a, rf] = flat(pen, (o.facing ?? Math.PI / 2) + da, r, seg); onWall(pen, x, z, a, y, rf, () => opening(pen, 0.2, 1, { t: 0.14, plain: true })); }
  pen.step(o.crown ?? 4);
  const rp = r * 1.22;
  if (pen.mid) { pen.drum('dark', x, top - 0.6, z, [[r * 0.97, 0], [rp, 0.55]], { seg, k: [0.8, 0.9] }).drum('stone', x, top - 0.05, z, [[rp, 0], [rp, 0.75], [r * 0.9, 0.75]], { seg }); cap(pen, x, top + 0.69, z, r * 0.9, seg, 'planks');
    for (let i = 0, n = pen.near ? 6 : 4; i < n; i++) { if (damage && i === 2) continue; onWall(pen, x, z, i / n * TAU + 0.55, top + 0.69, rp - 0.17, () => pen.block('stone', 0, 0, 0, rp * 0.55, 0.55, 0.32, { b: 0 })); } }
  if (cone) { pen.step(o.roof ?? 6); coneRoof(pen, x, top + 0.68, z, rp * 1.04, cone, { seg, hole: damage && pen.mid ? Math.PI / 2 - 0.2 : null }); pen.step(7); finial(pen, x, top + 0.68 + cone, z, 0.7); }
}

/** The stone stair up to the raised door on the front, with the doorway itself and a little roof over it. -> the door's foot */
function forebuilding(pen, d, damage) {
  const D = KEEP.door, S = KEEP.step, z = d / 2, n = Math.round(D.y / S.rise), x0 = D.x + 1.3, wide = 2;
  pen.step(1); if (pen.mid) pen.block('dark', D.x, -1.5, z + wide / 2 + 0.05, 2.7, 2.3, wide + 0.1, { b: 0.06, k: [0.6, 0.85] });
  pen.block('stone', D.x, 0.8, z + wide / 2, 2.6, D.y - 0.8, wide, { b: 0.05, k: [0.8, 1] });
  const per = pen.near ? 1 : pen.mid ? 2 : 6;
  for (let i = 0; i < n; i += per) { const rise = D.y - i * S.rise, run = S.run * Math.min(per, n - i), x = x0 + i * S.run + run / 2; pen.step(rise > 2 ? 2 : 1); pen.block('stone', x, pen.mid ? -0.5 : 0, z + wide / 2 - 0.05, run, rise + (pen.mid ? 0.5 : 0), wide - 0.1, { b: 0, k: [0.72, i % 2 ? 0.95 : 1.05] });
    if (pen.mid) pen.block(i % 2 ? 'stone' : 'plaster', x, rise - 0.02, z + wide + 0.06, run + 0.04, 0.62, 0.3, { b: 0, k: i % 2 ? 1 : 0.76 }); }
  pen.step(3);
  if (pen.mid) pen.block('stone', D.x - 1.16, D.y, z + wide / 2 + 0.07, 0.3, 0.9, wide - 0.12, { b: 0.05 }).block('stone', D.x, D.y, z + wide + 0.06, 2.6, 0.9, 0.3, { b: 0.05 });
  pen.at(D.x, D.y, z, 0, () => { if (pen.mid) pen.block('wood', damage > 0 ? -0.2 : 0, 0, 0.04, D.w - (damage > 0 ? 0.45 : 0.08), D.h, 0.06, { b: 0, k: 0.75 }); opening(pen, D.w, D.h, { arch: true, sill: false, t: 0.3 });
    if (pen.near) for (const y of [0.5, 1.8]) pen.block('iron', damage > 0 ? -0.2 : 0, y, 0.09, D.w - 0.5, 0.1, 0.03, { b: 0 }); });
  pen.step(6); if (pen.mid) { pen.block('roof', D.x, D.y + D.h + 0.75, z + 0.6, 2.8, 0.14, 1.5, { rx: 0.5, b: 0.03 }); for (const s of [-1.1, 1.1]) pen.rod('wood', [D.x + s, D.y + D.h - 0.1, z + 0.02], [D.x + s, D.y + D.h + 0.5, z + 1.05], 0.08, { seg: 4 }); }
  return [D.x, D.y, z + 0.6];
}

/** Pilaster buttresses with a stepped shoulder. */
function buttresses(pen, w, d, h, xs) {
  const P = KEEP.pilaster;
  for (let f = 0; f < (pen.mid ? 4 : 1); f++) face(pen, w, d, f, () => { for (const x of xs[f] ?? []) { pen.step(1); if (pen.mid && !pen.near) pen.block('stone', x, -0.6, P / 2 - 0.02, 1.05, h * 0.75 + 2, P + 0.04, { b: 0, k: [0.7, 1.1] }); else if (pen.mid) { pen.block('dark', x, -1.5, P / 2, 1.3, 2.9, P + 0.2, { b: 0, k: [0.55, 0.85] }); pen.block('stone', x, 1.4, P / 2 - 0.05, 1, h * 0.45, P, { b: 0.05, k: [0.85, 1.1] }); pen.step(2); pen.block('stone', x, 1.4 + h * 0.45, P * 0.34, 0.92, h * 0.3, P * 0.7, { b: 0, k: 1.08 }); pen.block('plaster', x, 1.4 + h * 0.75, P * 0.34, 1.05, 0.22, P * 0.85, { b: 0, k: 0.8 }); } else pen.block('stone', x, -1, 0.15, 1, h * 0.75, 0.4, { b: 0 }); } });
}

/** The skirt of the walls, leaning out to the ground so shot glances off. */
function batter(pen, w, d) {
  const B = KEEP.batter, H = B.y1 - B.y0;
  pen.step(1); for (let f = 0; f < 4; f++) face(pen, w, d, f, (len) => pen.sheet('dark', (u, v) => [(u * 2 - 1) * (len / 2 + B.out * (1 - v)), B.y0 + v * H, 0.02 + B.out * (1 - v)], { nu: 1, nv: 1, one: true, w: len + B.out, h: H }));
}

/** Windows on a face: [x, y, w, h] each. */
function windows(pen, w, d, f, list, step = 2) {
  pen.step(step);
  face(pen, w, d, f, () => { for (const [x, y, ww, hh] of list) pen.at(x, y, 0, 0, () => { if (pen.near) opening(pen, ww, hh, { arch: true, mullion: ww > 0.7, t: 0.19, plain: true, reveal: KEEP.reveal }); else if (pen.mid && f !== 2) { pen.block('void', 0, 0, -0.01, ww, hh, 0.09, { b: 0 }); if (f === 0) { pen.block('void', 0, hh - ww * 0.354, -0.015, ww * 0.707, ww * 0.707, 0.08, { b: 0, rz: Math.PI / 4 }).block('plaster', 0, -0.18, 0.16, ww + 0.55, 0.2, 0.36, { b: 0, k: 0.9 }); if (ww > 0.7) for (const s of [-1, 1]) pen.block('plaster', s * (ww / 2 + 0.12), 0, 0.15, 0.24, hh, 0.34, { b: 0, k: 0.85 }); } else pen.block('plaster', 0, hh, 0.16, ww + 0.4, 0.24, 0.36, { b: 0, k: 0.9 }); } else if (f === 0 && ww > 0.7) pen.sheet('void', (u, v) => [(u - 0.5) * ww, v * hh, 0.05], { nu: 1, nv: 1, one: true, w: ww, h: hh }); }); });
}

/** A hole knocked in a flat face, with cracks. */
function breach(pen, x, y, s = 1) {
  pen.at(x, y, 0, 0, () => {
    const slot = pen.mid ? 'rubble' : 'void', k = pen.mid ? 0.4 : 1;
    pen.block(slot, 0, -0.55 * s, -0.04, 1.2 * s, 1.1 * s, 0.12, { b: 0, k }).block(slot, 0.1, -0.62 * s, -0.05, 0.85 * s, 1.24 * s, 0.12, { b: 0, rz: 0.6, k: k * 0.85 });
    if (!pen.mid) return;
    for (let i = 0; i < (pen.near ? 2 : 0); i++) pen.block('rubble', (i - 0.5) * 0.45 * s, (i ? 0 : -0.3) * s, 0.03 + i * 0.02, 0.34 * s, 0.22 * s, 0.1, { rz: pen.R() - 0.5, b: 0, k: 0.65 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; pen.block('rubble', Math.cos(a) * 0.76 * s, Math.sin(a) * 0.68 * s - 0.15, 0.11 + i * 0.004, 0.48 * s, 0.3 * s, 0.34, { rz: a + pen.R(), b: 0 }); }
    for (let i = 0; i < 9; i++) { const up = i < 5 ? 1 : -1, j = i < 5 ? i : i - 5; pen.block('void', up * 0.2 + (i % 2) * 0.24 * up, up > 0 ? 0.55 * s + j * 0.48 : -1.2 * s - j * 0.48, 0.008 + i * 0.001, 0.12 - j * 0.014, 0.6, 0.03, { rz: i % 2 ? 0.45 : -0.45, b: 0 }); }
  });
}

/** Ragged stumps of wall left standing round a broken block from y up, highest at the back left. */
function stumps(pen, w, d, y, high) {
  pen.step(3); pen.block('rubble', 0, y - 0.4, 0, w - 1.6, 0.65, d - 1.6, { b: 0, k: 0.7 });
  for (let f = 0; f < 4; f++) face(pen, w, d, f, (len) => { const n = Math.max(2, Math.round(len / (pen.near ? 1.2 : pen.mid ? 2.4 : 5))), seg = len / n;
    for (let i = 0; i < n; i++) { const t = (f + (i + 0.5) / n) / 4, up = Math.max(0, Math.cos((t - 0.66) * TAU)) * high * (0.7 + pen.R() * 0.5), x = -len / 2 + (i + 0.5) * seg; pen.step(3 + Math.min(3, Math.floor(up / 1.5)));
      if (up > 0.25) pen.block('stone', x, y - 0.02, -0.4, seg, up, 0.78, { b: pen.near ? 0.06 : 0 });
      if (pen.mid) pen.block('rubble', x + (pen.R() - 0.5) * 0.3, y + up - 0.08, -0.42, seg * 0.6, 0.25 + pen.R() * 0.35, 0.62, { ry: pen.R() - 0.5, rz: (pen.R() - 0.5) * 0.4, b: pen.near ? 0.07 : 0 }); } });
  if (pen.mid) for (let i = 0; i < 4; i++) { const x = -w * 0.3 + i * w * 0.2; pen.step(6); pen.rod('wood', [x, y + 0.3, -d * 0.38], [x + (pen.R() - 0.5) * 2, y + 0.6 + pen.R() * 1.6, d * (0.2 + pen.R() * 0.3)], 0.16, { seg: 4 }); }
}

/** A banner hung flat on a wall face, swallow tailed, on an iron bar. */
function hung(pen, x, y, w, h) {
  pen.step(7); pen.sheet('flag', (u, v) => [x + (0.5 - u) * w, y - v * (h - (1 - Math.abs(u * 2 - 1)) * w * 0.55), 0.07 + Math.sin(u * 9) * 0.03 * v + v * 0.04], { nu: 6, nv: 4, one: true, w, h, vary: 0 });
  if (pen.mid) pen.rod('iron', [x - w / 2 - 0.18, y + 0.02, 0.07], [x + w / 2 + 0.18, y + 0.02, 0.07], 0.07, { seg: 4 });
}

const plinth = (pen, w, d) => { pen.step(0); if (pen.mid) pen.block('dark', 0, -1.5, 0, w + 0.9, 2.1, d + 0.9, { b: 0.1, k: [0.55, 0.75] }).block('dark', 0, 0.6, 0, w + 0.45, 0.7, d + 0.45, { b: 0.12, k: [0.75, 0.92] }); else pen.block('dark', 0, -1.5, 0, w + 0.6, 2.7, d + 0.6, { b: 0, k: [0.6, 0.9] }); };
const around = (posts, w, d, y, list) => { for (const [f, t] of list) { const a = f * Math.PI / 2, x = t * (f % 2 ? d : w), out = (f % 2 ? w : d) / 2 - 0.55; posts.push({ x: x * Math.cos(a) + out * Math.sin(a), y, z: -x * Math.sin(a) + out * Math.cos(a), ry: a }); } };

function small(pen, damage) {
  const K = KEEP[1], { w, d, h } = K, T = K.turret, broken = damage > 1, top = broken ? h * KEEP.shear : h, posts = [];
  plinth(pen, w, d); walls(pen, w, d, 1.25, top, [1, 2], [0.74, 1, broken ? 1 : 0.84]); batter(pen, w, d);
  band(pen, w, d, 3.45); if (!broken) { pen.step(2); band(pen, w, d, 8.1); } // on the upper courses, not before them
  buttresses(pen, w, d, top, [[1.75], [-1.8, 1.8], [-2, 2], [-1.8, 1.8]]);
  const door = forebuilding(pen, d, damage);
  windows(pen, w, d, 0, [[3.1, 4.6, 0.6, 1.4], ...(broken ? [] : [[-2.4, 8.9, 0.95, 2.1], [0.4, 8.9, 0.95, 2.1], [3.1, 8.9, 0.95, 2.1]])]);
  for (const f of [1, 2, 3]) windows(pen, w, d, f, [[0, 4.6, 0.55, 1.3], ...(broken ? [] : [[f === 2 ? -3.3 : -2.8, 8.9, 0.8, 1.9], [f === 2 ? 3.3 : 2.8, 8.9, 0.8, 1.9], [0, 9.2, 0.6, 1.5]])]);
  if (damage) { pen.step(3); face(pen, w, d, 0, () => breach(pen, 1.3, broken ? 4.2 : 7, 1.15)); if (broken) face(pen, w, d, 1, () => breach(pen, 1.5, 4.4)); rubbleAt(pen, 3.5, 0, d / 2 + 2.6, broken ? 2.6 : 1.1, pen.near ? (broken ? 24 : 7) : pen.mid ? (broken ? 10 : 3) : 2, pen.mid ? 0.65 : 1.2); }
  CORNERS.forEach(([sx, sz], i) => turret(pen, sx * w / 2, sz * d / 2, T.r, -1.5, h + T.over - (i % 2) * 0.5, T.cone + (i % 3) * 0.3, { facing: Math.atan2(sz, sx), damage: damage && i === 0 ? 1 : 0, cut: broken ? [h * 0.66, h * 0.5, h * 1.02, h * 0.8][i] : null }));
  if (broken) { stumps(pen, w, d, top, 4.5); return { posts, door, flag: null, banners: [] }; }
  parapet(pen, w, d, h, damage, [3, 4]);
  pen.step(6); hipRoof(pen, 0, h + 0.05, 0, w - 2, d - 2, K.roof);
  if (damage) roofHole(pen, w - 2, d - 2, h + 0.05, K.roof);
  pen.step(7); const flag = finial(pen, 0, h + K.roof + 0.05, 0, 1.2);
  face(pen, w, d, 0, () => hung(pen, 0.6, 7.9, 1.1, 3.4));
  around(posts, w, d, h, [[0, -0.22], [0, 0.04], [0, 0.26], [1, -0.2], [1, 0.2], [2, -0.2], [2, 0.2], [3, -0.2], [3, 0.2]]);
  return { posts, door, flag, banners: [[0.6, 7.9, d / 2 + 0.16]] };
}
const CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
/** A hole smashed in the front slope of a hipped roof, its rafters bare. */
function roofHole(pen, w, d, y, h) {
  if (!pen.mid) return; const a = Math.atan2(d / 2, h), v = 0.34, x = w * 0.14;
  pen.turn(x, y + h * v, d / 2 * (1 - v), -a, 0, 0, () => { pen.block('void', 0, -1, 0.04, 2.2, 2.1, 0.06, { b: 0 }).block('void', -0.3, -1.25, 0.035, 1.4, 2.6, 0.06, { b: 0, rz: 0.45 });
    for (const q of [-0.75, 0, 0.75]) pen.rod('wood', [q, -1.25, 0.13], [q, 1.2, 0.13], 0.08, { seg: 4 }); pen.rod('wood', [-1.2, -0.2, 0.17], [1.2, 0.05, 0.17], 0.06, { seg: 4 }); });
}

function great(pen, damage) {
  const K = KEEP[2], { w, d, h } = K, T = K.towers, H = K.hall, S = K.spire, broken = damage > 1, posts = [], banners = [];
  plinth(pen, w, d); walls(pen, w, d, 1.25, h, [1, 2]); batter(pen, w, d);
  band(pen, w, d, 3.45); band(pen, w, d, 8.3);
  const door = forebuilding(pen, d, damage);
  buttresses(pen, w, d, h, [[6], [-2.2, 2.2], [-3, 3], [-2.2, 2.2]]);
  windows(pen, w, d, 0, [[2.6, 4.7, 0.65, 1.5], [-4.6, 9.2, 1, 2.2], [-1.6, 9.2, 1, 2.2], [1.6, 9.2, 1, 2.2], [4.6, 9.2, 1, 2.2]]);
  for (const f of [1, 3]) windows(pen, w, d, f, [[0, 4.7, 0.6, 1.4], [-3.2, 9.2, 0.9, 2], [0, 9.2, 0.9, 2], [3.2, 9.2, 0.9, 2]]);
  windows(pen, w, d, 2, [[-4.6, 9.2, 0.9, 2], [0, 9.2, 0.9, 2], [4.6, 9.2, 0.9, 2]]);
  parapet(pen, w, d, h, damage, [3, 4]);
  around(posts, w, d, h, [[0, -0.2], [0, -0.04], [0, 0.12], [0, 0.24], [1, -0.18], [1, 0.18], [2, -0.2], [2, 0.2], [3, -0.18], [3, 0.18]]);
  for (const x of [-4.8, 0.6, 4.5]) { face(pen, w, d, 0, () => hung(pen, x, 7.9, 1.2, x === 0.6 ? 4 : 3.4)); banners.push([x, 7.9, d / 2 + 0.16]); }
  if (damage) { pen.step(3); face(pen, w, d, 0, () => { breach(pen, 4.4, 6.4, 1.3); if (broken) breach(pen, -5, 5.5, 1.5); }); rubbleAt(pen, 4, 0, d / 2 + 3, broken ? 3 : 1.4, pen.near ? (broken ? 24 : 8) : pen.mid ? (broken ? 11 : 4) : 2, pen.mid ? 0.75 : 1.4); }
  // the four towers, clockwise from the front left, each its own height
  CORNERS.forEach(([sx, sz], i) => {
    const q = broken ? (i === 1 || i === 3 ? 2 : 1) : damage && i < 2 ? 1 : 0, R = roundTower(pen, sx * T.x, sz * T.z, { r: T.r, h: T.h[i], damage: q, lean: true, few: true, slits: 2, flare: 1.12, merlons: pen.near ? 8 : pen.mid ? 6 : 0, corbels: pen.near ? 8 : 6, front: Math.atan2(sz * 0.6, sx * 0.4) });
    posts.push(...R.posts.filter((p) => Math.abs(p.x) > w / 2 || Math.abs(p.z) > d / 2));
  });
  // the upper hall, stepped back from the walls, and the spire behind it
  const top = broken ? h + 3 : H.h;
  pen.step(3); walls(pen, H.w, H.d, h - 0.1, top, [3, 4], [0.7, 1, broken ? 1 : 0.86]);
  if (!broken) {
    band(pen, H.w, H.d, h + 3.4, 0.1, 0.24);
    pen.step(5);
    windows(pen, H.w, H.d, 0, [[-3.2, h + 3.9, 0.9, 2], [0, h + 3.9, 0.9, 2], [3.2, h + 3.9, 0.9, 2], [-1.6, h + 1.4, 0.5, 1], [1.6, h + 1.4, 0.5, 1]], 4);
    for (const f of [1, 2, 3]) windows(pen, H.w, H.d, f, [[-2.2, h + 3.9, 0.8, 1.8], [2.2, h + 3.9, 0.8, 1.8]], 4);
    parapet(pen, H.w, H.d, H.h, damage, [5, 5]);
    around(posts, H.w, H.d, H.h, [[0, -0.2], [0, 0.2], [1, 0], [3, 0]]);
    pen.step(6); hipRoof(pen, 0, H.h + 0.05, 0, H.w - 1.6, H.d - 1.6, K.roof);
    if (damage) roofHole(pen, H.w - 1.6, H.d - 1.6, H.h + 0.05, K.roof);
    for (const s of [-1, 1]) turret(pen, s * H.w / 2, H.d / 2, 1.5, h - 0.1, H.h + 2.4, 3.8, { facing: Math.PI / 2 - s * 0.6, step: 4, crown: 5 });
  } else stumps(pen, H.w, H.d, top, 4);
  // the spire: a great round turret, growing out of a broad eight-sided stage that stands through the roof
  const sh = broken ? h + 8 : S.h, seg = pen.round, B = K.stage, st = broken ? h + 4.5 : H.h + B.rise, stage = pen.mid ? 8 : 6;
  pen.step(4); pen.drum('stone', 0, h - 0.1, S.z, [[B.r, 0], [B.r * 0.96, st - h]], { seg: stage, k: [0.75, 1] });
  cap(pen, 0, st - 0.11, S.z, B.r * 0.95, stage);
  pen.drum('dark', 0, st - 0.11, S.z, [[B.r * 0.96, 0], [B.r * 1.05, 0.2], [B.r * 1.05, 0.4], [S.r * 0.92, broken ? 0.45 : B.shoulder]], { seg: stage, k: [0.8, 1.05, 1.1, 0.95] });
  if (pen.mid) for (let i = 0, n = pen.near ? 8 : 6; i < n; i++) onWall(pen, 0, S.z, (i / n) * TAU, st + 0.4, B.r * 0.93, () => pen.block('stone', 0, 0, 0, 1.3, 0.8, 0.4, { b: 0 }));
  if (pen.mid && !broken) for (const da of [0]) onWall(pen, 0, S.z, Math.PI / 2 + da, st - 2.1, B.r * 0.9, () => opening(pen, 0.4, 1.2, { arch: true, t: 0.13, plain: true }));
  pen.step(5); pen.drum('stone', 0, h - 0.1, S.z, pen.mid || broken ? [[S.r, 0], [S.r * 0.94, sh - h + 0.1]] : [[S.r, 0], [S.r * 0.94, sh - h - 0.6], [S.r * 1.2, sh - h + 0.1], [S.r * 1.2, sh - h + 0.85]], { seg, k: [0.75, broken ? 1 : 0.85] });
  if (!broken) cap(pen, 0, sh + (pen.mid ? 0.07 : 0.82), S.z, pen.mid ? S.r * 0.93 : S.r * 1.19, seg);
  let flag = null;
  if (broken) { pen.drum('rubble', 0, sh - 0.1, S.z, [[S.r * 0.94, 0.1], [S.r * 0.4, 0.8], [0, 0.6]], { seg }); if (pen.mid) for (let i = 0; i < 7; i++) onWall(pen, 0, S.z, 2 + i * 0.5, sh - 0.1, S.r - 0.45, () => pen.block('stone', 0, 0, 0, 0.7, 0.3 + Math.max(0, 3 - Math.abs(i - 3)) * 0.45 * (0.6 + pen.R()), 0.5, { b: 0.07, rz: (pen.R() - 0.5) * 0.25 })); }
  else {
    if (pen.mid) for (const [y, a] of [[H.h + 8.6, -0.5], [H.h + 8.6, 0.8]]) { const [q, rf] = flat(pen, Math.PI / 2 + a, S.r * 0.95); onWall(pen, 0, S.z, q, y, rf, () => opening(pen, 0.45, 1.3, { arch: true, t: 0.14 })); }
    const rp = S.r * 1.2;
    if (pen.mid) { pen.drum('dark', 0, sh - 0.7, S.z, [[S.r * 0.94, 0], [rp, 0.65]], { seg, k: [0.6, 0.75] }).drum('stone', 0, sh - 0.05, S.z, [[rp, 0], [rp, 0.8], [S.r * 0.8, 0.8]], { seg }); cap(pen, 0, sh + 0.74, S.z, S.r * 0.8, seg, 'planks');
      for (let i = 0; i < 10; i++) onWall(pen, 0, S.z, i / 10 * TAU + 0.3, sh + 0.74, rp - 0.2, () => pen.block('stone', 0, 0, 0, rp * 0.38, 0.65, 0.36, { b: 0.04 })); }
    pen.step(6); pen.drum('plaster', 0, sh + 0.7, S.z, [[S.r * 0.78, 0], [S.r * 0.78, 1.4]], { seg, k: [0.9, 0.7] });
    if (pen.mid) cap(pen, 0, sh + 2.07, S.z, S.r * 0.77, seg, 'planks');
    coneRoof(pen, 0, sh + 2.05, S.z, S.r * 1.16, S.cone, { seg });
    pen.step(7); flag = finial(pen, 0, sh + 2.05 + S.cone, S.z, 1.5);
  }
  face(pen, H.w, H.d, 0, () => { if (!broken) { hung(pen, -1.6, h + 3.6, 0.9, 2.4); hung(pen, 1.6, h + 3.6, 0.9, 2.4); } });
  if (!broken) for (const x of [-1.6, 1.6]) banners.push([x, h + 3.6, H.d / 2 + 0.16]);
  return { posts, door, flag, banners };
}

/** size: 1 the stone keep, 2 the great castle. */
export function castleKeep(THREE, { shapePen }, o = {}) {
  const { size = 1, level = 0, damage = 0, seed = 1 } = o, pen = castlePen(shapePen, { seed, level }), K = size > 1 ? great(pen, damage) : small(pen, damage);
  return packed(THREE, pen, K.posts, { door: K.door, flag: K.flag ?? [0, KEEP[size > 1 ? 2 : 1].h * KEEP.shear, 0], banners: K.banners });
}
