// One palette function: a team colour in, every building colour out, so a town reads as its owner's from far away while bright colour stays with people and flags.
//   castleTones('#2f6fde').stone  -> [r, g, b] in linear light, ready for a shader
import { CASTLE } from './config.js';

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** '#rrggbb' (or 0xrrggbb) -> linear [r, g, b]. */
export function linearColor(c) { const v = typeof c === 'number' ? c : parseInt(c.slice(1), 16); return [lin((v >> 16) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)]; }

/** Every slot's colour for a team colour. slots: CASTLE.slots or your own. */
export function castleTones(team = CASTLE.team, slots = CASTLE.slots) {
  const t = linearColor(team), out = {};
  for (const [k, s] of Object.entries(slots)) { const q = linearColor(s.to); out[k] = t.map((v, i) => v + (q[i] - v) * s.by); }
  return out;
}
