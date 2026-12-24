// Every number a player can feel about the enemy. Seconds, metres, XP.

// Kinds the raiders may field even before the player has unlocked anything,
// so that never building a barracks does not mean never being attacked.
export const ALWAYS = ['spear'];

export const ENEMY = {
  name: 'raiders',
  // Used only if the game has not already made an enemy side: the first colour the player did not pick.
  colors: ['#b3261e', '#2b2b2b', '#6a3fa0'],

  difficulty: 'normal',                                  // used when the game gives none
  difficultyPurse: { easy: 0.7, normal: 1, hard: 1.4 },  // multiplies the enemy's XP, nothing else

  purse: {
    start: 54,          // XP in hand on the first day
    perMinute: 34,      // XP earned each minute once the player has a castle
    risePerMinute: 6,   // the income itself grows by this much every minute
    maxPerMinute: 260,  // and stops growing here
  },

  waves: {
    first: 75,           // first attack, this long after the castle is founded
    gap: [106, 126],     // then one attack every so often (random in this range)
    waitForLast: 140,    // the next attack waits for the last one to be beaten, up to this long after it set out
    gapShrink: 8,        // each wave the gap gets this much shorter
    gapFloor: 85,        // but never shorter than this
    largeEvery: 4,       // every 4th wave is a large one
    spend: { small: 0.65, large: 1 },      // share of the purse a wave may spend
    squadsAtFirst: 2,    // most squads in wave 1
    squadsPerWave: 0.6,  // how fast that limit grows at first
    squadsLater: 0.08,   // and how much faster it grows with every wave: gentle early, heavy late
    squadsMax: 14,       // most squads in any one wave
    squadsAlive: 18,     // most enemy squads alive at once
    soldiersAlive: 180,  // most enemy soldiers alive at once
    retry: 5,            // when it cannot pay or has no room, it looks again this often
    nearShare: 0.35,     // they come from this share of the map's edge, the part with the shortest walk
    warn: { small: 25, large: 40 },        // warning before the enemy shows up
    maxTime: 360,        // an attack counts as over after this long
    splitFrom: 8,        // large waves from this wave on may come from two sides
    splitChance: 0.5,
  },

  // Kinds only brought against real walls, and never on their own.
  siege: ['trebuchet'],
  siegeWalls: ['palisade', 'stone'],
  siegeMax: 2,           // most siege engines in one wave
  rearKinds: ['archer', 'trebuchet'],      // these wait a little behind at the rally point

  richLikes: 1.5,        // with XP to spare and few places left, dearer soldiers are liked this much more

  // Wave styles. `lead` is bought first and must be unlocked; `mix` weighs the rest.
  // `weight` is how often the style is picked. The same style never comes twice running if another fits.
  openingStyle: 'spear_rush',             // wave 1 is always this
  tastes: {
    spear_rush: { weight: 3, lead: 'spear', mix: { spear: 4, sword: 1 } },
    sword_line: { weight: 2, lead: 'sword', mix: { sword: 3, spear: 2, archer: 1 } },
    archers_and_spears: { weight: 3, lead: 'archer', mix: { spear: 3, archer: 2 } },
    horse_raid: { weight: 2, lead: 'cavalry', mix: { cavalry: 4, spear: 1 } },
    siege: { weight: 3, lead: 'trebuchet', mix: { trebuchet: 1, sword: 2, spear: 2, archer: 1 } },
    elephants: { weight: 2, lead: 'elephant', mix: { elephant: 1, spear: 3, sword: 2 } },
  },

  march: {
    standOff: 60,        // the enemy gathers this far outside the outer wall
    climb: 3.5,          // a castle this many metres above them is climbed to in marching order first
    belowHigh: 20,       // they gather this much further out below high ground, away from the archers
    rearBehind: 12,      // archers and siege gather this much further back
    spacing: 14,         // room between squads standing side by side
    arrive: 20,          // a squad this close to its spot has arrived
    arrivedShare: 0.7,   // they charge when this share has arrived
    timeout: 180,        // or after this long, whatever has arrived
    pushEvery: 12,       // how often attackers who have stopped are sent in again
    atWalls: 12,         // this close to the keep they have arrived
    lookEvery: 0.5,      // how often squad positions are checked
  },

  ground: {
    cell: 8,             // size of one square when looking for a way to the castle
    maxSlope: 0.6,       // steeper than this cannot be walked (rise over run)
  },
};

// Enemy castles: when they appear, how they grow and raid, and what taking one pays.
export const CASTLES = {
  first: 300,            // first enemy castle, this long after the player founds
  every: [270, 330],     // then one about this often (random in this range)
  max: 3,                // most enemy castles standing at once
  retry: 45,             // no good spot, or the spot was refused: try again after this long

  site: {
    near: 150, far: 300,   // distance from the player's castle
    edge: 40,              // kept this far inside the map's edge
    apart: 100,            // room between two enemy castles
    clear: 24,             // the ground must be dry and gentle out to this radius
    maxSlope: 0.2,         // rise over run; steeper is not built on
    fromSquads: 70,        // and this far from any of the player's squads
    choice: 3,             // picked from this many of the map's best sites
    samples: 24,           // spots compared each time
    highPull: 0.5,         // how much each metre of height favours a spot
    forgetNear: 20,        // a refused spot is not tried again within this distance
  },

  income: 20,            // extra XP a minute each standing enemy castle earns its side

  // Growth and garrisons have a budget of their own, so the waves are never starved:
  // all that the castles earn, plus this share of the ordinary income while any stands.
  // The waves leave that much in the purse.
  share: 0.25,
  richAt: 600,           // with more than this left for attacks, the enemy puts more into its castles:
  richPerMinute: 120,    // this much more each minute
  fundMax: 400,          // the most that budget saves up

  raises: { stakes: 'stakes', palisade: 'palisade', stone: 'stone', keep: 'keep', moat: 'moat', great_castle: 'great' },

  grow: {
    first: 20,           // first building, this long after the castle appears
    every: 30,           // then at most one order this often
    tries: 3,            // refused this many times, it moves on to the next thing
    retry: 20,           // wait after a refusal; doubles with each refusal in a row
    maxWait: 300,        // but never waits longer than this
    patience: 240,       // gives up saving for one thing after this long
    // In order, then round again. Names and prices are the town's (src/config/town.js).
    plan: [
      { kind: 'barracks' },
      { kind: 'stakes' },
      { kind: 'tent' },
      { kind: 'watchtower' },
      { kind: 'range' },
      { kind: 'palisade' },
      { kind: 'house' },
      { kind: 'watchtower' },
      { kind: 'expand', step: 10 },
      { kind: 'stakes' },
      { kind: 'workshop' },
      { kind: 'stone' },
      { kind: 'house' },
      { kind: 'keep' },
    ],
  },

  garrison: {
    squads: 1,                          // squads kept beside each castle; they count toward the side's limit
    kinds: ['spear', 'archer', 'sword'], // taken in turn, skipping the locked ones
    every: 30,                          // wait between two recruits at one castle
    out: 8,                             // they stand this far outside the outer ring
  },

  raid: {
    chance: 0.5,         // a small wave sets out from an enemy castle instead of the map's edge
    out: 20,             // gathering this far outside its ring
    join: 1,             // garrison squads from each castle that march with a large wave
  },

  jackpot: {
    base: 150,           // XP for taking an enemy castle
    perStage: 75,        // plus this for each stage it had grown
    purseShare: 0.35,    // plus this share of the enemy's purse, taken from them
  },

  ruinsKept: 8,          // fallen castles remembered for drawing
};
