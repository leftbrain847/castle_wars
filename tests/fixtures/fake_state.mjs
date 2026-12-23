// A made-up game in the shape docs/interfaces.md describes, for drawing and testing before the real sim lands.
// Kinds, acts, angles and shots follow lane SI's src/config/battle.js and src/sim/state.js: kind 0 is an empty slot, angle 0
// looks along +z and grows toward +x.
export const KIND_NAMES = ['none', 'spear', 'sword', 'archer', 'cavalry', 'trebuchet', 'elephant', 'ram', 'captain', 'croc', 'worker'];
export const ACT_NAMES = ['idle', 'walk', 'run', 'attack', 'shoot', 'hit', 'fall', 'climb', 'cheer', 'work', 'load'];
const SIZE = 640, CELL = 2, N = SIZE / CELL + 1;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const rand = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Rolling ground with a hill for the castle, a plateau, a lake and dunes. */
export function fakeMap() {
  const h = new Float32Array(N * N), kinds = new Uint8Array(N * N), forest = new Float32Array(N * N), water = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2, k = j * N + i;
    let y = 1.6 + 1.3 * Math.sin(x * 0.021 + 1) * Math.cos(z * 0.017) + 0.5 * Math.sin(x * 0.07 + z * 0.05);
    y = y * smooth(34, 80, Math.hypot(x, z)) + 6 * (1 - smooth(40, 84, Math.hypot(x, z)));
    const plate = 1 - smooth(0.85, 1.12, Math.hypot((x - 80) / 60, (z + 130) / 40)); y = y * (1 - plate) + 16 * plate;
    const lake = 1 - smooth(0.75, 1.25, Math.hypot((x + 120) / 56, (z - 10) / 42)); y = y * (1 - lake) - 5 * lake;
    const dune = Math.max(0, 1 - Math.hypot((x - 150) / 70, (z - 60) / 70)); y += dune * 3.5 * (0.5 + 0.5 * Math.sin((x + z * 0.6) * 0.16));
    h[k] = y; water[k] = y < -1.2 ? 1 : 0;
    kinds[k] = y < -1.4 ? 5 : y < -0.3 ? 4 : dune > 0.12 ? 2 : y > 11 ? 1 : 0;
    forest[k] = Math.hypot(x, z) > 92 && dune < 0.05 && y > 0.5 && Math.sin(x * 0.031 + 2) * Math.cos(z * 0.037) > 0.25 ? 1 : 0;
  }
  const at = (x, z) => { const u = Math.max(0, Math.min(N - 1.001, (x + SIZE / 2) / CELL)), v = Math.max(0, Math.min(N - 1.001, (z + SIZE / 2) / CELL)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b; };
  return { size: SIZE, cell: CELL, n: N, waterLevel: -1.2, h, kinds, forest, water, sites: [], height: at, slope: (x, z) => Math.hypot(at(x + 1, z) - at(x - 1, z), at(x, z + 1) - at(x, z - 1)) / 2, isWater: (x, z) => at(x, z) < -1.2 };
}

export function fakeState({ perSide = 120, cap = 600 } = {}) {
  const map = fakeMap(), r = rand(7), f = () => new Float32Array(cap), b = () => new Uint8Array(cap);
  const units = { n: 0, x: f(), z: f(), y: f(), h: f(), speed: f(), kind: b(), side: b(), squad: new Int16Array(cap), hp: f(), act: b(), actT: f(), target: new Int16Array(cap).fill(-1) };
  const add = (kind, side, x, z, h, act) => { const i = units.n++; units.x[i] = x; units.z[i] = z; units.y[i] = map.height(x, z); units.h[i] = h; units.kind[i] = kind; units.side[i] = side; units.hp[i] = 10; units.act[i] = act; units.actT[i] = r(); units.speed[i] = act === 1 ? 1.4 : act === 2 ? 3.2 : 0; return i; };
  for (let i = 0; i < perSide; i++) add([1, 2, 3][i % 3], 0, -20 + (i % 20) * 2.1, 52 + ((i / 20) | 0) * 2.2, 0, i % 3 === 2 ? 4 : i % 7 === 0 ? 3 : 0);
  for (let i = 0; i < perSide; i++) add([1, 2][i % 2], 1, -24 + (i % 24) * 2.1 + r(), 70 + ((i / 24) | 0) * 2.6 + r(), Math.PI, i < 24 ? 3 : i % 9 === 0 ? 6 : 2);
  for (let i = 0; i < 9; i++) add(4, 0, 34 + (i % 3) * 3, 62 + ((i / 3) | 0) * 4, -1.7, 2);
  add(6, 1, -9, 80, Math.PI, 1); add(6, 1, 14, 78, Math.PI, 1); add(5, 0, -30, 50, 0, 0); add(5, 0, 30, 50, 0, 4); add(7, 1, 3, 92, Math.PI, 1); add(8, 0, 0, 49, 0, 0);
  for (let i = 0; i < 14; i++) add(10, 0, -14 + r() * 28, -14 + r() * 28, r() * 6, i % 4 ? 1 : 9);
  add(9, 0, -100, 10, 1, 1);
  const sc = 200, shots = { n: 24, x: new Float32Array(sc), y: new Float32Array(sc), z: new Float32Array(sc), vx: new Float32Array(sc), vy: new Float32Array(sc), vz: new Float32Array(sc), kind: new Uint8Array(sc), side: new Uint8Array(sc) };
  for (let i = 0; i < shots.n; i++) { const t = r(); shots.x[i] = -18 + r() * 36; shots.z[i] = 56 + 18 * t; shots.y[i] = 8 + 14 * t * (1 - t) * 2; shots.vy[i] = 8 * (1 - 2 * t); shots.vz[i] = 18; shots.kind[i] = i < 2 ? 2 : 1; }
  const building = (id, kind, x, z, ry = 0, done = 1) => ({ id, kind, x, z, ry, done, hp: 100 });
  return {
    v: 1, seed: 7, t: 0, status: 'play', map, units, shots,
    sides: [{ id: 0, color: 'blue', xp: 120, isPlayer: true, unlocked: new Set(), castleId: 1 }, { id: 1, color: 'red', xp: 80, isPlayer: false, unlocked: new Set(), castleId: 2 }],
    castles: [
      { id: 1, side: 0, x: 0, z: 0, stage: 3, rings: [{ r: 17, wall: 'palisade', gates: [0], hp: 3600, hpMax: 150, segs: new Array(24).fill(150) }, { r: 32, wall: 'stone', gates: [0], hp: 11500, hpMax: 500, segs: new Array(24).fill(500).map((v, i) => (i === 5 ? 0 : i === 6 ? 250 : v)) }], moat: false, crocs: 0, keepHp: 200, town: {},
        buildings: [building(1, 'keep', 0, 0), building(2, 'house', -10, 6, 0.5), building(3, 'house', 11, 7, -0.6), building(11, 'range', 21, -10, -0.9), building(12, 'well', 3, 11), building(4, 'yurt', -8, -9), building(5, 'barracks', 22, 4, 1.4), building(6, 'house', -22, 8, 0.4, 0.45), building(7, 'market', 8, -9, 0.3)] },
      { id: 2, side: 1, x: 80, z: -130, stage: 1, rings: [{ r: 15, wall: 'stakes', gates: [0.4], hp: 1440, hpMax: 60, segs: new Array(24).fill(60) }], moat: false, crocs: 0, keepHp: 80, town: {}, buildings: [building(8, 'yurt', 80, -130), building(9, 'tent', 87, -126), building(10, 'tent', 73, -126)] },
    ],
    squads: [{ id: 1, side: 0, kind: 'spear', flag: { x: -6, z: 66 }, order: 'hold', broken: false }, { id: 2, side: 1, kind: 'sword', flag: null, order: 'attack', broken: false }],
    director: {}, problems: [], caravan: null, clock: { age: 0, nextAt: 480 }, events: [{ type: 'hit', x: 3, z: 68 }],
  };
}
