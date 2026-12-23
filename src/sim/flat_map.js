// Stand-in map until src/map lands: gentle bumps and one lake.
// Coordinates are CENTRED ON 0: x and z run from -size/2 to size/2. Grid arrays are row-major (z rows of x),
// (size / cell + 1) points a side, starting at (-size/2, -size/2). `inside` is an extra beyond interfaces.md.
import { FLAT_MAP as C } from '../config/battle.js';
import { makeRng } from './rng.js';

const TAU = Math.PI * 2;
const GRASS = 0;
const WATER = 1;

export function makeMap(seed) {
  const rng = makeRng(seed);
  const { size, cell } = C;
  const half = size / 2;
  const waves = [];
  for (let k = 0; k < C.waves; k++) {
    const dir = rng.range(0, TAU);
    const freq = TAU / rng.range(...C.waveLength);
    waves.push({ fx: Math.cos(dir) * freq, fz: Math.sin(dir) * freq, phase: rng.range(0, TAU) });
  }
  const bearing = rng.range(0, TAU);
  const dist = rng.range(...C.lakeDist);
  const lake = { x: Math.sin(bearing) * dist, z: Math.cos(bearing) * dist, r: rng.range(...C.lakeRadius) };

  const fromShore = (x, z) => Math.hypot(x - lake.x, z - lake.z) - lake.r;
  const isWater = (x, z) => fromShore(x, z) < 0;
  const height = (x, z) => {
    let bumps = 0;
    for (let k = 0; k < waves.length; k++) bumps += Math.sin(x * waves[k].fx + z * waves[k].fz + waves[k].phase) * C.amp;
    const land = Math.min(1, Math.max(0, fromShore(x, z) / C.shore));
    return bumps * land - C.lakeDepth * (1 - land);
  };
  const slope = (x, z) => Math.hypot(
    height(x + 1, z) - height(x - 1, z),
    height(x, z + 1) - height(x, z - 1),
  ) / 2;

  const side = size / cell + 1;
  const h = new Float32Array(side * side);
  const water = new Uint8Array(side * side);
  const forest = new Uint8Array(side * side);
  const kinds = new Uint8Array(side * side);
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      const x = col * cell - half;
      const z = row * cell - half;
      const i = row * side + col;
      h[i] = height(x, z);
      water[i] = isWater(x, z) ? 1 : 0;
      kinds[i] = water[i] ? WATER : GRASS;
    }
  }
  const inside = (x, z) => Math.abs(x) <= half && Math.abs(z) <= half;
  return { size, cell, h, water, forest, kinds, sites: [{ x: 0, z: 0 }], height, slope, isWater, inside };
}

export function siteReport(map, x, z) {
  return { height: map.height(x, z), slope: map.slope(x, z), water: map.isWater(x, z) };
}

/** Straight line; no way onto water. */
export function findPath(map, a, b) {
  return map.isWater(b.x, b.z) ? null : [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
}
