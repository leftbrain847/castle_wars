// The age clock and unit lookups. Pure functions.
// The first age unlocks NOTHING here: medieval units are unlocked by buildings (another lane).
import { AGES, AGES_ON, AGE_MINUTES, WORTH } from '../config/ages.js';

const LAST = AGES.length - 1;
const idsOf = (age) => [...age.units, ...age.buildings].map((x) => x.id);
// opened[n]: everything the clock has handed out by age n (the first age excluded).
const opened = AGES.map((_, n) => AGES.slice(1, n + 1).flatMap(idsOf));
const units = new Map(AGES.flatMap((a) => a.units.map((u) => [u.id, u])));

function settings({ on = AGES_ON, minutes = AGE_MINUTES } = {}) {
  // a missing or silly length falls back to the default
  return { on, seconds: (minutes > 0 ? minutes : AGE_MINUTES) * 60 };
}

/** Which age (0 to 7) the clock says it is at t seconds. */
export function ageAt(t, options) {
  const { on, seconds } = settings(options);
  return on ? Math.max(0, Math.min(LAST, Math.floor(t / seconds))) : 0;
}

/** Ids of all units and buildings up to and including this age. */
export function unlocksFor(age) {
  return AGES.slice(0, age + 1).flatMap(idsOf);
}

export function unitById(id) {
  return units.get(id) ?? null;
}

/** Value for money of one squad: attack and staying power together, per XP. */
export function worth(u) {
  const attack = u.damage * u.rate * (1 + u.reach / WORTH.reachScale) * (1 + u.splash / WORTH.splashScale);
  const staying = u.hp * (1 + u.armour / WORTH.armourScale);
  return (u.squad * Math.sqrt(attack * staying)) / u.cost;
}

/** Opens every age that is due at state.t. dt is not needed: the time comes from state.t. */
export function agesStep(state, dt) {
  const options = state.settings?.ages;
  const { on, seconds } = settings(options);
  if (!on) return;
  const clock = (state.clock ??= { age: 0, nextAt: seconds });
  const due = ageAt(state.t, options);
  while (clock.age < due) openAge(state, ++clock.age);
  clock.nextAt = clock.age < LAST ? (clock.age + 1) * seconds : null;
  // Every step, so a side that joins late or a loaded save gets the same list.
  grant(state.sides, opened[clock.age]);
}

function openAge(state, n) {
  const { id, name } = AGES[n];
  grant(state.sides, opened[n]);
  state.events.push({ type: 'age_opened', age: n, id, name });
}

function grant(sides, ids) {
  for (const side of sides) for (const id of ids) side.unlocked.add(id);
}

/** 0 to 1: how far through the present age, for the HUD. 0 when ages are off. */
export function ageProgress(state) {
  const { on, seconds } = settings(state.settings?.ages);
  if (!on) return 0;
  const age = state.clock?.age ?? 0;
  if (age >= LAST) return 1;
  return Math.max(0, Math.min(1, state.t / seconds - age));
}
