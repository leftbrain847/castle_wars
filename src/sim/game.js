// The real game: the bare sim with every lane connected. The page imports from here.
// `index.js` alone is the sim on a stand-in map with no town, for small tests and the match runner.
// When a lane lands, change its line in `lanes`.
import * as sim from './index.js';
import { systems } from './systems.js';
import { makeMap, findPath } from '../map/index.js';
import { townOrder, townStep } from '../town/index.js';

export const lanes = Object.freeze({ ...systems, makeMap, findPath, townOrder, townStep });

const connect = (options) => ({ ...options, systems: { ...lanes, ...options.systems } });

export const newGame = (options = {}) => sim.newGame(connect(options));
export const load = (json, options = {}) => sim.load(json, connect(options));
export { step, save } from './index.js';
