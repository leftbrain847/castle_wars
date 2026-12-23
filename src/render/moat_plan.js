// The shape of a moat in the ground, as plain numbers (no three.js). The rules' moat is a flat ring round the wall
// (src/sim/moat.js); on screen it is dug into whatever ground is there, with its water a little under the banks.
const TAU = Math.PI * 2;

/** The water's height all the way round: [n] values from angle 0. Follows the lowest bank at each angle, smoothed so it never steps. */
export function moatLevels(map, m, C) {
  const n = C.around, low = new Float32Array(n), out = new Float32Array(n), reach = Math.round(n * C.calm);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = Math.sin(a), c = Math.cos(a); let y = Infinity; for (const r of [m.inner, m.r, m.outer]) y = Math.min(y, map.height(m.x + s * r, m.z + c * r)); low[i] = y; }
  for (let i = 0; i < n; i++) { let sum = 0; for (let k = -reach; k <= reach; k++) sum += low[(i + k + n) % n]; out[i] = Math.min(sum / (2 * reach + 1), low[i] + C.under * 0.6) - C.under; }
  return out;
}
export const levelAt = (levels, angle) => { const n = levels.length, f = ((((angle % TAU) + TAU) % TAU) / TAU) * n, i = Math.floor(f) % n, t = f - Math.floor(f); return levels[i] * (1 - t) + levels[(i + 1) % n] * t; };

/** Digs one moat into heights h (the drawn ground, never the map's own). Returns the box it touched, in metres. */
export function digMoat(h, map, m, levels, C) {
  const { cell, size } = map, n = Math.round(size / cell) + 1, half = size / 2, R = m.outer + 1, lo = (v) => Math.max(0, Math.floor((v - R + half) / cell)), hi = (v) => Math.min(n - 1, Math.ceil((v + R + half) / cell)), wide = (m.outer - m.inner) / 2;
  for (let j = lo(m.z); j <= hi(m.z); j++) for (let i = lo(m.x); i <= hi(m.x); i++) {
    const dx = i * cell - half - m.x, dz = j * cell - half - m.z, d = Math.hypot(dx, dz), t = (d - m.r) / wide; if (Math.abs(t) >= 1.12) continue; const a = Math.atan2(dx, dz);
    if (m.fill && Math.abs(Math.atan2(Math.sin(a - m.fill.angle), Math.cos(a - m.fill.angle))) * m.r <= m.fill.half) continue; // where it has been filled the ground stays
    const y = levelAt(levels, a) + C.lip - (C.depth + C.lip) * Math.max(0, 1 - t * t * 0.8), k = j * n + i; if (y < h[k]) h[k] = y;
  }
  return { x0: m.x - R, z0: m.z - R, x1: m.x + R, z1: m.z + R };
}
