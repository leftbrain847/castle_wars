// The real game: the bare sim with every lane connected. The page imports from here.
// `index.js` alone is the sim on a stand-in map with no town, for small tests and the match runner.
// When a lane lands, change its line in `lanes`.
import * as sim from './index.js';
import { systems } from './systems.js';
import { townOrder, townStep } from '../town/index.js';

export const lanes = Object.freeze({ ...systems, townOrder, townStep });

export const newGame = (options = {}) => sim.newGame({ ...options, systems: { ...lanes, ...options.systems } });
export const load = (json, options = {}) => sim.load(json, { ...options, systems: { ...lanes, ...options.systems } });
export { step, save } from './index.js';
