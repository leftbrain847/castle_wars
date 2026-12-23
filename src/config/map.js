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
  coarse: 2,          // spacing of the search grid, a multiple of MAP.cell; 4 loses 6 m gates and ramps
  climb: 3,           // extra metres of cost for each metre climbed
  forest: 0.5,        // extra cost share in the thickest forest
  thick: 2,           // wall thickness when a ring gives none
  gateWidth: 6,       // gate opening when a ring gives none
  clearance: 0.5,     // room kept from walls and gate posts
  sample: 0.5,        // step for testing a straight line against walls
  snap: 6,            // how far a start on bad ground may hop to good ground
  tolerance: 0.02,    // a straight shortcut may cost this share more than the grid route
  lookAhead: 10,      // grid steps a field looks ahead to straighten its arrows
  keepWalls: 8,       // wall layouts remembered per map
};
export const SITES = {};
