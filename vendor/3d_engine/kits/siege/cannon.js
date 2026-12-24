// An early field cannon: a hooped bronze barrel on two big wheels and a trail, its cheeks in the side's own colour. It
// jumps back when it fires; the crew sponge it, ram a ball home and run it up again. Aim with vary: { pitch, yaw }.
// The carriage's front is where it stands when run up: recoil is part of the pose, so place() it once and leave it.
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (where it shoots) +z.
import { SIEGE_SHADE } from './shade_data.js';
import { siegeTimber } from './ram.js';

export const CANNON = {
  bore: { y: 1.0, r: 0.115, breech: -0.95, muzzle: 1.45 },                      // the barrel lies along z, trunnions at z 0.12
  trunnion: 0.12,
  wheel: { r: 0.66, x: 0.86, z: 0.1 },
  cheek: { x: 0.35, w: 0.13 },
  recoil: 0.6,                                                                  // m it runs back
  aim: { pitch: [-0.08, 0.3], yaw: [-0.12, 0.12] },
  release: 0.3,                                                                 // s into `fire`: the ball leaves; call cannonBlast then
  rod: { x: -0.53, y: 0.8, z: -1.3, length: 2.1 },                              // where the rammer rides on the carriage
  acts: {
    ready: { seconds: 1, loop: true, fade: 0.2 }, fire: { seconds: 1.6, fade: 0 }, empty: { seconds: 1, loop: true, fade: 0.3 }, load: { seconds: 7, fade: 0.2 },
    roll: { seconds: 1, loop: true, fade: 0.4 }, wreck: { seconds: 1.8, fade: 0.12 },
  },
  // the shot's look, through src/beast_fx.js: flame at the mouth, a fat pale cloud thrown forward, a puff at the touch hole, dust off the ground
  blast: {
    flame: { size: 0.5, amount: 1.25 },
    cloud: [{ ahead: 0.5, size: 0.6, amount: 0.7, push: 3.4 }, { ahead: 1.5, size: 0.85, amount: 0.8, push: 5.2 }],
    vent: { size: 0.24, amount: 0.3 }, dust: { size: 0.75, amount: 0.8 }, color: '#e9e4d8',
  },
};
const C = CANNON, ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
const Y = C.bore.y, W = C.wheel, ROD = C.rod;

const JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'carriage', parent: 'root', at: [0, W.r, W.z] },                      // turns about the axle
  { name: 'barrel', parent: 'carriage', at: [0, Y, C.trunnion] },
  { name: 'ball', parent: 'barrel', at: [0, Y, C.bore.muzzle] },
  { name: 'rammer', parent: 'carriage', at: [ROD.x, ROD.y, ROD.z] },            // at its back end, which goes down the bore first
  { name: 'trail', parent: 'carriage', at: [0, 0.6, -1.1] },                    // the back half of the trail: it snaps off
  { name: 'wheel_left', parent: 'root', at: [W.x, W.r, W.z] }, { name: 'wheel_right', parent: 'root', at: [-W.x, W.r, W.z] },
];
const ID = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));

/** back: m rolled back; aim: 0 level .. 1 as asked; kick: how hard the barrel jumps. */
function set(J, c, back, aim = 1, kick = 0) {
  J.move(ID.carriage, 0, 0, -back); J.turn(ID.carriage, -0.05 * kick, clamp(c.vary?.yaw ?? 0, C.aim.yaw) * aim);
  J.turn(ID.barrel, -clamp(c.vary?.pitch ?? 0, C.aim.pitch) * aim - 0.09 * kick);
  for (const w of [ID.wheel_left, ID.wheel_right]) { J.move(w, 0, 0, -back); J.turn(w, (c.dist - back) / W.r); }
}
const POSE = {
  ready(J, c) { set(J, c, 0); J.hide(ID.ball); },
  empty(J, c) { set(J, c, C.recoil, 0); J.hide(ID.ball); },
  fire(J, c) {
    const u = Math.max(0, c.t - C.release); J.hide(ID.ball);
    set(J, c, C.recoil * (1 - Math.exp(-u * 8)) + C.recoil * Math.exp(-8 * (C.acts.fire.seconds - C.release)) * part(u, 0.6, 1.3), 1 - part(u, 0.7, 1.3), u > 0 ? Math.sin(Math.min(Math.PI, u * 9)) * Math.exp(-u * 2) : 0);
  },
  // the rammer comes off its hooks, sponges the bore, the ball goes in, it is rammed home, and the gun is run up and aimed
  load(J, c) {
    const k = c.k, up = part(k, 0.84, 0.98), out = part(k, 0.03, 0.15) - part(k, 0.72, 0.84), over = part(k, 0.14, 0.2) - part(k, 0.67, 0.73);
    set(J, c, C.recoil * (1 - up), part(k, 0.88, 1));
    const home = 1.95 * (part(k, 0.21, 0.29) - part(k, 0.31, 0.39) + part(k, 0.5, 0.58) - part(k, 0.6, 0.67)); // how far down the bore
    J.move(ID.rammer, -ROD.x * over, (Y - ROD.y) * over + 0.12 * Math.sin(Math.PI * over) * (1 - over), (C.bore.muzzle + 0.12 - ROD.z) * out - home);
    // the ball: up to the mouth, then straight in
    if (k > 0.41 && k < 0.5) { const q = part(k, 0.41, 0.46), i = part(k, 0.46, 0.495); J.move(ID.ball, 0.25 * (1 - q), 0.1 * (1 - q), 0.28 - 0.14 * q - 0.3 * i); } else J.hide(ID.ball);
  },
  roll(J, c) { set(J, c, 0, 0); J.turn(ID.carriage, 0.01 * Math.sin(c.dist * 5), 0, 0.008 * Math.sin(c.dist * 3.1)); J.hide(ID.ball); },
  // the left wheel comes off, the carriage drops on that side, the trail snaps and the barrel rolls off its bed, nose down
  wreck(J, c) {
    const f = Math.min(1, c.t / 0.55) ** 2, w = Math.min(1, c.t / 0.9), o = w * w, b = Math.min(1, c.t / 0.8) ** 2, shake = c.t > 0.55 ? Math.sin((c.t - 0.55) * 24) * Math.exp(-(c.t - 0.55) * 6) * (1 - part(c.t, 1.3, 1.8)) : 0;
    J.hide(ID.ball);
    J.turn(ID.carriage, 0.1 * f, 0, -0.36 * f + 0.03 * shake); J.move(ID.carriage, 0, -0.16 * f, 0);
    J.turn(ID.barrel, 0.2 * b + 0.02 * shake, 0.22 * b, 0); J.move(ID.barrel, 0.12 * b, 0, 0.4 * b);
    J.turn(ID.trail, -0.24 * f, 0.4 * f, 0); J.move(ID.trail, 0, 0.02 * f, -0.12 * f);
    J.turn(ID.rammer, 0, -0.3 * b, 0); J.move(ID.rammer, -1.06 * b, -1.32 * b, 0.1 * b);
    J.turn(ID.wheel_left, 0, 0, Math.PI / 2 * o); J.move(ID.wheel_left, 0.85 * w, (0.1 - W.r) * o + 0.35 * Math.sin(w * Math.PI), 0.35 * w);
    J.turn(ID.wheel_right, 0, 0, -0.36 * f); J.move(ID.wheel_right, -0.02 * f, -0.02 * f, 0);
  },
};

/** A spoked wheel with an iron tyre, on side s. */
function spoked(pen, T, joint, s) {
  const { near, far, board } = T, x = s * W.x, seg = near ? 18 : far ? 8 : 12, turn = { seg, rz: -Math.PI / 2 }, r = W.r;
  pen.turned(`${joint}:${far ? 'team' : 'iron'}`, '#fff', x - 0.065, r, W.z, [[r - 0.04, 0], [r, 0.01], [r, 0.12], [r - 0.04, 0.13], ...(far ? [[r - 0.14, 0.13], [r - 0.14, 0], [r - 0.04, 0]] : [])], turn);
  if (!far) pen.turned(`${joint}:team`, '#fff', x - 0.055, r, W.z, [[r - 0.15, 0], [r - 0.03, 0], [r - 0.03, 0.11], [r - 0.15, 0.11], [r - 0.15, 0]], turn);
  const n = near ? 10 : far ? 4 : 8; for (let i = 0; i < (far ? n / 2 : n); i++) pen.turn(x, r, W.z, i * Math.PI * 2 / n, 0, 0, () => (far ? board(`${joint}:wood_pale`, 0, 0, 0, 0.08, 2 * r - 0.2, 0.12) : board(`${joint}:wood_pale`, 0, (r - 0.1) / 2, 0, 0.065, r - 0.12, 0.085, { b: 0.012, corners: false })));
  if (!far) pen.turned(`${joint}:wood_dark`, '#fff', x - s * 0.13, r, W.z, [[0, 0], [0.12, 0], [0.14, 0.13], [0.1, 0.25], [0, 0.25]], { seg: near ? 12 : 7, rz: -s * Math.PI / 2 });
  if (near) pen.turned(`${joint}:iron`, '#fff', x + s * 0.12, r, W.z, [[0.085, 0], [0.07, 0.05], [0, 0.065]], { seg: 9, rz: -s * Math.PI / 2 });
}

function draw(pen, level) {
  const T = siegeTimber(pen, level), { near, far, board, beam, bolt, splinters } = T, along = { rx: Math.PI / 2 }, B = C.bore, K = C.cheek;
  for (const [n, s] of [['wheel_left', 1], ['wheel_right', -1]]) spoked(pen, T, n, s);
  pen.rod('carriage:wood_dark', '#fff', [-W.x, W.r, W.z], [W.x, W.r, W.z], 0.075, { seg: near ? 8 : 4, open: false });
  // two cheeks in the side's colour, stepped down to the trail, the back half of which can snap away
  const mid = [0.6, -1.1], end = [0.13, -2.35];
  for (const s of [-1, 1]) {
    const x = s * K.x;
    beam('carriage:team', [x, 0.84, 0.62], [x * 0.95, 0.76, -0.35], K.w, 0.38); beam('carriage:team', [x * 0.95, 0.76, -0.25], [x * 0.75, mid[0], mid[1]], K.w, 0.3);
    beam('trail:team', [x * 0.75, mid[0], mid[1]], [x * 0.42, end[0], end[1]], K.w, 0.24);
    if (far) continue;
    splinters('carriage:wood_pale', x * 0.75, mid[0], mid[1], -1, 'z', 0.45); splinters('trail:wood_pale', x * 0.75, mid[0], mid[1], 1, 'z', 0.45);
    board('carriage:iron', x, 1.0, C.trunnion, K.w + 0.03, 0.1, 0.32, { b: 0.012 });                        // the strap over the trunnion
    board('carriage:iron', x + s * 0.01, 0.84, 0.63, K.w + 0.03, 0.4, 0.05, { b: 0.01 });
    for (const [y, z] of [[0.86, 0.42], [0.78, -0.3], [0.7, -0.62]]) bolt('carriage:iron', x * (z < -0.5 ? 0.88 : 0.97) + s * K.w / 2, y, z, s > 0 ? 'x' : '-x', 0.045);
  }
  if (!far) {
    for (const [y, z, w] of [[0.72, 0.48, 0.6], [0.66, -0.7, 0.52]]) board('carriage:wood_dark', 0, y, z, w, 0.14, 0.13);
    board('trail:wood_dark', 0, 0.36, -1.75, 0.34, 0.12, 0.12); board('trail:iron', 0, end[0], end[1], 0.42, 0.24, 0.12, { b: 0.02 });
    beam('trail:wood_pale', [0, 0.26, -2.25], [0, 0.52, -2.85], 0.07, 0.07);                                  // the handspike it is swung round by
    board('carriage:wood_pale', 0, 0.72, -0.72, 0.24, 0.1, 0.4);                                             // the wedge under the breech
    for (const z of [-1.0, 0.45]) board('carriage:iron', ROD.x + 0.07, ROD.y - 0.06, z, 0.2, 0.03, 0.05, { b: 0 });   // hooks for the rammer
  }
  // the barrel: a breech with a knob, hoops, a flared mouth and a dark bore
  const at = (z) => z - B.breech, L = at(B.muzzle), r = B.r, seg = near ? 18 : far ? 6 : 10;
  pen.turned('barrel:bronze', '#fff', 0, Y, B.breech, far ? [[0, 0], [0.27, 0], [0.18, L - 0.2], [0.23, L], [0, L]]
    : [[0, -0.02], [0.2, 0], [0.265, 0.07], [0.265, 0.7], [0.225, 0.78], [0.21, 1.4], [0.185, L - 0.3], [0.175, L - 0.18], [0.235, L - 0.05], [0.225, L], [r + 0.02, L], [r, L - 0.02]], { seg, ...along });
  if (far) pen.turned('barrel:iron', '#fff', 0, Y, B.muzzle + 0.005, [[0.14, 0], [0, 0]], { seg, ...along });
  else {
    pen.turned('barrel:iron', '#fff', 0, Y, B.muzzle - 0.3, [[r, 0.29], [r, 0], [0, 0]], { seg: near ? 14 : 8, ...along });
    for (const [z, q] of [[0.1, 0.285], [0.68, 0.285], [1.38, 0.235], [L - 0.32, 0.205]]) pen.turned('barrel:bronze', '#fff', 0, Y, B.breech + z, [[q - 0.04, -0.045], [q, -0.025], [q, 0.025], [q - 0.04, 0.045]], { seg, ...along });
    pen.turned('barrel:bronze', '#fff', 0, Y, B.breech - 0.2, [[0, 0], [0.075, 0.03], [0.09, 0.09], [0.05, 0.15], [0.08, 0.2]], { seg: near ? 10 : 6, ...along });
    pen.rod('barrel:bronze', '#fff', [-0.42, Y, C.trunnion], [0.42, Y, C.trunnion], 0.075, { seg: near ? 10 : 6, open: false });
    if (near) { pen.turned('barrel:iron', '#fff', 0, Y + 0.255, B.breech + 0.24, [[0.045, 0], [0.045, 0.035], [0, 0.03]], { seg: 8 }); for (const z of [-0.12, 0.28]) board('barrel:bronze', 0, Y + 0.245, C.trunnion + z * 0.6, 0.05, 0.09, 0.07, { b: 0.015 }); }
  }
  pen.turned('ball:iron', '#fff', 0, Y, B.muzzle, near ? [[0, -0.1], [0.07, -0.07], [0.1, 0], [0.07, 0.07], [0, 0.1]] : [[0, -0.1], [0.1, 0], [0, 0.1]], { seg: near ? 10 : 5 });
  // the rammer: a pole with a fleece sponge on the end that goes in
  const z1 = ROD.z + ROD.length; pen.rod('rammer:wood_pale', '#fff', [ROD.x, ROD.y, ROD.z], [ROD.x, ROD.y, z1], far ? 0.045 : 0.03, { seg: near ? 7 : far ? 3 : 4, open: false });
  if (!far) pen.turned('rammer:rope', '#fff', ROD.x, ROD.y, ROD.z - 0.02, [[0, 0], [0.085, 0.02], [0.09, 0.26], [0, 0.3]], { seg: near ? 10 : 6, ...along });
}

export const cannon = {
  fixed: ['root', 'carriage', 'trail'], shade: SIEGE_SHADE.cannon,
  name: 'cannon', radius: 3, seed: 11, joints: JOINTS, acts: CANNON.acts, draw,
  anchors: {
    muzzle: { joint: 'barrel', at: [0, Y, C.bore.muzzle] }, vent: { joint: 'barrel', at: [0, Y + 0.28, C.bore.breech + 0.24] }, breech: { joint: 'barrel', at: [0, Y, C.bore.breech] },
    // where the crew stand: on the ground, clear of the wheels all the way back
    gunner: { joint: 'root', at: [1.35, 0, -1.0] }, rammer: { joint: 'root', at: [-0.8, 0, 1.75] }, loader: { joint: 'root', at: [0.8, 0, 1.75] }, trail: { joint: 'root', at: [-0.75, 0, -2.6] },
  },
  pose(J, c) { POSE[c.act](J, c); },
};

const M = [0, 0, 0], N = [0, 0, 0], V = [0, 0, 0], SAY = { size: 1, amount: 1, dx: 0, dz: 0, color: C.blast.color, groundY: 0 };
/** The shot, once, at CANNON.release: flame, smoke and dust for a gun `b` of `herd`, in effects made by createBeastFx. */
export function cannonBlast(fx, herd, b) {
  const B = C.blast, s = b.scale; herd.anchor(b, 'muzzle', M); herd.anchor(b, 'breech', N); herd.anchor(b, 'vent', V);
  const x = M[0] - N[0], y = M[1] - N[1], z = M[2] - N[2], l = Math.sqrt(x * x + y * y + z * z) || 1, ux = x / l, uy = y / l, uz = z / l, say = (P, push) => { SAY.size = P.size * s; SAY.amount = P.amount; SAY.dx = ux * push; SAY.dz = uz * push; SAY.groundY = b.y; return SAY; };
  fx.fire(M[0] + ux * 0.4 * s, M[1] + uy * 0.4 * s - 0.2 * s, M[2] + uz * 0.4 * s, say(B.flame, 0));
  for (const P of B.cloud) fx.smoke(M[0] + ux * P.ahead * s, M[1] + uy * P.ahead * s - 0.3 * s, M[2] + uz * P.ahead * s, say(P, P.push));
  fx.smoke(V[0], V[1], V[2], say(B.vent, 0)); SAY.color = undefined; fx.dust(M[0], b.y, M[2], say(B.dust, 1.5)); SAY.color = B.color;
}
