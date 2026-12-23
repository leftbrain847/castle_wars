// Where everything goes. Returns a plan; ground.js turns it into heights.
import { MAP } from '../config/map.js';
import { rng } from './noise.js';
import { between, whole, blob, reach, inside } from './shape.js';
import { planRamp, rampClear } from './ramps.js';

const half = MAP.size / 2;
const spot = (R, edge) => ({ x: (R() * 2 - 1) * (half - edge), z: (R() * 2 - 1) * (half - edge) });
const far = (a, list, gap) => list.every((b) => Math.hypot(a.x - b.x, a.z - b.z) > b.r + gap);

function placePlateaus(R, seed) {
  const c = MAP.plateaus;
  const want = whole(R, c.count);
  const out = [];
  for (let attempt = 0; attempt < 300 && out.length < want; attempt++) {
    // the first one stays single and plain: it is the one with water beside it
    const tiered = out.length > 0 && R() < c.tierChance;
    const r = between(R, tiered ? c.tierRadius : c.radius);
    const p = spot(R, c.edge + r * 0.4);
    if (!far(p, out, r + c.gap)) continue;
    const height = between(R, tiered ? c.tierBase : c.height);
    const s = seed + 101 + out.length * 31;
    const one = { ...p, r, height, shape: blob(R, p.x, p.z, r, s, c.lobes, c.lobeSize, c.lobeOut), ramps: [] };
    if (tiered) {
      const a = R() * 6.283, ur = between(R, c.upper);
      const ux = p.x + Math.cos(a) * r * 0.42, uz = p.z + Math.sin(a) * r * 0.42;
      const shape = blob(R, ux, uz, ur, s + 7, 2, c.lobeSize, c.lobeOut);
      shape.bend = MAP.outline.bend * 0.45;
      one.upper = { x: ux, z: uz, r: ur, height: height + between(R, c.tierRise), shape, a, ramps: [] };
    }
    out.push(one);
  }
  return out.length >= c.count[0] ? out : null;
}

function placeLakes(R, seed, plateaus) {
  const c = MAP.lakes;
  const want = whole(R, c.count);
  const lakes = [];
  const add = (p, r) => {
    const s = seed + 401 + lakes.length * 29;
    lakes.push({ x: p.x, z: p.z, r, shape: blob(R, p.x, p.z, r, s, 3, [0.5, 0.75], [0.55, 0.9]) });
  };
  // the first lake laps at the first plateau
  const home = plateaus[0];
  const turn = R() * 6.283;
  for (let k = 0; k < 12 && !lakes.length; k++) {
    const a = turn + (k * 6.283) / 12;
    const r = between(R, c.radius);
    const d = reach(home.shape, home.x, home.z, a) + MAP.plateaus.cliff + c.gap + r * 0.92;
    const p = { x: home.x + Math.cos(a) * d, z: home.z + Math.sin(a) * d };
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > half - r - c.edge) continue;
    if (!far(p, plateaus.slice(1), r + 30)) continue;
    add(p, r);
  }
  if (!lakes.length) return null;
  for (let attempt = 0; attempt < 200 && lakes.length < want; attempt++) {
    const r = between(R, c.radius);
    const p = spot(R, r + c.edge);
    if (far(p, plateaus, r + 34) && far(p, lakes, r + 50)) add(p, r);
  }
  return lakes.length >= c.count[0] ? lakes : null;
}

function placeRamps(R, plateaus, lakes) {
  const c = MAP.ramps;
  const water = lakes.map((l) => l.shape);
  for (const p of plateaus) {
    const u = p.upper;
    if (u) {
      // from the upper tier, down towards the middle of the lower one
      for (let k = 0; k < 14 && !u.ramps.length; k++) {
        const a = u.a + Math.PI + (R() - 0.5) * (1 + k * 0.25);
        const ramp = planRamp(R, u.shape, u.x, u.z, a, u.height - p.height);
        const end = ramp.points[ramp.points.length - 1];
        if (inside(p.shape, end.x, end.z) > ramp.width) u.ramps.push(ramp);
      }
      if (!u.ramps.length) return false;
    }
    const want = whole(R, c.count);
    const others = plateaus.filter((o) => o !== p).map((o) => o.shape);
    for (let k = 0; k < 30 && p.ramps.length < want; k++) {
      const a = R() * 6.283;
      if (p.ramps.some((q) => Math.cos(q.a - a) > Math.cos(c.apart))) continue;
      // no gully on the first plateau's water side: that is the building room by water
      if (p === plateaus[0] && Math.cos(Math.atan2(lakes[0].z - p.z, lakes[0].x - p.x) - a) > Math.cos(c.lakeSide)) continue;
      const ramp = planRamp(R, p.shape, p.x, p.z, a, p.height);
      const end = ramp.points[ramp.points.length - 1];
      // the gully must not bite into the upper tier, and the foot must clear the cliff
      if (u && ramp.points.some((q) => inside(u.shape, q.x, q.z) > -ramp.width)) continue;
      if (inside(p.shape, end.x, end.z) > -c.out) continue;
      if (Math.max(Math.abs(end.x), Math.abs(end.z)) > half - 20) continue;
      if (rampClear(ramp, others, 10) && rampClear(ramp, water, c.dry)) p.ramps.push(ramp);
    }
    if (!p.ramps.length) return false;
  }
  return true;
}

function placeDunes(R, seed, plateaus, lakes) {
  const c = MAP.dunes;
  const want = whole(R, c.count);
  const out = [];
  for (let attempt = 0; attempt < 80 && out.length < want; attempt++) {
    const rx = between(R, c.long), rz = between(R, c.short);
    const p = spot(R, rx);
    // later tries accept a closer fit rather than leave the map without sand
    const room = attempt < 40 ? 1 : 0.5;
    if (!far(p, plateaus, rx * room) || !far(p, lakes, rx * room) || !far(p, out, rx)) continue;
    out.push({ ...p, r: (rx + rz) / 2, rx, rz, angle: R() * 6.283, height: between(R, c.height), seed: seed + 701 + out.length });
  }
  return out;
}

// Hills stand in open meadow where they can be seen, clear of plateaus and water.
function placeHills(R, seed, plateaus, lakes) {
  const c = MAP.hills;
  const want = whole(R, c.count);
  const out = [];
  for (let attempt = 0; attempt < 120 && out.length < want; attempt++) {
    const r = between(R, c.radius);
    const p = spot(R, r * 0.6);
    // later tries accept a closer fit
    const room = attempt < 80 ? 1 : 0.6;
    if (!far(p, plateaus, r * 0.6 * room) || !far(p, lakes, r * 0.9 * room) || !far(p, out, r * 0.5)) continue;
    out.push({ ...p, r, height: between(R, c.height), seed: seed + 801 + out.length * 3 });
  }
  return out;
}

// A random plan, or null if the pieces would not fit.
export function randomPlan(seed) {
  const R = rng(seed);
  const plateaus = placePlateaus(R, seed);
  if (!plateaus) return null;
  const lakes = placeLakes(R, seed, plateaus);
  if (!lakes || !placeRamps(R, plateaus, lakes)) return null;
  return { seed, plateaus, lakes, dunes: placeDunes(R, seed, plateaus, lakes), hills: placeHills(R, seed, plateaus, lakes) };
}

// The safe layout: three low plateaus, three ramps each, two lakes. The same for every seed.
export function gentlePlan() {
  const seed = 7, R = rng(seed), c = MAP.plateaus;
  const plateaus = [[-120, -90, 46], [150, -110, 40], [10, 160, 42]].map(([x, z, r], i) => {
    const height = c.height[0];
    const shape = blob(R, x, z, r, seed + i * 31, c.lobes, c.lobeSize, c.lobeOut);
    const ramps = [0.6, 2.7, 4.8].map((a) => planRamp(R, shape, x, z, a, height));
    return { x, z, r, height, shape, ramps };
  });
  const home = plateaus[0];
  const east = home.x + reach(home.shape, home.x, home.z, -0.35) + c.cliff + MAP.lakes.gap + 28;
  const lakes = [[east, home.z - 24, 30], [-150, 130, 30]].map(([x, z, r], i) => (
    { x, z, r, shape: blob(R, x, z, r, seed + 401 + i, 3, [0.5, 0.75], [0.55, 0.9]) }
  ));
  const dunes = [{ x: 190, z: 90, r: 50, rx: 60, rz: 40, angle: 0.7, height: MAP.dunes.height[0], seed: seed + 701 }];
  return { seed, plateaus, lakes, dunes, hills: placeHills(R, seed, plateaus, lakes) };
}
