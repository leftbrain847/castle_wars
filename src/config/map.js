// Every number that shapes the ground (lane MG). Metres unless it says otherwise.
export const MAP = {
  size: 640,          // the map is a square, centred on 0,0: x and z run from -size/2 to size/2
  cell: 2,            // spacing of the height grid
  waterLevel: -1.2,   // one level for every lake
  maxWalkSlope: 0.6,  // rise over run a person can climb
  tries: 12,          // new layouts to try before the gentle fallback
};
// Ground kinds, stored per grid point in map.kinds.
export const KIND = { grass: 0, high: 1, sand: 2, rock: 3, shore: 4, bed: 5, wood: 6 };
export const PATHS = {
  coarse: 4,          // spacing of the grid that paths are searched on
};
export const SITES = {};
