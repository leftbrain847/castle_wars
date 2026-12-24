// The war elephant: a sculpted, jointed animal in one toy colour with a cloth, girths and a wooden tower for archers. It walks and charges
// with planted feet (each leg is solved to its footprint), sweeps its tusks, trumpets, and goes down on its knees and over when it dies.
// Data and arithmetic only (no three.js): see src/beast_rig.js. Metres, front +z.
import { ELEPHANT, ELEPHANT_JOINTS } from './elephant_rig.js';
import { ELEPHANT_DATA } from './elephant_data.js';

export { ELEPHANT, ELEPHANT_JOINTS };
const { sin, cos, PI, max, min, sqrt, atan2, acos, exp, floor } = Math, TAU = PI * 2;
const ID = Object.fromEntries(ELEPHANT_JOINTS.map((j, i) => [j.name, i])), AT = ELEPHANT_JOINTS.map((j) => j.at);
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (t, a, b) => ease((t - a) / (b - a)), bump = (t, a, b) => (t <= a || t >= b ? 0 : sin((t - a) / (b - a) * PI) ** 2), fract = (v) => v - floor(v), lerp = (a, b, k) => a + (b - a) * k;
const LEGS = ['front_L', 'front_R', 'back_L', 'back_R'].map((n, i) => {
  const u = ID[`${n}_upper`], l = u + 1, f = u + 2, [x, uy, uz] = AT[u], [, ly, lz] = AT[l], [, fy, fz] = AT[f];
  return { i, u, l, f, x, z: fz, y: fy, front: i < 2, A: sqrt((ly - uy) ** 2 + (lz - uz) ** 2), B: sqrt((fy - ly) ** 2 + (fz - lz) ** 2), a0: atan2(lz - uz, uy - ly), b0: atan2(fz - lz, ly - fy) };
});
// what this frame's pose is made of: written by an act, read by finish()
const W = { bx: 0, by: 0, bz: 0, pitch: 0, yaw: 0, roll: 0, chest: 0, chestYaw: 0, head: 0, headYaw: 0, headRoll: 0, jaw: 0, ear: 0, flap: 0, trunk: new Float32Array(6), sway: new Float32Array(6), tail: 0, tailSway: 0, slack: 0, lag: -1, tailCurl: 0, fx: new Float32Array(4), fy: new Float32Array(4), fz: new Float32Array(4), fp: new Float32Array(4), glide: new Float32Array(4) };
function clear() { for (const k in W) if (typeof W[k] === 'number') W[k] = 0; else W[k].fill(0); W.lag = -1; for (const L of LEGS) { W.fx[L.i] = L.x; W.fy[L.i] = L.y; W.fz[L.i] = L.z; } }

/** The easy things that never stop: breath, ears, trunk, tail. */
function alive(c, amount = 1) {
  const t = c.age + c.seed * 1.7, f = max(0, sin(t * 0.9 + sin(t * 0.37) * 2)); W.ear += 0.1; W.flap = (0.14 + 0.42 * f * f) * sin(t * 3.4) * amount; W.tail = 0.05; W.tailSway = 0.35 * sin(t * 1.7) * amount; W.by += 0.008 * sin(t * 1.5);
  for (let i = 0; i < 6; i++) { W.sway[i] += 0.07 * sin(t * 0.8 - i * 0.55) * amount; W.trunk[i] += (0.03 + 0.05 * sin(t * 0.55 - i * 0.6)) * amount; }
}
/** Walking or charging: every foot has its own print on the ground, from the ground covered. */
function gait(c, G, run) {
  const p = c.dist / G.stride, half = G.stride * G.duty / 2;
  for (const L of LEGS) {
    const q = fract(p + 1 - ELEPHANT.order[L.i]), down = q < G.duty, k = down ? q / G.duty : (q - G.duty) / (1 - G.duty);
    if (down) { const off = part(k, 0.78, 1); W.fz[L.i] = L.z + half * (1 - 2 * k); W.fy[L.i] = L.y + off * 0.06; W.fp[L.i] = off * 0.3; W.glide[L.i] = G.glide * (1 - 2 * k); }
    else { const e = ease(k); W.fz[L.i] = L.z + half * (2 * e - 1); W.fy[L.i] = L.y + G.lift * sin(PI * min(1, k * 1.08)) ** 1.3 + 0.06 * (1 - k) ** 3; W.fp[L.i] = 0.3 * (1 - part(k, 0, 0.2)) + (L.front ? 0.55 : 0.35) * bump(k, 0, 0.85) - 0.12 * bump(k, 0.7, 1); W.glide[L.i] = G.glide * (2 * e - 1); }
  }
  const s = sin(p * TAU), s2 = cos(p * 2 * TAU);
  W.by = -G.drop + (run ? 0.085 : 0.032) * s2; W.roll = (run ? 0.035 : 0.055) * sin(p * TAU + 0.9); W.bx = (run ? 0.03 : 0.06) * sin(p * TAU + 0.9); W.pitch = (run ? 0.055 : 0.02) * sin(p * 2 * TAU + 0.6); W.yaw = 0.02 * s; W.chestYaw = 0.035 * s;
  W.head = (run ? 0.09 : 0.075) * sin(p * 2 * TAU - 0.7); W.lag = p; W.headYaw = -0.03 * s;
  for (let i = 0; i < 6; i++) { W.trunk[i] = 0.05 * sin(p * 2 * TAU - 0.9 - i * 0.5); W.sway[i] = (run ? 0.05 : 0.075) * sin(p * TAU - 0.6 - i * 0.5); }
}
const ACT = {
  idle(c) { alive(c); const t = c.age * 0.45 + c.seed, s = sin(t); W.bx = 0.05 * s; W.roll = 0.022 * s; W.head = 0.03 * sin(t * 1.9); W.headYaw = 0.09 * sin(t * 0.8 + 1); W.by -= 0.02; W.trunk[4] -= 0.25; W.trunk[5] -= 0.4; },
  walk(c) { gait(c, ELEPHANT.walk, false); const h = W.by; alive(c, 0.7); W.by = h; W.tailSway = 0.3 * sin(c.dist * 3.3); W.trunk[5] -= 0.25; },
  charge(c) {
    gait(c, ELEPHANT.charge, true); const t = c.age * 7; W.ear = 0.95; W.flap = 0.16 * sin(c.dist * TAU * 2 / ELEPHANT.charge.stride - 1.4); W.head -= 0.1; W.jaw = 0.16; W.tail = 0.75; W.tailCurl = -0.85; W.tailSway = 0.25 * sin(t); // ears wide, tail up, trunk curled out of the way of the tusks
    for (let i = 0; i < 6; i++) W.trunk[i] += CURL[i];
  },
  attack(c) {
    const t = c.t, h = ELEPHANT.attack.hit, back = part(t, 0, 0.5) * (1 - part(t, 0.62, h)), hit = part(t, 0.62, h) * (1 - part(t, h + 0.18, 1.8)), side = c.seed % 2 ? 1 : -1, toss = bump(t, h - 0.1, h + 0.55);
    W.bz = -0.4 * back + 0.62 * hit; W.pitch = -0.17 * back + 0.1 * hit; W.by = -0.05 * back - 0.12 * hit; W.chest = -0.05 * back + 0.06 * hit; W.head = 0.55 * back + 0.25 * hit - 1.2 * toss; W.headYaw = side * (0.5 * back - 0.55 * hit); W.headRoll = side * 0.3 * (back - hit); W.jaw = 0.2 * (back + hit); W.ear = 0.75 * part(t, 0, 0.3) * (1 - part(t, 1.4, 1.9)); W.tail = 0.6 * (back + hit);
    for (let i = 0; i < 6; i++) { W.trunk[i] = CURL[i] * 0.55 * (back + hit) * (1 - toss) - 0.42 * toss; W.sway[i] = side * (-0.16 * back + 0.2 * hit) * (i + 1) / 4; }
    const step = part(t, 0.55, h - 0.05) * (1 - part(t, 1.3, 1.75)), lift = bump(t, 0.5, h) + 0.6 * bump(t, 1.3, 1.75), L = side > 0 ? 0 : 1; W.fz[L] += 0.42 * step; W.fy[L] += 0.36 * lift; W.fp[L] = 0.6 * lift; W.glide[L] = 0.12 * step;
  },
  trumpet(c) {
    alive(c, 0.4); const t = c.t, k = part(t, 0.1, 0.6) * (1 - part(t, 1.7, 2.35)), shake = k * sin(t * 26) * 0.018; W.head = -0.42 * k + shake; W.chest = -0.05 * k; W.pitch = -0.05 * k; W.by += 0.02 * k; W.jaw = 0.5 * k; W.ear = 0.1 + 0.8 * k; W.flap *= 1 - k; W.tail = 0.5 * k;
    for (let i = 0; i < 6; i++) { W.trunk[i] = -[0.75, 0.62, 0.42, 0.25, 0.1, -0.35][i] * k + shake * 2; W.sway[i] *= 1 - k; }
    const s = bump(t, 0.35, 0.85); W.fy[0] += 0.3 * s; W.fp[0] = 0.5 * s;
  },
  fall(c) {
    const F = ELEPHANT.fall, t = c.t, knees = min(1, max(0, t / F.knees)) ** 1.8, over = min(1, max(0, (t - F.knees * 0.75) / (F.down - F.knees * 0.75))) ** 2.1, after = t - F.down, rock = after > 0 ? exp(-after * 4.5) * sin(after * 11) : 0, jolt = t > F.knees ? exp(-(t - F.knees) * 7) * sin((t - F.knees) * 24) * 0.03 : 0;
    W.roll = -1.5 * over + 0.055 * rock; W.pitch = 0.2 * knees * (1 - over) + jolt; W.by = -0.52 * knees * (1 - over) - 1.06 * over + 0.02 * abs1(rock) + jolt; W.bx = 0.75 * over; W.bz = 0.12 * knees; W.chest = 0.1 * knees * (1 - over);
    W.head = -0.35 * knees * (1 - over) + 0.18 * over; W.headRoll = -0.12 * over + 0.05 * rock; W.headYaw = 0.12 * over; W.jaw = 0.12 + 0.12 * over; W.ear = 0.45 * knees * (1 - over) + 0.12 * over; W.flap = 0.1 * rock; W.tail = 0.1; W.tailSway = -0.5 * over; W.slack = over;
    for (let i = 0; i < 6; i++) { W.trunk[i] = -0.3 * knees * (1 - over) * (i < 3 ? 1 : 0.4) - 0.16 * over; W.sway[i] = 0.05 * rock - 0.05 * over; }
    for (const L of LEGS) { const b = L.front ? 1 : 0.35; W.fz[L.i] = L.z - (L.front ? 0.62 : 0.1) * knees; W.fy[L.i] = L.y + 0.02 * knees; W.fp[L.i] = (L.front ? 1.25 : 0.3) * knees * b; }
  },
};
const CURL = [-0.62, -0.5, -0.45, -0.5, -0.62, -0.7], abs1 = (v) => (v < 0 ? -v : v);
const STIFF = [[-0.75, -0.95, 0.5], [0.28, -0.3, 0.3], [-0.42, -0.5, 0.35], [0.4, -0.2, 0.3]]; // how the legs lie once it is down: shoulder, knee, foot

function finish(J) {
  J.move(ID.body, W.bx, W.by, W.bz); J.turn(ID.body, W.pitch, W.yaw, W.roll); J.turn(ID.chest, W.chest, W.chestYaw); J.turn(ID.head, W.head - W.chest * 0.6, W.headYaw, W.headRoll); J.turn(ID.jaw, W.jaw);
  for (let i = 0; i < 6; i++) J.turn(ID.trunk_1 + i, W.trunk[i], 0, W.sway[i]);
  const e = W.ear + W.flap; J.turn(ID.ear_L, 0, -e, 0.04 * e); J.turn(ID.ear_L_tip, 0, -e * 0.35 - W.flap * 0.8); J.turn(ID.ear_R, 0, e, -0.04 * e); J.turn(ID.ear_R_tip, 0, e * 0.35 + W.flap * 0.8);
  J.turn(ID.tail_1, W.tail, 0, W.tailSway * 0.6); J.turn(ID.tail_2, W.tail * 0.5 + W.tailCurl, 0, W.tailSway);
  // the tower rides a beat behind the back it stands on, and slides off when the animal goes over
  const q = W.lag * TAU; if (W.lag >= 0) J.turn(ID.tower, 0.03 * sin(q * 2 - 0.9), 0, 0.045 * sin(q - 0.5)); else J.turn(ID.tower, -W.pitch * 0.35, 0.18 * W.slack, -W.roll * 0.3 * (1 - W.slack) - 0.3 * W.slack);
  if (W.slack > 0) J.move(ID.tower, 0.16 * W.slack, 0.42 * W.slack, 0);
  J.solve(0, ID.chest);
  for (const L of LEGS) {
    const par = J.parent[L.u], lean = W.pitch + (L.front ? W.chest : 0), i = L.i; J.move(L.u, 0, 0, W.glide[i]); J.solve(L.u, L.u);
    const hy = J.P[L.u * 3 + 1], hz = J.P[L.u * 3 + 2], hx = J.P[L.u * 3], dz = W.fz[i] - hz, dy = hy - W.fy[i], dx = W.fx[i] - hx, far = L.A + L.B - 0.002, d = max(0.35, min(far, sqrt(dz * dz + dy * dy))), base = atan2(dz, max(0.05, dy));
    const a = base + acos(max(-1, min(1, (L.A * L.A + d * d - L.B * L.B) / (2 * L.A * d)))), kz = L.A * sin(a), ky = L.A * cos(a), b = atan2(d * sin(base) - kz, d * cos(base) - ky);
    const up = -(a - L.a0), low = -(b - L.b0), s = STIFF[i], q = W.slack; void par;
    J.turn(L.u, lerp(up - lean, s[0], q), 0, lerp(atan2(dx, max(0.3, dy)) - W.roll, i % 2 ? 0.3 : -0.06, q)); J.turn(L.l, lerp(low - up, -s[1], q)); J.turn(L.f, lerp(W.fp[i] - low, s[2], q));
  }
}

/** A tall pointed shield hung on a side wall (s: which side), bulging outward, with a dark rim and a boss. */
function kite(pen, s, x, y, z, near) {
  const wide = (v) => 0.215 * min(1, sqrt(max(0, v * 7))) * sqrt(max(0, 1 - max(0, (v - 0.3) / 0.7) ** 1.7)), at = (k, d) => (u, v) => { const w = wide(v) * k + 0.002, a = (s > 0 ? u : 1 - u) * 2 - 1; return [x + s * (0.05 - 0.05 * a * a + d), y + 0.36 * k - v * 0.82 * k, z + a * w]; };
  pen.sheet('tower:team', '#fff', at(1, 0.012), { nu: near ? 6 : 2, nv: near ? 8 : 4, one: true }); if (near) { pen.sheet('tower:wood_dark', '#fff', at(1.13, 0), { nu: 6, nv: 8, one: true }); pen.turned('tower:iron', '#fff', x + s * 0.055, y + 0.12, z, [[0.06, 0], [0.05, 0.03], [0, 0.045]], { seg: 8, rz: -s * PI / 2 }); }
}
function draw(pen, level) {
  const near = level === 0, far = level === 2, flat = { b: far ? 0 : 0.018, corners: near }, board = (s, x, y, z, w, h, d, o) => pen.board(s, '#fff', x, y, z, w, h, d, { ...flat, ...o }), y0 = 3.1, X = 0.77, z0 = -1.08, z1 = 0.36, zc = (z0 + z1) / 2, D = z1 - z0, H = 0.68;
  // the tower: a floor on two padded bearers, corner posts, planked walls with battlements, shields along the sides
  board('tower:wood', 0, y0, zc, X * 2 + 0.12, 0.1, D + 0.12, { k: 0.85 });
  for (const s of [-1, 1]) if (!far) { pen.rod('tower:hide', '#fff', [s * 0.44, y0 - 0.17, z0 - 0.06], [s * 0.44, y0 - 0.17, z1 + 0.06], 0.14, { seg: near ? 10 : 6, open: false }); for (const z of [z0 + 0.25, z1 - 0.25]) board('tower:wood_dark', s * 0.55, y0 - 0.09, z, 0.5, 0.09, 0.12); }
  for (const sx of [-1, 1]) for (const sz of [0, 1]) board('tower:wood_dark', sx * X, y0 + (H + 0.36) / 2, sz ? z1 : z0, 0.13, H + 0.36, 0.13);
  if (far) { for (const s of [-1, 1]) { board('tower:wood', s * X, y0 + H / 2, zc, 0.06, H, D); board('tower:wood', 0, y0 + H / 2, s > 0 ? z1 : z0, X * 2, H, 0.06); } return; }
  const wall = (len, put) => { const n = Math.round(len / (near ? 0.27 : 0.6)), w = len / n; for (let i = 0; i < n; i++) { const up = i % 2 ? 0.02 : 0.2, j = near ? (pen.R() - 0.5) * 0.025 : 0; put(-len / 2 + (i + 0.5) * w, w - (near ? 0.014 : 0), H + up + j); } };
  for (const s of [-1, 1]) {
    wall(D - 0.1, (t, w, h) => board('tower:wood', s * X, y0 + h / 2, zc + t, 0.055, h, w)); wall(X * 2 - 0.1, (t, w, h) => board('tower:wood', t, y0 + h / 2, s > 0 ? z1 : z0, w, h, 0.055));
    for (const h of [0.14, 0.54]) { board('tower:wood_dark', s * (X + 0.04), y0 + h, zc, 0.05, 0.09, D + 0.1); board('tower:wood_dark', 0, y0 + h, (s > 0 ? z1 : z0) + s * 0.04, X * 2 + 0.1, 0.09, 0.05); }
    for (const t of [-0.46, 0, 0.46]) kite(pen, s, s * (X + 0.09), y0 + 0.37, zc + t, near);
    if (near) for (const z of [z0, z1]) board('tower:iron', s * (X + 0.02), y0 + 0.8, z, 0.15, 0.06, 0.17);
  }
}

export const elephant = {
  name: 'elephant', radius: 3.6, seed: 5, joints: ELEPHANT_JOINTS, acts: ELEPHANT.acts, shapes: ELEPHANT_DATA.levels, draw,
  anchors: {
    driver: { joint: 'chest', at: [0, 3.02, 0.98] }, archer_1: { joint: 'tower', at: [0.36, 3.15, 0.05] }, archer_2: { joint: 'tower', at: [-0.36, 3.15, 0.05] }, archer_3: { joint: 'tower', at: [0.36, 3.15, -0.75] }, archer_4: { joint: 'tower', at: [-0.36, 3.15, -0.75] },
    tusks: { joint: 'head', at: [0, 1.85, 3.0] }, trunk: { joint: 'trunk_6', at: [0, 0.6, 2.8] }, flag: { joint: 'tower', at: [-0.77, 4.1, -1.08] },
    foot_1: { joint: 'front_L_foot', at: [0.46, 0, 0.85] }, foot_2: { joint: 'front_R_foot', at: [-0.46, 0, 0.85] }, foot_3: { joint: 'back_L_foot', at: [0.44, 0, -1.14] }, foot_4: { joint: 'back_R_foot', at: [-0.44, 0, -1.14] },
  },
  pose(J, c) { clear(); ACT[c.act](c); finish(J); },
};
