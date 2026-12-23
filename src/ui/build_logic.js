// Turns the town's build and recruit lists into rows for the sheet. Pure: no DOM.
import { UI } from '../config/ui.js';
import { BUILDINGS } from '../config/town.js';
import { reason } from './words.js';

const C = UI.build;
export const playerCastle = (state) => state.castles.find((c) => c.id === state.sides[0].castleId) ?? null;

const row = (o, group, xp) => {
  const cost = Math.ceil(o.cost ?? 0), poor = cost > xp;
  const code = o.reason ?? o.why, ok = o.ok !== false && !poor;
  // "Not enough XP" is said by the price itself; anything else that is in the way is said in words.
  const blocked = o.ok === false && !(poor && (!code || ['xp', 'cost', 'no_xp', 'too_few_xp'].includes(code) || /^not enough xp/i.test(code)));
  return { kind: o.kind, name: o.name ?? o.kind, cost, group, ok, poor, short: poor && !blocked ? Math.ceil(cost - xp) : 0, placed: group !== 'army' && !!C.placed[o.spot ?? BUILDINGS[o.kind]?.spot], line: blocked ? reason(code) : (o.what ?? C.what[o.kind] ?? '') };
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

export const clock = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

/** Enemy soldiers still standing. */
export function foesLeft(units) {
  let n = 0;
  for (let i = 0; i < units.n; i++) if (units.kind[i] && units.side[i] !== 0 && units.hp[i] > 0) n++;
  return n;
}
/** Where the danger is: the enemy squad nearest your castle, or where the next attack was seen coming from. Null when there is none. */
export function threat(state) {
  const c = playerCastle(state);
  let best = null, d = Infinity;
  for (const q of state.squads) {
    if (q.side === 0 || !(q.n > 0)) continue;
    const e = c ? Math.hypot(q.x - c.x, q.z - c.z) : 0;
    if (e < d) { d = e; best = q; }
  }
  return best ?? state.director?.coming?.points?.[0] ?? null;
}
/** What the top bar says about attacks: { kind: 'none' | 'next' | 'soon' | 'now', text, foes }. */
export function attackLine(state, foes = foesLeft(state.units)) {
  if (foes) return { kind: 'now', text: `${foes} attacking` };
  const at = state.director?.nextAt;
  if (!Number.isFinite(at) || at <= state.t) return { kind: 'none', text: '' };
  const size = UI.status.sizes[state.director.size], left = at - state.t;
  return { kind: left <= UI.status.soonS ? 'soon' : 'next', text: `${size ? size[0].toUpperCase() + size.slice(1) + ' attack' : 'Attack'} ${clock(left)}` };
}
