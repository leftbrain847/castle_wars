// Every number a player can feel in the town. Metres, seconds, XP. No logic here.
// Unit prices, squad sizes and wall strength live in battle.js and are read from there, so there is one copy.
import { KINDS, WALL_HP } from './battle.js';

// work = worker-seconds to finish; r = footprint radius; homes = people it houses;
// needs = finished buildings or a stage that must come first; portable = packs onto a cart.
// spot: 'inside' (free ground inside the outer ring), 'ring' (snaps to the outer wall) or 'gate' (snaps to a gate).
export const BUILDINGS = {
  yurt:        { name: 'Yurt', what: 'The first home',          cost: 0,   work: 1,   r: 3.8, hp: 600,  homes: 12,  max: 1,  needs: [], portable: true, spot: 'inside', heart: true },
  tent:        { name: 'Tent', what: 'A home for three',          cost: 10,  work: 12,  r: 2.2, hp: 60,   homes: 3,  max: 30, needs: [], portable: true, spot: 'inside' },
  house:       { name: 'House', what: 'A solid home for eight',         cost: 25,  work: 40,  r: 3.6, hp: 180,  homes: 8,  max: 40, needs: ['stage:stakes'], spot: 'inside' },
  well:        { name: 'Well', what: 'Water for the town',          cost: 20,  work: 25,  r: 1.6, hp: 150,  homes: 0,  max: 3,  needs: [], spot: 'inside' },
  granary:     { name: 'Granary', what: 'Newcomers arrive faster',       cost: 35,  work: 45,  r: 3.4, hp: 220,  homes: 0,  max: 3,  needs: [], spot: 'inside', portable: true },
  market:      { name: 'Market', what: 'Earns a little XP',        cost: 50,  work: 50,  r: 3.7, hp: 160,  homes: 0,  max: 2,  needs: ['stage:stakes'], spot: 'inside', xpPerSec: 0.25 },
  barracks:    { name: 'Barracks', what: 'Trains foot soldiers',      cost: 45,  work: 50,  r: 4.0, hp: 320,  homes: 0,  max: 3,  needs: [], spot: 'inside' },
  range:       { name: 'Archery range', what: 'Trains archers', cost: 55,  work: 55,  r: 4.0, hp: 240,  homes: 0,  max: 3,  needs: ['barracks'], spot: 'inside' },
  stables:     { name: 'Stables', what: 'Trains horsemen',       cost: 110, work: 90,  r: 4.8, hp: 300,  homes: 0,  max: 2,  needs: ['stage:palisade', 'barracks'], spot: 'inside' },
  workshop:    { name: 'Workshop', what: 'Builds siege engines',      cost: 130, work: 100, r: 4.8, hp: 300,  homes: 0,  max: 2,  needs: ['stage:palisade'], spot: 'inside' },
  elephant_yard: { name: 'Elephant yard', what: 'Keeps war elephants', cost: 260, work: 150, r: 6.4, hp: 420, homes: 0, max: 1,  needs: ['stage:keep', 'stables'], spot: 'inside' },
  watchtower:  { name: 'Watchtower', what: 'A wooden lookout on the wall',    cost: 40,  work: 40,  r: 1.8, hp: 260,  homes: 0,  max: 12, needs: ['stage:stakes'], spot: 'ring' },
  tower:       { name: 'Stone tower', what: 'A strong tower on the wall',   cost: 90,  work: 90,  r: 2.8, hp: 900,  homes: 0,  max: 16, needs: ['stage:stone'], spot: 'ring' },
  gatehouse:   { name: 'Gatehouse', what: 'Guards a gate',     cost: 120, work: 110, r: 4.0, hp: 1400, homes: 0,  max: 4,  needs: ['stage:stone'], spot: 'gate' },
  keep:        { name: 'Keep', what: 'A stone home for the lord',          cost: 300, work: 220, r: 7.0, hp: 3000, homes: 20, max: 1,  needs: ['stage:stone'], spot: 'inside', heart: true, replaces: 'yurt' },
};

// hp is for each of a ring's parts. Built round a whole ring, so cost and work are per metre of wall. Order matters: each level follows the one before.
export const WALLS = {
  none:     { name: 'Open',       costPerM: 0,    workPerM: 0,   hp: WALL_HP.none },
  stakes:   { name: 'Stake fence', what: 'A fence round the town', costPerM: 0.35, workPerM: 0.5, hp: WALL_HP.stakes,  needs: [] },
  palisade: { name: 'Palisade', what: 'A tall timber wall',   costPerM: 0.9,  workPerM: 1.0, hp: WALL_HP.palisade,  needs: ['barracks'] },
  stone:    { name: 'Stone wall', what: 'A wall that lasts', costPerM: 2.2,  workPerM: 2.0, hp: WALL_HP.stone, needs: ['workshop'] },
};
export const WALL_ORDER = ['none', 'stakes', 'palisade', 'stone'];

// Castle-wide works: one of each.
export const WORKS = {
  moat:         { name: 'Moat', what: 'Water round the walls',         costPerM: 1.8, workPerM: 2.2, needs: ['stage:stone'], waterWithin: 45 },
  crocs:        { name: 'Crocodiles', what: 'They guard the moat',   cost: 60,  work: 20,  needs: ['moat'], adds: 3, max: 9 },
  great_castle: { name: 'Great castle', what: 'The finest castle there is', cost: 900, work: 500, needs: ['keep', 'moat', 'gatehouse'] },
};

// Lowest to highest. A castle's stage is the highest one it has earned.
export const STAGES = ['yurt', 'stakes', 'palisade', 'stone', 'keep', 'moat', 'great'];

const price = (kind) => ({ cost: KINDS[kind].cost, squad: KINDS[kind].squad });
// What a finished building lets a side field. Enemies read this same table.
export const RECRUITS = {
  spear:     { name: 'Spearmen',     what: 'Long spears that stop a charge.',        from: 'barracks', ...price('spear') },
  sword:     { name: 'Swordsmen',    what: 'Tough fighters for close work.',         from: 'barracks',      ...price('sword'), needs: ['stage:palisade'] },
  archer:    { name: 'Archers',      what: 'Shoot from a long way off.',             from: 'range',         ...price('archer') },
  cavalry:   { name: 'Cavalry',      what: 'Fast riders that run down archers.',     from: 'stables',       ...price('cavalry') },
  trebuchet: { name: 'Trebuchet',    what: 'Throws great stones at walls and men.',  from: 'workshop',      ...price('trebuchet') },
  elephant:  { name: 'War elephant', what: 'Huge, slow to tire, hard to stop.',      from: 'elephant_yard', ...price('elephant') },
};
// The same for units a later age brings. Hidden until the age clock (state.clock.age) reaches `age`, and until the
// battle has the kind in KINDS. The age, not a building, puts them on side.unlocked, for both sides alike;
// a town still needs the building. cost and squad here are the prices the battle's KINDS should carry.
export const LATER_RECRUITS = {
  handgunner: { name: 'Handgunners', what: 'Slow to load, and armour is no help.', from: 'range', age: 'early_gunpowder', cost: 60, squad: 8 },
  cannon:     { name: 'Cannon', what: 'Cracks stone walls from far away.', from: 'workshop', needs: ['stage:palisade'], age: 'early_gunpowder', cost: 150, squad: 1 },
};
// Where a new squad forms up, and what the list says when it can't.
export const MUSTER = {
  out: 5,           // metres beyond the outer wall (and its moat)
  turn: 0.3,        // radians to try either side of a gate whose ground is wet
  tries: 10,
  // How many squads a town can keep: more people, more squads. The enemy has its own ceiling in enemy.js.
  army: { base: 4, peoplePerSquad: 6, most: 12, mostWithKeep: 18 },
  why: { army_full: 'As many squads as this town can feed. More people, more squads.', full: 'The town is full', xp: 'Not enough XP', moving: 'The town is on the move' },
};

export const TOWN = {
  startXp: 180,
  xpPerFolk: 0.014,    // XP a second from each person housed beyond what the yurt or keep holds: a bigger town pays its way
  startFolk: 8,
  startRing: 15,       // wide enough for a barracks beside the yurt
  startGates: 1,

  walkway: 1.5,        // clear ground the town leaves itself when it picks the spot, if it can
  forecourt: { long: 9, half: 3.5 }, // and the space it keeps open before the door of the yurt or keep
  gap: 1.0,            // clear ground between two footprints (wider than a person)
  lane: 3,             // clear way from each gate toward the middle
  square: 5,           // lanes stop this far from the middle
  gateApron: 5,        // ground kept free round each gate: a gatehouse (4) and the gap (1)
  towerGap: 3,         // between two towers on a wall
  towerGateClear: 4,   // a wall tower stays this far along the wall from a gate
  spotStep: 0.4,       // how finely the town looks for a free spot,
  spotCoarse: 0.025,   // or this share of the ring if that is more, so a wide town is no slower to search
  wallGap: 1.2,        // clear ground between a footprint and a wall line
  innerGap: 0.9,       // the same, beside an old inner wall
  maxSlope: 0.32,      // rise over run that can still be built on
  moatWidth: 8,        // ground a moat takes outside the wall

  folk: {
    max: 150, walk: 1.5, carry: 1.1, hurry: 2.6,
    hammerSec: 6,      // hammering before the next trip for wood or stone
    hammerPerMetre: 1, // and at least this many seconds per metre from the middle
    firstHands: 2,     // each open job gets this many before any job gets its full crew
    perJob: 5,         // most builders on one job
    wadeAfter: 60,     // seconds on one walk before they give up on finding a dry way round
    amble: 7,          // how far they wander over open ground
    farStroll: 0.15,   // chance of a stroll that means crossing a wall; the rest stay on their own side
    idleSec: [3, 9],   // stands about this long between strolls
    builders: 0.7,     // share of the town that will drop everything to build
    r: 0.35,
    paceSpread: 0.15,  // how much one person's speed differs from another's
    turn: 6,           // radians a second
    accel: 4,
    look: 1.8,         // how far ahead a walker starts to steer round something
    danger: 6,         // enemies this close outside the wall send people to the heart
    flee: 35,          // townsfolk run from an enemy this close to them or to their work
    stuckSec: 3,       // no headway for this long and a walker tries the other way
    strollSec: 40,     // a wander that takes longer is dropped
    leaveSec: 60,      // people leaving are gone by now even if they are held up
    cheerSec: 1.6,
    restSec: 0.6,      // picking up a load at the store
  },
  wallPerWorker: 10,   // metres of wall per builder on a wall or moat
  assignSec: 0.5,
  holeClear: 12,       // no hole is filled with an enemy this close
  needWords: {
    'stage:stakes': 'a stake fence', 'stage:palisade': 'a palisade', 'stage:stone': 'a stone wall', 'stage:keep': 'a keep',
    moat: 'a moat', barracks: 'a barracks', workshop: 'a workshop', stables: 'stables', keep: 'a keep', gatehouse: 'a gatehouse',
  },
  why: {
    xp: 'Not enough XP', busy: 'Being built', no_water: 'No water nearby', no_gate: 'Every gate has one', moving: 'On the move',
  },
  repairPerSec: 6,     // hit points a worker mends each second
  repairDelay: 8,      // seconds without a new knock before repairs start
  refundOnCancel: 0.75,
};

export const CROWD = {
  arriveSec: 17,       // one newcomer this often while there is room
  overHomes: 0.5,      // people keep coming until this share more than there are homes for
  overLeast: 3,        // but always at least this many more
  overSlow: 3,         // with every home full they come this many times slower, and slower still after that
  growBy: 60,          // word gets round: at this many people newcomers come twice as fast
  granaryFaster: 0.2,  // each granary shortens the wait by this share
  granaryFloor: 0.4,   // the wait never drops below this share
  soldierReach: 40,    // soldiers this far outside the outer wall still take up room
  calmBy: 0.05,        // crowding must fall this far below a mood before it is announced again
  pathShare: 2.2,      // a footprint uses this many times its own area, for paths and yards
  personSpace: 4,      // square metres each person takes up, housed or not,
  grander: { palisade: 1.5, stone: 2.25, keep: 3, moat: 3.5, great: 4 }, // times this at each stage: a grand town wants gardens and squares
  roughSleeper: 10,    // and this many more for someone with no home
  soldierSpace: 0.6,   // square metres taken by one soldier of this castle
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
  suggestStep: 10,     // the first step out; wider towns are offered wider ones, so big buildings fit between the walls
  suggestShare: 0.5,  // later steps as a share of the ring they start from
  gateSwing: 0.7,      // radians a gate may turn from where it was wanted to find room for a gatehouse
  innerGate: 1.5,      // clear ground wanted beside a gate cut through an older wall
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
  campGround: 350, campPerPerson: 22, // square metres of ground marked out at the new site, so everyone who came fits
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
  firstAfter: 130, every: [90, 170],   // seconds from one ending to the next, shorter when crowded
  minGap: 75,          // but never sooner than this, however crowded
  retryAfter: 20,      // wait this long after a battle or a move before looking again
  quietRadius: 90,     // enemies this close to the castle count as an attack
  largeAttack: 15,     // this many of them and the town keeps its worries to itself
  cheerRadius: 14,     // townsfolk this close to a solved problem cheer
  keepFolk: 5,         // troubles never drive the town below this many people
  kinds: {
    fire:     { name: 'Fire',       what: 'Flames! Send buckets before it spreads.',   cost: 12, limit: 25, weight: 3,
                burnShare: 0.6, heartFloor: 0.4, waterShare: 0.6, waterWithin: 25, fireproof: ['keep', 'tower', 'gatehouse', 'well'] },
    thirst:   { name: 'Thirst',     what: 'The barrels are dry and everyone is parched.', cost: 10, limit: 45, weight: 3, leave: 3, waterWithin: 60 },
    sickness: { name: 'Sickness',   what: 'A cough is going round. Fetch some herbs.',  cost: 14, limit: 40, weight: 2, minFolk: 10, lose: 2, slow: 0.6, slowFor: 30 },
    theft:    { name: 'Theft',      what: 'Light fingers in the stores! Hire a lookout.', cost: 6, limit: 25, weight: 2, minXp: 30, stealShare: 0.12, stealMax: 40 },
    feud:     { name: 'A feud',     what: 'Two families are squabbling. Buy them supper.', cost: 8, limit: 40, weight: 2, minFolk: 8, slow: 0.7, slowFor: 45 },
    festival: { name: 'A festival', what: 'The town would love a feast day!',           cost: 15, limit: 35, weight: 2, happy: true, newcomers: 3, fasterFor: 60, faster: 1.35 },
  },
};
