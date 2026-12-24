// Every number of the battle sim. Metres, seconds, radians.
import { MAP } from './map.js';
const per = (stakes, palisade, stone) => Object.freeze({ stakes, palisade, stone });
export const UNIT_CAP = 1200;
export const SHOT_CAP = 400;
export const STEP = 0.1;
export const WARM_SHARE = 0.4; // paths walked while loading reach this share of the map from its middle
export const CORPSE_S = 6;
export const SAVE_VERSION = 1;

export const WALL_SEGS = 24;
export const WALL_HP = Object.freeze({ none: 0, stakes: 60, palisade: 150, stone: 500 }); // per segment
export const KEEP_HP = 1000;

export const START_XP = 100; // only when no town lane is wired: the town gives its own
export const START_UNLOCKED = Object.freeze([]);
export const CAMP_RADIUS = 14;
export const FOUND_MAX_SLOPE = 0.25; // rise over run
export const SIDE_COLORS = Object.freeze(['blue', 'red']); // first is the default, the enemy takes one the player did not
export const START_DIST = 6; // start squads stand this far outside the camp ring
export const START_SQUADS = Object.freeze([
  Object.freeze({ kind: 'spear', count: 10, angle: 0 }),
  Object.freeze({ kind: 'sword', count: 10, angle: (2 * Math.PI) / 3 }),
  Object.freeze({ kind: 'archer', count: 8, angle: (4 * Math.PI) / 3 }),
]);

export const FORM_ASPECT = 2; // formations are about this many times wider than deep

// Stand-in map until the map lane lands.
export const FLAT_MAP = Object.freeze({
  size: 400, cell: 4, waves: 4, amp: 0.5, waveLength: Object.freeze([60, 140]),
  lakeDist: Object.freeze([80, 130]), lakeRadius: Object.freeze([20, 35]), shore: 20, lakeDepth: 1,
});

// cost and squad (figures in one squad) are what every side pays and gets; src/config/town.js RECRUITS must agree.
// ids are stable: append only, never renumber (saves and typed arrays hold them).
const kind = (id, name, stats) => Object.freeze({ id, name, range: null, ...stats });
const range = (min, max) => Object.freeze({ min, max });
export const KINDS = Object.freeze({
  none: kind(0, 'none', { cost: 0, squad: 0, hp: 0, speed: 0, run: 0, reach: 0, dmg: 0, period: 0, armour: 0, radius: 0, sight: 0, xp: 0, spacing: 0 }),
  spear: kind(1, 'spear', { cost: 30, squad: 10, hp: 60, speed: 1.7, run: 3.6, reach: 2.6, dmg: 10, period: 1.4, armour: 2, radius: 0.55, sight: 35, xp: 3, spacing: 1.6 }),
  sword: kind(2, 'sword', { cost: 45, squad: 10, hp: 70, speed: 1.6, run: 3.4, reach: 1.6, dmg: 13, period: 1.1, armour: 3, radius: 0.55, sight: 35, xp: 4, spacing: 1.6 }),
  archer: kind(3, 'archer', { cost: 45, squad: 8, hp: 40, speed: 1.7, run: 3.6, reach: 1.2, dmg: 8, period: 2.5, armour: 0, radius: 0.55, sight: 70, range: range(6, 60), xp: 4, spacing: 1.7 }),
  cavalry: kind(4, 'cavalry', { cost: 90, squad: 6, hp: 120, speed: 3, run: 8, reach: 2.2, dmg: 18, period: 1.5, armour: 3, radius: 1, sight: 50, xp: 8, spacing: 2.8 }),
  trebuchet: kind(5, 'trebuchet', { cost: 110, squad: 1, hp: 250, speed: 0.8, run: 0.8, reach: 0, dmg: 120, period: 9, armour: 4, radius: 3, sight: 60, range: range(35, 130), xp: 20, spacing: 8 }),
  elephant: kind(6, 'elephant', { cost: 240, squad: 1, hp: 600, speed: 2, run: 5, reach: 4, dmg: 45, period: 2.5, armour: 5, radius: 2.2, sight: 45, xp: 30, spacing: 6 }),
  ram: kind(7, 'ram', { cost: 80, squad: 1, hp: 350, speed: 1, run: 1.4, reach: 3, dmg: 90, period: 3, armour: 6, radius: 2.2, sight: 30, xp: 15, spacing: 6 }),
  captain: kind(8, 'captain', { cost: 80, squad: 1, hp: 180, speed: 1.8, run: 3.8, reach: 1.8, dmg: 20, period: 1.2, armour: 5, radius: 0.6, sight: 50, xp: 20, spacing: 1.6 }),
  croc: kind(9, 'croc', { cost: 20, squad: 1, hp: 150, speed: 0.8, run: 4, reach: 2.2, dmg: 30, period: 2, armour: 4, radius: 1.4, sight: 15, xp: 6, spacing: 4 }),
  worker: kind(10, 'worker', { cost: 0, squad: 1, hp: 30, speed: 1.6, run: 3.2, reach: 1, dmg: 2, period: 1.5, armour: 0, radius: 0.5, sight: 20, xp: 1, spacing: 1.6 }),
});
export const KIND_BY_ID = Object.freeze(Object.values(KINDS));

// ---- Squads, movement and fighting ----
export const HASH_CELL = 4;
export const RETARGET_EVERY = 5; // steps; a unit looks again at once when its target is gone

export const SQUAD = Object.freeze({
  // ranks deep by kind; 0 = wedge. Missing kinds use `ranks`.
  ranks: 2,
  ranksByKind: Object.freeze({ spear: 2, sword: 3, archer: 2, cavalry: 0, trebuchet: 1, elephant: 1, ram: 1 }),
  loose: Object.freeze({ archer: 1.4 }), // spacing multiplier
  // an enemy squad this close makes a marching squad fight
  engage: 14,
  engageByKind: Object.freeze({ archer: 50, cavalry: 22, worker: 0 }),
  futileS: 4,    // nobody in a fight moves or strikes for this long: the enemy is out of reach (behind a wall, say)
  stallS: 8,    // or they run, but strike nobody and come no nearer for this long
  turnAwayS: 20, // then the squad follows its orders for this long, unless it lost a man in the last hurtS
  hurtS: 3,
  lookS: 0.5, lookStep: 1.5, // how often, and how finely, a squad checks the ground to its enemy
  jog: 0.75,    // share of a run at which an attack on a castle goes in
  atWall: 5,    // this near a wall, storm it whatever the ground beyond
  touching: 3,  // this near, no need to look
  leash: 16, // holding squads chase no further than this from their post
  chaseSlack: 6, // a fight goes on this far past the engage distance
  catchUp: 8, // a unit this far from its place runs
  arrive: 0.6,
  settleS: 60, // give up waiting for stragglers after this long
  lead: 9,       // the marker goes on only while half its men are this near
  stuckS: 4,     // they came no nearer (by `progress`) for this long: plan the path again
  progress: 0.5, far: 1e6,
});

// Paths planned in one step, over all squads; the rest wait their turn, so a wave does not hitch the frame.
export const PATHS_PER_STEP = 1;

export const MOVE = Object.freeze({
  maxSlope: MAP.maxWalkSlope, // rise over run; steeper is not walkable
  cliff: MAP.maxWalkSlope * 1.15, // ground steeper than this cannot be stood on; paths keep below maxSlope
  scramble: MAP.maxWalkSlope * 1.5, // a single step may be this steep, so ground that can be stood on can be left
  climbSlow: 0.6, // share of speed lost at maxSlope
  runIn: 12, // melee units run the last metres
  push: 1, // share of an overlap removed per pass
  passes: 3, // a crowd needs a few to settle: one alone leaves men inside each other round horses
  queue: 1.25, // a man waits rather than walk into a friend this near ahead
  maxPush: 0.5, // metres a step
  big: 2, // radius from which friends give all the way
  dryStep: 1, dryRings: 40, // search for dry ground for a unit found in water
});

export const FIGHT = Object.freeze({
  blowAt: 0.5, // share of the period at which a blow lands
  followThrough: 0.75, // a swing holds the unit until this share
  hitS: 0.35,
  spread: 0.3, // damage varies by this share either way
  form: 0.25, // and each squad's whole day by this
  minDmg: 1,
  weakMelee: 0.5, // archers and other shooters in melee
  heightBonus: 0.3,
  heightFull: 6, // metres of height for the whole bonus or penalty
});

// attacker -> defender
// Tuned by headless fights at equal XP (scripts/match.mjs). Arrows use the `archer` row.
export const MATCHUP = Object.freeze({
  spear: Object.freeze({ cavalry: 1.6, elephant: 0.76 }),
  sword: Object.freeze({ spear: 1.05, elephant: 0.73 }),
  archer: Object.freeze({ spear: 1.4, sword: 1.25, cavalry: 1.7, elephant: 0.31 }),
  cavalry: Object.freeze({ sword: 2.1, elephant: 0.9 }),
  elephant: Object.freeze({ cavalry: 2.57, archer: 1.5, sword: 1.2 }),
});

export const ARCHERY = Object.freeze({
  looseAt: 0.6, // share of the period at which the arrow leaves
  gravity: 9.8,
  speed: 28, // ground speed used to set the flight time
  minFlight: 0.5,
  eye: 1.5, body: 1,
  lead: 0.8,
  scatter: 0.3, scatterPerM: 0.025,
  scatterHeight: 0.06, // scatter shrinks (or grows) by this share per metre of height
  scatterMin: 0.5, scatterMax: 1.5,
  rangePerM: 2.5, rangeHeightMax: 8, // metres of range per metre of height, capped at this height
  hitNear: 0.35, // beyond the unit's radius
  shrug: Object.freeze({ elephant: 0.1, ram: 0.9, trebuchet: 0.5 }), // share of arrows that glance off
  stepBack: 5, // archers give ground to an enemy this close
  stepBackLeash: 14, // but no further than this from their squad
});

export const WALL = Object.freeze({
  gateHalf: 2, // metres either side of the gate's angle
  thick: 1,
  standOff: 1,
  through: 2,
  arcStep: 0.35, // radians per waypoint when going round
  reach: 2, // extra reach against a wall, so a second rank can help
  onWallBand: 3, // inside the ring, this close to it, counts as on the wall
  hotS: 8, // a segment stays "attacked" this long
  wallHeight: 3,
  cover: 0.5, // share of arrows that still find a defender on the wall
  keepReach: 4,
  // metres a man would sooner walk than hack a whole stretch of this wall; stone sends him to a gate or a hole
  hack: per(8, 16, 45),
  room: 8, queueCost: 3, // past this many at a stretch, each one more is worth this many metres of walking
  pressBand: 5, atFront: 1.9,
  gateEase: 0.6, // a gate counts as this share of a wall's work
  over: 1.2, overShare: 0.5, // defenders at the wall strike across it: extra reach, share of damage
  overKinds: Object.freeze(['spear', 'sword', 'captain']),
  keepFactor: 1, // share of a blow that hurts a heart
  heartFactor: Object.freeze({ yurt: 1, keep: 0.35 }), // and again by kind: felt tears, stone does not
  buildingRadius: 2.5,
  buildingFactor: 1,
  hearts: Object.freeze(['keep', 'yurt']),
});

export const MORALE = Object.freeze({
  breakAt: 0.25,
  rallyAt: 0.6,
  loss: 1, // morale lost if the whole squad dies; each death takes its share
  near: 20, // radius for counting friends and foes
  outnumber: 1.5, outnumberPerS: 0.02, outnumberMax: 0.08,
  elephantNear: 15, elephantPerS: 0.04,
  shock: 0.05, shockNear: 25, // seeing friends break shakes those close by
  leaveGap: 60, // a broken squad with no home, this far from any enemy, is gone
  calm: 25, // no enemy this close
  quietS: 8, // and nobody lost for this long
  recoverPerS: 0.03,
  homePerS: 0.06, homeRadius: 30,
  edge: 3, // a fleeing unit this close to the map edge is gone
  fleeMaxS: 120,
});


// share of a blow a wall takes, by the kind that strikes (others use `foot`)
export const BLOWS = Object.freeze({
  foot: per(0.016, 0.0095, 0.009),
  cavalry: per(0.003, 0.0015, 0.001),
  elephant: per(0.06, 0.035, 0.008),
  ram: per(0.06, 0.042, 0.055),
});

export const SIEGE = Object.freeze({
  loadShare: 0.75, // of the period; the rest is the throw
  releaseAt: 0.3, // share of the throw at which the stone leaves
  speed: 30, minFlight: 1.5,
  height: 4,
  splash: 5, falloff: 0.7, // share of the damage lost at the rim
  scatter: 1, scatterPerM: 0.045, // metres off per metre thrown
  settle: 0.8, settleMin: 0.3, sameSpot: 6, // each shot at one spot is this much tighter
  wallNear: 2.5,
  wall: per(0.6, 0.6, 0.2), // share of the stone's damage a wall takes
  vsSiege: 2,
  building: 0.6, keep: 0.6,
  advance: 0.85, // an attacking engine closes to this share of its range
  giveUpS: 750, // a squad this long at one siege loses heart and goes
});

export const CHARGE = Object.freeze({
  run: 8, // metres at speed before a hit is a charge
  bonus: 2.2,
  fast: 1.2, // times walking pace counts as at speed
  runIn: 30,
  knock: 1.6,
  light: Object.freeze(['spear', 'sword', 'archer', 'worker']),
  braces: Object.freeze(['spear']),
  watch: 16, // a standing spear turns to a horse running at it from this close
  atMe: 0.7, // cosine: how straight the horse must be coming
  stop: 2.6, // a planted spear this close ahead of a charging horse stops it
  front: 0.3, // cosine of the half angle that counts as ahead
  clear: 6, // a stopped horse must get this far from spears before its next run
  braceDmg: 5, // the horse runs onto the point
  through: 11, // metres ridden on before turning
});

export const BEAST = Object.freeze({
  arc: 0.2, // cosine of the half angle trampled in front
  trample: 4, // most men struck by one blow, besides the target
  knock: 1.8,
  foot: Object.freeze(['spear', 'sword', 'archer', 'captain', 'worker', 'cavalry']),
  archerEvery: 2, archerRange: 35, archerDmg: 9,
  panicBelow: 0.3, panicPerS: 0.2, panicS: 8, panicDmg: 25, panicEvery: 0.6, panicSight: 25,
  fear: Object.freeze({ spear: 0.25, sword: 0.6, archer: 0.8, cavalry: 1.2, captain: 0.3, worker: 1 }),
});

export const MOAT = Object.freeze({
  width: 6, gap: 2, // the water starts this far outside the wall: together the town's moatWidth
  feed: 45, probe: 6, // water this near fills it
  bridgeHalf: 2, // metres either side of a gate
  fillHalf: 3, fillWork: 90, // man seconds to fill one crossing
  bank: 0.8,
  close: 25, ownNear: 12, liftS: 3,
  wade: 0.35,
});

export const CROC = Object.freeze({
  notice: 14, bank: 2.5, // an enemy this far beyond the water's edge can be seen
  lunge: 2.2, // and this far beyond it can be bitten
  restS: 4,
});

export const CLIMB = Object.freeze({
  wall: per(false, true, false), // stakes break fast; stone is too high for these ladders
  seconds: per(0, 45, 60),
  kinds: Object.freeze(['spear', 'sword', 'captain']),
  perSeg: 1,
  close: 2.8, // how near the wall a man can set his ladder from
  ramNear: 14, // with a ram at work nobody bothers
  exposed: 1.6, // a man on a ladder cannot guard himself
});

export const GARRISON = Object.freeze({
  calmS: 8, switchAt: 2, sameStretch: 1,
  meleeBack: 1.4, archerBack: 8, spread: 7,
  out: 1.6, // a defender goes after nobody further outside than this
});

export const EVENT_CAP = Object.freeze({
  stone_throw: 4, stone_land: 4, charge: 3, trample: 2,
  clash: 4, arrow_loose: 4, arrow_hit: 4, arrow_miss: 4, wall_hit: 3, keep_hit: 2, building_hit: 3,
});

// Where new squads stand beside the castle.
export const MUSTER_PLACE = Object.freeze({
  halfMin: 3,      // a squad covers at least this far from its middle
  halfShare: 0.75, // of spacing times the square root of its size
  gap: 1.5,        // clear ground between two squads
  along: 3,        // step along the circle while looking
  rows: 5,         // circles to try, one behind the other
  rowStep: 9,
  maxSlope: 0.45,
});

// Squads with no flag guard the castle they stand by.
export const HOME_GUARD = Object.freeze({
  near: 45, // a squad this close to its own outer ring belongs to the guard
  out: 30,  // it goes for enemies this far outside the ring
});

// Most squads one side may lead at once, the player and every enemy alike.
export const ARMY = Object.freeze({ squads: 12, withKeep: 18 });
