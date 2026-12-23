// Contact shading worked out once per piece and kept in its vertices: darker under eaves, in doorways, behind merlons, where a wall meets the ground. The piece is filled into a
// coarse grid of cells, and each vertex looks out through its half of the sky for a few metres: what it can't see past makes it darker. No textures, no pass, nothing per frame.
//
//   bakeShade(geometry);        // once, right after a piece is drawn (castleLibrary does it for every piece)
export const SHADE = { cell: 0.4, reach: 2.4, steps: 5, dark: 0.55, power: 1.15, most: 48000, ground: 0.6 }; // metres; how dark full cover gets; the most cells; how much the ground itself hides

// directions over the +y half of a ball, turned to each vertex's normal
const RAYS = (() => { const out = [], n = 14; for (let i = 0; i < n; i++) { const y = 0.12 + (0.86 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; out.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return out; })();

export function bakeShade(g, o = SHADE) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.paint.array, I = g.index.array, nv = P.length / 3; if (!nv) return g; if (!g.boundingBox) g.computeBoundingBox();
  const lo = g.boundingBox.min, hi = g.boundingBox.max, base = Math.max(lo.y, -0.4), size = [hi.x - lo.x, hi.y - base, hi.z - lo.z]; let s = o.cell; while ((size[0] / s + 3) * (size[1] / s + 3) * (size[2] / s + 3) > o.most) s *= 1.2;
  const nx = Math.ceil(size[0] / s) + 2, ny = Math.ceil(size[1] / s) + 2, nz = Math.ceil(size[2] / s) + 2, full = new Uint8Array(nx * ny * nz), ox = lo.x - s, oy = base - s, oz = lo.z - s;
  for (let t = 0; t < I.length; t += 3) { // points spread over each triangle, close enough to touch every cell it crosses
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n = Math.min(80, Math.ceil(Math.hypot(ux, uy, uz) / (s * 0.7)) || 1), m = Math.min(80, Math.ceil(Math.hypot(vx, vy, vz) / (s * 0.7)) || 1);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m; if (u + v > 1.001) break; const x = Math.floor((P[a] + ux * u + vx * v - ox) / s), y = Math.floor((P[a + 1] + uy * u + vy * v - oy) / s), z = Math.floor((P[a + 2] + uz * u + vz * v - oz) / s); if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) full[x + nx * (y + ny * z)] = 1; }
  }
  const step = o.reach / o.steps;
  for (let v = 0; v < nv; v++) {
    const ax = N[v * 4] / 127, ay = N[v * 4 + 1] / 127, az = N[v * 4 + 2] / 127, px = P[v * 3] + ax * s * 1.05, py = P[v * 3 + 1] + ay * s * 1.05, pz = P[v * 3 + 2] + az * s * 1.05; if (P[v * 3 + 1] < -0.6) continue;
    const q = Math.abs(ay) < 0.9 ? 1 / Math.hypot(ax, az) : 1, tx = Math.abs(ay) < 0.9 ? az * q : 1, tz = Math.abs(ay) < 0.9 ? -ax * q : 0, bx = ay * tz, by = az * tx - ax * tz, bz = -ay * tx; let hid = 0, sum = 0;
    for (const [rx, ry, rz] of RAYS) {
      const dx = tx * rx + ax * ry + bx * rz, dy = ay * ry + by * rz, dz = tz * rx + az * ry + bz * rz; sum += ry;
      for (let k = 0; k < o.steps; k++) {
        const d = step * (k + 0.35), x = px + dx * d, y = py + dy * d, z = pz + dz * d, near = 1 - (d / o.reach) * 0.6; if (y < 0) { hid += ry * o.ground * near; break; }
        const i = Math.floor((x - ox) / s), j = Math.floor((y - oy) / s), l = Math.floor((z - oz) / s); if (i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz) { if (dy >= 0) break; continue; } if (full[i + nx * (j + ny * l)]) { hid += ry * near; break; }
      }
    }
    const k = 1 - o.dark * Math.min(1, (hid / sum) ** o.power * 1.25); for (let c = 0; c < 3; c++) C[v * 4 + c] = Math.round(C[v * 4 + c] * k);
  }
  return g;
}
