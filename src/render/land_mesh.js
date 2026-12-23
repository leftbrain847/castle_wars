// The ground as plain typed arrays (no three.js, so node can test it): pieces of the map grid at two levels of
// detail with skirts, and a water sheet over the wet cells only.

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** '#rrggbb' as linear [r, g, b], which is what vertex colours are read as. */
export const hexLinear = (hex) => [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));

const hash = (i, j) => { let t = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
/** Smooth value noise 0..1. */
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

export const gridSize = (map) => Math.round(map.size / map.cell) + 1;
export const waterLevelOf = (map, look) => map.water?.level ?? map.waterLevel ?? look.waterLevel;

/** Smooth normals from the WHOLE grid, so neighbouring pieces agree on their shared edge. Pass `out` and a range to redo part. */
export function gridNormals(map, out, i0 = 0, j0 = 0, i1 = Infinity, j1 = Infinity) {
  const n = gridSize(map), h = map.h;
  out ||= new Float32Array(n * n * 3);
  for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(n - 1, j + 1);
    const x = -(h[j * n + b] - h[j * n + a]) / ((b - a) * map.cell), z = -(h[d * n + i] - h[c * n + i]) / ((d - c) * map.cell);
    const l = Math.hypot(x, 1, z), k = (j * n + i) * 3;
    out[k] = x / l; out[k + 1] = 1 / l; out[k + 2] = z / l;
  }
  return out;
}

/** The grid cut into squares of `chunk` cells: [{ i0, j0, i1, j1 }] in grid points, edges shared. */
export function chunkRanges(n, chunk) {
  const out = [];
  for (let j0 = 0; j0 < n - 1; j0 += chunk) for (let i0 = 0; i0 < n - 1; i0 += chunk) out.push({ i0, j0, i1: Math.min(n - 1, i0 + chunk), j1: Math.min(n - 1, j0 + chunk) });
  return out;
}

const KINDS = ['grass', 'high', 'sand', 'rock', 'shore', 'bed', 'wood'];
const palettes = new WeakMap();
const paletteOf = (look) => {
  let p = palettes.get(look);
  if (!p) palettes.set(look, (p = KINDS.map((k) => hexLinear(look.colors[k]))));
  return p;
};

/** The colour of one grid point: kinds averaged with their neighbours, rock where steep, soft patches and speckle. */
export function pointColor(map, normals, i, j, look, out, at = 0) {
  const n = gridSize(map), pal = paletteOf(look), x = i * map.cell, z = j * map.cell;
  // the sample point wanders a little, so borders between kinds are not straight grid lines
  const wi = Math.round(i + (noise(x / 9, z / 9) - 0.5) * 4), wj = Math.round(j + (noise(x / 9 + 31, z / 9 + 17) - 0.5) * 4);
  let r = 0, g = 0, b = 0, sum = 0;
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    const a = Math.max(0, Math.min(n - 1, wi + di)), c = Math.max(0, Math.min(n - 1, wj + dj));
    const w = (3 - Math.abs(di)) * (3 - Math.abs(dj)), col = pal[map.kinds[c * n + a]] || pal[0];
    r += col[0] * w; g += col[1] * w; b += col[2] * w; sum += w;
  }
  r /= sum; g /= sum; b /= sum;
  const k = (j * n + i) * 3, slope = Math.hypot(normals[k], normals[k + 2]) / normals[k + 1];
  const rock = smooth(look.rockSlope[0], look.rockSlope[1], slope), R = pal[3];
  const band = 1 + (noise(map.h[j * n + i] * 0.9, (x + z) / 34) - 0.5) * 0.45; // strata, so a cliff is not one smooth smear
  r += (R[0] * band - r) * rock; g += (R[1] * band - g) * rock; b += (R[2] * band - b) * rock;
  const patch = (noise(x / 26, z / 26) - 0.5) * 2, fine = (noise(x / 3.1 + 5, z / 3.1 + 9) - 0.5) * 2;
  const light = 1 + patch * look.mottle * 1.6 + fine * look.speckle * 0.7;
  const warm = (noise(x / 47 + 3, z / 47 + 11) - 0.5) * look.mottle; // some patches drier, some greener
  out[at] = Math.min(1, r * light * (1 + warm)); out[at + 1] = Math.min(1, g * light); out[at + 2] = Math.min(1, b * light * (1 - warm));
  return out;
}

const steps = (a, b, step) => { const out = []; for (let v = a; v < b; v += step) out.push(v); out.push(b); return out; };

/** One piece at one level: every `step`th grid point, with a skirt round the edge to hide cracks between levels. */
export function buildChunk(map, normals, range, step, look) {
  const n = gridSize(map), xs = steps(range.i0, range.i1, step), zs = steps(range.j0, range.j1, step), w = xs.length, d = zs.length;
  const rim = []; // the edge, clockwise seen from above, so the skirt faces outwards
  for (let i = 0; i < w - 1; i++) rim.push(i);
  for (let j = 0; j < d - 1; j++) rim.push(j * w + w - 1);
  for (let i = w - 1; i > 0; i--) rim.push((d - 1) * w + i);
  for (let j = d - 1; j > 0; j--) rim.push(j * w);
  const count = w * d + rim.length;
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
  const index = new (count > 65535 ? Uint32Array : Uint16Array)((w - 1) * (d - 1) * 6 + rim.length * 6);
  let lo = Infinity, hi = -Infinity, v = 0, t = 0;
  for (let b = 0; b < d; b++) for (let a = 0; a < w; a++, v += 3) {
    const i = xs[a], j = zs[b], k = j * n + i, y = map.h[k];
    position[v] = i * map.cell - map.size / 2; position[v + 1] = y; position[v + 2] = j * map.cell - map.size / 2;
    normal[v] = normals[k * 3]; normal[v + 1] = normals[k * 3 + 1]; normal[v + 2] = normals[k * 3 + 2];
    pointColor(map, normals, i, j, look, color, v);
    if (y < lo) lo = y; if (y > hi) hi = y;
  }
  for (let b = 0; b < d - 1; b++) for (let a = 0; a < w - 1; a++) {
    const p = b * w + a;
    index[t++] = p; index[t++] = p + w; index[t++] = p + 1; index[t++] = p + 1; index[t++] = p + w; index[t++] = p + w + 1;
  }
  for (let r = 0; r < rim.length; r++, v += 3) {
    const s = rim[r] * 3;
    for (let c = 0; c < 3; c++) { position[v + c] = position[s + c]; normal[v + c] = normal[s + c]; color[v + c] = color[s + c]; }
    position[v + 1] -= look.skirt;
    const a = rim[r], b = rim[(r + 1) % rim.length], a2 = w * d + r, b2 = w * d + ((r + 1) % rim.length);
    index[t++] = a; index[t++] = b; index[t++] = a2; index[t++] = b; index[t++] = b2; index[t++] = a2;
  }
  return {
    position, normal, color, index, top: (w - 1) * (d - 1) * 6,
    min: [range.i0 * map.cell - map.size / 2, lo - look.skirt, range.j0 * map.cell - map.size / 2],
    max: [range.i1 * map.cell - map.size / 2, hi, range.j1 * map.cell - map.size / 2],
  };
}

/** Water over wet cells only. Colour is RGBA: clear at the shore, darker and more solid where deep. */
export function buildWater(map, look) {
  const n = gridSize(map), W = look.water3, level = waterLevelOf(map, look), base = hexLinear(look.water);
  const marks = steps(0, n - 1, W.step), m = marks.length, seen = new Int32Array(m * m).fill(-1);
  const position = [], color = [], uv = [], index = [];
  const vert = (a, b) => {
    const s = b * m + a;
    if (seen[s] >= 0) return seen[s];
    const i = marks[a], j = marks[b], x = i * map.cell - map.size / 2, z = j * map.cell - map.size / 2, depth = level - map.h[j * n + i];
    const deep = smooth(0, W.deep, depth), light = 1.6 - 0.6 * deep;
    position.push(x, level, z); uv.push(x / W.tile, z / W.tile);
    color.push(base[0] * light, base[1] * light, base[2] * light, smooth(-0.15, W.fade, depth) * look.waterOpacity);
    return (seen[s] = position.length / 3 - 1);
  };
  for (let b = 0; b < m - 1; b++) for (let a = 0; a < m - 1; a++) {
    let wet = false; // any fine point inside counts, so a narrow ditch is not stepped over
    for (let j = marks[b]; j <= marks[b + 1] && !wet; j++) for (let i = marks[a]; i <= marks[a + 1]; i++) if (map.h[j * n + i] < level) { wet = true; break; }
    if (!wet) continue;
    const p = vert(a, b), q = vert(a, b + 1), r = vert(a + 1, b), s = vert(a + 1, b + 1);
    index.push(p, q, r, r, q, s);
  }
  return { position: new Float32Array(position), color: new Float32Array(color), uv: new Float32Array(uv), index: new Uint32Array(index) };
}
