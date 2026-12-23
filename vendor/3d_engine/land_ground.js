// The ground material for src/land.js and the three small textures it reads, all drawn in code:
//   shape  (n x n, half float) normal x, normal z, occlusion, rim (how much the point stands proud of its neighbours)
//   kind   (n x n, bytes)      painted sand, path, rock
//   detail (256, bytes)        tiling noise: broad, clumps, grain, rock cracks
// One MeshStandardMaterial, patched, so fog, shadows and tone mapping keep working.
//   const tex = groundTextures(n, seed, config); bakeGround(tex, grid, config, 0, 0, n - 1, n - 1); groundMaterial(tex, grid, config);
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Tiling noise: value noise at a few periods for r, g, b and cell borders (cracks) for a. */
function detailData(size, seed) {
  const rnd = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + (s + seed) * 74.7) * 43758.5453; return v - Math.floor(v); };
  const value = (u, v, p, s) => {
    const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
    const r = (di, dj) => rnd((i + di) % p, (j + dj) % p, s);
    return (r(0, 0) * (1 - a) + r(1, 0) * a) * (1 - b) + (r(0, 1) * (1 - a) + r(1, 1) * a) * b;
  };
  const fbm = (u, v, p, s) => (value(u, v, p, s) * 4 + value(u, v, p * 2, s + 1) * 2 + value(u, v, p * 4, s + 2)) / 7;
  const cracks = (u, v, p) => {
    const x = (u + (value(u, v, 8, 40) - 0.5) * 0.09) * p, y = (v + (value(u, v, 8, 41) - 0.5) * 0.09) * p, i = Math.floor(x), j = Math.floor(y); let f1 = 9, f2 = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = (i + di + p) % p, b = (j + dj + p) % p, d = Math.hypot(i + di + rnd(a, b, 50) - x, j + dj + rnd(a, b, 51) - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return clamp((f2 - f1) * 3.2, 0, 1);
  };
  const data = new Uint8Array(size * size * 4), stretch = (v) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1) * 255;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, o = (j * size + i) * 4;
    data[o] = stretch(fbm(u, v, 4, 1)); data[o + 1] = stretch(fbm(u, v, 12, 11)); data[o + 2] = stretch(fbm(u, v, 48, 21)); data[o + 3] = cracks(u, v, 7) * 255;
  }
  return data;
}

const dataTexture = (data, size, type, aniso) => {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, type);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
};

export function groundTextures(n, seed, C) {
  const detail = dataTexture(detailData(256, seed), 256, THREE.UnsignedByteType, C.anisotropy); detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  return { shape: dataTexture(new Uint16Array(n * n * 4), n, THREE.HalfFloatType, C.anisotropy), kind: dataTexture(new Uint8Array(n * n * 4), n, THREE.UnsignedByteType, C.anisotropy), detail };
}

const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** Normals, occlusion and rims for the grid points i0..i1, j0..j1. Only those rows are rewritten. */
export function bakeGround(tex, grid, C, i0, j0, i1, j1) {
  const { n, cell, h } = grid, out = tex.shape.image.data, half = THREE.DataUtils.toHalfFloat;
  const H = (i, j) => h[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)];
  const reach = [1, 2, 3, 5, 8, C.aoReach];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const y = h[j * n + i], nx = H(i - 1, j) - H(i + 1, j), ny = 2 * cell, nz = H(i, j - 1) - H(i, j + 1), l = Math.hypot(nx, ny, nz);
    let occ = 0, around = 0;
    for (const [dx, dz] of DIRS) {
      // the highest horizon in this direction; far things count for less, so the shade is soft and wide
      const len = Math.hypot(dx, dz) * cell; let worst = 0;
      for (const r of reach) { const rise = (H(i + dx * r, j + dz * r) - y) / (r * len), v = (rise / Math.hypot(1, rise)) * (1 - 0.5 * r / C.aoReach); if (v > worst) worst = v; }
      occ += worst; around += H(i + dx * 2, j + dz * 2);
    }
    const o = (j * n + i) * 4;
    out[o] = half(nx / l); out[o + 1] = half(nz / l); out[o + 2] = half(clamp(1 - C.aoStrength * occ / DIRS.length, 0.25, 1)); out[o + 3] = half(clamp((y - around / DIRS.length) / 1.6, -1, 1));
  }
  tex.shape.needsUpdate = true;
}

export function bakeKinds(tex, grid, { sand, path, rock }, i0, j0, i1, j1) {
  const { n } = grid, out = tex.kind.image.data;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * n + i;
    out[k * 4] = sand ? clamp(sand[k], 0, 1) * 255 : 0; out[k * 4 + 1] = path ? clamp(path[k], 0, 1) * 255 : 0; out[k * 4 + 2] = rock ? clamp(rock[k], 0, 1) * 255 : 0; out[k * 4 + 3] = 255;
  }
  tex.kind.needsUpdate = true;
}

const HEAD = /* glsl */`
uniform sampler2D uShape, uKind, uDetail;
uniform vec3 uGrid;            // half size, cell, points per side
uniform vec3 uLevels;          // water level, high-grass from, high-grass to
uniform vec3 uLow, uGrass, uHigh, uSand, uPath, uRock;
varying vec3 vLand;
vec3 landNormal; float landBump;
// 1 where the amount beats the noise: borders break up into tongues and patches
float landMask(float amount, float noise) { return smoothstep(0.42, 0.58, amount + (noise - 0.5) * 0.75 * smoothstep(0.0, 0.2, amount) * smoothstep(1.0, 0.8, amount)); }
`;

const COLOUR = /* glsl */`
{
  vec2 p = vLand.xz, rp = mat2(0.8, -0.6, 0.6, 0.8) * p;
  vec2 guv = ((p + uGrid.x) / uGrid.y + 0.5) / uGrid.z;
  vec4 shape = texture2D(uShape, guv), kind = texture2D(uKind, guv);
  vec3 N = vec3(shape.x, sqrt(max(0.0, 1.0 - shape.x * shape.x - shape.y * shape.y)), shape.y);
  float ao = shape.z, rim = shape.w, slope = 1.0 - N.y, dist = length(vViewPosition), close = 1.0 - smoothstep(30.0, 130.0, dist);
  vec4 broad = texture2D(uDetail, rp / 173.0), mid = texture2D(uDetail, p / 41.0 + 0.37), fine = texture2D(uDetail, rp / 9.0 + 0.71), tiny = texture2D(uDetail, p / 2.7);
  float grain = (fine.b - 0.5) + (tiny.b - 0.5) * close;

  // grass: slow drift between the low and middle greens, the high tone up top, then tufts
  vec3 col = mix(uLow, uGrass, smoothstep(0.22, 0.7, broad.r + (mid.g - 0.5) * 0.35));
  col = mix(col, uHigh, max(smoothstep(uLevels.y, uLevels.z, vLand.y + (mid.r - 0.5) * 6.0), 0.55 * smoothstep(0.62, 0.9, mid.r)));
  col = mix(col, col * vec3(1.09, 1.02, 0.86), smoothstep(0.55, 0.85, broad.g) * 0.7);
  col *= 1.0 + (mid.g - 0.5) * 0.16 + (fine.g - 0.5) * 0.14 + grain * 0.14;
  landBump = (fine.g - 0.5) * 0.14 + (tiny.g - 0.5) * 0.06 * close;

  float edge = mid.g * 0.55 + fine.g * 0.45;
  float sandW = landMask(max(kind.r, 1.0 - smoothstep(uLevels.x + 0.2, uLevels.x + 1.5, vLand.y)), edge);
  float pathW = landMask(kind.g, edge);
  float creep = max(rim, 0.0) * 0.1;
  float steep = slope + (mid.g - 0.5) * 0.11 + (fine.r - 0.5) * 0.09 - creep;
  float rockW = max(smoothstep(0.15, 0.2, steep) * (1.0 - 0.8 * sandW * step(slope, 0.3)), landMask(kind.b, edge));

  vec3 sandCol = uSand * (1.0 + (mid.r - 0.5) * 0.14 + grain * 0.09 + max(rim, 0.0) * 0.16);
  vec3 pathCol = uPath * (1.0 + (mid.g - 0.5) * 0.2 + grain * 0.2);
  col = mix(col, pathCol, pathW);
  col = mix(col, sandCol, sandW);
  // wind ripples on the sand, faded out before they could shimmer
  float phase = dot(p, vec2(0.8, 0.6)) * 4.6 + mid.r * 11.0 + fine.r * 2.5;
  float ripple = sin(phase) * sandW * (1.0 - smoothstep(0.7, 2.0, fwidth(phase))) * smoothstep(uLevels.x + 0.4, uLevels.x + 1.8, vLand.y);
  landBump = mix(landBump, ripple * 0.09, sandW);
  col *= 1.0 + ripple * 0.05;

  // cliffs: rock sampled from the side, in layers with ledges and upright cracks
  if (rockW > 0.001) {
    float side = smoothstep(-0.25, 0.25, abs(N.x) - abs(N.z));
    vec2 ux = vec2(p.y, vLand.y), uz = vec2(p.x, vLand.y);
    vec4 big = mix(texture2D(uDetail, uz / vec2(37.0, 53.0)), texture2D(uDetail, ux / vec2(37.0, 53.0)), side);
    vec4 small = mix(texture2D(uDetail, uz / vec2(11.0, 8.0)), texture2D(uDetail, ux / vec2(11.0, 8.0)), side);
    float cr = mix(texture2D(uDetail, uz / vec2(13.0, 27.0)).a, texture2D(uDetail, ux / vec2(13.0, 27.0)).a, side);
    float cr2 = mix(texture2D(uDetail, uz / vec2(5.0, 7.0) + 0.5).a, texture2D(uDetail, ux / vec2(5.0, 7.0) + 0.5).a, side);
    float yy = vLand.y / 2.6 + (big.r - 0.5) * 1.5 + (small.g - 0.5) * 0.45, layer = floor(yy), f = yy - layer;
    float tone = fract(sin(layer * 91.7) * 4375.85), soft = clamp(fwidth(yy) * 1.5, 0.04, 0.5);
    float under = 1.0 - smoothstep(0.0, 0.1 + soft, f), lip = smoothstep(0.72 - soft, 0.92, f) * (1.0 - smoothstep(1.0 - soft, 1.0, f));
    float crack = (1.0 - smoothstep(0.0, 0.3, cr)) * smoothstep(0.3, 0.6, small.r + 0.1) + (1.0 - smoothstep(0.0, 0.22, cr2)) * 0.4 * close;
    vec3 stone = uRock * (0.82 + tone * 0.34 + (big.g - 0.5) * 0.35 + (small.b - 0.5) * 0.22);
    stone = mix(stone, stone * vec3(1.12, 1.0, 0.84), step(0.62, fract(tone * 7.3)) * 0.8);
    stone *= 1.0 - under * 0.34 - crack * 0.42;
    stone *= 1.0 + lip * 0.16 + max(rim, 0.0) * 0.28;
    col = mix(col, stone, rockW);
    float rockH = smoothstep(0.0, 0.3, f) * 0.45 + f * 0.25 - crack * 0.3 + small.g * 0.35 + small.b * 0.08;
    landBump = mix(landBump, rockH, rockW);
    ao *= 1.0 - 0.12 * rockW * (1.0 - smoothstep(-0.5, 0.1, rim));
  }
  // wet and dim under the water
  col *= mix(1.0, 0.72, 1.0 - smoothstep(uLevels.x - 1.6, uLevels.x + 0.15, vLand.y));
  diffuseColor.rgb = col * ao;
  landNormal = N;
}
`;

const NORMAL = /* glsl */`
{
  normal = normalize((viewMatrix * vec4(landNormal, 0.0)).xyz);
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(landBump) * r1 + dFdy(landBump) * r2));
}
`;

export function groundMaterial(tex, grid, C) {
  const m = new THREE.MeshStandardMaterial({ roughness: C.roughness, metalness: 0, envMapIntensity: C.envMap });
  m.name = 'land_ground';
  const col = (c) => ({ value: new THREE.Color(c) });
  const uniforms = {
    uShape: { value: tex.shape }, uKind: { value: tex.kind }, uDetail: { value: tex.detail },
    uGrid: { value: new THREE.Vector3(grid.size / 2, grid.cell, grid.n) }, uLevels: { value: new THREE.Vector3(C.waterLevel, C.highFrom, C.highTo) },
    uLow: col(C.colors.low), uGrass: col(C.colors.grass), uHigh: col(C.colors.high), uSand: col(C.colors.sand), uPath: col(C.colors.path), uRock: col(C.colors.rock),
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', NORMAL);
  };
  m.customProgramCacheKey = () => 'land_ground';
  return m;
}
