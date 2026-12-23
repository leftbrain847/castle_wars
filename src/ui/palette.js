// Colours for the HUD, all worked out from the player's plastic. Pure: no DOM.
import { UI } from '../config/ui.js';

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const luminance = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Viénot 1999: what red-green colour-blind (deuteranope) eyes see, in linear light.
const deutan = ([r, g, b]) => [0.29275 * r + 0.70725 * g, 0.29275 * r + 0.70725 * g, -0.02234 * r + 0.02234 * g + b];
const lab = ([r, g, b]) => {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The smaller of the two colour distances: ordinary sight, and red-green colour-blind sight. */
export function apart(a, b) {
  const p = rgb(a).map(lin), q = rgb(b).map(lin);
  return Math.min(dist(lab(p), lab(q)), dist(lab(deutan(p)), lab(deutan(q))));
}

/** A colour id, or a plain '#rrggbb' (the enemy side may carry one). */
export const colorById = (id) => UI.colors.find((c) => c.id === id) ?? (/^#[0-9a-f]{6}$/i.test(id) ? { id, name: 'Raiders', hex: id } : UI.colors[0]);
export const foeOf = (color) => colorById(color.foe);

/** CSS variables for one team colour: panels are a deep version of your own plastic. */
export function theme(teamHex, foeHex) {
  const s = UI.shade, ink = '#12161b', white = '#ffffff';
  // Pale plastics (ivory, gold) are darkened further until light text reads well on them.
  const panel = (t) => { let c = mix(teamHex, s.panelBase, t); while (contrast(c, s.text) < s.textContrast && t < 1) c = mix(teamHex, s.panelBase, (t = Math.min(1, t + 0.02))); return c; };
  return {
    '--team': teamHex,
    '--team-lit': mix(teamHex, white, s.lit),
    '--team-deep': mix(teamHex, '#0b0e12', s.deep),
    '--on-team': contrast(teamHex, white) >= 4.5 || contrast(teamHex, white) > contrast(teamHex, ink) ? white : ink,
    '--panel': panel(s.panel),
    '--panel-up': panel(s.panel - 0.14),
    '--foe': foeHex,
    '--foe-lit': mix(foeHex, white, s.lit),
  };
}
