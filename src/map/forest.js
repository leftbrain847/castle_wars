// Light forest: a density field with clumps and glades, then trees scattered into it.
import { MAP } from '../config/map.js';
import { rng, fbm, noise, smooth } from './noise.js';
import { between, eachPoint } from './shape.js';

export function growForest(map, ground, seed) {
  const c = MAP.forest;
  const { n, size, cell, h } = map;
  const half = size / 2;
  const density = new Float32Array(n * n);
  const steep = new Uint8Array(n * n);
  eachPoint(-half, half, -half, half, (k, x, z) => { if (map.slope(x, z) > c.maxSlope) steep[k] = 1; });
  const reach = Math.ceil(c.clear / cell);
  const nearCliff = (i, j) => {
    for (let b = Math.max(0, j - reach); b <= Math.min(n - 1, j + reach); b++) {
      for (let a = Math.max(0, i - reach); a <= Math.min(n - 1, i + reach); a++) if (steep[b * n + a]) return true;
    }
    return false;
  };
  eachPoint(-half, half, -half, half, (k, x, z) => {
    if (h[k] < MAP.waterLevel + MAP.kinds.shoreRise || ground.ramp[k]) return;
    const broad = fbm(x / c.clumpSpan, z / c.clumpSpan, seed + 901, 3);
    if (broad < c.clump[0] - c.ragged) return;
    const fray = c.ragged * (noise(x / c.raggedSpan, z / c.raggedSpan, seed + 905) - 0.5) * 2;
    const clump = smooth(c.clump[0], c.clump[1], broad + fray);
    if (!clump || nearCliff(k % n, Math.floor(k / n))) return;
    const glade = smooth(c.glade[0], c.glade[1], fbm(x / c.gladeSpan, z / c.gladeSpan, seed + 911, 3));
    density[k] = clump * (1 - glade) * (1 - smooth(0.05, 0.35, ground.sand[k]));
  });

  const R = rng(seed + 977);
  const x = new Float32Array(c.cap), z = new Float32Array(c.cap), s = new Float32Array(c.cap);
  const kind = new Uint8Array(c.cap);
  const bins = new Map(); // trees by square, to keep them apart
  const [near, wide] = c.gap; // each tree wants its own room, so clumps look uneven
  let count = 0;
  for (let dart = 0; dart < c.darts && count < c.cap; dart++) {
    const px = Math.fround((R() - 0.5) * (size - 2 * cell)), pz = Math.fround((R() - 0.5) * (size - 2 * cell));
    const k = Math.round((pz + half) / cell) * n + Math.round((px + half) / cell);
    // thick in the heart, thin and straggling at the edge, and now and then one on its own
    const thick = density[k] * density[k];
    const lone = R() < c.lone && !ground.ramp[k] && ground.sand[k] < 0.05
      && map.height(px, pz) >= MAP.waterLevel + MAP.kinds.shoreRise && !nearCliff(k % n, Math.floor(k / n));
    if ((R() >= thick && !lone) || map.isWater(px, pz) || map.slope(px, pz) > c.maxSlope) continue;
    const inner = between(R, c.core), outer = between(R, c.edge);
    const room = outer + (inner - outer) * thick;
    const bi = Math.floor(px / wide), bj = Math.floor(pz / wide);
    let crowded = false;
    for (let b = bj - 1; b <= bj + 1; b++) {
      for (let a = bi - 1; a <= bi + 1; a++) {
        for (const t of bins.get(a + ',' + b) ?? []) if (Math.hypot(x[t] - px, z[t] - pz) < Math.max(near, room)) crowded = true;
      }
    }
    if (crowded) continue;
    const key = bi + ',' + bj;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(count);
    x[count] = px;
    z[count] = pz;
    s[count] = between(R, c.scale);
    // pines gather in their own patches
    kind[count] = fbm(px / 70, pz / 70, seed + 933, 2) + (R() - 0.5) * 0.25 > 0.75 - c.pine * 0.75 ? 1 : 0;
    count++;
  }
  return {
    density,
    trees: { n: count, x: x.slice(0, count), z: z.slice(0, count), s: s.slice(0, count), kind: kind.slice(0, count) },
  };
}
