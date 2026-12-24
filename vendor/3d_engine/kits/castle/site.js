// The building site the game shows with anything going up: stout scaffold poles, plank decks at each lift with a rail, braces, a ladder, dressed stone and timber waiting, a barrow
// or a bucket hoist. It has to say "building site" from 60 m. Its own small geometry on the castle material, so the finished piece holds none of it.
//
//   const a = buildingSite(THREE, { shapePen }, { w: 8, d: 7, h: 5, r: 3.6, level: 1, seed: 3 }); // square houses: down one side and along the back, inside w x d; nothing at level 2
//   const b = buildingSite(THREE, { shapePen }, { ...a, round: 3.9 });                             // round ones: an arc of this radius behind
//   const c = towerSite(THREE, { shapePen }, { round: 3.7, h: 9, level: 2 });                      // towers ({ round }), keeps ({ w, d }), gatehouses ({ twin: [x, z, r] }); drawn at every level
//   const d = wallSite(THREE, { shapePen }, { length: 12, h: 7.2, out: 1.7, level: 0 });           // along the inner side (-z) of one wall piece, `out` metres behind its middle
import { castlePen } from './pen.js';

export const SITE = {
  inset: 0.2, rise: 0.8, most: 5.5, tall: 9,   // metres in from the edge; a building's scaffold as a share of h, and its cap; the cap for towers and walls
  pole: 0.11, ledger: 0.08, farPole: 0.2,      // radii; far off only fat poles survive
  deck: { wide: 0.7, thick: 0.12 }, rail: 0.95, three: 6, // a rail this far above its deck; scaffolds taller than `three` get three lifts
  arc: 130,                                    // degrees of a round site
  bay: 5.5,                                    // the longest bay along a wall
  climb: { steps: 8, upper: 3 },               // a wall's scaffold climbs with it (castle.js packs both in build order): the upper stage comes at this step of eight
};
const DEG = Math.PI / 180;

/** Poles at every joint of each run, decks and a rail along every bay. runs: [[[x, z], ...]], off: [x, z] how far a deck sits from the pole line (a function of the bay's middle). */
function scaffold(p, runs, { H, lifts, rails = lifts.length, off = () => [0, 0], braces = [], ladder = -1, poles, gap = -1, staged = false }) {
  const level = p.level, R = p.R, far = level > 1, bays = runs.flatMap((pts) => pts.slice(1).map((b, i) => [pts[i], b]));
  const rod = (a, b, r, o = {}) => p.rod('wood', a, b, r, { seg: level ? 3 : 4, ...o });
  // staged: in two build steps, up to the first lift and then the rest, so a wall's scaffold climbs with it
  const mid = staged ? Math.min(H - 0.5, lifts[0] + SITE.rail) : 0, pole = (x, z, y0, y1) => rod([x, y0, z], [x, y1, z], far ? SITE.farPole : SITE.pole, { seg: level ? 3 : 4, k: 0.75 + R() * 0.2 });
  for (const [x, z] of poles ?? runs.flat()) {
    const top = H * (0.97 + R() * 0.06);
    p.step(0); pole(x, z, -1.2, staged ? mid : top);
    if (staged) { p.step(1); pole(x, z, mid, top); }
  }
  bays.forEach(([a, b], n) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, [ox, oz] = off(mx, mz), W = SITE.deck.wide;
    lifts.forEach((y, l) => {
      p.step(staged && l ? 1 : 0);
      if (far) { if (l === lifts.length - 1) { const nx = -dz / L * W / 2, nz = dx / L * W / 2; p.sheet('planks', (u, v) => [a[0] + dx * u + ox + nx * (v * 2 - 1), y, a[1] + dz * u + oz + nz * (v * 2 - 1)], { nu: 1, nv: 1, w: L, h: W }); } return; }
      if (n === gap && l === 0) return; // a game-distance building site leaves one lower bay open, to keep its budget
      p.block('planks', mx + ox, y - SITE.deck.thick + (n % 2) * 0.025, mz + oz, L + 0.14, SITE.deck.thick, W, { b: 0, ry, k: 1.02 + (n % 2) * 0.1 });
      if (l >= lifts.length - rails) rod([a[0], y + SITE.rail, a[1]], [b[0], y + SITE.rail, b[1]], SITE.ledger, { k: 0.9 });
    });
    p.step(0);
    if (braces.includes(n)) rod([a[0], 0, a[1]], [b[0], lifts[0], b[1]], SITE.ledger, { k: 0.7 });
    if (n === ladder && !far) {
      // the ladder runs along the bay, so it never reaches past the pole line
      const nx = -dz / L, nz = dx / L, s = Math.sign(nx * mx + nz * mz) || 1, e = -0.2 * s /* just inside the pole line, up through the deck */, at = (t, y, q) => [a[0] + dx * t + nx * (e + q), y, a[1] + dz * t + nz * (e + q)], top = lifts[0] + 0.45, f = (t) => 0.14 + 0.5 * t;
      for (const q of [-0.22, 0.22]) rod(at(f(0), -0.1, q), at(f(1), top, q), 0.06);
      if (level === 0) for (let i = 1; i <= 4; i++) { const t = i / 5; p.sheet('wood', (u, v) => at(f(t) + (v - 0.5) * 0.12 / L, top * t, (u - 0.5) * 0.46), { nu: 1, nv: 1, w: 0.5, h: 0.1 }); }
    }
  });
}

const lump = (p, slot, x, y, z, w, h, d, ry = 0, k = 1) => p.block(slot, x, y, z, w, h, d, { b: 0, ry, k });
/** A stack of dressed stone: two below, one across them. */
function stones(p, x, z, ry, n = 3) {
  const c = Math.cos(ry), s = -Math.sin(ry);
  if (n === 1) return lump(p, 'stone', x, -0.08, z, 0.9, 0.62, 0.55, ry);
  for (const e of [-1, 1]) lump(p, 'stone', x + c * e * 0.3, -0.08, z + s * e * 0.3, 0.55, 0.5, 0.5, ry + e * 0.08, 0.9);
  if (n > 2) lump(p, 'stone', x, 0.42, z, 0.75, 0.4, 0.46, ry + p.R() * 0.3 - 0.15, 1.05);
}
/** Squared timbers, stacked. */
function timber(p, x, z, ry, n = 3, len = 1.7) {
  const c = Math.cos(ry), s = -Math.sin(ry);
  for (let i = 0; i < n; i++) { const e = i < 2 ? (i - 0.5) * 0.3 : 0; lump(p, 'wood', x - s * e, i < 2 ? -0.02 : 0.22, z + c * e, len * (0.85 + p.R() * 0.15), 0.24, 0.24, ry + p.R() * 0.08 - 0.04, 0.9 + p.R() * 0.25); }
}

export function buildingSite(THREE, { shapePen }, { w = 6, d = 6, h = 4, r, round, level = 0, seed = 1 } = {}) {
  const p = castlePen(shapePen, { seed, level });
  if (level < 2) {
    const x = w / 2 - SITE.inset, z = d / 2 - SITE.inset, H = Math.min(SITE.most, h * SITE.rise), lifts = [(H - SITE.rail) * 0.5, H - SITE.rail - 0.1];
    // square: the corner is cut off, so it stays within the piece's circle; round: an arc behind, towards the left
    const run = round
      ? [0, 1, 2, 3].map((i) => { const a = (-90 - SITE.arc * 0.72 + SITE.arc * i / 3) * DEG; return [Math.cos(a) * round, Math.sin(a) * round]; })
      : [[-x, z * 0.62], [-x, -z * 0.54], [-x * 0.54, -z], [x * 0.72, -z]];
    const off = round ? undefined : (mx, mz) => { const e = SITE.deck.wide / 2; return Math.abs(mx) > x - 0.05 ? [e, 0] : Math.abs(mz) > z - 0.05 ? [0, e] : [e * 0.7, e * 0.7]; };
    scaffold(p, [run], { H, lifts, rails: 1, off, braces: level ? [] : [1], ladder: level ? -1 : 0, gap: level ? 1 : -1 });
    // what waits at the front right, outside the walls
    const k = round ? Math.min(1, (r ?? round) * 0.93 / Math.hypot(x, z)) : 1, sx = round ? x * k : x - 0.6, sz = round ? z * k : z - 0.55;
    p.step(1); stones(p, sx, sz, 0.3, level ? 1 : 2);
    if (!level) {
      timber(p, round ? sx + 0.1 : x - 0.3, round ? sz - 1 : -z * 0.2, Math.PI / 2 - 0.12, 2, Math.min(1.7, d * 0.3));
      const bx = sx - 1.25, bz = sz + 0.05; // the barrow
      lump(p, 'planks', bx, 0.24, bz, 0.75, 0.32, 0.5, 0.2, 1.1); p.sheet('iron', (u, v) => [bx + 0.5 + (u - 0.5) * 0.4, v * 0.4 - 0.02, bz - 0.1], { nu: 1, nv: 1, w: 0.4, h: 0.4 });
    }
  }
  return p.geometry(THREE);
}

/** Scaffolding as tall as the finished walls (at most SITE.tall). */
export function towerSite(THREE, { shapePen }, { round, w, d, twin, h = 9, level = 0, seed = 1 } = {}) {
  const p = castlePen(shapePen, { seed, level }), H = Math.min(SITE.tall, h), n = H > SITE.three && !level ? 3 : 2, lifts = Array.from({ length: n }, (_, i) => (H - SITE.rail - 0.15) * (i + 1) / n);
  const arc = (cx, cz, r, a0, a1, bays) => Array.from({ length: bays + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / bays) * DEG; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  let runs, ground;
  if (twin) { const [tx, tz, r] = twin; runs = [arc(-tx, tz, r, 70, 270, 2), arc(tx, tz, r, -90, 110, 2)]; ground = [tx + r * 0.3, tz + r + 0.2]; }
  else if (w) { const x = w / 2, z = d / 2; runs = [[[-x, z * 0.7], [-x, -z], [0, -z], [x, -z], [x, z * 0.7]]]; ground = [x - 0.2, z + 0.9]; }
  else { runs = [arc(0, 0, round, -250, 10, 4)]; ground = [round * 0.72, round * 0.74]; }
  // far off, four poles are all that show
  const all = runs.flat(), poles = level > 1 ? (runs.length > 1 ? [all[0], all[2], all[3], all[5]] : [all[0], all[1], all[3], all[4]]) : undefined;
  scaffold(p, runs, { H, lifts, rails: level ? 1 : 2, braces: level ? [] : [0, 1, 2, 3], ladder: level ? -1 : 1, poles });
  if (level < 2) {
    p.step(1); const [gx, gz] = ground; stones(p, gx, gz, -0.5, level ? 1 : 3); timber(p, -gx, gz, 0.5, level ? 1 : 3);
    if (!level) { // the hoist: an arm out from a pole top, a rope and a bucket
      const [x, z] = all[all.length - 1], k = 0.75 / Math.hypot(x, z), ax = x * (1 + k), az = z * (1 + k);
      p.rod('wood', [x, H - 0.25, z], [ax, H - 0.05, az], SITE.pole, { seg: 4 }); p.rod('hide', [ax, H - 0.1, az], [ax, H * 0.45, az], 0.035, { seg: 3 }); lump(p, 'planks', ax, H * 0.45 - 0.42, az, 0.42, 0.42, 0.42, 0.3, 0.9);
    }
  }
  return p.geometry(THREE);
}

/** A wall going up: scaffold along its inner side. h: the finished wall's height; out: metres from the wall's middle line to the poles. */
export function wallSite(THREE, { shapePen }, { length = 10, h = 7.2, out = 1.75, level = 0, seed = 1 } = {}) {
  const p = castlePen(shapePen, { seed, level }), H = Math.min(SITE.tall, h), L = Math.max(0.8, length - 0.5), n = level > 1 ? 1 : Math.ceil(L / SITE.bay);
  const run = Array.from({ length: n + 1 }, (_, i) => [-L / 2 + (L * i) / n, -out]), lifts = [H * 0.42, H - SITE.rail - 0.1];
  scaffold(p, [run], { H, lifts, rails: 1, off: () => [0, SITE.deck.wide / 2], braces: level ? [] : [0], ladder: level || n < 2 ? -1 : n - 1, staged: true });
  if (level === 0 && length > 4) { p.step(0); if (seed % 2) stones(p, -L * 0.2, -out - 0.75, 0.15); else timber(p, L * 0.15, -out - 0.65, 0.08); }
  const g = p.geometry(THREE), [low, all] = g.userData.steps;
  g.userData.steps = Array.from({ length: SITE.climb.steps }, (_, i) => (i < SITE.climb.upper ? low : all));
  return g;
}
