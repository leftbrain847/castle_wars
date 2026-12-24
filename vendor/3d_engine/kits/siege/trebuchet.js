// A counterweight trebuchet: the arm swings because the weight falls. The throw is worked out once from the real
// machine (arm, hanging weight, sling and stone as four masses on rods), so the sling trails, whips over and lets go
// the way one does, and the arm rocks to a stop afterwards. Loading winds it down again with the windlass.
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (where it throws) +z.
import { SIEGE_SHADE } from './shade_data.js';

export const TREBUCHET = {
  axle: 4.7, long: 6.3, short: 1.6, hang: 1.45, sling: 4.7, trough: 0.62,     // heights and lengths, m
  mass: { weight: 5200, stone: 80, arm: 420, pouch: 4 },                       // kg
  rest: 0.62,                                                                  // height of the arm's tip when wound down
  release: 40,                                                                 // degrees above level: when the stone is let go
  friction: { arm: 2600, weight: 1500, sling: 26 },                              // N m s; the crew brakes the arm once the stone has gone
  halfWidth: 1.15, base: 6.4, wheel: 0.46, stone: 0.46,
  windlass: { z: -2.45, y: 1.12, drum: 0.13 },
  acts: {
    ready: { seconds: 1, loop: true, fade: 0.2 }, throw: { seconds: 6, fade: 0 }, empty: { seconds: 1, loop: true, fade: 0.3 },
    load: { seconds: 7, fade: 0.2 }, roll: { seconds: 1, loop: true, fade: 0.4 }, wreck: { seconds: 2.2, fade: 0 },
  },
  steps: 60,                                                                   // samples a second kept of the throw
};
const RAD = Math.PI / 180, G = 9.81, ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;

/** The arm's angle when wound down: its long end points back (-z) and down. Angles are from +z, up positive. */
export const trebuchetRest = (T = TREBUCHET) => Math.PI + Math.asin((T.axle - T.rest) / T.long);

/** Throw it once: { n, dt, arm, weight, sling (angles at each sample), release: { t, z, y, vz, vy, speed } }. */
export function trebuchetThrow(T = TREBUCHET) {
  const m = T.mass, L1 = T.long, L2 = T.short, L3 = T.hang, L4 = T.sling, F = T.friction, I = m.arm * ((L1 + L2) ** 2 / 12 + ((L1 - L2) / 2) ** 2), n = Math.round(T.acts.throw.seconds * T.steps), h = 1 / 1200;
  const q = [trebuchetRest(T), -Math.PI / 2, 0, 0, 0, 0]; let held = m.stone + m.pouch, rel = null;
  const floor = T.trough + T.stone * 0.6;
  let when = 0; const min = Math.min, f = (s) => {
    const [a, w, g, da, dw, dg] = s, ca = Math.cos(a), sa = Math.sin(a), cw = Math.cos(w), sw = Math.sin(w), cg = Math.cos(g), sg = Math.sin(g), W = m.weight, S = held;
    // the weight hangs from the short end: position -L2*arm + L3*w; the stone from the long end: L1*arm + L4*g
    const A = [[I + W * L2 * L2 + S * L1 * L1, -W * L2 * L3 * Math.cos(a - w), S * L1 * L4 * Math.cos(a - g)], [0, W * L3 * L3, 0], [0, 0, S * L4 * L4]]; A[1][0] = A[0][1]; A[2][0] = A[0][2];
    const brake = rel ? min(16, 1 + 5 * Math.max(0, when - rel.t - 1)) : 1; let push = 0; const y = T.axle + L1 * sa + L4 * sg, vy = L1 * ca * da + L4 * cg * dg; if (y < floor && Math.cos(g) > -0.2) push = Math.max(0, (floor - y) * 9e4 - vy * 900); // the trough holds the stone up until the arm lifts it
    const b = [
      W * L2 * L3 * Math.sin(a - w) * dw * dw - S * L1 * L4 * Math.sin(a - g) * dg * dg - G * ca * (m.arm * (L1 - L2) / 2 - W * L2 + S * L1) - F.arm * brake * da + push * L1 * ca,
      -W * L2 * L3 * Math.sin(a - w) * da * da - W * G * L3 * cw - F.weight * brake * L3 * L3 * (dw - da * 0.2),
      S * L1 * L4 * Math.sin(a - g) * da * da - S * G * L4 * cg - F.sling * L4 * (rel ? 1 : 0) * dg + push * L4 * cg,
    ];
    // the weight and the sling only meet through the arm, so the 3 by 3 solves by hand
    const k1 = A[0][1] / A[1][1], k2 = A[0][2] / A[2][2], dda = (b[0] - k1 * b[1] - k2 * b[2]) / (A[0][0] - k1 * A[0][1] - k2 * A[0][2]);
    return [da, dw, dg, dda, (b[1] - A[1][0] * dda) / A[1][1], (b[2] - A[2][0] * dda) / A[2][2]];
  };
  const out = { n, dt: 1 / T.steps, arm: new Float32Array(n + 1), weight: new Float32Array(n + 1), sling: new Float32Array(n + 1), release: null }, per = Math.round(1 / h / T.steps), add = (s, d, k) => s.map((v, i) => v + d[i] * k);
  let s = q;
  for (let i = 0; i <= n; i++) {
    out.arm[i] = s[0]; out.weight[i] = s[1]; out.sling[i] = s[2];
    for (let j = 0; j < per; j++) { when = (i * per + j) * h;
      const a = f(s), b = f(add(s, a, h / 2)), c = f(add(s, b, h / 2)), d = f(add(s, c, h)); s = s.map((v, e) => v + h / 6 * (a[e] + 2 * b[e] + 2 * c[e] + d[e]));
      if (rel) continue;
      const vz = -L1 * Math.sin(s[0]) * s[3] - L4 * Math.sin(s[2]) * s[5], vy = L1 * Math.cos(s[0]) * s[3] + L4 * Math.cos(s[2]) * s[5];
      if (vz > 4 && s[0] < 2.6 && Math.atan2(vy, vz) < T.release * RAD) { rel = { t: (i * per + j + 1) * h, z: L1 * Math.cos(s[0]) + L4 * Math.cos(s[2]), y: T.axle + L1 * Math.sin(s[0]) + L4 * Math.sin(s[2]), vz, vy, speed: Math.hypot(vz, vy) }; held = m.pouch; }
    }
  }
  out.release = rel; return out;
}
let thrown = null;
/** The throw of the standard machine, worked out on first use. release.t: s after the act starts that your game sets the stone flying. */
export const trebuchetTrack = () => (thrown ??= trebuchetThrow());

const JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'frame', parent: 'root', at: [0, 0.6, 0] },
  { name: 'left', parent: 'frame', at: [1.15, 0.7, 0] }, { name: 'right', parent: 'frame', at: [-1.15, 0.7, 0] },
  { name: 'arm', parent: 'root', at: [0, TREBUCHET.axle, 0] },
  { name: 'weight', parent: 'root', at: [0, TREBUCHET.axle, TREBUCHET.short] },
  { name: 'sling', parent: 'root', at: [0, 0, 0] }, { name: 'pouch', parent: 'root', at: [0, 0, 0] }, { name: 'stone', parent: 'root', at: [0, 0, 0] },
  { name: 'rope', parent: 'root', at: [0, 0, 0] }, { name: 'windlass', parent: 'frame', at: [0, TREBUCHET.windlass.y, TREBUCHET.windlass.z] },
  { name: 'wheels_front', parent: 'root', at: [0, TREBUCHET.wheel, 2.35] }, { name: 'wheels_back', parent: 'root', at: [0, TREBUCHET.wheel, -2.35] },
];
const ID = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));

/** Set the moving parts from three angles (arm, weight, sling: from +z, up positive). */
function swing(J, a, w, g, stone, T = TREBUCHET) {
  const ca = Math.cos(a), sa = Math.sin(a), tz = T.long * ca, ty = T.axle + T.long * sa, sz = -T.short * ca, sy = T.axle - T.short * sa, pz = tz + T.sling * Math.cos(g), py = ty + T.sling * Math.sin(g);
  J.turn(ID.arm, Math.PI - a);                                                   // the arm is drawn level, long end at -z
  J.move(ID.weight, 0, sy - T.axle, sz - T.short); J.turn(ID.weight, -Math.PI / 2 - w); // drawn hanging straight down
  J.span(ID.sling, 0, ty, tz, 0, py, pz); J.move(ID.pouch, 0, py, pz); J.turn(ID.pouch, -Math.PI / 2 - g);
  if (stone) J.move(ID.stone, 0, py, pz); else J.hide(ID.stone);
}
const POSE = {
  ready(J) { swing(J, trebuchetRest(), -Math.PI / 2, slingAtRest(), true); },
  empty(J, c) { const K = trebuchetTrack(); swing(J, K.arm[K.n] + 0.012 * Math.sin(c.age * 0.9 + c.seed), -Math.PI / 2, -Math.PI / 2 + 0.05 * Math.sin(c.age * 1.3 + c.seed), false); },
  throw(J, c) {
    const K = trebuchetTrack(), u = Math.min(K.n - 1e-3, Math.max(0, c.t / K.dt)), i = Math.floor(u), k = u - i, at = (A) => A[i] + (A[i + 1] - A[i]) * k;
    swing(J, at(K.arm), at(K.weight), at(K.sling), c.t < K.release.t);
    const jolt = c.t < 2.4 ? Math.sin(c.t * 17) * Math.exp(-Math.max(0, c.t - 0.5) * 2.6) * Math.min(1, c.t * 3) : 0; J.turn(ID.frame, 0.02 * jolt); J.move(ID.root, 0, 0, 0.32 * lurch(c.t - K.release.t + 0.45)); J.turn(ID.frame, 0.02 * jolt);
  },
  load(J, c) {
    const T = TREBUCHET, K = trebuchetTrack(), w = T.windlass, wind = part(c.k, 0.08, 0.74), notch = Math.sin(wind * 60) * 0.006 * (wind > 0 && wind < 1 ? 1 : 0), a = lerp(wrap(K.arm[K.n]), trebuchetRest(), wind) + notch;
    const drag = part(c.k, 0.6, 0.86), g = lerp(-Math.PI / 2, slingAtRest(), drag), lay = Math.max(-Math.PI / 2, Math.asin(Math.max(-1, Math.min(0, (T.trough + 0.2 - (T.axle + T.long * Math.sin(a))) / T.sling))));
    swing(J, a, -Math.PI / 2 - 0.05 * Math.sin(wind * Math.PI), Math.max(g, lay), false);
    const hook = 0.86 * T.long; if (c.k < 0.93) J.span(ID.rope, 0, 0.6 + w.y - 0.6, w.z, 0, T.axle + hook * Math.sin(a), hook * Math.cos(a)); else J.hide(ID.rope);
    J.turn(ID.windlass, -wind * 34);
    const s = part(c.k, 0.8, 0.95); if (s > 0) { J.stretch(ID.stone, 1); const tz = T.long * Math.cos(a) + T.sling * Math.cos(g), ty = T.axle + T.long * Math.sin(a) + T.sling * Math.sin(g); J.move(ID.stone, lerp(2.1, 0, s), lerp(T.stone, ty, s) + Math.sin(s * Math.PI) * 0.9, lerp(tz + 0.5, tz, s)); J.turn(ID.stone, 0, 0, (1 - s) * 4); }
  },
  roll(J, c) { POSE.empty(J, c); const b = 0.006 * Math.sin(c.dist * 5); J.turn(ID.frame, b, 0, b * 0.7); },
  wreck(J, c) {
    const T = TREBUCHET, k = Math.min(1, c.t / 1.1), f = k * k, set = c.t > 1.1 ? Math.exp(-(c.t - 1.1) * 5) * Math.sin((c.t - 1.1) * 22) * 0.03 : 0, down = part(c.t, 0.15, 1.15) ** 1.6;
    J.turn(ID.left, 0.12 * f, 0.1 * f, -1.12 * f + set); J.turn(ID.right, -0.2 * f, 0, 1.3 * f - set);
    const y = lerp(T.axle, 0.95, down), a = lerp(wrap(trebuchetTrack().arm[trebuchetTrack().n]), Math.PI + 0.06, part(c.t, 0.1, 1.2)); J.turn(ID.arm, Math.PI - a + set, 0.35 * f, 0.1 * f); J.move(ID.arm, 0, y - T.axle, 0.3 * f);
    J.move(ID.weight, 0.25 * f, lerp(0, 1.15 - (T.axle - T.hang), down), lerp(-T.short, 0.4, f)); J.turn(ID.weight, 0.25 * f, 0.3 * f, 0.5 * down + set);
    J.hide(ID.sling); J.hide(ID.pouch); J.hide(ID.stone); J.turn(ID.frame, 0, 0, 0.05 * f);
  },
};
/** The whole machine rolls back and forward on its wheels as the weight falls: s since it began. */
const lurch = (t) => (t <= 0 ? 0 : -Math.sin(t * 2.7) * Math.exp(-t * 0.75) * Math.min(1, t * 3));
const wrap = (a) => a - Math.PI * 2 * Math.floor(a / (Math.PI * 2));
const slingAtRest = (T = TREBUCHET) => Math.asin((T.trough + T.stone * 0.6 - T.rest) / T.sling);

function draw(pen, level) {
  const T = TREBUCHET, near = level === 0, far = level === 2, W = T.halfWidth, B = T.base / 2, b = near ? 0.025 : 0.02, seg = near ? 12 : far ? 5 : 8, flat = { b: far ? 0 : b, corners: near };
  const board = (s, x, y, z, w, h, d, o) => pen.board(s, '#fff', x, y, z, w, h, d, { ...flat, ...o });
  /** A squared timber from a to b (w across x, h the other way). */
  const beam = (s, p, q, w, h, o = {}) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d), rx = Math.acos(d[1] / L), ry = Math.atan2(d[0], d[2]), square = Math.hypot(d[0], d[2]) < 1e-6 ? 0 : ry; pen.turn((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, square, 0, () => board(s, 0, 0, 0, w, L + (o.over ?? 0), h, { rx, long: 1, k: o.k })); };
  const bolt = (s, x, y, z, side, r = 0.035) => { if (near) pen.turned(s, '#fff', x, y, z, [[0, 0.035], [r * 0.7, 0.03], [r, 0.012], [r, 0]], { seg: 6, rz: -side * Math.PI / 2 }); };
  const strap = (s, z0, r) => pen.turned(s, '#fff', 0, 0, z0, [[r, -0.05], [r + 0.014, -0.04], [r + 0.014, 0.04], [r, 0.05]], { seg: near ? 14 : 8, rx: Math.PI / 2 });

  // the bed: two long sills, cross timbers, the trough the stone slides along
  for (const s of [-1, 1]) {
    board('frame:wood', s * W, 0.62, 0, 0.27, 0.3, T.base); if (!far) for (const e of [-1, 1]) { board('frame:iron', s * W, 0.62, e * (B - 0.16), 0.3, 0.33, 0.07); bolt('frame:iron', s * (W + 0.15), 0.62, e * (B - 0.16), s); }
  }
  for (const z of far ? [-2.9, 2.9] : [-2.9, -0.95, 0.95, 2.9]) board('frame:wood', 0, 0.6, z, W * 2 + 0.5, 0.2, 0.24, { k: 0.9 });
  if (!far) { board('frame:wood_pale', 0, 0.5 + 0.02, -0.35, 0.86, 0.06, 5.3, { k: 0.75 }); for (const s of [-1, 1]) board('frame:wood_pale', s * 0.42, 0.66, -0.35, 0.07, 0.26, 5.3); }
  // two A-frames: a pair of legs, a king post, ties and braces
  for (const [n, s] of [['left', 1], ['right', -1]]) {
    const x = s * W, S = `${n}:wood`, top = T.axle + 0.18;
    beam(S, [x, 0.7, 2.35], [x, top, 0.12], 0.22, 0.24); beam(S, [x, 0.7, -2.35], [x, top, -0.12], 0.22, 0.24);
    if (!far) {
      beam(S, [x, 0.72, 0], [x, T.axle - 0.2, 0], 0.19, 0.2, { k: 0.94 }); beam(S, [x + s * 0.02, 1.95, -1.62], [x + s * 0.02, 1.95, 1.62], 0.2, 0.17);
      beam(`${n}:wood_dark`, [x + s * 0.03, 0.8, 1.05], [x + s * 0.03, 1.95, 0.1], 0.13, 0.13); beam(`${n}:wood_dark`, [x + s * 0.03, 0.8, -1.05], [x + s * 0.03, 1.95, -0.1], 0.13, 0.13);
      beam(`${n}:wood_dark`, [s * (W + 0.95), 0.6, 0], [x + s * 0.08, 2.9, 0], 0.13, 0.13); board('frame:wood', s * (W + 0.5), 0.6, 0, 1.05, 0.17, 0.2, { k: 0.92 }); // the outside prop and its foot
      board(`${n}:iron`, x, T.axle - 0.02, 0, 0.255, 0.44, 0.36); for (const z of [-0.12, 0.12]) bolt(`${n}:iron`, x + s * 0.125, T.axle - 0.16, z, s); for (const z of [-1.62, 1.62]) bolt(`${n}:iron`, x + s * 0.12, 1.95, z * 0.94, s, 0.045);
      if (near) for (const z of [-1, 1]) for (let i = 0; i < 3; i++) pen.turn(x, 1.86 + i * 0.075, z * (1.64 - i * 0.045), 0, 0, 0, () => pen.turned(`${n}:rope`, '#fff', 0, 0, 0, [[0.175, -0.036], [0.205, 0], [0.175, 0.036]], { seg: 10, rx: z * -0.58, sx: 0.92 }));
    }
  }
  if (!far) { board('left:wood', 0, 3.05, 0.98, W * 2 + 0.3, 0.17, 0.17); board('left:wood', 0, 3.05, -0.98, W * 2 + 0.3, 0.17, 0.17); }
  // the arm, drawn level: thick at the axle, thin at the tip, bound with rope and iron
  const y = T.axle, arm = (z0, z1, r0, r1, s = 'arm:wood_pale') => pen.turn(0, y, z0, -Math.PI / 2, 0, 0, () => pen.turned(s, '#fff', 0, 0, 0, [[0, 0], [r0, 0], [r1, z0 - z1], [0, z0 - z1]], { seg: far ? 5 : near ? 10 : 7 }));
  arm(T.short + 0.24, -1.6, 0.27, 0.258); arm(-1.6, -T.long - 0.12, 0.248, 0.135);
  pen.turned('arm:iron', '#fff', -W - 0.24, y, 0, [[0, 0], [0.105, 0], [0.105, W * 2 + 0.48], [0, W * 2 + 0.48]], { seg, rz: -Math.PI / 2 });
  if (!far) {
    pen.turn(0, y, 0, 0, 0, 0, () => { for (const [z, r] of [[0.3, 0.266], [-0.3, 0.264], [T.short - 0.27, 0.27], [-1.58, 0.26]]) strap('arm:iron', z, r); });
    const wraps = near ? 5 : 2; for (const z of [-2.5, -3.7, -4.8]) for (let i = 0; i < wraps; i++) { const zz = z - i * (near ? 0.065 : 0.16), r = 0.248 - (0.113 * (-zz - 1.6)) / 4.8; pen.turned('arm:rope', '#fff', 0, y, zz, [[r, near ? -0.034 : -0.08], [r + 0.026, 0], [r, near ? 0.034 : 0.08]], { seg: near ? 12 : 7, rx: Math.PI / 2 }); }
    pen.rod('arm:iron', '#fff', [0, y, -T.long - 0.08], [0, y + 0.05, -T.long - 0.36], 0.03, { r1: 0.018, seg: 6 });
  }
  // the weight: a planked box in the side's own colour, strapped with iron, on two hanging bars
  const wz = T.short, wy = y - T.hang;
  const bw = 1.84, bh = 1.36, bd = 1.52, top = wy + 0.56, mid = top - bh / 2; // an open crate heaped with rock
  board('weight:team', 0, mid, wz, bw, bh, bd, { b: far ? 0 : 0.04, corners: true });
  if (!far) {
    for (const z of [-0.5, 0.5]) board('weight:iron', 0, mid, wz + z, bw + 0.07, bh + 0.05, 0.11); for (const y1 of [top - 0.06, top - bh + 0.06]) board('weight:iron', 0, y1, wz, bw + 0.08, 0.12, bd + 0.08);
    for (const s of [-1, 1]) { board('weight:wood', s * 0.5, wy + 0.86, wz, 0.13, 1.42, 0.3); for (const z of [-0.5, 0.5]) for (const e of [0.36, -0.1, -0.56]) bolt('weight:iron', s * (bw / 2 + 0.035), mid + e, wz + z, s, 0.045); bolt('weight:iron', s * 0.565, y, wz, s, 0.085); }
    pen.rod('weight:iron', '#fff', [-0.62, y, wz], [0.62, y, wz], 0.07, { seg: near ? 10 : 6, open: false });
    if (near) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) board('weight:team', -0.77 + i * 0.308, mid, wz + s * (bd / 2 + 0.005), 0.292, bh - 0.26, 0.05, { b: 0.018 });
    const rows = near ? [[7, 5, 0], [5, 3, 0.16]] : [[4, 3, 0]]; for (const [nx, nz, up] of rows) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const r = near ? 0.15 + 0.07 * pen.R() : 0.3, fx = (i + 0.5) / nx - 0.5, fz = (k + 0.5) / nz - 0.5, q = 1 - up * 1.6; pen.cushion('weight:stone', '#fff', fx * (bw - 0.2) * q, top + 0.02 + up + 0.2 * (0.25 - fx * fx) + (near ? 0.05 * pen.R() : 0), wz + fz * (bd - 0.2) * q, r * 2, r * 1.6, r * 1.8, { e: 0.5, ey: 0.55, seg: near ? 7 : 5, rx: pen.R() * 3, ry: pen.R() * 3, k: 0.55 + 0.35 * pen.R() }); }
  } else for (const s of [-1, 1]) board('weight:wood', s * 0.42, wy + 0.93, wz, 0.12, 1.1, 0.2);
  // sling: two cords one metre long up y (stretched to fit), a leather pouch, the stone
  for (const s of far ? [0] : [-1, 1]) pen.rod('sling:rope', '#fff', [s * 0.03, 0, 0], [s * 0.2, 0.97, 0], far ? 0.09 : 0.07, { seg: near ? 8 : 5 });
  if (!far) for (const d of [0.04]) pen.sheet('pouch:hide', '#fff', (u, v) => { const a = (u - 0.5) * 2.7, b = (v - 0.5) * 1.5 * (1 - 0.55 * Math.abs(u - 0.5) * 2), r = T.stone + d; return [Math.sin(a) * Math.cos(b) * r, -Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r]; }, { nu: near ? 14 : 7, nv: near ? 8 : 4, one: false }); // a leather cup
  ball(pen, 'stone:team', T.stone, near ? 14 : far ? 6 : 9);
  // the windlass: a drum between the sills with bars to heave on; its rope to the arm
  if (!far) {
    const w = T.windlass; pen.turned('windlass:wood', '#fff', -W, w.y, w.z, [[0, 0], [w.drum, 0], [w.drum, W * 2], [0, W * 2]], { seg: near ? 12 : 7, rz: -Math.PI / 2 });
    for (const s of [-1, 1]) { board('frame:wood_dark', s * W, 0.98, w.z, 0.2, 0.62, 0.3); for (let i = 0; i < (near ? 3 : 2); i++) { const a = i * Math.PI / (near ? 3 : 2), l = 0.62; pen.rod('windlass:wood_pale', '#fff', [s * (W + 0.2), w.y - l * Math.cos(a), w.z - l * Math.sin(a)], [s * (W + 0.2), w.y + l * Math.cos(a), w.z + l * Math.sin(a)], 0.032, { seg: near ? 7 : 4, open: false }); } pen.rod('windlass:iron', '#fff', [s * W, w.y, w.z], [s * (W + 0.32), w.y, w.z], 0.055, { seg: near ? 8 : 5, open: false }); }
    if (near) for (let i = 0; i < 7; i++) pen.turned('windlass:rope', '#fff', -0.2 + i * 0.062, w.y, w.z, [[w.drum, -0.031], [w.drum + 0.03, 0], [w.drum, 0.031]], { seg: 10, rz: -Math.PI / 2 }); else pen.turned('windlass:rope', '#fff', -0.22, w.y, w.z, [[w.drum + 0.02, 0], [w.drum + 0.02, 0.44]], { seg: 6, rz: -Math.PI / 2 });
    pen.rod('rope:rope', '#fff', [0, 0, 0], [0, 1, 0], 0.06, { seg: near ? 7 : 4 });
  }
  // wheels: plank discs with an iron tyre and a hub
  for (const [n, z] of [['wheels_front', 2.35], ['wheels_back', -2.35]]) {
    const r = T.wheel; if (!far) pen.rod(`${n}:wood_dark`, '#fff', [-W - 0.42, r, z], [W + 0.42, r, z], 0.075, { seg: near ? 8 : 5, open: false });
    for (const s of [-1, 1]) {
      const x = s * (W + 0.3); pen.turned(`${n}:wood`, '#fff', x - 0.07, r, z, [[0, 0], [r - 0.03, 0], [r - 0.03, 0.14], [0, 0.14]], { seg: near ? 20 : far ? 7 : 12, rz: -Math.PI / 2 });
      if (far) continue; pen.turned(`${n}:iron`, '#fff', x - 0.075, r, z, [[r - 0.045, -0.004], [r - 0.008, 0], [r, 0.02], [r, 0.13], [r - 0.008, 0.15], [r - 0.045, 0.154]], { seg: near ? 20 : 12, rz: -Math.PI / 2 });
      pen.turned(`${n}:iron`, '#fff', x + (s > 0 ? 0.06 : -0.06), r, z, [[0.11, 0], [0.1, 0.05], [0.06, 0.07], [0, 0.075]], { seg: near ? 10 : 6, rz: -s * Math.PI / 2 });
      if (near) for (const e of [-0.15, 0.15]) board(`${n}:wood_dark`, x + s * 0.082, r, z + e, 0.035, r * 1.55, 0.09, { b: 0.01 });
    }
  }
}
/** A round thing with smooth shading, centred on its joint's rest (0, 0, 0). */
function ball(pen, slot, r, n) { const P = []; const m = Math.max(4, Math.round(n * 0.6)); for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + Math.PI * i / m; P.push([Math.max(0, r * Math.cos(a)), r * Math.sin(a)]); } pen.turned(slot, '#fff', 0, 0, 0, P, { seg: n }); }

export const trebuchet = {
  fixed: ['root', 'frame', 'left', 'right', 'windlass'], shade: SIEGE_SHADE.trebuchet,
  name: 'trebuchet', radius: 5.5, seed: 3, joints: JOINTS, prepare: trebuchetTrack, acts: TREBUCHET.acts, draw,
  anchors: { stone: { joint: 'pouch', at: [0, 0, 0] }, crew_left: { joint: 'root', at: [1.9, 0, -2.5] }, crew_right: { joint: 'root', at: [-1.9, 0, -2.5] }, loader: { joint: 'root', at: [1.7, 0, 0.4] } },
  pose(J, c) {
    J.hide(ID.rope); POSE[c.act](J, c);
    const w = (c.dist + J.p[ID.root * 8 + 6]) / TREBUCHET.wheel; J.turn(ID.wheels_front, w); J.turn(ID.wheels_back, w);
  },
};
