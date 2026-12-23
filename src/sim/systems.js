// The seam to the other lanes. When a lane lands, change its one line here.
//   townOrder(state, order, sideId) -> { ok, reason?, ... }   townStep(state, dt)
//   directorInit(state)   directorStep(state, dt) -> orders[]   findPath(map, a, b, blocks)
import { makeMap } from './flat_map.js';

export const systems = {
  makeMap,
  townOrder: null,
  townStep: null,
  directorInit: null,
  directorStep: null,
  findPath: null,
};
