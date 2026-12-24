// What a squad is doing, which one a finger means, and where flags go. Pure: no DOM.
import { UI } from '../config/ui.js';
import { KIND_BY_ID } from '../config/battle.js';

const C = UI.squads;
export const kindName = (kind) => (typeof kind === 'number' ? KIND_BY_ID[kind]?.name : kind) ?? 'spear';
export const squadName = (sq) => C.names[kindName(sq.kind)] ?? 'Squad';
/** Names for the cards: two squads of the same kind become "Spearmen 1" and "Spearmen 2". */
export function cardNames(squads) {
  const all = new Map(), seen = new Map(), out = new Map();
  for (const q of squads) all.set(squadName(q), (all.get(squadName(q)) ?? 0) + 1);
  for (const q of squads) { const n = squadName(q), i = (seen.get(n) ?? 0) + 1; seen.set(n, i); out.set(q.id, all.get(n) > 1 ? `${n} ${i}` : n); }
  return out;
}
export const strength = (sq) => (sq.size > 0 ? Math.max(0, Math.min(1, sq.n / sq.size)) : 0);

/** 'broken' | 'back' | 'fight' | 'march' | 'hold' */
export function doing(sq, fighting = false) {
  if (sq.broken) return 'broken';
  if (sq.order === 'fall_back') return 'back';
  if (fighting) return 'fight';
  if (sq.flag && Math.hypot(sq.flag.x - sq.x, sq.flag.z - sq.z) > C.near) return 'march';
  return 'hold';
}
export const SIGN = { broken: 'back', back: 'back', fight: 'feud', march: 'flag' }; // the small icon on the card
export const DOING = { broken: 'Running', back: 'Falling back', fight: 'Fighting', march: 'Marching', hold: 'Holding' };

/** Marks in `out` (a Set of squad ids, cleared first) every squad with someone swinging or shooting. */
export function fightingSquads(units, attackActs, out) {
  out.clear();
  for (let i = 0; i < units.n; i++) if (units.kind[i] && units.hp[i] > 0 && units.squad[i] >= 0 && attackActs.has(units.act[i])) out.add(units.squad[i]);
  return out;
}

/** The squad nearest a tap on the screen, within `reach` pixels. `pins`: [{ id, sx, sy, seen }]. */
export function pickPin(pins, x, y, reach) {
  let best = null, d = reach;
  for (const p of pins) {
    if (!p.seen) continue;
    const q = Math.hypot(p.sx - x, p.sy - y);
    if (q <= d) { d = q; best = p; }
  }
  return best;
}

/** Orders for the whole army to march with the carts: flags just short of the new site, on the side they come from. */
export function escortOrders(state, from, x, z, short = UI.grow.escort) {
  const own = state.squads.filter((q) => q.side === 0 && q.n > 0), d = Math.hypot(x - from.x, z - from.z) || 1, k = Math.max(0, d - short) / d;
  let tx = from.x + (x - from.x) * k, tz = from.z + (z - from.z) * k;
  if (state.map.isWater(tx, tz) || state.map.slope(tx, tz) > UI.grow.escortSlope) { tx = x; tz = z; } // the site itself is always good ground
  return spreadFlags(own, tx, tz).map((f) => ({ type: 'flag', squad: f.squad, x: f.x, z: f.z, order: 'march' }));
}

/** One flag each, side by side across the way they are going, in the order they already stand, so paths don't cross. */
export function spreadFlags(squads, x, z, gap = C.allGap) {
  if (!squads.length) return [];
  const cx = squads.reduce((a, q) => a + q.x, 0) / squads.length, cz = squads.reduce((a, q) => a + q.z, 0) / squads.length;
  const len = Math.hypot(x - cx, z - cz) || 1, ax = -(z - cz) / len, az = (x - cx) / len; // across the march
  const line = [...squads].sort((a, b) => (a.x * ax + a.z * az) - (b.x * ax + b.z * az) || a.id - b.id);
  return line.map((q, i) => ({ squad: q.id, x: x + ax * gap * (i - (line.length - 1) / 2), z: z + az * gap * (i - (line.length - 1) / 2) }));
}
