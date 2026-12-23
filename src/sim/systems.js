// The seam to the other lanes. When a lane lands, change its one line here.
//   townOrder(state, order, sideId) -> { ok, reason?, ... }   townStep(state, dt)
//   directorInit(state)   directorStep(state, dt) -> orders[]   findPath(map, a, b, blocks)
import { makeMap } from './flat_map.js';
import { directorInit, directorStep } from '../enemy/index.js';

export const systems = {
  makeMap,
  townOrder: null,
  townStep: null,
  directorInit,
  directorStep,
  findPath: null,
};
