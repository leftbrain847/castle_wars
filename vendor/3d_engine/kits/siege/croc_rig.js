// The moat crocodile's joints and numbers, shared by the kit (croc.js) and the sculptor (tools/beast/croc.mjs).
export const CROC = {
  deep: 0.44,                                          // m its belly hangs under the water when it swims: eyes, nostrils and back stay out
  wave: { length: 3.4, stroke: 1.7 },                  // m of body to one bend of the swimming wave; m swum in one stroke
  lunge: { bite: 0.62, back: 1.15, reach: 1.35, height: 0.75 }, // s: when the jaws shut, when it splashes back; how far forward and up the head goes
  stride: 1.15,                                        // m walked in a full step cycle
  acts: { float: { seconds: 5, loop: true, fade: 0.6 }, swim: { seconds: 1, loop: true, fade: 0.5 }, lunge: { seconds: 1.8, fade: 0.12 }, walk: { seconds: 1, loop: true, fade: 0.3 }, die: { seconds: 2.8, fade: 0.2 } },
};
export const CROC_JOINTS = [
  { name: 'root', parent: null, at: [0, 0, 0] }, { name: 'body', parent: 'root', at: [0, 0.34, -0.1] }, { name: 'chest', parent: 'body', at: [0, 0.34, 0.45] }, { name: 'neck', parent: 'chest', at: [0, 0.36, 0.95] }, { name: 'head', parent: 'neck', at: [0, 0.4, 1.3] }, { name: 'jaw', parent: 'head', at: [0, 0.3, 1.36] },
  ...[-0.7, -1.1, -1.5, -1.9, -2.3, -2.7].map((z, i) => ({ name: `tail_${i + 1}`, parent: i ? `tail_${i}` : 'body', at: [0, 0.32 - i * 0.01, z] })),
  ...['L', 'R'].flatMap((n, i) => { const s = i ? -1 : 1; return [{ name: `front_${n}_upper`, parent: 'chest', at: [s * 0.3, 0.3, 0.62] }, { name: `front_${n}_lower`, parent: `front_${n}_upper`, at: [s * 0.62, 0.26, 0.56] }, { name: `back_${n}_upper`, parent: 'body', at: [s * 0.3, 0.3, -0.5] }, { name: `back_${n}_lower`, parent: `back_${n}_upper`, at: [s * 0.68, 0.28, -0.42] }]; }),
];
