// Turns the town's build and recruit lists into rows for the sheet. Pure: no DOM.
import { UI } from '../config/ui.js';
import { BUILDINGS, RECRUITS, TOWN, WALLS, WORKS } from '../config/town.js';
import { reason } from './words.js';

const C = UI.build;
export const playerCastle = (state) => state.castles.find((c) => c.id === state.sides[0].castleId) ?? null;

const row = (o, group, xp) => {
  const cost = Math.ceil(o.cost ?? 0), poor = cost > xp;
  const code = o.reason ?? o.why, ok = o.ok !== false && !poor;
  // "Not enough XP" is said by the price itself; anything else that is in the way is said in words.
  const blocked = o.ok === false && !(poor && (!code || ['xp', 'cost', 'no_xp', 'too_few_xp'].includes(code) || /^not enough xp/i.test(code)));
  const men = group === 'army' ? RECRUITS[o.kind]?.squad ?? 1 : 1;
  return { kind: o.kind, name: (o.name ?? o.kind) + (men > 1 ? ` × ${men}` : ''), cost, group, ok, poor, short: poor && !blocked ? Math.ceil(cost - xp) : 0, placed: group !== 'army' && !!C.placed[o.spot ?? BUILDINGS[o.kind]?.spot], line: blocked ? reason(code) : (o.what ?? C.what[o.kind] ?? '') };
};

/** { town: [...], walls: [...], army: [...] }, what you can afford now first, otherwise in the town's own order. */
export function sheetRows(state, rules) {
  const castle = playerCastle(state), xp = state.sides[0].xp, out = { town: [], walls: [], army: [] };
  if (!castle) return out;
  for (const o of rules.buildOptions?.(state) ?? []) { const g = o.group ?? (C.walls.includes(o.kind) ? 'walls' : 'town'); out[g]?.push(row(o, g, xp)); }
  if (!out.army.length) for (const o of rules.recruitOptions?.(state, castle) ?? []) out.army.push(row(o, 'army', xp));
  for (const g of Object.keys(out)) out[g] = [...out[g].filter((r) => r.ok), ...out[g].filter((r) => !r.ok)];
  return out;
}

/** An unfinished job, for the "stop" bar: { name, back, left }. Null once it is done or gone. */
export function jobInfo(job) {
  if (!job || !(job.done < 1)) return null;
  const kind = job.to ?? job.kind, name = (BUILDINGS[kind] ?? WALLS[kind] ?? WORKS[kind])?.name ?? kind;
  return { name, back: Math.round((job.paid ?? 0) * TOWN.refundOnCancel), left: Math.ceil((1 - job.done) * 100) };
}
/** The order that stops it; the town counts wall jobs by their place in its list, so ask at the moment of the tap. */
export function cancelOrder(castle, job) {
  if (castle.buildings.includes(job)) return { type: 'cancel', castle: castle.id, id: job.id };
  const work = castle.town.work.indexOf(job);
  return work < 0 ? null : { type: 'cancel', castle: castle.id, work };
}

/** "4 of 12 squads", or '' while the rules set no ceiling. The town answers `armySize(state, castle) -> { squads, limit }`. */
export function armyLine(state, rules) {
  const castle = playerCastle(state), size = castle ? rules.armySize?.(state, castle) : null; // the town's own count comes first
  const most = size?.limit ?? rules.armyLimit?.(state, 0);
  if (!Number.isFinite(most)) return '';
  const now = size?.squads ?? state.squads.filter((q) => q.side === 0 && q.n > 0).length;
  return `${now} of ${most} squads${now >= most ? '. No room for more.' : size ? '.' : ''}${size ? ' More people, more squads.' : ''}`;
}

export const clock = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

/** Enemy soldiers still standing. */
export function foesLeft(units) {
  let n = 0;
  for (let i = 0; i < units.n; i++) if (units.kind[i] && units.side[i] !== 0 && units.hp[i] > 0) n++;
  return n;
}
/** Enemy squads out in the field: those by their own castle are left out. */
export const foesOut = (state) => state.squads.filter((q) => q.side !== 0 && q.n > 0 && !state.castles.some((c) => c.side === q.side && Math.hypot(q.x - c.x, q.z - c.z) < c.rings.reduce((a, r) => Math.max(a, r.r), 0) + UI.homeM));
/** What the top bar says about attacks: { kind: 'none' | 'next' | 'soon' | 'now', text, foes }. */
export function attackLine(state, foes = state.director?.attackers ?? foesLeft(state.units)) {
  if (foes) return { kind: 'now', text: `${foes} attacking` };
  const at = state.director?.nextAt;
  if (!Number.isFinite(at) || at <= state.t) return { kind: 'none', text: '' };
  const size = UI.status.sizes[state.director.size], left = at - state.t;
  return { kind: left <= UI.status.soonS ? 'soon' : 'next', text: `${size ? size[0].toUpperCase() + size.slice(1) + ' attack' : 'Attack'} ${clock(left)}` };
}
