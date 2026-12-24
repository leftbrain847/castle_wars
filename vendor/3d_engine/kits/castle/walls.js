// Castle walls along any ring: sharpened stakes, a log palisade with a fighting walk, and a coursed stone curtain wall, with the corners and gates that join them.
// Every piece is one geometry on the castle material. Imports nothing from src/: pass shapePen in.
//
//   const pieces = ringLayout({ x, z, r: 28, gates: [0], kind: 'stone', height });
//   for (const p of pieces) if (p.piece === 'wall') mesh(castleWall(THREE, { shapePen }, { kind: 'stone', length: p.length, rise: p.rise }), p);
import { castlePen } from './pen.js';
import { CASTLE } from './config.js';

export const WALLS = {
  depth: 1.5, // foundations below ground
  side: { aim: 20, min: 6 }, // a ring's sides are about this long
  foot: { dark: 0.66, up: 2.2 }, // how dark the very foot is, and how high the darkening reaches
  // the first defence: a close row of sharpened logs, long stakes leaning out of their foot, a log tied along the back, all on a low earth bank
  stakes: {
    height: 2.3, uneven: 0.28, pitch: [0.37, 0.41, 0.59], radius: [0.16, 0.2], taper: 0.9, tip: 0.52, z: -0.15, lean: 0.038, reach: 0.45,
    bark: [0.5, 0.96], pale: [0.92, 0.73, 0.48], rope: [0.62, 0.5, 0.34], // shade of the bark, then the colours of fresh-cut wood and of the lashings
    rail: { y: 1.3, radius: 0.12, every: 4 }, lash: 3,
    front: { pitch: 0.9, far: 3.2, radius: 0.11, foot: 0.1, out: 1.55, height: 1.34, tip: 0.62 },
    bank: { earth: [0.36, 0.29, 0.17], end: 0.6, run: 1.3, rough: 0.07, near: [[0.95, -0.14], [0.68, 0.14], [0.3, 0.3], [-0.25, 0.34], [-0.62, 0.2], [-0.92, -0.14]], game: [[0.95, -0.14], [0.4, 0.29], [-0.4, 0.31], [-0.92, -0.14]] },
    gate: { length: 4.8, opening: 4.0, height: 2.6, open: 1.75, lintel: 3.53 }, post: { radius: 0.3, height: 3.6, tip: 0.65 },
  },
  palisade: {
    height: 4.2, uneven: 0.34, pitch: 0.43, radius: 0.23, tip: 0.5, walk: 3.0, lowDark: 0.62, farPitch: 1.0, walkDepth: 1.15, rail: 1.0, reach: 0.85,
    gate: { length: 6.2, opening: 4.0, clear: 3.34, open: 1.22 }, corner: { height: 5.0, deck: 3.0 },
  },
  stone: {
    height: 7.2, thick: 1.7, walk: 5.85, plinth: { top: 1.44, out: 0.42 }, string: 4.8, parapet: { thick: 0.44, sill: 0.55 }, merlon: { pitch: 1.7, part: 0.6, height: 0.66, cap: 0.12, eave: 0.035, seat: 0.06 },
    inner: { thick: 0.22, height: 0.5 }, slit: { y: 2.9, height: 1.15 }, buttress: { every: 7.5, width: 0.95, out: 0.62 }, gap: { foot: 1.5, top: 3.9 }, reach: 1.1,
    pier: { radius: 1.35, height: 7.2, top: 7.68, merlon: 1.0 },
    tone: { mid: 0.9, patch: 0.24, grain: 0.11, damp: 0.4, soot: 0.72 }, bite: { from: 4.3, half: [0.5, 2.3] },
    gate: { length: 7.4, opening: 4.0, spring: 2.4, depth: 2.1, open: 1.6, hinge: 0.35 },
  },
};

const kindOf = (kind) => { const K = WALLS[kind]; if (!K?.reach) throw new Error(`castle walls: no kind '${kind}'`); return K; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- layout

/** Pieces along any polygon. points: [[x, z], ...]. gates: angles seen from the middle of the points (0 is +z, going towards +x); each takes the middle of the nearest side. */
export function pathLayout(points, { gates = [], kind = 'stone', height = () => 0, closed = true } = {}) {
  const K = kindOf(kind), n = points.length, edges = closed ? n : n - 1, mid = [0, 1].map((k) => points.reduce((t, p) => t + p[k], 0) / n);
  let area = 0; for (let i = 0; i < n; i++) { const a = points[i], b = points[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const side = area < 0 ? 1 : -1; // which side of a -> b is outside
  const E = Array.from({ length: edges }, (_, i) => { const a = points[i], b = points[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), d = [dx / L, dz / L], out = [-d[1] * side, d[0] * side]; return { a, b, L, d, out, gate: false }; });
  const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const g of gates) { let best = null, far = Infinity; for (const e of E) { if (e.gate) continue; const t = turn(g, Math.atan2((e.a[0] + e.b[0]) / 2 - mid[0], (e.a[1] + e.b[1]) / 2 - mid[1])); if (t < far) { far = t; best = e; } } if (best) best.gate = true; }
  const out = [], put = (piece, x, y, z, ry, length, rise = 0, more) => out.push({ piece, x, y, z, ry, length, rise, ...more });
  for (let i = 0; i < n; i++) {
    const p = points[i], before = closed || i > 0 ? E[(i + edges - 1) % edges] : null, after = i < edges ? E[i] : null, a = before ?? after, b = after ?? before;
    const sx = a.out[0] + b.out[0], sz = a.out[1] + b.out[1], convex = (a.d[0] * b.out[0] + a.d[1] * b.out[1]) >= 0 ? 1 : -1;
    put('corner', p[0], height(p[0], p[1]), p[1], Math.atan2(sx, sz), K.reach * 2, 0, { angle: convex * Math.acos(Math.max(-1, Math.min(1, a.out[0] * b.out[0] + a.out[1] * b.out[1]))) });
  }
  for (let i = 0; i < edges; i++) {
    const e = E[i], ry = Math.atan2(e.out[0], e.out[1]), at = (s) => [e.a[0] + e.d[0] * s, e.a[1] + e.d[1] * s], flip = Math.cos(ry) * e.d[0] - Math.sin(ry) * e.d[1] < 0; // does local +x run from b back to a?
    const ya = height(e.a[0], e.a[1]), yb = height(e.b[0], e.b[1]), room = e.L - 2 * K.reach;
    const run = (s0, s1, y0, y1) => { if (s1 - s0 < 0.05) return; const q = at((s0 + s1) / 2); put('wall', q[0], (y0 + y1) / 2, q[1], ry, s1 - s0, flip ? y0 - y1 : y1 - y0); };
    if (!e.gate) { run(K.reach, e.L - K.reach, ya, yb); continue; }
    const w = Math.min(K.gate.length, room), q = at(e.L / 2), y = height(q[0], q[1]);
    run(K.reach, e.L / 2 - w / 2, ya, y); put('gate', q[0], y, q[1], ry, w); run(e.L / 2 + w / 2, e.L - K.reach, y, yb);
  }
  return out;
}

/** A ring of walls. Angle 0 is +z, going towards +x. */
export function ringLayout({ x = 0, z = 0, r, sides, gates = [], kind = 'stone', height } = {}) {
  const n = sides ?? Math.max(WALLS.side.min, Math.round((Math.PI * 2 * r) / WALLS.side.aim));
  // half a side round from 0, so a gate at angle 0 faces straight along +z
  return pathLayout(Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [x + Math.sin(a) * r, z + Math.cos(a) * r]; }), { gates, kind, height });
}

// ---------------------------------------------------------------- shared drawing

/** The pen plus the flat faces masonry needs (slopes, arches, many-sided piers). Corners run anticlockwise seen from outside. */
function kit(shapePen, seed, level) {
  let raw; const pen = castlePen((s) => (raw = shapePen(s)), { seed, level }), R = pen.R;
  // A flat face. Masonry faces take their picture from where they are, as the blocks do, so courses run on across slopes, arches and piers; k darkens it.
  const quad = (slot, a, b, c, d, o = {}) => {
    const v0 = (raw.S[slot]?.p.length ?? 0) / 3, len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    pen.sheet(slot, (u, v) => [0, 1, 2].map((i) => lerp(lerp(a[i], b[i], u), lerp(d[i], c[i], u), v)), { one: true, nu: 1, nv: 1, vary: 0.05, w: len(a, b), h: len(a, d), ...o });
    const G = raw.S[slot], T = CASTLE.slots[slot].tile, masonry = slot !== 'wood';
    if (o.tint) for (let i = v0; i < G.p.length / 3; i++) for (let q = 0; q < 3; q++) G.c[i * 3 + q] *= o.tint[q];
    if (o.tone) for (let i = v0; i < G.p.length / 3; i++) { const t = o.tone(G.p[i * 3], G.p[i * 3 + 1]); for (let q = 0; q < 3; q++) G.c[i * 3 + q] *= t; }
    for (let i = v0; i < G.p.length / 3; i++) {
      for (let q = 0; q < 3; q++) G.c[i * 3 + q] *= o.k ?? 1;
      if (!masonry) continue;
      const [x, y, z] = G.p.slice(i * 3, i * 3 + 3), [nx, ny, nz] = G.n.slice(i * 3, i * 3 + 3), flat = Math.abs(ny) > 0.7, h = Math.hypot(nx, nz) || 1;
      G.u[i * 2] = (flat ? x : (x * nz - z * nx) / h) / T; G.u[i * 2 + 1] = (flat ? z : y) / T;
    }
    return pen;
  };
  const front = (slot, x0, y0, x1, y1, z, o) => quad(slot, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], o);
  const back = (slot, x0, y0, x1, y1, z, o) => quad(slot, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], o);
  const top = (slot, x0, x1, z0, z1, y, o) => quad(slot, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], o);
  /** a cross-section [[z, y], ...] (front foot, up, over, down the back) run along x; four-cornered ones get their ends closed */
  const along = (slot, x0, x1, prof, o = {}) => {
    for (let i = 0; i + 1 < prof.length; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1]; quad(slot, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], o); }
    if (o.ends !== false && prof.length === 4) { const P = (x, i) => [x, prof[i][1], prof[i][0]]; quad(slot, P(x0, 3), P(x0, 0), P(x0, 1), P(x0, 2), o); quad(slot, P(x1, 0), P(x1, 3), P(x1, 2), P(x1, 1), o); }
  };
  const ngon = (n, r, y, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / n; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const band = (slot, n, r0, y0, r1, y1, o) => { for (let i = 0; i < n; i++) quad(slot, ngon(n, r0, y0, i), ngon(n, r0, y0, i + 1), ngon(n, r1, y1, i + 1), ngon(n, r1, y1, i), o); };
  const lid = (slot, n, r, y, o) => { if (level > 1) { const w = r * 0.7; top(slot, -w, w, -w, w, y, o); return; } for (let i = 0; i + 2 <= n; i += 2) quad(slot, [0, y, 0], ngon(n, r, y, i), ngon(n, r, y, i + 1), ngon(n, r, y, i + 2), o); };
  /** loose stones: tumbled blocks around (x, z), thickest in the middle */
  const spill = (slot, x, z, sx, sz, count, big, o = {}) => { for (let i = 0; i < count; i++) { const u = R() - R(), v = R() - R(), s = big * (0.45 + R() * 0.75) * (o.low ? 0.45 + Math.abs(u) : 1), h = s * (0.5 + R() * 0.4); pen.block(i % 4 === 3 ? 'rubble' : slot, x + u * sx, (o.y ?? 0) - h * 0.2 + (o.pile ?? 0) * (1 - Math.abs(u)) * (1 - Math.abs(v)) * R(), z + v * sz, s * (1 + R() * 0.5), h, s, { b: 0, ry: R() * 3, rz: (R() - 0.5) * 0.7, rx: (R() - 0.5) * 0.6, vary: 0.2 }); } };
  /** recolour what fn draws in a slot; turn: run the picture's grain up a turned shape instead of round it */
  const paint = (slot, tint, fn, turn) => { const v0 = (raw.S[slot]?.p.length ?? 0) / 3; fn(); const G = raw.S[slot]; for (let i = v0; i < G.p.length / 3; i++) { for (let q = 0; q < 3; q++) G.c[i * 3 + q] *= tint[q]; if (turn) [G.u[i * 2], G.u[i * 2 + 1]] = [G.u[i * 2 + 1], G.u[i * 2]]; } };
  return { paint, pen, R, level, quad, front, back, top, along, ngon, band, lid, spill, jit: (a) => (R() - 0.5) * 2 * a };
}

/** One geometry, darkened towards the ground, then sheared so it climbs `rise` over `length` (verticals stay upright). */
function finish(THREE, pen, { rise = 0, length = 1, posts = [], foot = true } = {}) {
  const g = pen.geometry(THREE), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.paint.array, s = rise / length, F = WALLS.foot;
  for (let i = 0; i < P.count; i++) {
    if (foot) { const k = lerp(F.dark, 1, smooth(0, F.up, P.getY(i))); for (let q = 0; q < 3; q++) C[i * 4 + q] = Math.round(C[i * 4 + q] * k); }
    if (s) { P.setY(i, P.getY(i) + s * P.getX(i)); const ny = N.getY(i), nx = N.getX(i) - s * ny, nz = N.getZ(i), l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(i, nx / l, ny / l, nz / l); }
  }
  g.userData.posts = posts.map((p) => ({ x: p.x, y: p.y + s * p.x, z: p.z })); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const spread = (x0, x1, gap) => { const n = Math.max(1, Math.round((x1 - x0) / gap)); return Array.from({ length: n }, (_, i) => x0 + ((i + 0.5) / n) * (x1 - x0)); };

// ---------------------------------------------------------------- logs

/** A log with a sharpened end from a to b. o: { seg, k, split: a second ring at the foot so the darkening shows, tip: its length, broken } */
function log(K, a, b, r, o = {}) {
  const { pen } = K, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), tip = o.tip ?? 0.45, at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], neck = at(Math.max(0.05, 1 - tip / len)), k = (o.k ?? 1) * (0.86 + K.R() * 0.2), seg = o.seg, vary = 0.18;
  if (o.step0 !== undefined) pen.step(o.step0);
  if (o.split) { const t = Math.min(0.9, Math.max(0.05, (o.split - a[1]) / (b[1] - a[1]))); const n = Math.hypot(...[0, 1, 2].map((i) => neck[i] - a[i])) || 1, rm = r * (1 - 0.07 * Math.min(1, (t * len) / n)); pen.rod('wood', a, at(t), r, { r1: rm, seg, k: k * (o.low ?? 1), vary: 0 }).rod('wood', at(t), neck, rm, { r1: r * 0.93, seg, k, vary: 0 }); } else pen.rod('wood', a, neck, r, { r1: r * 0.93, seg, k, vary });
  if (o.step1 !== undefined) { const w = r * 0.68; if (!pen.level) K.top('wood', neck[0] - w, neck[0] + w, neck[2] - w, neck[2] + w, neck[1] - 0.012, { k: k * 1.2 }); pen.step(o.step1); } // the sawn end is closed until its point goes on
  if (o.broken) pen.rod('wood', neck, [neck[0] + K.jit(r * 0.5), neck[1] + r * 1.1, neck[2] + K.jit(r * 0.5)], r * 0.8, { r1: 0.02, seg: 3, k: k * 0.7 }); // a splinter
  else pen.rod('wood', neck, b, r * 0.93, { r1: 0.012, seg, k: k * 1.3, vary: 0.08 });
}

// ---------------------------------------------------------------- stakes

const PLAIN = [1, 1, 1];

/** A barked log from a to b with a fresh-cut point of pale wood. o: { seg, k, tip: its length, broken: snapped off, only a splintered end } */
function trunk(K, a, b, r, o = {}) {
  const { pen, R } = K, S = WALLS.stakes, d = [0, 1, 2].map((i) => b[i] - a[i]), L = Math.hypot(...d), tip = Math.min(o.tip ?? S.tip, L * 0.6), body = o.broken ? L : L - tip, neck = r * S.taper, seg = o.seg ?? 8, a0 = R() * 6.3, turn = { seg, rx: Math.acos(Math.max(-1, Math.min(1, d[1] / L))), a0, a1: a0 + Math.PI * 2 };
  pen.turn(a[0], a[1], a[2], 0, Math.atan2(d[0], d[2]), 0, () => {
    K.paint('wood', PLAIN, () => pen.drum('wood', 0, 0, 0, [[r, 0], [neck, body]], { ...turn, k: o.k ?? lerp(...S.bark, R()) }), true);
    K.paint('plaster', o.broken ? S.pale.map((v) => v * 0.8) : S.pale, () => pen.drum('plaster', 0, 0, 0, [[neck, body], [0, o.broken ? body + r * 0.7 : L]], { ...turn, k: 0.86 + R() * 0.14 }));
  });
}
/** Turns of rope round an upright of radius r. */
function lash(K, x, y, z, r, seg = 6) { K.paint('hide', WALLS.stakes.rope, () => K.pen.drum('hide', x, y - 0.09, z, [[r + 0.03, 0], [r + 0.03, 0.18]], { seg })); }

/** The low earth bank from a to b: a rounded cross-section, an uneven top, both ends running into the ground. */
function bank(K, a, b) {
  const { pen, level, jit } = K, B = WALLS.stakes.bank, prof = level ? B.game : B.near, end = Math.min(B.end, (b - a) * 0.3), n = level ? 1 : Math.max(1, Math.round((b - a - 2 * end) / B.run));
  const xs = [a, ...Array.from({ length: n + 1 }, (_, i) => a + end + (i / n) * (b - a - 2 * end)), b];
  const cols = xs.map((x, i) => { const f = i === 0 || i === xs.length - 1 ? 0 : 1, high = 1 + (level ? 0 : jit(B.rough * 3)), wide = 1 + (level ? 0 : jit(B.rough)); return prof.map(([z, y]) => [x, -0.14 + (y + 0.14) * f * high, z * (0.6 + 0.4 * f) * wide]); });
  const at = (u, v) => { const x = u * (cols.length - 1), y = v * (prof.length - 1), i = Math.min(cols.length - 2, Math.floor(x)), j = Math.min(prof.length - 2, Math.floor(y)); return [0, 1, 2].map((q) => lerp(lerp(cols[i][j][q], cols[i + 1][j][q], x - i), lerp(cols[i][j + 1][q], cols[i + 1][j + 1][q], x - i), y - j)); };
  K.paint('plaster', B.earth, () => pen.sheet('plaster', at, { one: true, nu: cols.length - 1, nv: prof.length - 1, w: b - a, h: 2, vary: 0.04 }));
}

/** Seen from far: a face and a pale point for every log at the near levels' height, dark between them, and a few big spikes. */
function stakeFar(K, x0, x1, o) {
  const { pen, R, jit, paint } = K, S = WALLS.stakes, gx = o.gx, half = o.half, cuts = gx === undefined ? [[x0, x1]] : [[x0, gx - half], [gx + half, x1]].filter(([a, b]) => b - a > 0.3);
  const eave = S.height - S.tip, zf = 0.03, zb = -0.3, dim = S.bank.earth.map((v) => v * 0.76);
  for (const [a, b] of cuts) {
    pen.step(0);
    const in_ = Math.min(0.6, (b - a) * 0.3); // the ends slope off, as the near banks' do
    K.quad('plaster', [a, -0.1, 0.82], [b, -0.1, 0.82], [b - in_, 0.3, 0], [a + in_, 0.3, 0], { tint: dim }); K.quad('plaster', [b, -0.1, -0.9], [a, -0.1, -0.9], [a + in_, 0.3, -0.2], [b - in_, 0.3, -0.2], { tint: dim });
    pen.step(1); K.front('wood', a, -0.3, b, eave - 0.06, zb + 0.14, { k: 0.3 }); K.back('wood', a, -0.3, b, eave - 0.06, zb, { k: 0.66 });
    pen.step(2);
    const n = Math.max(1, Math.round((b - a) / S.pitch[2])), p = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const x = a + (i + 0.5) * p, w = p * (0.36 + R() * 0.06), top = eave + jit(S.uneven);
      K.quad('wood', [x - w, -0.3, zf], [x + w, -0.3, zf], [x + w, top, zf], [x - w, top, zf], { k: lerp(...S.bark, R()) });
      paint('plaster', S.pale, () => pen.drum('plaster', x, top - 0.02, zf - 0.11, [[w * 1.36, 0], [0, S.tip + 0.02]], { seg: 3, a0: Math.PI / 6, a1: Math.PI * 2 + Math.PI / 6, sz: 0.62, k: 0.82 + R() * 0.18 }));
    }
    pen.step(3);
    for (const x of spread(a, b, S.front.far)) paint('wood', PLAIN, () => pen.drum('wood', x, 0, 0.05, [[0.25, 0], [0, 2.15]], { seg: 3, rx: 0.83, k: 1 }));
  }
  if (gx !== undefined) { pen.step(4); for (let i = 0; i < 4; i++) { const x = gx + jit(half * 0.8), z = jit(1.3), a = jit(1.2); pen.rod('wood', [x - Math.cos(a), 0.14, z - Math.sin(a)], [x + Math.cos(a), 0.22, z + Math.sin(a)], 0.17, { seg: 3, k: 0.6 }); } }
}

function stakeRun(K, x0, x1, o) {
  const { pen, R, level, jit } = K, S = WALLS.stakes, F = S.front, D = o.damage, gx = o.gx, half = o.half;
  if (level > 1) return stakeFar(K, x0, x1, o);
  const clear = (x, more = 0) => gx !== undefined && Math.abs(x - gx) < half + more, cuts = gx === undefined ? [[x0, x1]] : [[x0, gx - half], [gx + half, x1]].filter(([a, b]) => b - a > 0.2);
  pen.step(0);
  for (const [a, b] of cuts) bank(K, a, b);
  // the main row: thick, close, nearly upright, each its own girth, height, tone and lean
  const xs = spread(x0, x1, S.pitch[level]), hit = D === 1 ? x0 + (x1 - x0) * (0.25 + R() * 0.5) : null;
  xs.forEach((x, i) => {
    const r = lerp(...S.radius, R()), xx = Math.max(x0 + r, Math.min(x1 - r, x)), h = S.height + jit(S.uneven), out = clear(x), struck = hit !== null && Math.abs(x - hit) < 1.7 || D > 0 && R() < 0.14;
    let top = h, dx = jit(S.lean) * h, dz = jit(S.lean) * h, broken = false;
    if (out) { const u = Math.abs(x - gx) / half; top = 0.2 + 1.3 * u ** 3 + R() * 0.3; broken = true; if (u < 0.75 && R() < 0.35) return; }
    else if (struck) { if (R() < 0.65) { top = h * (0.3 + R() * 0.45); broken = true; } else { dx = jit(0.55); dz = 0.25 + R() * 0.5; top = h * 0.92; } }
    pen.step(i < xs.length / 2 ? 1 : 2);
    trunk(K, [xx, -0.75, S.z - dz * 0.2], [xx + dx, top, S.z + dz], level ? r * 1.2 : r, { seg: level ? 3 : 8, tip: S.tip + jit(0.09), broken, k: struck && R() < 0.4 ? 0.34 : undefined });
  });
  // long stakes leaning out of the foot, every point at one height, so they read as one row
  pen.step(3);
  for (const x of spread(x0, x1, F.pitch)) {
    if (clear(x, 0.2) || D > 0 && R() < 0.12 * D) continue;
    const snap = hit !== null && Math.abs(x - hit) < 0.9, t = snap ? 0.55 : 1;
    trunk(K, [x, -0.1, F.foot], [x + jit(0.06), lerp(-0.1, F.height, t), lerp(F.foot, F.out, t)], F.radius, { seg: level ? 3 : 6, tip: F.tip, broken: snap, k: lerp(...S.bark, 0.82 + R() * 0.18) });
  }
  // one heavy log tied along the back
  const zr = S.z - S.radius[1] - S.rail.radius * 0.6, y = S.rail.y;
  pen.step(4);
  for (const [a, b] of cuts) { const n = level ? 1 : Math.max(1, Math.round((b - a) / S.rail.every)); let p = [a, y, zr];
    for (let j = 1; j <= n; j++) { const q = [a + ((b - a) * j) / n, y + (j < n ? jit(0.07) : 0), zr]; if (D === 1 && j === n && !level) q[1] = 0.5; pen.rod('wood', p, q, S.rail.radius, { seg: level ? 3 : 7, k: 0.74 }); p = q; } }
  if (!level) { pen.step(5); xs.forEach((x, i) => { if (i % S.lash === 1 && !clear(x, 0.25) && !(hit !== null && Math.abs(x - hit) < 1.3)) lash(K, x, y, S.z, S.radius[1] - 0.012); }); }
  if (D) { // what was knocked down lies either side
    pen.step(6);
    const at = gx ?? hit, wide = gx === undefined ? 0.8 : half;
    if (at !== null) for (let i = 0; i < (gx === undefined ? 2 : level ? 6 : 10); i++) { const x = at + jit(wide), z = (i % 2 ? 1 : -1) * (0.55 + R() * 0.95), a = jit(1.1) + (i % 3 ? 0 : 1.3), l = 0.55 + R() * 0.55; trunk(K, [x - Math.cos(a) * l, 0.13, z - Math.sin(a) * l * 0.6], [x + Math.cos(a) * l, 0.18 + R() * 0.22, z + Math.sin(a) * l * 0.6], S.radius[0], { seg: level ? 3 : 6, tip: 0.3, broken: i % 2 === 0 }); }
  }
}

// ---------------------------------------------------------------- palisade

function palisadeWall(K, length, o) {
  const { pen, R, level, jit } = K, P = WALLS.palisade, D = o.damage, x0 = -length / 2, x1 = length / 2, gx = o.gx, half = o.half, walk = P.walk, zb = -P.radius - P.walkDepth;
  const gone = (x, more = 0) => gx !== undefined && Math.abs(x - gx) < half + more;
  const xs = spread(x0, x1, P.pitch);
  const hit = D === 1 ? jit(length * 0.3) : null;
  if (level < 2) xs.forEach((x, i) => {
    const h = P.height + jit(P.uneven), r = P.radius * (0.82 + R() * 0.38), burnt = D > 0 && R() < 0.1 * D, bite = hit === null ? 0 : Math.max(0, 1 - Math.abs(x - hit) / 1.5), snapped = (D > 0 && R() < 0.12) || bite > 0, z = jit(0.05);
    const out = gone(x), t = out ? 0.3 + 2.6 * Math.pow(Math.abs(x - gx) / half, 1.6) + R() * 0.4 : bite ? h - 0.5 - bite * 1.5 - R() * 0.5 : snapped ? h - 0.6 - R() * 0.9 : h, k = (burnt || bite > 0.5 ? 0.45 : out ? 0.8 : 1) * (0.78 + R() * 0.42);
    const xx = Math.max(x0 + r, Math.min(x1 - r, x)), first = i < xs.length / 2 ? 0 : 1;
    log(K, [xx, -WALLS.depth, z], [xx + jit(0.09), t, z + jit(0.07)], r, { seg: level ? 4 : 8, k, low: P.lowDark, split: level ? 0 : 1.1, tip: P.tip, step0: first, step1: 2, broken: out || snapped });
  });
  else { // far: a dark backing and three-sided posts standing through it, round-looking from both sides, their points apart
    const eave = P.height - 1.1, cuts = gx === undefined ? [[x0, x1]] : [[x0, gx - half], [gx + half, x1]], turn = { seg: 3, a0: Math.PI / 2, a1: Math.PI * 2.5 };
    for (const [a, b] of cuts) {
      if (b - a < 0.2) continue;
      pen.step(0); K.front('wood', a, -WALLS.depth, b, eave, 0.04, { k: 0.5 }); K.back('wood', a, -WALLS.depth, b, eave, -0.04, { k: 0.6 });
      const n = Math.max(1, Math.round((b - a) / P.farPitch));
      for (const [i, x] of spread(a, b, P.farPitch).entries()) { const w = Math.min(0.36, (b - a) / n / 2 - 0.05), t = P.height + jit(P.uneven); pen.step(1 + (i % 2)).drum('wood', x + jit(0.05), 0, 0, [[w, -0.2], [w * 0.92, t - 0.65], [0, t]], { ...turn, k: 0.78 + R() * 0.42 }); }
    }
    if (gx !== undefined) { pen.step(1); K.front('wood', gx - half, -0.3, gx + half, 0.7, 0); K.back('wood', gx - half, -0.3, gx + half, 0.7, -0.02); }
  }
  const runs = (more) => (gx === undefined ? [[x0, x1]] : [[x0, gx - half - more], [gx + half + more, x1]]).filter(([a, b]) => b - a > 0.3);
  if (hit !== null) { // what was knocked off lies at the foot; far off, a scorch
    pen.step(3); if (level > 1) K.front('void', hit - 0.8, 1.9, hit + 0.8, 3.5, P.radius + 0.02); else for (const [dx, z] of [[-0.6, 1.0], [0.7, 1.5]]) log(K, [hit + dx - 0.7, 0.18, z], [hit + dx + 0.6, 0.2, z + jit(0.6)], P.radius * 0.9, { seg: level ? 4 : 7 });
  }
  // a wale pegged across the front, and on the back the beam the walk rests on
  pen.step(3);
  if (level < 2) for (const [a, b] of runs(0.1)) for (const x of spread(a, b, 4)) { const w = (b - a) / Math.max(1, Math.round((b - a) / 4)); if (hit !== null && Math.abs(x - hit) < w / 2 + 0.3) { pen.block('planks', x, 1.9, P.radius + 0.07, w * 0.7, 0.2, 0.1, { b: 0.03, rz: 0.4, k: 0.6 }); continue; } pen.block('planks', x, 3.05 + jit(0.04), P.radius + 0.04, w - 0.03, 0.22, 0.1, { b: 0.03, k: 0.82 }).block('wood', x, walk - 0.34, -P.radius - 0.1, w - 0.01, 0.2, 0.2, { b: 0.03, k: 0.75 }); if (level === 0) for (const d of [-w / 3, 0, w / 3]) pen.block('iron', x + d, 3.11, P.radius + 0.1, 0.07, 0.07, 0.05, { b: 0 }); }
  // props: an upright under the walk's inner edge and a brace to it
  for (const [a, b] of runs(0)) for (const x of spread(a, b, level > 1 ? 5 : 2.9)) {
    if (level > 1) { K.back('wood', x - 0.1, -0.3, x + 0.1, walk, zb + 0.1); continue; }
    pen.rod('wood', [x, -0.6, zb + 0.12], [x, walk - 0.1, zb + 0.12], 0.11, { seg: level ? 4 : 6, k: 0.8 }).rod('wood', [x + 0.05, 0, zb - 0.55], [x + 0.05, walk - 0.5, -P.radius - 0.1], 0.09, { seg: level ? 3 : 5, k: 0.72 });
  }
  pen.step(4);
  for (const [a, b] of runs(0.25)) {
    if (level > 1) { K.top('planks', a, b, zb, -P.radius, walk); K.back('planks', a, walk - 0.2, b, walk, zb); continue; }
    const rows = level ? 1 : 3, d = P.walkDepth / rows, n = Math.max(1, Math.round((b - a) / 4)), w = (b - a) / n;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) pen.block('planks', a + (i + 0.5) * w, walk - 0.13 + jit(0.008), -P.radius - (j + 0.5) * d + 0.02, w - (level ? 0 : 0.03), 0.13, d - (level ? 0 : 0.03), { b: 0.025, vary: 0.16 });
  }
  pen.step(5);
  for (const [a, b] of runs(0.4)) {
    if (level > 1) { K.back('wood', a, walk - 0.05, b, walk + P.rail + 0.05, zb + 0.05, { k: 0.8 }); continue; }
    for (const x of spread(a, b, 2.4)) pen.rod('wood', [x, walk - 0.1, zb + 0.08], [x, walk + P.rail + 0.1, zb + 0.08], 0.075, { seg: level ? 3 : 6, open: false });
    pen.rod('wood', [a, walk + P.rail, zb + 0.08], [b, walk + P.rail + jit(0.03), zb + 0.08], 0.07, { seg: level ? 3 : 6, open: false });
  }
  if (gx !== undefined) { // fallen logs, splinters and a plank left hanging
    pen.step(6);
    for (let i = 0; i < (level > 1 ? 4 : level ? 8 : 10); i++) { const s = i % 3 ? 1 : -1, x = gx + jit(half + 0.5), z = s * (0.8 + R() * 2.4), a = jit(1.3) + 1.57, l = 0.7 + R() * 1.1, y = 0.18 + R() * 0.3; if (level > 1) K.top('wood', x - 0.2, x + 0.2, z - l, z + l, 0.25); else log(K, [x - Math.cos(a) * l, 0.15, z - Math.sin(a) * l], [x + Math.cos(a) * l, y, z + Math.sin(a) * l], P.radius * 0.9, { seg: level ? 4 : 7, k: i % 4 ? 1 : 0.45 }); }
    if (level < 2) { K.spill('wood', gx, 0, half * 1.4, 2.2, level ? 4 : 18, 0.25, { low: true }); pen.block('planks', gx - half - 0.1, walk - 1.0, -0.8, 1.6, 0.1, 0.4, { b: 0.02, rz: -0.95 }); }
  }
  return gx === undefined ? spread(x0, x1, 2.1) : spread(x0, x1, 2.1).filter((x) => !gone(x, 0.6));
}

// ---------------------------------------------------------------- stone

const COURSE = 0.48; // one row of the ashlar picture, so blocks and faces line up

/** A merlon standing on y at (x, z), its cap sloping down to the outside (+z). chip: how much is knocked off. */
function merlon(K, x, y, z, w, d, chip = 0) {
  const { pen, level, jit } = K, M = WALLS.stone.merlon, h = M.height * (1 - chip), hw = w / 2, hd = d / 2;
  if (level > 1) { const t = y + h + M.cap; K.front('stone', x - hw, y, x + hw, t, z + hd); K.back('stone', x - hw, y, x + hw, t, z - hd); K.top('stone', x - hw, x + hw, z - hd, z + hd, t); return; }
  pen.block('stone', x, y, z, w, h, d, { b: 0.055, vary: 0.12, k: [0.86, 1] });
  if (chip) { pen.block('rubble', x + jit(w * 0.2), y + h - 0.08, z, w * 0.45, 0.2, d * 0.7, { b: 0, rz: jit(0.4), ry: jit(0.3) }); return; }
  const e = M.eave, o = hw + e, yb = y + h - M.seat, f = z + hd + e, r = z - hd - e;
  K.along('stone', x - o, x + o, [[f, yb], [f, yb + M.seat + 0.02], [r, yb + M.seat + M.cap], [r, yb]], { k: 1.08 });
  K.quad('stone', [x - o, yb, r], [x + o, yb, r], [x + o, yb, f], [x - o, yb, f], { k: 0.6 }); // closed underneath: seen from below it is still a stone
}

/** An arrow slit: splayed jambs stepping in to a black gap, under a lintel and over a sill. */
function slit(K, x, y, z) {
  const { pen, level } = K, h = WALLS.stone.slit.height, w = 0.34, n = 0.07, p = 0.13;
  if (level > 1) return;
  pen.step(4);
  K.front('void', x - (level ? 0.11 : n), y, x + (level ? 0.11 : n), y + h, z + 0.025);
  if (level) { pen.block('dark', x, y - 0.16, z + 0.06, 0.6, 0.16, 0.14, { b: 0 }); return; }
  const O = [[x - w, y - 0.06, z + p], [x + w, y - 0.06, z + p], [x + w, y + h + 0.06, z + p], [x - w, y + h + 0.06, z + p]], I = [[x - n, y, z + 0.025], [x + n, y, z + 0.025], [x + n, y + h, z + 0.025], [x - n, y + h, z + 0.025]];
  K.quad('dark', O[0], O[1], I[1], I[0], { k: 1.05 }); K.quad('dark', O[1], O[2], I[2], I[1], { k: 0.7 }); K.quad('dark', O[2], O[3], I[3], I[2], { k: 0.45 }); K.quad('dark', O[3], O[0], I[0], I[3], { k: 0.8 });
  pen.block('stone', x, y + h + 0.05, z + 0.08, w * 2 + 0.16, 0.2, 0.17, { b: 0.03, k: 1.1 }).block('stone', x, y - 0.24, z + 0.09, w * 2 + 0.16, 0.19, 0.19, { b: 0.03 });
  for (const s of [-1, 1]) pen.block('stone', x + s * (w + 0.035), y - 0.06, z + 0.065, 0.09, h + 0.12, 0.13, { b: 0.02 });
}

/** A broken line down the face, wide at the top, with stones gone from along it. */
function crack(K, x, y, z, len) {
  const { pen, jit, level } = K; pen.step(7);
  let p = x; for (let i = 0, n = level ? 4 : 7; i < n; i++) {
    const q = p + (i % 2 ? -1 : 1) * (0.14 + Math.abs(jit(0.24))), a = y - (len * i) / n, b = y - (len * (i + 1)) / n, w = 0.14 * (1 - i / (n + 1));
    K.quad('void', [q - w * 0.6, b, z], [q + w * 0.6, b, z], [p + w, a, z], [p - w, a, z]); p = q;
    if (i % 3 !== 1) continue; // a stone gone: its hole, and the lit edge of the one under it
    const s = i % 2 ? 1 : -1; pen.block('void', q + s * 0.26, b, z - 0.005, 0.56, 0.42, 0.02, { b: 0 }).block('stone', q + s * 0.3, b - 0.12, z + 0.02, 0.6, 0.13, 0.12, { b: 0, rz: s * 0.08, k: 1.25 });
  }
}

function stoneWall(K, length, o) {
  const { pen, R, level, jit } = K, S = WALLS.stone, D = o.damage, x0 = -length / 2, x1 = length / 2, zf = S.thick / 2, gx = o.gx, P = S.plinth, deep = -WALLS.depth, ledge = S.walk - 0.15;
  // the breach: a ragged V, narrow at the ground and wide at the top, the same for every part at one height
  const jag = Array.from({ length: 40 }, () => [jit(0.45), jit(0.45)]);
  // a battered wall has a bite out of its top edge
  const bite = gx === undefined && D === 1 ? jit(length * 0.24) : null, BT = S.bite, torn = gx !== undefined || bite !== null;
  const phase = [R() * 7, R() * 7, R() * 7], soot = [], W8 = S.tone;
  const tone = (x, y) => { let k = W8.mid + W8.patch * Math.sin(x * 0.55 + phase[0]) * Math.sin(y * 0.8 + phase[1]) + W8.grain * Math.sin(x * 1.45 - y * 1.1 + phase[2]); for (const [sx, sy, r] of soot) k *= 1 - W8.soot * Math.max(0, 1 - Math.hypot(x - sx, (y - sy) * 0.8) / r); return k; };
  const cut = (y) => { if (bite !== null && y > BT.from) { const j = jag[Math.min(39, Math.floor(y / COURSE))], h = lerp(BT.half[0], BT.half[1], smooth(BT.from, S.height, y)); return [bite - h + j[0], bite + h + j[1]]; } if (gx === undefined) return null; const j = jag[Math.max(0, Math.min(39, Math.floor(Math.max(0, y) / COURSE)))], t = smooth(0, S.height, y), h = lerp(S.gap.foot, o.half, t); return [gx - h + j[0] * (y > 0.3), gx + h + j[1] * (y > 0.3)]; };
  const spans = (y, a = x0, b = x1) => { const c = cut(y); return c ? [[a, Math.min(b, c[0])], [Math.max(a, c[1]), b]].filter(([p, q]) => q - p > 0.12) : [[a, b]]; };
  const open = (x, y, more = 0) => { const c = cut(y); return c !== null && x > c[0] - more && x < c[1] + more; };
  // where the shot landed: scorched all round
  const holes = [];
  if (D) { if (bite !== null) soot.push([bite, BT.from + 0.4, 3.4]); for (const u of [0.36, 0.84]) { const x = x0 + u * length + jit(0.6), y = 2 + R() * 1.6; if (!open(x, y, 1.2) && Math.abs(x) < length / 2 - 0.9) { holes.push([x, y]); soot.push([x, y + 0.5, 2]); } } }
  /** the weathered front face: a grid fine enough for the soft patches to show */
  const skin = (a, b, y0, y1) => K.front('stone', a, y0, b, y1, zf, { nu: Math.max(1, Math.ceil((b - a) / [1.2, 3.4, 7][level])), nv: level ? 1 : Math.max(1, Math.round((y1 - y0) / 0.9)), vary: 0, tone: (x, y) => tone(x, y) * (y > ledge - 0.05 ? 0.8 : y < 1.5 ? 0.9 : 1) });

  // step 0: the splayed plinth, buried to the foundations
  pen.step(0);
  for (const [a, b] of spans(0.5)) {
    if (level > 1) { K.front('dark', a, deep, b, 0.2, zf + P.out); K.quad('dark', [a, 0.2, zf + P.out], [b, 0.2, zf + P.out], [b, P.top, zf + 0.02], [a, P.top, zf + 0.02]); K.back('dark', a, deep, b, P.top, -zf); if (!torn) K.top('dark', a, b, -zf, zf + 0.02, P.top - 0.02); continue; }
    K.top('dark', a, b, -zf - 0.04, zf + 0.04, P.top - 0.02); // so a half-built wall is solid
    K.along('dark', a, b, [[zf + P.out, deep], [zf + P.out, 0.24], [zf + 0.04, P.top], [zf - 0.1, P.top]], { ends: false });
    K.along('dark', a, b, [[-zf + 0.1, P.top], [-zf - 0.04, P.top], [-zf - 0.18, 0.24], [-zf - 0.18, deep]], { ends: false });
    for (const [x, s] of [[a, -1], [b, 1]]) { const c = [[zf + P.out, deep], [zf + P.out, 0.24], [zf + 0.04, P.top], [-zf - 0.04, P.top], [-zf - 0.18, 0.24], [-zf - 0.18, deep]].map(([z, y]) => [x, y, z]); for (const q of [[5, 0, 1, 4], [4, 1, 2, 3]]) { const v = q.map((i) => c[i]); K.quad('dark', ...(s > 0 ? [v[1], v[0], v[3], v[2]] : v)); } }
  }
  // steps 1 to 3: the body in courses; near a breach every course is its own so the edge is ragged
  const high = !torn ? [[1.44, 2.88], [2.88, 3.84], [3.84, 4.8], [4.8, ledge]] : Array.from({ length: [9, 4, 2][level] }, (_, i) => { const n = [9, 4, 2][level], h = (ledge - 1.44) / n; return [1.44 + i * h, 1.44 + (i + 1) * h]; });
  const stepOf = (i) => 1 + Math.min(2, Math.floor((i * 3) / high.length));
  high.forEach(([y0, y1], i) => {
    pen.step(stepOf(i));
    for (const [a, b] of spans((y0 + y1) / 2)) {
      skin(a, b, y0, y1); K.back('stone', a, y0, b, y1, -zf);
      for (const [x, s] of [[a, -1], [b, 1]]) K.quad(Math.abs(x) > length / 2 - 0.01 ? 'stone' : 'rubble', [x, y0, s * zf], [x, y0, -s * zf], [x, y1, -s * zf], [x, y1, s * zf]);
      if (level === 0 && torn) K.top('rubble', a, b, -zf, zf, y1 - 0.01, { k: 0.8 });
      else if (!(level > 1 && torn) && (i + 1 === high.length || !torn && stepOf(i + 1) !== stepOf(i))) K.top(i + 1 === high.length ? 'dark' : 'stone', a, b, -zf, zf, y1 - 0.01, { k: 0.8 }); // the step's top, hidden by the next course
    }
    // the broken ends show the rubble core
    const c = cut((y0 + y1) / 2); if (c && level < 2 && (level === 0 || i > 0) && (bite === null || level === 0 && y0 > BT.from - 0.3)) c.forEach((x, s) => { const into = s ? -1 : 1; if (x <= x0 + 0.3 || x >= x1 - 0.3) return; pen.block('rubble', x + into * jit(0.14), y0 + 0.03, jit(0.1), 0.45 + R() * 0.2, y1 - y0 - 0.04, S.thick - 0.3, { b: 0, ry: jit(0.2), vary: 0.2 }); });
  });
  // step 4: string course outside, corbel under the inner parapet, slits and buttresses
  pen.step(4);
  if (level < 2) for (const [a, b] of spans(S.string)) pen.block('dark', (a + b) / 2, S.string, zf + 0.06, b - a - 0.04, 0.26, 0.18, { b: 0.05, k: 1.04 });
  for (const [a, b] of spans(ledge)) if (level === 0) pen.block('dark', (a + b) / 2, ledge - 0.3, -zf - 0.07, b - a - 0.04, 0.28, 0.2, { b: 0.04, k: 0.8 });
  const B = S.buttress, nb = Math.floor(length / B.every), bx = Array.from({ length: nb }, (_, i) => x0 + ((i + 1) / (nb + 1)) * length).filter((x) => !open(x, 3, B.width));
  for (const x of bx) {
    const a = x - B.width / 2, b = x + B.width / 2, f = zf + B.out, t = zf + 0.14, y1 = 4.3;
    if (level > 1) continue;
    pen.step(1); K.front('stone', a, deep, b, 1.44, f);
    for (const [s, xx] of [[-1, a], [1, b]]) { const q = [[xx, deep, zf], [xx, deep, f], [xx, 1.44, f], [xx, 1.44, zf]]; K.quad('stone', ...(s > 0 ? [q[1], q[0], q[3], q[2]] : q), { k: 0.86 }); }
    pen.step(3); K.quad('stone', [a, 1.44, f], [b, 1.44, f], [b, y1, t], [a, y1, t]);
    for (const [s, xx] of [[-1, a], [1, b]]) { const q = [[xx, 1.44, zf], [xx, 1.44, f], [xx, y1, t], [xx, y1, zf]]; K.quad('stone', ...(s > 0 ? [q[1], q[0], q[3], q[2]] : q), { k: 0.86 }); }
    pen.step(4); K.quad('dark', [a, y1, t], [b, y1, t], [b, y1 + 0.42, zf], [a, y1 + 0.42, zf], { k: 1.15 });
  }
  const stops = [x0, ...bx, x1];
  // damp running down from under the string course, clear of the slits
  if (level < 2) for (let i = 0, n = Math.round(length / 4.5); i < n; i++) {
    const x = x0 + ((i + 0.2 + R() * 0.2) / n) * length, w = 0.16 + R() * 0.22, len = 1.3 + R() * 1.6, y1 = S.string - 0.02; if (open(x, y1, 0.8)) continue;
    K.quad('stone', [x - w * 0.35, y1 - len, zf + 0.022], [x + w * 0.35, y1 - len, zf + 0.022], [x + w, y1, zf + 0.022], [x - w, y1, zf + 0.022], { nu: 1, nv: 2, vary: 0, tone: (px, y) => tone(px, y) * (1 - W8.damp * smooth(y1 - len, y1, y)) });
  }
  for (let i = 0; i + 1 < stops.length; i++) { const x = (stops[i] + stops[i + 1]) / 2; if (stops[i + 1] - stops[i] > 2.4 && !open(x, S.slit.y, 0.7)) slit(K, x, S.slit.y, zf); }
  // step 5: the paved walk
  pen.step(5);
  for (const [a, b] of spans(S.walk)) {
    if (level > 1) { if (torn) K.top('dark', a, b, -zf, zf, ledge + 0.01); continue; } // far off the body's lid is the walk
    const n = level ? 1 : Math.max(1, Math.round((b - a) / 1.5));
    for (let i = 0; i < n; i++) pen.block('dark', a + ((i + 0.5) * (b - a)) / n, ledge, -0.02, (b - a) / n, 0.15 + (level ? 0 : jit(0.008)), S.thick - 0.01, { b: 0, vary: 0.24, k: 1.12 });
  }
  // step 6: parapets
  pen.step(6);
  const zp = zf + 0.05 - S.parapet.thick / 2, sill = S.walk + S.parapet.sill, zi = -zf - 0.17 + S.inner.thick / 2;
  for (const [a, b] of spans(S.walk + 0.3)) {
    if (level > 1) { K.front('stone', a, ledge, b, sill, zp + S.parapet.thick / 2); K.back('stone', a, S.walk, b, sill, zp - S.parapet.thick / 2); K.back('stone', a, ledge, b, S.walk + S.inner.height, -zf + 0.01); continue; }
    pen.block('stone', (a + b) / 2, ledge, zp, b - a - 0.02, sill - ledge, S.parapet.thick, { b: 0.04, k: [0.9, 1] }).block('stone', (a + b) / 2, ledge, zi, b - a - 0.02, S.inner.height + 0.15, S.inner.thick, { b: 0.035 });
  }
  // step 7: merlons with sloped caps, and the damage
  pen.step(7);
  const n = Math.max(1, Math.round(length / S.merlon.pitch)), pitch = length / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * pitch, roll = R(); if (open(x, S.walk, pitch * 0.4)) continue;
    if (D && roll < 0.34) { if (level < 2) K.spill('stone', x, zf + 1.1, 0.8, 0.8, 3, 0.34); continue; }
    merlon(K, x, sill, zp, pitch * S.merlon.part, S.parapet.thick + 0.06, D && roll < 0.5 ? 0.3 + R() * 0.4 : 0);
  }
  if (D && level < 2) {
    for (const [u, y] of [[0.2, 5.6], [0.66, 4.5]]) { const x = x0 + u * length + jit(0.6); if (!open(x, 3, 1.4)) crack(K, x, y + jit(0.3), zf + 0.03, 3.2 + R()); }
    // shell holes: shaded rubble where the facing came away, lumps lying in it, and the broken rim standing well out so the middle reads as sunk
    for (const [x, y] of holes) {
      pen.step(7).block('rubble', x, y - 0.2, zf + 0.012, 1.15, 0.9, 0.03, { b: 0, rz: jit(0.3), k: 0.42 }).block('rubble', x + 0.1, y - 0.3, zf + 0.022, 0.8, 1.2, 0.03, { b: 0, rz: 0.7, k: 0.36 });
      for (let i = 0; i < (level ? 2 : 5); i++) pen.block('rubble', x + jit(0.35), y - 0.15 + R() * 0.3, zf + 0.05, 0.3, 0.2, 0.1 + i * 0.012, { b: 0, rz: jit(1), k: 0.55 + R() * 0.25 });
      for (let i = 0, n = level ? 5 : 9; i < n; i++) { const a = (i / n) * 6.28 + jit(0.2), s = 0.3 + R() * 0.24; pen.block(i % 2 ? 'rubble' : 'stone', x + Math.cos(a) * 0.72, y + 0.2 + Math.sin(a) * 0.66 - s / 2, zf + 0.14 + i * 0.006, s * 1.5, s, 0.32, { b: 0, rz: a + jit(0.4), k: i % 2 ? 0.8 : 1.25 }); }
      for (let i = 0; i < (level ? 1 : 7); i++) pen.block('stone', x + jit(0.9), -0.05, zf + P.out + 0.2 + R() * 0.7, 0.35 + R() * 0.3, 0.24 + R() * 0.2, 0.32, { b: 0, ry: R() * 3, rz: jit(0.4), vary: 0.2 });
    }
    if (bite !== null) K.spill('stone', bite, zf + 1.2, 1.3, 0.8, level ? 3 : 14, 0.6);
  }
  if (D && level > 1) { pen.step(7); for (const u of [0.38, 0.84]) { const x = x0 + u * length; if (!open(x, 3, 1.2)) K.front('void', x - 0.6, 2.4, x + 0.5, 3.5, zf + 0.04); } }
  if (gx !== undefined) { // stones spilled both sides; the middle stays low enough to walk through
    pen.step(7);
    if (level > 1) for (const [x, z, s] of [[-0.8, 2, 0.9], [1.2, 2.6, 0.7], [0.3, -2.1, 0.9]]) pen.block('stone', gx + x, -0.1, z, s, s * 0.6, s, { b: 0, ry: x });
    else {
      for (const s of [-1, 1]) { K.spill('stone', gx, s * 2.1, 2.9, 1.6, level ? 4 : 30, level ? 1.05 : 0.62, { low: true }); K.spill('rubble', gx, s * 0.9, 1.8, 0.8, level ? 2 : 10, level ? 0.8 : 0.46, { low: true }); }
      for (const s of [-1, 1]) K.spill('stone', gx + s * (S.gap.foot + 0.3), 0, 0.5, 1.1, level ? 1 : 8, level ? 1 : 0.6, { pile: 0.8 });
      K.top('rubble', gx - S.gap.foot - 0.3, gx + S.gap.foot + 0.3, -zf - 0.5, zf + 0.7, 0.04, { k: 0.85 });
    }
  }
  return spread(x0, x1, 2.1).filter((x) => !open(x, S.walk, 0.6));
}

// ---------------------------------------------------------------- the wall

const PLACE = { stakes: -0.2, palisade: -0.82, stone: -0.12 }; // where soldiers stand, front to back

/** One stretch of wall, centred on x = 0, outside towards +z. o: { kind, length, rise, level, damage, seed } */
export function castleWall(THREE, { shapePen }, { kind = 'stone', length = 20, rise = 0, level = 0, damage = 0, seed = 1 } = {}) {
  const W = kindOf(kind), K = kit(shapePen, seed, level), o = { damage };
  if (damage > 1) {
    const room = length / 2, top = Math.min(kind === 'stone' ? WALLS.stone.gap.top : kind === 'palisade' ? 3 : 2.4, room * 0.8);
    o.gx = K.jit(Math.max(0, room - top - 2.5)); o.half = top;
  }
  let posts = [];
  if (kind === 'stakes') stakeRun(K, -length / 2 + 0.05, length / 2 - 0.05, o);
  else posts = (kind === 'palisade' ? palisadeWall : stoneWall)(K, length, o).map((x) => ({ x, y: W.walk, z: PLACE[kind] }));
  return finish(THREE, K.pen, { rise, length, posts });
}

// ---------------------------------------------------------------- corners

/** What covers the join of two walls. o.angle: how far the line turns here (radians, 2π / sides on a ring; negative for an inward corner). +z faces out along the middle. */
export function castleCorner(THREE, { shapePen }, { kind = 'stone', angle = Math.PI / 3, level = 0, damage = 0, seed = 1, plain = false } = {}) {
  const K = kit(shapePen, seed + 71, level), { pen, R, jit } = K, W = kindOf(kind), h = angle / 2, legs = [-1, 1].map((s) => [s * Math.cos(h), -Math.sin(h)]), D = damage;
  if (kind === 'stakes') {
    const z = W.z / Math.cos(h), posts = [[0, 0.18, 2.95], [-0.21, -0.13, 2.7], [0.22, -0.11, 2.55]]; // one chunky cluster where both rows end
    if (level < 2) { pen.step(0); K.paint('plaster', W.bank.earth, () => pen.drum('plaster', 0, -0.14, z, [[1.0, 0], [0.72, 0.34], [0.3, 0.46], [0, 0.48]], { seg: level ? 6 : 10 })); }
    posts.forEach(([x, dz, t], i) => {
      const top = D > 1 ? 0.7 + R() * 0.8 : t + jit(0.08);
      pen.step(level > 1 ? 0 : 1 + (i % 2));
      trunk(K, [x, -0.6, z + dz], [x * 1.12, top, z + dz * 1.12], 0.23, { seg: level > 1 ? 3 : level ? 5 : 9, broken: D > 1, tip: 0.6, k: D && i === 2 ? 0.34 : undefined });
      if (level < 2) for (const y of [0.85, W.rail.y + 0.45]) if (y < top - 0.3) { pen.step(3); lash(K, x, y, z + dz, 0.23, level ? 5 : 9); }
    });
    // one stake out along the middle fills the wedge between the two front rows
    if (D < 2) { pen.step(4); const F = W.front; trunk(K, [0, -0.1, z + 0.3], [0, F.height, z + 0.3 + F.out - F.foot], F.radius * 1.15, { seg: level > 1 ? 3 : level ? 4 : 6, tip: 0.46 }); }
    if (D > 1 && level < 2) { pen.step(5); trunk(K, [0.2, 0.2, 0.5], [1.4, 0.24, 1.3], 0.2, { seg: 6, broken: true }); }
    return finish(THREE, pen);
  }
  if (kind === 'palisade') {
    const C = W.corner, r = W.radius * 1.18, step = r * 1.7;
    // thick logs from the point out along both walls
    const at = [[0, 0]]; for (const [dx, dz] of legs) for (let d = step; d <= W.reach - r * 0.3; d += step) at.push([dx * d, dz * d]);
    at.push([0, -0.45]);
    at.forEach(([x, z], i) => {
      const t = D > 1 ? 1.2 + R() * 2.2 : (plain ? W.height : C.height) - (i === at.length - 1 ? 0.9 : 0) + jit(0.22) - (i ? 0.25 : 0), k = D && R() < 0.2 ? 0.42 : 1;
      if (level > 1) { pen.step(i ? 1 : 0); if (i < 3) pen.drum('wood', x, 0, z, [[r * 1.3, -0.3], [r * 1.15, t - 0.6], [0, t]], { seg: 4, a0: Math.PI / 4, a1: Math.PI * 2.25, k }); return; }
      log(K, [x, -WALLS.depth, z], [x, t, z], r, { seg: level ? 5 : 9, split: level ? 0 : 1.1, k, tip: 0.55, step0: i % 2, step1: 3, broken: D > 1 });
    });
    if (level < 2) for (const y of [1.3, 3.0]) pen.step(2).rod('hide', [0, y, 0], [0, y + 0.18, 0], r + 0.04, { seg: level ? 5 : 9, k: 0.7 });
    if (D < 2 && !plain) { // a small deck over the join, railed on its inner sides
      pen.step(4).block('planks', 0, C.deck - 0.16, -0.95, 1.5, 0.16, 1.4, { b: 0.03 });
      if (level < 2) {
        for (const x of [-0.68, 0.68]) pen.step(4).rod('wood', [x, -0.5, -1.55], [x, C.deck - 0.1, -1.55], 0.085, { seg: level ? 3 : 6, open: false });
        pen.step(4).rod('wood', [-0.65, 0.9, -1.55], [0.6, C.deck - 0.2, -1.55], 0.07, { seg: level ? 3 : 5, k: 0.75 });
        const in_ = W.radius + W.walkDepth - 0.08, py = C.deck + W.rail, post = [0, py, -in_ / Math.cos(h)];
        pen.step(5).rod('wood', [0, C.deck - 0.1, post[2]], [0, py + 0.12, post[2]], 0.095, { seg: level ? 3 : 6, open: false });
        legs.forEach(([dx, dz], i) => { const s = i ? 1 : -1; pen.rod('wood', post, [dx * W.reach - s * Math.sin(h) * in_, py, dz * W.reach - Math.cos(h) * in_], 0.07, { seg: level ? 3 : 6, open: false }); });
      }
    } else if (D > 1) K.spill('wood', 0, -0.8, 1.2, 1.2, level > 1 ? 4 : 10, 0.35);
    return finish(THREE, pen, { posts: D < 2 && !plain ? [{ x: 0, y: C.deck, z: -0.8 }] : [] });
  }
  // stone: an eight-sided pier
  // plain: a join beside a tower or gatehouse, flush with the wall top and nothing on it
  const P = W.pier, n = 8, r = P.radius, broken = D > 1, flush = W.walk + W.parapet.sill, top = broken ? 4.32 : plain ? flush - 0.2 : P.height;
  pen.step(0); K.band('dark', n, r + 0.46, -WALLS.depth, r + 0.46, 0.24); K.band('dark', n, r + 0.46, 0.24, r + 0.02, W.plinth.top, { k: 1.05 }); K.lid('dark', n, r + 0.02, W.plinth.top - 0.01);
  for (const [i, y0, y1] of [[1, 1.44, 2.88], [2, 2.88, 4.32], [3, 4.32, 5.76], [3, 5.76, top]]) if (y1 > y0 && y0 < top) { pen.step(i); K.band('stone', n, r, y0, r, y1, { k: y1 === top && !broken ? 0.82 : 1 }); K.lid('stone', n, r - 0.01, y1 - 0.01, { k: 0.8 }); }
  if (broken) {
    pen.step(3); K.lid('rubble', n, r - 0.02, top);
    for (let i = 0; i < (level > 1 ? 3 : n); i++) { const [x, , z] = K.ngon(n, r - 0.25, 0, i + 0.5); pen.block('stone', x, top - 0.1, z, 0.8, 0.4 + R() * 1.1, 0.5, { b: 0, ry: (i / n) * 6.283, vary: 0.15 }); }
    pen.step(7); K.spill('stone', 0, r + 1.1, 2.4, 1.3, level > 1 ? 3 : level ? 10 : 24, 0.55, { low: true });
  } else {
    pen.step(4); if (level < 2) K.band('dark', n, r + 0.07, W.string, r + 0.07, W.string + 0.26);
    const cap = plain ? 0.08 : 0.2, high = plain ? flush : P.top;
    K.band('dark', n, r, top, r + cap, top + 0.14, { k: 0.7 }); K.band('dark', n, r + cap, top + 0.14, r + cap, high); K.lid('dark', n, r + cap, high - 0.02);
    pen.step(5); K.lid('dark', n, r + cap, high, { k: 1.1 });
    for (let i = plain ? n : 0; i < n; i += 2) {
      const a = (i / n) * Math.PI * 2, rr = (r + 0.24) * Math.cos(Math.PI / n) - 0.2;
      pen.step(6 + (i % 4 ? 1 : 0)); if (D && R() < 0.3) continue;
      pen.at(Math.sin(a) * rr, 0, Math.cos(a) * rr, a, () => merlon(K, 0, P.top, 0, P.merlon, 0.44, D && R() < 0.3 ? 0.5 : 0));
    }
  }
  if (!broken) slit(K, 0, 3.4, r * Math.cos(Math.PI / n));
  if (D === 1 && level < 2) crack(K, 0.35, 6.3, r * Math.cos(Math.PI / n) + 0.025, 2.4);
  return finish(THREE, pen);
}

// ---------------------------------------------------------------- gates

/** { frame, leaves: [{ geometry, x, y, z, open }] }: a leaf's origin is its hinge; turn it about y from 0 (shut) to `open`. width: the whole piece along the wall. */
export function castleGate(THREE, { shapePen }, { kind = 'stone', width, level = 0, damage = 0, seed = 1 } = {}) {
  const W = kindOf(kind), G = W.gate, length = width ?? G.length, half = Math.min(G.opening, length - 0.6) / 2, K = kit(shapePen, seed + 37, level);
  const posts = ({ stakes: stakeFrame, palisade: palisadeFrame, stone: stoneFrame })[kind](K, length, half, damage);
  const frame = finish(THREE, K.pen, { posts });
  const hz = kind === 'stone' ? G.hinge : kind === 'palisade' ? -0.05 : -0.1;
  const leaves = [-1, 1].map((s) => {
    const L = kit(shapePen, seed + 113 + s, level);
    ({ stakes: stakeDoor, palisade: logDoor, stone: plankDoor })[kind](L, -s, half - 0.06, damage > 1 && s > 0 ? 2 : damage, half);
    return { geometry: finish(THREE, L.pen, { foot: false }), x: s * (half - 0.03), y: 0, z: hz, open: -s * G.open };
  });
  return { frame, leaves };
}

function stakeFrame(K, length, half, D) {
  const { pen, level, jit } = K, S = WALLS.stakes, P = S.post, r = P.radius, x = half + r, G = S.gate, z = -0.1, seg = level > 1 ? 4 : level ? 6 : 10;
  for (const s of [-1, 1]) {
    const broke = D > 1 && s > 0, top = broke ? 1.3 : P.height + P.tip;
    pen.step(level > 1 ? 0 : 1);
    trunk(K, [s * x, -1.0, z], [s * x, top, z], r, { seg, tip: P.tip, broken: broke, k: 0.8 });
    if (level > 1) continue;
    pen.step(2); trunk(K, [s * x, -0.3, z - 1.5], [s * x, broke ? 1.1 : 2.5, z - r * 0.6], 0.14, { seg: level ? 4 : 7, broken: true, k: 0.66 }); // braced from behind
    pen.step(3); for (const y of [0.5, 1.9]) if (y < top - 0.3) lash(K, s * x, y, z, r, seg);
  }
  const zl = z + r + 0.08, y = G.lintel, broken = D > 1;
  pen.step(level > 1 ? 1 : 4); // the lintel log lashed across; broken, it has come down on one side
  pen.rod('wood', [-x - 0.42, y, zl], broken ? [x * 0.55, 0.3, zl + 0.7] : [x + 0.42, y + jit(0.03), zl], 0.19, { seg: level > 1 ? 3 : level ? 5 : 8, k: 0.72, open: false });
  if (level < 2) { pen.step(5); for (const s of broken ? [-1] : [-1, 1]) { lash(K, s * x, y, z, r, seg); for (const d of [-0.34, 0.34]) K.paint('hide', S.rope, () => pen.rod('hide', [s * x + d - 0.07, y, zl], [s * x + d + 0.07, y, zl], 0.215, { seg: level ? 5 : 8 })); } }
  // a bright banner down each post
  pen.step(level > 1 ? 2 : 6);
  for (const s of broken ? [-1] : [-1, 1]) {
    const bx = s * (x + 0.04), zb = zl + 0.24;
    pen.block('flag', bx, 1.75 + (D ? 0.35 : 0), zb, 0.56, D ? 1.15 : 1.5, 0.04, { b: 0, rz: D ? s * 0.12 : 0 });
    if (level < 2) pen.rod('wood', [bx - 0.34, 3.29, zb], [bx + 0.34, 3.29, zb], 0.04, { seg: 4, k: 0.6 });
  }
  const from = x + r + 0.1; // short runs of stakes out to the ends of the piece
  if (length / 2 - from > 0.25) for (const [a, b] of [[-length / 2 + 0.05, -from], [from, length / 2 - 0.05]]) stakeRun(K, a, b, { damage: Math.min(1, D) });
  return [];
}
/** A leaf of close-set pointed logs, barred and braced. s: which way it runs from its hinge. */
function stakeDoor(K, s, w, D) {
  const { pen, level, jit, R } = K, S = WALLS.stakes, h = S.gate.height, x = (u) => s * u;
  if (level > 1) {
    pen.step(0).block('wood', x(w / 2), 0.1, 0, w, (D > 1 ? 0.5 : 1) * (h - 0.5), 0.16, { b: 0, k: 0.8 });
    if (D < 2) for (let i = 0; i < 3; i++) K.paint('plaster', S.pale, () => pen.step(1).drum('plaster', x((i + 0.5) * (w / 3)), h - 0.42, 0, [[w / 5, 0], [0, 0.44]], { seg: 3, sz: 0.55 }));
    return;
  }
  const n = level ? 5 : 8, p = w / n;
  for (let i = 0; i < n; i++) {
    const top = h + jit(0.1), lost = D > 1 ? R() < 0.6 : D === 1 && R() < 0.2;
    pen.step(i < n / 2 ? 0 : 1);
    trunk(K, [x((i + 0.5) * p), 0.06, 0], [x((i + 0.5) * p + jit(0.015)), lost ? top * (0.35 + R() * 0.45) : top, 0], p * 0.54, { seg: level ? 4 : 7, tip: 0.38, broken: lost, k: lerp(0.62, 1, R()) });
  }
  if (D > 1) return;
  pen.step(2); for (const y of [0.5, 1.9]) pen.rod('wood', [x(0.02), y, 0.17], [x(w - 0.02), y, 0.17], 0.085, { seg: level ? 4 : 6, k: 0.62, open: false });
  pen.step(3); pen.rod('wood', [x(0.1), 0.55, 0.18], [x(w - 0.1), 1.85, 0.18], 0.075, { seg: level ? 4 : 6, k: 0.62, open: false });
  if (!level) for (const y of [0.5, 1.9]) for (const u of [0.14, 0.5, 0.86]) K.paint('hide', S.rope, () => pen.block('hide', x(u * w), y - 0.1, 0.17, 0.1, 0.2, 0.22, { b: 0 }));
}

function palisadeFrame(K, length, half, D) {
  const { pen, R, level, jit } = K, P = WALLS.palisade, G = P.gate, r = 0.32, px = half + r, end = length / 2, deck = G.clear + 0.18, broken = D > 1;
  for (const s of [-1, 1]) {
    // two great posts at each side and plain logs out to the ends
    for (const z of [0, -0.95]) {
      const top = z ? deck - 0.1 : broken && s > 0 ? 2.4 : P.height + 1.0;
      if (level > 1) { pen.step(0).block('wood', s * px, -0.5, z, r * 1.7, top + 0.5, r * 1.7, { b: 0 }); continue; }
      log(K, [s * px, -WALLS.depth, z], [s * px, top, z], r, { seg: level ? 5 : 10, split: level ? 0 : 1.2, tip: z ? 0.1 : 0.6, step0: 0, step1: 2, broken: broken && s > 0 });
    }
    const from = px + r, n = Math.round((end - from) / P.pitch);
    for (let i = 0; i < n; i++) { const w = (end - from) / n, x = s * (from + (i + 0.5) * w), t = P.height + jit(P.uneven), lr = Math.min(P.radius, w * 0.56); if (level > 1) { pen.step(1).block('wood', x, -0.3, 0, w, t + 0.3 - i * 0.2, P.radius * 1.6, { b: 0 }); continue; } log(K, [x, -WALLS.depth, 0], [x, t, 0], lr, { seg: level ? 4 : 8, split: level ? 0 : 1.1, step0: 1, step1: 2, k: D && R() < 0.2 ? 0.45 : 1 }); }
    if (level < 2) for (const z of [0.16, -0.95]) pen.step(3).rod('wood', [s * px, G.clear - 0.95, z], [s * (px - 0.85), G.clear, z], 0.14, { seg: level ? 3 : 6, k: 1.15 });
  }
  // lintels, deck, and a low row of points in front of it
  pen.step(3); for (const z of [0.12, -0.95]) pen.block('wood', broken ? -px / 2 : 0, G.clear - 0.08, z, broken ? px : px * 2 + 0.5, 0.34, 0.4, { b: 0.05, k: 1.12 });
  pen.step(4);
  const rows = level ? 1 : 4, d = 1.3 / rows, dw = broken ? half : length - 1.2;
  for (let j = 0; j < rows; j++) pen.block('planks', broken ? -half / 2 - 0.5 : 0, deck, 0.1 - (j + 0.5) * d - (level ? 0 : 0.01), dw, 0.14, d - (level ? 0 : 0.03), { b: 0.03, vary: 0.18 });
  // two steps at each end, from the wall walk up onto the gate
  if (level < 2) for (const s of broken ? [-1] : [-1, 1]) for (let i = 0; i < 2; i++) { const top = P.walk + ((i + 1) * (deck + 0.14 - P.walk)) / 3; pen.block('planks', s * (end - 0.15 - i * 0.3), P.walk - 0.13, -0.78, 0.3, top - P.walk + 0.13, 1.15, { b: 0.02, k: i ? 1.1 : 0.85 }); }
  pen.step(5);
  for (const x of spread(-half - 0.05, broken ? -0.6 : half + 0.05, level > 1 ? 1.1 : 0.4)) {
    const t = 4.95 + jit(0.2); if (D === 1 && R() < 0.2) continue;
    if (level > 1) { pen.block('wood', x, deck - 0.3, 0.2, 0.55, t - deck, 0.2, { b: 0 }); continue; }
    pen.rod('wood', [x, G.clear + 0.05, 0.24], [x, t - 0.3, 0.24], 0.17, { seg: level ? 4 : 8, vary: 0.18, open: false }).rod('wood', [x, t - 0.3, 0.24], [x, t, 0.24], 0.165, { r1: 0.012, seg: level ? 4 : 8, k: 1.3 });
  }
  pen.step(6);
  if (level < 2) {
    const e = end - 0.62, x1 = broken ? -0.4 : e, seg = level ? 3 : 6;
    pen.block('planks', (x1 - e) / 2, deck + 0.14, -1.14, x1 + e, 0.66, 0.09, { b: 0.02, k: 0.9 }).block('wood', (x1 - e) / 2, deck + 0.8, -1.14, x1 + e + 0.08, 0.13, 0.17, { b: 0.03 });
    for (const x of spread(-e - 0.35, x1 + 0.35, 1.3)) pen.rod('wood', [x, deck, -1.2], [x, deck + 0.9, -1.2], 0.08, { seg });
    for (const s of broken ? [-1] : [-1, 1]) pen.rod('wood', [s * end, P.walk + P.rail, -1.3], [s * e, deck + 0.87, -1.14], 0.075, { seg });
    for (const s of [-1, 1]) if (!broken || s < 0) pen.block('flag', s * px, 2.1, r + 0.05, 0.42, 1.3, 0.03, { b: 0 }); }
  if (broken) { for (let i = 0; i < 4; i++) { const x = half * 0.5 + jit(1.4), z = (i % 2 ? 1 : -1) * (1 + R() * 1.4); if (level > 1) pen.block('wood', x, 0, z, 0.4, 0.3, 1.6, { b: 0, ry: jit(1) }); else log(K, [x - 0.8, 0.2, z], [x + 0.9, 0.22, z + jit(0.8)], 0.2, { seg: level ? 4 : 8 }); } return [{ x: -half * 0.6, y: deck + 0.14, z: -0.45 }]; }
  return spread(-half, half, 2).map((x) => ({ x, y: deck + 0.14, z: -0.45 }));
}
function logDoor(K, s, w, D) {
  const { pen, level, R, jit } = K, h = 3.4, x = (u) => s * u, seg = level ? 4 : 8;
  if (level > 1) { pen.step(1).block('wood', x(w / 2), 0.08, 0, w, D > 1 ? h * 0.5 : h, 0.24, { b: 0, k: 1.3 }).block('iron', x(w / 2), 0.9, 0.15, w, 0.12, 0.03, { b: 0 }); return; }
  const n = Math.round(w / 0.33), p = w / n;
  for (let i = 0; i < n; i++) { const top = h + jit(0.09) - (D > 1 && R() < 0.55 ? 1 + R() * 1.5 : 0); pen.step(i < n / 2 ? 0 : 1); pen.rod('wood', [x((i + 0.5) * p), 0.08, 0], [x((i + 0.5) * p), top, 0], p * 0.52, { seg, vary: 0.2, open: false, k: D && R() < 0.2 ? 0.55 : 1.35 }); }
  pen.step(2); for (const y of [0.55, 2.55]) pen.block('iron', x(w / 2), y, 0.19, w - 0.06, 0.2, 0.09, { b: 0.025 }).block('planks', x(w / 2), y, -0.19, w - 0.06, 0.24, 0.09, { b: 0.025 });
  pen.step(3); pen.block('planks', x(w / 2), 1.57, -0.2, Math.hypot(w - 0.2, 1.75), 0.2, 0.08, { b: 0.02, rz: s * Math.atan2(1.75, w - 0.2) });
  if (!level) for (const y of [0.63, 2.63]) for (let i = 0; i < n; i++) pen.block('iron', x((i + 0.5) * p), y, 0.255, 0.075, 0.075, 0.04, { b: 0 });
}

function stoneFrame(K, length, half, D) {
  const { pen, R, level, jit } = K, S = WALLS.stone, G = S.gate, end = length / 2, zf = G.depth / 2, ledge = S.walk - 0.15, deep = -WALLS.depth, spring = G.spring, N = [12, 8, 4][level], broken = D > 1;
  const arc = (i, rr = half) => { const a = Math.PI - (i / N) * Math.PI; return [Math.cos(a) * rr, spring + Math.sin(a) * rr]; };
  // the two piers either side of the way
  for (const s of [-1, 1]) {
    const w = end - half, cx = s * (half + w / 2), a = cx - w / 2, b = cx + w / 2, P = S.plinth;
    pen.step(0);
    K.front('dark', a, deep, b, 0.24, zf + P.out * 0.8); K.quad('dark', [a, 0.24, zf + P.out * 0.8], [b, 0.24, zf + P.out * 0.8], [b, P.top, zf + 0.03], [a, P.top, zf + 0.03]);
    K.back('dark', a, deep, b, 0.24, -zf - 0.18); K.quad('dark', [b, 0.24, -zf - 0.18], [a, 0.24, -zf - 0.18], [a, P.top, -zf - 0.03], [b, P.top, -zf - 0.03]);
    for (const [x, q] of [[a, -1], [b, 1]]) { const p = [[x, deep, -zf - 0.18], [x, deep, zf + P.out * 0.8], [x, 0.24, zf + P.out * 0.8], [x, 0.24, -zf - 0.18]]; if (q * s > 0) K.quad('dark', ...(q > 0 ? [p[1], p[0], p[3], p[2]] : p)); }
    for (const [i, y0, y1] of [[0, deep, 1.44], [1, 1.44, spring], [2, spring, 4.32], [3, 4.32, ledge]]) {
      pen.step(i);
      if (level > 1) { K.top('stone', a, b, -zf, zf, y1 - 0.01); K.front('stone', a, y0, b, y1, zf); K.back('stone', a, y0, b, y1, -zf); K.quad('stone', ...(s > 0 ? [[b, y0, zf], [b, y0, -zf], [b, y1, -zf], [b, y1, zf]] : [[a, y0, -zf], [a, y0, zf], [a, y1, zf], [a, y1, -zf]])); K.quad('dark', ...(s > 0 ? [[a, y0, -zf], [a, y0, zf], [a, y1, zf], [a, y1, -zf]] : [[b, y0, zf], [b, y0, -zf], [b, y1, -zf], [b, y1, zf]]), { k: 0.55 }); }
      else pen.block('stone', cx, y0, 0, w, y1 - y0, G.depth, { b: 0, k: i === 3 ? [1, 0.74] : 1 });
      // the lining of the way, darker than the face
      if (level < 2 && y0 < spring) { const x = s * (half - 0.02), yy0 = Math.max(0, y0), q = [[x, yy0, -zf + 0.02], [x, yy0, zf - 0.02], [x, y1, zf - 0.02], [x, y1, -zf + 0.02]]; K.quad('dark', ...(s < 0 ? [q[1], q[0], q[3], q[2]] : q), { k: 0.55 }); }
    }
  }
  // the arch: spandrels, the dark vault and a ring of voussoirs on each face
  for (let i = 0; i < N; i++) {
    const [x0, y0] = arc(i), [x1, y1] = arc(i + 1);
    pen.step(3);
    K.top('stone', x0, x1, -zf, zf, ledge - 0.01, { k: 0.8 });
    K.quad('stone', [x0, y0, zf], [x1, y1, zf], [x1, ledge, zf], [x0, ledge, zf]); K.quad('stone', [x1, y1, -zf], [x0, y0, -zf], [x0, ledge, -zf], [x1, ledge, -zf]);
    K.quad('dark', [x0, y0, zf], [x0, y0, -zf], [x1, y1, -zf], [x1, y1, zf], { k: 0.6 });
  }
  if (level < 2) {
    const nv = level ? 7 : 11, rr = half + 0.22;
    for (let i = 0; i < nv; i++) {
      const a = Math.PI - ((i + 0.5) / nv) * Math.PI, key = i === (nv - 1) / 2, h = key ? 0.62 : 0.46, x = Math.cos(a) * rr, y = spring + Math.sin(a) * rr;
      pen.step(4); for (const z of [zf + 0.04, -zf - 0.04]) pen.block(i % 2 ? 'stone' : 'dark', x, y - h / 2, z, (Math.PI * rr) / nv - 0.035, h, key ? 0.26 : 0.18, { b: 0.035, rz: a - Math.PI / 2, k: i % 2 ? 1.08 : 1.15 });
    }
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { pen.step(j < 2 ? 1 : 2); const w = j % 2 ? 0.42 : 0.62; pen.block('dark', s * (half + w / 2 - 0.015), 0.04 + j * (spring / 4), zf + 0.035, w, spring / 4 - 0.04, 0.16, { b: 0.035, k: 1.15 }); }
    // cobbles through the way
    pen.step(0).block('rubble', 0, -0.2, 0, half * 2 - 0.08, 0.23, G.depth + 0.7, { b: 0, k: 0.8 });
  }
  // string course, banners, slits, walk and battlements
  pen.step(5);
  if (level < 2) {
    pen.block('dark', 0, 5.1, zf + 0.06, length - 0.04, 0.26, 0.18, { b: 0.05 }).block('dark', 0, ledge - 0.3, -zf - 0.07, length - 0.04, 0.28, 0.2, { b: 0.04, k: 0.8 });
    for (const s of [-1, 1]) {
      const x = s * (half + (end - half) * 0.62);
      pen.step(5).block('iron', x, 4.55, zf + 0.08, 0.95, 0.07, 0.19, { b: 0 }).block('flag', x, 2.75 + (D ? 0.4 : 0), zf + 0.14, 0.72, D ? 1.4 : 1.8, 0.035, { b: 0, rz: D ? 0.12 * s : 0 });
      slit(K, x, 1.55, zf);
    }
  }
  pen.step(5); if (level > 1) K.top('dark', -end, end, -zf, zf, ledge + 0.01); else pen.block('dark', 0, ledge, -0.02, length, 0.15, G.depth - 0.01, { b: 0, k: 1.12 });
  const zp = zf + 0.05 - S.parapet.thick / 2, sill = S.walk + S.parapet.sill, zi = -zf - 0.17 + S.inner.thick / 2;
  pen.step(6);
  if (level > 1) { K.front('stone', -end, ledge, end, sill, zf + 0.05); K.back('stone', -end, S.walk, end, sill, zf - 0.4); K.top('stone', -end, end, zf - 0.4, zf + 0.05, sill); K.back('stone', -end, ledge, end, S.walk + S.inner.height, -zf + 0.01); }
  else pen.block('stone', 0, ledge, zp, length - 0.02, sill - ledge, S.parapet.thick, { b: 0.04 }).block('stone', 0, ledge, zi, length - 0.02, S.inner.height + 0.15, S.inner.thick, { b: 0.035 });
  pen.step(7);
  const n = Math.round(length / 1.5), pitch = length / n;
  for (let i = 0; i < n; i++) { const x = -end + (i + 0.5) * pitch, roll = R(); if (D && roll < (broken ? 0.55 : 0.2)) continue; merlon(K, x, sill, zp, pitch * S.merlon.part, S.parapet.thick + 0.06, D && roll < 0.7 ? 0.35 : 0); }
  if (D) {
    if (level < 2) crack(K, -half - 0.5 + jit(0.2), 4.5, zf + 0.025, 2.8);
    else K.front('void', -half - 0.9, 2.6, -half - 0.2, 3.8, zf + 0.04);
    for (const s of [-1, 1]) K.spill('stone', s * (half + 1.2), zf + 1, 0.9, 0.8, level > 1 ? 2 : broken ? 10 : 4, broken ? 0.55 : 0.35);
  }
  return spread(-end, end, 2.1).map((x) => ({ x, y: S.walk, z: -0.15 }));
}
function plankDoor(K, s, w, D, half) {
  const { pen, level, R } = K, G = WALLS.stone.gate, n = [5, 4, 2][level], p = w / n;
  // hinge at x = 0, the leaf running towards s; its top follows the arch, whose middle is `half - 0.03` from the hinge
  const top = (u) => G.spring + Math.sqrt(Math.max(0, half * half - (half - 0.03 - u) ** 2)) - 0.07;
  for (let i = 0; i < n; i++) {
    const a = i * p + (level < 2 ? 0.012 : 0), b = (i + 1) * p - (level < 2 ? 0.012 : 0), lost = D > 1 && R() < 0.5 ? 0.3 + R() * 0.5 : 1, ya = top(a) * lost, yb = top(b) * lost * (lost < 1 ? 0.8 : 1), k = D && R() < 0.25 ? 0.4 : 0.9 + R() * 0.15;
    const x0 = s > 0 ? a : -b, x1 = s > 0 ? b : -a, y0 = s > 0 ? ya : yb, y1 = s > 0 ? yb : ya, z = 0.07;
    pen.step(Math.floor((i * 3) / n));
    K.quad('wood', [x0, 0.06, z], [x1, 0.06, z], [x1, y1, z], [x0, y0, z], { k, vary: 0.12 }); K.quad('wood', [x1, 0.06, -z], [x0, 0.06, -z], [x0, y0, -z], [x1, y1, -z], { k });
    K.quad('wood', [x0, y0, z], [x1, y1, z], [x1, y1, -z], [x0, y0, -z], { k: k * 0.7 });
    if (level < 2) { K.quad('wood', [x0, 0.06, -z], [x0, 0.06, z], [x0, y0, z], [x0, y0, -z], { k: k * 0.5 }); K.quad('wood', [x1, 0.06, z], [x1, 0.06, -z], [x1, y1, -z], [x1, y1, z], { k: k * 0.5 }); }
  }
  for (const y of level > 1 ? [1.2] : [0.45, 1.55, 2.6]) {
    pen.step(3).block('iron', s * w / 2, y, 0, w - 0.08, 0.14, 0.2, { b: 0.01 });
    if (!level) for (let i = 0; i < n; i++) for (const u of [0.3, 0.7]) pen.block('iron', s * (i + u) * p, y + 0.035, 0.11, 0.07, 0.07, 0.04, { b: 0 });
  }
}
