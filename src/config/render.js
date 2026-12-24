// Every number that shapes the picture (lane RN). Metres, seconds, radians unless it says otherwise.
import { UI } from './ui.js'; // the colour pick owns the plastics, so the picture and the HUD always agree

export const TEAM = {
  stoneTo: '#c3beb2', stoneMix: 0.74, woodTo: '#8a7257', woodMix: 0.78, roofTo: '#8b8c92', roofMix: 0.42 };
/** A side's paint: its colour name looked up, or the hex it gave. */
export const teamColor = (c) => UI.colors.find((p) => p.id === c)?.hex ?? (/^#/.test(c ?? '') ? c : UI.colors[0].hex);
export const PLASTIC = { roughness: 0.42, metalness: 0.02 }; // football_game's toy.ts
export const LAND_LOOK = {
  chunk: 40,          // cells along a side of a ground piece: pieces outside the picture are not drawn
  colors: { grass: '#8b9174', high: '#9a9a80', sand: '#c2b490', rock: '#8f8a80', shore: '#b9ad8c', bed: '#5d6a5e', wood: '#77806a' },
  speckle: 0.08,      // how far neighbouring points differ in lightness
  rockSlope: [0.45, 0.95], // rise over run where bare rock starts and where it is all rock
  water: '#2c6f82', waterOpacity: 0.86,
  waterLevel: -1.2,   // used only when the map does not say
  mottle: 0.1,        // broad light and dark patches, so open ground is not one flat tone
  lodStep: 4,         // the far level keeps every 4th grid point
  lodDist: 175,       // metres from the eye to a piece before it goes coarse
  lodBand: 12,        // and this much slack before it comes back, so it does not flip on the line
  skirt: 3,           // how far a piece's edge hangs down to hide the step between levels
  water3: { step: 2, fade: 1.3, deep: 4, roughness: 0.11, normal: 0.42, tile: 16, drift: [0.012, 0.007] }, // coarse grid of wet cells only
};
export const TREES = { max: 1400, every: 5.5, seeThrough: 0.34, clearNear: 26, leaf: '#66785a', trunk: '#7b6b55', scale: [0.85, 1.45],
  band: 4,            // a see-through tree turns solid again only this much further out, so it never flickers
  sector: 160,        // metres: trees are grouped by square so those out of the picture are not drawn
  pine: 0.38,         // share that are pines
  maxSlope: 0.8, seed: 41,
  keepClear: 15,       // metres of open ground round a castle's outer wall and buildings
};
export const COUNTRY = { // the engine's ground and woods
  kinds: { sand: 1, shore: 0.85, bed: 0.6, rock: 1 }, // how strongly each of the map's kinds is painted
  land: { colors: { low: '#6f7a58', grass: '#868c62', high: '#98946f' } }, // any of the engine's LAND settings; a little warmer and greener than its own
  trees: { scale: 1, sink: 0.05, tall: 0.2, bush: 0.12, keepClear: 15, focus: 7, squad: 6, near: 24 }, // focus, squad: metres of trees that fade round the look point and round each squad
};
export const UNITS_LOOK = {
  cap: 1200,          // most figures of one kind drawn at once
  scale: 1.25,        // bigger than life against the castle, so they read on a phone (J's guide default)
  turnRate: 9,        // rad/s a figure's drawn heading may turn
  fallSeconds: 0.5, bob: 0.09,
};
export const FOLK = { cap: 400 }; // most townsfolk and carts drawn at once, all towns together
export const SHADOW = { mapPhone: 1024, mapDesktop: 2048, span: 1.15, bias: -0.0004, normalBias: 0.09, blob: { r: 0.62, opacity: 0.34, lift: 0.05 },
  steps: [26, 40, 62, 96, 150, 230], // half-widths the shadow map may cover: a few fixed sizes, so it does not swim while zooming
};
export const LIGHT = { sky: '#c9ccc8', fog: [170, 460], sun: '#ffedd0', sunPower: 3.3, sunFrom: [-0.62, 0.72, -0.46], hemiSky: '#eef2fb', hemiGround: '#8a8268', hemiPower: 1.1, exposure: 0.96,
  env: { top: '#b9c8e6', horizon: '#d9d9d2', ground: '#6d6654', power: 0.34 }, // a tiny sky made once: the sheen on plastic and water
};

// Castles and camps: sizes in metres. Heights are to the walkway or the eaves.
export const CASTLE_LOOK = {
  segs: 24,           // wall hit points per ring: segment i spans i/24 to (i+1)/24 of the circle (the battle lane's)
  segment: 11,        // longest straight run of wall
  towerEvery: 16,     // about how far apart the towers on a ring stand
  gate: 6.4,          // width of the opening at a gate
  hpFull: 100, keepFull: 200, // what counts as whole when the state gives no maximum
  foundation: 1.2,    // how far walls and floors reach below the lowest ground under them
  brick: 0.25,        // texture repeats per metre
  walls: {
    stakes: { h: 2.1, t: 0.35, r: 0.45, th: 3.0 },
    palisade: { h: 3.4, t: 0.6, r: 1.6, th: 5.6 },
    stone: { h: 5.4, t: 1.6, r: 2.5, th: 8.2 },
  },
  // each fits inside the town lane's footprint radius for its kind
  buildings: {
    yurt: { r: 3.6, h: 2 }, tent: { r: 2.2, h: 3 }, house: { w: 5.6, d: 4.4, h: 2.8 }, well: { r: 1.2, h: 1 },
    market: { w: 7, d: 4.4, h: 2.6 }, barracks: { w: 8.4, d: 4.6, h: 3.4 }, range: { w: 8, d: 5.2, h: 2.6 },
    stables: { w: 9, d: 5.2, h: 2.8 }, workshop: { w: 7.6, d: 5.8, h: 3 }, granary: { r: 2.7, h: 4.2 },
    elephant_yard: { r: 6.2, h: 4.4 }, watchtower: { r: 1.3, h: 6.4 }, tower: { r: 2.4, h: 9 },
    gatehouse: { w: 9.6, d: 4, h: 8.6 }, keep: { w: 8.2, d: 7.2, h: 9 },
  },
  tones: { plaster: ['#ddd6c6', 0.84], hide: ['#cfc4ab', 0.72], dark: ['#77746c', 0.8] }, // [tone, how far from the team colour]
  hole: '#15171b',    // doors, windows, arrow slits
  damage: 0.1,        // a building gets this much darker for each quarter of health lost
  ao: { floor: 0.7, height: 2.4 }, // baked shade: this dark at the foot, full light this far up
};
export const DUST = { cap: 260, life: 0.9, size: 1.5, rise: 0.8, color: '#b9ab8c', opacity: 0.42 };
export const SHOTS = { cap: 600, arrow: [0.035, 1.35], stone: 0.62 };
export const SIM_STEP = 0.1; // the sim runs 10 steps a second; drawing blends between two of them
export const PICTURE = {
  dprPhone: 1.5, dprDesktop: 2,       // sharpest the picture is drawn, in screen pixels per CSS pixel
};

// Battle effects by the sim's event: dust and smoke are amounts, chips is what flies ('stone', 'wood' or 'earth') with a
// power, size scales the puffs, up is metres over the ground.
export const EFFECTS = {
  engine: { arrow: { length: 1.35, shaft: 0.036, head: [0.07, 0.2], fletch: [0.11, 0.3] } }, // a little over life size, to be seen from a phone's distance
  events: {
    clash: { dust: 0.35, size: 0.55 }, death: { dust: 0.8, size: 0.8 }, trample: { dust: 1, size: 1 }, charge: { dust: 1.2, size: 1.1 },
    founded: { dust: 2.5, size: 2.2 }, built: { dust: 1.6, size: 1.4 }, recruited: { dust: 0.6, size: 1 },
    wall_hit: { chips: 'wood', power: 0.5, dust: 0.4, size: 0.8, up: 1.6 }, building_hit: { chips: 'wood', power: 0.4, dust: 0.3, size: 0.8, up: 1.4 }, keep_hit: { chips: 'wood', power: 0.5, dust: 0.4, size: 0.9, up: 1.6 },
    breach: { chips: 'stone', power: 3, dust: 3, size: 2, up: 2 }, building_down: { chips: 'wood', power: 3, dust: 3, smoke: 1.5, size: 2, up: 1.5 }, razed: { chips: 'wood', power: 2, dust: 2, size: 1.6, up: 1 },
    castle_fallen: { chips: 'stone', power: 4, dust: 4, smoke: 3.5, size: 3, up: 2.5 }, enemy_castle: { dust: 2.5, size: 2.2 },
    stone_land: { chips: 'earth', power: 2.2, dust: 2, size: 1.6 }, stone_throw: { dust: 0.8, size: 1 }, cart_lost: { chips: 'wood', power: 1.5, dust: 1, size: 1.2 }, lost: { chips: 'wood', power: 4, dust: 4, smoke: 3, size: 2.6, up: 2 },
  },
  stone: 0.62, trail: 1.3, trailsPerS: 26, // metres; puffs behind each flying stone, per second
  feet: { everyS: 0.12, tries: 5, fromSpeed: 2.2, size: 0.5, amount: 0.25 }, // dust from running feet and hooves
};

export const ARMIES = { scale: 1.25, tris: { foot: 130000, riders: 50000, people: 50000 }, // the triangles each may use before the farthest get simpler
  standIn: { handgunner: 'archer', any: 'sword' } }; // who is drawn for a kind the engine has no figure for yet
// Rings on the ground. Metres; inner: how solid the soft inside is; beat: how fast a ring that waits for an answer pulses.
export const RINGS = { points: 72, most: 24, width: 0.35, widthShare: 0.02, inner: 0.05, over: 0.12, siteR: 15, squadR: 1.6, perMan: 1.05, flagR: 1.8, lift: 0.55, beat: 4, bad: '#ff6a4d' };

export const RUBBLE = { ruins: 6, pieces: 120, size: [0.4, 1.6], stone: '#8d897e', wood: '#4a3b2e' }; // most ruins shown, pieces in each, metres

// Moats. around: points round the ring; calm: how far round (share) the water is evened out; under: metres from bank to
// water; depth, lip: metres of ditch under and over the water line; across: [place from -1 to 1, how solid the water is].
export const MOATS = { around: 120, calm: 0.05, under: 0.5, depth: 1.5, lip: 0.35, across: [[-1.02, 0], [-0.8, 0.72], [0, 0.92], [0.8, 0.72], [1.02, 0]], water: '#2c6f82', tile: 7, wood: '#8a6a48', bridge: 4, overlap: 1.1, up: 1.25 };

// Drawn one by one with moving parts (the engine's siege kit); everybody else is one of the armies.
export const MACHINES = ['trebuchet', 'elephant', 'ram', 'croc'];
