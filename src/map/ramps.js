// Ramps: curved earth roads from a plateau top to the ground.
import { MAP } from '../config/map.js';
import { noise } from './noise.js';
import { between, inside, reach, eachPoint } from './shape.js';

const STEPS = 14;

// A ramp leaving `shape` in direction a, climbing `rise` metres. Much of it is cut back into the top.
export function planRamp(R, shape, x, z, a, rise) {
  const c = MAP.ramps;
  const edge = reach(shape, x, z, a);
  const run = Math.max(c.minRun, rise * c.run);
  const bow = run * between(R, c.bend) * (R() < 0.5 ? -1 : 1);
  const dx = Math.cos(a), dz = Math.sin(a);
  const at = (d, side) => ({ x: x + dx * d - dz * side, z: z + dz * d + dx * side });
  const head = Math.max(Math.min(c.keep, edge * 0.6), edge - run * c.cut);
  const p0 = at(head, 0);
  const p1 = at(head + run * 0.5, 0);
  const p2 = at(head + run, bow);
  const points = [];
  for (let k = 0; k <= STEPS; k++) {
    const t = k / STEPS, u = 1 - t;
    points.push({
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      z: u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z,
    });
  }
  return { a, width: between(R, c.width), points };
}

// A bank: level where it leaves the road, turning into its full slope.
const bank = (d, slope) => slope * (Math.sqrt(d * d + MAP.ramps.soft ** 2) - MAP.ramps.soft);

// Cut and fill the ground so the ramp runs from `top` down to `foot`: a gully above, a fan below.
export function layRamp(h, mask, ramp, top, foot) {
  const c = MAP.ramps;
  const pts = ramp.points;
  // far enough out that the banks reach the ground
  const least = Math.min(c.fan, c.wall) * (1 - c.ragged / 2);
  const margin = (Math.abs(top - foot) + 4) / least + c.soft + ramp.width * (1 + c.flare);
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  const seg = [];
  for (let s = 0; s < STEPS; s++) {
    const a = pts[s], vx = pts[s + 1].x - a.x, vz = pts[s + 1].z - a.z;
    seg.push(a.x, a.z, vx, vz, 1 / (vx * vx + vz * vz || 1));
  }
  eachPoint(Math.min(...xs) - margin, Math.max(...xs) + margin,
    Math.min(...zs) - margin, Math.max(...zs) + margin, (k, x, z) => {
      let near = 1e18, along = 0;
      for (let s = 0; s < STEPS; s++) {
        const o = s * 5, px = x - seg[o], pz = z - seg[o + 1], vx = seg[o + 2], vz = seg[o + 3];
        let u = (px * vx + pz * vz) * seg[o + 4];
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const qx = px - vx * u, qz = pz - vz * u, d = qx * qx + qz * qz;
        if (d < near) { near = d; along = (s + u) / STEPS; }
      }
      // half straight, half eased, so head and foot roll over gently
      const f = along * 0.45 + along * along * (3 - 2 * along) * 0.55;
      const y = top + (foot - top) * f;
      const best = Math.sqrt(near);
      // nothing to do where even the flattest bank cannot reach this ground
      if (best > (Math.abs(h[k] - y) + 1) / least + c.soft + ramp.width * (1 + c.flare)) return;
      const half = (ramp.width / 2) * (1 + c.flare * along * along)
        * (1 + c.wobble * (noise(x / 9, z / 9, 61) - 0.35));
      const d = Math.max(0, best - half);
      const vary = 1 + c.ragged * (noise(x / 17, z / 17, 67) - 0.5);
      if (h[k] < y) h[k] = Math.max(h[k], y - bank(d, c.fan * vary));
      else h[k] = Math.min(h[k], y + bank(d, c.wall * vary));
      if (best < half + 1.5) mask[k] = 1;
    });
}

// True if no point of the ramp beyond its head runs into another shape.
export function rampClear(ramp, others, gap) {
  return ramp.points.every((p, i) => i < 3 || others.every((o) => inside(o, p.x, p.z) < -gap));
}
