// Turns a plan into heights: meadow, hills, dunes, lakes, plateaus, then ramps.
import { MAP } from '../config/map.js';
import { fbm, noise, smooth } from './noise.js';
import { inside, farOut, around, eachPoint } from './shape.js';
import { layRamp } from './ramps.js';

const half = MAP.size / 2;

const turnX = Math.cos(MAP.meadow.turn), turnZ = Math.sin(MAP.meadow.turn);

const meadowAt = (px, pz, seed) => {
  const m = MAP.meadow;
  const x = px * turnX - pz * turnZ + m.warp * (noise(px / m.warpSpan, pz / m.warpSpan, seed + 33) - 0.5);
  const z = px * turnZ + pz * turnX + m.warp * (noise(px / m.warpSpan, pz / m.warpSpan, seed + 35) - 0.5);
  return m.base
    + m.rise * smooth(m.riseFrom[0], m.riseFrom[1], noise(x / m.riseSpan, z / m.riseSpan, seed + 21))
    + m.swell * smooth(0.3, 0.8, noise(x / m.swellSpan, z / m.swellSpan, seed + 27))
    + m.roll * Math.max(0, fbm(x / m.rollSpan, z / m.rollSpan, seed, 3) - 0.22)
    + m.ripple * noise(x / m.rippleSpan, z / m.rippleSpan, seed + 9);
};

function addHill(h, hill) {
  const m = hill.r * 0.5;
  eachPoint(hill.x - hill.r - m, hill.x + hill.r + m, hill.z - hill.r - m, hill.z + hill.r + m, (k, x, z) => {
    const d = Math.hypot(x - hill.x, z - hill.z) / hill.r
      + (fbm(x / 34, z / 34, hill.seed, 3) - 0.44) * MAP.hills.lumpy;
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

function carveLake(h, shoreMask, wet, lake) {
  const c = MAP.lakes, level = MAP.waterLevel;
  around(lake.shape, c.shoreMost, (k, x, z) => {
    // the higher the ground, the longer the bank, so no dark wall stands over the water
    const wide = Math.min(c.shoreMost, Math.max(c.shore, (h[k] - level) * c.shoreRun));
    if (farOut(lake.shape, x, z, Math.max(wide, c.shore + 12))) return;
    const s = inside(lake.shape, x, z);
    if (s <= -wide && s <= -c.shore - 12) return;
    const bed = level - Math.max(-0.6, Math.min(c.depth, s * c.grade));
    wet[k] = Math.max(wet[k], smooth(-c.shore - 12, -c.shore * 0.5, s));
    if (s > -wide) h[k] += (bed - h[k]) * smooth(-wide, -1, s);
    if (s > -c.shore) shoreMask[k] = 1;
  });
}

// One flat tier with rocky sides: steep here, slack there, broken into shoulders, the lip rounded.
function raise(h, wet, tier, rise, seed) {
  const c = MAP.plateaus;
  const widest = Math.max(c.steep, Math.min(c.slack, rise * c.slackRun));
  around(tier.shape, widest + c.jag, (k, x, z) => {
    if (farOut(tier.shape, x, z, widest + c.jag)) return;
    let s = inside(tier.shape, x, z);
    if (s <= -widest - c.jag) return;
    s += c.jag * (noise(x / c.jagSpan, z / c.jagSpan, seed + 7) - 0.5);
    const slack = smooth(0.42, 0.78, noise(x / c.slackSpan, z / c.slackSpan, seed + 5));
    // beside a lake the side stays short
    const wide = c.steep + (widest - c.steep) * slack * (1 - wet[k]);
    if (s <= -wide) return;
    let t = smooth(-wide, 0.5, s);
    const broken = c.ledge * smooth(0.55, 0.7, noise(x / c.ledgeSpan, z / c.ledgeSpan, seed + 11));
    if (broken && t < 1) {
      const u = (s + wide) / (wide + 0.5);
      t += (0.5 * smooth(0, 0.42, u) + 0.5 * smooth(0.58, 1, u) - t) * broken;
    }
    const worn = c.round * noise(x / 23, z / 23, seed + 13) * (1 - smooth(-1, c.roundIn, s));
    const top = tier.height - worn + c.topRipple * (noise(x / 11, z / 11, seed) - 0.5);
    // broken rock on the face only, so the top stays clean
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
  const wet = new Float32Array(n * n); // 0 to 1, near a lake
  eachPoint(-half, half, -half, half, (k, x, z) => { h[k] = meadowAt(x, z, plan.seed); });
  plan.hills.forEach((hill) => addHill(h, hill));
  plan.dunes.forEach((dune) => addDunes(h, sand, dune));
  plan.lakes.forEach((lake) => carveLake(h, shore, wet, lake));
  plan.plateaus.forEach((p, i) => {
    raise(h, wet, p, p.height, plan.seed + i);
    if (p.upper) raise(h, wet, p.upper, p.upper.height - p.height, plan.seed + i + 50);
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
