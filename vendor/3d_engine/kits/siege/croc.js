// The moat crocodile: sculpted and jointed, in one toy colour. It floats, swims with a wave running down its tail, bursts out of the water
// with its jaws wide, walks, and dies belly up. Give place() the water's height when it swims, the ground's when it walks.
// Data and arithmetic only (no three.js): see src/beast_rig.js. Metres, front +z.
import { CROC, CROC_JOINTS } from './croc_rig.js';
import { CROC_DATA } from './croc_data.js';

export { CROC, CROC_JOINTS };
const { sin, PI, max, min, exp, floor } = Math, TAU = PI * 2, ID = Object.fromEntries(CROC_JOINTS.map((j, i) => [j.name, i]));
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)), part = (t, a, b) => ease((t - a) / (b - a)), bump = (t, a, b) => (t <= a || t >= b ? 0 : sin((t - a) / (b - a) * PI) ** 2), fract = (v) => v - floor(v);
const BACK = [0.62, 0.76], LEGS = [['front_L', 1, 0], ['front_R', -1, 0.5], ['back_L', 1, 0.55], ['back_R', -1, 0.05]].map(([n, s, at], i) => ({ u: ID[`${n}_upper`], l: ID[`${n}_lower`], s, at, back: i > 1 }));

/** A bend running from head to tail: phase p (turns), how strong. */
function wave(J, p, k) {
  const w = (i) => sin(TAU * p - i * 0.62); J.turn(ID.body, 0, 0.2 * k * w(1.2), 0.06 * k * w(0)); J.turn(ID.chest, 0, -0.27 * k * w(0.5)); J.turn(ID.neck, 0, -0.2 * k * w(0)); J.turn(ID.head, 0, 0.08 * k * w(0.2));
  for (let i = 0; i < 6; i++) J.turn(ID.tail_1 + i, 0, (0.17 + 0.085 * i) * k * w(1.6 + i));
}
/** Legs laid back along the body, as a swimmer holds them. k: how far. */
function tuck(J, k, paddle = 0) { for (const L of LEGS) { J.turn(L.u, 0, L.s * BACK[L.back ? 1 : 0] * k * 1.25, L.s * (-0.12 + paddle * (L.back ? 1 : -1)) * k); J.turn(L.l, 0.35 * k, L.s * 0.3 * k, L.s * 0.75 * k); } }

const ACT = {
  float(J, c) { const t = c.age + c.seed * 2.1; wave(J, t * 0.17, 0.35); tuck(J, 0.55, 0.12 * sin(t * 1.1)); J.move(ID.root, 0, -CROC.deep + 0.018 * sin(t * 1.25), 0); J.turn(ID.root, 0.012 * sin(t * 0.9), 0, 0.02 * sin(t * 0.7)); J.turn(ID.jaw, 0.05 + 0.05 * max(0, sin(t * 0.31))); },
  swim(J, c) { const p = c.dist / CROC.wave.stroke + c.seed * 0.37, k = 0.75 + 0.35 * min(1, c.speed / 3); wave(J, p, k); tuck(J, 1); J.move(ID.root, 0, -CROC.deep + 0.012 * sin(TAU * p * 2), 0); J.turn(ID.root, -0.02, 0, 0.03 * sin(TAU * p)); J.turn(ID.jaw, 0.03); },
  lunge(J, c) {
    const L = CROC.lunge, t = c.t, up = part(t, 0.08, 0.46) * (1 - part(t, L.bite + 0.08, L.back)), open = part(t, 0.1, 0.42) * (1 - max(0, min(1, (t - L.bite + 0.09) / 0.09))), shake = bump(t, L.bite, L.bite + 0.5) * sin((t - L.bite) * 30), sink = bump(t, L.back - 0.1, L.back + 0.55);
    wave(J, t * 2.4, 0.9 * (1 - part(t, 1.0, 1.7)) + 0.2); tuck(J, 1 - up * 0.65, 0.3 * up); J.move(ID.root, 0, -CROC.deep + L.height * 0.55 * up - 0.14 * sink, L.reach * (part(t, 0.1, 0.5) - part(t, L.back, 1.8))); J.turn(ID.root, -0.42 * up + 0.1 * sink, 0, 0.1 * shake);
    J.turn(ID.chest, -0.12 * up); J.turn(ID.neck, -0.1 * up, 0.16 * shake); J.turn(ID.head, -0.42 * open + 0.1 * up, 0.12 * shake, 0.18 * shake); J.turn(ID.jaw, 0.95 * open + 0.03);
  },
  walk(J, c) {
    const p = c.dist / CROC.stride, s = sin(TAU * p); J.move(ID.root, 0, 0.13 + 0.012 * sin(TAU * 2 * p), 0); J.turn(ID.root, 0, 0.05 * s, 0.03 * s); J.turn(ID.body, 0, 0.06 * s); J.turn(ID.chest, 0, -0.16 * s); J.turn(ID.neck, 0.03, 0.07 * s); J.turn(ID.head, -0.03, 0.05 * s); J.turn(ID.jaw, 0.04);
    for (let i = 0; i < 6; i++) J.turn(ID.tail_1 + i, i === 0 ? -0.09 : 0.012, 0.13 * sin(TAU * p - 0.8 - i * 0.5));
    for (const L of LEGS) { const q = fract(p + L.at), down = q < 0.62, k = down ? 1 - 2 * q / 0.62 : -1 + 2 * ease((q - 0.62) / 0.38), lift = down ? 0 : sin((q - 0.62) / 0.38 * PI); J.turn(L.u, 0, -L.s * 0.52 * k, L.s * (-0.2 + 0.5 * lift)); J.turn(L.l, 0, L.s * 0.2 * k, L.s * (-0.02 - 0.45 * lift)); }
  },
  die(J, c) {
    const t = c.t, over = part(t, 0.25, 1.35), calm = exp(-max(0, t - 1.2) * 1.6), thrash = (1 - part(t, 0.7, 1.6)) * sin(t * 19); wave(J, t * 2.2, 0.9 * (1 - part(t, 0.5, 1.7)) + 0.12); tuck(J, 0.35 + 0.2 * (1 - over), 0.35 * thrash);
    J.move(ID.root, 0, -CROC.deep + over * 0.9 - 0.05 * part(t, 1.6, 2.8) + 0.05 * calm * sin(t * 6) * over, 0); J.turn(ID.root, -0.04 * over, 0.25 * thrash * (1 - over), PI * over + 0.12 * calm * sin(t * 5) * over); J.turn(ID.neck, 0.1 * over); for (const L of LEGS) { const o = 0.5 * over * over; J.turn(L.u, 0, L.s * (L.back ? 0.75 : -0.35) * o * 1.6, L.s * (0.42 * o + 0.3 * thrash)); J.turn(L.l, 0.2 * o, 0, L.s * (1.5 * o + 0.4 * thrash)); } J.turn(ID.jaw, 0.42 * bump(t, 0.05, 1.1) + 0.22 * over);
  },
};

export const croc = {
  name: 'croc', radius: 2.9, joints: CROC_JOINTS, acts: CROC.acts, shapes: CROC_DATA.levels,
  anchors: { jaws: { joint: 'head', at: [0, 0.33, 2.0] }, nose: { joint: 'head', at: [0, 0.46, 2.2] }, tail: { joint: 'tail_6', at: [0, 0.28, -3.0] } },
  pose(J, c) { ACT[c.act](J, c); },
};

