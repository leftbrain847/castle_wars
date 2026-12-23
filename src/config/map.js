// Every number that shapes the ground (lane MG). Metres unless it says otherwise.
export const MAP = {
  size: 640,          // the map is a square, centred on 0,0: x and z run from -size/2 to size/2
  cell: 2,            // spacing of the height grid
  waterLevel: -1.2,   // one level for every lake
  maxWalkSlope: 0.6,  // rise over run a person can climb
  tries: 12,          // new layouts to try before the gentle fallback
  meadow: {
    base: 0.25, roll: 4.5, rollSpan: 110, ripple: 0.35, rippleSpan: 14,
    rise: 2.2, riseSpan: 52, riseFrom: [0.66, 0.9],  // scattered small rises, flat ground between them
    swell: 0.4, swellSpan: 72,                       // long gentle swells
  },
  // Outlines are bent by smooth noise so nothing is a circle: `bend` metres over `span` metres.
  outline: { bend: 26, span: 48, blend: 14 },
  plateaus: {
    count: [3, 5], radius: [38, 50], height: [9, 18],
    lobes: 3, lobeSize: [0.45, 0.68], lobeOut: [0.6, 0.85],
    cliff: 6.5,       // usual ground metres from the cliff foot to the lip
    steep: 4.5, slack: 14, slackSpan: 34, // the foot-to-lip run varies from steep to slack stretches
    slackRun: 1.5,    // most run per metre of height, so slack stretches stay too steep to climb
    jag: 5, jagSpan: 15,       // buttresses and bites along the rim
    ledge: 0.85, ledgeSpan: 27, // how strongly some stretches break into a shoulder
    round: 0.9, roundIn: 7,    // the lip rounds down by up to this, over this many metres
    crag: 1.1,        // roughness of the cliff face
    topRipple: 0.25,
    gap: 56,          // least room between two plateaus
    edge: 62,         // least room between a plateau and the map edge
    tierChance: 0.45, tierRadius: [56, 62], tierBase: [9, 11], tierRise: [5.5, 7], upper: [21, 25],
  },
  ramps: {
    count: [1, 3], width: [8.5, 11.5],
    run: 3.1,         // length per metre of rise
    minRun: 26,
    cut: 0.55,        // share of the length cut back into the top, as a gully
    keep: 24,         // a gully stops this far short of the plateau's middle, to leave building room
    bend: [0.08, 0.2], // sideways bow, as a share of length
    flare: 1.0,       // how much wider the foot is than the head
    fan: 0.48,        // rise over run of the earth banks below the rim
    wall: 0.85,       // rise over run of the gully walls
    soft: 5,          // metres over which a bank turns from flat to its full slope
    ragged: 0.35,     // how much the banks' slope varies
    wobble: 0.4,      // uneven edges, as a share of the half width
    apart: 1.8,       // least angle between two ramps of one plateau
    dry: 24,          // least room between a ramp's middle and a lake
    out: 5,           // least distance from the foot to its own plateau
    lakeSide: 1.6,    // least angle between the first plateau's ramps and the way to its lake
  },
  hills: { count: [4, 7], radius: [34, 54], height: [5, 9], flat: 0.05, lumpy: 0.45 },
  dunes: { count: [1, 2], long: [55, 85], short: [36, 55], height: [1.8, 2.5], wave: 28, climb: 0.62 },
  lakes: {
    count: [2, 4], radius: [24, 38],
    gap: 9,           // from the first plateau's cliff foot to its lake
    shore: 18,        // least width of the bank that slopes into the water
    shoreRun: 4.2, shoreMost: 46, // high ground gets a wider bank: metres per metre of height, and the most
    grade: 0.2, depth: 3.5,
    edge: 30,
  },
  forest: {
    cap: 900, darts: 11000, scale: [0.75, 1.3],
    gap: [4.5, 9.5],         // the least two trees ever stand apart, and the most room one asks for
    clumpSpan: 85, clump: [0.45, 0.62], gladeSpan: 30, glade: [0.54, 0.68],
    maxSlope: 0.4, clear: 4, // trees keep this far from cliffs
    pine: 0.45, wood: 0.35,  // share of pines; density above which ground counts as wood
    ragged: 0.22, raggedSpan: 17, // frays the clump edges
    core: [4.5, 5.2], edge: [6.5, 9.5], // room a tree wants in a clump's heart and at its edge
    lone: 0.007,             // share of throws that plant a tree on open ground
  },
  kinds: { shoreRise: 1.2, high: 8.6, sand: 0.3, ragged: 0.45 },
  // What a map must offer to be played.
  play: { landShare: 0.6, topShare: 0.95, flatRadius: 25, flatRange: 1.5, waterDist: 60 },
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
