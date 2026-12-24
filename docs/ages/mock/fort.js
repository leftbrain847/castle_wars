// The throwaway code behind the pictures in docs/ages/gunpowder_castle.md. To draw them again: copy this file to 3D_engine tools/castle_lab/fort.js and run
//   node tools/castle_lab/shot.mjs fort all --level 0 --w 1100 --h 760
// Throwaway sketch for docs/ages/gunpowder_castle.md. Not kit code: no levels, no damage, no budget.
import * as kit from '../../kits/castle/index.js';
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k], H = 4.4;
const FULL = { keep: 3000, tower: 900, gatehouse: 1400 };
function tools(ctx, seed) {
  const { THREE, scene } = ctx, pen = kit.castlePen(ctx.shapePen, { seed, level: 0 }), E = [];
  const quad = (slot, a, b, c, d) => { const L = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); if (slot === 'earth') return void E.push(...a, ...b, ...c, ...a, ...c, ...d); pen.sheet(slot, (u, v) => [0, 1, 2].map((i) => lerp(lerp(a[i], b[i], u), lerp(d[i], c[i], u), v)), { one: true, nu: 1, nv: 1, w: L(a, b), h: L(a, d) }); };
  return { pen, quad, done() { ctx.add(pen.geometry(THREE), 0, 0, 0, 0); if (!E.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#7f8a62', roughness: 0.95, envMapIntensity: 0.4, side: 2 })); m.castShadow = m.receiveShadow = true; scene.add(m); } };
}
/** a run of scarp, cordon and a thick parapet with gun gaps, along top line a -> b (outside on the right hand going a -> b is `out`) */
function face(T, a, b, out, { slope = 0.8, guns = true, step = 4.2 } = {}) {
  const { pen, quad } = T, d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d), t = [d[0] / L, d[1] / L], P = (p, o, y) => [p[0] + out[0] * o, y, p[1] + out[1] * o], ry = Math.atan2(out[0], out[1]);
  const flip = Math.cos(ry) * t[0] - Math.sin(ry) * t[1] < 0, [p, q] = flip ? [b, a] : [a, b];
  quad('dark', P(p, slope + 0.35, -1.5), P(q, slope + 0.35, -1.5), P(q, slope + 0.1, 0.9), P(p, slope + 0.1, 0.9)); quad('stone', P(p, slope, 0.9), P(q, slope, 0.9), P(q, 0, H), P(p, 0, H)); quad('dark', P(p, slope + 0.1, 0.9), P(q, slope + 0.1, 0.9), P(q, slope, 0.95), P(p, slope, 0.95));
  pen.rod('stone', P(a, 0, H), P(b, 0, H), 0.2, { seg: 8 });
  const n = Math.max(1, Math.round(L / step)), gap = guns ? 1.1 : 0; for (let i = 0; i < n; i++) { const m = [a[0] + d[0] * (i + 0.5) / n, a[1] + d[1] * (i + 0.5) / n], c = add(m, out, -0.75); pen.at(c[0], 0, c[1], ry, () => pen.block('stone', 0, H, 0, L / n - gap, 1.15, 1.35, { b: 0.18, k: [0.85, 1.05] })); }
  if (guns) for (let i = 1; i < n; i++) cannon(T, add([a[0] + d[0] * i / n, a[1] + d[1] * i / n], out, -1.55), H + 0.05, ry);
}
function cannon({ pen }, c, y, ry) { pen.at(c[0], y, c[1], ry, () => { pen.rod('iron', [0, 0.75, -0.7], [0, 0.85, 1.9], 0.2, { r1: 0.14, seg: 10, open: false }); for (const s of [-1, 1]) { pen.block('wood', s * 0.3, 0.2, -0.3, 0.14, 0.5, 1.6); pen.turn(s * 0.48, 0.42, 0.1, 0, 0, Math.PI / 2, () => pen.drum('wood', 0, -0.07, 0, [[0, 0], [0.42, 0], [0.42, 0.14], [0, 0.14]], { seg: 12 })); } }); }
/** the gun floor behind the parapet and the wall's inner face: all inside today's wall line, so no house has to move */
function bank(T, a, b, out, deep = 2.75) { const P = (p, o, y) => [p[0] + out[0] * o, y, p[1] + out[1] * o], ry = Math.atan2(out[0], out[1]), flip = Math.cos(ry) * (b[0] - a[0]) - Math.sin(ry) * (b[1] - a[1]) < 0, [p, q] = flip ? [b, a] : [a, b];
  T.quad('planks', P(p, 0, H), P(q, 0, H), P(q, -deep, H), P(p, -deep, H)); T.quad('dark', P(q, -deep, -1), P(p, -deep, -1), P(p, -deep, H), P(q, -deep, H)); T.pen.rod('wood', P(a, -deep + 0.1, H + 0.95), P(b, -deep + 0.1, H + 0.95), 0.06); const n = 5; for (let i = 0; i < n; i++) { const m = [a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n], c = add(m, out, -deep + 0.1); T.pen.rod('wood', [c[0], H, c[1]], [c[0], H + 0.95, c[1]], 0.06); } }
/** a round tower cut down to a gun drum */
function drum(T, c, r = 3.7, h = H + 0.5) { const { pen } = T; pen.drum('dark', c[0], -1.5, c[1], [[r + 1.1, 0], [r + 0.75, 2.5]], { seg: 32 }).drum('stone', c[0], 1, c[1], [[r + 0.7, 0], [r, h - 1]], { seg: 32, k: [0.85, 1] }).drum('stone', c[0], h - 0.15, c[1], [[r, 0], [r + 0.22, 0.1], [r + 0.22, 0.3], [r, 0.4], [0, 0.4]], { seg: 32 });
  const n = 9; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, q = [c[0] + Math.sin(a) * (r - 0.6), c[1] + Math.cos(a) * (r - 0.6)]; pen.at(q[0], 0, q[1], a, () => pen.block('stone', 0, h + 0.2, 0, (TAU * r) / n - 0.75, 1.1, 1.25, { b: 0.2 })); }
  const o = Math.atan2(c[0], c[1]); for (const k of [-0.7, 0, 0.7]) { const a = o + k; cannon(T, [c[0] + Math.sin(a) * (r - 1.6), c[1] + Math.cos(a) * (r - 1.6)], h + 0.25, a); pen.at(c[0] + Math.sin(a + 0.35) * (r + 0.42), 0, c[1] + Math.cos(a + 0.35) * (r + 0.42), a + 0.35, () => { pen.block('plaster', 0, 1.55, 0, 1.5, 0.95, 0.3).block('void', 0, 1.75, 0.1, 1.0, 0.5, 0.2); }); } }
const ringPts = (R, n) => Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * TAU; return [Math.sin(a) * R, Math.cos(a) * R]; });
function outOf(a, b) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(...m); const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), o = [d[1] / l, -d[0] / l]; return o[0] * m[0] + o[1] * m[1] > 0 ? o : [-o[0], -o[1]]; }
function gate(ctx, T, z, drums = true) { const { THREE } = ctx, g = kit.castleGate(THREE, ctx, { kind: 'stone', level: 0 }); ctx.add(g.frame, 0, 0, z, 0); for (const l of g.leaves) ctx.add(l.geometry, l.x, l.y, l.z + z, l.open); if (drums) for (const s of [-1, 1]) drum(T, [s * 6.6, z + 0.4], 3.1); T.pen.block('planks', 0, -0.05, z + 8, 4.4, 0.3, 13); }
function heart(ctx, cut) { const { THREE } = ctx, k = kit.castleKeep(THREE, ctx, { size: 1, level: 0 }); if (cut) kit.builtTo(k, cut); ctx.add(k, 0, 0, -5, 0); if (cut) { const T = tools(ctx, 3); let y = 0; const P = k.attributes.position, I = k.index.array; for (let i = 0; i < k.drawRange.count; i++) if (Math.abs(P.getX(I[i])) < 3 && Math.abs(P.getZ(I[i])) < 3) y = Math.max(y, P.getY(I[i])); cannon(T, [0, -1.6], y, 0); T.done(); } }
function town(ctx) { [['house', -13, 5, 0.6, 1], ['house', 13, 5, -0.5, 3], ['barracks', -13, -8, 1.2, 1], ['workshop', 13, -8, -1, 1], ['well', -4, 9, 0, 1], ['market', 6, 11, 0, 1]].forEach(([kind, x, z, ry, seed]) => ctx.add(kit.castleBuilding(ctx.THREE, ctx, { kind, level: 0, seed }), x, 0, z, ry)); }
function water(ctx, r) { const { THREE, scene } = ctx, m = new THREE.Mesh(new THREE.RingGeometry(r + 2, r + 8, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2c6f82', roughness: 0.15, envMapIntensity: 0.6 })); m.position.y = 0.06; m.receiveShadow = true; scene.add(m); }
function people(ctx, R) { for (let i = 0; i < 7; i++) ctx.person(-9 + i * 3, 0, R + 19); }
const B = (kind, x, z) => ({ kind, x, z, ry: 0, done: 1, hp: FULL[kind] });
function old(ctx, wall = true) { const v = kit.castleView(ctx.THREE, kit.castleLibrary(ctx.THREE, ctx), { material: ctx.mats.blue, full: FULL, towers: 2 }); v.look(10); v.gate = 1; v.sync({ x: 0, z: 0, rings: [{ r: 30, wall: 'stone', gates: [0], hpMax: 100, hp: 2400, segs: new Array(24).fill(100) }], buildings: [B('keep', 0, -5), B('gatehouse', 0, 30)], town: {} }); while (!v.work(1e9)); v.update(9); ctx.scene.add(v.group); for (const p of v.posts) if (((p.x * 7 + p.z * 3) | 0) % 3 === 0) ctx.person(p.x, p.y, p.z); }
/** the new ring on the old one's corners. corner(k): what stands there */
function fort(ctx, corner) {
  const T = tools(ctx, 5), n = 12, R = 31.1, pts = ringPts(R, n);
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], o = outOf(a, b), kind = [corner((i + n - 1) % n), corner(i)], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d), t = [d[0] / L, d[1] / L];
    const cut = (k) => (k === 'bastion' ? 4.0 : k === 'drum' ? 2.6 : 0), p = add(a, t, cut(kind[0])), q = add(b, t, -cut(kind[1])); bank(T, a, b, o);
    if (i === 0) { const m = 9.2; const L2 = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L2 / 2 > m) { face(T, p, add(p, t, L2 / 2 - m), o, { guns: false }); face(T, add(q, t, -(L2 / 2 - m)), q, o, { guns: false }); } } else face(T, p, q, o, { step: 5 });
    if (kind[1] === 'drum') drum(T, b);
    if (kind[1] === 'bastion') {
      const len = Math.hypot(...b), u = [b[0] / len, b[1] / len], s = [u[1], -u[0]], at = (x, z) => [b[0] + s[0] * x + u[0] * z, b[1] + s[1] * x + u[1] * z], A = at(-4.4, -0.6), F = at(-5.4, 1.4), tip = at(0, 5.2), G = at(5.4, 1.4), C = at(4.4, -0.6);
      for (const [v, w] of [[A, F], [F, tip], [tip, G], [G, C]]) { const m = [(v[0] + w[0]) / 2 - at(0, 1)[0], (v[1] + w[1]) / 2 - at(0, 1)[1]], e = [w[0] - v[0], w[1] - v[1]], l = Math.hypot(...e); let q0 = [e[1] / l, -e[0] / l]; if (q0[0] * m[0] + q0[1] * m[1] < 0) q0 = [-q0[0], -q0[1]]; face(T, v, w, q0, { step: 3.2, guns: l > 4 }); }
      const y = H; T.quad('planks', [C[0], y, C[1]], [G[0], y, G[1]], [F[0], y, F[1]], [A[0], y, A[1]]); T.quad('earth', [A[0], y, A[1]], [F[0], y, F[1]], [G[0], y, G[1]], [C[0], y, C[1]]); T.quad('earth', [F[0], y, F[1]], [tip[0], y, tip[1]], [tip[0], y, tip[1]], [G[0], y, G[1]]);
      for (const c of [F, tip, G]) T.pen.block('plaster', c[0], -0.5, c[1], 0.9, H + 1.7, 0.9, { ry: Math.atan2(u[0], u[1]) + Math.PI / 4, b: 0.1 });
      if (i % 4 === 1) { T.pen.rod('wood', [at(0, 0.5)[0], H, at(0, 0.5)[1]], [at(0, 0.5)[0], H + 7, at(0, 0.5)[1]], 0.1).sheet('flag', (x, v) => [at(0, 0.5)[0] + x * 3, H + 6.8 - v * 1.7 - x * 0.2, at(0, 0.5)[1] + Math.sin(x * 6) * 0.2 * x], { w: 3, h: 1.7 }); }
    }
  }
  gate(ctx, T, 30.3); T.done();
}
const every = (kind) => (k) => { const f = Math.min(k, 11 - k); return f % 2 === 1 ? kind : 'bend'; };
const V = { from: [46, 44, 96], to: [1, 2, 9], fov: 38 }, W = { from: [30, 11, 66], to: [15, 3, 24], fov: 44 };
export const scenes = {
  a_stone: (c) => { old(c); water(c, 30); town(c); people(c, 30); return V; },
  b_guns: (c) => { fort(c, every('drum')); water(c, 30); heart(c, 0.72); town(c); people(c, 30); return V; },
  c_bastions: (c) => { fort(c, every('bastion')); water(c, 30); heart(c, 0.72); town(c); people(c, 30); return V; },
  d_near: (c) => { fort(c, every('bastion')); water(c, 30); heart(c, 0.72); town(c); people(c, 22); return W; },
  e_top: (c) => { fort(c, every('bastion')); water(c, 30); heart(c, 0.72); town(c); return { from: [0, 125, 40], to: [0, 0, 4], fov: 38 }; },
};
