// The gatehouse: two round towers, an arched passage with a portcullis, murder-hole parapet and banners, and a drawbridge on chains. The wall it stands in runs along
// z = 0 (1.7 m thick, 7.2 m high) and meets the towers' sides at x = plus and minus userData.joinX.
//
//   const g = castleGatehouse(THREE, { shapePen }, { level: 1 });
//   scene: g.frame (towers, arch and the fixed outer half of the bridge) at the origin; g.bridge.geometry at (0, g.bridge.y, g.bridge.z), rotation.x = g.bridge.down (open) .. up (raised);
//   g.portcullis.geometry at (x, y, z), y += g.portcullis.lift * open (0..1); g.chains: from a (fixed on the wall) to b (in the bridge's own frame).
import { castlePen } from './pen.js';
import { roundTower, opening, rubbleAt, cracks, packed } from './towers.js';

export const GATEHOUSE = {
  width: 4.2, spring: 3.36, depth: [-1.2, 0.85], walk: 8.64, course: 0.48,
  tower: { r: 2.25, h: 11.2, z: 0.8, gap: 0.4, slits: 3 }, // gap: stone between the passage and a tower
  // the way over the moat is `length` long: the outer part stands on trestles, and `leaf` of it lifts. up leans out a little; chain: where on the leaf the chains hold
  bridge: { width: 4.6, length: 14, leaf: 0.5, y: 0.06, z: 1.08, down: 0, up: -1.49, chain: 6.6 },
  trestle: { at: [0.3, 3.9], foot: -5, post: 0.34, splay: 0.35 }, // at: metres out from the leaf's tip
  portcullis: { z: 0.3, lift: 4.2 }, chain: { y: 7.4, x: 2.15 },
};

function frame(pen, o) {
  const G = GATEHOUSE, W = o.width / 2, S = G.spring, [z0, z1] = G.depth, D = z1 - z0, zc = (z0 + z1) / 2, C = G.course, walk = G.walk, damage = o.damage, broken = damage > 1;
  const r = G.tower.r, tx = W + r + G.tower.gap, out = tx - r * 0.55, posts = [], flags = [], banners = [];
  pen.step(0); if (pen.mid) pen.block('dark', 0, -0.32, (z0 + 1.06) / 2, W * 2 + 0.1, 0.35, 1.06 - z0, { b: 0, k: 0.7 });
  // jambs, then courses that close in over the arch, then solid wall to the walk
  const side = (s, x0, y, h, step, k) => { pen.step(step); pen.block('stone', s * (x0 + out) / 2, y, zc, out - x0, h, D, { b: 0, k }); };
  for (const s of [-1, 1]) { if (pen.mid) { side(s, W, -1.5, 3.18, 1, [0.55, 0.85]); side(s, W, 1.68, S - 1.68, 2, [0.85, 1]); } else side(s, W, -1.5, S + 1.5, 1, [0.6, 1]); }
  if (pen.mid) for (let y = S; y < S + W - 0.01; y += C) { const hw = Math.sqrt(Math.max(0, W * W - (y - S) ** 2)); for (const s of [-1, 1]) side(s, hw, y, C, 3, 1); }
  const full = pen.mid ? S + Math.ceil((W - 0.01) / C) * C : S + W * 0.8;
  pen.step(3); if (!broken) pen.block('stone', 0, full, zc, out * 2, walk - full, D, { b: 0, k: [1, 0.82] });
  else { pen.block('stone', 0, full, zc, out * 2, 6.72 - full, D, { b: 0 }); pen.block('stone', out * 0.45, 6.72, zc, out * 1.1, walk - 6.72, D - 0.02, { b: 0.05, k: 0.9 });
    for (let i = 0, n = pen.near ? 8 : 3; i < n; i++) pen.block(i % 2 ? 'rubble' : 'stone', -out + 0.5 + i * (out * 1.4 / n), 6.62, zc + (pen.R() - 0.5), 0.55 + pen.R() * 0.4, 0.3 + pen.R() * 0.7 * (i / n + 0.3), D * 0.6, { ry: pen.R() - 0.5, rz: (pen.R() - 0.5) * 0.5, b: pen.near ? 0.07 : 0 }); }
  if (pen.mid) pen.sheet('dark', (u, v) => [W * Math.cos(Math.PI * u), S + W * Math.sin(Math.PI * u), z1 - 0.25 - v * (D - 0.25)], { nu: pen.near ? 14 : 8, nv: 1, one: true, w: Math.PI * W, h: D });
  // the arch stones and the stones up each side of the mouth, proud of the wall
  const ring = (z, n, d) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * Math.PI, key = i === (n - 1) / 2, h = key ? 0.82 : 0.58, rm = W + h / 2, len = (W + 0.56) * Math.PI / n - 0.035, loose = damage && i === n - 3 ? 0.16 : 0;
      pen.block(i % 2 ? 'stone' : 'plaster', rm * Math.cos(t), S + rm * Math.sin(t) - h / 2 - loose, z + (i % 2) * 0.012, len, h, d + (key ? 0.06 : 0), { rz: t - Math.PI / 2 + loose, b: d < 0.33 ? 0 : 0.05, k: i % 2 ? 1.12 : 0.76 }); } };
  pen.step(3); if (pen.mid) ring(z1 - 0.06, pen.near ? 11 : 7, 0.36); if (pen.near) ring(z0 + 0.08, 9, 0.3);
  if (!pen.mid) { // far off: a flat round arch, and the corbelling as one light slope, so the shape holds when the level changes
    for (let i = 0; i < 5; i++) pen.sheet(i % 2 ? 'stone' : 'dark', (u, v) => { const t = (1 - (i + u) / 5) * Math.PI, q = W + v * 0.7; return [q * Math.cos(t), S + q * Math.sin(t), z1 + 0.04]; }, { nu: 1, nv: 1, one: true, w: 1.4, h: 0.7 });
    pen.sheet('stone', (u, v) => [(u * 2 - 1) * out, walk - 1 + v * 0.76, z1 + 0.02 + v * 0.62], { nu: 1, nv: 1, one: true, w: out * 2, h: 1 });
  }
  if (pen.mid) for (let i = 0, y = 0.02; y < S - 0.3; y += 0.96, i++) for (const s of [-1, 1]) { const w = i % 2 ? 0.34 : 0.52; pen.step(y < 1.6 ? 1 : 2); pen.block(i % 2 ? 'stone' : 'plaster', s * (W + w / 2), y, z1 - 0.06, w, Math.min(0.93, S - y), 0.34, { b: 0.05, k: i % 2 ? 1.1 : 0.75 }); }
  if (pen.mid) {
    pen.step(3); for (const s of [-1, 1]) { pen.at(s * GATEHOUSE.chain.x, GATEHOUSE.chain.y - 0.18, z1, 0, () => opening(pen, 0.3, 0.34, { trim: 'stone', t: 0.14, sill: false })); pen.at(s * 0.95, 6.1, z1, 0, () => opening(pen, 0.2, 0.95, { t: 0.14 })); }
    if (damage) { cracks(pen, 0.9, z1 - 30, Math.PI / 2, 5.6, 30.03, 5); pen.at(-1.15, 7.1, z1, 0, () => { pen.block('rubble', 0, -0.35, -0.04, 0.8, 0.7, 0.12, { b: 0, rz: 0.4, k: 0.4 }); for (let i = 0; i < (pen.near ? 6 : 0); i++) { const a = i / 6 * Math.PI * 2; pen.block('rubble', Math.cos(a) * 0.5, Math.sin(a) * 0.45 - 0.1, 0.1 + i * 0.004, 0.36, 0.22, 0.3, { rz: a + pen.R(), b: 0 }); } }); }
  }
  // corbels carry the parapet out over the mouth; the gaps between them are the murder holes
  const x0 = -out, n = pen.near ? 7 : 4, pz = z1 + 0.46;
  pen.step(3); if (pen.mid) { pen.block('void', 0, walk - 0.5, z1 - 0.02, out * 1.9, 0.42, 0.1, { b: 0 });
    for (let i = 0; i < n; i++) { const x = x0 + 0.35 + i * (out * 2 - 0.7) / (n - 1); if (broken && x < -0.4) continue; if (pen.near) pen.block('stone', x, walk - 1.0, z1 + 0.1, 0.34, 0.42, 0.26, { b: 0, k: 0.78 }); pen.block('stone', x, walk - 0.62, z1 + 0.28, 0.38, 0.4, 0.66, { b: 0.05, k: 0.88 }); } }
  pen.step(4);
  const run = broken ? [out * 1.2, out * 0.4] : [out * 2, 0];
  pen.block('stone', run[1], walk - 0.24, pz, run[0], 1.0, 0.42, { b: 0.05, k: [0.8, 1] });
  if (pen.mid) { pen.block('dark', run[1], walk - 0.3, pz + 0.02, run[0], 0.14, 0.5, { b: 0.03 }); pen.block('planks', run[1], walk - 0.08, zc, run[0] - 0.05, 0.1, D - 0.04, { b: 0, k: 0.8 }); }
  const m = pen.mid ? 4 : 2;
  for (let i = 0; i < m; i++) { const x = x0 + 0.55 + i * (out * 2 - 1.1) / (m - 1); if (broken && x < 0 || damage && i === 1) continue;
    pen.block('stone', x, walk + 0.74, pz, 0.72, 0.8, 0.42, { b: 0.05 }); if (pen.near) pen.block('plaster', x, walk + 1.53, pz + 0.02, 0.86, 0.14, 0.54, { b: 0, k: 0.82 }); }
  if (pen.mid) for (let i = 0; i < 4; i++) { const x = x0 + 0.55 + i * (out * 2 - 1.1) / 3; if (broken && x < 0) continue; pen.block('stone', x, walk - 0.02, z0 + 0.2, 0.72, 0.9, 0.4, { b: 0 }); }
  for (const x of [-1.2, 1.2]) if (!(broken && x < 0)) posts.push({ x, y: walk, z: 0.35, ry: 0 });
  // the towers, and a banner hung on each
  for (const s of [-1, 1]) {
    const d = broken ? (s < 0 ? 2 : 1) : damage, T = roundTower(pen, s * tx, G.tower.z, { r, h: G.tower.h, damage: d, slits: G.tower.slits, flare: 1.06, lean: true, merlons: pen.near ? 10 : pen.mid ? 8 : 3, corbels: pen.near ? 10 : 8 });
    posts.push(...T.posts); if (T.flag) flags.push(T.flag);
    if (d > 1) continue;
    const rb = r + (pen.mid ? 0.19 : 0.04), w = 0.54, top = 8.9, len = 3.9, tear = damage && s > 0;
    pen.step(7); pen.sheet('flag', (u, v) => { const a = Math.PI / 2 + (u - 0.5) * w, fork = (1 - Math.abs(u * 2 - 1)) * 0.6, cut = tear ? 0.9 * u * u : 0, y = top - v * (len - fork - cut), q = rb + Math.sin(u * 9) * 0.025 * v; return [s * tx + Math.cos(a) * q, y, G.tower.z + Math.sin(a) * q]; }, { nu: 8, nv: 4, one: true, w: rb * w, h: len, vary: 0 });
    if (pen.mid) { const a = Math.PI / 2 + w * 0.62, b = Math.PI / 2 - w * 0.62, q = rb + 0.04, p = (t) => [s * tx + Math.cos(t) * q, top + 0.02, G.tower.z + Math.sin(t) * q]; pen.rod('iron', p(a), p(b), 0.07, { seg: 4 }); }
    banners.push([s * tx, top, G.tower.z + rb]);
  }
  if (damage && pen.mid) { pen.step(7); rubbleAt(pen, broken ? -3.6 : 3.2, 0, 3.8, broken ? 1.6 : 0.9, pen.near ? (broken ? 10 : 3) : broken ? 5 : 2, broken ? 0.65 : 0.4); }
  return { posts, flags, banners, joinX: tx + r };
}

function bridge(pen, o) {
  const B = GATEHOUSE.bridge, w = B.width, L = o.length * B.leaf, broken = o.damage > 1;
  pen.step(0); if (pen.mid) for (const x of [-1.3, 1.3]) pen.block('wood', x, -0.44, L / 2, 0.3, 0.2, L - 0.3, { b: 0.04, k: 0.65 });
  if (pen.mid) for (const z of [1.5, L * 0.5, L - 0.9]) if (!(broken && z === L * 0.5)) pen.block('wood', 0, -0.56, z, w - 0.2, 0.14, 0.34, { b: 0, k: 0.7 }); // the ties that show when it is raised
  for (const s of [-1, 1]) pen.block('wood', s * (w / 2 - 0.14), -0.3, L / 2, 0.28, 0.38, L, { b: 0.04, k: 0.8 });
  pen.step(1); const n = pen.near ? 13 : pen.mid ? 6 : 1, d = L / n;
  for (let i = 0; i < n; i++) { const gone = n > 1 && o.damage && (i === Math.floor(n * 0.62) || broken && i > n * 0.34 && i < n * 0.55); const burnt = n > 1 && o.damage && Math.abs(i - n * 0.68) < 1.2;
    if (gone) { if (broken && i % 2) pen.block('planks', -1.2 - pen.R() * 0.4, -0.2, (i + 0.5) * d, w * 0.3, 0.14, d * 0.8, { rz: -0.25 - pen.R() * 0.2, b: 0.02, k: 0.5 }); continue; }
    pen.block(i % 3 === 1 ? 'wood' : 'planks', 0, -0.24, (i + 0.5) * d, w - 0.56 - pen.R() * 0.02, 0.22 + pen.R() * 0.03, d - (n > 1 ? 0.03 : 0), { b: 0, k: burnt ? 0.35 : 1, grain: false, vary: 0.25 }); }
  pen.step(2);
  if (pen.mid) { for (const z of [1.2, L * 0.33, L * 0.66, L - 0.25]) if (!(broken && z > L * 0.34 && z < L * 0.55)) pen.block('iron', 0, 0.015, z, w - 0.5, 0.04, 0.16, { b: 0 });
    pen.rod('iron', [-w / 2 - 0.08, -0.14, 0], [w / 2 + 0.08, -0.14, 0], 0.11, { seg: pen.near ? 8 : 5 });
    for (const s of [-1, 1]) pen.block('iron', s * GATEHOUSE.chain.x, 0.06, B.chain, 0.2, 0.16, 0.3, { b: 0 }); }
}

/** The outer part of the way: a plank deck on two timber trestles down into the moat. It never moves, so it belongs to the frame. */
function pier(pen, o) {
  const G = GATEHOUSE, B = G.bridge, T = G.trestle, w = B.width, z0 = B.z + o.length * B.leaf + 0.04, L = B.z + o.length - z0, y = B.y, broken = o.damage > 1;
  if (!pen.mid) pen.sheet('planks', (u, v) => [(u - 0.5) * w, y, z0 + (1 - v) * L], { nu: 1, nv: 1, one: true, w, h: L }); // far off: the deck and four posts, ten triangles
  else {
    for (const s of [-1, 1]) pen.block('wood', s * (w / 2 - 0.14), y - 0.3, z0 + L / 2, 0.28, 0.38, L, { b: 0.04, k: 0.8 });
    const n = pen.near ? 13 : 6, d = L / n;
    for (let i = 0; i < n; i++) { if (o.damage && (i === Math.floor(n * 0.6) || broken && i === Math.floor(n * 0.3))) continue;
      pen.block(i % 3 === 1 ? 'wood' : 'planks', 0, y - 0.24, z0 + (i + 0.5) * d, w - 0.56 - pen.R() * 0.02, 0.22 + pen.R() * 0.03, d - 0.03, { b: 0, k: o.damage && i === n - 3 ? 0.4 : 1, grain: false, vary: 0.25 }); }
  }
  for (const out of T.at) { const z = B.z + o.length * B.leaf + out, x = w / 2 - 0.4;
    for (const s of [-1, 1]) { if (pen.mid) pen.rod('wood', [s * (x + T.splay), T.foot, z], [s * x, y - 0.4, z], T.post / 2, { seg: pen.near ? 8 : 5, k: 0.7 }); else pen.sheet('wood', (u, v) => [s * (x + T.splay * (1 - v)) + (u - 0.5) * T.post, T.foot + v * (y - T.foot), z], { nu: 1, nv: 1, one: true, w: T.post, h: y - T.foot }); }
    if (!pen.mid) continue;
    pen.block('wood', 0, y - 0.52, z, w, 0.24, 0.36, { b: 0.04, k: 0.75 });
    for (const s of [-1, 1]) pen.rod('wood', [-s * (x + T.splay * 0.8), T.foot + 0.8, z + s * 0.13], [s * x, y - 0.6, z + s * 0.13], 0.09, { seg: pen.near ? 6 : 4, k: 0.6 });
  }
}
/** Another geometry of the same kind added to g, built with its last step. */
function append(THREE, g, more) {
  const nv = g.attributes.position.count, I = [...g.index.array, ...more.index.array];
  for (let i = g.index.count; i < I.length; i++) I[i] += nv;
  for (const [k, A] of Object.entries(g.attributes)) { const B = more.attributes[k], a = new A.array.constructor(A.array.length + B.array.length); a.set(A.array); a.set(B.array, A.array.length); g.setAttribute(k, new THREE.BufferAttribute(a, A.itemSize, A.normalized)); }
  g.setIndex(new THREE.BufferAttribute(g.attributes.position.count > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); g.userData.steps[g.userData.steps.length - 1] = I.length; g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

function portcullis(pen, o) {
  const w = o.width - 0.08, H = GATEHOUSE.spring + o.width / 2 - 0.1, broken = o.damage > 1, n = pen.near ? 9 : pen.mid ? 6 : 3, rows = pen.near ? 8 : pen.mid ? 4 : 1;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.12 + i * (w - 0.24) / (n - 1), snapped = broken && i > 1 && i < n - 3, y0 = snapped ? 1.6 + pen.R() * 1.4 : 0.28;
    pen.step(0); pen.block('wood', x, y0, 0, 0.14, H - y0, 0.14, { b: 0, k: 0.6, rz: o.damage && i === 2 ? 0.035 : 0 });
    if (pen.mid && !snapped) { pen.step(2); pen.drum('iron', x, 0, 0, [[0.02, 0], [0.11, 0.24], [0.1, 0.34]], { seg: 4 }); } }
  for (let j = 0; j < rows; j++) { const y = rows > 1 ? 0.55 + j * (H - 0.75) / (rows - 1) : H * 0.55, snapped = broken && y < 2.4; pen.step(1); pen.block('wood', snapped ? -w * 0.36 : 0, y, 0.02, snapped ? w * 0.28 : w, 0.13, 0.13, { b: 0, k: 0.72 });
    if (pen.near && j % 3 === 0 && !snapped) { pen.step(2); for (let i = 0; i < n; i++) pen.block('iron', -w / 2 + 0.12 + i * (w - 0.24) / (n - 1), y + 0.015, 0.1, 0.09, 0.09, 0.04, { b: 0 }); } }
}

/** width: the passage; length: the whole way over the moat (the lifting leaf is `bridge.leaf` of it, the rest is part of the frame). -> { frame, bridge: { geometry, y, z, down, up }, portcullis: { geometry, x, y, z, lift }, chains: [{ a, b }] } */
export function castleGatehouse(THREE, { shapePen }, o = {}) {
  const { level = 0, damage = 0, seed = 1, width = GATEHOUSE.width, length = GATEHOUSE.bridge.length } = o, q = { damage, width, length }, pen = (s) => castlePen(shapePen, { seed: s, level });
  const F = pen(seed), info = frame(F, q), B = pen(seed + 1), P = pen(seed + 2), O = pen(seed + 3); bridge(B, q); portcullis(P, q); pier(O, q);
  const G = GATEHOUSE, geo = packed(THREE, F, info.posts, { flag: info.flags[info.flags.length - 1] ?? [0, G.walk, 0], flags: info.flags, banners: info.banners }); geo.userData.joinX = info.joinX;
  append(THREE, geo, O.geometry(THREE));
  return { frame: geo, bridge: { geometry: B.geometry(THREE), y: G.bridge.y, z: G.bridge.z, down: G.bridge.down, up: G.bridge.up }, portcullis: { geometry: P.geometry(THREE), x: 0, y: 0, z: G.portcullis.z, lift: G.portcullis.lift },
    chains: [-1, 1].map((s) => ({ a: [s * G.chain.x, G.chain.y, G.depth[1] + 0.05], b: [s * G.chain.x, 0.14, G.bridge.chain] })) };
}
