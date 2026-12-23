// Every number a player can feel in the town. Metres, seconds, XP. No logic here.
// Unit prices, squad sizes and wall strength live in battle.js and are read from there, so there is one copy.
import { KINDS, WALL_HP } from './battle.js';

// work = worker-seconds to finish; r = footprint radius; homes = people it houses;
// needs = finished buildings or a stage that must come first; portable = packs onto a cart.
// spot: 'inside' (free ground inside the outer ring), 'ring' (snaps to the outer wall) or 'gate' (snaps to a gate).
export const BUILDINGS = {
  yurt:        { name: 'Yurt',          cost: 0,   work: 1,   r: 3.8, hp: 600,  homes: 8,  max: 1,  needs: [], portable: true, spot: 'inside', heart: true },
  tent:        { name: 'Tent',          cost: 10,  work: 12,  r: 2.2, hp: 60,   homes: 3,  max: 30, needs: [], portable: true, spot: 'inside' },
  house:       { name: 'House',         cost: 25,  work: 40,  r: 3.6, hp: 180,  homes: 8,  max: 40, needs: ['stage:stakes'], spot: 'inside' },
  well:        { name: 'Well',          cost: 20,  work: 25,  r: 1.6, hp: 150,  homes: 0,  max: 3,  needs: [], spot: 'inside' },
  granary:     { name: 'Granary',       cost: 35,  work: 45,  r: 3.4, hp: 220,  homes: 0,  max: 3,  needs: [], spot: 'inside', portable: true },
  market:      { name: 'Market',        cost: 50,  work: 50,  r: 4.2, hp: 160,  homes: 0,  max: 2,  needs: ['stage:stakes'], spot: 'inside', xpPerSec: 0.25 },
  barracks:    { name: 'Barracks',      cost: 45,  work: 50,  r: 4.8, hp: 320,  homes: 0,  max: 3,  needs: [], spot: 'inside' },
  range:       { name: 'Archery range', cost: 55,  work: 55,  r: 4.8, hp: 240,  homes: 0,  max: 3,  needs: ['barracks'], spot: 'inside' },
  stables:     { name: 'Stables',       cost: 110, work: 90,  r: 5.2, hp: 300,  homes: 0,  max: 2,  needs: ['stage:palisade', 'barracks'], spot: 'inside' },
  workshop:    { name: 'Workshop',      cost: 130, work: 100, r: 5.2, hp: 300,  homes: 0,  max: 2,  needs: ['stage:palisade'], spot: 'inside' },
  elephant_yard: { name: 'Elephant yard', cost: 260, work: 150, r: 6.4, hp: 420, homes: 0, max: 1,  needs: ['stage:keep', 'stables'], spot: 'inside' },
  watchtower:  { name: 'Watchtower',    cost: 40,  work: 40,  r: 1.8, hp: 260,  homes: 0,  max: 12, needs: ['stage:stakes'], spot: 'ring' },
  tower:       { name: 'Stone tower',   cost: 90,  work: 90,  r: 2.8, hp: 900,  homes: 0,  max: 16, needs: ['stage:stone'], spot: 'ring' },
  gatehouse:   { name: 'Gatehouse',     cost: 120, work: 110, r: 4.0, hp: 1400, homes: 0,  max: 4,  needs: ['stage:stone'], spot: 'gate' },
  keep:        { name: 'Keep',          cost: 300, work: 220, r: 7.0, hp: 3000, homes: 20, max: 1,  needs: ['stage:stone'], spot: 'inside', heart: true, replaces: 'yurt' },
};

// hp is for each of a ring's parts. Built round a whole ring, so cost and work are per metre of wall. Order matters: each level follows the one before.
export const WALLS = {
  none:     { name: 'Open',       costPerM: 0,    workPerM: 0,   hp: WALL_HP.none },
  stakes:   { name: 'Stake fence', costPerM: 0.35, workPerM: 0.5, hp: WALL_HP.stakes,  needs: [] },
  palisade: { name: 'Palisade',   costPerM: 0.9,  workPerM: 1.0, hp: WALL_HP.palisade,  needs: ['barracks'] },
  stone:    { name: 'Stone wall', costPerM: 2.2,  workPerM: 2.0, hp: WALL_HP.stone, needs: ['workshop'] },
};
export const WALL_ORDER = ['none', 'stakes', 'palisade', 'stone'];

// Castle-wide works: one of each.
export const WORKS = {
  moat:         { name: 'Moat',         costPerM: 1.8, workPerM: 2.2, needs: ['stage:stone'], waterWithin: 45 },
  crocs:        { name: 'Crocodiles',   cost: 60,  work: 20,  needs: ['moat'], adds: 3, max: 9 },
  great_castle: { name: 'Great castle', cost: 900, work: 500, needs: ['keep', 'moat', 'gatehouse'] },
};

// Lowest to highest. A castle's stage is the highest one it has earned.
export const STAGES = ['yurt', 'stakes', 'palisade', 'stone', 'keep', 'moat', 'great'];

const price = (kind) => ({ cost: KINDS[kind].cost, squad: KINDS[kind].squad });
// What a finished building lets a side field. Enemies read this same table.
export const RECRUITS = {
  spear:     { name: 'Spearmen',   from: 'barracks',      ...price('spear') },
  sword:     { name: 'Swordsmen',  from: 'barracks',      ...price('sword'), needs: ['stage:palisade'] },
  archer:    { name: 'Archers',    from: 'range',         ...price('archer') },
  cavalry:   { name: 'Cavalry',    from: 'stables',       ...price('cavalry') },
  trebuchet: { name: 'Trebuchet',  from: 'workshop',      ...price('trebuchet') },
  elephant:  { name: 'War elephant', from: 'elephant_yard', ...price('elephant') },
};

export const TOWN = {
  startXp: 140,
  startFolk: 8,
  startRing: 15,
  startGates: 1,

  gap: 0.8,            // clear ground between two footprints
  wallGap: 1.6,        // clear ground between a footprint and a wall line
  maxSlope: 0.32,      // rise over run that can still be built on
  moatWidth: 8,        // ground a moat takes outside the wall

  folk: {
    max: 90, walk: 1.5, carry: 1.1, hurry: 2.6,
    hammerSec: 6,      // hammering before the next trip for wood or stone
    perJob: 5,         // most builders on one job
    idleSec: [3, 9],   // stands about this long between strolls
    builders: 0.7,     // share of the town that will drop everything to build
    r: 0.35,
  },
  repairPerSec: 6,     // hit points a worker mends each second
  repairDelay: 8,      // seconds without a new knock before repairs start
  refundOnCancel: 0.75,
};

export const CROWD = {
  arriveSec: 11,       // one newcomer this often while there is room
  granaryFaster: 0.2,  // each granary shortens the wait by this share
  pathShare: 1.9,      // a footprint uses this many times its own area, for paths and yards
  roughSleeper: 12,    // square metres taken by someone with no home
  soldierSpace: 1.6,   // square metres taken by one soldier of this castle
  levels: [            // level = space used / flat ground inside the walls
    { at: 0,    mood: 'roomy',   buildSpeed: 1,    problemRate: 1 },
    { at: 0.6,  mood: 'busy',    buildSpeed: 0.9,  problemRate: 1.3 },
    { at: 0.8,  mood: 'crowded', buildSpeed: 0.7,  problemRate: 1.9 },
    { at: 1,    mood: 'full',    buildSpeed: 0.5,  problemRate: 2.8 },
  ],
  suggestAt: 0.8,      // the town starts asking for more ground
  stopArrivalsAt: 1.1,
  sample: 2,           // grid step in metres when measuring flat ground
};

export const EXPAND = {
  minStep: 7, maxStep: 20, maxRing: 80,
  costPerM: 0.25,      // marking out the new line; the wall itself is bought after
  minFlat: 0.35,       // share of the new ground that must be usable
  suggestStep: 10,
  secondGateAt: 30,    // a ring this wide gets a second gate
  gateTurn: 5,         // degrees a gate is nudged at a time to get off water or a cliff
  why: {
    bad_size: 'Pick a size for the new wall.',
    too_small: 'Draw the new wall further out.',
    too_big: 'That is further than one wall can reach.',
    off_map: 'The new wall would run off the map.',
    overlap: 'Another castle is in the way.',
    wall_unfinished: 'Finish the wall being built first.',
    moat_unfinished: 'Finish the moat first.',
    inside_moat: 'The new wall has to clear the moat.',
    enemies_inside: 'Enemies are inside the walls.',
    caravan_out: 'The town is on the road.',
    no_ground: 'Too little of that ground can be built on.',
    xp: 'Not enough XP.',
  },
};

export const MOVE = {
  cost: 30,
  minDistance: 60,
  packSec: 12, unpackSec: 10,
  speed: 1.7, spacing: 4.5,
  refund: 0.5,         // share of the XP paid back for what stays behind
  cartHp: 160, heartCartHp: 700,
  minFlat: 0.3,        // share of the starting ring that must be usable at the new site
  maxCarts: 12,
  caravanRing: 6,      // the open ring that travels with the heart cart
  anchorHop: 16,       // the castle's own spot jumps after the heart cart in steps this long (enemies replan on each)
  turnRate: 1.6,       // radians a second a cart can swing
  fileOut: 2.4,        // how far to each side of the carts people walk
  biteReach: 2.5,      // an enemy this close to a cart hacks at it
  biteDps: 4,          // damage a second from each such enemy
  corner: 3,           // metres of each leg rounded off at a turn
  lineStep: 2,         // step for checking a straight route
  shortOf: 2,          // a route may end this far from the spot and still count
  ruinsKept: 3,
  why: {
    bad_spot: 'Pick a spot on the map.',
    off_map: 'That is off the map.',
    too_close: 'Too close. Move somewhere further off.',
    water: 'You cannot camp on water.',
    steep: 'That ground is too steep.',
    no_room: 'Not enough flat ground there.',
    overlap: 'Another castle is there.',
    no_route: 'The carts cannot get there.',
    enemies_inside: 'Enemies are inside the walls.',
    caravan_out: 'A caravan is already on the road.',
    fallen: 'The heart of this castle has fallen.',
    xp: 'Not enough XP.',
  },
};

export const PROBLEMS = {
  firstAfter: 90, every: [70, 140],
  quietRadius: 90,     // enemies this close to the castle count as an attack
  largeAttack: 15,     // this many of them and the town keeps its worries to itself
  kinds: {
    fire:     { name: 'Fire',      cost: 12, limit: 25, weight: 3, damagePerSec: 7, waterEases: 0.4, waterWithin: 25 },
    thirst:   { name: 'Thirst',    cost: 10, limit: 45, weight: 3, leave: 3 },
    sickness: { name: 'Sickness',  cost: 14, limit: 40, weight: 2, slow: 0.6, lose: 2 },
    theft:    { name: 'Theft',     cost: 6,  limit: 25, weight: 2, stealShare: 0.12, stealMax: 40 },
    feud:     { name: 'A feud',    cost: 8,  limit: 40, weight: 2, slow: 0.7, slowFor: 45 },
    festival: { name: 'A festival', cost: 15, limit: 35, weight: 2, arrivals: 3, fasterFor: 60, faster: 1.35 },
  },
};
