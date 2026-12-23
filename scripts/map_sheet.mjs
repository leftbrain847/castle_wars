// A sheet of maps seen from above, to judge the ground at a glance.
//   node scripts/map_sheet.mjs out.png [first seed] [columns] [rows]
// Red dots: castle sites. White dot: the best spot for a first castle.
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { makeMap, castleSites, siteReport } from '../src/map/index.js';
import { KIND } from '../src/config/map.js';

const LOOK = {
  thumb: 321, gap: 8, back: [18, 22, 27],
  kinds: {
    [KIND.grass]: [134, 143, 94], [KIND.high]: [160, 160, 118], [KIND.sand]: [206, 178, 122], [KIND.rock]: [128, 116, 104],
    [KIND.shore]: [198, 176, 128], [KIND.bed]: [58, 118, 142], [KIND.wood]: [110, 126, 82],
  },
  tree: [52, 74, 44], site: [216, 67, 47], best: [255, 255, 255],
  sun: 0.16, dot: 4,
};

/** One map as RGB bytes, `thumb` pixels a side. */
export function picture(map, look = LOOK) {
  const { n, h, kinds, size } = map, side = look.thumb;
  const out = new Uint8Array(side * side * 3);
  const put = (x, z, r, color) => {
    const cx = ((x + size / 2) / size) * (side - 1), cz = ((z + size / 2) / size) * (side - 1);
    for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(side - 1, cz + r); j++) {
      for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(side - 1, cx + r); i++) {
        if (Math.hypot(i - cx, j - cz) <= r) out.set(color, (j * side + i) * 3);
      }
    }
  };
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      const a = Math.round((i / (side - 1)) * (n - 1)), b = Math.round((j / (side - 1)) * (n - 1)), k = b * n + a;
      const slope = h[b * n + Math.min(n - 1, a + 1)] - h[b * n + Math.max(0, a - 1)] + h[Math.min(n - 1, b + 1) * n + a] - h[Math.max(0, b - 1) * n + a];
      const light = map.water.mask[k] ? 1 : Math.max(0.35, Math.min(1.35, 1 + slope * look.sun));
      out.set(look.kinds[kinds[k]].map((v) => Math.min(255, v * light)), (j * side + i) * 3);
    }
  }
  const { trees } = map.forest;
  for (let t = 0; t < trees.n; t++) put(trees.x[t], trees.z[t], 1.1, look.tree);
  let best = null;
  for (const s of castleSites(map)) {
    put(s.x, s.z, look.dot, look.site);
    const { ok, score } = siteReport(map, s.x, s.z);
    if (ok && score > (best?.score ?? -1)) best = { ...s, score };
  }
  if (best) put(best.x, best.z, look.dot, look.best);
  return out;
}

/** RGB bytes to a PNG file's bytes. */
export function png(rgb, width, height) {
  const rows = Buffer.alloc(height * (width * 3 + 1));
  for (let j = 0; j < height; j++) Buffer.from(rgb.buffer, rgb.byteOffset + j * width * 3, width * 3).copy(rows, j * (width * 3 + 1) + 1);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

export function sheet(first, columns, rows, look = LOOK) {
  const { thumb, gap } = look;
  const width = columns * (thumb + gap) + gap, height = rows * (thumb + gap) + gap;
  const out = new Uint8Array(width * height * 3);
  for (let p = 0; p < out.length; p += 3) out.set(look.back, p);
  for (let s = 0; s < columns * rows; s++) {
    const one = picture(makeMap(first + s), look);
    const x = gap + (s % columns) * (thumb + gap), y = gap + Math.floor(s / columns) * (thumb + gap);
    for (let j = 0; j < thumb; j++) out.set(one.subarray(j * thumb * 3, (j + 1) * thumb * 3), ((y + j) * width + x) * 3);
  }
  return png(out, width, height);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [out, first = 1, columns = 4, rows = 5] = process.argv.slice(2);
  if (!out) { console.error('usage: node scripts/map_sheet.mjs out.png [first seed] [columns] [rows]'); process.exit(1); }
  writeFileSync(out, sheet(+first, +columns, +rows));
  console.log(`${out}: seeds ${first} to ${+first + columns * rows - 1}, left to right`);
}
