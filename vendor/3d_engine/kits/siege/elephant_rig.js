// The war elephant's joints and numbers, shared by the kit (elephant.js) and the sculptor (tools/beast/elephant.mjs).
export const ELEPHANT = {
  leg: { upper: 0.86, lower: 0.72, foot: 0.2 },                              // hip to knee, knee to ankle, ankle to ground (m)
  walk: { stride: 1.9, duty: 0.68, lift: 0.17, glide: 0.15, drop: 0.07 }, charge: { stride: 3, duty: 0.47, lift: 0.22, glide: 0.26, drop: 0.09 }, // metres a full cycle covers, share of it a foot is down; how far shoulder and hip slide with the leg
  order: [0.25, 0.75, 0, 0.5],                                               // when front left, front right, back left, back right set off: an elephant's walk, at any speed
  attack: { hit: 0.95 },                                                     // s: the tusks land
  fall: { knees: 0.7, down: 1.75 },                                          // s: when its knees hit the ground, when its side does (shake, dust)
  acts: { idle: { seconds: 6, loop: true, fade: 0.5 }, walk: { seconds: 2, loop: true, fade: 0.4 }, charge: { seconds: 1, loop: true, fade: 0.45 }, attack: { seconds: 1.9, fade: 0.18 }, trumpet: { seconds: 2.4, fade: 0.3 }, fall: { seconds: 2.6, fade: 0.15 } },
};
const leg = (n, x, z, k) => [
  { name: `${n}_upper`, parent: k, at: [x, 1.8, z] }, { name: `${n}_lower`, parent: `${n}_upper`, at: [x, 0.95, z + (z > 0 ? 0.04 : 0.1)] }, { name: `${n}_foot`, parent: `${n}_lower`, at: [x, 0.24, z + (z > 0 ? 0 : -0.06)] },
];
export const ELEPHANT_JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] }, { name: 'body', parent: 'root', at: [0, 1.95, -0.2] }, { name: 'chest', parent: 'body', at: [0, 2.1, 0.5] },
  { name: 'head', parent: 'chest', at: [0, 2.6, 1.15] }, { name: 'jaw', parent: 'head', at: [0, 2.2, 1.5] },
  ...[[2.28, 2.02], [1.92, 2.17], [1.56, 2.26], [1.22, 2.33], [0.92, 2.4], [0.66, 2.5]].map(([y, z], i) => ({ name: `trunk_${i + 1}`, parent: i ? `trunk_${i}` : 'head', at: [0, y, z] })),
  { name: 'ear_L', parent: 'head', at: [0.46, 2.72, 1.42] }, { name: 'ear_L_tip', parent: 'ear_L', at: [0.86, 2.6, 1.2] }, { name: 'ear_R', parent: 'head', at: [-0.46, 2.72, 1.42] }, { name: 'ear_R_tip', parent: 'ear_R', at: [-0.86, 2.6, 1.2] },
  { name: 'tail_1', parent: 'body', at: [0, 2.35, -1.72] }, { name: 'tail_2', parent: 'tail_1', at: [0, 1.85, -1.9] },
  ...leg('front_L', 0.46, 0.82, 'chest'), ...leg('front_R', -0.46, 0.82, 'chest'), ...leg('back_L', 0.44, -1.12, 'body'), ...leg('back_R', -0.44, -1.12, 'body'),
  { name: 'tower', parent: 'body', at: [0, 3.02, -0.3] },
];
