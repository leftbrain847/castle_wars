// What a castle is made of, as a flat list of pieces (no three.js, so node can test it).
// Angles are the battle lane's: angle 0 looks along +z and grows toward +x, so x = sin(a) * r, z = cos(a) * r.
// A piece's ry is three's rotation.y: its own +z faces outward and its own x runs along the wall.
import { CASTLE_LOOK } from '../config/render.js';

const TAU = Math.PI * 2;
const wrap = (a) => ((a % TAU) + TAU) % TAU;
const apart = (a, b) => Math.abs(wrap(a - b + Math.PI) - Math.PI);

/** Health in quarters: 4 is whole, 0 is gone. */
export const quarter = (hp, full) => Math.max(0, Math.min(4, Math.ceil((hp / full) * 4)));
/** A wall segment's health in quarters. Without segs the ring's total stands for every segment. */
const segQuarter = (R, i, look) => {
  if (R.segs) return quarter(R.segs[i] ?? 0, R.hpMax ?? look.hpFull);
  return quarter(R.hp ?? Infinity, R.hpMax ? R.hpMax * look.segs : look.hpFull);
};
const condition = (q) => (q <= 0 ? 'breach' : q <= 2 ? 'broken' : 'whole'); // half or under shows damage

function ring(castle, R, index, look, out) {
  const dims = look.walls[R.wall];
  if (!dims) return; // 'none'
  const { r } = R, N = look.segs, seg = TAU / N, half = Math.asin(Math.min(0.9, look.gate / 2 / r));
  const gates = (R.gates || []).map(wrap);
  const builds = castle.buildings || [];
  const taken = (x, z, kinds, reach) => builds.some((b) => kinds.includes(b.kind) && Math.hypot(b.x - x, b.z - z) < reach);
  const stateAt = (i) => condition(segQuarter(R, ((i % N) + N) % N, look));
  const at = (a, mr = r) => [castle.x + Math.sin(a) * mr, castle.z + Math.cos(a) * mr];
  const post = (kind, a, state) => {
    const [x, z] = at(a), big = kind === 'gate';
    out.push({ kind, wall: R.wall, ring: index, x, z, ry: a, r: dims.r * (big ? 0.95 : 1), h: dims.th * (big ? 1.08 : 1), done: 1, state });
  };

  // straight runs: cut at every hit-point segment and at the gates, so damage lands where the battle says
  const cuts = [];
  for (let i = 0; i < N; i++) cuts.push(i * seg);
  for (const g of gates) cuts.push(wrap(g - half), wrap(g + half));
  cuts.sort((a, b) => a - b);
  for (let c = 0; c < cuts.length; c++) {
    const from = cuts[c], to = c + 1 < cuts.length ? cuts[c + 1] : cuts[0] + TAU, mid = (from + to) / 2;
    if ((to - from) * r < 0.3 || gates.some((g) => apart(mid, g) < half)) continue;
    const parts = Math.max(1, Math.ceil(((to - from) * r) / look.segment)), step = (to - from) / parts, i = Math.floor(wrap(mid) / seg) % N;
    for (let p = 0; p < parts; p++) {
      const m = from + (p + 0.5) * step, [x, z] = at(m, r * Math.cos(step / 2));
      out.push({ kind: 'wall', wall: R.wall, ring: index, seg: i, x, z, ry: m, len: 2 * r * Math.sin(step / 2), over: dims.t * Math.tan(step / 2), t: dims.t, h: dims.h, done: 1, state: stateAt(i) });
    }
  }

  // towers every few segments, clear of the gateways and of towers the town has built there
  const every = Math.max(1, Math.round(look.towerEvery / (r * seg)));
  for (let i = 0; i < N; i += every) {
    const a = i * seg, [x, z] = at(a);
    if (gates.some((g) => apart(a, g) < half + (dims.r * 1.6) / r) || taken(x, z, ['tower', 'watchtower'], dims.r + 1.5)) continue;
    post('corner', a, stateAt(i) === 'whole' && stateAt(i - 1) === 'whole' ? 'whole' : 'broken');
  }

  for (const g of gates) {
    const [x, z] = at(g, r * Math.cos(half)), state = stateAt(Math.floor(g / seg));
    if (taken(x, z, ['gatehouse'], look.gate)) continue; // the gatehouse stands here instead
    post('gate', g - half, state === 'whole' ? state : 'broken'); post('gate', g + half, state === 'whole' ? state : 'broken');
    if (state !== 'breach') out.push({ kind: 'lintel', wall: R.wall, ring: index, x, z, ry: g, len: 2 * r * Math.sin(half), t: dims.t, h: dims.h, done: 1, state });
  }
}

/** Every piece of one castle: ring walls, towers, gateways and buildings. */
export function planCastle(castle, look = CASTLE_LOOK) {
  const out = [];
  (castle.rings || []).forEach((R, i) => ring(castle, R, i, look, out));
  for (const b of castle.buildings || []) {
    const kind = look.buildings[b.kind] ? b.kind : 'house';
    // a gatehouse always faces out of the castle, whatever it was built with
    const ry = kind === 'gatehouse' ? Math.atan2(b.x - castle.x, b.z - castle.z) : b.ry || 0;
    const q = kind === 'keep' ? quarter(castle.keepHp ?? look.keepFull, look.keepFull) : quarter(b.hp ?? look.hpFull, b.hpMax ?? look.hpFull);
    out.push({ kind, x: b.x, z: b.z, ry, ...look.buildings[kind], done: Math.max(0, Math.min(1, b.done ?? 1)), state: q >= 4 ? 'whole' : 'broken', lost: 4 - q, id: b.id });
  }
  return out;
}

const mix = (h, v) => Math.imul(h ^ (v | 0), 16777619) >>> 0;
const text = (h, s) => { for (let i = 0; i < s.length; i++) h = mix(h, s.charCodeAt(i)); return h; };

/** A number that changes only when the picture should: stage, rings, building progress in tenths, health in quarters. Allocates nothing. */
export function castleSignature(castle, look = CASTLE_LOOK) {
  let h = mix(mix(mix(mix(2166136261, castle.stage), castle.side), castle.x * 10), castle.z * 10);
  h = mix(h, quarter(castle.keepHp ?? look.keepFull, look.keepFull));
  const rings = castle.rings || [], builds = castle.buildings || [];
  for (let i = 0; i < rings.length; i++) {
    const R = rings[i];
    h = mix(text(h, R.wall), R.r * 10);
    if (R.segs) for (let s = 0; s < look.segs; s++) h = mix(h, segQuarter(R, s, look));
    else h = mix(h, segQuarter(R, 0, look));
    const gates = R.gates;
    if (gates) for (let g = 0; g < gates.length; g++) h = mix(h, gates[g] * 1000);
    h = mix(h, 977); // ring boundary
  }
  for (let i = 0; i < builds.length; i++) {
    const b = builds[i];
    h = mix(mix(mix(mix(text(h, b.kind), b.x * 10), b.z * 10), (b.ry || 0) * 100), Math.floor((b.done ?? 1) * 10 + 1e-6));
    h = mix(mix(h, b.id), quarter(b.hp ?? look.hpFull, b.hpMax ?? look.hpFull));
  }
  return h;
}
