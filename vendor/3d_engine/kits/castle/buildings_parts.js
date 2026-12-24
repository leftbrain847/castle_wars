// What the town's buildings are made of: walls that can stand or break, gabled roofs with rafters under them, doors, windows, rubble. All drawn with castlePen.
// Metres, y up, front +z. Build steps: 0 foundation, 1 frame posts, 2 walls, 3 rafters, 4 roof, 5 details.
export const STEP = { base: 0, frame: 1, walls: 2, rafters: 3, roof: 4, trim: 5 };
// round: the radius a round one's scaffolding stands at (site.js). w, d: the footprint everything stays inside (from the centre: half each way). h: the highest point. tier: which triangle budget it keeps.
export const BUILDINGS = {
  deep: 1.5, // foundations reach this far below ground, so a slope never shows a gap
  door: { w: 1.3, h: 2.5 }, // a soldier is 2.25 m tall
  charred: 0.22, scorch: 0.3,
  budget: { small: [1500, 450, 80], house: [2600, 800, 120], big: [4500, 1300, 200] },
  poke: 0.4, // how far past its radius a corner of a roof or a fence may reach
  // the kinds: BUILDINGS.well -> { r, w, d, h, tier }. r: the circle the game gives it; w, d: the box it is drawn in; h: its highest point. A house is small or big by seed.
  yurt: { round: 4, r: 3.8, w: 8.4, d: 8.4, h: 7, tier: 'house' },
  tent: { round: 2.15, r: 2.2, w: 5, d: 5, h: 4.2, tier: 'small' },
  pavilion: { round: 3.35, r: 3.6, w: 6.6, d: 6.6, h: 6.4, tier: 'house' },
  house: { r: 3.6, w: 7, d: 7.2, h: 10, tier: 'big' },
  well: { round: 1.75, r: 1.6, w: 3.6, d: 4, h: 3.8, tier: 'small' },
  granary: { round: 3.35, r: 3.4, w: 7.2, d: 7.6, h: 7.6, tier: 'big' },
  market: { r: 4.2, w: 9, d: 8.4, h: 4, tier: 'big' },
  barracks: { r: 4.8, w: 9, d: 7.8, h: 7.6, tier: 'big' },
  range: { r: 4.8, w: 8.6, d: 9.4, h: 4.6, tier: 'big' },
  stables: { r: 5.2, w: 9.6, d: 7.6, h: 4.8, tier: 'big' },
  workshop: { r: 5.2, w: 9.6, d: 9.4, h: 9, tier: 'big' },
  elephant_yard: { r: 6.4, w: 11, d: 11, h: 9, tier: 'big' },
};
const C = BUILDINGS, FLAT = { b: 0 }; // small things get no bevel: it would cost 44 triangles for nothing seen
export const small = (o = {}) => ({ ...FLAT, ...o });
export const between = (p, a, b) => a + p.R() * (b - a);

/** The same pen, with everything drawn through it put at build step n: for what stands on top of something else. */
export const later = (p, n) => ({ ...p, step: () => p.step(n) });
/** A beam from a to b with a square section: cheaper than a bevelled block and truer than a round rod. */
export function beam(p, slot, a, b, r, o = {}) { return p.rod(slot, a, b, r * 1.2, { seg: 4, ...o }); }

/** A flat panel facing +z, its foot at y: two triangles where a thin block would spend twelve. */
export const panel = (p, slot, x, y, z, w, h, k = 1) => p.sheet(slot, (u, v) => [x + (u - 0.5) * w, y + v * h, z], { nu: 1, nv: 1, one: true, w, h, vary: 1 - k });

/** Four walls on y0 with an open middle. Going up: a low course all round, then pieces of the upper one at different heights (an uneven top you look over into the floor),
 *  filled in with the rafters. even: a plain box in two courses, for small things up on a roof. Broken (damage 2): four ragged sides with a burnt floor. */
export function walls(p, { slot, x = 0, z = 0, w, d, y, h, damage = 0, t = 0.3, k = [0.76, 1], even = false }) {
  p.step(STEP.walls);
  const sides = [[x, z + d / 2 - t / 2, w, 0], [x, z - d / 2 + t / 2, w, Math.PI], [x + w / 2 - t / 2, z, d - 2 * t, Math.PI / 2], [x - w / 2 + t / 2, z, d - 2 * t, -Math.PI / 2]];
  if (damage < 2) {
    // far off each wall is one sheet with two faces
    if (p.level > 1) { for (const [cx, cz, len, a] of sides) p.at(cx, y, cz, a, () => p.sheet(slot, (u, v) => [(u - 0.5) * (len + (Math.abs(Math.sin(a)) > 0.5 ? 2 * t : 0)), v * h, t / 2], { nu: 1, nv: 1, w: len, h })); return; }
    if (even) { p.block(slot, x, y, z, w, h / 2, d, { b: 0.05, k: [k[0], 0.95] }).block(slot, x, y + h / 2, z, w, h / 2, d, { b: 0.05, k: [0.95, 1] }); return; }
    const low = h * 0.42, up = h - low, turn = Math.floor(p.R() * 4);
    sides.forEach(([cx, cz, len, a], i) => p.at(cx, y, cz, a, () => {
      if (p.level) { // game distance, to its budget: one slab a side, each to its own height, and a two-faced sheet closes it up
        const top = low + up * [0, 0.75, 0.3, 0.95][(i + turn) % 4];
        p.step(STEP.walls); p.block(slot, 0, 0, 0, len, top, t, small({ k: [k[0], 0.97] }));
        p.step(STEP.rafters); p.sheet(slot, (u, v) => [(u - 0.5) * len, top + v * (h - top), t / 2 - 0.001], { nu: 1, nv: 1, w: len, h: h - top });
        return;
      }
      const n = Math.max(2, Math.round(len / 1.2)), s = len / n;
      p.step(STEP.walls); p.block(slot, 0, 0, 0, len, low, t, small({ k: [k[0], 0.95] }));
      for (let j = 0; j < n; j++) {
        const u = (j + i + turn) % 3 === 0 ? between(p, 0, 0.2) : between(p, 0.3, 0.95), mx = -len / 2 + s * (j + 0.5), built = up * u;
        p.step(STEP.walls); if (built > 0.06) p.block(slot, mx, low, 0, s + 0.002, built, t, small({ k: 0.97 }));
        p.step(STEP.rafters); p.block(slot, mx, low + built, 0, s + 0.002, up - built, t, small({ k: 1 }));
      }
    }));
  } else {
    p.block('rubble', x, y - 0.1, z, w - 0.1, 0.16, d - 0.1, small({ k: 0.5 }));
    const side = (cx, cz, len, heading) => p.at(cx, y, cz, heading, () => {
      const n = p.level > 1 ? 1 : Math.max(2, Math.round(len / 1.3)), s = len / n;
      for (let i = 0; i < n; i++) { const u = i === 0 || i === n - 1 ? between(p, 0.6, 0.95) : between(p, 0.15, 0.7); p.block(slot, -len / 2 + s * (i + 0.5), 0, 0, s + 0.002, h * u, t, small({ k: [0.6, i % 2 ? 0.55 : 0.85] })); }
    });
    side(x, z + d / 2 - t / 2, w, 0); side(x, z - d / 2 + t / 2, w, Math.PI); side(x + w / 2 - t / 2, z, d - 2 * t, Math.PI / 2); side(x - w / 2 + t / 2, z, d - 2 * t, -Math.PI / 2);
  }
}

/** A triangle of wall under a roof's end, facing +z of the frame it is drawn in. */
export function gable(p, slot, w, rise, k = 1) {
  p.sheet(slot, (u, v) => [(u - 0.5) * w * (1 - v * 0.995), v * rise, 0], { nu: 1, nv: 1, w, h: rise, one: true, vary: 0.02 + (1 - k) });
}

/** A piece of roof that has come down: its foot on the floor, its far edge `up` above it, leaning towards s along z. */
export function fallen(p, slot, x, floor, z, wide, reach, s, { up = 0.8, t = 0.16, k = BUILDINGS.scorch } = {}) {
  const a = Math.atan2(up, reach); p.block(slot, x, floor + up / 2 - t / 2, z + s * reach / 2, wide, t, Math.hypot(up, reach), small({ rx: -s * a, k }));
}

/** A gabled roof, ridge along x, on eaves at height y: rafters, then thick shingles or thatch in courses, verge and ridge boards. Holed (1) or fallen (2). */
export function gableRoof(p, { slot = 'roof', x = 0, z = 0, w, d, y, rise, over = 0.55, side = 0.45, damage = 0, gables = 'plaster', rafters = true, floor = 0.1, t = slot === 'thatch' ? 0.34 : 0.16 }) {
  const half = d / 2, a = Math.atan2(rise, half), cos = Math.cos(a), sin = Math.sin(a), L = (half + over) / cos, W = w + 2 * side;
  // a point s metres up the slope from the eave on the -z side, lifted n off the rafters
  const at = (s, n) => [y - over * Math.tan(a) + s * sin + n * cos, -half - over + s * cos - n * sin];
  const slab = (slot_, cx, s0, len, wide, n, th, o) => { const [py, pz] = at(s0 + len / 2, n); p.block(slot_, cx, py - th / 2, pz, wide, th, len, { rx: -a, ...o }); };
  p.at(x, 0, z, 0, () => {
    const pairs = p.level ? 3 : Math.max(3, Math.round(w / 1.7) + 1);
    if (rafters && p.level < 2 && damage < 2) {
      p.step(STEP.rafters);
      for (let h = 0; h < 2; h++) p.at(0, 0, 0, h * Math.PI, () => { for (let i = 0; i < pairs; i++) {
        slab('wood', -w / 2 + 0.1 + (w - 0.2) * i / (pairs - 1), over / cos * 0.6, L - over / cos * 0.6, 0.14, -0.04, 0.16, small({ k: 0.8 }));
      } });
      p.block('wood', 0, y + rise - 0.2, 0, w + side, 0.18, 0.18, small());
    }
    // the dark under a hole comes with the rafters: the wall under it may be a storey up
    if (damage === 1 && gables) { p.step(STEP.rafters); p.sheet('void', (u, v) => [(u - 0.5) * (w - 0.1), y + 0.015, (0.5 - v) * (d - 0.1)], { nu: 1, nv: 1, one: true }); } // the dark under a hole
    if (gables && damage < 2) { p.step(STEP.roof); // with the roof, or far off they stand up alone
      for (const s of [-1, 1]) p.at(s * (w / 2 - 0.01), y, 0, s * Math.PI / 2, () => gable(p, gables, d, rise)); }
    p.step(STEP.roof);
    const rows = p.level ? 1 : 3, cols = damage === 1 ? (p.level > 1 ? 3 : 4) : 1, n = t / 2 + 0.05;
    for (let h = 0; h < 2; h++) p.at(0, 0, 0, h * Math.PI, () => {
      if (damage > 1) { // one slope's scrap and a couple of its beams, down inside the walls
        fallen(p, slot, (h ? 1 : -1) * w * 0.2, floor, 0, w * 0.32, half * between(p, 0.6, 0.75), 1, { t });
        if (p.level < 2) for (let i = 0; i < 2; i++) fallen(p, 'wood', between(p, -0.4, 0.4) * w, floor, 0, 0.18, half * 0.75, 1, { up: between(p, 0.5, 1.2), t: 0.18, k: C.charred });
        return; }
      const hole = [Math.floor(p.R() * cols), Math.floor(p.R() * rows)], cw = W / cols;
      if (damage === 1 && p.level < 2) { // the hole's column is torn to a jagged edge above and below, and soot spreads round it
        const m = p.level ? 2 : 4, x0 = -W / 2 + cw * hole[0], mid = L * (hole[1] + 0.5) / rows, gone = rows > 1 ? L * 0.36 : L * 0.56, top = n + t / 2;
        const lo = Array.from({ length: m + 1 }, (_, i) => Math.max(0.15, mid - gone / 2 * (i % m ? between(p, 0.3, 1.4) : 0.55))), hi = Array.from({ length: m + 1 }, (_, i) => Math.min(L - 0.1, mid + gone / 2 * (i % m ? between(p, 0.3, 1.4) : 0.55)));
        for (const [from, to] of [[() => 0, (i) => lo[i]], [(i) => hi[i], () => L + 0.04]]) p.sheet(slot, (u, v) => { const i = Math.round(u * m), q = from(i) + (to(i) - from(i)) * v, [py, pz] = at(q, top); return [x0 + cw * (1 - u), py, pz]; }, { nu: m, nv: 1, w: cw, h: L / 2, one: true, vary: 0.55 });
        // soot beside the hole, never over it (it would hang in the air), on whichever sides the roof still has room
        const side_ = hole[0] < cols / 2 ? 1 : -1;
        for (const [dx, ds, k] of p.level ? (h ? [[side_, 0.15, 1]] : []) : [[side_, 0.15, 1], [-side_, -0.2, 0.8]]) { const sx = x0 + cw / 2 + dx * cw * 0.96, sm = Math.max(L * 0.3, Math.min(L * 0.7, mid + ds * L)); if (Math.abs(sx) > W / 2 - cw * 0.45) continue; blot(p, 'void', (u, v) => { const [py, pz] = at(sm + v, top + 0.08); return [sx - u, py, pz]; }, cw * 0.72 * k, L * 0.46 * k); }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (damage === 1 && (p.level < 2 ? i === hole[0] : i === hole[0] && j === hole[1])) continue;
        const burnt = damage === 1 && Math.abs(i - hole[0]) + Math.abs(j - hole[1]) === 1, len = L / rows, lift = rows > 1 && j < rows - 1 && p.level === 0 ? 0.03 : 0;
        slab(slot, -W / 2 + W / cols * (i + 0.5), len * j, len + (j < rows - 1 ? 0.14 : 0.04), W / cols + 0.002, n + lift * (rows - 1 - j), t, { b: rows * cols > 3 ? 0 : 0.05, k: burnt ? C.scorch : j === 0 ? 0.88 : 1 });
      }
    });
    if (damage > 1) return;
    p.step(STEP.trim);
    if (p.level < 2) {
      for (let h = 0; h < 2; h++) p.at(0, 0, 0, h * Math.PI, () => { if (!(damage && p.level && h)) for (const s of [-1, 1]) slab('wood', s * (W / 2 + 0.05), -0.02, L + 0.06, 0.12, n, t + 0.14, small({ k: 0.92 })); });
      p.block(slot === 'thatch' ? 'thatch' : 'wood', 0, y + rise + (t + 0.05) / cos - 0.16, 0, W + 0.3, 0.24, slot === 'thatch' ? 0.6 : 0.3, small({ k: slot === 'thatch' ? 0.75 : 0.9 }));
    }
  });
}

/** A planked door with frame and step, on the wall whose outside is at z. */
export function door(p, x, y, z, { damage = 0, w = C.door.w, h = C.door.h } = {}) {
  if (damage > 1) { if (p.level > 1) return; p.step(STEP.trim); p.block('planks', x + 0.5, y + 0.12, z + 0.45, w, 0.1, h * 0.7, small({ ry: 0.5, rx: 0.06, k: 0.45 })); return; }
  if (p.level > 1) { p.step(STEP.trim); panel(p, 'planks', x, y, z + 0.07, w, h, 0.5); return; }
  p.step(STEP.rafters); panel(p, 'void', x, y, z + 0.05, w, h); // with the top of the wall, or the dark stands up over it
  p.step(STEP.trim); if (p.level) panel(p, 'planks', x - (damage ? 0.08 : 0), y, z + 0.09, w - 0.1, h - 0.05, 0.75); else p.block('planks', x - (damage ? 0.08 : 0), y, z + 0.07, w - 0.1, h - 0.05, 0.08, small({ rz: damage ? 0.07 : 0, k: [0.6, 0.85] }));
  for (const s of [-1, 1]) p.block('wood', x + s * (w / 2 + 0.08), y, z + 0.08, 0.16, h + 0.1, 0.18, small({ k: [0.6, 0.9] }));
  p.block('wood', x, y + h, z + 0.1, w + 0.45, 0.2, 0.24, small()).block('stone', x, y - 0.35, z + 0.35, w + 0.5, 0.35, 0.6, { b: 0.06 });
  if (p.near) for (const q of [0.45, 1.7]) p.block('iron', x - 0.15, y + q, z + 0.125, w - 0.45, 0.09, 0.03, small());
}

/** A window with shutters on a wall facing +z of the frame it is drawn in; the wall's face is at z. */
export function window_(p, x, y, z, { damage = 0, w = 0.8, h = 0.95, shutters = true } = {}) {
  if (damage > 1 || p.level > 1) return;
  p.step(STEP.trim); panel(p, 'void', x, y, z + 0.035, w, h);
  if (p.near) p.block('wood', x, y - 0.12, z + 0.09, w + 0.22, 0.12, 0.18, small()).block('wood', x, y + h, z + 0.07, w + 0.18, 0.11, 0.14, small());
  if (p.near) p.block('wood', x, y, z + 0.045, 0.07, h, 0.03, small());
  if (shutters) for (const s of [-1, 1]) {
    if (damage && s > 0) { if (p.R() < 0.5) p.block('planks', x + s * (w * 0.75 + 0.1), y - 0.3, z + 0.07, w / 2, h, 0.07, small({ rz: -0.45, k: 0.5 })); continue; }
    p.block('planks', x + s * (w * 0.75 + 0.06), y, z + 0.055, w / 2, h, 0.07, small({ k: damage ? 0.5 : 0.95 }));
  }
}

/** A ragged blot laid on any surface: map(s, t) takes metres right and up on that surface to a point just proud of it (s cross t faces out). */
export function blot(p, slot, map, w, h, o = {}) {
  const n = p.level > 1 ? 3 : p.level ? 6 : 11, edge = Array.from({ length: n }, () => between(p, 0.7, 1.2));
  p.sheet(slot, (u, v) => { const a = -u * Math.PI * 2, r = edge[Math.round(u * n) % n] * (0.02 + 0.98 * v); return map(Math.cos(a) * r * w / 2, Math.sin(a) * r * h / 2); }, { nu: n, nv: 1, w, h, one: true, ...o });
}

/** Soot on a wall facing +z: a near-black ragged burn with a tongue licking up, big enough to read from 60 m. */
export function scorch(p, x, y, z, w, h) {
  if (p.level > 1) return; p.step(STEP.trim);
  blot(p, 'void', (s, t) => [x + s, y + h * 0.45 + t, z + 0.03], w * 1.05, h * 0.9);
  if (!p.level) blot(p, 'void', (s, t) => [x + w * 0.12 + s, y + h * 0.9 + t, z + 0.05], w * 0.45, h * 0.85);
}

/** A heap of fallen stone and burnt timber round (x, z), no wider than r. */
export function rubble(p, x, z, r, n = 9) {
  p.step(STEP.trim);
  for (let i = 0; i < (p.level > 1 ? 1 : p.level ? Math.ceil(n * 0.5) : n); i++) {
    const a = p.R() * 6.283, q = p.R() * r * 0.7, s = between(p, 0.25, 0.55) * (p.level > 1 ? 2 : 1);
    p.block(i % 4 === 3 ? 'wood' : 'rubble', x + Math.cos(a) * q, -0.1, z + Math.sin(a) * q * 0.7, i % 4 === 3 ? s * 3 : s * 1.4, s * (i % 4 === 3 ? 0.4 : 0.9), i % 4 === 3 ? 0.18 : s, small({ ry: a, rz: between(p, -0.4, 0.4), k: i % 4 === 3 ? C.charred : 0.85 }));
  }
}

/** A flag on a pole from (x, y, z), h tall. Returns the point at its top. */
export function flagPole(p, x, y, z, h, { size = 1.3, damage = 0 } = {}) {
  p.step(STEP.trim); const top = y + (damage > 1 ? h * 0.6 : h);
  beam(p, 'wood', [x, y, z], [x, top, z], 0.06);
  if (p.level < 2) p.sheet('banner', (u, v) => [x + u * size, top - 0.05 - u * 0.16 * size - v * size * 0.55 * (1 - u * 0.55), z + Math.sin(u * 6) * 0.14 * u * size], { nu: p.level ? 4 : 8, nv: 2, w: size, h: size * 0.55 });
  else p.sheet('banner', (u, v) => [x + u * size, top - v * size * 0.55, z], { nu: 1, nv: 1 });
  return [x, top, z];
}

/** A smooth egg-shaped lump, centred at (x, y, z) with half sizes a, b, c. */
export function ball(p, slot, x, y, z, a, b, c, o = {}) {
  const m = p.level ? 4 : 6, prof = Array.from({ length: m + 1 }, (_, i) => { const q = -Math.PI / 2 + Math.PI * i / m; return [Math.max(0.01, Math.cos(q)), b * Math.sin(q)]; });
  return p.drum(slot, x, y, z, prof.map(([r, h]) => [r * a, h]), { seg: p.level ? 6 : 12, sz: c / a, ...o });
}

/** A barrel standing at (x, y, z). */
export function barrel(p, x, y, z, r = 0.42, h = 1) {
  if (p.level > 1) return p.block('wood', x, y, z, r * 1.8, h, r * 1.8);
  const seg = p.level ? 7 : 10;
  p.drum('wood', x, y, z, [[r * 0.82, 0], [r, h * 0.5], [r * 0.82, h], [0, h]], { seg, k: [0.65, 0.95, 1, 0.8] });
  if (p.near) for (const q of [0.18, 0.76]) p.drum('iron', x, y + h * q, z, [[r * 0.97, 0], [r * 0.97, 0.07]], { seg });
  return p;
}
