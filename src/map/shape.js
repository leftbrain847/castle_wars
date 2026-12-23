// Outlines: blobs made of joined circles, bent by smooth noise.
import { MAP } from '../config/map.js';
import { fbm } from './noise.js';

export const between = (R, [a, b]) => a + R() * (b - a);
export const whole = (R, [a, b]) => a + Math.floor(R() * (b - a + 1));

// How far inside the blob a point is, in metres (negative outside).
export function inside(blob, x, z) {
  const { bend, span, blend } = MAP.outline;
  const b = blob.bend ?? bend;
  const px = x + (fbm(x / span, z / span, blob.seed, 3) - 0.44) * b;
  const pz = z + (fbm(x / span, z / span, blob.seed + 17, 3) - 0.44) * b;
  let s = -1e9;
  for (const c of blob.circles) {
    const t = c.r - Math.hypot(px - c.x, pz - c.z);
    const k = Math.max(blend - Math.abs(s - t), 0);
    s = Math.max(s, t) + (k * k) / (4 * blend);
  }
  return s;
}

// True if the point is certainly more than `gap` metres outside: a cheap test before `inside`.
export function farOut(blob, x, z, gap) {
  const { bend, blend } = MAP.outline;
  const most = gap + (blob.bend ?? bend) * 0.64 + blend / 4;
  for (const c of blob.circles) {
    const dx = x - c.x, dz = z - c.z, r = c.r + most;
    if (dx * dx + dz * dz <= r * r) return false;
  }
  return true;
}

// A main circle with smaller lobes round it.
export function blob(R, x, z, r, seed, lobes, size, out) {
  const circles = [{ x, z, r: r * 0.9 }];
  const turn = R() * 6.283;
  for (let i = 0; i < lobes - 1; i++) {
    const a = turn + (i * 6.283) / (lobes - 1) + (R() - 0.5) * 1.4;
    const d = r * between(R, out);
    circles.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: r * between(R, size) });
  }
  return { circles, seed };
}

// Distance from (x,z) to the outline, going in direction a.
export function reach(shape, x, z, a) {
  let d = 0;
  while (d < 200 && inside(shape, x + Math.cos(a) * d, z + Math.sin(a) * d) > 0) d += 1;
  return d;
}

// Grid points covering a box, clipped to the map.
export function eachPoint(x0, x1, z0, z1, f) {
  const { size, cell } = MAP;
  const n = size / cell + 1, half = size / 2;
  const at = (v) => Math.max(0, Math.min(n - 1, v));
  const i0 = at(Math.floor((x0 + half) / cell)), i1 = at(Math.ceil((x1 + half) / cell));
  const j0 = at(Math.floor((z0 + half) / cell)), j1 = at(Math.ceil((z1 + half) / cell));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) f(j * n + i, -half + i * cell, -half + j * cell);
  }
}

export function around(shape, margin, f) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  const m = margin + (shape.bend ?? MAP.outline.bend) + MAP.outline.blend;
  for (const c of shape.circles) {
    x0 = Math.min(x0, c.x - c.r - m); x1 = Math.max(x1, c.x + c.r + m);
    z0 = Math.min(z0, c.z - c.r - m); z1 = Math.max(z1, c.z + c.r + m);
  }
  eachPoint(x0, x1, z0, z1, f);
}
