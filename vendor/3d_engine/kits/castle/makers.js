// Which function draws each thing a castle can hold, with its flag planted and its moving parts described, for castleLibrary. Names are the game's building names (plan.js).
// A maker returns { geometry, moving }; moving parts are { geometry, x, y, z, turn: 'x' | 'y' | 'slide', from, to } in the piece's own frame, or { chain: { a, b }, bridge }.
import { castlePen } from './pen.js';
import { castleWall, castleCorner, castleGate } from './walls.js';
import { castleTower, castleBanner } from './towers.js';
import { castleGatehouse } from './gatehouse.js';
import { castleKeep } from './keep.js';
import { BUILDINGS, castleBuilding } from './buildings.js';

export const MAKE = {
  flag: { watchtower: 1.9, tower: 2.6, gatehouse: 2.4, keep: 3.2, great: 4.4 }, // height of the pole on each
  scale: { keep: 0.9, great: 0.68 }, // to fit the ground the town keeps for them
  shut: 0, // a gatehouse is shut with its bridge up
};

/** Several geometries as one (same attributes), each moved by its [x, y, z]. The later ones are built last. */
export function joined(THREE, parts) {
  const all = parts.filter((p) => p.g), G = new THREE.BufferGeometry(), nv = all.reduce((t, p) => t + p.g.attributes.position.count, 0), I = [], steps = []; let v = 0;
  for (const [k, n, A, norm] of [['position', 3, Float32Array], ['normal', 4, Int8Array, true], ['uv', 2, Float32Array], ['paint', 4, Uint8Array, true]]) { const a = new A(nv * n); let o = 0; for (const p of all) { a.set(p.g.attributes[k].array, o); o += p.g.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); }
  const P = G.attributes.position.array;
  for (const p of all) { const n = p.g.attributes.position.count, [x, y, z] = p.at ?? [0, 0, 0], i0 = I.length; for (let i = v; i < v + n; i++) { P[i * 3] += x; P[i * 3 + 1] += y; P[i * 3 + 2] += z; } for (const i of p.g.index.array) I.push(i + v); for (const s of p.g.userData.steps) steps.push(i0 + s); v += n; }
  G.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); Object.assign(G.userData, all[0].g.userData, { steps: all.length > 1 ? [...all[0].g.userData.steps, I.length] : steps }); G.computeBoundingBox(); G.computeBoundingSphere(); return G;
}
function scaled(g, k) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i++) P[i] *= k; g.userData.posts = (g.userData.posts ?? []).map((p) => ({ ...p, x: p.x * k, y: p.y * k, z: p.z * k })); const m = g.userData.marks; for (const q of [m?.flag, m?.door]) if (q) for (let i = 0; i < 3; i++) q[i] *= k; g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
/** the piece with a waving flag at its marks.flag (none once it is broken) */
const flown = (T, d, o, kind, g, at = [g.userData.marks?.flag]) => { if (o.damage > 1) return g; const b = castleBanner(T, d, { kind: 'pole', h: MAKE.flag[kind], level: o.level, seed: o.seed }); return joined(T, [{ g }, ...at.filter(Boolean).flatMap((q) => [{ g: b.pole, at: q }, { g: b.cloth, at: q }])]); };

export const CASTLE_MAKERS = {
  ...Object.fromEntries(Object.keys(BUILDINGS).filter((k) => BUILDINGS[k].tier !== undefined).map((kind) => [kind, (T, d, o) => ({ geometry: castleBuilding(T, d, { ...o, kind }) })])),
  wall: (T, d, o) => ({ geometry: castleWall(T, d, o) }),
  corner: (T, d, o) => ({ geometry: castleCorner(T, d, o) }),
  gate: (T, d, o) => { const g = castleGate(T, d, o); return { geometry: g.frame, moving: g.leaves.map((l) => ({ geometry: l.geometry, x: l.x, y: l.y, z: l.z, turn: 'y', from: 0, to: l.open })) }; },
  watchtower: (T, d, o) => ({ geometry: flown(T, d, o, 'watchtower', castleTower(T, d, { ...o, kind: 'watch' })) }),
  tower: (T, d, o) => ({ geometry: flown(T, d, o, 'tower', castleTower(T, d, { ...o, kind: 'round' })) }),
  gatehouse(T, d, o) {
    const g = castleGatehouse(T, d, o), rod = castlePen(d.shapePen, { level: o.level }).rod('iron', [0, 0, 0], [0, 1, 0], 0.07, { seg: 4 }).geometry(T), b = g.bridge, p = g.portcullis;
    const bridge = { geometry: b.geometry, x: 0, y: b.y, z: b.z, turn: 'x', from: b.up, to: b.down };
    return { geometry: flown(T, d, o, 'gatehouse', g.frame, g.frame.userData.marks.flags), moving: [bridge, { geometry: p.geometry, x: p.x, y: p.y, z: p.z, turn: 'slide', from: 0, to: p.lift }, ...(o.damage > 1 || o.level > 1 ? [] : g.chains.map((c) => ({ geometry: rod, x: c.a[0], y: c.a[1], z: c.a[2], turn: 'chain', from: b.up, to: b.down, end: c.b, hinge: [0, b.y, b.z] })))] };
  },
  keep: (T, d, o) => ({ geometry: flown(T, d, o, 'keep', scaled(castleKeep(T, d, { ...o, size: 1 }), MAKE.scale.keep)) }),
  great: (T, d, o) => ({ geometry: flown(T, d, o, 'great', scaled(castleKeep(T, d, { ...o, size: 2 }), MAKE.scale.great)) }),
};
