// What a castle is made of, worked out from plain numbers: which wall, corner, gate, tower or house stands where, how far built and how badly hit. No three.js here.
//
//   planCastle({ x: 0, z: 0, rings: [{ r: 28, wall: 'stone', gates: [0], hpMax: 500, segs }], buildings: [{ kind: 'house', x: 6, z: 4, ry: 1, done: 0.4, hp: 90 }] }, { height })
//     -> [{ make: 'wall', o: { kind, length, rise, damage, seed }, x, y, z, ry, done }]
// A ring's strength is in equal parts (segs), part 0 starting at +z and running towards +x; a part at 0 is a hole, drawn exactly where the hole is.
import { pathLayout, WALLS } from './walls.js';

export const PLAN = {
  sides: [6, 8, 12, 24], longest: 19, // a ring's sides: the fewest that keep each under `longest` metres
  battered: 0.62, // below this share of its strength a thing looks battered; at 0 it is broken
  step: 0.5, hole: { min: 6, max: 9.5 }, // how finely a wall is checked for holes, and how long one breached piece may be
  seeds: 4, // different looks of one piece; fewer means more sharing
  ring: { tower: 2.9, watchtower: 2.4 }, // buildings that stand on the wall and take a corner's place when this close to it
  gatehouse: { near: 6, half: 6.4 }, // takes a gate's place, and the wall this far to each side of its middle
  join: { near: 5, tower: ['tower', 'watchtower'], gate: 4.5 }, // a corner this close to a finished tower, or to a gatehouse's towers (gate: metres either side of its middle), is a plain low join
  outgoing: 0.35, // the old fence stays until the new wall is this far up
};
const TAU = Math.PI * 2, round = (v, k = 20) => Math.round(v * k) / k;
const grade = (share) => (share <= 0 ? 2 : share < PLAN.battered ? 1 : 0);
/** a different look for each place, the same one every time */
const seedAt = (x, z) => 1 + (Math.abs(Math.round(x * 7.3) * 31 + Math.round(z * 5.1) * 17) % PLAN.seeds);
export const ringSides = (r) => PLAN.sides.find((n) => (TAU * r) / n <= PLAN.longest) ?? PLAN.sides.at(-1);

/** towers: 0, or n to stand a round tower on every nth corner of a stone ring (counted from the gate, which keeps its own corners low). */
export function planCastle(castle, { height = () => 0, full = {}, towers = 0 } = {}) {
  const out = [], put = (make, p, o, done = 1) => out.push({ make, o, x: p.x, y: p.y, z: p.z, ry: p.ry, done });
  const share = (b) => { const m = b.hpMax ?? full[b.kind]; return m && b.done >= 1 ? b.hp / m : 1; }, jobs = [castle.town?.work ?? []].flat();
  const onWall = castle.buildings.filter((b) => PLAN.ring[b.kind]), houses = castle.buildings.filter((b) => b.kind === 'gatehouse');
  // where something tall already stands: finished towers, and the two towers of a finished gatehouse
  const tall = [...castle.buildings.filter((b) => PLAN.join.tower.includes(b.kind) && b.done >= 1), ...houses.filter((b) => b.done >= 1).flatMap((b) => [-1, 1].map((s) => ({ x: b.x + Math.cos(b.ry ?? 0) * s * PLAN.join.gate, z: b.z - Math.sin(b.ry ?? 0) * s * PLAN.join.gate })))];
  castle.rings.forEach((ring, i) => {
    const job = jobs.find((j) => j.kind === 'wall' && j.ring === i);
    if (ring.wall !== 'none' && !(job && job.done >= PLAN.outgoing)) wall(ring, ring.wall, 1);
    if (job && WALLS[job.to]) wall({ r: ring.r, gates: ring.gates }, job.to, job.done);
  });
  function wall(ring, kind, done) {
    const n = ringSides(ring.r), g0 = ring.gates[0] ?? 0, R = (ring.r * 2) / (1 + Math.cos(Math.PI / n)); // the polygon's sides lie half in, half out of the circle
    const pts = Array.from({ length: n }, (_, k) => { const a = g0 + ((k + 0.5) / n) * TAU; return [castle.x + Math.sin(a) * R, castle.z + Math.cos(a) * R]; });
    const S = ring.segs, part = (x, z) => { const a = Math.atan2(x - castle.x, z - castle.z); return ((Math.floor((a / TAU) * S.length + 1e-6) % S.length) + S.length) % S.length; };
    const hurt = (x, z) => (S && ring.hpMax ? grade(S[part(x, z)] / ring.hpMax) : ring.hpMax ? Math.min(1, grade(ring.hp / ring.hpMax)) : 0);
    const L = pathLayout(pts, { gates: ring.gates, kind, height }), gates = L.filter((p) => p.piece === 'gate'), taken = new Map();
    if (kind === 'stone') for (const b of houses) { const g = gates.filter((q) => Math.hypot(q.x - b.x, q.z - b.z) < PLAN.gatehouse.near)[0]; if (g) taken.set(g, b); }
    let corner = 0; for (const p of L) {
      const c = Math.cos(p.ry), s = -Math.sin(p.ry), at = (d) => [p.x + c * d, p.z + s * d], seed = seedAt(p.x - castle.x, p.z - castle.z);
      if (p.piece === 'corner') {
        if (onWall.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < PLAN.ring[b.kind] && b.done >= 1)) { corner++; continue; }
        const q = [at(-1.5), at(1.5)].map(([x, z]) => hurt(x, z)); const plain = tall.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < PLAN.join.near), damage = q[0] === 2 && q[1] === 2 ? 2 : Math.min(1, Math.max(...q)), k = corner++, from = Math.min(k, n - 1 - k);
        if (kind === 'stone' && towers && !plain && from % towers === towers - 1 && from > 0) { put('tower', p, { damage, seed }, done); continue; }
        put('corner', p, { kind, angle: round(p.angle, 1000), damage, seed, ...(plain && { plain }) }, done); continue;
      }
      if (p.piece === 'gate') {
        const b = taken.get(p); if (b?.done >= 1) continue;
        put('gate', p, { kind, width: round(p.length), damage: hurt(p.x, p.z), seed }, done); continue;
      }
      // walk along the wall: what is whole, what is a hole, what a gatehouse has taken
      const steps = Math.max(1, Math.round(p.length / PLAN.step)), runs = [];
      for (let k = 0; k < steps; k++) {
        const d = ((k + 0.5) / steps - 0.5) * p.length, [x, z] = at(d), cut = [...taken.keys()].some((g) => taken.get(g).done >= 1 && Math.abs(g.ry - p.ry) < 1e-6 && Math.hypot(g.x - x, g.z - z) < PLAN.gatehouse.half), h = cut ? 0 : hurt(x, z), what = cut ? 'cut' : h === 2 ? 'hole' : 'wall', last = runs.at(-1), a = (k / steps - 0.5) * p.length, b = ((k + 1) / steps - 0.5) * p.length;
        if (last?.what === what) { last.b = b; last.h = Math.max(last.h, h); } else runs.push({ what, a, b, h });
      }
      // a hole shorter than its rubble takes a little from its neighbours; what is left too short to be a wall joins the hole
      for (let k = 0; k < runs.length; k++) { const q = runs[k]; if (q.what !== 'hole' || q.b - q.a >= PLAN.hole.min) continue; let need = PLAN.hole.min - (q.b - q.a); for (const [o, e, f] of [[runs[k - 1], 'b', 'a'], [runs[k + 1], 'a', 'b']]) if (o?.what === 'wall') { const t = Math.min(need * (runs[k - 1]?.what === 'wall' && runs[k + 1]?.what === 'wall' && e === 'b' ? 0.5 : 1), o.b - o.a); o[e] += e === 'b' ? -t : t; q[f] = o[e]; need -= t; } }
      for (const q of runs) {
        if (q.what === 'cut' || q.b - q.a < 0.05) continue;
        const parts = q.what === 'hole' ? Math.ceil((q.b - q.a) / PLAN.hole.max) : 1;
        for (let k = 0; k < parts; k++) { const a = q.a + ((q.b - q.a) * k) / parts, b = q.a + ((q.b - q.a) * (k + 1)) / parts, m = (a + b) / 2, [x, z] = at(m), len = b - a; put('wall', { x, z, y: p.y + (p.rise * m) / p.length, ry: p.ry }, { kind, length: round(len, 100), rise: round((p.rise * len) / p.length, 100), damage: q.what === 'hole' ? 2 : q.h, seed: q.what === 'hole' ? seed + k : seed }, done); }
      }
    }
    for (const [g, b] of taken) put('gatehouse', g, { damage: grade(share(b)), seed: 1 }, b.done);
  }
  for (const b of castle.buildings) {
    if (b.kind === 'gatehouse') continue; // drawn with its gate
    const p = { x: b.x, z: b.z, ry: b.ry ?? 0, y: height(b.x, b.z) }, damage = grade(share(b)), great = b.kind === 'keep' && castle.town?.great >= 1;
    put(great ? 'great' : b.kind, p, { damage, seed: seedAt(b.x - castle.x, b.z - castle.z) }, b.done ?? 1);
  }
  return out;
}
