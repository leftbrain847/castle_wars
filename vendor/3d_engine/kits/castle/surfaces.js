// The castle's pictures, drawn in code: coursed stone, shingles, wood grain, planks, plaster, cloth, rubble and thatch, all in ONE texture array, so a whole castle is one
// material and one shader. Each texel holds shade (r), the surface's tilt (g, b) and how deep in a gap it sits (a). No DOM and no downloads: plain arrays, so tests run it too.
//
//   const tex = castleTexture(THREE);                       // once per game
//   const blue = castleMaterial(THREE, tex, '#2f6fde');     // once per side: same shader, other colours
//   blue.userData.setTeam('#8a3fd0');
//   blue.userData.time.value = seconds;                     // cloth in the 'banner' slot waves: held where its picture starts (u = 0), loose at the other end
import { CASTLE } from './config.js';
import { castleTones } from './tones.js';

const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Noise that repeats at the picture's edge: fx, fy cells across. -> (u, v in 0..1) -> 0..1 */
function tiled(R, fx, fy) {
  const g = Float32Array.from({ length: fx * fy }, R);
  return (u, v) => { const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y), a = smooth(0, 1, x - i), b = smooth(0, 1, y - j), i0 = ((i % fx) + fx) % fx, i1 = (i0 + 1) % fx, j0 = (((j % fy) + fy) % fy) * fx, j1 = ((((j + 1) % fy) + fy) % fy) * fx; return (g[j0 + i0] * (1 - a) + g[j0 + i1] * a) * (1 - b) + (g[j1 + i0] * (1 - a) + g[j1 + i1] * a) * b; };
}
/** Rows of stones or boards with random joints. -> (u, v) -> { e: metres-ish distance to the nearest joint, id } reusing one object */
function courses(R, rows, wide, vary, W, H) {
  const row = Array.from({ length: rows }, () => { const n = Math.round(W / wide), w = Array.from({ length: n }, () => 1 + (R() - 0.5) * vary), sum = w.reduce((a, b) => a + b), shift = R(); let x = shift; const cuts = w.map((q) => { const c = x; x += q / sum; return c; }); return { cuts, tint: w.map(() => R()) }; });
  const o = { e: 0, tint: 0, x: 0, y: 0 };
  return (u, v) => { const j = Math.min(rows - 1, Math.floor(v * rows)), r = row[j], c = r.cuts, q = u < c[0] ? u + 1 : u; let i = c.length - 1; while (i > 0 && c[i] > q) i--; const a = c[i], b = i + 1 < c.length ? c[i + 1] : c[0] + 1; const dx = Math.min(q - a, b - q) * W, dy = Math.min(v * rows - j, j + 1 - v * rows) * H / rows, r0 = 0.06; o.e = dx < r0 && dy < r0 ? r0 - Math.hypot(r0 - dx, r0 - dy) : Math.min(dx, dy); o.tint = r.tint[i]; o.x = (q - a) / (b - a); o.y = v * rows - j; return o; };
}
// Each painter: (R) -> (u, v, out) where out.h is height in metres and out.s is shade 0..1. u runs along the wall, v up.
const PAINT = {
  ashlar(R, T) { const c = courses(R, 8, 0.74, 0.9, T, T), n = tiled(R, 40, 40), m = tiled(R, 9, 9), f = tiled(R, 90, 90); return (u, v, o) => { const q = c(u, v), k = smooth(0.012, 0.075, q.e); o.h = k * (0.045 + 0.012 * q.tint) + 0.012 * n(u, v) * k + 0.004 * f(u, v); o.s = (0.5 + 0.5 * smooth(0.006, 0.03, q.e)) * (0.8 + 0.2 * q.tint) * (0.9 + 0.1 * m(u, v)) * (0.94 + 0.06 * n(u, v)); }; },
  shingle(R, T) { const rows = 8, cols = 10, tint = Float32Array.from({ length: rows * cols }, R), n = tiled(R, 60, 24); return (u, v, o) => { // each course hangs over the one below; tabs have rounded ends
    const y = v * rows, j = Math.floor(y) % rows, fy = y - Math.floor(y), x = u * cols + (j % 2) * 0.5, i = ((Math.floor(x) % cols) + cols) % cols, fx = x - Math.floor(x) - 0.5, end = 0.3 * Math.max(0, Math.abs(fx) * 2 - 0.35) ** 2, d = fy - end, gap = smooth(0.5, 0.44, Math.abs(fx)), on = smooth(-0.01, 0.05, d), t = tint[j * cols + i]; o.h = (0.05 * (1 - Math.max(0, d)) * on + 0.012 * t) * (0.4 + 0.6 * gap); o.s = (0.5 + 0.5 * on) * (0.72 + 0.28 * gap) * (0.76 + 0.24 * t) * (0.95 + 0.05 * n(u, v)) * (1 - 0.22 * smooth(0.72, 1, fy)); }; },
  grain(R) { const a = tiled(R, 5, 60), b = tiled(R, 12, 128), c = tiled(R, 3, 10); return (u, v, o) => { const g = 0.6 * a(u, v) + 0.4 * b(u, v); o.h = 0.008 * g; o.s = 0.72 + 0.2 * g + 0.08 * c(u, v); }; },
  planks(R, T) { const rows = 8, a = tiled(R, 5, 96), t = Float32Array.from({ length: rows }, R); return (u, v, o) => { const y = v * rows, j = Math.floor(y) % rows, e = Math.min(y - Math.floor(y), 1 - (y - Math.floor(y))) * T / rows, k = smooth(0.004, 0.022, e), g = a(u + t[j], v); o.h = 0.03 * k + 0.006 * g; o.s = (0.42 + 0.58 * k) * (0.76 + 0.14 * t[j] + 0.1 * g); }; },
  plaster(R) { const a = tiled(R, 7, 7), b = tiled(R, 30, 30), c = tiled(R, 90, 90); return (u, v, o) => { o.h = 0.014 * a(u, v) + 0.006 * b(u, v) + 0.002 * c(u, v); o.s = 0.86 + 0.08 * a(u, v) + 0.06 * b(u, v); }; },
  cloth(R) { const a = tiled(R, 6, 6), b = tiled(R, 128, 128); return (u, v, o) => { const seam = Math.min(u % 0.5, 0.5 - (u % 0.5)) * 2.4; o.h = 0.02 * a(u, v) + 0.002 * b(u, v) - 0.008 * smooth(0.03, 0, seam); o.s = (0.88 + 0.08 * a(u, v) + 0.04 * b(u, v)) * (1 - 0.18 * smooth(0.02, 0, seam)); }; },
  plain() { return (u, v, o) => { o.h = 0; o.s = 1; }; },
  rubble(R, T) { const N = 7, P = Array.from({ length: N * N }, () => [0.15 + R() * 0.7, 0.15 + R() * 0.7, R()]), n = tiled(R, 40, 40); return (u, v, o) => { const x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, t = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = P[((j + q + N) % N) * N + ((i + p + N) % N)], d = Math.hypot(i + p + c[0] - x, j + q + c[1] - y); if (d < a) { b = a; a = d; t = c[2]; } else if (d < b) b = d; } const e = (b - a) * T / N * 0.5, k = smooth(0.005, 0.09, e); o.h = 0.09 * k + 0.012 * n(u, v); o.s = (0.42 + 0.58 * smooth(0, 0.05, e)) * (0.76 + 0.24 * t) * (0.93 + 0.07 * n(u, v)); }; },
  thatch(R) { const rows = 5, a = tiled(R, 110, 8), b = tiled(R, 44, 5); return (u, v, o) => { const y = v * rows, f = y - Math.floor(y) + 0.14 * (b(u, v) - 0.5), k = smooth(0, 0.1, f); o.h = 0.05 * k * (1.1 - f) + 0.014 * a(u, v); o.s = (0.6 + 0.4 * k) * (0.72 + 0.28 * a(u, v)) * (1 - 0.15 * smooth(0.8, 1.1, f)); }; },
};

const FLAT = ['plain', 'plaster', 'cloth', 'grain'];

/** The pictures as bytes: size x size x layers, RGBA. */
export function castlePixels(size = CASTLE.texture.size, layers = CASTLE.layers) {
  const n = size, out = new Uint8Array(n * n * 4 * layers.length), H = new Float32Array(n * n), S = new Float32Array(n * n), o = { h: 0, s: 1 };
  const metres = (l) => Object.values(CASTLE.slots).find((s) => s.layer === l)?.tile ?? 2, byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  layers.forEach((name, l) => {
    const T = metres(name), f = PAINT[name](random(97 + l * 31), T), px = T / n; let hi = 1e-6;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { f((i + 0.5) / n, (j + 0.5) / n, o); const q = j * n + i; H[q] = o.h; S[q] = o.s; if (o.h > hi) hi = o.h; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, dx = (H[j * n + ((i + 1) % n)] - H[j * n + ((i + n - 1) % n)]) / (2 * px), dy = (H[((j + 1) % n) * n + i] - H[((j + n - 1) % n) * n + i]) / (2 * px), k = 1 / Math.hypot(dx, dy, 1), a = (l * n * n + q) * 4;
      out[a] = byte(S[q] * 255); out[a + 1] = byte(128 - dx * k * 127); out[a + 2] = byte(128 - dy * k * 127); out[a + 3] = byte(255 * (0.55 + 0.45 * smooth(0, 0.7, H[q] / hi)));
      if (FLAT.includes(name)) out[a + 3] = 255; // soft surfaces have no joints to sit in
    }
  });
  return out;
}
/** The texture array, once per game. */
export function castleTexture(THREE, size = CASTLE.texture.size) {
  const t = new THREE.DataArrayTexture(castlePixels(size), size, size, CASTLE.layers.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = CASTLE.texture.anisotropy; t.needsUpdate = true; return t;
}
/** The one castle material for a side. Every side shares the shader; only the colours differ. */
export function castleMaterial(THREE, tex, team = CASTLE.team, o = {}) {
  const names = Object.keys(CASTLE.slots), N = names.length, m = new THREE.MeshStandardMaterial({ metalness: 0.02, roughness: 1, ...o });
  const tones = names.map(() => new THREE.Vector3()), info = names.map((k) => new THREE.Vector2(CASTLE.layers.indexOf(CASTLE.slots[k].layer), CASTLE.slots[k].rough));
  const setTeam = (c) => { const T = castleTones(c); names.forEach((k, i) => tones[i].fromArray(T[k])); m.userData.team = c; }; setTeam(team); m.userData.setTeam = setTeam; const time = m.userData.time = { value: 0 }, W = CASTLE.wave, banner = names.indexOf('banner');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { castleTime: time, castleTex: { value: tex }, castleTone: { value: tones }, castleInfo: { value: info }, castleBump: { value: CASTLE.texture.bump }, castleLift: { value: CASTLE.texture.lift } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 paint; uniform float castleTime; uniform vec3 castleTone[${N}]; uniform vec2 castleInfo[${N}]; varying vec3 vCastle; varying vec2 vCastleUv; flat varying vec2 vCastleInfo;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nint castleSlot = int(paint.w * 255.0 + 0.5); vCastle = castleTone[castleSlot] * paint.rgb; vCastleInfo = castleInfo[castleSlot]; vCastleUv = uv;\nif (castleSlot == ' + banner + ') { float u = uv.x * ' + CASTLE.slots.banner.tile.toFixed(2) + ', w = sin(u * ' + W.length.toFixed(2) + ' - castleTime * ' + W.speed.toFixed(2) + ' + position.x * 0.7 + position.z * 0.9) * min(1.0, u * ' + W.hold.toFixed(2) + ') * ' + W.size.toFixed(3) + '; transformed += normal * (dot(normal, vec3(0.31, 0.12, 0.94)) < 0.0 ? -w : w); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray castleTex; uniform float castleBump, castleLift; varying vec3 vCastle; varying vec2 vCastleUv; flat varying vec2 vCastleInfo;')
      .replace('#include <map_fragment>', 'vec4 castlePx = texture(castleTex, vec3(vCastleUv, vCastleInfo.x)); diffuseColor.rgb *= vCastle * castlePx.r * castlePx.a * castleLift;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCastleInfo.y;')
      .replace('#include <normal_fragment_maps>', `{ vec3 e = -vViewPosition, a0 = dFdx(e), a1 = dFdy(e); vec2 b0 = dFdx(vCastleUv), b1 = dFdy(vCastleUv); vec3 c1 = cross(a1, normal), c0 = cross(normal, a0), t = c1 * b0.x + c0 * b1.x, b = c1 * b0.y + c0 * b1.y; float d = max(dot(t, t), dot(b, b)), k = d == 0.0 ? 0.0 : inversesqrt(d); vec2 g = (castlePx.gb * 255.0 - 128.0) / 127.0 * castleBump; normal = normalize(t * (g.x * k * faceDirection) + b * (g.y * k * faceDirection) + normal * sqrt(max(0.05, 1.0 - dot(g, g)))); }`);
  };
  m.customProgramCacheKey = () => 'castle_2'; return m;
}
