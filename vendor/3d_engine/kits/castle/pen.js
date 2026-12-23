// The castle's pen: the engine's shapePen (chamfered boards, turned shapes, rods, sheets) plus what masonry needs: stone courses that line up from block to block, round towers whose
// courses meet, three levels of detail, a build order, and everything in ONE geometry for the one castle material (surfaces.js).
//
//   const pen = castlePen(shapePen, { seed: 3, level: 0 });
//   pen.step(0); pen.block('dark', 0, -1, 0, 4, 1.4, 1.8);                     // slot, x, BOTTOM y, z, width, height, depth
//   pen.step(1); pen.block('stone', 0, 0.4, 0, 4, 5, 1.6, { k: [0.8, 1] });    // darker at the foot
//   const geo = pen.geometry(THREE);   builtTo(geo, 0.5);                      // half built: only the first half of the order is drawn
import { CASTLE } from './config.js';

const SLOTS = Object.keys(CASTLE.slots);
// shapePen's board: its six faces' axes, four corners each (shape_pen.js)
const FACES = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];

export function castlePen(shapePen, { seed = 1, level = 0 } = {}) {
  const pen = shapePen(seed), L = CASTLE.levels[level], marks = []; let step = 0;
  const tileOf = (slot) => { const s = CASTLE.slots[slot]; if (!s) throw new Error(`castle kit: no slot '${slot}'`); return s.tile; };
  const count = (s) => (pen.S[s]?.p.length ?? 0) / 3, tris = (s) => pen.S[s]?.i.length ?? 0;
  const tint = (o) => { const v = o.vary ?? 0.06, k = 1 - v + pen.R() * v; return [k, k, k]; };
  /** run a shapePen call, note its triangles' step, then fix its vertices */
  const draw = (slot, fn, fix) => { const v0 = count(slot), i0 = tris(slot); fn(); fix?.(pen.S[slot], v0, count(slot)); marks.push([step, slot, i0, tris(slot)]); return self; };
  const shade = (G, v, k) => { G.c[v * 3] *= k; G.c[v * 3 + 1] *= k; G.c[v * 3 + 2] *= k; };
  const self = {
    R: pen.R, pick: pen.pick, level, /** close enough for small things */ near: level === 0, /** not the far level */ mid: level < 2, round: L.round,
    /** Everything drawn after this belongs to build step n (0 first). */
    step(n) { step = n; return self; },
    at(x, y, z, heading, fn) { pen.at(x, z, heading, () => fn(self), y); return self; },
    turn(x, y, z, rx, ry, rz, fn) { pen.turn(x, y, z, rx, ry, rz, () => fn(self)); return self; },
    /** A block standing on y. o: { b: bevel, rx, ry, rz, k: shade or [foot, top], vary, grain: true keeps shapePen's own wood mapping, long } */
    block(slot, x, y, z, w, h, d, o = {}) {
      const H = [w / 2, h / 2, d / 2], b = L.bevel ? Math.min(o.b ?? 0.04, H[0] * 0.7, H[1] * 0.7, H[2] * 0.7) : 0, C = [x, y + h / 2, z], k = o.k ?? 1, T = tileOf(slot), grain = o.grain ?? (slot === 'wood');
      return draw(slot, () => pen.board(slot, tint(o), x, C[1], z, w, h, d, { b, rx: o.rx, ry: o.ry, rz: o.rz, long: o.long }), (G, v0) => {
        FACES.forEach(([a, p, q], f) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
          const v = v0 + f * 4 + j * 2 + i, P = [0, 0, 0]; P[p] = (i * 2 - 1) * H[p]; P[q] = (j * 2 - 1) * H[q];
          if (grain) { G.u[v * 2] /= T; G.u[v * 2 + 1] /= T; } else { const m = a === 0 ? 2 : 0, n = a === 1 ? 2 : 1; G.u[v * 2] = (P[m] + C[m]) / T; G.u[v * 2 + 1] = (P[n] + C[n]) / T; }
          const up = a === 1 ? (f === 2 ? 1 : 0) : P[1] > 0 ? 1 : 0; shade(G, v, Array.isArray(k) ? k[up] : k);
        } });
      });
    },
    /** A round shape standing on y: prof [[radius, height], ...] from the bottom up. The courses meet all the way round. o: { seg, k: shade or one per profile point, a0, a1, sx, sz, rx, ry, rz } */
    drum(slot, x, y, z, prof, o = {}) {
      const seg = o.seg ?? L.round, T = tileOf(slot), a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, wide = Math.max(...prof.map((q) => q[0])), around = Math.max(1, Math.round(wide * (a1 - a0) / T)), k = o.k ?? 1;
      return draw(slot, () => pen.turned(slot, tint(o), x, y, z, prof, { ...o, k: 1, seg, a0, a1 }), (G, v0) => {
        let v = v0, run = 0; for (let i = 0; i < prof.length - 1; i++) { const len = Math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]); for (let e = 0; e < 2; e++) for (let q = 0; q <= seg; q++, v++) { G.u[v * 2] = (q / seg) * around; G.u[v * 2 + 1] = (y + prof[0][1] + run + e * len) / T; shade(G, v, Array.isArray(k) ? k[i + e] : k); } run += len; }
      });
    },
    /** A round bar from a to b. o: { r1: radius at b, seg, open } */
    rod(slot, a, b, r, o = {}) { const T = tileOf(slot); return draw(slot, () => pen.rod(slot, tint(o), a, b, r, { ...o, seg: o.seg ?? (level ? 5 : 8) }), (G, v0, v1) => { for (let v = v0; v < v1; v++) { G.u[v * 2] /= T; G.u[v * 2 + 1] /= T; } }); },
    /** A sheet from a function (u, v) -> [x, y, z], both sides. o: { nu, nv, w, h: its size in metres for the picture, one } */
    sheet(slot, f, o = {}) { const T = tileOf(slot); return draw(slot, () => pen.sheet(slot, tint(o), f, { ...o, nu: level > 1 ? Math.min(3, o.nu ?? 8) : o.nu ?? 8, nv: level > 1 ? 1 : o.nv ?? 3, rect: [0, 0, (o.w ?? 1) / T, (o.h ?? 1) / T] })); },
    get triangles() { return marks.reduce((t, m) => t + (m[3] - m[2]) / 3, 0); },
    /** One geometry: position, normal, uv, paint (shade + slot), triangles in build order. userData.steps: how many indices are drawn after each step. */
    geometry(THREE) {
      const used = SLOTS.filter((s) => pen.S[s]), first = {}; let nv = 0; for (const s of used) { first[s] = nv; nv += count(s); }
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), C = new Uint8Array(nv * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
      for (const s of used) { const G = pen.S[s], o = first[s], id = SLOTS.indexOf(s), n = count(s); P.set(G.p, o * 3); U.set(G.u, o * 2); for (let i = 0; i < n; i++) { for (let q = 0; q < 3; q++) { N[(o + i) * 4 + q] = Math.round(G.n[i * 3 + q] * 127); C[(o + i) * 4 + q] = byte(G.c[i * 3 + q]); } C[(o + i) * 4 + 3] = id; } }
      const I = [], steps = [], area = (a, b, c) => { a *= 3; b *= 3; c *= 3; const x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2]; return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u); };
      const order = marks.map((m, i) => [m, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]); let last = null;
      for (const [[n, s, i0, i1]] of order) { if (last !== null && n !== last) steps.push(I.length); last = n; const o = first[s], G = pen.S[s].i; for (let i = i0; i < i1; i += 3) { const a = G[i] + o, b = G[i + 1] + o, c = G[i + 2] + o; if (area(a, b, c) > 1e-7) I.push(a, b, c); } } // (an unbevelled board's edges have no area: dropped)
      steps.push(I.length);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('paint', new THREE.BufferAttribute(C, 4, true));
      g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); g.userData.steps = steps; g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    },
  };
  return self;
}
/** Draw only what is built: done 0..1, whole steps at a time. Allocates nothing. */
export function builtTo(geo, done) { const S = geo.userData.steps, n = S.length, k = done >= 1 ? n : Math.floor(done * n + 1e-6); geo.setDrawRange(0, k <= 0 ? 0 : S[k - 1]); return geo; }
