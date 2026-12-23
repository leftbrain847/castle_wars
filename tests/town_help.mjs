// Town tests on the real sim, with a plain world under them. Not a test itself.
import { newGame, step } from '../src/sim/index.js';
import { addUnit } from '../src/sim/state.js';
import * as town from '../src/town/index.js';

export function fakeMap({ water = () => false, slope = () => 0, height = () => 0 } = {}) {
  return { size: 600, cell: 2, height, slope, isWater: water, inside: (x, z) => Math.abs(x) < 300 && Math.abs(z) < 300 };
}
// A game with the town wired in and no enemies. `at` plants the yurt.
export function townGame({ seed = 1, map = fakeMap(), at = { x: 0, z: 0 }, xp } = {}) {
  const systems = { makeMap: () => map, townOrder: town.townOrder, townStep: town.townStep, directorInit: null, directorStep: null };
  const state = newGame({ seed, systems });
  if (at) step(state, 0.1, [{ type: 'found', ...at }]);
  if (xp !== undefined) state.sides[0].xp = xp;
  return state;
}
// Steps the whole game and returns every event seen.
export function run(state, seconds, orders = [], dt = 0.1) {
  const seen = [];
  for (let i = 0; i < Math.round(seconds / dt); i++) { step(state, dt, i ? [] : orders); seen.push(...state.events); }
  return seen;
}
export function addEnemies(state, n, x, z, kind = 'spear') {
  for (let i = 0; i < n; i++) addUnit(state, { kind, side: 1, x: x + (i % 6), z: z + Math.floor(i / 6) });
}
