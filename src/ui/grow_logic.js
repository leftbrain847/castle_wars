// Crowding, expanding and moving, in words and numbers. Pure: no DOM.
import { UI } from '../config/ui.js';
import { EXPAND } from '../config/town.js';

export const moodOf = (c) => (UI.grow.moods[c?.mood] ? c.mood : c?.level >= 1 ? 'full' : c?.level >= 0.8 ? 'crowded' : c?.level >= 0.6 ? 'busy' : 'roomy');
export const peopleText = (c) => (Number.isFinite(c.homes) && c.homes > 0 ? `${c.people}/${c.homes}` : String(c.people));
/** Is there a town to talk about yet? */
export const hasTown = (c) => !!c && (c.people > 0 || c.homes > 0);
/** A rule that answers 'not_ready' is a placeholder: leave its button out. */
export const ready = (answer) => !!answer && answer.why !== 'not_ready' && answer.reason !== 'not_ready';
export function homesLine(c) {
  if (!Number.isFinite(c.homes)) return `${c.people} people`;
  const out = c.people - c.homes;
  return out > 0 ? `${c.people} people, ${out} of them without a home` : `${c.people} people, homes for ${c.homes}`;
}
/** Title and advice for the town card. Space inside the walls is no comfort to people without a home. */
export const moodWords = (c) => (c.people > c.homes && !UI.grow.nudgeAt.includes(moodOf(c)) ? UI.grow.homeless : UI.grow.moods[moodOf(c)]);
export const outerRing = (castle) => castle.rings.reduce((a, r) => Math.max(a, r.r), 0);

/** Slider limits for the next ring, or null when the wall can go no further. */
export function ringRange(castle, cfg = EXPAND) {
  const now = outerRing(castle), min = now + cfg.minStep, max = Math.min(now + cfg.maxStep, cfg.maxRing);
  return max < min ? null : { now, min, max, start: Math.min(max, now + cfg.suggestStep) };
}
/** Points round a circle, ready for the ground height to be added. `out` is reused. */
export function circle(x, z, r, n, out = []) {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, p = (out[i] ??= { x: 0, z: 0 }); p.x = x + Math.sin(a) * r; p.z = z + Math.cos(a) * r; }
  out.length = n;
  return out;
}
/** What a wider wall gives: how much further, the flat ground it adds, and what is still to do. */
export function ringWords(now, r, report) {
  const more = Math.round(r - now), flat = Math.round(((report.flatAfter ?? 0) - (report.flatNow ?? 0)) / 10) * 10;
  return `${more} m further out${flat > 0 ? `, with ${flat} m² more to build on` : ''}. The old wall stays; the new line needs its own.`;
}
export const moveCost = (r) => {
  const cost = Math.ceil(r.cost ?? 0), back = Math.floor(r.back ?? 0);
  return `${cost ? `Costs ${cost} XP.` : 'Costs nothing.'}${back ? ` You get ${back} back for what stays.` : ''} ${r.seconds > 0 ? `About ${roadTime(r.seconds)} on the road, and the carts can be attacked.` : 'The carts can be attacked on the way.'}`;
};
const roadTime = (s) => (s < 90 ? `${Math.max(10, Math.round(s / 10) * 10)} seconds` : `${Math.round(s / 60)} minutes`);
export function caravanLine(c) {
  const name = UI.grow.caravan[c.phase] ?? UI.grow.caravan.walk;
  return c.phase === 'walk' && Number.isFinite(c.toX) ? `${name}, ${Math.round(Math.hypot(c.toX - c.x, c.toZ - c.z) / 10) * 10} m to go` : name;
}
