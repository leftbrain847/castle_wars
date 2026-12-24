// The camp: the round felt yurt, a soldier's tent (ridge or bell, by seed), the captain's striped pavilion.
import { BUILDINGS, STEP, small, between, beam, blot, rubble, flagPole, barrel } from './buildings_parts.js';

const TAU = Math.PI * 2, C = BUILDINGS, FRONT = Math.PI / 2;
const polar = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

/** The far level of a whole camp piece: the near one made small, in closed shapes only, so from 150 m nothing gapes or floats. */
const FAR = { sides: 10, tent: 1.12 }; // round things' sides; tents are a little bigger than life this far off, still inside their circle
/** A dark quad or triangle facing +z: corners (±w0/2, y0, z0) and (±w1/2, y1, z1). */
const panel = (p, slot, w0, y0, z0, w1, y1, z1, k = 1) => p.sheet(slot, (u, v) => [(u - 0.5) * (w0 + (w1 - w0) * v), y0 + (y1 - y0) * v, z0 + (z1 - z0) * v], { nu: 1, nv: 1, one: true, vary: 1 - k });

function farYurt(p) {
  const R = 3.55, H = 2.2, TOP = H + 1.62, seg = FAR.sides, flat = Math.cos(Math.PI / seg);
  p.step(STEP.base); p.drum('hide', 0, -C.deep, 0, [[R, 0], [R, C.deep + H - 0.1]], { seg, k: [0.6, 0.92] });
  p.step(STEP.walls); p.drum('hide', 0, H - 0.17, 0, [[R - 0.06, 0], [0, 0]], { seg, k: 0.55 });
  p.step(STEP.roof); p.drum('hide', 0, 0, 0, [[R + 0.3, H - 0.12], [R * 0.72, H + 0.96], [0.8, TOP]], { seg, k: [0.84, 1, 0.95] });
  p.step(STEP.trim); p.drum('cloth', 0, 0, 0, [[R + 0.09, 1.5], [R + 0.09, 2.0]], { seg });
  p.drum('wood', 0, TOP + 0.02, 0, [[0.87, 0], [0.02, 0.34]], { seg: 6, k: 0.75 }); // the crown
  const z = (R + 0.09) * flat;
  panel(p, 'void', 1.85, 0, z + 0.05, 1.85, 2.04, z + 0.05); panel(p, 'flag', 1.15, 0.12, z + 0.09, 1.15, 1.95, z + 0.09); // a dark door frame round the curtain
  return { door: [0, 0, R + 0.6], smoke: [0, TOP + 0.7, 0], flag: flagPole(p, -2.6, 0, -2.75, 6.7, { size: 1.25 }) };
}

export function yurt(p, { damage }) {
  if (p.level > 1 && !damage) return farYurt(p);
  const R = 3.55, H = 2.2, far = p.level > 1, sides = far ? 8 : p.level ? 14 : 28, door = (a) => Math.abs(a - FRONT) < 0.36;
  // the roof: a gentle dome from the eave to the crown ring
  const prof = [[R + 0.3, H - 0.12], [R * 0.93, H + 0.42], [R * 0.72, H + 0.96], [R * 0.45, H + 1.38], [0.8, H + 1.62]], EAVE = H + 1.62;
  /** a point of the dome: angle a, v 0 at the eave to 1 at the crown, lifted off the felt */
  const dome = (a, v, lift = 0) => { const q = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(q)), f = q - i; return polar(prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f + lift * 0.6, a, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f + lift * 0.8); };
  const wallAt = (y) => R + 0.17 * Math.sin(Math.PI * Math.max(0, Math.min(1, (y - 0.15) / (H - 0.3))));
  /** a flat rope or seam on the felt, from angle a0 to a1 as it climbs */
  const onRoof = (slot, a0, a1, wide, lift, v1, k) => p.sheet(slot, (u, v) => dome(a0 + (a1 - a0) * u + (v - 0.5) * wide / Math.max(0.9, R * (1 - 0.75 * u * v1)), u * v1, lift), { nu: p.level ? 4 : 8, nv: 1, w: 4, h: wide, one: true, vary: 1 - k });
  p.step(STEP.base);
  if (far) p.drum('dark', 0, -C.deep, 0, [[R + 0.2, 0], [R + 0.2, C.deep + 0.12]], { seg: sides });
  else p.drum('dark', 0, -C.deep, 0, [[R + 0.3, 0], [R + 0.3, C.deep + 0.08], [R + 0.18, C.deep + 0.18], [0, C.deep + 0.18]], { seg: sides });
  // the wooden frame: lattice posts inside the felt, seen while it goes up, at the door and wherever the felt is gone
  if (!far) { p.step(STEP.frame); const n = p.level ? 8 : 16; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; if (!door(a)) beam(p, 'wood', polar(R - 0.18, a, 0.1), polar(R - 0.18, a, damage > 1 ? between(p, 0.7, H) : H), 0.06, { k: damage > 1 ? C.charred * 1.6 : 1 }); } }
  p.step(STEP.walls);
  const wall = (a0, a1, h, seg, k) => {
    p.drum('hide', 0, 0.15, 0, far ? [[R, 0], [R, h]] : [[R, 0], [R + 0.17, h * 0.5], [R, h]], { a0, a1, seg, k: far ? [k * 0.75, k] : [k * 0.7, k, k * 0.94] });
    if (damage > 1) p.drum('hide', 0, 0.15, 0, [[R - 0.08, h], [R - 0.08, 0]], { a0, a1, seg, k: 0.4 });
  };
  if (damage < 2) { wall(0, TAU, H - 0.3, sides, 1); if (!far) p.drum('hide', 0, 0.15, 0, [[R - 0.1, H - 0.3], [R - 0.1, 0]], { seg: sides, k: 0.6 }); } // felt has an inside: until the roof is on you look down into it
  else for (let i = 0; i < (far ? 5 : 10); i++) { const n = far ? 5 : 10, a0 = i / n * TAU; wall(a0, a0 + TAU / n, between(p, 0.4, 1.9), far ? 2 : p.level ? 2 : 3, i % 3 ? 0.85 : 0.4); }
  if (damage < 2) {
    // the ropes round the wall, criss-crossed between two girth bands
    p.step(STEP.trim);
    p.drum('cloth', 0, 0, 0, far ? [[R + 0.08, 1.45], [R + 0.08, 1.85]] : [[wallAt(1.72) + 0.05, 1.72], [wallAt(2.02) + 0.05, 2.02]], { seg: sides });
    if (!far) {
      if (p.near) p.drum('wood', 0, 0, 0, [[wallAt(0.55) + 0.05, 0.55], [wallAt(0.68) + 0.05, 0.68]], { seg: sides, k: 0.8 });
      const n = p.level ? 6 : 14;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = (i + 0.5) / n * TAU, span = TAU / n * 0.9; if (door(a - span / 2) || door(a + span / 2) || door(a)) continue;
        p.sheet('wood', (u, v) => { const y = 0.66 + u * 1.08, q = a + s * (u - 0.5) * span; return polar(wallAt(y) + 0.06, q + (v - 0.5) * 0.028, y); }, { nu: p.level ? 2 : 4, nv: 1, w: 1.6, h: 0.1, one: true, vary: 0.2 }); }
    }
  }
  if (!far) { p.step(STEP.rafters); const n = p.level ? 4 : 14; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU; if (damage > 1 && i % 3 === 0) continue;
    const end = damage > 1 ? polar(between(p, 1, 2.6), a + 0.3, between(p, 0.1, 0.5)) : polar(0.8, a, EAVE - 0.16);
    beam(p, 'wood', polar(R - 0.15, a, damage > 1 ? between(p, 0.6, 1.2) : H - 0.22), end, 0.055, { k: damage > 1 ? C.charred : 0.9 }); } }
  p.step(STEP.roof);
  const panels = far ? 4 : 10;
  if (damage === 0) for (let i = 0; i < panels; i++) p.drum('hide', 0, 0, 0, far ? [prof[0], prof[2], prof[4]] : prof, { a0: i / panels * TAU, a1: (i + 1) / panels * TAU, seg: far ? 2 : p.level ? 1 : 3, k: far ? [0.82, 1, 1] : [0.78, 0.96, 1, 0.97, 0.9].map((q) => q * (i % 2 ? 0.9 : 1)), vary: 0.04 });
  else if (damage === 1) {
    const holes = [1, 5]; // one towards the front, one at the back
    for (let i = 0; i < panels; i++) {
      const a0 = i / panels * TAU, a1 = (i + 1) / panels * TAU, o = { a0, a1, seg: far ? 2 : p.level ? 1 : 3 }, holed = holes.includes(i % (far ? 3 : 10)), k = holes.some((g) => Math.abs(i - g) === 1) ? 0.55 : 0.95;
      if (!holed) p.drum('hide', 0, 0, 0, far ? [prof[0], prof[2], prof[4]] : prof, { ...o, k });
      else if (far) p.drum('void', 0, 0, 0, [prof[0], prof[2], prof[4]], o);
      else {
        const m = 4, lo = Array.from({ length: m + 1 }, (_, j) => j % m ? between(p, 0.05, 0.45) : 0.34), hi = Array.from({ length: m + 1 }, (_, j) => j % m ? between(p, 0.55, 0.95) : 0.62);
        for (const [from, to] of [[() => 0, (j) => lo[j]], [(j) => hi[j], () => 1]]) p.sheet('hide', (u, v) => { const j = Math.round(u * m); return dome(a1 - (a1 - a0) * u, from(j) + (to(j) - from(j)) * v); }, { nu: m, nv: p.level ? 1 : 2, w: 2.4, h: 1.5, one: true, vary: 0.45 });
        p.drum('void', 0, -0.14, 0, prof, o);
      }
    }
    if (!far) for (const [a, v, w] of [[0.35, 0.3, 1.7], [1.75, 0.55, 1.6], [2.75, 0.25, 1.4]].slice(0, p.level ? 2 : 3)) blot(p, 'void', (s, t) => dome(a - s / (R * (1 - 0.6 * v)), v + t / 4, 0.08), w, w * 0.9);
  } else for (let i = 0; i < 2; i++) p.drum('hide', 0, 0.2 - prof[0][1], 0, prof.slice(0, 2), { a0: i * 2.6 + 3.4, a1: i * 2.6 + 4.3, seg: 2, k: C.scorch * 1.5 });
  p.step(STEP.trim);
  if (damage < 2) {
    if (!far) {
      // seams between the felt panels, then ropes crossing over them both ways
      for (let i = 0; i < panels; i++) { const a = i / panels * TAU; if (!(damage && [0, 1, 2, 5, 6].includes(i))) onRoof('hide', a, a, 0.09, 0.035, 0.97, 0.62); }
      const n = p.level ? 4 : 9;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = (i + 0.25) / n * TAU; if (damage && (i * 2 + s + 7) % 5 < 2) continue; onRoof('wood', a, a + s * 1.05, 0.07, 0.06, 0.96, 0.85); }
      if (p.near) for (const v of [0.02, 0.5]) p.drum('wood', 0, 0, 0, [dome(0, v, 0.05), dome(0, v + 0.035, 0.05)].map((q) => [q[0], q[1]]), { seg: sides, k: 0.75 });
    }
    // crown ring and its little cap
    p.drum('wood', 0, EAVE - 0.06, 0, far ? [[0.95, 0], [0.7, 0.26]] : [[0.95, 0], [0.95, 0.26], [0.7, 0.26], [0.7, 0.05]], { seg: far ? 6 : p.level ? 10 : 14 });
    if (!far) p.drum('hide', 0, EAVE + 0.18, 0, [[0.72, 0], [0.45, 0.22], [0.02, 0.34]], { seg: p.level ? 8 : 12, k: 0.84 });
    // the door: a timber frame proud of the felt and a bright curtain
    const z = R + 0.14;
    if (!far) { for (const s of [-1, 1]) p.block('wood', s * 0.82, 0.1, z, 0.22, 2.2, 0.36, { b: 0.04, k: [0.65, 1] }); p.block('wood', 0, 2.24, z + 0.05, 2.1, 0.26, 0.45, { b: 0.04 }).block('planks', 0, -0.2, z + 0.15, 1.6, 0.34, 0.4, small()).block('void', 0, 0.14, z - 0.06, 1.44, 2.1, 0.12, small()); }
    p.sheet('flag', (u, v) => [(u - 0.5) * (far ? 1.45 - 0.45 * v : 1.42) + (damage ? (1 - v) * 0.1 : 0), 2.24 - (1 - v) * (damage ? 1.4 : 1.98), far ? R + 0.04 - Math.abs(u - 0.5) * 0.55 : z + 0.09 + Math.sin(u * TAU * 2) * 0.045 * (1 - v)], { nu: far ? 2 : p.level ? 4 : 10, nv: 2, w: 1.42, h: 2, one: true });
    // felt bolster round the eave
    if (!far) p.drum('hide', 0, H - 0.2, 0, [[R + 0.36, 0], [R + 0.3, 0.17]], { seg: sides, k: 0.72 });
  } else { p.drum('rubble', 0, 0.19, 0, [[R - 0.12, 0], [0, 0.04]], { seg: sides, k: 0.4 }); rubble(p, 1.4, 1.9, 1.4); rubble(p, -1.4, -0.8, 1.5, 7); }
  if (p.near && damage < 2) barrel(p, -1.9, 0, R - 0.2, 0.36, 0.85);
  const flag = flagPole(p, -2.6, 0, -2.75, 6.7, { damage, size: 1.1 });
  return { door: [0, 0, R + 0.6], smoke: damage < 2 ? [0, EAVE + 0.7, 0] : [0, 0.6, 0], flag };
}

/** Guy rope to a peg. */
function guy(p, from, x, z) { beam(p, 'wood', from, [x, 0.14, z], 0.022, { k: 0.95, seg: p.level ? 3 : 8 }); if (p.near) beam(p, 'wood', [x * 1.02, -0.1, z * 1.02], [x * 0.96, 0.36, z * 0.96], 0.05); }
/** The rolled hem of a canvas, along a line of points. */
const hem = (p, pts, r = 0.055, k = 0.82) => { for (let i = 1; i < pts.length; i++) beam(p, 'hide', pts[i - 1], pts[i], r, { k }); };

export function tent(p, o) { return p.level > 1 && !o.damage ? (o.seed % 2 ? farBell(p) : farRidge(p)) : o.seed % 2 ? bell(p, o) : ridge(p, o); }

function farRidge(p) {
  const W = 1.45 * FAR.tent, D = between(p, 1.45, 1.65) * FAR.tent, H = between(p, 2.75, 3), E = 0.85;
  p.step(STEP.base); // the two side walls, then the two ends, up from the ground
  for (const s of [-1, 1]) p.sheet('hide', (u, v) => [s * W, -C.deep + v * (C.deep + E), (0.5 - u) * s * D * 2], { nu: 1, nv: 1, vary: 0.12 });
  p.step(STEP.walls);
  for (const s of [-1, 1]) { p.sheet('hide', (u, v) => [(u - 0.5) * s * W * 2, -C.deep + v * (C.deep + E), s * D], { nu: 1, nv: 1, vary: 0.05 }); p.sheet('hide', (u, v) => [(u - 0.5) * s * W * 2 * (1 - v * 0.99), E + v * (H - E), s * D], { nu: 1, nv: 1, vary: 0.05 }); }
  p.step(STEP.roof);
  for (const s of [-1, 1]) p.sheet('hide', (u, v) => [s * (W + 0.14) * (1 - v), E - 0.06 + v * (H + 0.02 - E), (0.5 - u) * s * (D + 0.05) * 2], { nu: 1, nv: 1, vary: s > 0 ? 0.02 : 0.1 });
  p.step(STEP.trim);
  panel(p, 'void', 1.35, 0, D + 0.07, 0.04, H * 0.76, D + 0.07); // the doorway
  return { door: [0, 0, D + 0.3], smoke: undefined, flag: flagPole(p, 0, H - 0.08, -D + 0.08, 1.13, { size: 0.9 }) };
}

function farBell(p) {
  const R = between(p, 1.75, 1.9) * FAR.tent, TOP = between(p, 3.2, 3.45), E = 0.9, seg = FAR.sides, flat = Math.cos(Math.PI / seg);
  // walls and roof go up as one: a lid for the half built tent would cost triangles this level hasn't got, and an open ring would be a shell
  p.step(STEP.walls); p.drum('hide', 0, -C.deep, 0, [[R, 0], [R, C.deep + E]], { seg, k: [0.6, 0.95] });
  p.drum('hide', 0, 0, 0, [[R + 0.1, E], [0.04, TOP]], { seg, k: [0.88, 1] });
  p.step(STEP.trim); p.drum('cloth', 0, 0, 0, [[R + 0.11, E - 0.18], [R + 0.11, E + 0.03]], { seg });
  // the doorway: up the wall and on up the slope of the roof
  const z = R * flat + 0.04, up = E + 1.05, za = (R + 0.1) * flat * (TOP - up) / (TOP - E) + 0.07, zb = (R + 0.1) * flat + 0.07;
  panel(p, 'void', 1.0, 0, zb, 0.9, E, zb); panel(p, 'void', 0.9, E, zb, 0.04, up, za);
  return { door: [0, 0, z + 0.4], smoke: undefined, flag: flagPole(p, 0, TOP - 0.1, 0, 0.75, { size: 0.9 }) };
}

/** A soldier's wall tent: short canvas walls, a sagging pitched roof on two poles and a ridge, the front flaps tied back. */
function ridge(p, { damage }) {
  const W = 1.45, D = between(p, 1.45, 1.65), H = between(p, 2.75, 3), E = 0.8, far = p.level > 1, down = damage > 1;
  p.step(STEP.base); p.block('dark', 0, -C.deep, 0, W * 2 - 0.1, C.deep + 0.06, D * 2 - 0.1, small());
  p.step(STEP.frame);
  if (!far) { for (const s of [-1, 1]) beam(p, 'wood', [0, 0, s * (D - 0.04)], [0, down && s > 0 ? 1.1 : H + 0.35, s * (D - 0.04)], 0.06); if (!down) beam(p, 'wood', [0, H - 0.25, -D], [0, H - 0.25, D], 0.05); else beam(p, 'wood', [-1, 0.2, -1], [0.6, 1.2, 1.2], 0.05, { k: C.charred }); }
  // the roof sags between the poles, along the ridge and down each slope; the eave lifts where a guy pulls it
  const top = (q) => (H - 0.2 * Math.sin(q * Math.PI)) * (down ? 0.3 + 0.7 * q : 1), eave = (q) => E + 0.13 * Math.cos(q * Math.PI * 4);
  const roof = (s, q, w) => [s * (W + 0.18) * (1 - w) * (1 - 0.13 * Math.sin(w * Math.PI)), eave(q) + (top(q) - eave(q)) * w, (q - 0.5) * D * 2 * s * -1];
  const side = (s, u0, u1, v0, v1, k) => p.sheet('hide', (u, v) => roof(s, u0 + (u1 - u0) * u, v0 + (v1 - v0) * v), { nu: far ? 2 : Math.max(2, Math.round((p.level ? 4 : 6) * (u1 - u0))), nv: far ? 1 : 2, w: D * 2 * (u1 - u0), h: 2.6 * (v1 - v0), vary: k });
  p.step(STEP.walls);
  for (const s of [-1, 1]) if (!down || s < 0) p.sheet('hide', (u, v) => [s * (W + (v > 0.4 && v < 0.6 ? 0.07 : 0)), v * E, (u - 0.5) * D * 2], { nu: far ? 1 : p.level ? 2 : 4, nv: far ? 1 : 2, w: D * 2, h: E, vary: damage && s > 0 ? 0.3 : 0.14 });
  p.step(STEP.roof);
  for (const s of [-1, 1]) if (damage === 1 && s > 0 && !far) { side(s, 0, 0.3, 0, 1, 0.4); side(s, 0.7, 1, 0, 1, 0.3); side(s, 0.3, 0.45, 0, 0.3, 0.5); side(s, 0.45, 0.7, 0, 0.18, 0.5); side(s, 0.3, 0.52, 0.68, 1, 0.55); side(s, 0.52, 0.7, 0.8, 1, 0.55); }
    else if (down && s > 0) p.sheet('hide', (u, v) => [0.2 + u * W * 1.1, 0.12 + 0.16 * Math.abs(Math.sin(u * 9 + v * 5)), (v - 0.5) * D * 2], { nu: far ? 1 : 4, nv: far ? 1 : 4, w: 2.4, h: D * 2, vary: 0.4 }); else if (far && damage && s > 0) { side(s, 0, 0.6, 0, 1, 0.4); side(s, 0.6, 1, 0, 0.55, 0.5); } else side(s, 0, 1, 0, 1, down ? 0.5 : 0.06);
  if (damage === 1 && !far) blot(p, 'void', (s, t) => { const q = roof(1, 0.72 - s / (D * 2), 0.45 + t / 2.2); return [q[0] + 0.05, q[1] + 0.06, q[2]]; }, 1.5, 1.2);
  if (!down) {
    p.step(STEP.walls);
    // the back end is one piece of canvas; inside, a ground sheet, a bedroll and the soft dark of the far wall
    const end = (z, k, seg) => p.sheet('hide', (u, v) => { const y = v * H, w = y < E ? W : (W + 0.1) * (H - y) / (H - E) + 0.02; return [(u - 0.5) * 2 * w, y, z]; }, { nu: 1, nv: seg, w: W * 2, h: H, vary: k });
    end(-D + 0.02, 0.15, far ? 1 : p.level ? 3 : 4);
    if (p.near) { p.block('cloth', 0, 0.06, 0, W * 1.8, 0.05, D * 1.8, small({ k: 0.7 })).block('cloth', -0.55, 0.11, -0.3, 0.55, 0.22, 1.5, small({ k: 0.85 })); }
    p.step(STEP.trim);
    // two flaps drawn back to the corners
    for (const s of [-1, 1]) p.sheet('hide', (u, v) => { const y = v * (H - 0.05), wide = y < E ? W : W * (H - y) / (H - E) + 0.03, tie = 0.42 + 0.58 * Math.min(1, Math.abs(y - 0.95) / 1.5); return [s * wide * (1 - u * 0.55 * tie), y, D + 0.02 + u * 0.22 * (1 - v)]; }, { nu: p.near ? 2 : 1, nv: far ? 2 : p.level ? 3 : 5, w: 1.4, h: H, vary: s > 0 ? 0.04 : 0.1 });
    if (!far) {
      for (const s of [-1, 1]) {
        hem(p, (p.level ? [0, 1] : [0, 0.25, 0.5, 0.75, 1]).map((q) => roof(s, q, 0)), 0.06, 0.7);
        for (const q of p.level ? [1] : [0, 1]) hem(p, [roof(s, q, 0), roof(s, q, 0.5), roof(s, q, 1)]);
        p.sheet('cloth', (u, v) => { const [x, y, z] = roof(s, u, 0); return [x + s * 0.02, y - v * (0.2 + 0.08 * Math.sin(u * Math.PI * 8) ** 2), z]; }, { nu: p.level ? 8 : 16, nv: 1, w: D * 2, h: 0.25, one: !!p.level });
        for (const q of [0, 0.5, 1]) { const [x, y, z] = roof(s, q, 0); guy(p, [x, y, z], s * 1.95, z); }
        guy(p, [0, H + 0.3, s * D], 0, s * (D + 0.75));
        p.block('flag', s * W * 0.8, 0.86, D + 0.1, 0.34, 0.16, 0.16, small({ rz: s * 0.5 }));
      }
    }
  } else { p.step(STEP.trim); rubble(p, 0.3, 0.8, 1.0, 6); }
  return { door: [0, 0, D + 0.5], smoke: undefined, flag: down ? undefined : flagPole(p, 0, H - 0.08, -D + 0.04, 1.13, { size: 0.8 }) };
}

/** A round bell tent: the canvas sags between its ropes and opens at the front. */
function bell(p, { damage }) {
  const R = between(p, 1.75, 1.9), far = p.level > 1, ropes = 8, sides = far ? 7 : p.level ? 16 : 32, TOP = between(p, 3.2, 3.5), E = 0.85, GAP = 0.42;
  p.step(STEP.base); p.drum('dark', 0, -C.deep, 0, far ? [[R, 0], [R, C.deep + 0.05]] : [[R + 0.05, 0], [R + 0.05, C.deep + 0.05], [0, C.deep + 0.05]], { seg: far ? sides : p.level ? 10 : 16 });
  p.step(STEP.frame); if (!far) beam(p, 'wood', [0, 0, 0], [damage > 1 ? 0.8 : 0, damage > 1 ? 2 : TOP + 0.1, 0], 0.07);
  const pull = (a) => Math.cos((a - FRONT) * ropes - Math.PI), // 1 where a rope holds the eave out
    eave = (a) => (R + 0.14) * (1 + 0.055 * pull(a)), gap = (v) => GAP * (1 - v);
  /** the roof: a at the angle, v from the eave to the tip, slack between the ropes */
  const top = (a, v) => polar(eave(a) * (1 - v) * (1 - 0.2 * Math.sin(v * Math.PI)) + 0.05 * v, a, E + 0.06 * pull(a) * (1 - v) + (TOP - E) * v);
  if (damage < 2) {
    p.step(STEP.walls);
    if (far) p.drum('hide', 0, 0.05, 0, [[R, 0], [R, E]], { seg: sides, k: [0.75, 1] });
    else p.sheet('hide', (u, v) => { const a = FRONT - GAP - u * (TAU - GAP * 2); return polar(R + (eave(a) - R) * v, a, 0.02 + v * (E - 0.02 + 0.06 * pull(a))); }, { nu: sides, nv: 1, w: TAU * R, h: E, vary: 0.16 });
    p.step(STEP.roof); p.drum('hide', 0, E - 0.02, 0, [[R - 0.08, 0], [0, 0]], { seg: far ? sides : 10, k: 0.6 });
    if (far && !damage) p.drum('hide', 0, 0, 0, [[R + 0.1, E], [0.04, TOP]], { seg: sides, k: [0.9, 1] });
    else if (far) p.drum('hide', 0, 0, 0, [[R + 0.1, E], [0.04, TOP]], { a0: FRONT + 3.3, a1: FRONT + 2.2 + TAU, seg: 6, k: [0.5, 0.75] });
    else {
      const part = (v0, v1, a0, a1, k, nu, nv) => p.sheet('hide', (u, v) => { const q = v0 + (v1 - v0) * v; return top(a1(q) - u * (a1(q) - a0(q)), q); }, { nu, nv, w: TAU * R * 0.6, h: 2.6, vary: k });
      const lo = (v) => FRONT + gap(v), hi = (v) => FRONT + TAU - gap(v), at = (a) => () => a;
      if (!damage) part(0, 1, lo, hi, 0.05, sides, p.level ? 2 : 4);
      else { part(0, 1, lo, at(FRONT + 2.2), 0.2, p.level ? 6 : 12, p.level ? 1 : 3); part(0, 0.3, at(FRONT + 2.2), at(FRONT + 3.3), 0.55, 4, 1); part(0.68, 1, at(FRONT + 2.2), at(FRONT + 3.3), 0.55, 4, 1); part(0, 1, at(FRONT + 3.3), hi, 0.4, p.level ? 6 : 12, p.level ? 1 : 3); blot(p, 'void', (s, t) => { const q = top(FRONT - 1.1 - s / 1.4, 0.34 + t / 2.6); return [q[0] * 1.05, q[1] + 0.04, q[2] * 1.05]; }, 1.5, 1.3); }
    }
    p.step(STEP.trim);
    if (far) p.sheet('cloth', (u, v) => polar(R + 0.2 - v * 0.35, FRONT + 0.25 - u * 0.5, 0.05 + v * 1.4), { nu: 1, nv: 1, one: true, vary: 0.4 });
    else {
      // scalloped team cloth round the eave, the rolled hem above it, a ground sheet inside
      p.sheet('cloth', (u, v) => { const a = FRONT - GAP * 0.9 - u * (TAU - GAP * 1.8); return polar(eave(a) + 0.03, a, E + 0.06 * pull(a) + 0.04 - v * (0.3 - 0.1 * pull(a))); }, { nu: sides, nv: 1, w: TAU * R, h: 0.3 });
      const n = 24; if (p.near) hem(p, Array.from({ length: n + 1 }, (_, i) => { const a = FRONT + gap(0) + i / n * (TAU - gap(0) * 2); return polar(eave(a) + 0.04, a, E + 0.05 + 0.06 * pull(a)); }), 0.05, 0.75);
      p.drum('cloth', 0, 0.07, 0, [[R - 0.1, 0], [0.01, 0.01]], { seg: 10, k: 0.65 });
      for (const s of [-1, 1]) {
        if (p.near) hem(p, [0, 0.33, 0.66, 0.96].map((v) => top(FRONT + s * gap(v), v)), 0.045);
        // a flap drawn back beside the doorway
        p.sheet('hide', (u, v) => { const tie = 0.4 + 0.6 * Math.min(1, Math.abs(v - 0.4) / 0.6), a = FRONT + s * (gap(v * 0.45) + u * 0.34 * tie), q = top(a, v * 0.45); return v < 0.02 ? polar(R + 0.16, a, 0.02) : [q[0] * (1 + 0.05 * u + 0.02), Math.max(0.02, (v * 1.75)), q[2] * (1 + 0.05 * u + 0.02)]; }, { nu: p.level ? 1 : 2, nv: 4, w: 0.7, h: 1.8, vary: 0.12 });
      }
      for (let i = 0; i < ropes; i++) { const a = FRONT + (i + 0.5) / ropes * TAU; guy(p, polar(eave(a), a, E + 0.06), Math.cos(a) * 2.42, Math.sin(a) * 2.42); }
    }
  } else { p.step(STEP.roof); p.drum('hide', 0, 0, 0, [[R, 0], [R * 0.75, 0.7], [0.3, 0.35]], { a0: 1, a1: 5, seg: far ? 4 : 9, k: 0.45 }); rubble(p, 0.5, 0.6, 1.0, 6); }
  return { door: [0, 0, R + 0.3], smoke: undefined, flag: damage > 1 ? undefined : flagPole(p, 0, TOP - 0.1, 0, 0.75, { size: 0.8 }) };
}

export function pavilion(p, { damage }) {
  const R = 2.75, H = 2.6, TOP = 5.1, far = p.level > 1, n = far ? 8 : 16, seg = far ? 1 : p.level ? 1 : 2, door = Math.floor(n / 4);
  p.step(STEP.base); p.drum('dark', 0, -C.deep, 0, far ? [[R + 0.15, 0], [R + 0.15, C.deep + 0.1], [0, C.deep + 0.1]] : [[R + 0.3, 0], [R + 0.3, C.deep + 0.1], [0, C.deep + 0.1]], { seg: n });
  p.step(STEP.frame); if (!far) { beam(p, 'wood', [0, 0, 0], [0, damage > 1 ? 2.5 : TOP, 0], 0.1); for (let i = 0; i < 8; i++) beam(p, 'wood', polar(R - 0.1, i / 8 * TAU, 0), polar(R - 0.1, i / 8 * TAU, damage > 1 ? between(p, 0.8, H) : H), 0.055); }
  if (damage < 2) { p.step(far ? STEP.walls : STEP.roof); p.drum('hide', 0, H + 0.05, 0, [[R - 0.08, 0], [0, 0]], { seg: n, k: 0.6 }); } // closed under the roof; before it, near, you see in
  const stripe = (i) => (i % 2 ? 'cloth' : 'hide'), arc = (i) => ({ a0: i / n * TAU, a1: (i + 1) / n * TAU, seg });
  for (let i = 0; i < n; i++) {
    const h = damage > 1 ? between(p, 0.35, 1.7) : H, burnt = damage && (i % 5 === 1) ? 0.45 : 1;
    p.step(STEP.walls);
    if (i !== door || damage > 1) p.drum(stripe(i), 0, 0.08, 0, [[R, 0], [R - 0.05, h]], { ...arc(i), k: [0.75 * burnt, burnt] });
    if (damage > 1 || !far && i !== door) p.drum(stripe(i), 0, 0.08, 0, [[R - 0.13, h], [R - 0.13, 0]], { ...arc(i), k: damage > 1 ? 0.4 : 0.6 }); // the canvas seen from inside
    if (damage > 1) continue;
    p.step(STEP.roof);
    const roof = [[R + 0.45, H - 0.02], [R * 0.55, 3.45], [0.06, TOP]];
    if (damage === 1 && (i === 2 || i === 7)) {
      const a0 = i / n * TAU, m = far ? 2 : 4, cut = Array.from({ length: m + 1 }, (_, j) => (j % m ? between(p, 0.15, 0.85) : 0.5));
      p.sheet(stripe(i), (u, v) => { const q = v * cut[Math.round(u * m)]; return polar(roof[0][0] + (roof[1][0] - roof[0][0]) * q, a0 + TAU / n * (1 - u), roof[0][1] + (roof[1][1] - roof[0][1]) * q); }, { nu: m, nv: 1, w: 1.1, h: 2, one: true, vary: 0.5 });
      if (!far) { p.drum('void', 0, -0.1, 0, roof, arc(i)); blot(p, 'void', (s, t) => polar(2.45 - t * 0.55, a0 - 0.2 - s / 2.3, 3.0 + t * 0.55), 1.3, 1.1); } }
    else p.drum(stripe(i), 0, 0, 0, far ? [roof[0], roof[2]] : roof, { ...arc(i), k: far ? [burnt * 0.9, burnt] : [0.9 * burnt, burnt, burnt] });
    // the scalloped valance under the eave
    if (!far && !(damage === 1 && i % 4 === 1)) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU; p.sheet('flag', (u, v) => polar(R + 0.47, a0 + (a1 - a0) * u, H - 0.02 - v * (0.2 + 0.22 * Math.sin(Math.PI * u))), { nu: p.level ? 2 : 4, nv: 1, w: 1.1, h: 0.4 }); }
  }
  if (damage < 2) {
    p.step(STEP.trim);
    if (!far) {
      p.drum('void', 0, 0.1, 0, [[R - 0.5, 0], [R - 0.5, H - 0.2]], { seg: 10 });
      for (const s of [-1, 1]) { const e = polar(R + 0.02, FRONT + s * Math.PI / n, 0); beam(p, 'wood', e, [e[0], H, e[2]], 0.08); p.sheet('flag', (u, v) => [e[0] + s * u * 0.55 * (1 - v * 0.8), 0.1 + v * (H - 0.15), e[2] + 0.03 + u * 0.5 * (1 - v)], { nu: 3, nv: 3, w: 0.6, h: 2.4 }); }
      for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU + FRONT; guy(p, polar(R + 0.4, a, H - 0.05), Math.cos(a) * 3.2, Math.sin(a) * 3.2); }
      p.drum('flag', 0, TOP - 0.05, 0, [[0.05, 0], [0.17, 0.14], [0.02, 0.3]], { seg: 8 });
    } else p.sheet('flag', (u, v) => [(u - 0.5) * (0.9 + 1.2 * v), 0.1 + v * (H - 0.08), R * Math.cos(Math.PI / n)], { nu: 1, nv: 1, w: 1.4, h: H });
  } else { p.drum('rubble', 0, 0.11, 0, [[R - 0.15, 0], [0, 0.04]], { seg: n, k: 0.4 }); rubble(p, 1.4, 1.8, 1.4); rubble(p, -1, -0.6, 1.3, 7); }
  const flag = damage > 1 ? flagPole(p, 0, 0, 0, 4.2, { damage }) : flagPole(p, 0, TOP, 0, 1.2, { size: 1.4 });
  return { door: [0, 0, R + 0.4], smoke: undefined, flag };
}
