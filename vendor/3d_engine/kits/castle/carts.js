// The packed carts of a town on the move. Each load says what it is by its outline from 60 m: the yurt's white rolls, lattice and crown ring; a handcart's long poles;
// a heap of sacks and barrels; a household with a stool's legs in the air; an engine's arm and a spare wheel. The body is one geometry and the wheel another, so the game
// rolls the wheels (rotation.x = distance / radius). A tipped cart (damage 2) bakes its wheels into the body.
//
//   const c = castleCart(THREE, { shapePen }, { load: 'yurt', level: 1, damage: 0, seed: 3 });
//   c.body; c.wheel; c.wheels.forEach((p) => wheelMesh(c.wheel, p));   // c.hitch: where the pullers walk; c.shaft: what they hold
import { castlePen } from './pen.js';

const HANDCART = { length: 4.4, width: 2.2, height: 2.5, r: 0.68, track: 1.72, axles: [-0.8], bed: { y: 0.92, w: 1.34, z0: -1.85, z1: 0.35 }, shaft: { half: 0.48, y: 0.98 } };
const WAGON = { length: 6.8, width: 2.9, height: 3.7, r: 0.74, track: 2.4, axles: [0.35, -2.2], bed: { y: 1.12, w: 2.02, z0: -3.0, z1: 1.15 }, shaft: { half: 0.6, y: 1.05 } };
export const CARTS = {
  loads: {
    yurt: WAGON,
    tent: HANDCART,
    granary: { length: 5.2, width: 2.8, height: 2.9, r: 0.82, track: 2.3, axles: [-1.1], bed: { y: 1.08, w: 1.9, z0: -2.45, z1: 0.45 }, shaft: { half: 0.55, y: 1.05 } },
    goods: { length: 4.8, width: 2.5, height: 2.9, r: 0.72, track: 2.02, axles: [-0.95], bed: { y: 0.98, w: 1.66, z0: -2.15, z1: 0.4 }, shaft: { half: 0.52, y: 1.02 } },
    siege: { ...WAGON, height: 4.0 },
    empty: { ...HANDCART, height: 1.6 },
  },
  tyre: 0.075, rim: 0.12, // half the wheel's width, depth of its rim
  spokes: [8, 2, 0], // separate spokes near, full-width bars at game distance, a disc far off
  sides: [12, 8, 8], round: [10, 6, 5], // a wheel's sides, and a barrel's, per level
  bevel: 0.035, // only the big boards are chamfered: the small ones are too thin for it to show, and it would be most of the triangles
  tip: 1.5, // radians a wrecked cart lies over
};

const TAU = Math.PI * 2;

/** A wheel on its own axle centre, rolling about x. */
function wheel(pen, C) {
  const L = pen.level, r = C.r, w = CARTS.tyre, ri = r - CARTS.rim, n = CARTS.sides[L];
  if (L === 2) { // an eight-sided disc, three quads a face
    const at = (deg) => [0, Math.sin(deg * TAU / 360) * r * 1.04, Math.cos(deg * TAU / 360) * r * 1.04], A = [157.5, 112.5, 67.5, 22.5].map(at), B = [202.5, 247.5, 292.5, 337.5].map(at);
    const along = (P, u) => { const t = Math.max(0, Math.min(2.999, u * 3)), i = Math.floor(t), f = t - i; return P[i].map((v, k) => v + (P[i + 1][k] - v) * f); };
    pen.sheet('wood', (u, v) => { const a = along(A, u), b = along(B, u); return a.map((q, k) => q + (b[k] - q) * v); }, { nu: 3, nv: 1, w: r * 2, h: r * 2 }); return;
  }
  pen.turn(0, 0, 0, 0, 0, Math.PI / 2, () => { // the turned shapes' axis laid along x
    pen.drum('wood', 0, 0, 0, [[ri, -w], [r, -w]], { seg: n, k: 0.9 });
    pen.drum('wood', 0, 0, 0, [[r, w], [ri, w]], { seg: n, k: 0.9 });
    pen.drum('iron', 0, 0, 0, [[r, -w], [r, w]], { seg: n });
    if (!L) { pen.drum('wood', 0, 0, 0, [[ri, w], [ri, -w]], { seg: n, k: 0.6 }); pen.drum('iron', 0, 0, 0, [[0, -0.24], [0.15, -0.13], [0.15, 0.13], [0, 0.24]], { seg: 6 }); }
  });
  if (L === 0) for (let i = 0; i < CARTS.spokes[0]; i++) { const a = TAU * i / CARTS.spokes[0]; pen.rod('wood', [0, Math.sin(a) * 0.12, Math.cos(a) * 0.12], [0, Math.sin(a) * (ri + 0.02), Math.cos(a) * (ri + 0.02)], 0.058, { seg: 4, r1: 0.045 }); }
  else for (let i = 0; i < CARTS.spokes[1]; i++) pen.block('wood', 0, -0.06, 0, 0.09, 0.12, ri * 2 + 0.04, { b: 0, rx: i * Math.PI / CARTS.spokes[1] + 0.5, grain: false });
}

// ---- the things carried. Each draws itself standing on y = 0 about its own middle.

/** A box from its bottom middle. */
const box = (slot, w, h, d, o) => (pen) => pen.block(slot, 0, 0, 0, w, h, d, o);
/** A rolled cloth lying along z (or x), its ends showing the turns, tied with bright bands. */
const roll = (r, len, { slot = 'plaster', bands = 2, across = false, band = 'flag' } = {}) => (pen) => {
  const n = CARTS.round[pen.level], h = len / 2;
  pen.turn(0, r, 0, across ? 0 : Math.PI / 2, 0, across ? Math.PI / 2 : 0, () => {
    pen.drum(slot, 0, 0, 0, pen.level ? [[0, -h], [r, -h], [r, h], [0, h]] : [[0, -h + 0.05], [r * 0.6, -h], [r, -h + 0.1], [r, h - 0.1], [r * 0.6, h], [0, h - 0.05]], { seg: n, k: pen.level ? 1 : [0.6, 1.05, 1, 1, 1.05, 0.6] });
    for (let i = 0, m = pen.level ? 1 : bands; i < m; i++) { const y = m === 1 ? 0 : -h * 0.55 + i * h * 1.1 / (m - 1); pen.drum(band, 0, y, 0, [[r * 1.02 + 0.015, -0.1], [r * 1.02 + 0.015, 0.1]], { seg: n }); }
  });
};
/** A bundle of long poles lying along z, tied twice. */
const poles = (n, len, r, spread) => (pen) => {
  const count = pen.level ? 2 : n;
  for (let i = 0; i < count; i++) { const a = TAU * i / (count - (count > 4 ? 1 : 0)), d = i === 0 && count > 4 ? 0 : spread, x = Math.cos(a) * d, y = spread + r + Math.sin(a) * d, z = (pen.R() - 0.5) * 0.3; pen.rod('wood', [x, y, z - len / 2], [x, y, z + len / 2], pen.level ? r * 1.6 : r, { seg: pen.level ? 3 : 4, open: false }); }
  for (const z of pen.level ? [len * 0.22] : [-len * 0.28, len * 0.28]) pen.block(pen.level ? 'flag' : 'thatch', 0, 0, z, spread * 2 + r * 2.6, spread * 2 + r * 2.6, 0.09);
};
/** A folded lattice wall: crossed laths in a flat bundle, len along z. */
const lattice = (len, h) => (pen) => {
  const n = pen.level ? 2 : 4, a = 0.62, l = h / Math.cos(a) * 0.98, run = len - Math.sin(a) * l;
  for (const s of pen.level ? [1] : [1, -1]) for (let i = 0; i < n; i++) pen.block('wood', s * 0.03, h / 2 - l / 2, -run / 2 + run * (i + 0.5) / n, 0.045, l, 0.085, { rx: s * a, grain: false, k: s > 0 ? 1.15 : 0.9 });
  for (const y of pen.level ? [h - 0.1] : [0, h - 0.08]) pen.block('wood', 0, y, 0, 0.14, 0.1, len, { grain: false, k: 0.75 });
};
/** The roof's crown: a ring with its two crossed bows, lying flat. */
const crown = (r) => (pen) => {
  const n = pen.level ? 8 : 12, i = r - 0.14;
  pen.drum('wood', 0, 0, 0, [[r, 0], [r, 0.18]], { seg: n, k: 1.1 }); pen.drum('flag', 0, 0, 0, [[r, 0.18], [i, 0.18]], { seg: n });
  if (!pen.level) { pen.drum('wood', 0, 0, 0, [[i, 0], [r, 0]], { seg: n }); pen.drum('wood', 0, 0, 0, [[i, 0.18], [i, 0]], { seg: n, k: 0.7 }); }
  for (const t of pen.level ? [] : [0, 1]) for (const q of pen.level ? [0] : [-0.14, 0.14]) pen.block('wood', t ? 0 : q, 0.08, t ? q : 0, t ? i * 2 : 0.09, 0.09, t ? 0.09 : i * 2, { grain: false });
};
const barrel = (r, h) => (pen) => {
  const n = CARTS.round[pen.level];
  pen.drum('wood', 0, 0, 0, pen.level ? [[0, 0], [r * 0.82, 0], [r, h / 2], [r * 0.82, h], [0, h]] : [[0, 0.04], [r * 0.82, 0], [r, h * 0.3], [r, h * 0.7], [r * 0.82, h], [r * 0.74, h - 0.05], [0, h - 0.05]], { seg: n });
  if (pen.level < 2) for (const t of [0.17, 0.83]) { const q = r * 0.92 + 0.025; pen.drum('iron', 0, h * t, 0, [[q, -0.035], [q, 0.035]], { seg: n }); }
};
const sack = (r) => (pen) => {
  const n = pen.level ? 5 : 8;
  pen.drum('thatch', 0, 0, 0, pen.level ? [[0, 0], [r, r * 0.4], [r * 0.75, r * 1.45], [0, r * 1.9]] : [[0, 0], [r * 0.85, 0.03], [r, r * 0.6], [r * 0.82, r * 1.3], [r * 0.2, r * 1.68], [r * 0.32, r * 1.95], [0, r * 1.86]], { seg: n, sz: 0.82, k: pen.level ? 1 : [0.65, 0.8, 1, 1.05, 0.65, 1.05, 0.9] });
};
/** A coil of rope. */
const coil = (r) => (pen) => { const n = pen.level ? 6 : 9; for (let i = 0; i < (pen.level ? 1 : 2); i++) pen.drum('thatch', i * 0.025, i * 0.12, 0, pen.level ? [[r, 0], [r - 0.03, 0.14], [r * 0.55, 0.14]] : [[r, 0], [r - 0.03, 0.13], [r * 0.6, 0.13], [r * 0.55, 0]], { seg: n, k: i % 2 ? 0.85 : 1.1 }); };
const pot = (r, h) => (pen) => { pen.drum('dark', 0, 0, 0, pen.level ? [[0, 0], [r, h * 0.45], [r * 0.55, h * 0.9], [0, h]] : [[0, 0], [r * 0.6, 0], [r, h * 0.45], [r * 0.48, h * 0.84], [r * 0.68, h], [0, h * 0.9]], { seg: CARTS.round[pen.level], k: 0.95 }); };
const chest = (w, h, d) => (pen) => {
  pen.block('planks', 0, 0, 0, w, h * 0.72, d, { b: CARTS.bevel, k: [0.7, 0.95] }); pen.block('wood', 0, h * 0.72, 0, w + 0.05, h * 0.28, d + 0.05, { b: 0.1, grain: false, k: 1.05 });
  if (!pen.level) for (const x of [-w * 0.32, w * 0.32]) pen.block('iron', x, 0.02, 0, 0.09, h, d + 0.09);
  if (!pen.level) pen.block('iron', 0, h * 0.56, d / 2 + 0.045, 0.16, 0.2, 0.04);
};
/** A stool turned upside down, legs in the air. */
const stool = (s) => (pen) => { pen.block('planks', 0, 0, 0, s, 0.13, s, { b: CARTS.bevel, k: 1.05 }); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pen.rod('wood', [x * s * 0.36, 0.1, z * s * 0.36], [x * s * 0.46, 0.75, z * s * 0.46], 0.065, { seg: pen.level ? 3 : 4, open: pen.level > 0 }); };
/** A slatted crate with hens looking out. */
const crate = (w, h, d) => (pen) => {
  pen.block('planks', 0, 0, 0, w, 0.08, d); pen.block('planks', 0, h - 0.07, 0, w, 0.07, d, { k: 1.1 });
  const n = pen.level ? 2 : 5; for (const z of [-d / 2 + 0.035, d / 2 - 0.035]) for (let i = 0; i < n; i++) pen.block('wood', -w / 2 + 0.035 + (w - 0.07) * i / (n - 1), 0.07, z, 0.06, h - 0.13, 0.05, { grain: false });
  for (const [x, z, a] of [[-w * 0.22, 0.04, 0.4], [w * 0.2, -0.05, -2.4]]) { pen.drum('plaster', x, 0.07, z, [[0, 0], [0.2, 0.14], [0.13, 0.28], [0, 0.32]], { seg: pen.level ? 4 : 6, sz: 0.8 }); if (!pen.level) { pen.drum('plaster', x + Math.cos(a) * 0.13, 0.3, z + Math.sin(a) * 0.1, [[0, 0], [0.085, 0.07], [0, 0.15]], { seg: 5 }); pen.block('flag', x + Math.cos(a) * 0.13, 0.43, z + Math.sin(a) * 0.1, 0.05, 0.06, 0.1); pen.block('thatch', x + Math.cos(a) * 0.23, 0.34, z + Math.sin(a) * 0.17, 0.07, 0.04, 0.05); } }
};
/** A painted door in its frame, the one bright square of a moved house. */
const door = (w, h) => (pen) => {
  pen.block('wood', 0, 0, 0, w + 0.16, h + 0.14, 0.1, { grain: false }); pen.block('flag', 0, 0.08, -0.045, w, h - 0.05, 0.07);
  if (!pen.level) { pen.block('plaster', 0, h * 0.5, -0.09, w - 0.2, 0.09, 0.03); pen.block('plaster', 0, 0.2, -0.09, 0.09, h - 0.35, 0.02); }
};
const beam = (w, h, len, slot = 'wood') => (pen) => { pen.block(slot, 0, 0, 0, w, h, len, { b: CARTS.bevel, grain: false, k: [0.75, 1] }); if (!pen.level) for (const z of [-len * 0.36, len * 0.36]) pen.block('iron', 0, -0.01, z, w + 0.025, h + 0.02, 0.09); };
/** An engine's throwing arm: a tapered beam with its cup at the raised end, resting on a trestle. */
const arm = (len) => (pen) => {
  const a = 0.27, c = Math.cos(a), s = Math.sin(a), z = (t) => t * c, y = (t) => 0.2 - t * s; // t along the arm, negative towards the back
  pen.rod('wood', [0, y(len / 2), z(len / 2)], [0, y(-len / 2), z(-len / 2)], 0.21, { r1: 0.12, seg: pen.level ? 4 : 7, open: false });
  pen.turn(0, y(-len / 2), z(-len / 2), a, 0, 0, () => { pen.drum('planks', 0, -0.05, -0.15, [[0, 0], [0.42, 0.18], [0.52, 0.45], [0.38, 0.45], [0.3, 0.24], [0, 0.18]], { seg: pen.level ? 5 : 8 }); if (!pen.level) pen.drum('iron', 0, -0.05, -0.15, [[0.53, 0.4], [0.53, 0.48]], { seg: 8 }); });
  if (!pen.level) for (const t of [len * 0.42, len * 0.05, -len * 0.3]) pen.turn(0, y(t), z(t), a, 0, 0, () => pen.block('iron', 0, -0.23, 0, 0.44, 0.46, 0.14));
  for (const x of [-0.5, 0.5]) pen.rod('wood', [x, -0.75, z(-len * 0.22)], [x * 0.25, y(-len * 0.22), z(-len * 0.22)], 0.09, { seg: pen.level ? 3 : 5 });
};
/** Cloth thrown half over a heap, centred; it hangs further on the +x side. */
const throwCloth = (w, h, d, slot) => (pen) => {
  const drape = (k) => (u, v) => { const x = (u - 0.45) * w, e = Math.abs(u - 0.45) / 0.55, fold = Math.sin(v * 11 + u * 5) * 0.05 + Math.sin(u * 17) * 0.03; const end = 1 - 0.55 * (v * 2 - 1) ** 4; return [x + Math.sin(v * 7) * 0.04, h * (1 - e * e * 0.85) * end + fold * k + (1 - k), (v - 0.5) * d + Math.sin(u * 9) * 0.07]; };
  pen.sheet(slot, drape(1), { nu: pen.level ? 4 : 10, nv: pen.level ? 1 : 4, w, h: d });
  if (pen.level < 2) { const f = drape(1); pen.sheet('flag', (u, v) => { const p = f(u, 0.74 + v * 0.14); return [p[0], p[1] + 0.035, p[2]]; }, { nu: pen.level ? 4 : 10, nv: 1, w, h: 0.2 }); }
};

/** What is on each cart: [draw, x, y above the deck, z, { ry, rx, rz, lie: [rx, rz, how far up when spilled], wreck: how it lies when spilled, slip: moved when damaged, keep: stays on a wreck }] */
function loadOf(name, pen) {
  const L = pen.level, j = (a) => (pen.R() - 0.5) * a, out = [], put = (draw, x, y, z, o = {}) => out.push({ draw, x, y, z, ...o });
  if (name === 'yurt') {
    for (const s of [-1, 1]) put(roll(0.52, 2.5, { bands: 3 }), s * 0.53, 0, -0.9 + j(0.2), { slip: s > 0 ? [0.45, -0.25, 0, -0.4] : null });
    put(roll(0.45, 2.2, { bands: 2 }), 0, 0.86, -0.75, { slip: [0.35, -0.2, 0.5, -0.3], ry: j(0.08) });
    for (const s of [-1, 1]) put(lattice(3.1, 1.25), s * 1.16, 0.4, -0.85, { rz: -s * 0.13, lie: [0, 1.5, 0.1], slip: s > 0 ? [0.12, -0.3, 0.2, -0.3] : null });
    put(poles(7, 4.1, 0.07, 0.17), 0, 1.6, -1.1, { rx: 0.06, ry: 0.05, slip: [0.6, -0.5, -0.4, -0.25] });
    put(crown(0.8), 0, 1.8, 0.7, { rx: 0.55, lie: [1.4, 0, 0.72] });
    put(door(1.0, 1.45), 0, 0, -2.78, { rx: 0.08, lie: [-1.5, 0, 0.12] });
    if (L !== 1) put(chest(1.2, 0.7, 0.6), 0, 0, 0.75, { ry: j(0.1) });
  } else if (name === 'tent') {
    put(roll(0.36, 1.9, { slot: 'hide' }), -0.3, 0, -0.75 + j(0.15), { slip: [-0.25, -0.1, -0.3, 0] });
    put(roll(0.31, 1.75, { slot: 'plaster' }), 0.36, 0, -0.7, { ry: -0.08 });
    put(roll(0.29, 1.5, { slot: 'flag', band: 'plaster', bands: 2 }), 0.02, 0.55, -0.85, { ry: 0.12, slip: [0.6, -0.35, 0.2, -0.45] });
    put(poles(6, 3.6, 0.055, 0.12), -0.22, 0.62, -0.25, { rx: -0.1, ry: 0.07, slip: [-0.2, -0.3, 0.3, -0.2] });
    if (L < 2) { for (let i = 0; i < (L ? 3 : 7); i++) put((p) => p.rod('wood', [0, 0, 0], [j(0.12), 0.75 + j(0.2), j(0.12)], 0.045, { r1: 0.01, seg: L ? 3 : 4, open: false }), -0.3 + (i % 4) * 0.19, 0, 0.12 + (i > 3 ? 0.1 : 0), { lie: [1.5, 0, 0.05] }); put(box('planks', 0.62, 0.45, 0.4, { b: CARTS.bevel }), 0.3, 0, 0.12, { keep: true }); put(coil(0.26), 0.3, 0.47, 0.1); }
  } else if (name === 'granary') {
    const low = [[-0.55, 0, -1.9], [0.05, 0, -1.95], [0.62, 0, -1.6], [-0.6, 0, -1.3], [0.55, 0, -0.98], [-0.02, 0, -1.15]], high = [[-0.33, 0.55, -1.55], [0.32, 0.55, -1.15], [-0.05, 0.9, -1.25]];
    (L ? [...low.slice(0, 4), low[4], high[1], high[2]] : [...low, ...high]).forEach(([x, y, z], i) => put(sack(0.37 + j(0.04)), x + j(0.08), y, z, { ry: j(2), rz: j(0.3), rx: j(0.3), lie: [0, i % 2 ? 1.35 : 0, 0.28], slip: i > 4 && i % 2 ? [0.6, -0.5, -0.2, -0.8] : null }));
    put(throwCloth(2.0, 1.38, 1.0, 'hide'), 0, 0, -1.98, { wreck: throwCloth(1.9, 0.32, 1.1, 'hide'), slip: [0.3, -0.25, -0.15, -0.15] });
    for (const [x, z] of [[-0.45, -0.45], [0.45, -0.42]]) put(barrel(0.4, 1.0), x, 0, z + j(0.06), { lie: [1.57, 0, 0.4], slip: x > 0 ? [0.1, 0, 0.1, -0.35] : null });
    put(sack(0.33), j(0.2), 0, 0.12, { ry: j(1) });
  } else if (name === 'goods') {
    put(chest(1.35, 0.75, 0.75), -0.04, 0, -1.6, { ry: j(0.08), lie: [0, 0.25, 0] });
    put(roll(0.3, 1.5, { slot: 'flag', band: 'thatch', across: true, bands: 2 }), 0, 0.77, -1.68, { slip: [0.45, -0.5, 0, -0.25] });
    put(roll(0.24, 1.35, { slot: 'plaster', band: 'thatch', across: true }), 0.05, 0.78, -1.15, { ry: j(0.2), slip: [-0.2, -0.3, 0.1, 0.3] });
    put(stool(0.62), -0.42, 0, -0.72, { ry: j(0.6), lie: [1.3, 0, 0.25], slip: [-0.1, 0, 0.05, 0.3] });
    put(crate(0.9, 0.62, 0.55), 0.34, 0, -0.62, { ry: j(0.15), slip: [0.3, -0.1, 0, -0.25] });
    put(pot(0.3, 0.62), -0.47, 0, 0.05, { lie: [1.5, 0, 0.28] }); put(pot(0.25, 0.5), 0.1, 0, 0.12, { lie: [0, 1.4, 0.22] });
    if (!L) { put(pot(0.19, 0.36), 0.55, 0, 0.08, { slip: [0.25, -0.5, 0.1, -1.2] }); put(barrel(0.27, 0.6), 0.56, 0, -1.1, { lie: [1.57, 0, 0.27] }); put(stool(0.45), -0.35, 1.05, -1.5, { rz: 0.25, ry: 0.5 }); }
  } else if (name === 'siege') {
    for (let i = 0; i < 3; i++) put(beam(0.34, 0.34, 3.7 + j(0.3)), -0.62 + i * 0.4, 0, -1.1 + j(0.25), { ry: j(0.03), slip: i === 0 ? [-0.3, -0.1, -0.4, 0] : null });
    for (let i = 0; i < 2; i++) put(beam(0.32, 0.3, 3.2 + j(0.3)), -0.42 + i * 0.42, 0.35, -1.25 + j(0.25), { ry: j(0.05), slip: [0.45, -0.3, -0.3, -0.2] });
    put((p) => p.turn(0, 0.1, 0, 0, 0, Math.PI / 2, () => wheel(p, { r: 0.82 })), 0.72, 0.62, 0.15, { rz: -0.35, lie: [0, 0.35, 0], slip: [0.45, -0.4, 0.2, -0.5] });
    put(arm(4.4), -0.1, 1.45, -0.68, { ry: -0.04, lie: [0, 1.5, 0.55] });
    put(coil(0.38), -0.52, 0.68, 0.15, { lie: [0, 0, 0] }); if (!L) put(coil(0.3), 0.62, 0, 0.82);
    put(chest(0.8, 0.55, 0.6), -0.45, 0, 0.8, { ry: j(0.2) });
  } else if (L < 2) { // empty: a little straw and a rope left behind
    put(coil(0.25), 0.25, 0, -0.2);
    for (let i = 0; i < 3; i++) put((p) => p.drum('thatch', 0, 0, 0, [[0.3, 0], [0.2, 0.06], [0, 0.1]], { seg: 6, sz: 0.6 }), j(0.7), 0, -1.1 + j(1.1), { ry: j(3) });
  }
  return out;
}

/** The far level: a few boxes that keep each load's colours and outline. [slot, x, y above the deck, z, w, h, d, tilt] */
const FAR = {
  yurt: [['plaster', 0, 0, -0.9, 2.1, 1.0, 2.5], ['flag', 0, 0.3, -0.8, 2.16, 0.3, 0.3], ['wood', 0, 1.35, -1.1, 0.4, 0.4, 4.1], ['flag', 0, 1.9, 0.35, 1.35, 0.2, 1.35, -0.32]],
  tent: [['hide', 0, 0, -0.75, 1.3, 0.65, 1.9], ['flag', 0, 0.6, -0.85, 0.55, 0.5, 1.5], ['wood', -0.25, 0.7, -0.25, 0.3, 0.3, 3.6, -0.1]],
  granary: [['thatch', 0, 0, -1.65, 1.7, 0.8, 1.3], ['hide', 0.15, 0.75, -1.8, 1.2, 0.6, 1.0], ['wood', 0, 0, -0.4, 1.7, 0.95, 0.75]],
  goods: [['planks', 0, 0, -1.6, 1.35, 0.75, 0.75], ['flag', 0, 0.75, -1.6, 1.5, 0.55, 0.6], ['plaster', 0.3, 0, -0.6, 0.85, 0.6, 0.55], ['dark', -0.4, 0, 0, 0.55, 0.6, 0.55]],
  siege: [['wood', -0.2, 0, -1.1, 1.3, 0.65, 3.7], ['wood', -0.1, 1.5, -0.8, 0.35, 0.35, 4.3, 0.27], ['planks', -0.1, 1.85, -2.8, 1.0, 0.45, 0.8]],
  empty: [],
};

function chassis(pen, C) {
  const { y, w, z0, z1 } = C.bed, len = z1 - z0, zc = (z0 + z1) / 2, S = C.shaft, tip = C.length / 2, big = C.axles.length > 1;
  if (pen.level === 2) { pen.block('planks', 0, y - 0.28, zc, w, 0.28, len, { k: 0.95 }); if (!big) pen.block('wood', 0, S.y - 0.14, (z1 + tip) / 2, S.half * 2, 0.12, tip - z1, { grain: false }); return; } // four wheels spend the shafts' share
  const L = pen.level;
  pen.block('planks', 0, y - 0.14, zc, w, 0.14, len, { b: CARTS.bevel, k: 0.95 });
  for (const x of [-S.half, S.half]) { if (!L) pen.block('wood', x, y - 0.29, zc, 0.14, 0.16, len - 0.1, { grain: false, k: 0.7 }); pen.rod('wood', [x, y - 0.21, z1 - 0.35], [x * 0.95, S.y, tip - 0.07], L ? 0.1 : 0.085, { r1: 0.065, seg: L ? 3 : 5, open: L > 0 }); }
  if (!L) pen.rod('wood', [-S.half - 0.12, S.y, tip - 0.14], [S.half + 0.12, S.y, tip - 0.14], 0.07, { seg: 5, open: false });
  for (const z of C.axles) { pen.block('wood', 0, C.r - 0.08, z, C.track, 0.15, 0.16, { grain: false, k: 0.6 }); if (!L && y - 0.29 > C.r + 0.08) pen.block('wood', 0, C.r + 0.05, z, w - 0.25, y - 0.32 - C.r, 0.24, { grain: false, k: 0.65 }); }
  if (!L) {
    for (const z of [z0 + 0.06, z1 - 0.06]) pen.block('wood', 0, y - 0.17, z, w + 0.1, 0.2, 0.12, { grain: false, k: 0.85 });
    for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (let i = 0; i < (big ? 4 : 3); i++) pen.rod('wood', [x, y - 0.05, z0 + 0.14 + (len - 0.28) * i / (big ? 3 : 2)], [x * 1.04, y + 0.42, z0 + 0.14 + (len - 0.28) * i / (big ? 3 : 2)], 0.05, { seg: 4 });
  }
}
/** Side rails; broken: the right one has snapped and one end lies on the ground. */
function rails(pen, C, broken) {
  const { y, w, z0, z1 } = C.bed, len = z1 - z0, zc = (z0 + z1) / 2, L = pen.level;
  if (L === 2 || (L === 1 && C.axles.length > 1 && !broken)) return; // under a wagon's load they never show from far off
  for (const s of [-1, 1]) {
    if (s > 0 && broken) { const x = w / 2 + 0.02, o = { seg: L ? 3 : 5, open: false }; pen.rod('wood', [x, y + 0.38, z0], [x + 0.05, y + 0.36, z0 + len * 0.3], 0.06, o); pen.rod('wood', [x + 0.05, y + 0.1, zc], [x + 0.5, 0.06, z1 + 0.15], 0.06, o); continue; }
    pen.block('wood', s * (w / 2 + 0.01), y + 0.3, zc, 0.09, 0.14, len, { b: CARTS.bevel, grain: false, k: 1.05 });
  }
}
const places = (C) => C.axles.flatMap((z) => [-1, 1].map((s) => ({ x: s * C.track / 2, y: C.r, z })));

function body(pen, load, C, damage) {
  const y = C.bed.y, L = pen.level, items = L === 2 ? FAR[load].map(([slot, x, up, z, w, h, d, rx]) => ({ draw: box(slot, w, h, d, { grain: false }), x, y: up, z, rx })) : loadOf(load, pen);
  if (damage < 2) {
    chassis(pen, C); rails(pen, C, damage === 1);
    for (const [i, t] of items.entries()) {
      const s = damage === 1 ? t.slip ?? (L === 2 && i % 2 ? [0.3, -0.2, 0, -0.35] : null) : null;
      pen.turn(t.x + (s?.[0] ?? 0), y + t.y + (s?.[1] ?? 0), t.z + (s?.[2] ?? 0), t.rx ?? 0, t.ry ?? 0, (t.rz ?? 0) + (s?.[3] ?? 0), () => t.draw(pen));
    }
    return;
  }
  // on its side: rolled about the right-hand wheels' feet, the load thrown out past it
  const side = C.track / 2 + CARTS.tyre;
  pen.turn(side, 0.02, 0, 0, 0, -CARTS.tip, () => pen.at(-side, 0, 0, 0, () => {
    chassis(pen, C); rails(pen, C, true);
    for (const p of places(C)) pen.turn(p.x, p.y, p.z, p.x > 0 ? 0.5 : 1.1, 0, 0, () => wheel(pen, C));
  }));
  const n = items.length, z0 = C.bed.z0;
  items.forEach((t, i) => {
    if (t.keep) return;
    // out beyond the fallen bed, two loose rows, so each thing still shows what it is
    const x = side + C.bed.y + 0.25 + (i % 3) * 0.55 + (pen.R() - 0.5) * 0.4, z = z0 + 0.3 + (C.bed.z1 - z0) * ((i * 0.618 + 0.1) % 1) + (pen.R() - 0.5) * 0.3, [rx, rz, up] = t.lie ?? [0, 0, 0];
    pen.turn(x, up + 0.02 + (i > n - 2 ? 0.02 : 0), z, rx, (t.ry ?? 0) + (pen.R() - 0.5) * 1.6, rz, () => (t.wreck ?? t.draw)(pen));
  });
}

/** One cart of the town's kind `load`: yurt, tent, granary, goods, siege or empty. */
export function castleCart(THREE, { shapePen }, { load = 'empty', level = 0, damage = 0, seed = 1 } = {}) {
  const C = CARTS.loads[load]; if (!C) throw new Error(`castle kit: no cart load '${load}'`);
  const b = castlePen(shapePen, { seed, level }), w = castlePen(shapePen, { seed: seed + 7, level });
  for (const pen of [b, w]) { const block = pen.block; pen.block = (slot, x, y, z, bw, h, d, o) => block(slot, x, y, z, bw, h, d, { b: 0, ...o }); }
  body(b, load, C, damage); wheel(w, C);
  const tip = C.length / 2;
  return { body: b.geometry(THREE), wheel: w.geometry(THREE), wheels: damage > 1 ? [] : places(C), radius: C.r, hitch: [0, 0, tip - 0.5], shaft: { half: C.shaft.half, y: C.shaft.y, z0: C.bed.z1, z1: tip } };
}
