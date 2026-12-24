// A scaling ladder with big iron hooks, rope-lashed rungs, cloth wraps and a pennant: carried flat by four, raised from a
// planted foot onto a wall in front, stood there, and pushed off again, when it clatters down and a rail snaps. It is five
// lengths on joints, so it sags and lags a little under its own weight. The foot is planted at the kind's origin, so put
// that LADDER.reach metres out from the face of a wall LADDER.height high.
// Data and arithmetic only (no three.js): see src/beast_rig.js for how a kind is drawn. Metres, front (the wall) +z.
import { siegeTimber } from './ram.js';

const LENGTH = 7.5, LEAN = 70, RAD = Math.PI / 180;
export const LADDER = {
  length: LENGTH, half: 0.62, rung: 0.52,                                       // m: half the width, rung spacing
  rail: { w: 0.23, d: 0.3 }, round: 0.1,                                     // rail section, rung radius
  lean: LEAN,                                                                  // degrees up from the ground when it stands on a wall
  height: LENGTH * Math.sin(LEAN * RAD), reach: LENGTH * Math.cos(LEAN * RAD),  // where its top is then: up, and in front of the foot
  carry: { y: 1.1, bounce: 0.035, stride: 1.4, at: [1.4, 5.4] },               // height it is carried at, m of bounce per stride, hands along it
  lying: 0.2,                                                                 // height of its axis lying on the ground
  flex: { joints: 5, sag: 0.02, lag: 0.026 },                                  // lengths it bends in; rad per joint: under its weight, trailing as it swings
  landed: 1.8,                                                                 // s into `fall`: it hits the ground
  break: { at: 3.75, out: 0.7 },                                              // where one rail snaps (m along), rad its ends kick out
  wraps: [6.6],                                                    // where the side's colour is bound round the rails
  acts: { carry: { seconds: 1, loop: true, fade: 0.3 }, raise: { seconds: 2.4, fade: 0.15 }, up: { seconds: 1, loop: true, fade: 0.2 }, fall: { seconds: 2.8, fade: 0 } },
};
const L = LADDER, ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (k, a, b) => ease((k - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
// turned about x: 0 is upright, positive leans towards the wall, -90 lies flat behind the foot
const STOOD = (90 - L.lean) * RAD, FLAT = -Math.PI / 2, N = L.flex.joints, PIECE = L.length / N;
const NAMES = ['ladder', 'flex_1', 'flex_2', 'flex_3', 'flex_4'];
/** The joint that carries the right rail at a height: the snapping rail's halves move on their own. */
const railAt = (s, y) => (s < 0 && Math.floor(y / PIECE) === SNAPPED ? (y < L.break.at ? 'snap_low' : 'snap_high') : lengthAt(y));
/** Which length a height up the ladder belongs to. */
const lengthAt = (y) => NAMES[Math.max(0, Math.min(N - 1, Math.floor(y / PIECE)))];
const SNAPPED = Math.floor(L.break.at / PIECE);
const JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  ...NAMES.map((name, i) => ({ name, parent: i ? NAMES[i - 1] : 'root', at: [0, i * PIECE, 0] })),
  // the two halves of the rail that snaps, each hinged at its whole end
  { name: 'snap_low', parent: NAMES[SNAPPED], at: [-L.half, SNAPPED * PIECE, 0] }, { name: 'snap_high', parent: NAMES[SNAPPED + 1], at: [-L.half, (SNAPPED + 1) * PIECE, 0] },
];
const ID = Object.fromEntries(JOINTS.map((j, i) => [j.name, i]));

/** The whole ladder at angle a and height y; bow: rad per joint it sags (its top stays on the line from the foot); trail: rad per joint the head lags behind. */
function set(J, a, y, bow = 0, trail = 0, yaw = 0) {
  J.turn(ID.ladder, a - bow * (N - 1) / 2, yaw); J.move(ID.ladder, 0, y, 0);
  for (let i = 1; i < N; i++) J.turn(ID[NAMES[i]], bow + trail);
}
const POSE = {
  carry(J, c) { const w = (c.dist / L.carry.stride) * Math.PI, b = Math.abs(Math.sin(w)); set(J, FLAT + 0.004 * Math.sin(w * 2), L.carry.y + L.carry.bounce * b, L.flex.sag * (1 + 0.3 * b)); },
  raise(J, c) {
    const k = c.k, down = part(k, 0, 0.18);                                     // set the foot down first
    const up = Math.min(1, Math.max(0, (k - 0.18) / 0.68)), turn = up * up * (1.7 - 0.7 * up); // then walk it up, quickening
    const w = Math.max(0, (k - 0.86) / 0.14), knock = Math.sin(w * Math.PI) * 0.035, shake = Math.sin(w * Math.PI * 3) * (1 - w); // it meets the wall, gives, and shivers
    set(J, lerp(FLAT, STOOD, turn) - knock, lerp(L.carry.y, lerp(L.lying, 0, turn), down), L.flex.sag * (1 - down + Math.min(1, turn * 8)) * (1 - 2.4 * shake), -L.flex.lag * Math.sin(up * Math.PI));
  },
  up(J) { set(J, STOOD, 0, L.flex.sag); },
  fall(J, c) {
    const T = L.acts.fall.seconds, hit = L.landed, t = c.k * T, f = Math.min(1, t / hit), a = lerp(STOOD, FLAT, f * f * (0.8 + 0.2 * f));   // slow off the wall, then fast
    if (t <= hit) { set(J, a, L.lying * f * f, L.flex.sag * (1 - f), L.flex.lag * Math.sin(f * Math.PI)); return; }
    // the clatter: it kicks up twice, whips along its length, slews, and lies still
    const u = (t - hit) / (T - hit), fade = 1 - u, b = Math.abs(Math.sin(u * Math.PI * 2)) * 0.13 * fade * fade;
    set(J, a + b, L.lying, 0, Math.abs(Math.sin(u * Math.PI * 4)) * 0.045 * fade * fade, 0.035 * Math.sin(u * Math.PI * 3) * fade);
    const s = part(t, hit, hit + 0.14); J.turn(ID.snap_low, 0, 0, L.break.out * s); J.turn(ID.snap_high, 0, 0, -L.break.out * 0.55 * s);
  },
};

function draw(pen, level) {
  const { near, far, board, bolt, splinters } = siegeTimber(pen, level), H = L.half, top = L.length, R = L.rail;
  // the rails, a length to each joint; the lengths run into each other so a bend opens no gap
  for (const s of [-1, 1]) {
    const x = s * H, end = top + (s > 0 ? 0 : -0.09);
    const rail = (joint, y0, y1) => board(`${joint}:wood`, x, (y0 + y1) / 2, 0, R.w, y1 - y0, R.d, { b: 0.04, long: 1 });
    for (let i = 0; i < N; i++) {
      const y0 = i * PIECE - (i ? 0.025 : 0), y1 = Math.min(end, (i + 1) * PIECE + 0.025);
      if (s < 0 && i === SNAPPED) { rail('snap_low', y0, L.break.at + 0.01); rail('snap_high', L.break.at - 0.01, y1); splinters('snap_low:wood_pale', x, L.break.at, 0, 1); splinters('snap_high:wood_pale', x, L.break.at, 0, -1); } else rail(NAMES[i], y0, y1);
    }
    if (!far) { board('ladder:iron', x, 0.15, 0, R.w + 0.04, 0.3, R.d + 0.04, { b: 0.02 }); if (near) pen.turned('ladder:iron', '#fff', x, -0.08, 0, [[0, 0], [0.075, 0.12]], { seg: 6 }); }
  }
  // uneven rungs, lashed to both rails with rope
  const n = Math.floor((top - 0.5) / L.rung);
  for (let i = 0; i < n; i += far ? 3 : 1) {
    const y = 0.48 + i * L.rung + (pen.R() - 0.5) * 0.05, tilt = (pen.R() - 0.5) * 0.11, joint = lengthAt(y), tone = i % 3 === 1 ? `${joint}:wood` : `${joint}:wood_pale`;
    const l = H + 0.11 + pen.R() * 0.13, r = H + 0.11 + pen.R() * 0.13;
    if (!far) pen.rod(tone, '#fff', [-l, y - tilt / 2, 0.01], [r, y + tilt / 2, 0.01], L.round * (0.9 + pen.R() * 0.2), { seg: near ? 7 : 5, open: false });
    else board(tone, (r - l) / 2, y, 0, l + r, far ? 0.19 : 0.15, 0.15, { b: 0 });
    if (!far) for (const s of [-1, 1]) pen.turned(`${railAt(s, y)}:rope`, '#fff', s * H, y + s * tilt / 2, 0, near ? [[0.165, -0.1], [0.205, -0.055], [0.178, 0], [0.205, 0.055], [0.165, 0.1]] : [[0.165, -0.085], [0.2, 0], [0.165, 0.085]], { seg: near ? 9 : 5, sx: 0.8, sz: 1.02 });
  }
  // cloth wrapped round the rails, its ends hanging loose
  for (const y of L.wraps) for (const s of [-1, 1]) {
    const joint = lengthAt(y), x = s * H;
    if (far) board(`${joint}:team`, x, y, 0, R.w + 0.12, 0.55, R.d + 0.12, { b: 0 }); else pen.turned(`${joint}:team`, '#fff', x, y + s * 0.03, 0, [[0.18, -0.29], [0.235, -0.22], [0.208, -0.07], [0.24, 0.05], [0.21, 0.17], [0.23, 0.22], [0.18, 0.28]], { seg: near ? 10 : 6, sx: 0.83, sz: 1.04 });
    if (far) continue;
    for (const [dx, len, z] of near ? [[0.0, 0.9, 1], [0.07, 0.6, -1]] : [[0.02, 0.85, 1]]) pen.sheet(`${joint}:team`, '#fff', (u, v) => [x + s * (dx + v * 0.1) + (u - 0.5) * (0.3 - 0.14 * v), y - 0.12 - v * len * (1 - 0.18 * u * (v > 0.9 ? 1 : 0)), z * (R.d / 2 + 0.068 + Math.abs(Math.sin(v * Math.PI * 1.7)) * 0.015)], { nu: 1, nv: near ? 4 : 2 });
  }
  // a pennant on a stick at the head of the left rail
  const p = lengthAt(6.6), foot = [H + 0.1, 6.45, 0], head = [H + 0.34, 8.15, 0];
  if (far) board(`${p}:wood_dark`, (foot[0] + head[0]) / 2, 7.3, 0, 0.08, 1.7, 0.08); else pen.rod(`${p}:wood_dark`, '#fff', foot, head, 0.038, { seg: near ? 6 : 4, open: false });
  pen.sheet(`${p}:team`, '#fff', (u, v) => [head[0] - 0.02 + u * 1.45, head[1] - 0.05 - v * (0.84 * (1 - u) + 0.04 * u) - u * 0.4, Math.sin(u * Math.PI * 1.8) * 0.11 * u], { nu: near ? 6 : far ? 1 : 3, nv: 1 });
  // big iron hooks: out over the wall from the head of each rail and down behind its edge
  const j = NAMES[N - 1];
  for (const s of [-1, 1]) {
    const x = s * H, end = top + (s > 0 ? 0 : -0.09), way = [[end - 0.28, 0.06], [end + 0.2, 0.24], [end + 0.14, 0.66], [end - 0.34, 0.8]];
    if (far) { board(`${j}:iron`, x, end + 0.1, 0.35, 0.16, 0.18, 0.75); board(`${j}:iron`, x, end - 0.2, 0.72, 0.16, 0.55, 0.16); continue; }
    for (let i = 0; i < way.length - 1; i++) pen.rod(`${j}:iron`, '#fff', [x, way[i][0], way[i][1]], [x, way[i + 1][0], way[i + 1][1]], 0.11 - i * 0.012, { r1: 0.1 - i * 0.012, seg: near ? 8 : 5, open: false });
    pen.rod(`${j}:iron`, '#fff', [x, way[3][0], way[3][1]], [x, way[3][0] - 0.3, way[3][1] - 0.05], 0.072, { r1: 0.008, seg: near ? 7 : 4 });
    board(`${j}:iron`, x, end - 0.28, 0, R.w + 0.05, 0.34, R.d + 0.05, { b: 0.015 });
    if (near) for (const y of [end - 0.38, end - 0.18]) bolt(`${j}:iron`, x + s * (R.w / 2 + 0.03), y, 0, s > 0 ? 'x' : '-x', 0.045);
  }
}

export const ladder = {
  name: 'ladder', radius: 4.6, seed: 11, joints: JOINTS, acts: LADDER.acts, draw,
  anchors: {
    foot: { joint: 'ladder', at: [0, 0, 0] }, top: { joint: NAMES[N - 1], at: [0, LENGTH, 0] },
    ...Object.fromEntries(LADDER.carry.at.flatMap((y, i) => [[`carry_${i * 2 + 1}`, { joint: lengthAt(y), at: [LADDER.half, y, 0] }], [`carry_${i * 2 + 2}`, { joint: lengthAt(y), at: [-LADDER.half, y, 0] }]])),
  },
  pose(J, c) { POSE[c.act](J, c); },
};
