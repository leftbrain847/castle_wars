// Castle towers (wooden watchtower, round stone tower, square stone tower) and the parts the gatehouse and keep share: openings with depth, cone and hipped roofs,
// banners. Everything is drawn with castlePen into one geometry. Metres, ground at y 0, front +z.
//
//   const geo = castleTower(THREE, { shapePen }, { kind: 'round', level: 1, damage: 0, seed: 3 });
//   geo.userData.posts  -> [{ x, y, z, ry }] where archers stand;  geo.userData.marks.flag -> [x, y, z]
import { castlePen } from './pen.js';
import { CASTLE } from './config.js';

export const TOWERS = {
  round: { r: 2.8, h: 11, foot: -1.5, plinth: 1.4, flare: 1.16, batter: 0.95, parapet: 1.18, merlons: 12, corbels: 16, drum: 0.76, drumH: 2.6, eave: 1.34, cone: 1.75, slits: [[0.32, 1.95], [0.32, 0.5], [0.32, -1], [0.6, 1.2], [0.6, 2.7], [0.6, -0.35]] },
  watch: { h: 8.9, deck: 4.2, leg: 0.3, brace: 0.14, base: 1.5, top: 1.25, rail: 1.1, eave: 3.2, roof: 1.5 },
  square: { w: 5.4, h: 11, foot: -1.5, roof: 3.6, merlons: 3, course: 1.2 },
  opening: { reveal: 0.2 },
  patch: 0.17, mid: 0.93, // how far stone varies in tone from patch to patch, and about what middle (above 1 clips)
  // a broken tower is cut between these parts of its height, sloping from one side to the other
  shear: { lo: 0.52, hi: 0.86, thick: 0.8, stones: 16 },
};
const TAU = Math.PI * 2;

/** A frame on a round wall: local +z points out, x runs along the wall, y 0 at height y. */
export const onWall = (pen, cx, cz, a, y, r, fn) => pen.at(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, Math.PI / 2 - a, fn);
/** The angle of the middle of a flat of a round wall nearest a, and how far out that flat is (so things sit on the faces, not inside them). */
export const flat = (pen, a, r, seg = pen.round) => { const d = TAU / seg, q = (Math.floor(a / d) + 0.5) * d; return [q, r * Math.cos(d / 2)]; };

/** A window, slit or doorway in a wall whose face is at local z 0, its sill at y 0: a dark inside set back behind a proud stone surround. o: { arch, sill, trim: slot, mullion } */
export function opening(pen, w, h, o = {}) {
  const t = o.t ?? Math.max(0.14, w * 0.18), trim = o.trim ?? 'plaster', p = o.reveal ?? TOWERS.opening.reveal, k = 0.86, rise = o.arch ? w * 0.42 : 0, edge = (b) => (o.plain ? 0 : b); // plain: a wall with many windows
  pen.block('void', 0, 0, -0.1, w, h, 0.24, { b: 0 });
  if (o.arch && pen.mid) pen.block('void', 0, h - w * 0.354, -0.1, w * 0.707, w * 0.707, 0.22, { b: 0, rz: Math.PI / 4 });
  if (!pen.mid) return;
  if (pen.near) for (const s of [-1, 1]) pen.block(trim, s * (w + t) / 2, 0, p / 2 - 0.08, t, h, p + 0.16, { k, b: 0 });
  if (o.arch) for (const s of [-1, 1]) pen.block(trim, s * (w + t) * 0.27, h + rise / 2 - t / 3, p / 2 - 0.08, w * 0.72 + t, t, p + 0.18 + s * 0.012, { k, rz: -s * 0.68, b: edge(0.03) });
  else pen.block(trim, 0, h, p / 2 - 0.08, w + t * 2.6, t * 1.1, p + 0.2, { k, b: edge(0.04) });
  if (o.sill !== false) pen.block(trim, 0, -t * 0.9, p / 2 - 0.02, w + t * 2.8, t * 0.9, p + 0.2, { k: 0.8, b: edge(0.04) });
  if (o.mullion && pen.near) pen.block(trim, 0, 0, 0.03, 0.1, h + rise * 0.6, 0.1, { k, b: 0 }).block(trim, 0, h * 0.58, 0.035, w, 0.09, 0.09, { k, b: 0 });
}

/** Loose stones lying about a spot. */
export function rubbleAt(pen, x, y, z, spread, n, size = 0.55) {
  for (let i = 0; i < n; i++) { const a = pen.R() * TAU, q = Math.sqrt(pen.R()) * spread, s = size * (0.5 + pen.R()), lift = (1 - q / spread) * size * 1.6 * pen.R();
    pen.block(pen.R() < 0.55 ? 'stone' : 'rubble', x + Math.cos(a) * q, y - s * 0.2 + lift, z + Math.sin(a) * q, s * 1.3, s * 0.7, s, { ry: pen.R() * 3, rx: (pen.R() - 0.5) * 0.7, rz: (pen.R() - 0.5) * 0.7, b: pen.near ? 0.08 : 0, k: 0.7 + pen.R() * 0.25 }); }
}

/** A shell hole on a round wall: dark inside, a broken rim of stones, cracks running from it. */
export function shellHole(pen, cx, cz, a, y, r, size = 1) {
  const [q, rf] = flat(pen, a, r);
  onWall(pen, cx, cz, q, y, rf, () => {
    const slot = pen.mid ? 'rubble' : 'void', k = pen.mid ? 0.4 : 1; // near enough to see into: shaded rubble, not a black patch
    pen.block(slot, 0, -0.5 * size, -0.04, 1.05 * size, size, 0.2, { b: 0, k }).block(slot, 0.08, -0.56 * size, -0.05, 0.8 * size, 1.12 * size, 0.2, { b: 0, rz: 0.6, k: k * 0.85 });
    if (pen.near) for (let i = 0; i < 2; i++) pen.block('rubble', (i - 0.5) * 0.4 * size, (i ? 0.02 : -0.28) * size, 0.07 + i * 0.02, 0.3 * size, 0.2 * size, 0.12, { rz: pen.R() - 0.5, b: 0, k: 0.65 });
    if (pen.mid) for (let i = 0, n = pen.near ? 9 : 4; i < n; i++) { const t = i / n * TAU + pen.R() * 0.4, s = (0.24 + pen.R() * 0.22) * size; pen.block('rubble', Math.cos(t) * 0.68 * size, Math.sin(t) * 0.64 * size - s / 2, 0.1 + i * 0.004, s * 1.5, s, 0.34, { rz: t + pen.R(), b: 0, k: 0.8 + pen.R() * 0.3 }); }
  });
  if (pen.near) cracks(pen, cx, cz, a, y + 0.6 * size, r, 4);
  cracks(pen, cx, cz, a - 0.5 / r, y - 0.7 * size, r, -3);
}
/** A zigzag crack climbing (n > 0) or falling (n < 0) a round wall. */
export function cracks(pen, cx, cz, a, y, r, n) {
  if (!pen.mid) return; const dir = Math.sign(n); let s = 0, h = 0;
  for (let i = 0; i < (pen.near ? Math.abs(n) : Math.ceil(Math.abs(n) / 2)); i++) { const dx = (i % 2 ? -0.28 : 0.34) * (0.6 + pen.R()), dy = dir * (0.45 + pen.R() * 0.25), len = Math.hypot(dx, dy), [q, rf] = flat(pen, a - (s + dx / 2) / r, r);
    onWall(pen, cx, cz, q, y + h + dy / 2, rf, () => pen.block('void', 0, -len / 2, 0.005 + i * 0.001, 0.13 - i * 0.015, len + 0.06, 0.05, { rz: -Math.atan2(dx, dy) * dir * dir, b: 0 })); s += dx; h += dy; }
}

/** A steep cone roof with a flared eave, standing with its eave at y. o: { hole: angle of a shell hole, seg, rings: false for a plain far cone } */
export function coneRoof(pen, x, y, z, r, h, o = {}) {
  const seg = o.seg ?? pen.round;
  if (pen.level > 1) { pen.drum('roof', x, y, z, [[r, 0], [0.04, h]], { seg }); return; }
  pen.drum('wood', x, y, z, [[r * 0.6, 0.12], [r, 0]], { seg, k: 0.7 });
  const prof = pen.near ? [[r, 0], [r * 0.82, h * 0.1], [r * 0.56, h * 0.34], [r * 0.3, h * 0.64], [0.05, h]] : [[r, 0], [r * 0.78, h * 0.13], [r * 0.4, h * 0.5], [0.05, h]];
  const lip = [[r, -0.001], [r * 1.015, 0.1], [r * 0.82, h * 0.1]]; // the eave has a thickness
  if (o.hole == null) { pen.drum('roof', x, y, z, [lip[0], lip[1]], { seg }).drum('roof', x, y, z, [lip[1], ...prof.slice(1)], { seg, k: pen.near ? [0.82, 0.92, 1, 1, 1.08] : [0.82, 0.92, 1, 1.08] }); return; }
  const a = o.hole, gap = 0.55;
  pen.drum('roof', x, y, z, pen.near ? lip : [lip[0], lip[2]], { seg }).drum('roof', x, y, z, prof.slice(pen.near ? 3 : 2), { seg });
  pen.drum('roof', x, y, z, prof.slice(1, pen.near ? 4 : 3), { seg: Math.max(6, seg - 3), a0: a + gap, a1: a + TAU - gap });
  pen.drum('void', x, y, z, [[r * 0.6, h * 0.1], [r * 0.22, h * 0.64]], { seg });
  for (let i = pen.near ? -1 : 0; i <= (pen.near ? 1 : 0); i++) { const t = a + i * gap * 0.55, p = (q, rr) => [x + Math.cos(t) * rr, y + q, z + Math.sin(t) * rr]; pen.rod('wood', p(h * 0.08, r * 0.84), p(h * 0.37, r * 0.55), 0.09, { seg: 4 }).rod('wood', p(h * 0.37, r * 0.55), p(h * 0.66, r * 0.3), 0.08, { seg: 4 }); }
  if (pen.near) for (const q of [0.22, 0.48]) { const rr = r * (q < 0.34 ? 0.7 : 0.42); pen.rod('wood', [x + Math.cos(a - gap) * rr, y + h * q, z + Math.sin(a - gap) * rr], [x + Math.cos(a + gap) * rr, y + h * q, z + Math.sin(a + gap) * rr], 0.06, { seg: 4 }); }
}
/** The iron spike and ball at a roof's tip. -> where a flag goes */
export function finial(pen, x, y, z, s = 1) {
  if (pen.mid) pen.rod('iron', [x, y - 0.35, z], [x, y + 0.9 * s, z], 0.06, { seg: 4 }).drum('iron', x, y - 0.1, z, [[0.06, 0], [0.2 * s, 0.14 * s], [0.06, 0.3 * s]], { seg: pen.near ? 8 : 5 });
  return [x, y + 0.9 * s, z];
}

/** A hipped roof over w x d, eaves at y. */
export function hipRoof(pen, x, y, z, w, d, h, o = {}) {
  const wide = w >= d, L = wide ? w : d, S = wide ? d : w, rl = Math.max(0.04, (L - S) / 2);
  pen.at(x, y, z, wide ? 0 : Math.PI / 2, () => {
    if (pen.mid) pen.block('wood', 0, -0.16, 0, L, 0.16, S, { k: 0.65, b: 0.03 });
    for (let f = 0; f < 4; f++) { const end = f % 2, a = (end ? S : L) / 2, b = (end ? L : S) / 2, ta = end ? 0.04 : rl, tb = end ? rl : 0.02;
      if (o.skip === f) continue;
      pen.at(0, 0, 0, f * Math.PI / 2, () => pen.sheet('roof', (u, v) => [(u * 2 - 1) * (a + (ta - a) * v), v * h, b + (tb - b) * v], { nu: 1, nv: 1, one: true, w: a * 2, h: Math.hypot(h, b - tb), vary: 0.02 })); }
    if (pen.mid) pen.rod('iron', [-rl - 0.1, h, 0], [rl + 0.1, h, 0], 0.1, { seg: 4 });
  });
}

/** A flat top on an open drum, so no build step shows a hollow shell; whatever goes on next hides it. */
export const cap = (pen, x, y, z, r, seg = pen.round, slot = 'rubble') => (pen.mid ? pen.drum(slot, x, y, z, [[r, 0], [0, 0]], { seg: Math.min(seg, pen.near ? 14 : 10), k: 0.8 })
  : [1, -1].reduce((_, s) => pen.sheet(slot, (u, v) => [x + (2 * u - 1) * (1 - 0.5 * v) * r * s, y, z - 0.866 * v * r * s], { nu: 1, nv: 1, one: true, w: r * 2, h: r }), null)); // far off, a hexagon in two halves

/** One round stone tower at (x, z). Shared by castleTower, the gatehouse and the keep. o: { r, h, roof, damage, slits, merlons, corbels, front: the angle the damage faces } -> { posts, flag } */
export function roundTower(pen, x, z, o = {}) {
  if (!pen.mid && o.few) { const full = pen; pen = { ...full, drum: (s, px, py, pz, prof, d) => full.drum(s, px, py, pz, prof, { seg: 8, ...d }) }; } // a keep's four towers, far off: fewer sides pays for their lids
  const C = TOWERS.round, r = o.r ?? C.r, h = o.h ?? C.h, damage = o.damage ?? 0, front = o.front ?? Math.PI / 2, foot = o.foot ?? C.foot, posts = [];
  const rp = r * C.parapet, rt = r * C.batter, pl = o.flare ?? C.flare, ph = C.plinth, at = (y) => r + (rt - r) * Math.max(0, (y - ph) / (h - 0.6 - ph));
  const broken = damage > 1, top = broken ? h * TOWERS.shear.lo : h - 0.55, mid = (ph + h) * 0.5;
  pen.step(0);
  if (pen.near) pen.drum('dark', x, 0, z, [[r * pl, foot], [r * (pl - 0.02), 0.25], [r * 1.02, ph], [r * 0.98, ph]], { k: [0.55, 0.68, 0.92, 0.92] });
  else if (pen.mid) pen.drum('dark', x, 0, z, [[r * pl, foot], [r * (pl - 0.02), 0.25], [r, ph]], { k: [0.55, 0.68, 0.92] });
  else pen.drum('dark', x, 0, z, [[r * pl, foot], [r, ph]], { k: [0.6, 0.9] });
  const lid = (y, rr) => cap(pen, x, y, z, rr); // so a half built tower is solid from above
  lid(ph, r * 0.99);
  pen.step(1); if (pen.mid) pen.drum('stone', x, ph, z, [[r, 0], [at(mid), mid - ph]], { k: [0.74, 0.97] });
  if (pen.mid) lid(mid, at(mid));
  pen.step(2);
  if (pen.mid) pen.drum('stone', x, mid, z, broken ? [[at(mid), 0], [at(top), top - mid]] : [[at(mid), 0], [at(h - 2), h - 2 - mid], [at(top), top - mid]], { k: broken ? [0.97, 1] : [0.97, 1, 0.66] });
  else pen.drum('stone', x, ph, z, [[r, 0], [at(top), top - ph]], { k: [0.75, 1] });
  if ((pen.near && !o.few || pen.mid && !o.lean) && (!broken || top > mid + 0.5)) pen.drum('dark', x, mid - 0.18, z, [[at(mid) - 0.02, 0], [at(mid) + 0.14, 0.1], [at(mid) + 0.14, 0.26], [at(mid) - 0.02, 0.38]], { k: [0.75, 0.9, 1.05, 1.05] });
  if (!broken && pen.mid) lid(top - 0.01, at(top));
  // arrow slits, on the sides that are seen and fought from
  if (pen.mid) for (const [t, da] of C.slits.slice(0, o.slits ?? (pen.near ? 6 : 4))) { const y = ph + (h - ph) * t; if (y + 1.4 > top || damage === 1 && da === 0.5) continue; /* the shell took that one */ const [q, rf] = flat(pen, front + da + (pen.R() - 0.5) * 0.25, at(y + 0.6)); onWall(pen, x, z, q, y, rf, () => opening(pen, 0.22, 1.15, { t: 0.17 })); }
  if (damage && !broken) { pen.step(2); shellHole(pen, x, z, front + 0.42, h * 0.5, at(h * 0.5)); if (pen.near || !o.lean) cracks(pen, x, z, front - 0.5, ph, r, 6); rubbleAt(pen, x + Math.cos(front + 0.4) * (r * pl + 0.5), 0, z + Math.sin(front + 0.4) * (r * pl + 0.5), 0.9, pen.near ? 4 : pen.mid ? 2 : 1, 0.45); }
  if (broken) { shearTop(pen, x, z, r, at, top, h, front); return { posts, flag: null }; }

  // corbels carry the parapet out past the wall
  if (pen.mid) pen.step(3); // far off the flare rises with the shaft, so one lid closes both
  if (pen.mid) { const n = o.corbels ?? (pen.near ? C.corbels : 10);
    pen.drum('stone', x, h - 0.6, z, [[rt - 0.02, 0], [rt + 0.1, 0.55]], { k: [0.76, 0.84] });
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, w = TAU * rt / n * 0.46; onWall(pen, x, z, a, h - 1.2, rt - 0.12, () => { if (pen.near) pen.block('stone', 0, 0, 0.14, w, 0.36, 0.42, { b: 0, k: 0.78 }); pen.block('stone', 0, pen.near ? 0.34 : 0.1, 0.3, w * 1.04, pen.near ? 0.34 : 0.55, 0.78, { b: 0.05, k: 0.9 }); }); }
  } else pen.drum('stone', x, h - 1.15, z, [[rt, 0], [rp, 0.85]], { k: [0.84, 0.95] }); // the same flare as the corbels nearer to
  if (pen.mid) lid(h - 0.06, rt + 0.09); else lid(h - 0.31, rp - 0.01);
  pen.step(4);
  if (pen.mid) {
    pen.drum('stone', x, h, z, [[rt - 0.04, -0.52], [rp, -0.52], [rp, 0.55], [rp - 0.4, 0.55], [rp - 0.4, 0]], { k: [0.7, 0.85, 1.03, 1.03, 0.8] });
    pen.drum('planks', x, h, z, [[rp - 0.4, 0], [0.03, 0]], { k: 0.85 });
    if (pen.near) pen.drum('dark', x, h - 0.1, z, [[rp - 0.02, 0], [rp + 0.07, 0.05], [rp + 0.07, 0.15], [rp - 0.02, 0.2]]);
  } else pen.drum('stone', x, h - 0.3, z, [[rp, 0], [rp, 0.85], [0.03, 0.85]], { k: [0.95, 1.02, 0.8] });
  const n = o.merlons ?? (pen.mid ? C.merlons : 5), gone = new Set(), mw = TAU * rp / n * 0.56;
  if (damage) { const at0 = Math.round((front / TAU) * n) + Math.floor(pen.R() * 2); gone.add((at0 + n) % n).add((at0 + 3) % n); if (pen.mid) gone.add((at0 + n - 4) % n); }
  for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.13, chip = damage && i % 4 === 1; if (gone.has(i)) { if (pen.near) onWall(pen, x, z, a, h + 0.53, rp - 0.2, () => pen.block('rubble', 0, 0, 0, mw * 0.6, 0.2, 0.36, { ry: 0.3, b: 0 })); continue; }
    onWall(pen, x, z, a, h + 0.53, rp - 0.21, () => { const mh = chip ? 0.45 : 0.78 + pen.R() * 0.06; pen.block('stone', 0, 0, 0, mw, mh, 0.44, { b: 0.05, rz: chip ? 0.14 : 0 }); if (pen.near && !chip) pen.block('plaster', 0, mh - 0.01, 0.02, mw + 0.12, 0.14, 0.56, { b: 0, k: 0.82 }); }); }
  if (o.roof === false) { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; posts.push({ x: x + Math.cos(a) * r * 0.72, y: h, z: z + Math.sin(a) * r * 0.72, ry: Math.PI / 2 - a }); } return { posts, flag: [x, h, z] }; }
  const rd = r * C.drum, wr = (rd + rp - 0.4) / 2, dh = C.drumH;
  for (let i = 0; i < 6; i++) { const a = front + i / 6 * TAU; posts.push({ x: x + Math.cos(a) * wr, y: h, z: z + Math.sin(a) * wr, ry: Math.PI / 2 - a }); }
  pen.step(pen.mid ? 5 : 6); pen.drum('plaster', x, h, z, pen.near ? [[rd, 0], [rd, dh - 0.5], [rd, dh]] : [[rd, 0], [rd, dh]], { k: pen.near ? [0.72, 1, 0.66] : [0.75, 0.9] }); if (pen.mid) cap(pen, x, h + dh - 0.03, z, rd - 0.01, pen.round, 'planks');
  if (pen.mid) { for (const da of o.lean ? (pen.near && !o.few ? [0.25, 1.8] : [0.25]) : pen.near ? [0.25, 1.8, -1.3] : [0.25, -1.3]) { const [q, rf] = flat(pen, front + da, rd); onWall(pen, x, z, q, h + 0.95, rf, () => opening(pen, 0.42, 0.75, { trim: 'wood', arch: true, t: 0.1 })); }
    if (pen.near) { pen.drum('wood', x, h + dh - 0.22, z, [[rd - 0.02, 0], [rd + 0.12, 0.08], [rd + 0.12, 0.22]], { k: 0.8 }); for (let i = 0; i < (o.lean ? 0 : 10); i++) { const [q, rf] = flat(pen, i / 10 * TAU + 0.6, rd); onWall(pen, x, z, q, h, rf, () => pen.block('wood', 0, 0, 0, 0.14, dh - 0.2, 0.08, { b: 0, k: 0.85 })); } } }
  const eave = rd * C.eave + 0.05, ch = r * C.cone * (o.tall ?? 1);
  pen.step(6); coneRoof(pen, x, h + dh - 0.02, z, eave, ch, { hole: damage && pen.mid ? front - 0.3 : null });
  pen.step(7); const flag = finial(pen, x, h + dh - 0.02 + ch, z);
  return { posts, flag };
}

/** The top of a tower sheared off at a slant: courses that stop part way round, the rubble core showing, fallen stones at the foot. */
function shearTop(pen, x, z, r, at, from, h, front) {
  const S = TOWERS.shear, ch = pen.mid ? 0.96 : 1.6, hi = h * S.hi, high = front + 2.5, seg = pen.round; let y = from, i = 0;
  pen.step(3);
  pen.drum('rubble', x, from - 0.5, z, [[at(from) - S.thick, 0.5], [at(from) * 0.4, 0.95], [0.03, 0.8]], { k: [0.6, 0.85, 0.9] });
  while (y < hi - 0.1) {
    const c = Math.min(0.97, Math.max(0.03, (y + ch / 2 - from) / (hi - from))), half = Math.acos(2 * c - 1), a0 = high - half + (pen.R() - 0.5) * 0.3, a1 = high + half + (pen.R() - 0.5) * 0.3, n = Math.max(2, Math.round(seg * (a1 - a0) / TAU)), rr = at(y), inr = rr - S.thick;
    pen.step(3 + Math.min(3, Math.floor(i / 2)));
    pen.drum('stone', x, y, z, [[rr, 0], [rr, ch]], { a0, a1, seg: n, k: 0.98 });
    pen.drum('rubble', x, y, z, [[rr, ch], [inr, ch]], { a0, a1, seg: n });
    if (pen.mid) pen.drum('rubble', x, y, z, [[inr, ch], [inr, 0]], { a0, a1, seg: n, k: 0.7 });
    if (pen.mid) for (const [a, s] of [[a0, 1], [a1, -1]]) { onWall(pen, x, z, a + s * 0.03, y, rr - S.thick / 2 - 0.02, () => pen.block('rubble', 0, 0, 0, 0.3, ch * (0.8 + pen.R() * 0.3), S.thick * 0.96, { b: 0.06, rz: (pen.R() - 0.5) * 0.2 }));
      onWall(pen, x, z, a + s * 0.1, y + ch - 0.04, rr - 0.3, () => pen.block('stone', 0, 0, 0, 0.55, 0.34 + pen.R() * 0.3, 0.45, { b: 0.07, ry: pen.R() - 0.5, rz: (pen.R() - 0.5) * 0.3 })); }
    y += ch; i++;
  }
  pen.step(6);
  if (pen.mid) for (let k = 0, n = pen.near ? 9 : 4; k < n; k++) { const a = front + 1 - k * 0.6, rr = at(from) - 0.35; pen.block('stone', x + Math.cos(a) * rr, from - 0.05, z + Math.sin(a) * rr, 0.6, 0.3 + pen.R() * 0.5, 0.5, { ry: -a + pen.R(), rz: (pen.R() - 0.5) * 0.4, b: 0.07 }); }
  pen.step(7);
  for (const [da, q, n] of [[-0.2, 1.1, S.stones], [1.1, 0.7, 6]]) { const a = front + da, d = r * TOWERS.round.flare + q; rubbleAt(pen, x + Math.cos(a) * d, 0, z + Math.sin(a) * d, pen.mid ? 1.8 : 0.9, pen.near ? n : pen.mid ? Math.ceil(n / 2) : 1, pen.mid ? 0.6 : 0.9); } // one far stone stays close in: it is big
  if (pen.mid) { const d = at(from); for (let k = 0; k < 2; k++) { const a = front - 0.5 + k * 0.9; pen.rod('wood', [x + Math.cos(a) * (d - 1.6), from + 0.4, z + Math.sin(a) * (d - 1.6)], [x + Math.cos(a) * (d + 0.9), from + 0.9 - k * 0.8, z + Math.sin(a) * (d + 0.9)], 0.13, { seg: 4 }); } }
}

function watchTower(pen, o) {
  const C = TOWERS.watch, h = o.h ?? C.h, s = h / C.h, deck = C.deck * s, b = C.base, t = C.top, eave = deck + C.eave, damage = o.damage, broken = damage > 1, posts = [];
  const at = (sx, sz, y) => { const k = b + (t - b) * Math.min(1, Math.max(0, y / deck)); return [sx * k, y, sz * k]; };
  const CORNER = [[-1, 1], [1, 1], [1, -1], [-1, -1]], beam = (a, c, r = C.brace, slot = 'wood') => pen.rod(slot, a, c, r, { seg: 4 });
  pen.step(0); if (pen.mid) for (const [sx, sz] of CORNER) pen.block('dark', sx * b, -0.4, sz * b, 0.66, 0.62, 0.66, { b: 0.08 });
  pen.step(1);
  for (let i = 0; i < 4; i++) { const [sx, sz] = CORNER[i], lost = broken && i === 1, end = lost ? deck * 0.45 : deck; if (pen.mid) beam(at(sx, sz, -1.5), at(sx, sz, end), C.leg); else pen.block('wood', sx * (b + t) / 2, -0.5, sz * (b + t) / 2, C.leg * 1.8, lost ? 2 : deck + 0.5, C.leg * 1.8, { b: 0 }); }
  pen.step(2);
  if (pen.mid) for (let i = 0; i < 4; i++) { const [sx, sz] = CORNER[i], [tx, tz] = CORNER[(i + 1) % 4], out = (p) => [p[0] * 1.03, p[1], p[2] * 1.03];
    if (!(damage && i === 0)) beam(out(at(sx, sz, 0.3)), out(at(tx, tz, deck * 0.52)));
    if (!(broken && i < 2)) beam(out(at(tx, tz, 0.3)), out(at(sx, sz, deck * 0.52))); else beam(out(at(tx, tz, 0.3)), [sx * b * 1.5, 0.15, sz * b * 1.3]);
    if (!broken) { beam(at(sx, sz, deck * 0.55), at(tx, tz, deck * 0.55), C.brace * 1.15); beam(out(at(sx, sz, deck * 0.6)), out(at(tx, tz, deck - 0.25))); if (pen.near) beam(out(at(tx, tz, deck * 0.6)), out(at(sx, sz, deck - 0.25))); } }
  pen.step(3); // the platform, plank by plank
  const W = t * 2 + 0.7, N = pen.near ? 9 : pen.mid ? 4 : 1;
  if (broken) pen.turn(0, deck, 0, 0.12, 0, -0.34, () => { for (let i = 0; i < N; i++) if (i % 3 !== 2) pen.block('planks', -W / 2 + (i + 0.5) * W / N, -0.3, (pen.R() - 0.5) * 0.4, W / N - 0.03, 0.16, W * (0.6 + pen.R() * 0.4), { b: 0.03 }); });
  else { for (let i = 0; i < N; i++) if (!(damage && i === N - 2 && pen.near)) pen.block('planks', -W / 2 + (i + 0.5) * W / N, deck - 0.02, 0, W / N - (N > 1 ? 0.03 : 0), 0.18, W + (N > 1 ? pen.R() * 0.14 : 0), { b: 0.03, k: damage && i < 2 ? 0.4 : 1 });
    if (pen.mid) for (const sz of [-1, 1]) pen.block('wood', 0, deck - 0.3, sz * (t - 0.05), W + 0.3, 0.28, 0.24, { b: 0.04, k: 0.8 }); }
  if (pen.mid) { const lx = 0, lz = (y) => b + 0.36 - y / deck * (b - t + 0.02), top = broken ? deck * 0.6 : deck + 0.3; // ladder up the front
    for (const sx of [-0.45, 0.45]) beam([lx + sx, -0.2, lz(0)], [lx + sx, top, lz(top)], 0.07);
    for (let y = 0.4, i = 0; y < top - 0.2; y += pen.near ? 0.42 : 0.84, i++) if (!(damage && i === 4)) beam([-0.45, y, lz(y)], [0.45, y, lz(y)], 0.045); }
  if (broken) { rubbleWood(pen, 0.6, 0.6, pen.near ? 11 : pen.mid ? 5 : 3); return { posts, flag: null }; }
  pen.step(4); // rail
  const e = W / 2 - 0.1;
  if (pen.mid) for (let i = 0; i < 4; i++) pen.at(0, deck + 0.16, 0, i * Math.PI / 2, () => {
    for (const q of pen.near ? [-1, -0.5, 0, 0.5] : [-1, 0]) if (!(i === 0 && q === 0)) pen.block('wood', q * e, 0, e, 0.13, C.rail, 0.13, { b: 0 });
    const parts = i === 0 ? [[-e * 0.72, e * 0.62], [e * 0.72, e * 0.62]] : [[0, e * 2]];
    for (const [cx, w] of parts) { if (damage && i === 1) { pen.block('wood', cx - w * 0.25, C.rail - 0.3, e, w * 0.55, 0.11, 0.11, { rz: -0.35, b: 0.02 }); continue; } pen.block('wood', cx, C.rail - 0.04, e, w + 0.12, 0.12, 0.16, { b: 0.03 }); if (pen.near) pen.block('planks', cx, 0.05, e + 0.075, w, 0.55, 0.06, { b: 0.015, k: 0.85 }); }
  });
  pen.step(5);
  for (const [sx, sz] of CORNER) if (pen.mid) pen.block('wood', sx * (t - 0.15), deck + 0.1, sz * (t - 0.15), 0.18, eave - deck, 0.18, { b: 0.03 });
  if (!pen.mid) for (const sx of [-1, 1]) pen.block('wood', sx * t * 0.82, deck, -t * 0.82, 0.3, C.eave, 0.3, { b: 0 }); // the roof must not float
  if (pen.near) for (const [sx, sz] of CORNER) { beam([sx * (t - 0.15), eave - 0.7, sz * (t - 0.15)], [sx * (t - 0.8), eave - 0.05, sz * (t - 0.15)], 0.055); beam([sx * (t - 0.15), eave - 0.7, sz * (t - 0.15)], [sx * (t - 0.15), eave - 0.05, sz * (t - 0.8)], 0.055); }
  pen.step(6);
  const R = t * 2 + 0.55, rh = C.roof * s; hipRoof(pen, 0, eave, 0, R, R, rh, { skip: damage && pen.mid ? 0 : undefined });
  if (damage && pen.mid) { for (let i = -2; i <= 2; i++) beam([i * R / 5, eave, R / 2 - 0.05], [i * R / 16, eave + rh * 0.95, 0.08], 0.06); for (const [q, v] of [[-0.25, 0.3], [0.22, 0.62]]) pen.block('planks', q * R * 0.7, eave + rh * v, R / 2 * (1 - v), R * 0.3 * (1.2 - v), 0.08, 0.45, { rx: Math.atan2(rh, R / 2), b: 0.02, k: 0.5 }); }
  pen.step(7); const flag = finial(pen, 0, eave + rh, 0, 0.8);
  for (const [sx, sz] of CORNER) posts.push({ x: sx * t * 0.56, y: deck + 0.16, z: sz * t * 0.56, ry: Math.atan2(sx, sz) });
  return { posts, flag };
}
function rubbleWood(pen, x, z, n) { pen.step(5); for (let i = 0; i < n; i++) pen.block(i % 3 ? 'wood' : 'planks', x + (pen.R() - 0.5) * 2.6, pen.R() * 0.4, z + (pen.R() - 0.5) * 1.8, 1 + pen.R() * 1.6, 0.14, 0.2 + pen.R() * 0.3, { ry: pen.R() * 3, rz: (pen.R() - 0.5) * 0.6, b: pen.near ? 0.03 : 0, k: i % 4 ? 0.9 : 0.35 }); }

function squareTower(pen, o) {
  const C = TOWERS.square, w = o.r ? o.r * 2 : C.w, h = o.h ?? C.h, e = w / 2, damage = o.damage, broken = damage > 1, posts = [], lo = broken ? h * 0.55 : h, mid = h * 0.5;
  pen.step(0); if (pen.mid) pen.block('dark', 0, C.foot, 0, w + 0.9, -C.foot + 0.6, w + 0.9, { b: 0.1, k: [0.55, 0.75] }).block('dark', 0, 0.6, 0, w + 0.45, 0.7, w + 0.45, { b: 0.12, k: [0.75, 0.92] });
  else pen.block('dark', 0, C.foot, 0, w + 0.6, 2.8, w + 0.6, { b: 0, k: [0.6, 0.9] });
  pen.step(1); pen.block('stone', 0, 1.25, 0, w, mid - 1.25, w, { b: 0, k: [0.72, 0.97] });
  pen.step(2); pen.block('stone', 0, mid, 0, w - 0.02, lo - mid, w - 0.02, { b: 0, k: [0.97, broken ? 1 : 0.86] });
  if (pen.mid) pen.block('dark', 0, mid - 0.12, 0, w + 0.24, 0.3, w + 0.24, { b: 0.06 });
  if (pen.mid) for (let i = 0, y = 1.3; y + C.course <= lo + 0.01; y += C.course, i++) { pen.step(y < mid ? 1 : 2); for (let c = 0; c < 4; c++) if (pen.near || i % 2 === 0) pen.at(0, y, 0, c * Math.PI / 2, () => { const long = (i + c) % 2 ? 1.05 : 0.65, other = (i + c) % 2 ? 0.65 : 1.05; pen.block('stone', e - long / 2 + 0.07, 0.02, e - other / 2 + 0.07, long, C.course - 0.06, other, { b: 0.06, k: 1.12 }); }); }
  pen.step(2);
  if (pen.mid) for (let f = 0; f < 4; f++) pen.at(0, 0, 0, f * Math.PI / 2, () => { for (const [y, x] of [[h * 0.27, f % 2 ? 0 : -0.9], [h * 0.62, f % 2 ? -0.7 : 0.8]]) if (y + 1.3 < lo && (pen.near || f < 2)) pen.at(x, y, e, 0, () => opening(pen, 0.24, 1.2, { t: 0.18 })); });
  else pen.block('void', 0, h * 0.55, e, 0.4, 1.2, 0.04, { b: 0 });
  if (damage && !broken) { pen.at(0.7, h * 0.45, e, 0, () => { pen.block(pen.mid ? 'rubble' : 'void', 0, -0.5, -0.04, 1.1, 1, 0.12, { b: 0, k: pen.mid ? 0.4 : 1 }).block(pen.mid ? 'rubble' : 'void', 0.1, -0.6, -0.05, 0.8, 1.2, 0.12, { b: 0, rz: 0.6, k: pen.mid ? 0.34 : 1 }); if (pen.mid) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; pen.block('rubble', Math.cos(a) * 0.72, Math.sin(a) * 0.65 - 0.15, 0.1 + i * 0.004, 0.45, 0.28, 0.32, { rz: a + pen.R(), b: 0.05 }); } });
    if (pen.mid) for (let i = 0; i < 6; i++) pen.block('void', -1.3 + (i % 2) * 0.25, 1.5 + i * 0.55, e, 0.11, 0.66, 0.05, { rz: i % 2 ? 0.45 : -0.45, b: 0 }); rubbleAt(pen, 1, 0, e + 1, 1, pen.mid ? 5 : 1, 0.45); }
  if (broken) { // the walls above stand in ragged stumps, highest at the back left
    const T = 0.7, n = pen.mid ? 4 : 2, seg = (w - T) / n;
    pen.step(3); pen.block('rubble', 0, lo - 0.3, 0, w - T * 2, 0.55, w - T * 2, { b: 0, k: 0.7 });
    for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) { const t = (f + (i + 0.5) / n) / 4, up = Math.max(0, Math.cos((t - 0.66) * TAU)) * h * 0.32 * (0.7 + pen.R() * 0.5); pen.step(3 + Math.min(3, Math.floor(up / 1.2)));
      pen.at(0, lo, 0, f * Math.PI / 2, () => { const x = -e + (i + 0.5) * seg; if (up > 0.25) pen.block('stone', x, 0, e - T / 2, seg, up, T - 0.04, { b: 0.06 }); if (pen.mid) pen.block('rubble', x + (pen.R() - 0.5) * 0.3, Math.max(up, 0) - 0.05, e - T / 2, seg * 0.6, 0.25 + pen.R() * 0.3, T * 0.8, { ry: pen.R() - 0.5, rz: (pen.R() - 0.5) * 0.4, b: 0.07 }); }); }
    pen.step(7); rubbleAt(pen, 1.4, 0, e + 1.4, 1.9, pen.near ? 18 : pen.mid ? 8 : 2, pen.mid ? 0.6 : 1.2); rubbleAt(pen, e + 1.2, 0, 0, 1.4, pen.near ? 7 : pen.mid ? 3 : 0);
    return { posts, flag: null };
  }
  pen.step(3);
  if (pen.mid) for (let f = 0; f < 4; f++) pen.at(0, h - 0.75, 0, f * Math.PI / 2, () => { const n = pen.near ? 6 : 4; for (let i = 0; i < n; i++) pen.block('stone', -e + (i + 0.5) * w / n, 0, e + 0.14, w / n * 0.42, 0.55 + 0.001 * f, 0.36, { b: 0, k: 0.8 }); });
  pen.step(4);
  const pw = w + 0.7;
  if (pen.mid) { for (let f = 0; f < 4; f++) pen.at(0, h - 0.2, 0, f * Math.PI / 2, () => pen.block('stone', -0.2, 0, pw / 2 - 0.2, pw - 0.4, 0.8, 0.4, { b: 0.05, k: [0.82, 1] })); pen.block('planks', 0, h - 0.18, 0, w - 0.04, 0.16, w - 0.04, { b: 0, k: 0.8 }); }
  else pen.block('stone', 0, h - 0.6, 0, pw, 1.3, pw, { b: 0, k: [0.75, 1] });
  const m = pen.mid ? C.merlons : 2;
  for (let f = 0; f < (pen.mid ? 4 : 2); f++) pen.at(0, h + (pen.mid ? 0.58 : 0.68), 0, f * Math.PI / 2, () => { for (let i = 0; i < m; i++) { if (damage && f === 0 && i === m - 1) continue; const x = -pw / 2 + 0.45 + i * (pw - 0.45) / m, mw = (pw / m) * 0.55; pen.block('stone', x, 0, pw / 2 - 0.22, mw, damage && f === 1 && i === 0 ? 0.4 : 0.75, 0.44, { b: 0.05 }); if (pen.near && !(damage && f === 1 && i === 0)) pen.block('plaster', x, 0.74, pw / 2 - 0.2, mw + 0.12, 0.14, 0.56, { b: 0, k: 0.82 }); } });
  if (o.roof !== false) {
    pen.step(5); pen.block('plaster', 0, h - 0.05, 0, w * 0.62, 2.5, w * 0.62, { b: 0.04, k: [0.75, 0.9] });
    if (pen.mid) for (let f = 0; f < 4; f++) pen.at(0, h + 0.9, 0, f * Math.PI / 2, () => pen.at(0, 0, w * 0.31, 0, () => opening(pen, 0.45, 0.8, { trim: 'wood', arch: true, t: 0.1 })));
    pen.step(6); hipRoof(pen, 0, h + 2.45, 0, w * 0.62 + 0.9, w * 0.62 + 0.9, C.roof);
  }
  const off = o.roof === false ? e * 0.6 : (e + w * 0.31) / 2;
  for (let f = 0; f < 4; f++) { const a = f * Math.PI / 2; posts.push({ x: Math.sin(a) * off, y: h, z: Math.cos(a) * off, ry: a }); }
  pen.step(7); const flag = o.roof === false ? [0, h, 0] : finial(pen, 0, h + 2.45 + C.roof, 0);
  return { posts, flag };
}

/** Pack a pen into a geometry with where the archers stand and the named points. */
export function packed(THREE, pen, posts, marks) { const g = weathered(pen.geometry(THREE)); g.userData.posts = posts; g.userData.marks = marks; return g; }
const STONY = ['stone', 'dark'].map((s) => Object.keys(CASTLE.slots).indexOf(s));
/** Broad soft patches of lighter and darker stone, worked into the vertex shade from where each vertex is. */
export function weathered(g, k = TOWERS.patch) {
  const P = g.attributes.position.array, C = g.attributes.paint.array;
  for (let i = 0; i < P.length / 3; i++) { if (!STONY.includes(C[i * 4 + 3])) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], t = TOWERS.mid + k * Math.sin(x * 0.55 + z * 0.4 + 1) * Math.sin(y * 0.75 + z * 0.3) + k * 0.6 * Math.sin((x - z) * 1.3 - y * 1.1); for (let q = 0; q < 3; q++) C[i * 4 + q] = Math.min(255, Math.round(C[i * 4 + q] * t)); }
  return g;
}

/** kind: 'watch' | 'round' | 'square'; h: wall-walk height (watch: total height); r: radius (square: half width); roof: false leaves a fighting top. */
export function castleTower(THREE, { shapePen }, o = {}) {
  const { kind = 'round', level = 0, damage = 0, seed = 1 } = o, pen = castlePen(shapePen, { seed, level }), q = { ...o, damage };
  const T = kind === 'watch' ? watchTower(pen, q) : kind === 'square' ? squareTower(pen, q) : roundTower(pen, 0, 0, q);
  return packed(THREE, pen, T.posts, { flag: T.flag ?? [0, 0, 0] });
}

/** A flag on a pole ('pole': foot at the origin, cloth flies towards +x) or a hanging banner ('wall': the origin is where its bar meets the wall, cloth hangs down).
 *  -> { pole, cloth }; cloth.userData: { length, axis: 'x' | 'y' } so a game can wave it along its length. */
export function castleBanner(THREE, { shapePen }, o = {}) {
  const { kind = 'pole', level = 0, seed = 1 } = o, h = o.h ?? (kind === 'pole' ? 3 : 3.4), pole = castlePen(shapePen, { seed, level }), cloth = castlePen(shapePen, { seed: seed + 7, level });
  const swallow = cloth.R() < 0.65, nu = [18, 10, 3][level]; let length;
  if (kind === 'pole') {
    pole.rod('wood', [0, -0.1, 0], [0, h, 0], 0.07, { seg: level ? 4 : 8 }); if (level < 2) pole.drum('iron', 0, h - 0.02, 0, [[0.07, 0], [0.13, 0.1], [0.02, 0.26]], { seg: level ? 5 : 8 });
    length = Math.min(3.4, h * 0.62); const drop = length * 0.55;
    cloth.sheet('banner', (u, v) => { const x = u * length, tail = swallow ? Math.max(0, u - 0.62) / 0.38 : 0, half = drop / 2 * (1 - 0.3 * u), mid = h - 0.06 - drop / 2 - 0.12 * u; return [0.06 + x - tail * (1 - Math.abs(v * 2 - 1)) * length * 0.24, mid + half * (1 - v * 2), Math.sin(u * 5.2) * 0.13 * u]; }, { nu, nv: 4, w: length, h: drop, vary: 0 });
  } else {
    const w = h * 0.4; length = h;
    pole.rod('iron', [-w / 2 - 0.15, 0, 0.14], [w / 2 + 0.15, 0, 0.14], 0.06, { seg: level ? 4 : 8 }); if (level < 2) for (const s of [-1, 1]) pole.rod('iron', [s * w / 2, 0, -0.1], [s * w / 2, 0, 0.14], 0.045, { seg: 4 });
    cloth.sheet('banner', (u, v) => [(v - 0.5) * w, -0.03 - u * (h - (swallow ? (1 - Math.abs(v * 2 - 1)) * w * 0.55 : 0)), 0.16 + Math.sin(v * 9) * 0.03 * u + u * 0.05], { nu, nv: 4, w, h, vary: 0 });
  }
  const c = cloth.geometry(THREE); c.userData.length = length; c.userData.axis = kind === 'pole' ? 'x' : 'y';
  return { pole: pole.geometry(THREE), cloth: c };
}
