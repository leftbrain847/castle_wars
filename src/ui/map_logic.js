// Directions, the painted map, and a saved game in a few words. Pure: no DOM.
import { UI } from '../config/ui.js';
import { foesOut } from './build_logic.js';
import { rgb } from './palette.js';

const WINDS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west']; // z grows southward
/** Which way (x, z) lies from the castle. */
export const compass = (dx, dz) => WINDS[Math.round((((Math.atan2(dx, dz) / (Math.PI * 2)) % 1) + 1) * 8) % 8];

/** The notice for an attack or a new age, or null. */
export function attackNews(e, state) {
  if (e.type === 'age_opened') return `A new age: ${e.name}. Your enemies have it too.`;
  if (e.type === 'attack_over') return foesOut(state).length ? null : 'The attack is over.'; // one wave may end while another is still here
  const mine = state.sides?.[0]?.castleId;
  if (e.type === 'expanded' && e.castle === mine) return 'The new line is marked. Build a fence along it.';
  if (e.type === 'moved' && e.castle === mine) return 'Your new camp is up.';
  if (e.type === 'castle_fallen' && e.side !== 0) return `Their castle has fallen.${e.jackpot > 0 ? ` You take ${Math.round(e.jackpot)} XP.` : ''}`;
  const c = state.castles.find((q) => q.id === state.sides[0].castleId);
  if (e.type === 'enemy_castle') return `They are building a castle${c ? ` to the ${compass(e.x - c.x, e.z - c.z)}` : ''}.`;
  if (e.type !== 'attack_coming') return null;
  const size = UI.status.sizes[e.size] ?? '';
  return `A ${size ? size + ' ' : ''}force is coming${c ? ` from the ${compass(e.x - c.x, e.z - c.z)}` : ''}.`;
}

/** Where a tap on the attack notice takes you: the enemy squad nearest your castle, or where the next one will come from. */
export function attackSpot(state) {
  const c = state.castles.find((q) => q.id === state.sides[0].castleId) ?? { x: 0, z: 0 }; let best = null, near = Infinity;
  for (const q of foesOut(state)) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < near) { near = d; best = q; } }
  const p = best ?? state.director?.coming?.points?.[0];
  return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? { x: p.x, z: p.z } : null;
}

/** The ground as n x n RGBA, north at the top. */
export function paintGround(map, n, cfg = UI.minimap) {
  const out = new Uint8ClampedArray(n * n * 4), step = map.size / n, kinds = cfg.kinds.map(rgb), water = rgb(cfg.water), side = map.n ?? 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * step - map.size / 2, z = (j + 0.5) * step - map.size / 2, k = (j * n + i) * 4;
    const at = side ? Math.round((z + map.size / 2) / map.cell) * side + Math.round((x + map.size / 2) / map.cell) : -1;
    const wet = map.isWater(x, z), col = wet ? water : kinds[map.kinds?.[at] ?? 0] ?? kinds[0];
    const lit = wet ? 1 : Math.max(0.6, Math.min(1.35, 1 + (map.height(x + step / 2, z + step / 2) - map.height(x - step / 2, z - step / 2)) * cfg.light)); // light from the north-west
    for (let a = 0; a < 3; a++) out[k + a] = col[a] * lit;
    out[k + 3] = 255;
  }
  return out;
}
export const toMap = (map, x, z, px) => [(x / map.size + 0.5) * px, (z / map.size + 0.5) * px];
export const fromMap = (map, u, v) => ({ x: (Math.max(0, Math.min(1, u)) - 0.5) * map.size, z: (Math.max(0, Math.min(1, v)) - 0.5) * map.size });

export const minutes = (s) => { const m = Math.floor(s / 60); return m < 1 ? 'less than a minute' : m === 1 ? '1 minute' : `${m} minutes`; };
/** For ui.choose({ saved: { json, what: describeSave(json) } }). Null when it isn't a game worth carrying on. */
export function describeSave(json) {
  try { const s = JSON.parse(json); return s.status === 'play' && Number.isFinite(s.t) ? `${minutes(s.t)} in` : null; } catch { return null; }
}
/** Numbers for the last screen. */
export const tally = (state) => ({ time: minutes(state.t), waves: state.director?.wave ?? 0 });
