// The town: two houses, the well, the market, the granary, barracks, archery range, stables and the siege workshop.
import { BUILDINGS, STEP, small, between, beam, later, walls, panel, gable, gableRoof, fallen, ball, blot, door, window_, scorch, rubble, flagPole, barrel } from './buildings_parts.js';

const TAU = Math.PI * 2, C = BUILDINGS;
const base = (p, x, z, w, d, top = 0.3) => { p.step(STEP.base); p.block(p.level > 1 ? 'dark' : 'stone', x, -C.deep, z, w, C.deep + top, d, { b: 0.06, k: [0.6, 0.85] }); };
/** An upright timber with a little darkness at its foot. */
const post = (p, x, z, y, h, t = 0.22, damage = 0) => p.block('wood', x, y, z, t, damage > 1 ? h * between(p, 0.45, 1) : h, t, small({ k: damage > 1 ? [C.charred, C.charred * 1.4] : [0.65, 1] }));

/** The timber frame on a plaster box: corner posts, studs, rails and braces, on all four sides. */
function frame(p, x, z, w, d, y, h, damage, braces = true) {
  if (p.level > 1) return;
  const k = damage > 1 ? C.charred : 0.82;
  for (const [cx, cz, len, a] of [[x, z + d / 2, w, 0], [x, z - d / 2, w, Math.PI], [x + w / 2, z, d, Math.PI / 2], [x - w / 2, z, d, -Math.PI / 2]]) p.at(cx, y, cz, a, () => {
    const n = Math.max(1, Math.round(len / (p.level ? 3.5 : 1.9)));
    p.step(STEP.frame); post(p, len / 2, 0, 0, h, 0.26, damage); for (let i = 1; i < n; i++) post(p, -len / 2 + len * i / n, 0.01, 0, h, 0.15, damage); // the other corner is the next side's
    if (damage > 1) return;
    p.step(STEP.walls); if (p.level) panel(p, 'wood', 0, 0.02, 0.1, len, 0.17, k); else p.block('wood', 0, 0.02, 0.02, len, 0.17, 0.16, small({ k }));
    p.block('wood', 0, h - 0.12, 0.02, len, 0.17, 0.16, small({ k }));
    if (braces && p.near) for (const s of [-1, 1]) beam(p, 'wood', [s * (len / 2 - 0.1), 0.15, 0.06], [s * (len / 2 - len / n + 0.1), h - 0.15, 0.06], 0.065, { k });
  });
}

/** floor: where the stack starts when it is inside open walls, so it never stands on air while the house goes up */
function chimney(p, x, z, y, top, damage, floor) {
  if (p.level > 1) { if (damage < 2) { p.step(STEP.roof); p.block('stone', x, y, z, 0.75, top - y, 0.75); } return; }
  p.step(STEP.walls); const h = (damage > 1 ? top * 0.72 : top) - y;
  if (floor !== undefined && damage < 2) p.block('stone', x, floor, z, 0.72, y - floor, 0.72, small({ k: [0.6, 0.85] }));
  p.block('stone', x, y, z, 0.8, h * 0.55, 0.8, { b: 0.05, k: [0.7, 0.9] }); p.step(STEP.roof); p.block('stone', x, y + h * 0.55, z, 0.7, h * 0.45, 0.7, { b: 0.05, k: [0.9, damage ? 0.5 : 1] });
  if (damage > 1 || p.level > 1) return;
  p.step(STEP.trim); p.block('dark', x, y + h, z, 0.9, 0.18, 0.9, small()).sheet('void', (u, v) => [x + (u - 0.5) * 0.45, y + h + 0.2, z + (0.5 - v) * 0.45], { nu: 1, nv: 1, one: true });
}

export const house = (p, o) => ((o.seed >> 1) & 1 ? houseBig : houseSmall)(p, o); // the seed picks, apart from the side the chimney takes

function houseSmall(p, { damage, seed }) {
  const w = between(p, 4.4, 4.8), d = between(p, 3.8, 4.1), y = 0.75, h = 2.35, rise = between(p, 2.3, 2.6), side = seed % 2 ? 1 : -1, thatch = p.R() < 0.4, extra = p.R(), z = 0;
  const slot = thatch ? 'thatch' : 'roof', fz = z + d / 2;
  base(p, 0, z, w + 0.25, d + 0.25, y);
  walls(p, { slot: 'plaster', z, w, d, y, h, damage }); frame(p, 0, z, w, d, y, h, damage);
  gableRoof(p, { slot, z, w, d, y: y + h, rise, over: 0.4, side: 0.3, damage, floor: y });
  if (damage < 2 && p.near) { p.step(STEP.rafters); for (const s of [-1, 1]) p.at(s * (w / 2 + 0.03), y + h, z, s * Math.PI / 2, () => { p.block('wood', 0, 0, 0, 0.16, rise - 0.1, 0.08, small()).block('wood', 0, rise * 0.42, 0.01, d * 0.56, 0.14, 0.08, small()); if (s === side && p.near) window_(p, 0, 0.1, 0.02, { w: 0.55, h: 0.6, shutters: false }); }); }
  chimney(p, side * (w / 2 - 0.55), z - d / 2 + 0.7, y + h - 0.2, y + h + rise + 0.55, damage, y);
  door(p, -side * 0.9, y - 0.35, fz, { damage, h: 2.45 });
  window_(p, side * 1.15, y + 0.75, fz, { damage });
  for (const s of [-1, 1]) p.at(s * w / 2, 0, z, s * Math.PI / 2, () => window_(p, 0, y + 0.8, 0, { damage }));
  if (p.level > 1) { /* far off the dormer and lean-to are too small to see */ } else if (damage < 2 && extra < 0.34) { // a dormer
    const dp = later(p, STEP.trim);
    p.at(side * 1.0, y + h + 0.45, fz - 0.75, Math.PI / 2, () => { walls(dp, { slot: 'plaster', w: 1.2, d: 1.1, y: 0, h: 0.85, damage, even: true }); gableRoof(dp, { slot, w: 1.2, d: 1.1, y: 0.85, rise: 0.55, over: 0.18, side: 0.15, damage: 0, rafters: false, t: 0.12 }); });
    window_(p, side * 1.0, y + h + 0.55, fz - 0.15, { damage, w: 0.55, h: 0.55, shutters: false });
  } else if (extra < 0.67) { // a lean-to for wood
    const lx = side * (w / 2 + 0.45);
    p.step(STEP.frame); for (const q of [-1, 1]) post(p, lx + side * 0.35, z + q * 1.1, -0.1, 1.95, 0.16, damage);
    p.step(STEP.roof); if (damage < 2) p.block(slot, lx - side * 0.03, 2.05, z, 1.15, 0.14, 2.5, small({ rz: -side * 0.36 }));
    p.step(STEP.trim); if (p.level === 1) p.block('wood', lx - 0.03, 0, z, 0.9, 0.55, 1.8, small()); if (p.near) for (let i = 0; i < 6; i++) beam(p, 'wood', [lx - 0.35 + (i % 3) * 0.32 + (i > 2 ? 0.16 : 0), 0.18 + (i > 2 ? 0.3 : 0), z - 0.9], [lx - 0.35 + (i % 3) * 0.32 + (i > 2 ? 0.16 : 0), 0.18 + (i > 2 ? 0.3 : 0), z + 0.9], 0.14, { open: false, k: between(p, 0.7, 1) });
  } else if (damage < 2) { p.step(STEP.trim); barrel(p, side * (w / 2 - 0.5), 0, fz + 0.55); p.block('flag', side * 1.15, y + 0.42, fz + 0.2, 0.95, 0.16, 0.26, small({ k: 0.8 })); }
  if (damage === 1) { scorch(p, side * 1.1, y + 0.9, fz + 0.1, 1.6, 1.3); rubble(p, -side * 1.45, fz + 0.35, 0.7, 4); }
  if (damage > 1) { rubble(p, side * 0.9, fz + 0.3, 1.0); rubble(p, -1.0, z - 0.3, 1.2, 7); }
  return { door: [-side * 0.9, 0, fz + 0.8], smoke: damage > 1 ? [0, 1, z] : [side * (w / 2 - 0.55), y + h + rise + 0.85, z - d / 2 + 0.7], flag: undefined };
}

function houseBig(p, { damage, seed }) {
  const w = between(p, 4.6, 4.85), d = between(p, 3.75, 3.95), y = 0.7, h1 = 2.75, h2 = 2.35, jut = 0.45, rise = between(p, 2.8, 3.2), side = seed % 2 ? 1 : -1, z = -0.25, fz = z + d / 2, Y = y + h1 + 0.2;
  const thatch = p.R() < 0.25, slot = thatch ? 'thatch' : 'roof', uz = z + jut / 2, ud = d + jut;
  base(p, 0, z, w + 0.25, d + 0.25, y);
  // the ground floor is stone and timber, the floor above plaster, carried out over the door on beam ends
  walls(p, { slot: 'stone', z, w, d, y, h: h1, damage });
  if (damage < 2 && p.level < 2) { p.step(STEP.rafters); p.block('wood', 0, y + h1, uz, w + 0.3, 0.22, ud + 0.1, small({ k: 0.75 }));
    for (let i = 0; i < (p.level ? 4 : 7); i++) { const x = -w / 2 + 0.25 + (w - 0.5) * i / (p.level ? 3 : 6); p.block('wood', x, y + h1 - 0.22, fz + jut * 0.5, 0.2, 0.22, jut + 0.2, small({ k: 0.7 })); if (p.near && i % 2 === 0) beam(p, 'wood', [x, y + h1 - 0.85, fz + 0.04], [x, y + h1 - 0.15, fz + jut * 0.8], 0.06, { k: 0.7 }); } }
  const up = later(p, STEP.rafters);
  walls(up, { slot: 'plaster', z: uz, w: w + 0.3, d: ud, y: p.level > 1 ? y + h1 : Y, h: damage > 1 ? h2 * 0.6 : h2, damage }); frame(up, 0, uz, w + 0.3, ud, Y, h2, damage);
  gableRoof(p, { slot, z: uz, w: w + 0.3, d: ud, y: Y + h2, rise, over: 0.32, side: 0.2, damage, floor: y + h1 + 0.2 });
  if (damage < 2 && p.level < 2) { p.step(STEP.rafters); if (p.near) for (const s of [-1, 1]) p.at(s * (w / 2 + 0.18), Y + h2, uz, s * Math.PI / 2, () => { p.block('wood', 0, 0, 0, 0.18, rise - 0.1, 0.08, small()).block('wood', 0, rise * 0.45, 0.01, ud * 0.52, 0.15, 0.08, small()); window_(p, -0.8, 0.18, 0.02, { w: 0.5, h: 0.6, shutters: false, damage }); window_(p, 0.8, 0.18, 0.02, { w: 0.5, h: 0.6, shutters: false, damage }); }); }
  chimney(p, side * (w / 2 - 0.7), z - d / 2 + 0.8, y + h1, Y + h2 + rise + 0.6, damage, y);
  door(p, -side * 1.0, y - 0.35, fz, { damage, h: 2.6, w: 1.4 });
  for (const x of [1.15]) window_(p, side * x, y + 0.9, fz, { damage });
  for (const x of [-1.2, 1.2]) window_(p, x, Y + 0.75, uz + ud / 2, { damage });
  for (const s of [-1, 1]) p.at(s * w / 2, 0, z, s * Math.PI / 2, () => window_(p, 0, y + 0.9, 0, { damage }));
  for (const s of [-1, 1]) p.at(s * (w / 2 + 0.15), 0, uz, s * Math.PI / 2, () => window_(p, 0, Y + 0.75, 0, { damage }));
  if (damage < 2) {
    p.step(STEP.trim);
    if (p.level < 2) { beam(p, 'iron', [-side * 0.3, y + 2.6, fz], [-side * 0.3, y + 2.6, fz + 1.0], 0.035); p.block('flag', -side * 0.3, y + 1.85, fz + 0.75, 0.06, 0.65, 0.65, small()); barrel(p, side * (w / 2 - 0.45), 0, fz + 0.65); p.block('wood', side * 1.0, 0, fz + 0.6, 1.3, 0.45, 0.4, small()); }
  }
  if (damage === 1) { scorch(p, side * 1.1, y + 0.6, fz + 0.1, 1.8, 1.7); scorch(p, -side * 0.9, Y + 0.2, uz + ud / 2 + 0.1, 1.6, 1.6); rubble(p, -side * 1.8, fz + 0.5, 0.8, 5); }
  if (damage > 1) { rubble(p, side * 1.1, fz + 0.3, 1.1, 11); rubble(p, -1.3, fz + 0.1, 1.0, 8); rubble(p, 0.5, z, 1.5, 7); }
  return { door: [-side * 1.0, 0, fz + 0.9], smoke: damage > 1 ? [0, 1.2, z] : [side * (w / 2 - 0.7), Y + h2 + rise + 0.95, z - d / 2 + 0.8], flag: undefined };
}

export function well(p, { damage }) {
  const R = 1.15, H = 1.05, far = p.level > 1, seg = far ? 7 : p.level ? 10 : 18;
  p.step(STEP.base); if (!far) p.drum('dark', 0, -C.deep, 0, [[R + 0.32, 0], [R + 0.32, C.deep + 0.14], [0, C.deep + 0.14]], { seg, k: 0.85 });
  p.step(STEP.walls);
  if (damage < 2) { p.drum('stone', 0, far ? -C.deep : 0.12, 0, far ? [[R, 0], [R, C.deep + H], [R - 0.38, C.deep + H], [0, C.deep + H - 0.35]] : [[R, 0], [R, H - 0.3], [R + 0.1, H - 0.28], [R + 0.1, H - 0.08], [R - 0.38, H - 0.08], [R - 0.38, 0]], { seg: far ? 6 : seg, k: far ? [0.9, 0.9, 1, 0.3] : [0.7, 0.95, 1, 1, 0.9, 0.3] }); }
  else for (let i = 0; i < 6; i++) { const h = i % 3 ? between(p, 0.2, 0.55) : H - 0.15, a = { a0: i / 6 * TAU, a1: (i + 1) / 6 * TAU, seg: far ? 1 : 3 }; p.drum('stone', 0, 0, 0, far ? [[R, -C.deep], [R, h]] : [[R, 0], [R, h], [R - 0.34, h], [R - 0.34, 0]], { ...a, k: far ? [0.7, 1] : [0.7, 1, 0.8, 0.4] }); }
  if (!far) p.drum('void', 0, 0.3, 0, [[R - 0.36, 0], [0.01, 0.01]], { seg });
  // tall posts and a narrow roof, so the winch, the rope and the bucket show from above
  p.step(STEP.frame); for (const s of [-1, 1]) post(p, s * 1.12, 0, 0.1, 2.85, 0.2, damage);
  if (damage < 2) {
    if (!far) { p.step(STEP.rafters); beam(p, 'wood', [-1.1, 2.3, 0], [1.1, 2.3, 0], 0.09); beam(p, 'planks', [-0.55, 2.3, 0], [0.55, 2.3, 0], 0.2, { seg: p.level ? 6 : 10 }); beam(p, 'iron', [1.1, 2.3, 0], [1.45, 2.3, 0], 0.04); beam(p, 'iron', [1.43, 2.3, 0], [1.43, 1.92, 0.22], 0.04); beam(p, 'iron', [1.43, 1.92, 0.22], [1.62, 1.92, 0.22], 0.04);
      p.step(STEP.trim); beam(p, 'hide', [0, 2.25, 0.22], [0, 1.82, 0.22], 0.032); for (const s of p.near ? [-1, 1] : []) beam(p, 'iron', [s * 0.3, 1.55, 0.22], [0, 1.84, 0.22], 0.022);
      p.drum('planks', 0, 1.1, 0.22, [[0, 0], [0.25, 0], ...(p.near ? [[0.33, 0.48], [0.28, 0.48], [0.27, 0.4]] : [[0.33, 0.48]])], { seg: p.level ? 6 : 12, k: p.near ? [0.8, 0.85, 1, 0.9, 0.5] : 0.9 }); if (p.near) p.drum('cloth', 0, 1.5, 0.22, [[0.27, 0], [0.01, 0.005]], { seg: 12 });
      if (p.near) p.drum('iron', 0, 1.38, 0.22, [[0.33, 0], [0.34, 0.06]], { seg: 12 }); }
    gableRoof(p, { z: far && damage ? 0.18 : 0, w: 2.2, d: 1.1, y: 2.87, rise: 0.6, over: 0.18, side: 0.1, damage: far ? 0 : damage, gables: far ? null : 'planks', rafters: p.near && damage > 0, t: 0.12 });
  } else { rubble(p, 0.3, 0.6, 0.65, 7); p.block('roof', -0.7, 0.05, -0.9, 1.6, 0.12, 0.9, small({ rx: 0.25, ry: 0.5, k: 0.5 })); }
  return { door: [0, 0, R + 0.35], smoke: undefined, flag: undefined };
}

function stall(p, x, z, ry, kind, damage) {
  p.at(x, 0, z, ry, () => {
    const far = p.level > 1;
    p.step(STEP.base); p.block('dark', 0, -C.deep, 0, 2.8, C.deep + 0.06, 2.1, small({ k: 0.8 }));
    p.step(STEP.frame); if (far) post(p, 0, -0.9, 0, 2.9, 0.2, damage); else for (const s of [-1, 1]) { post(p, s * 1.25, 0.9, 0, 2.25, 0.15, damage); post(p, s * 1.25, -0.9, 0, 2.9, 0.15, damage); }
    p.step(STEP.walls); if (damage < 2 || kind !== 1) p.block('planks', 0, 0.06, 0.65, 2.5, 0.9, 0.6, small({ k: [0.7, 1] }));
    // the awning: striped in the team's quieter cloth, sagging a little, with a hanging edge
    p.step(STEP.roof);
    const n = far ? 3 : 5, W = 2.9;
    for (let i = 0; i < n; i++) {
      if (damage > 1 && i !== 0 && i !== (far ? 1 : 3) || damage === 1 && i === (far ? 1 : 3)) continue;
      if (damage > 1) { // torn down: the cloth lies rumpled over the counter's ruin
        p.sheet(i ? 'hide' : 'cloth', (u, v) => [-W / 2 + W * (i ? 0.55 : 0.05) + u * W * 0.4, 0.1 + 0.3 * Math.abs(Math.sin(u * 7 + v * 5 + i)) * (1 - v), -0.6 + v * 1.9], { nu: far ? 1 : 3, nv: far ? 1 : 4, w: 1.2, h: 1.9, vary: 0.4 }); continue; }
      const slot = i % 2 ? 'hide' : 'cloth', u0 = -W / 2 + W * i / n, s = W / n;
      p.sheet(slot, (u, v) => [u0 + u * s, 3.05 - v * 0.68 - 0.12 * Math.sin(v * Math.PI), -1.05 + v * 2.45], { nu: 1, nv: far ? 1 : 4, w: s, h: 2.6, vary: damage && i === 2 ? 0.55 : 0.03 });
      if (!far) p.sheet(slot, (u, v) => [u0 + u * s, 2.37 - v * (0.2 + 0.14 * Math.sin(u * Math.PI)), 1.4], { nu: p.level ? 2 : 4, nv: 1, w: s, h: 0.3 });
    }
    if (far) return;
    p.step(STEP.trim);
    if (p.near) p.block('wood', 0, 0.96, 0.67, 2.65, 0.1, 0.75, small());
    if (damage > 1) { rubble(p, 0, 0.3, 1.2, 5); return; }
    for (let i = 0; i < (p.near ? 9 : 4); i++) { const gx = -1.0 + (p.near ? i * 0.25 : i * 0.66), slot = kind === 0 ? (i % 3 ? 'thatch' : 'flag') : kind === 1 ? (i % 2 ? 'hide' : 'wood') : (i % 3 ? 'iron' : 'plaster'); p.block(slot, gx, p.near ? 1.04 : 0.94, 0.6 + (i % 2) * 0.2, p.near ? 0.24 : 0.5, between(p, 0.12, 0.3), 0.24, small({ ry: between(p, -0.6, 0.6) })); }
  });
}
/** A full sack, slumped. */
const sack = (p, x, y, z) => p.drum('hide', x, y, z, [[0.3, 0], [0.42, 0.25], [0.28, 0.65], [0.09, 0.76], [0.14, 0.9]], { seg: p.level ? 6 : 9, k: [0.65, 0.95, 1, 0.7, 0.9] });
const crate = (p, x, y, z, s, ry) => { p.block('planks', x, y, z, s, s, s, small({ ry, k: [0.7, 1] })); if (p.near) p.block('wood', x, y + s, z, s + 0.08, 0.07, s + 0.08, small({ ry })); };

export function market(p, { damage, seed }) {
  stall(p, -2.35, 0.5, -0.6, seed % 3, damage); stall(p, 0, -2.2, 0, (seed + 1) % 3, damage); stall(p, 2.35, 0.5, 0.6, (seed + 2) % 3, damage);
  p.step(STEP.trim);
  if (p.level < 2) {
    crate(p, -0.95, 0, 1.6, 0.7, 0.3); crate(p, -0.8, 0.7, 1.6, 0.46, -0.2); crate(p, -0.2, 0, 2.1, 0.55, -0.4); sack(p, 0.9, 0, 1.7); sack(p, 1.3, 0, 2.4); sack(p, 0.5, 0, 2.7); barrel(p, -1.6, 0, 2.9); barrel(p, 2.1, 0, 2.9, 0.36, 0.85);
    if (p.near) { crate(p, -0.6, 0, 3.3, 0.6, 0.7); barrel(p, -2.7, 0, -2.0); sack(p, 2.4, 0, -1.9); }
  } else { crate(p, -0.9, 0, 1.8, 0.8, 0.3); crate(p, 0.9, 0, 2.1, 0.8, 0); }
  if (damage === 1) rubble(p, 0.3, 1.8, 0.9, 4);
  return { door: [0, 0, 1.4], smoke: undefined, flag: flagPole(p, -0.3, 0, -0.2, 3.8, { damage, size: 0.9 }) };
}

export function granary(p, { damage }) {
  const R = 2.5, Y = 1.35, H = 2.7, far = p.level > 1, seg = far ? 8 : p.level ? 14 : 24, TOP = Y + H + 2.9;
  p.step(STEP.base);
  // staddle stones: stems with mushroom caps that rats cannot climb over
  const feet = far ? 4 : 7;
  for (let i = 0; i < feet; i++) { const a = (i + 0.5) / feet * TAU, r = i === feet - 1 && !far ? 0 : R * 0.72, x = Math.cos(a) * r, z = Math.sin(a) * r - 0.2;
    p.drum('stone', x, -C.deep, z, far ? [[0.35, 0], [0.45, C.deep + Y - 0.3], [0, C.deep + Y - 0.3]] : [[0.42, 0], [0.26, C.deep + 0.8], [0.62, C.deep + 0.85], [0.5, C.deep + 1.1], [0, C.deep + 1.12]], { seg: far ? 4 : p.level ? 6 : 9, k: far ? 0.8 : [0.6, 0.8, 0.75, 1, 0.9] }); }
  p.at(0, 0, -0.2, 0, () => {
    p.step(STEP.frame); p.drum('wood', 0, Y - 0.25, 0, [[0, 0], [R + 0.12, 0], [R + 0.12, 0.3], [0, 0.3]], { seg, k: 0.75 });
    if (!far) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; post(p, Math.cos(a) * (R + 0.02), Math.sin(a) * (R + 0.02), Y, H, 0.17, damage); }
    p.step(STEP.walls);
    if (damage < 2 && far) p.drum('planks', 0, Y, 0, [[R - 0.1, 0], [R + 0.05, H / 2]], { seg, k: [0.75, 1] }).drum('planks', 0, Y + H / 2, 0, [[R + 0.05, 0], [R - 0.05, H / 2]], { seg, k: [1, 0.8] });
    else if (damage < 2) { // boarded round in eight lengths, inside and out: they go up to different heights and are topped up with the rafters, the floor open between them
      for (let i = 0; i < 8; i++) {
        const u = [0.3, 0.75, 0.45, 0.15, 0.9, 0.55, 0.25, 0.65][i], a = { a0: i / 8 * TAU, a1: (i + 1) / 8 * TAU, seg: p.level ? 2 : 3 };
        for (const [n, y0, y1] of [[STEP.walls, 0, H * u], [STEP.rafters, H * u, H]]) { p.step(n); p.drum('planks', 0, Y, 0, [[R, y0], [R, y1]], { ...a, k: [0.75 + 0.25 * y0 / H, 0.75 + 0.25 * y1 / H] }).drum('planks', 0, Y, 0, [[R - 0.14, y1], [R - 0.14, y0]], { ...a, k: 0.55 }); }
      }
      p.step(STEP.walls); p.drum('wood', 0, Y + 0.3, 0, [[R + 0.06, 0], [R + 0.06, 0.16]], { seg, k: 0.8 });
      p.step(STEP.rafters); p.drum('wood', 0, Y + 2.2, 0, [[R + 0.06, 0], [R + 0.06, 0.16]], { seg, k: 0.8 });
    }
    else for (let i = 0; i < 8; i++) { const a = { a0: i / 8 * TAU, a1: (i + 1) / 8 * TAU, seg: far ? 1 : 3 }, h = between(p, 0.4, 1.9); p.drum('planks', 0, Y, 0, [[R, 0], [R, h]], { ...a, k: i % 3 ? 0.8 : 0.3 }).drum('planks', 0, Y, 0, [[R - 0.15, h], [R - 0.15, 0]], { ...a, k: 0.35 }); }
    if (damage < 2) {
      p.step(far ? STEP.walls : STEP.roof); p.drum('planks', 0, Y + H - 0.03, 0, [[R - 0.08, 0], [0, 0]], { seg, k: 0.6 }); // the loft floor comes with the thatch: before it you see down to the boards
      const prof = [[R + 0.8, Y + H - 0.3], [R + 0.72, Y + H], [R * 0.6, Y + H + 1.55], [0.12, TOP]];
      if (!far) { p.step(STEP.rafters); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.2; beam(p, 'wood', [Math.cos(a) * (R + 0.3), Y + H - 0.1, Math.sin(a) * (R + 0.3)], [0, TOP - 0.3, 0], 0.07); } }
      p.step(STEP.roof);
      if (!damage) { p.drum('thatch', 0, 0, 0, far ? [prof[0], prof[3]] : prof, { seg, k: far ? [0.8, 1] : [0.6, 0.85, 1, 0.9] }); if (!far) p.drum('thatch', 0, 0, 0, [[R * 0.78, Y + H + 0.95], [R * 0.45, Y + H + 1.95], [0.14, TOP + 0.12]], { seg, k: [0.75, 1, 1] }); }
      else for (let i = 0; i < 8; i++) { const holed = i === 1 || i === 5, o = { a0: i / 8 * TAU, a1: (i + 1) / 8 * TAU, seg: far ? 1 : 3 }; p.drum('thatch', 0, 0, 0, holed ? prof.slice(0, 2) : prof, { ...o, k: i === 0 || i === 2 ? 0.4 : 0.9 }); if (!far) p.drum('void', 0, -0.1, 0, prof.slice().reverse(), o); }
      p.step(STEP.trim); p.drum('thatch', 0, TOP - 0.1, 0, [[0.36, 0], [0.22, 0.4], [0.02, 0.75]], { seg: far ? 5 : 10, k: 0.75 });
      // the door and the ladder up to it
      p.block('void', 0, Y + 0.05, R - 0.03, 1.3, 2.2, 0.14, small());
      if (!far) { p.block('planks', damage ? 0.5 : 0, Y + 0.1, R + 0.09, 1.1, 2.05, 0.09, small({ rz: damage ? -0.18 : 0, k: 0.8 })); for (const s of [-1, 1]) p.block('wood', s * 0.75, Y, R + 0.08, 0.18, 2.35, 0.2, small()); p.block('wood', 0, Y + 2.3, R + 0.1, 1.75, 0.2, 0.26, small()); }
    } else { p.step(STEP.roof); p.drum('thatch', 0.3, 0.05, 2.0, [[1.4, 0], [0.9, 0.5], [0.05, 0.75]], { seg: far ? 5 : 10, k: 0.45 }); rubble(p, -1.4, 2.2, 1.4); rubble(p, 1.6, -0.8, 1.4, 7); }
    if (!far && damage < 2) { p.step(STEP.trim); for (const s of [-1, 1]) beam(p, 'wood', [s * 0.45, -0.1, R + 1.38], [s * 0.45, Y + 0.45, R + 0.1], 0.07); for (let i = 1; i < 6; i++) p.block('wood', 0, i * 0.27 - 0.05, R + 1.38 - (i * 0.27 + 0.1) * 0.69, 0.85, 0.07, 0.14, small()); sack(p, 1.6, 0, R + 0.3); sack(p, 2.3, 0, R - 0.3); }
  });
  return { door: [0, 0, R + 1.3], smoke: damage > 1 ? [0, 1.6, -0.2] : undefined, flag: undefined };
}

export function barracks(p, { damage }) {
  const w = 7.4, d = 3.7, y = 0.9, h = 2.7, rise = 2.6, z = -0.75, fz = z + d / 2, far = p.level > 1, down = damage > 1;
  base(p, 0, z, w + 0.4, d + 0.4, y);
  // the frame goes up first and the stone rises between it in two courses, so half built it is posts and low walls
  if (!far) { p.step(STEP.frame); for (const x of [-3.68, -1.3, 1.3, 3.68]) for (const s of p.level ? [1] : [-1, 1]) post(p, x, z + s * (d / 2 - 0.02), y - 0.1, h + 0.12, 0.28, damage); }
  walls(p, { slot: 'stone', z, w, d, y, h, damage, t: 0.36 });
  if (!down && !far) {
    for (const x of [-3.63, 3.63]) for (const s of p.level ? [1] : [-1, 1]) { p.step(STEP.walls); p.block('stone', x, 0, z + s * (d / 2 + 0.08), 0.6, 1.7, 0.45, { b: 0.06, k: [0.65, 0.95] }); p.step(STEP.rafters); p.block('stone', x, 1.7, z + s * (d / 2 + 0.06), 0.54, y + h - 2.05, 0.38, { b: 0.05 }); } }
  gableRoof(p, { z, w, d, y: y + h, rise, over: 0.3, side: 0.2, damage, gables: 'planks', floor: y });
  chimney(p, -w / 2 - 0.1, z, 0, y + h + rise + 0.5, damage);
  const up = later(p, STEP.rafters);
  door(up, 0, y - 0.6, fz, { damage, w: 1.9, h: 2.9 });
  for (const x of [-2.5, 2.5]) window_(up, x, y + 1.35, fz, { damage, w: 0.7, h: 0.85 });
  for (const s of [-1, 1]) up.at(s * w / 2, 0, z, s * Math.PI / 2, () => window_(up, 0, y + 1.1, 0, { damage }));
  p.step(STEP.trim);
  // great shields on the wall, the company's colours
  if (!far) for (let i = 0; i < 4; i++) { const x = [-3.0, -1.55, 1.55, 3.0][i]; if (damage && i % 3 === 1) continue;
    p.turn(x, down ? 0.3 : y + 0.75, fz + (down ? 0.7 : 0.1), Math.PI / 2 - (down ? 0.5 : 0), 0, 0, () => { p.drum('flag', 0, 0, 0, [[0.52, 0], [0.45, 0.1], [0, 0.13]], { seg: p.level ? 7 : 12, sz: 1.12 }); if (p.near) p.drum('iron', 0, 0.11, 0, [[0.14, 0], [0, 0.1]], { seg: 7 }); }); }
  // in the yard: a training dummy, and a long rack of pikes and swords
  const dx = -2.6, dz = fz + 2.0, rz = fz + 1.9;
  if (!far) {
    post(p, dx, dz, 0, 2.5, 0.2, damage);
    if (!down) { p.drum('thatch', dx, 0.85, dz, [[0.26, 0], [0.45, 0.45], [0.36, 0.95], [0, 1.05]], { seg: p.level ? 7 : 12 }); p.block('wood', dx, 1.62, dz, 1.7, 0.16, 0.16, small()); if (p.near) ball(p, 'thatch', dx, 2.2, dz, 0.3, 0.3, 0.3, { k: damage ? 0.4 : 1 }); else p.block('thatch', dx, 1.9, dz, 0.5, 0.55, 0.45, small());
      p.turn(dx - 0.75, 1.55, dz + 0.14, Math.PI / 2, 0, 0, () => p.drum('flag', 0, 0, 0, [[0.34, 0], [0, 0.09]], { seg: p.level ? 6 : 10 })); beam(p, 'iron', [dx + 0.78, 1.35, dz + 0.12], [dx + 0.95, 2.35, dz + 0.12], 0.045); }
    for (const x of [1.3, 3.8]) post(p, x, rz, 0, 1.6, 0.18, damage);
    if (!down) { p.block('wood', 2.55, 1.45, rz, 2.75, 0.13, 0.16, small()).block('wood', 2.55, 0.35, rz, 2.75, 0.11, 0.14, small());
      for (let i = 0; i < 7; i += p.level ? 2 : 1) { if (damage && i === 2) continue; const x = 1.55 + i * 0.33; beam(p, 'wood', [x, 0.05, rz + 0.45], [x, 2.85, rz - 0.2], 0.04); beam(p, 'iron', [x, 2.85, rz - 0.2], [x, 3.3, rz - 0.3], 0.1, { r1: 0.005 }); } }
    barrel(p, 0.85, 0, fz + 0.55);
    // the banner, hung from a crossbar on its own tall pole
    const bx = 3.55, bz = fz + 0.85; beam(p, 'wood', [bx, 0, bz], [bx, down ? 2 : 5.9, bz], 0.09);
    if (!down) { p.block('wood', bx, 5.55, bz + 0.06, 1.5, 0.12, 0.12, small()); p.sheet('flag', (u, v) => [bx + (u - 0.5) * 1.3, 5.55 - v * (2.5 - 0.45 * Math.abs(u - 0.5) * 2 * (damage ? 2 : 1)), bz + 0.14 + 0.07 * Math.sin(v * 5) * v], { nu: p.level ? 2 : 4, nv: p.level ? 2 : 4, w: 1.3, h: 2.5 });
      if (p.near) p.sheet('plaster', (u, v) => [bx + (u - 0.5) * 0.7 * Math.sin(Math.max(0.08, v) * Math.PI), 5.0 - v * 1.1, bz + 0.19], { nu: 1, nv: 2, one: true }); }
  } else if (!down) p.block('flag', 3.3, y + h - 2.1, fz + 0.3, 1.2, 2.1, 0.12, small());
  if (damage === 1) { scorch(p, 1.9, y + 0.4, fz + 0.06, 2.6, 2.3); scorch(p, -2.2, y + 1.0, fz + 0.06, 1.6, 1.6); rubble(p, -3.0, fz + 0.8, 1.0, 5); }
  if (down) { rubble(p, -2, fz + 0.9, 1.5, 11); rubble(p, 2, fz + 0.4, 1.5, 9); rubble(p, 0, z, 1.8, 9); }
  return { door: [0, 0, fz + 1.4], smoke: [-w / 2 - 0.1, down ? 4.8 : y + h + rise + 0.85, z], flag: flagPole(p, -3.95, 0, fz + 0.9, 6.2, { damage, size: 1.3 }) };
}

/** A round straw butt on a three-legged easel, facing +z, with arrows in it. */
function target(p, x, z, damage, down) {
  p.at(x, 0, z, 0, () => {
    const far = p.level > 1, seg = far ? 6 : p.level ? 10 : 18, R = 0.95, cy = down ? 0.3 : far ? 0.95 : 1.55; // no easel far off, so the butt rests on the ground
    if (!far) { p.step(STEP.frame); for (const s of [-1, 1]) beam(p, 'wood', [s * 0.95, -0.1, 0.35], [s * 0.2, down ? 1.0 : 2.5, -0.15], 0.07); beam(p, 'wood', [0, -0.1, -1.25], [0, down ? 1.0 : 2.5, -0.2], 0.07); }
    p.step(STEP.walls);
    p.turn(0, cy, down ? 0.7 : 0.1, down ? 0.25 : Math.PI / 2 - 0.12, 0, 0, () => {
      p.drum('thatch', 0, -0.14, 0, far ? [[R, 0], [R, 0.3], [0, 0.3]] : [[0, 0], [R - 0.08, 0], [R, 0.08], [R, 0.22], [R - 0.08, 0.3], [0, 0.3]], { seg, k: damage > 1 ? 0.4 : 1 });
      p.step(STEP.trim); const ring = (slot, r, lift) => p.drum(slot, 0, 0.16 + lift, 0, [[r, 0], [0, 0.005]], { seg });
      ring('hide', 0.72, 0); ring('flag', 0.52, 0.015); if (!far) { ring('hide', 0.34, 0.03); ring('flag', 0.16, 0.045); }
      if (far || down) return;
      for (let i = 0; i < (p.near ? 5 : 3); i++) { const ax = between(p, -0.45, 0.45), az = between(p, -0.45, 0.45), tip = [ax, 0.18, az], end = [ax + between(p, -0.12, 0.12), 0.85, az + between(p, -0.05, 0.2)]; beam(p, 'wood', tip, end, 0.018); beam(p, 'flag', [end[0] * 0.98 + tip[0] * 0.02, 0.68, end[2]], end, 0.05, { r1: 0.012 }); }
    });
  });
}

export function range(p, { damage }) {
  const far = p.level > 1;
  p.step(STEP.base); p.block('planks', -1.9, -C.deep, 1.55, 3.6, C.deep + 0.08, 3.3, small({ k: 0.7 }));
  // the shooting line: a chalked strip and knee-high pegs roped in the team's colour
  if (!far) p.block('plaster', 0.2, -0.1, -0.12, 7.4, 0.14, 0.24, small());
  if (!far) { p.step(STEP.frame); for (const x of p.near ? [0.2, 2.05, 3.9] : [0.2, 3.9]) post(p, x, 0.18, -0.1, 0.8, 0.14, damage); if (damage < 2) { p.step(STEP.trim); beam(p, 'flag', [0.2, 0.62, 0.18], [3.9, 0.62, 0.18], 0.04); } }
  // straw butts behind the targets: bales laid like bricks
  p.step(STEP.walls);
  if (far) p.sheet('thatch', (u, v) => [(u - 0.5) * 6.6, v * 1.3, -3.9], { nu: 1, nv: 1, w: 7.2, h: 1.3 });
  else if (p.level) for (const [x, z] of [[-2.2, -3.65], [0, -4.2], [2.2, -3.65]]) for (let j = 0; j < (damage > 1 ? 1 : 2); j++) p.block('thatch', x, j * 0.85, z, j ? 1.6 : 2.1, 0.85, 0.75, small({ k: j ? 1 : 0.85 }));
  else for (const [x, z] of [[-2.2, -3.65], [0, -4.2], [2.2, -3.65]]) for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { if (damage > 1 && j > 0 || damage === 1 && j === 2 && x > 0) continue; const q = j === 2 ? 0.55 : 1; p.block('thatch', x + (i - 0.5) * 1.05 * q, j * 0.6, z, 1.03, 0.6, 0.75, { b: 0.1, ry: between(p, -0.07, 0.07), k: between(p, 0.82, 1) }); }
  // the open shelter at the side, where bows and arrows wait out the rain
  p.at(-1.9, 0, 1.55, 0, () => {
    p.step(STEP.frame); for (const x of [-1.5, 1.5]) for (const z of far ? [1.35] : [-1.35, 1.35]) post(p, x, z, 0, 2.8, 0.24, damage);
    if (damage < 2 && !far) for (const z of [-1.35, 1.35]) p.block('wood', 0, 2.6, z, 3.3, 0.2, 0.2, small());
    gableRoof(p, { slot: 'thatch', w: 3.1, d: 2.8, y: 2.8, rise: 1.15, over: 0.3, side: 0.2, damage, gables: 'planks', t: 0.24 });
    if (!far) { p.step(STEP.walls); p.block('planks', 0, 0, -1.35, 3, damage > 1 ? 0.6 : 1.15, 0.12, small({ k: [0.65, 1] })); p.step(STEP.trim); barrel(p, -1.0, 0, -0.7, 0.35, 0.8); p.block('planks', 0.5, 0.75, -0.7, 1.5, 0.1, 0.55, small()); for (const x of [0, 1.0]) post(p, x, -0.7, 0, 0.75, 0.12); if (p.near && damage < 2) for (let i = 0; i < 6; i++) { beam(p, 'wood', [-1.0 + (i % 3 - 1) * 0.1, 0.8, -0.7 + (i > 2 ? 0.1 : -0.1)], [-1.0 + (i % 3 - 1) * 0.22, 1.5, -0.7 + (i > 2 ? 0.2 : -0.2)], 0.015); } }
  });
  [[-2.2, -2.7], [0, -3.2], [2.2, -2.7]].forEach(([x, z], i) => target(p, x, z, damage, damage > 1 ? i !== 1 : damage === 1 && i === 2));
  p.step(STEP.trim);
  if (damage && !far || damage > 1) rubble(p, 2.4, -1.4, 0.9, damage > 1 ? 9 : 3);
  if (damage > 1) rubble(p, -2, 2.2, 1.3);
  return { door: [-0.3, 0, 2.6], smoke: undefined, flag: flagPole(p, 2.6, 0, 2.6, 4.2, { damage, size: 0.9 }) };
}

/** A toy horse looking out over a half door at x: bright neck and head, ears, a dark mane and eyes. */
function horse(p, x, z, turn) {
  p.at(x, 0, z, turn, () => {
    const s = p.level ? 6 : 10;
    beam(p, 'flag', [0, 0.75, -0.75], [0, 1.95, 0.05], 0.36, { r1: 0.25, seg: s });
    ball(p, 'flag', 0, 2.0, 0.12, 0.3, 0.3, 0.32);
    beam(p, 'flag', [0, 2.02, 0.16], [0, 1.52, 0.86], 0.24, { r1: 0.17, seg: s });
    ball(p, 'flag', 0, 1.52, 0.86, 0.19, 0.19, 0.21);
    for (const e of [-1, 1]) { beam(p, 'flag', [e * 0.17, 2.18, 0.02], [e * 0.24, 2.6, -0.02], 0.1, { r1: 0.01 }); if (p.near) ball(p, 'void', e * 0.27, 2.08, 0.3, 0.06, 0.07, 0.06); }
    beam(p, 'iron', [0, 1.18, -0.77], [0, 2.3, -0.1], 0.08);
  });
}
/** A saddle astride a rail that runs along x: seat, horn, two flaps and a team blanket. */
function saddle(p, x, y, z) {
  p.block('cloth', x, y - 0.05, z, 0.66, 0.1, 0.56, small());
  for (const s of [-1, 1]) p.block('planks', x, y - 0.4, z + s * 0.27, 0.5, 0.44, 0.08, small({ rx: -s * 0.18, k: 0.75 }));
  if (p.near) { ball(p, 'wood', x, y + 0.1, z, 0.34, 0.14, 0.22, { k: 0.6 }); ball(p, 'wood', x + 0.3, y + 0.24, z, 0.09, 0.14, 0.14, { k: 0.5 }); } else p.block('wood', x, y + 0.04, z, 0.6, 0.18, 0.4, small({ k: 0.6 }));
}

export function stables(p, { damage }) {
  const w = 7.9, d = 3.6, z = -1.15, fz = z + d / 2, back = z - d / 2, h = 3.15, rise = 1.28, far = p.level > 1, n = 3, sw = w / n, down = damage > 1;
  p.step(STEP.base); p.block('thatch', 0, -C.deep, z, w + 0.3, C.deep + 0.1, d + 0.3, small({ k: 0.6 }));
  p.step(STEP.frame); for (let i = 0; i <= (far ? 1 : n); i++) { const x = -w / 2 + 0.12 + (w - 0.24) * i / (far ? 1 : n); post(p, x, fz - 0.12, 0, h, 0.26, damage); post(p, x, back + 0.12, 0, h, 0.26, damage); }
  p.step(STEP.walls);
  p.block('planks', 0, 0.05, back, w, down ? 1.1 : h - 0.1, 0.2, small({ k: [0.55, 0.85] }));
  for (const s of [-1, 1]) p.block('planks', s * w / 2, 0.05, z, 0.18, down ? 0.9 : h - 0.1, d, small({ k: [0.6, 0.95] }));
  if (!far) for (let i = 1; i < n; i++) p.block('planks', -w / 2 + sw * i, 0.05, z - 0.35, 0.14, 1.5, d - 0.9, small({ k: [0.55, down ? 0.4 : 0.95] }));
  // half doors: shut below, open above, with the horses looking out of two
  if (!far) for (let i = 0; i < n; i++) {
    const x = -w / 2 + sw * (i + 0.5), broke = down || damage === 1 && i === 1;
    p.block('planks', x + (broke ? 0.5 : 0), broke ? 0.05 : 0.08, fz + (broke ? 0.5 : -0.04), sw - 0.3, broke ? 0.1 : 1.22, broke ? 1.2 : 0.12, small({ ry: broke ? 0.4 : 0, k: broke ? 0.4 : [0.65, 1] }));
    if (broke) continue;
    p.block('wood', x, 1.28, fz - 0.03, sw - 0.24, 0.12, 0.2, small());
    for (const s of [-1, 1]) beam(p, 'wood', [x - sw / 2 + 0.25, s > 0 ? 0.2 : 1.15, fz + 0.05], [x + sw / 2 - 0.25, s > 0 ? 1.15 : 0.2, fz + 0.05], 0.045);
  }
  if (!down) { p.step(STEP.trim); for (const [i, turn] of [[0, 0.22], [damage ? 1 : 2, -0.25]]) if (!(damage && i === 1)) { const x = -w / 2 + sw * (i + 0.5); if (far) { beam(p, 'flag', [x, 0.05, fz - 0.45], [x, 2.05, fz + 0.1], 0.34, { r1: 0.2, seg: 3 }); beam(p, 'flag', [x, 2.0, fz + 0.02], [x, 1.55, fz + 0.8], 0.22, { r1: 0.1, seg: 3 }); } /* a neck up from the straw and a head, tapered */ else horse(p, x, fz + 0.4, turn); } }
  gableRoof(p, { z, w, d, y: h, rise, over: 0.14, side: 0.3, damage, gables: 'planks', floor: 0.1 });
  if (!far && !down) { p.step(STEP.rafters); p.block('wood', 0, h - 0.18, fz - 0.1, w, 0.22, 0.22, small()); }
  p.step(STEP.trim);
  if (!far) {
    // the saddle rail at the front right, a water trough, bales, and the paddock fence
    const rz = fz + 2.0;
    for (const x of [0.6, 3.4]) post(p, x, rz, -0.1, 1.15, 0.16, damage);
    if (!down) { p.block('wood', 2.0, 0.98, rz, 3.0, 0.14, 0.14, small()); for (let i = 0; i < 3; i++) if (!(damage && i === 1)) saddle(p, 1.15 + i * 0.9, 1.14, rz); }
    p.block('planks', -2.2, 0, fz + 1.5, 2.0, 0.55, 0.7, small({ k: [0.6, 1] })).block('void', -2.2, 0.54, fz + 1.5, 1.8, 0.04, 0.5, small());
    for (let i = 0; i < 2; i++) p.block('thatch', -3.4 + i * 0.12, i * 0.62, fz + 0.6, 0.9, 0.62, 0.65, { b: 0.1, ry: between(p, -0.2, 0.2), k: down ? 0.35 : 1 });
    const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), m = Math.round(L / 1.9); for (let i = 0; i <= m; i++) post(p, x0 + (x1 - x0) * i / m, z0 + (z1 - z0) * i / m, -0.1, 1.2, 0.15, damage); if (down) return; for (const y of [0.5, 0.95]) beam(p, 'wood', [x0, y, z0], [x1, y, z1], 0.06); };
    fence(-4.1, fz, -4.1, 3.4); fence(4.1, fz, 4.1, 3.4); fence(-4.1, 3.4, -1.2, 3.4);
  } else p.block('thatch', 2.6, 0, fz + 1.2, 1.8, 0.9, 1);
  if (damage === 1) scorch(p, -1.3, 0.7, back + 0.1, 1.6, 1.5);
  if (damage) rubble(p, -2.8, fz + 0.6, 1.3, down ? 9 : 4);
  if (down) rubble(p, 1.5, z + 0.5, 1.6, 9);
  return { door: [0, 0, 3.5], smoke: undefined, flag: flagPole(p, -w / 2 + 0.1, down ? 0 : h, fz + 0.1, down ? 3 : 1.6, { size: 0.9 }) };
}

export function workshop(p, { damage }) {
  const w = 5.4, d = 4.6, x = -0.75, z = -0.95, h = 4.6, rise = 2.9, far = p.level > 1;
  p.step(STEP.base); p.block('planks', x, -C.deep, z, w + 0.6, C.deep + 0.12, d + 0.6, small({ k: 0.7 }));
  p.at(x, 0, z, 0, () => {
    p.step(STEP.frame);
    for (const px of far ? [-w / 2, w / 2] : [-w / 2, 0, w / 2]) for (const s of [-1, 1]) { post(p, px, s * d / 2, 0, h, 0.36, damage); if (!far) p.block('stone', px, 0, s * d / 2, 0.62, 0.4, 0.62, { b: 0.06 }); }
    if (damage < 2 && !far) { for (const s of [-1, 1]) p.block('wood', 0, h - 0.2, s * d / 2, w + 0.4, 0.28, 0.28, small()); if (!far) for (const px of [-w / 2, w / 2]) p.block('wood', px, h - 0.2, 0, 0.28, 0.28, d, small()); }
    if (!far && damage < 2) for (const px of [-w / 2, 0, w / 2]) for (const s of [-1, 1]) beam(p, 'wood', [px, h - 1.3, s * d / 2], [px + (px > 0 ? -1.1 : 1.1), h - 0.15, s * d / 2], 0.09);
    p.step(STEP.walls); p.block('planks', 0, 0.1, -d / 2 + 0.1, w, damage > 1 ? 1.2 : h - 0.5, 0.16, small({ k: [0.55, 0.85] }));
    if (!far) for (const s of [-1, 1]) p.block('planks', s * (w / 2 - 0.1), 0.1, -d / 4, 0.16, damage > 1 ? 0.8 : h - 1.9, d / 2, small({ k: [0.55, 0.95] }));
    gableRoof(p, { w: w + 0.2, d, y: h, rise, over: 0.4, side: 0.3, damage, gables: 'planks' });
    if (!far) {
      p.step(STEP.trim);
      // the bench, the anvil on its stump, the forge
      p.block('planks', -1.1, 0.95, -1.55, 2.4, 0.14, 0.8, small()); for (const q of [-2.1, -0.1]) post(p, q, -1.55, 0.1, 0.85, 0.16);
      p.drum('wood', 1.0, 0.1, 0.9, [[0.36, 0], [0.3, 0.55], [0, 0.55]], { seg: 8 }); p.block('iron', 1.0, 0.65, 0.9, 0.34, 0.22, 0.28, small()).block('iron', 1.05, 0.87, 0.9, 0.85, 0.2, 0.34, { b: 0.04 });
      p.block('stone', 1.8, 0.1, -1.4, 1.3, 0.95, 1, { b: 0.06 }).block('flag', 1.8, 1.05, -1.4, 0.7, 0.07, 0.5, small({ k: 0.6 }));
    }
  });
  // timber waiting to be cut, at the front left
  p.step(STEP.trim);
  for (let i = 0; i < (far ? (damage ? 0 : 1) : 9); i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, col = i - [0, 4, 7][row], lx = -3.6 + col * 0.46 + row * 0.23, ly = 0.22 + row * 0.38; if (far) p.block('wood', -3, 0, 2.6, 1.4, 0.8, 1.9); else beam(p, 'wood', [lx, ly, 1.7], [lx + between(p, -0.1, 0.1), ly, between(p, 3.4, 3.7)], 0.18, { open: false, k: between(p, 0.7, damage > 1 ? 0.5 : 1.05) }); }
  // a siege wheel on trestles, half built: the rim stops short and two spokes are still to go in
  p.at(0.1, 0, 3.0, -0.15, () => {
    if (far) { if (damage < 2) p.block('wood', 0, 0, 0, 2.3, 2.3, 0.2); return; }
    const R = 1.35, cy = 1.55, m = 12, have = 9;
    for (let i = 0; i < have; i++) { if (damage > 1 && i % 2) continue; const q = (i + 0.5) / m * TAU - 0.6, len = TAU * R / m + 0.08; p.block('wood', Math.cos(q) * R, cy + Math.sin(q) * R - 0.15, 0, len, 0.3, 0.26, small({ rz: q + Math.PI / 2 })); }
    if (!far) { for (let i = 0; i < 6; i++) { if (i === 2 || i === 5) continue; const q = i / 6 * TAU - 0.35; beam(p, 'wood', [0, cy, 0], [Math.cos(q) * (R - 0.1), cy + Math.sin(q) * (R - 0.1), 0], 0.08); } beam(p, 'iron', [0, cy, -0.3], [0, cy, 0.3], 0.2, { open: false }); for (const s of [-1, 1]) { beam(p, 'wood', [s * 0.8, -0.1, 0.45], [0, cy, 0.22], 0.08); beam(p, 'wood', [s * 0.8, -0.1, -0.45], [0, cy, -0.22], 0.08); } }
  });
  // the crane: mast, jib, stay and a block of stone on the rope
  const mx = 3.4, mz = -0.6, top = damage > 1 ? 3.2 : 7.8;
  p.step(STEP.frame); p.block('wood', mx, 0, mz, 0.42, top, 0.42, { b: 0.06, k: [0.6, damage > 1 ? C.charred : 1] });
  if (!far) p.block('wood', mx, 0, mz, 2.6, 0.3, 0.3, small()).block('wood', mx, 0, mz, 0.3, 0.3, 2.6, small());
  if (!far) for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) beam(p, 'wood', [mx + ox * 1.15, 0.2, mz + oz * 1.15], [mx, 2.4, mz], 0.1);
  p.step(STEP.rafters);
  if (damage < 2) {
    const foot = [mx, 3.6, mz], tip = [mx - 2.0, 7.4, mz + 3.2], mid = foot.map((v, i) => v + (tip[i] - v) * 0.55);
    beam(p, 'wood', foot, tip, 0.21);
    if (!far) { // braced: a strut from low on the mast to the jib's middle, a tie from the masthead, a sheave at the tip
      beam(p, 'wood', [mx, 2.3, mz], mid, 0.13); beam(p, 'wood', [mx, 6.0, mz], mid, 0.08); beam(p, 'hide', [mx, top, mz], tip, 0.06);
      if (p.near) p.turn(tip[0], tip[1], tip[2], 0, -0.56, Math.PI / 2, () => p.drum('wood', 0, -0.12, 0, [[0, 0], [0.34, 0], [0.34, 0.24], [0, 0.24]], { seg: p.level ? 6 : 12 }));
      p.step(STEP.trim); const load = damage ? 0.5 : 2.8, x = tip[0], z = tip[2]; beam(p, 'hide', tip, [x, load + 1.25, z], 0.07); for (const s of p.near ? [-1, 1] : []) beam(p, 'hide', [x, load + 1.3, z], [x + s * 0.45, load + 0.6, z], 0.05); p.block('stone', x, load, z, 1.1, 0.7, 0.8, { b: 0.07 });
      p.drum('wood', mx, 1.2, mz + 0.3, [[0.34, 0], [0.34, 0.6], [0, 0.6]], { seg: 8 }); if (p.near) beam(p, 'hide', [mx, 1.8, mz + 0.3], tip, 0.045); }
  } else { beam(p, 'wood', [mx, 3, mz], [mx - 1.4, 0.2, mz + 3.4], 0.16, { k: C.charred }); rubble(p, mx - 0.6, mz + 2, 1.3); }
  if (damage && !far || damage > 1) rubble(p, 1.2, 2.6, 1, damage > 1 ? 9 : 3);
  if (damage === 1) scorch(p, x - 1.2, 0.8, z - d / 2 + 0.2, 2.0, 2.4);
  if (damage > 1) rubble(p, x, z + 1, 2.0, 11);
  return { door: [x, 0, z + d / 2 + 0.6], smoke: damage > 1 ? [x, 1.2, z] : [x + 1.8, 1.3, z - 1.4], flag: flagPole(p, x - w / 2 - 0.2, damage > 1 ? 0 : h + rise, z, damage > 1 ? 4 : 1.3, { size: 1 }) };
}
