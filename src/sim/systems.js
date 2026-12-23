// The seam to the other lanes. When a lane lands, change its one line here.
//   townOrder(state, order)   townStep(state, dt)   directorStep(state, dt)   found(state, castle)
import { makeMap } from './flat_map.js';

export const systems = {
  makeMap,
  townOrder: null,
  townStep: null,
  directorStep: null,
  found: null,
};
