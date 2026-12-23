// Scenario tools for the battle tests: a flat field, squads placed by hand, and a referee.
import { newGame, step } from '../src/sim/index.js';
import { setFlag } from '../src/sim/battle.js';
import { addSquad, isAlive } from '../src/sim/state.js';
import { makeMap } from '../src/sim/flat_map.js';
import { STEP } from '../src/config/battle.js';

export const flatGround = (height = () => 0) => (seed) => ({
  ...makeMap(seed), height, isWater: () => false, slope: () => 0,
});

export function field(seed, map = flatGround()) {
  const s = newGame({ seed, systems: { makeMap: map } });
  s.status = 'play';
  return s;
}

/** A squad of `count` standing at (x,z) facing the middle, with an order to go to `to`. */
export function send(s, { side, kind, count, x, z, to, order = 'attack' }) {
  const squad = addSquad(s, { side, kind, count, x, z, h: Math.atan2(-x, -z) });
  if (to) setFlag(s, squad.id, to.x, to.z, order);
  return squad;
}

export const fighting = (s, side) => s.squads.some((q) => q.side === side && !q.broken && q.n > 0);

/** Steps until one side has nobody left in the fight. */
export function fight(s, seconds, each) {
  let steps = 0;
  const limit = Math.round(seconds / STEP);
  while (steps < limit && fighting(s, 0) && fighting(s, 1)) {
    step(s, STEP);
    each?.(s);
    steps++;
  }
  const a = fighting(s, 0);
  const b = fighting(s, 1);
  return { seconds: steps * STEP, ended: !a || !b, winner: a === b ? -1 : a ? 0 : 1 };
}

export const living = (s, side) => {
  let n = 0;
  for (let i = 0; i < s.units.n; i++) if (isAlive(s.units, i) && s.units.side[i] === side) n++;
  return n;
};

export const run = (s, seconds, each) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(s, STEP); each?.(s); }
  return s;
};

export const KIND_ORDER = ['spear', 'sword', 'archer', 'cavalry'];

/** Armies on a field: `squads` a side, `count` strong, kinds taking turns, facing each other. */
export function armies(seed, { squads, count, kinds = KIND_ORDER.slice(0, 3), gap = 60 }) {
  const s = field(seed);
  for (const side of [0, 1]) {
    const x = side ? gap / 2 : -gap / 2;
    for (let k = 0; k < squads; k++) {
      const z = (k - (squads - 1) / 2) * 14;
      send(s, { side, kind: kinds[k % kinds.length], count, x, z, to: { x: -x, z } });
    }
  }
  return s;
}
