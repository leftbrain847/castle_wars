// Numbers for the headless bots that play the player's side (balance reports only, never in the game).
// Metres, seconds, XP.

export const BOT = {
  thinkS: 1,             // a bot looks and acts this often, at most
  backoffS: 15,          // after a refused order, leave that order alone this long
  backoffMaxS: 240,      // the wait doubles with each refusal, up to this
  refusedPerMinute: 8,   // this many refusals in a minute and the bot stops shopping for a while
  post: { in: 5, out: 4, apart: 9, rearBy: 6, min: 6 }, // where squads wait: inside a wall, outside open ground, side by side
  reflag: 6,             // a flag is only moved when its spot has moved this far
};

// plan: what it builds, in order, as [kind, how many wanted]. A kind the town does not offer is skipped;
//       one it cannot pay for yet is saved up for.
// army: share of spending that goes on soldiers; mix weighs the kinds.
// most: squads it hires in all (no limit when left out).
// meet: go and fight enemies this close to the keep (0 = only hold the posts).
export const BOTS = {
  idle: { plan: [], army: 0, mix: {}, meet: 0, moves: false },

  // Builds a barracks, hires one squad and then only watches.
  onlooker: {
    plan: [['barracks', 1]], army: 0.4, mix: { spear: 1 }, most: 1, meet: 0, moves: false,
  },

  // A first game: builds what the list shows first, hires a few men and leaves them where they stand.
  beginner: {
    plan: [['barracks', 1], ['tent', 2], ['stakes', 1], ['well', 1], ['range', 1]],
    army: 0.35, mix: { spear: 3, archer: 1 }, meet: 0, moves: false,
  },

  turtle: {
    plan: [['barracks', 1], ['stakes', 1], ['range', 1], ['palisade', 1], ['tent', 2], ['watchtower', 4],
      ['workshop', 1], ['stone', 1], ['tower', 4]],
    army: 0.45, mix: { archer: 4, spear: 1 }, meet: 0, moves: true,
  },

  builder: {
    plan: [['tent', 3], ['barracks', 1], ['stakes', 1], ['well', 1], ['market', 1], ['house', 3], ['granary', 1],
      ['range', 1], ['market', 2], ['palisade', 1], ['stables', 1], ['workshop', 1], ['stone', 1], ['keep', 1]],
    army: 0, warnedArmy: 1, mix: { spear: 2, archer: 2, sword: 2, cavalry: 1 }, meet: 30, moves: true,
  },

  fighter: {
    plan: [['barracks', 1], ['range', 1], ['tent', 2], ['stakes', 1], ['palisade', 1], ['stables', 1], ['workshop', 1],
      ['house', 2], ['keep', 1], ['elephant_yard', 1]],
    army: 0.85, mix: { spear: 2, sword: 3, archer: 2, cavalry: 3, elephant: 2, trebuchet: 1 }, meet: 110, moves: true,
    strong: 45,          // soldiers needed before it marches on an enemy castle
  },

  sensible: {
    plan: [['barracks', 1], ['tent', 2], ['range', 1], ['stakes', 1], ['well', 1], ['market', 1], ['watchtower', 2],
      ['house', 2], ['palisade', 1], ['granary', 1], ['stables', 1], ['workshop', 1], ['stone', 1], ['keep', 1]],
    army: 0.55, mix: { spear: 3, archer: 3, sword: 2, cavalry: 2, trebuchet: 1 }, meet: 55, moves: true,
    delayS: 4,           // how long it takes to notice a warning or a town problem
    solveShare: 0.5,     // pays for a problem that costs no more than this share of the XP in hand
    crowded: 0.8,        // expands when the town is this full
    faces: true,         // plants its flags on the side the attack is coming from
  },
};

// How a start is scored when the map has no site report of its own.
export const SITE = {
  grid: 13,              // candidate spots along each side of the map
  edge: 0.15,            // share of the map kept clear at each edge
  flatR: 30,             // room is measured inside this circle
  step: 6,               // metres between room samples
  farR: 40,              // height is measured against the land this far out
  highAt: 9,             // metres above the land that scores full marks for height
  waterFar: 150,         // water further off than this scores nothing
  weights: { height: 0.3, water: 0.25, room: 0.35, safe: 0.1 },
  tries: 6,              // other spots tried if the town refuses one
};

export const GAME = {
  minutes: 30,
  settleS: 60,           // the keep's lowest point is counted from here on
  sampleS: 60,           // how often XP is written down
  nearM: 80,             // no enemy this close (and nothing to buy) counts as quiet
  contactM: 40,          // a wave has arrived when one of its squads is fighting or this close to the keep
};

export const VERDICT = {
  earlyWave: 4,          // a keep that falls before this wave starts: impossible
  hardKeep: 0.35,        // keep knocked below this share: hard
  dullKeep: 0.9,         // keep never below this share: nothing was at stake
  costly: 4,             // losing this many squads means something was at stake, even with the keep untouched
  dullQuietS: 100,       // a quiet stretch longer than this drags
};
