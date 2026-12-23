// Turns a plan into heights: meadow, hills, dunes, lakes, plateaus, then ramps.
import { MAP } from '../config/map.js';
import { fbm, noise, smooth } from './noise.js';
import { inside, around, eachPoint } from './shape.js';
import { layRamp } from './ramps.js';

const half = MAP.size / 2;

const meadowAt = (x, z, seed) => {
  const m = MAP.meadow;
  return m.base
    + m.roll * Math.max(0, fbm(x / m.rollSpan, z / m.rollSpan, seed, 3) - 0.22)
    + m.ripple * noise(x / m.rippleSpan, z / m.rippleSpan, seed + 9);
};

function addHill(h, hill) {
  const m = hill.r * 0.4;
  eachPoint(hill.x - hill.r - m, hill.x + hill.r + m, hill.z - hill.r - m, hill.z + hill.r + m, (k, x, z) => {
    const d = Math.hypot(x - hill.x, z - hill.z) / hill.r
      + (fbm(x / 34, z / 34, hill.seed, 3) - 0.44) * 0.55;
    h[k] += hill.height * (1 - smooth(MAP.hills.flat, 1.1, d));
  });
}

function addDunes(h, sand, dune) {
  const c = MAP.dunes;
  const ca = Math.cos(dune.angle), sa = Math.sin(dune.angle);
  const m = dune.rx * 1.35;
  eachPoint(dune.x - m, dune.x + m, dune.z - m, dune.z + m, (k, x, z) => {
    const u = (x - dune.x) * ca + (z - dune.z) * sa;
    const v = (z - dune.z) * ca - (x - dune.x) * sa;
    const d = Math.hypot(u / dune.rx, v / dune.rz) + (fbm(x / 40, z / 40, dune.seed, 3) - 0.44) * 0.8;
    const w = 1 - smooth(0.4, 1.1, d);
    if (w <= 0) return;
    // crescent ridges: a long climb, a short drop
    const q = u / c.wave + (v / dune.rz) ** 2 * 0.8 + 1.6 * fbm(x / 55, z / 55, dune.seed + 4, 3);
    const f = q - Math.floor(q);
    const ridge = f < c.climb ? smooth(0, c.climb, f) : 1 - smooth(c.climb, 1, f);
    h[k] += w * (0.4 + dune.height * ridge);
    sand[k] = Math.max(sand[k], w);
  });
}

function carveLake(h, shoreMask, lake) {
  const c = MAP.lakes, level = MAP.waterLevel;
  around(lake.shape, c.shore, (k, x, z) => {
    const s = inside(lake.shape, x, z);
    if (s <= -c.shore) return;
    const bed = level - Math.max(-0.6, Math.min(c.depth, s * c.grade));
    h[k] += (bed - h[k]) * smooth(-c.shore, -1, s);
    shoreMask[k] = 1;
  });
}

// One flat tier with rocky sides.
function raise(h, tier, seed) {
  const c = MAP.plateaus;
  around(tier.shape, c.cliff, (k, x, z) => {
    const s = inside(tier.shape, x, z);
    if (s <= -c.cliff) return;
    const t = smooth(-c.cliff, 0.5, s);
    const top = tier.height + c.topRipple * (noise(x / 11, z / 11, seed) - 0.5);
    // broken rock on the face only, so the lip and the top stay clean
    const crag = c.crag * 4 * t * (1 - t) * (noise(x / 7, z / 7, seed + 3) - 0.5) * 2;
    if (top > h[k]) h[k] += (top - h[k]) * t + crag;
  });
}

export function buildGround(plan) {
  const n = MAP.size / MAP.cell + 1;
  const h = new Float32Array(n * n);
  const sand = new Float32Array(n * n);
  const shore = new Uint8Array(n * n);
  const ramp = new Uint8Array(n * n);
  eachPoint(-half, half, -half, half, (k, x, z) => { h[k] = meadowAt(x, z, plan.seed); });
  plan.hills.forEach((hill) => addHill(h, hill));
  plan.dunes.forEach((dune) => addDunes(h, sand, dune));
  plan.lakes.forEach((lake) => carveLake(h, shore, lake));
  plan.plateaus.forEach((p, i) => {
    raise(h, p, plan.seed + i);
    if (p.upper) raise(h, p.upper, plan.seed + i + 50);
  });
  const n1 = n - 1, cell = MAP.cell;
  const groundAt = (x, z) => h[Math.max(0, Math.min(n1, Math.round((z + half) / cell))) * n
    + Math.max(0, Math.min(n1, Math.round((x + half) / cell)))];
  for (const p of plan.plateaus) {
    for (const r of p.ramps) {
      // meet the ground as it is at the foot, so no trench is cut through a hill
      const end = r.points[r.points.length - 1];
      layRamp(h, ramp, r, p.height, Math.max(groundAt(end.x, end.z), MAP.waterLevel + 1));
    }
    if (p.upper) for (const r of p.upper.ramps) layRamp(h, ramp, r, p.upper.height, p.height);
  }
  return { h, sand, shore, ramp };
}
