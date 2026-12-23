// Castles and camps on screen. Each castle is a few merged meshes (one per shared material), rebuilt only when
// its signature changes. Muted team tones for buildings, bright team colour for flags.
import * as THREE from 'three';
import { CASTLE_LOOK, TEAM, PLASTIC, teamColor } from '../config/render.js';
import { planCastle, castleSignature } from './castle_plan.js';

const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- pictures made in code: light greys that the vertex colour tints
function picture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size, rng(size));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
const bricks = () => picture(256, (x, n, R) => {
  x.fillStyle = grey(196); x.fillRect(0, 0, n, n);
  const rows = 8, h = n / rows;
  for (let j = 0; j < rows; j++) {
    const widths = []; let sum = 0;
    while (sum < n) { const w = 40 + R() * 30; widths.push(w); sum += w; }
    let u = (j % 2) * 24;
    for (const w0 of widths) { // stretched to fill the row exactly, so it tiles
      const w = (w0 * n) / sum; x.fillStyle = grey(232 + R() * 23);
      for (const du of [0, -n]) x.fillRect(u + du + 1.5, j * h + 1.5, w - 3, h - 3);
      u += w;
    }
  }
});
const planks = () => picture(128, (x, n, R) => {
  x.fillStyle = grey(165); x.fillRect(0, 0, n, n);
  for (let i = 0; i < 8; i++) { x.fillStyle = grey(225 + R() * 30); x.fillRect(i * 16 + 1, 0, 14, n); }
});
const shingles = () => picture(256, (x, n, R) => {
  x.fillStyle = grey(175); x.fillRect(0, 0, n, n);
  for (let j = 0; j < 8; j++) {
    const tones = Array.from({ length: 8 }, () => 220 + R() * 35);
    for (let i = -1; i < 9; i++) { x.fillStyle = grey(tones[(i + 8) % 8]); x.beginPath(); x.roundRect(i * 32 + (j % 2) * 16 + 1, j * 32, 30, 30, [0, 0, 11, 11]); x.fill(); }
  }
});

// ---- collecting triangles
const AO = CASTLE_LOOK.ao;
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), N = new THREE.Matrix3(), V = new THREE.Vector3(), W = new THREE.Vector3();
const Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
const compose = (x, y, z, ry = 0, rx = 0, rz = 0) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);

class Batch {
  constructor() { this.parts = {}; this.frame = new THREE.Matrix4(); this.shade = 1; }
  part(mat) { return (this.parts[mat] ||= { position: [], normal: [], uv: [], color: [] }); }
  /** Add a geometry placed in the current frame. uv(i, out, p, n) gives its texture place; bend(p) may move a point first. */
  add(mat, geo, local, color, uv, bend) {
    const g = this.part(mat), p = geo.attributes.position, n = geo.attributes.normal, index = geo.index;
    L.multiplyMatrices(this.frame, local); N.getNormalMatrix(L);
    const count = index ? index.count : p.count;
    for (let k = 0; k < count; k++) {
      const i = index ? index.getX(k) : k;
      W.fromBufferAttribute(p, i);
      if (bend) bend(W);
      // shade baked in towards the ground (the height above the piece's own floor), so things sit on it
      W.applyMatrix4(local);
      const ground = mat === 'flag' ? 1 : AO.floor + (1 - AO.floor) * Math.max(0, Math.min(1, W.y / AO.height));
      W.applyMatrix4(this.frame); g.position.push(W.x, W.y, W.z);
      W.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); g.normal.push(W.x, W.y, W.z);
      if (uv) uv(i, g.uv, p, n); else g.uv.push(0, 0);
      const k2 = this.shade * ground;
      g.color.push(color.r * k2, color.g * k2, color.b * k2);
    }
    geo.dispose();
  }
  /** A box with its base at y, its texture laid in metres. `lift(x)` shears it to follow the ground. */
  box(mat, color, w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, lift) {
    const geo = new THREE.BoxGeometry(w, h, d, lift ? Math.max(1, Math.ceil(w / 2)) : 1), s = CASTLE_LOOK.brick;
    const bend = lift && ((p) => { p.y += lift(p.x + x); });
    this.add(mat, geo, compose(x, y + h / 2, z, ry, rx, rz), color, (i, uv, p, n) => {
      const flat = Math.abs(n.getY(i)) > 0.8, side = Math.abs(n.getX(i)) > Math.abs(n.getZ(i));
      uv.push((flat ? p.getX(i) : side ? p.getZ(i) : p.getX(i) + x) * s, (flat ? p.getZ(i) : p.getY(i) + y + h / 2) * s);
    }, bend);
  }
  /** A round drum or cone (top radius 0) with its base at y. */
  drum(mat, color, r0, r1, h, x = 0, y = 0, z = 0, sides = 16, open = false, rx = 0, rz = 0, ry = 0) {
    const around = Math.max(1, Math.round(2 * Math.PI * r0 * CASTLE_LOOK.brick)), tall = h * CASTLE_LOOK.brick;
    const geo = new THREE.CylinderGeometry(r1, r0, h, sides, 1, open), src = geo.attributes.uv;
    this.add(mat, geo, compose(x, y + h / 2, z, ry, rx, rz), color, (i, uv) => uv.push(src.getX(i) * around, src.getY(i) * tall));
  }
  /** Loose triangles (flat shaded), texture laid along the two wider axes. Points are [x, y, z]. */
  tris(mat, color, points) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    geo.computeVertexNormals();
    const s = CASTLE_LOOK.brick * 1.4;
    this.add(mat, geo, L.identity().clone(), color, (i, uv, p, n) => {
      const along = Math.abs(n.getZ(i)) > Math.abs(n.getX(i));
      uv.push((along ? p.getX(i) : p.getZ(i)) * s, Math.hypot(p.getY(i), along ? p.getZ(i) : p.getX(i)) * s);
    });
  }
}

/** A gable (ridge as long as the house) or hipped (ridge shorter) roof over a w by d plan, eaves at y. */
function roof(B, P, w, d, rise, y, hip, over = 0.4) {
  const x = w / 2 + over, z = d / 2 + over, r = hip ? Math.max(0.2, w / 2 - d / 2) : x, t = y + rise, e = y - 0.12;
  const a = [-x, e, z], b = [x, e, z], c = [x, e, -z], f = [-x, e, -z], g = [-r, t, 0], h = [r, t, 0];
  B.tris('roof', P.roof, [a, b, h, a, h, g, c, f, g, c, g, h]);
  if (hip) B.tris('roof', P.roof, [b, c, h, f, a, g]);
  else B.tris('plain', P.plaster, [[w / 2, y, d / 2], [w / 2, y, -d / 2], [w / 2, t - 0.25, 0], [-w / 2, y, -d / 2], [-w / 2, y, d / 2], [-w / 2, t - 0.25, 0]]);
  B.box('wood', P.wood, 2 * r + 0.1, 0.16, 0.22, 0, t - 0.08, 0);
}

function flag(B, P, x, y, z, h, s = 1) {
  B.drum('wood', P.wood, 0.07 * s, 0.05 * s, h, x, y, z, 5);
  const geo = new THREE.PlaneGeometry(2.2 * s, 1.2 * s, 8, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + 1.1 * s) / (2.2 * s);
    p.setXYZ(i, p.getX(i), p.getY(i) * (1 - 0.35 * u) - 0.14 * u * s, Math.sin(u * 6) * 0.22 * s * u);
  }
  geo.computeVertexNormals();
  B.add('flag', geo, compose(x + 1.1 * s, y + h - 0.62 * s, z), P.flag);
}

const slit = (B, P, r, y, a, w = 0.22, h = 1.2) => B.box('plain', P.hole, w, h, 0.14, Math.sin(a) * r, y, Math.cos(a) * r, a);
const merlonRing = (B, P, r, n, w, h, y) => {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; B.box('stone', P.stone, w, h, 0.4, Math.sin(a) * r, y, Math.cos(a) * r, a); }
};
// a heap where something fell: the same heap every time for the same spot
function rubble(B, color, mat, len, depth, lift, seed, long) {
  const R = rng(seed), n = Math.max(5, Math.round(len * 1.6));
  for (let i = 0; i < n; i++) {
    const x = (R() - 0.5) * len, z = (R() - 0.5) * depth * 2.4, s = 0.45 + R() * 0.85;
    B.box(mat, color, long ? s * 0.4 : s, long ? s * 0.4 : s * 0.7, long ? s * 2.4 : s * 0.9, x, lift(x) - 0.2 + R() * 0.45, z, R() * 3, (R() - 0.5) * 0.7, (R() - 0.5) * 0.7);
  }
}

/** A round stone tower from `low` (under ground) with its parapet at height h. */
function stoneTower(B, P, r, h, low, broken) {
  B.drum('stone', P.dark, r * 1.18, r * 1.03, -low + 1, 0, low, 0, 18, true);
  if (broken) { // the top has come down: a jagged ring round a dark hollow, and what fell
    const top = h * 0.68;
    B.drum('stone', P.stone, r, r * 0.96, top, 0, 0, 0, 18, true);
    B.drum('plain', P.hole, r * 0.9, r * 0.9, 0.05, 0, top - 0.5, 0, 18);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, s = ((i * 7) % 6) * 0.34; B.box('stone', P.stone, r * 0.6, s + 0.2, 0.45, Math.sin(a) * r * 0.82, top - 0.1, Math.cos(a) * r * 0.82, a); }
    for (let i = 0; i < 3; i++) slit(B, P, r * 0.98, top * 0.5, i * 2.1 + 0.3);
    rubble(B, P.dark, 'stone', r * 2.6, r, () => 0, Math.round(r * 100 + h * 7), false);
    return;
  }
  B.drum('stone', P.stone, r, r * 0.95, h, 0, 0, 0, 18, true);
  B.drum('stone', P.dark, r * 0.97, r * 1.19, 0.8, 0, h - 0.8, 0, 18, true);
  B.drum('stone', P.stone, r * 1.19, r * 1.19, 0.75, 0, h, 0, 18);
  merlonRing(B, P, r * 1.1, 10, r * 0.38, 0.75, h + 0.75);
  for (let i = 0; i < 4; i++) slit(B, P, r * 0.98, h * 0.4 + (i % 2) * 1.6, i * 1.57 + 0.3);
  B.drum('plain', P.plaster, r * 0.78, r * 0.78, 1.7, 0, h + 0.75, 0, 16, true);
  B.drum('roof', P.roof, r * 1.12, 0, r * 1.75, 0, h + 2.35, 0, 18, true);
  flag(B, P, 0, h + 2.2 + r * 1.7, 0, 1.9, 0.7);
}

function woodTower(B, P, r, h, low, broken) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.drum('wood', P.wood, 0.2, 0.16, h - low, sx * r * 0.7, low, sz * r * 0.7, 7);
  B.box('wood', P.wood, r * 1.9, 0.25, r * 1.9, 0, h - 1.3, 0);
  for (const s of [-1, 1]) { B.box('wood', P.wood, r * 1.9, 0.9, 0.12, 0, h - 1.05, s * r * 0.9); B.box('wood', P.wood, 0.12, 0.9, r * 1.9, s * r * 0.9, h - 1.05, 0); }
  B.box('wood', P.wood, r * 1.5, 0.12, 0.12, 0, h * 0.42, r * 0.7, 0, 0, 0.55);
  if (broken) return;
  B.drum('roof', P.roof, r * 1.45, 0, r * 1.1, 0, h + 0.7, 0, 4, true, 0, 0, Math.PI / 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.drum('wood', P.wood, 0.09, 0.09, 2, sx * r * 0.82, h - 1.1, sz * r * 0.82, 5);
  flag(B, P, 0, h + 0.7 + r, 0, 1.6, 0.65);
}

// a run of sharpened logs; a damaged run is snapped off unevenly
function logs(B, P, len, h, radius, spacing, low, lift, broken, lean) {
  const n = Math.max(1, Math.round(len / spacing));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + ((i + 0.5) * len) / n, y = lift(x), snapped = broken && (i * 5) % 7 < 4;
    const top = h * (0.92 + ((i * 7) % 5) * 0.04) * (snapped ? 0.3 + ((i * 3) % 4) * 0.1 : 1);
    B.drum('wood', P.wood, radius, radius * 0.92, top - low, x, y + low, 0, 6, snapped ? false : true, lean);
    if (!snapped) B.drum('wood', P.wood, radius * 0.92, 0, radius * 2.4, x, y + top, Math.sin(lean) * top, 6, true);
  }
}

function wallPiece(B, P, p, dims, low, lift) {
  const len = p.len + p.over, { h } = p, broken = p.state === 'broken';
  if (p.state === 'breach') {
    const seed = Math.round(p.x * 31 + p.z * 17);
    rubble(B, p.wall === 'stone' ? P.stone : P.woodDark, p.wall === 'stone' ? 'stone' : 'wood', p.len * 0.9, dims.t, lift, seed, p.wall !== 'stone');
    return;
  }
  if (p.wall === 'stone') {
    const t = dims.t, top = broken ? h * 0.72 : h;
    B.box('stone', P.stone, len, top - low, t, 0, low, 0, 0, 0, 0, lift);
    B.box('stone', P.dark, len, 1.3 - low, t + 0.55, 0, low, 0, 0, 0, 0, lift);
    if (broken) { // a jagged top and what fell off it
      for (let i = 0; i < Math.floor(len / 1.1); i++) { const x = -len / 2 + 0.6 + i * 1.1, s = ((i * 7) % 5) * 0.3; B.box('stone', P.stone, 1, s + 0.2, t, x, top + lift(x) - 0.05, 0); }
      rubble(B, P.dark, 'stone', len * 0.5, t, lift, Math.round(p.x * 13 + p.z), false);
      return;
    }
    B.box('stone', P.dark, len, 0.35, t + 0.45, 0, h - 0.35, 0, 0, 0, 0, lift);
    const n = Math.floor(p.len / 1.6);
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.6; B.box('stone', P.stone, 0.9, 0.9, 0.45, x, h + lift(x), t / 2); }
    const slits = Math.floor(p.len / 3.6);
    for (let i = 0; i < slits; i++) { const x = (i - (slits - 1) / 2) * 3.6; B.box('plain', P.hole, 0.2, 1.1, 0.1, x, h * 0.5 + lift(x), t / 2 + 0.02); }
  } else if (p.wall === 'palisade') {
    logs(B, P, len, h, 0.3, 0.6, low, lift, broken, 0);
    B.box('wood', P.woodDark, len, 0.24, 0.2, 0, h * 0.3, -0.34, 0, 0, 0, lift);
    if (broken) return;
    B.box('wood', P.woodDark, len, 0.24, 0.2, 0, h * 0.72, -0.34, 0, 0, 0, lift);
    B.box('wood', P.wood, len, 0.14, 0.7, 0, h * 0.62, -0.72, 0, 0, 0, lift); // the walkway inside
  } else {
    logs(B, P, len, h, 0.15, 0.75, low, lift, broken, 0.2);
    B.box('wood', P.woodDark, len, 0.14, 0.14, 0, h * 0.5, -0.1, 0, 0, broken ? 0.09 : 0, lift);
  }
}

function lintel(B, P, p, dims) {
  const w = p.len;
  if (p.wall === 'stone') {
    B.box('stone', P.stone, w, 2.4, dims.t + 0.3, 0, p.h - 1.4, 0);
    if (p.state === 'whole') for (let i = -2; i <= 2; i++) B.box('stone', P.stone, 0.8, 0.85, 0.45, i * (w / 5), p.h + 1, dims.t / 2);
    for (let i = -4; i <= 4; i++) B.box('wood', P.woodDark, 0.14, 1.5, 0.14, (i * (w - 1)) / 9, p.h - 2.7, 0.3); // the raised portcullis
    B.box('wood', P.woodDark, w, 0.14, 0.14, 0, p.h - 2.2, 0.3);
    for (const s of [-1, 1]) B.box('flag', P.flag, 0.9, 1.9, 0.08, s * w * 0.22, p.h - 1.2, dims.t / 2 + 0.22);
  } else if (p.wall === 'palisade') {
    B.box('wood', P.woodDark, w + 0.6, 0.45, 0.5, 0, p.h + 0.25, 0);
    B.box('flag', P.flag, 1.1, 1.2, 0.08, 0, p.h - 0.9, 0.2);
  }
}

// ---- buildings, each standing at y = 0 with its front towards +z
const door = (B, P, w, h, x, z) => { B.box('wood', P.woodDark, w + 0.25, h + 0.15, 0.12, x, 0, z); B.box('plain', P.hole, w * 0.8, h * 0.93, 0.14, x, 0, z + 0.01); };
const windows = (B, P, y, z, xs) => { for (const x of xs) { B.box('wood', P.wood, 0.9, 0.9, 0.1, x, y, z); B.box('plain', P.hole, 0.62, 0.62, 0.12, x, y + 0.14, z + (z > 0 ? 0.01 : -0.01)); } };
function halfTimber(B, P, w, h, d) {
  B.box('plain', P.plaster, w, h, d);
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) B.box('wood', P.wood, 0.2, h, 0.12, sx * (w / 2 - 0.1), 0, sz * (d / 2 + 0.02));
  for (const sz of [-1, 1]) B.box('wood', P.wood, w, 0.2, 0.12, 0, h * 0.56, sz * (d / 2 + 0.03));
}

const MAKE = {
  house(B, P, p) {
    const { w, d, h } = p;
    halfTimber(B, P, w, h, d); door(B, P, 1, 1.9, w * 0.18, d / 2 + 0.05); windows(B, P, h * 0.3, d / 2 + 0.05, [-w * 0.28]); windows(B, P, h * 0.3, -d / 2 - 0.05, [-w * 0.2, w * 0.2]);
    roof(B, P, w, d, d * 0.62, h, false);
    B.box('stone', P.dark, 0.7, d * 0.5 + 0.8, 0.7, -w * 0.3, h, -d * 0.16);
  },
  barracks(B, P, p) {
    const { w, d, h } = p;
    B.box('stone', P.stone, w, h * 0.45, d); B.box('plain', P.plaster, w - 0.15, h * 0.55, d - 0.15, 0, h * 0.45, 0);
    door(B, P, 1.5, 2.2, 0, d / 2 + 0.02); windows(B, P, h * 0.55, d / 2, [-w * 0.34, -w * 0.19, w * 0.19, w * 0.34]);
    roof(B, P, w, d, d * 0.58, h, true);
    for (const s of [-1, 1]) B.box('flag', P.flag, 0.8, 1.5, 0.08, s * 1.45, 1, d / 2 + 0.1);
    flag(B, P, w / 2 - 0.3, h, d / 2 - 0.3, 3.6, 0.85);
  },
  range(B, P, p) {
    const { w, d, h } = p;
    B.box('wood', P.wood, w, h, 0.3, 0, 0, -d / 2);
    for (let i = 0; i < 4; i++) B.drum('wood', P.wood, 0.13, 0.13, h * 0.85, -w / 2 + 0.2 + (i * (w - 0.4)) / 3, 0, -d * 0.08, 7);
    B.box('roof', P.roof, w + 0.5, 0.18, d * 0.55, 0, h * 0.9, -d * 0.3, 0, 0.2);
    for (let i = -1; i <= 1; i++) { // straw butts
      B.drum('plain', P.straw, 0.75, 0.75, 0.35, i * w * 0.3, 0.75, d * 0.38, 16, false, Math.PI / 2);
      B.drum('flag', P.flag, 0.3, 0.3, 0.39, i * w * 0.3, 0.73, d * 0.38, 12, false, Math.PI / 2);
      B.box('wood', P.woodDark, 0.12, 1, 0.12, i * w * 0.3, 0, d * 0.38 - 0.25);
    }
  },
  stables(B, P, p) {
    const { w, d, h } = p;
    B.box('wood', P.wood, w, h, 0.35, 0, 0, -d / 2);
    for (const s of [-1, 1]) B.box('wood', P.wood, 0.35, h, d, s * (w / 2), 0, 0);
    for (let i = 0; i <= 3; i++) B.box('wood', P.woodDark, 0.22, h, 0.22, -w / 2 + (i * w) / 3, 0, d / 2);
    for (let i = 0; i < 3; i++) { const x = -w / 3 + (i * w) / 3; B.box('wood', P.woodDark, w / 3 - 0.4, 0.16, 0.14, x, 1.1, d / 2); B.box('wood', P.wood, 0.14, h * 0.6, d * 0.6, x + w / 6, 0, -d * 0.2); B.box('plain', P.straw, 1.4, 0.7, 0.9, x, 0, -d * 0.3); }
    roof(B, P, w, d, d * 0.45, h, false);
  },
  workshop(B, P, p) {
    const { w, d, h } = p;
    halfTimber(B, P, w, h, d * 0.72); door(B, P, 1.6, 2.1, -w * 0.18, d * 0.36 + 0.05); windows(B, P, h * 0.3, d * 0.36 + 0.05, [w * 0.28]);
    roof(B, P, w, d * 0.72, d * 0.36, h, true);
    B.box('stone', P.dark, 0.9, h + 2.4, 0.9, w * 0.34, 0, -d * 0.18);
    B.box('wood', P.wood, 2.2, 0.85, 1, w * 0.2, 0, d * 0.5);
    for (let i = 0; i < 3; i++) B.drum('wood', P.woodDark, 0.18, 0.18, 2.4, -w * 0.3, 0.05 + (i % 2) * 0.3, d * 0.44 + i * 0.3, 7, false, 0, Math.PI / 2);
  },
  market(B, P, p) {
    const { w, d, h } = p;
    for (const k of [-1, 1]) {
      const x = k * w * 0.26;
      B.box('wood', P.wood, w * 0.42, 0.9, d * 0.45, x, 0, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box('wood', P.woodDark, 0.12, h - (sz > 0 ? 0.35 : 0), 0.12, x + sx * w * 0.2, 0, sz * d * 0.36);
      for (let i = 0; i < 5; i++) B.box(i % 2 ? 'plain' : 'flag', i % 2 ? P.plaster : P.awning, w * 0.092, 0.08, d * 0.9, x + (i - 2) * w * 0.092, h - 0.24, 0, 0, 0.22);
      for (let i = 0; i < 4; i++) B.drum('plain', i % 2 ? P.straw : P.hide, 0.28, 0.16, 0.3, x + (i - 1.5) * 0.55, 0.9, 0.2, 8);
    }
  },
  well(B, P, p) {
    B.drum('stone', P.stone, p.r, p.r, p.h, 0, 0, 0, 16, true); B.drum('stone', P.dark, p.r * 1.1, p.r * 1.1, 0.14, 0, p.h, 0, 16);
    B.drum('plain', P.hole, p.r * 0.8, p.r * 0.8, 0.02, 0, p.h + 0.15, 0, 16);
    for (const s of [-1, 1]) B.box('wood', P.wood, 0.14, 2.1, 0.14, s * p.r * 0.95, 0.4, 0);
    roof(B, P, p.r * 1.8, p.r * 1.5, 0.7, 2.5, false, 0.2);
  },
  granary(B, P, p) {
    const { r, h } = p;
    for (let i = 0; i < 6; i++) B.drum('stone', P.dark, 0.26, 0.2, 0.7, Math.sin(i * 1.047) * r * 0.75, 0, Math.cos(i * 1.047) * r * 0.75, 8);
    B.drum('wood', P.wood, r * 0.95, r, h, 0, 0.65, 0, 18);
    for (const y of [1.2, h * 0.62, h + 0.3]) B.drum('wood', P.woodDark, r * 1.03, r * 1.03, 0.18, 0, y, 0, 18, true);
    B.drum('roof', P.roof, r * 1.2, 0, r, 0, h + 0.6, 0, 18, true);
    door(B, P, 0.8, 1.3, 0, r + 0.02);
  },
  yurt(B, P, p) {
    const { r, h } = p;
    B.drum('plain', P.hide, r, r, h, 0, 0, 0, 24, true);
    const dome = new THREE.LatheGeometry([[r * 1.06, 0], [r * 0.97, 0.3], [r * 0.6, 1.25], [r * 0.22, 1.8], [r * 0.2, 2], [0.01, 2.1]].map((q) => new THREE.Vector2(...q)), 24);
    B.add('plain', dome, compose(0, h - 0.05, 0), P.hide);
    for (const y of [0.45, h - 0.4]) B.drum('flag', P.flag, r + 0.04, r + 0.04, 0.11, 0, y, 0, 24, true);
    B.drum('wood', P.wood, r * 0.23, r * 0.23, 0.22, 0, h + 1.95, 0, 14);
    for (let i = 0; i < 12; i++) { // roof poles showing through the felt
      const a = (i / 12) * Math.PI * 2;
      B.box('wood', P.woodDark, 0.07, 0.07, r * 0.42, Math.sin(a) * r * 0.79, h + 0.72, Math.cos(a) * r * 0.79, a, 0.88);
    }
    B.box('wood', P.wood, 1.6, 2.05, 0.2, 0, 0, r - 0.03); B.box('flag', P.flag, 1.2, 1.8, 0.1, 0, 0, r + 0.08);
    flag(B, P, r * 0.95, 0, -r * 0.5, 5.6, 0.95);
  },
  tent(B, P, p) {
    const { r, h } = p;
    B.drum('plain', P.hide, r, 0, h, 0, 0, 0, 10, true);
    B.tris('plain', P.hole, [[-0.55, 0.02, r * 0.99], [0.55, 0.02, r * 0.99], [0, h * 0.55, r * 0.53]]);
    B.tris('flag', P.flag, [[0.55, 0.02, r], [1.05, 0.02, r * 0.92], [0.05, h * 0.55, r * 0.55]]);
    flag(B, P, 0, h - 0.15, 0, 1.3, 0.5);
  },
  elephant_yard(B, P, p) {
    const { r, h } = p;
    for (let i = 0; i < 20; i++) { // a heavy rail fence, open at the front
      const a = (i / 20) * Math.PI * 2;
      if (Math.cos(a) > 0.9) continue;
      B.drum('wood', P.wood, 0.2, 0.18, 1.8, Math.sin(a) * r, 0, Math.cos(a) * r, 7);
      const m = a + Math.PI / 20;
      if (Math.cos(m) < 0.87) for (const y of [0.8, 1.45]) B.box('wood', P.woodDark, r * 0.313, 0.18, 0.14, Math.sin(m) * r * 0.988, y, Math.cos(m) * r * 0.988, m);
    }
    for (const sx of [-1, 1]) for (const sz of [0, 1]) B.drum('wood', P.wood, 0.24, 0.2, h - sz * 0.5, sx * r * 0.55, 0, -r * 0.7 + sz * r * 0.55, 8);
    B.box('roof', P.roof, r * 1.3, 0.22, r * 0.78, 0, h - 0.35, -r * 0.42, 0, 0.14);
    B.drum('plain', P.straw, 1.4, 0.3, 1.1, r * 0.35, 0, r * 0.15, 10);
    flag(B, P, -r * 0.55, h, -r * 0.7, 2.6, 0.9);
  },
  watchtower(B, P, p, ctx) { woodTower(B, P, p.r, p.h, ctx.low, ctx.broken); },
  tower(B, P, p, ctx) { stoneTower(B, P, p.r, p.h, ctx.low, ctx.broken); },
  gatehouse(B, P, p, ctx) {
    const base = B.frame.clone();
    for (const s of [-1, 1]) {
      B.frame.copy(base).multiply(compose(s * 3.4, 0, 0));
      stoneTower(B, P, 1.6, p.h, ctx.low, ctx.broken);
    }
    B.frame.copy(base);
    lintel(B, P, { len: 4.4, h: p.h - 1.6, wall: 'stone', state: ctx.broken ? 'broken' : 'whole' }, CASTLE_LOOK.walls.stone);
  },
  keep(B, P, p, ctx) {
    const { w, d, h } = p;
    B.box('stone', P.dark, w + 0.9, 1.3 - ctx.low, d + 0.9, 0, ctx.low, 0);
    B.box('stone', P.stone, w, h, d);
    B.box('stone', P.dark, w + 0.5, 0.5, d + 0.5, 0, h - 0.4, 0);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) if (!(ctx.broken && i % 3 < 2)) B.box('stone', P.stone, 0.95, 0.95, 0.45, (i - 2) * (w / 5), h + 0.1, s * (d / 2));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.box('stone', P.stone, 0.45, 0.95, 0.95, s * (w / 2), h + 0.1, (i - 1.5) * (d / 4.6));
    const base = B.frame.clone();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B.frame.copy(base).multiply(compose((sx * w) / 2, 0, (sz * d) / 2));
      stoneTower(B, P, 1.35, h + 2.2, ctx.low, ctx.broken && sx * sz > 0);
    }
    B.frame.copy(base);
    B.box('stone', P.stone, w * 0.6, 3, d * 0.6, 0, h, 0);
    roof(B, P, w * 0.6, d * 0.6, 3.4, h + 3, true);
    flag(B, P, 0, h + 6.2, 0, 3.6, 1.5);
    door(B, P, 1.8, 2.8, 0, d / 2 + 0.05);
    for (const x of [-w * 0.27, w * 0.27]) { B.box('flag', P.flag, 1.1, 3, 0.1, x, h * 0.36, d / 2 + 0.06); B.box('plain', P.hole, 0.5, 1.4, 0.14, x * 0.4, h * 0.66, d / 2 + 0.01); }
    for (const s of [-1, 1]) for (const z of [-d * 0.18, d * 0.18]) B.box('plain', P.hole, 0.14, 1.3, 0.45, s * (w / 2 + 0.01), h * 0.6, z);
  },
};

function palette(team, look) {
  const t = () => new THREE.Color(team), mix = (to, k) => t().lerp(new THREE.Color(to), k);
  const wood = mix(TEAM.woodTo, TEAM.woodMix);
  return {
    stone: mix(TEAM.stoneTo, TEAM.stoneMix), dark: mix(...look.tones.dark), roof: mix(TEAM.roofTo, TEAM.roofMix), wood, woodDark: wood.clone().multiplyScalar(0.82),
    plaster: mix(...look.tones.plaster), hide: mix(...look.tones.hide), straw: mix('#bfa66a', 0.88), awning: mix('#cfc4ab', 0.3), flag: t(), hole: new THREE.Color(look.hole),
  };
}

export function createCastles({ map, sides }, look = CASTLE_LOOK) {
  const group = new THREE.Group(), textures = [bricks(), planks(), shingles()], [brick, plank, shingle] = textures;
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o });
  const materials = {
    stone: std({ map: brick, bumpMap: brick, bumpScale: 1.6 }),
    wood: std({ map: plank }),
    roof: std({ map: shingle, bumpMap: shingle, bumpScale: 2, roughness: 0.7, side: THREE.DoubleSide }),
    plain: std({ side: THREE.DoubleSide }),
    flag: std({ side: THREE.DoubleSide, roughness: PLASTIC.roughness, metalness: PLASTIC.metalness }),
  };
  const built = new Map(); // castle id -> { sig, holder, stamp }
  let stamp = 0;

  function build(castle) {
    const B = new Batch(), P = palette(teamColor(sides?.[castle.side]?.color), look), pieces = planCastle(castle, look);
    const O = new THREE.Matrix4(), S = new THREE.Vector3();
    for (const p of pieces) {
      const cos = Math.cos(p.ry), sin = Math.sin(p.ry);
      const ground = (x, z) => map.height(p.x + x * cos + z * sin, p.z - x * sin + z * cos);
      const lost = p.lost ?? 0, broken = p.state !== 'whole';
      B.shade = 1 - lost * look.damage;
      if (p.kind === 'wall' || p.kind === 'lintel') {
        const y = ground(0, 0), dims = look.walls[p.wall];
        const lift = (x) => ground(x, 0) - y; // the run follows the ground along its length
        let low = -look.foundation;
        for (let k = -2; k <= 2; k++) { const x = (k * p.len) / 4; low = Math.min(low, Math.min(ground(x, dims.t / 2), ground(x, -dims.t / 2)) - ground(x, 0) - look.foundation); }
        B.frame.copy(compose(p.x, y, p.z, p.ry));
        if (p.kind === 'wall') wallPiece(B, P, p, dims, low, lift); else lintel(B, P, p, dims);
        continue;
      }
      // things that stand on a footprint: floor at its highest corner, foundation down to its lowest
      const hx = p.w ? p.w / 2 : p.r, hz = p.d ? p.d / 2 : p.r;
      let lo = Infinity, hi = -Infinity;
      for (const x of [-hx, 0, hx]) for (const z of [-hz, 0, hz]) { const y = ground(x, z); if (y < lo) lo = y; if (y > hi) hi = y; }
      const low = lo - hi - look.foundation, rise = p.done >= 1 ? 1 : 0.15 + 0.85 * p.done;
      O.copy(compose(p.x, hi, p.z, p.ry));
      B.frame.copy(O);
      if (p.kind === 'corner' || p.kind === 'gate') {
        if (p.wall === 'stone') stoneTower(B, P, p.r, p.h, low, broken);
        else if (p.wall === 'palisade') woodTower(B, P, p.r, p.h, low, broken);
        else { B.drum('wood', P.wood, p.r * 0.55, p.r * 0.45, p.h - low, 0, low, 0, 7); if (p.kind === 'gate') flag(B, P, 0, p.h - 0.2, 0, 1.4, 0.65); }
        continue;
      }
      // the plinth that shows when the ground falls away under a floor
      if (lo < hi - 0.15) B.box('stone', P.dark, hx * 1.9, hi - lo + 0.3, hz * 1.9, 0, lo - hi - 0.3, 0);
      if (rise < 1) {
        const top = p.h + 1.6;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.drum('wood', P.wood, 0.11, 0.09, top, sx * (hx + 0.4), 0, sz * (hz + 0.4), 5);
        for (const y of [top * 0.45, top * 0.85]) for (const s of [-1, 1]) { B.box('wood', P.woodDark, hx * 2 + 1, 0.12, 0.12, 0, y, s * (hz + 0.4)); B.box('wood', P.woodDark, 0.12, 0.12, hz * 2 + 1, s * (hx + 0.4), y, 0); }
        B.frame.copy(O).scale(S.set(1, rise, 1));
      }
      MAKE[p.kind](B, P, p, { low, broken });
    }
    const holder = new THREE.Group();
    for (const [name, data] of Object.entries(B.parts)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(data.color, 3));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, materials[name]);
      mesh.castShadow = true; mesh.receiveShadow = true;
      holder.add(mesh);
    }
    return holder;
  }

  const drop = (entry) => { for (const m of entry.holder.children) m.geometry.dispose(); group.remove(entry.holder); };

  return {
    group,
    update(state) {
      const list = state.castles;
      stamp++;
      for (let i = 0; i < list.length; i++) {
        const c = list[i], sig = castleSignature(c, look);
        let entry = built.get(c.id);
        if (!entry || entry.sig !== sig) {
          if (entry) drop(entry);
          entry = { sig, holder: build(c), stamp };
          group.add(entry.holder); built.set(c.id, entry);
        }
        entry.stamp = stamp;
      }
      if (built.size > list.length) for (const [id, entry] of built) if (entry.stamp !== stamp) { drop(entry); built.delete(id); }
    },
    dispose() {
      for (const entry of built.values()) drop(entry);
      built.clear();
      for (const m of Object.values(materials)) m.dispose();
      textures.forEach((t) => t.dispose());
      group.removeFromParent();
    },
  };
}
