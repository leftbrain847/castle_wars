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
    start: 60,          // XP in hand on the first day
    perMinute: 42,      // XP earned each minute once the player has a castle
    risePerMinute: 4,   // the income itself grows by this much every minute
    maxPerMinute: 200,  // and stops growing here
  },

  waves: {
    first: 75,           // first attack, this long after the castle is founded
    gap: [110, 135],     // then one attack every so often (random in this range)
    waitForLast: 140,    // the next attack waits for the last one to be beaten, up to this long after it set out
    gapShrink: 3,        // each wave the gap gets this much shorter
    gapFloor: 80,        // but never shorter than this
    largeEvery: 4,       // every 4th wave is a large one
    spend: { small: 0.65, large: 1 },      // share of the purse a wave may spend
    squadsAtFirst: 2,    // most squads in wave 1
    squadsPerWave: 1.1,  // how fast that limit grows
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
