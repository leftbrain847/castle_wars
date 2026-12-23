// Ramps: curved earth roads from a plateau top to the ground.
import { MAP } from '../config/map.js';
import { noise } from './noise.js';
import { between, inside, reach, eachPoint } from './shape.js';

const STEPS = 14;

// A ramp leaving `shape` in direction a, climbing `rise` metres.
export function planRamp(R, shape, x, z, a, rise) {
  const c = MAP.ramps;
  const edge = reach(shape, x, z, a);
  const run = Math.max(c.minRun, rise * c.run);
  const bow = run * between(R, c.bend) * (R() < 0.5 ? -1 : 1);
  const dx = Math.cos(a), dz = Math.sin(a);
  const at = (d, side) => ({ x: x + dx * d - dz * side, z: z + dz * d + dx * side });
  const p0 = at(Math.max(0, edge - c.inset), 0);
  const p1 = at(edge + run * 0.45, 0);
  const p2 = at(edge + run - c.inset * 0.5, bow);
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

// Cut and fill the ground so the ramp runs from `top` down to `foot`.
export function layRamp(h, mask, ramp, top, foot) {
  const c = MAP.ramps;
  const pts = ramp.points;
  // far enough out that the banks reach the ground, even from the bed of a lake
  const margin = (Math.max(top, foot) - MAP.waterLevel + MAP.lakes.depth) / c.side + ramp.width * 2;
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  eachPoint(Math.min(...xs) - margin, Math.max(...xs) + margin,
    Math.min(...zs) - margin, Math.max(...zs) + margin, (k, x, z) => {
      let best = 1e9, along = 0;
      for (let s = 0; s < STEPS; s++) {
        const a = pts[s], b = pts[s + 1];
        const vx = b.x - a.x, vz = b.z - a.z;
        const u = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1)));
        const d = Math.hypot(x - a.x - vx * u, z - a.z - vz * u);
        if (d < best) { best = d; along = (s + u) / STEPS; }
      }
      const half = (ramp.width / 2) * (1 + c.flare * along * along)
        * (1 + c.wobble * (noise(x / 9, z / 9, 61) - 0.35));
      const bank = Math.max(0, best - half) * c.side;
      // half straight, half eased, so head and foot roll over gently
      const f = along * 0.5 + along * along * (3 - 2 * along) * 0.5;
      const y = top + (foot - top) * f;
      if (h[k] < y) h[k] = Math.max(h[k], y - bank);
      else h[k] = Math.min(h[k], y + bank);
      if (best < half + 1.5) mask[k] = 1;
    });
}

// True if no point of the ramp beyond its head runs into another shape.
export function rampClear(ramp, others, gap) {
  return ramp.points.every((p, i) => i < 3 || others.every((o) => inside(o, p.x, p.z) < -gap));
}
