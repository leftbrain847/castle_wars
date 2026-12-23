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
    turn: 0.62, warp: 16, warpSpan: 37,              // turns and bends the noise so its square grid never shows
  },
  // Outlines are bent by smooth noise so nothing is a circle: `bend` metres over `span` metres.
  outline: { bend: 26, span: 48, blend: 14 },
  plateaus: {
    count: [3, 5], radius: [38, 50], height: [9, 18],
    lobes: 3, lobeSize: [0.45, 0.68], lobeOut: [0.6, 0.85],
    cliff: 6.5,       // usual ground metres from the cliff foot to the lip
    steep: 4.5, slack: 14, slackSpan: 34, // the foot-to-lip run varies from steep to slack stretches
    slackRun: 1,      // most run per metre of height, so slack stretches stay too steep to climb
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
// Where enemy castles can stand (src/map/castle_sites.js).
export const SITES = {
  count: [6, 10],         // fewest and most sites on a map
  radius: [22, 60],       // least flat room round a site, and the most that is counted
  rise: 2,                // ground in that room stays this close to the centre's height
  edge: 80,               // a centre keeps this far from the map's edge (never less than radius[1])
  spacing: [120, 100, 80], // room between sites; the next step is used only if too few fit
  step: 4,                // grid points between the centres tried
  tie: 2,                 // spots within this much room of each other count as equally roomy
  hillRise: 2,            // a site this far above the land round it counts as a hill
  ringRadius: 60,         // where "the land round it" is measured
  plateauReach: 20,       // how far past a tier's radius its top may still stretch
  // What makes a site strong: full marks at `rise` m above the land, `room` m of radius, water within `water` m.
  strength: { rise: 12, room: 50, water: MAP.play.waterDist, weight: { rise: 0.5, room: 0.3, water: 0.2 } },
  enemy: {
    near: [170, 140, 110], // least distance from the player and other castles; eased only if too few are left
    atLeast: 2,
    fair: 260,             // the distance from the player an enemy likes best
    weight: { fair: 0.6, strong: 0.4 },
  },
};

// Judging a spot for a castle (src/map/site.js). Metres, square metres, shares 0..1.
export const SITE = {
  step: 4,             // spacing of the judging grid, a multiple of MAP.cell
  edge: 32,            // a castle's centre keeps this far from the map's edge
  maxSlope: 0.25,      // at the centre; no looser than the town's and the sim's founding limits
  levelSlope: 0.32,    // ground counted as room, as TOWN.maxSlope
  band: 3,             // height up or down that still counts as the same ground
  startRing: 15,       // as TOWN.startRing
  minFlat: 0.6,        // share of the starting ring that must be level and joined to the spot
  roomRadius: 60,
  forestRadius: 30,
  around: { rings: [70, 95, 120], samples: 16 }, // where "the land around" is measured
  ways: {
    most: 12,          // "open all round"
    drop: 2,           // ground this far below the spot is off its height
    down: 0.8, least: 2, // a way in must lead down this share of the spot's height, and this far past `drop`
    reach: 150,        // ground at this height that runs further, or covers more than `area`, is open land
    area: 24000,
    width: 28,         // a way down longer than this counts as more than one
    rays: 24,          // on open land, directions tried from `from` to `to` metres out
    from: 16,
    to: 56,
  },
  score: {
    weight: { height: 0.4, water: 0.25, ways: 0.25, room: 0.1 },
    height: [1, 15],   // metres up: worth nothing, worth everything
    water: [25, 150],  // metres away: worth everything, worth nothing
    room: [700, 2200], // enough for a town; more adds nothing
    sprawl: [3500, 9000], sprawlCost: 0.12, // wide ground is harder to hold
    squeeze: 0.7,        // lost by a spot whose starting ring hangs off its ground, at the most
  },
};
