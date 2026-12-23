// The real game: the bare sim with every lane connected. The page imports from here.
// `index.js` alone is the sim on a stand-in map with no town, for small tests and the match runner.
// When a lane lands, change its line in `lanes`.
import * as sim from './index.js';
import { systems } from './systems.js';
import { makeMap, findPath } from '../map/index.js';
import { townOrder, townStep } from '../town/index.js';

export const lanes = Object.freeze({ ...systems, makeMap, findPath, townOrder, townStep });

const connect = (options) => ({ ...options, systems: { ...lanes, ...options.systems } });

/** The first long paths on a map are slow (its search grid is built then): walk a few while loading, not in battle. */
function warm(state) {
  const { map, systems } = state;
  const far = map.size * 0.4;
  for (const [x, z] of [[far, far], [far, -far], [-far, far], [-far, -far]]) {
    systems.findPath?.(map, { x, z }, { x: -x, z: -z }, []);
  }
  return state;
}

export const newGame = (options = {}) => warm(sim.newGame(connect(options)));
export const load = (json, options = {}) => warm(sim.load(json, connect(options)));
export { step, save } from './index.js';
