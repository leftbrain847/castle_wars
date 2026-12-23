// makeMap(seed): the random ground. See docs/map.md.
import { MAP, KIND } from '../config/map.js';
import { randomPlan, gentlePlan } from './layout.js';
import { buildGround } from './ground.js';
import { inside, around } from './shape.js';
import { samplers } from './sample.js';
import { noise } from './noise.js';
import { fault } from './check.js';
import { growForest } from './forest.js';

export { findPath, makeField, wallsOf, forgetMap } from './path.js';
export { castleSites, enemySites } from './castle_sites.js';
export { siteReport, forgetSites } from './site.js';

// Flat tiers of a plateau, with the radius of a circle of the same area.
function tiersOf(p) {
  return [p, p.upper].filter(Boolean).map((t) => {
    let points = 0;
    around(t.shape, 0, (k, x, z) => { if (inside(t.shape, x, z) > 0) points++; });
    return { x: t.x, z: t.z, r: Math.sqrt((points * MAP.cell ** 2) / Math.PI), height: t.height };
  });
}

function featuresOf(plan, mask) {
  const rampOf = (r) => ({ top: { ...r.points[0] }, foot: { ...r.points[r.points.length - 1] }, width: r.width });
  return {
    plateaus: plan.plateaus.map((p) => {
      const tiers = tiersOf(p);
      const ramps = p.ramps.concat(p.upper ? p.upper.ramps : []).map(rampOf);
      return { x: p.x, z: p.z, r: tiers[0].r, height: p.height, tiers, ramps };
    }),
    hills: plan.hills.map(({ x, z, r, height }) => ({ x, z, r, height })),
    dunes: plan.dunes.map(({ x, z, r, rx, rz, angle }) => ({ x, z, r, rx, rz, angle })),
    lakes: plan.lakes.map((l) => {
      let points = 0;
      around(l.shape, 0, (k, x, z) => { if (mask[k] && inside(l.shape, x, z) > -6) points++; });
      return { x: l.x, z: l.z, r: Math.sqrt((points * MAP.cell ** 2) / Math.PI) };
    }),
  };
}

// Ground, water, walking and features for one plan. No forest yet: it never blocks.
function build(plan) {
  const { size, cell, waterLevel: level } = MAP;
  const n = size / cell + 1;
  const ground = buildGround(plan);
  const h = ground.h;
  const at = samplers(h, n, size, cell, level);
  const mask = new Uint8Array(n * n), walk = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++) {
    mask[k] = h[k] < level ? 1 : 0;
    walk[k] = !mask[k] && at.steepness(k % n, Math.floor(k / n)) <= MAP.maxWalkSlope ? 1 : 0;
  }
  const features = featuresOf(plan, mask);
  const map = {
    size, cell, n, h, walk, features,
    water: { level, mask, lakes: features.lakes },
    height: at.height, slope: at.slope, isWater: at.isWater,
    inside: (x, z) => Math.abs(x) <= size / 2 && Math.abs(z) <= size / 2,
  };
  return { map, ground };
}

function kindsOf(map, ground, density) {
  const { n, h, water } = map;
  const k = MAP.kinds;
  const out = new Uint8Array(n * n);
  for (let p = 0; p < n * n; p++) {
    const x = -map.size / 2 + (p % n) * map.cell, z = -map.size / 2 + Math.floor(p / n) * map.cell;
    if (water.mask[p]) out[p] = KIND.bed;
    else if (map.slope(x, z) > MAP.maxWalkSlope) out[p] = KIND.rock;
    else if (ground.shore[p] && h[p] < water.level + k.shoreRise) out[p] = KIND.shore;
    else if (density[p] > MAP.forest.wood) out[p] = KIND.wood;
    else if (ground.sand[p] > k.sand + k.ragged * (noise(x / 9, z / 9, 41) - 0.5)) out[p] = KIND.sand;
    else if (h[p] > k.high) out[p] = KIND.high;
    else out[p] = KIND.grass;
  }
  return out;
}

export function makeMap(seed) {
  let made = null, tries = 0;
  while (!made && tries < MAP.tries) {
    const next = (seed + Math.imul(tries, 0x9e3779b9)) | 0;
    tries++;
    const plan = randomPlan(next);
    if (!plan) continue;
    const one = build(plan);
    if (!fault(one.map)) made = one;
  }
  const fallback = !made;
  if (fallback) {
    made = build(gentlePlan());
    const why = fault(made.map);
    if (why) throw new Error(`makeMap(${seed}): no playable map, fallback failed: ${why}`);
  }
  const { map, ground } = made;
  const forest = growForest(map, ground, seed | 0);
  return { seed, tries, fallback, ...map, forest, kinds: kindsOf(map, ground, forest.density), sites: [] };
}
