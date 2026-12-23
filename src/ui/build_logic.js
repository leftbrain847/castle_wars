// Turns the town's build and recruit lists into rows for the sheet. Pure: no DOM.
import { UI } from '../config/ui.js';
import { reason } from './words.js';

const C = UI.build;
export const playerCastle = (state) => state.castles.find((c) => c.id === state.sides[0].castleId) ?? null;

const row = (o, group, xp) => {
  const cost = Math.ceil(o.cost ?? 0), poor = cost > xp;
  const code = o.reason ?? o.why, ok = o.ok !== false && !poor;
  // "Not enough XP" is said by the price itself; anything else that is in the way is said in words.
  const blocked = o.ok === false && !(poor && (!code || ['xp', 'cost', 'no_xp', 'too_few_xp'].includes(code)));
  return { kind: o.kind, name: o.name ?? o.kind, cost, group, ok, poor, short: poor && !blocked ? Math.ceil(cost - xp) : 0, placed: group !== 'army' && !!C.placed[o.spot], line: blocked ? words(o) : (o.what ?? C.what[o.kind] ?? '') };
};
/** A rule may answer with a code or with its own sentence. */
const words = (o) => { const w = o.reason ?? o.why; return typeof w === 'string' && w.includes(' ') ? w : reason(w); };

/** { town: [...], walls: [...], army: [...] }, what you can afford now first, otherwise in the town's own order. */
export function sheetRows(state, rules) {
  const castle = playerCastle(state), xp = state.sides[0].xp, out = { town: [], walls: [], army: [] };
  if (!castle) return out;
  for (const o of rules.buildOptions?.(state, castle) ?? []) { const g = o.group ?? (C.walls.includes(o.kind) ? 'walls' : 'town'); out[g]?.push(row(o, g, xp)); }
  for (const o of rules.recruitOptions?.(state, castle) ?? []) out.army.push(row(o, 'army', xp));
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
/** What the top bar says about attacks: { kind: 'none' | 'next' | 'soon' | 'now', text, foes }. */
export function attackLine(state, foes = foesLeft(state.units)) {
  if (foes) return { kind: 'now', text: `${foes} attacking` };
  const at = state.director?.nextAt;
  if (!Number.isFinite(at) || at <= state.t) return { kind: 'none', text: '' };
  const size = UI.status.sizes[state.director.size], left = at - state.t;
  return { kind: left <= UI.status.soonS ? 'soon' : 'next', text: `${size ? size[0].toUpperCase() + size.slice(1) + ' attack' : 'Attack'} ${clock(left)}` };
}
