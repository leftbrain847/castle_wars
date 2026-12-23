// Every number of the battle sim. Metres, seconds, radians.
export const UNIT_CAP = 1200;
export const SHOT_CAP = 400;
export const STEP = 0.1;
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
  spear: kind(1, 'spear', { cost: 30, squad: 10, hp: 60, speed: 1.7, run: 3.6, reach: 2.6, dmg: 10, period: 1.4, armour: 2, radius: 0.55, sight: 35, xp: 6, spacing: 1.6 }),
  sword: kind(2, 'sword', { cost: 45, squad: 10, hp: 70, speed: 1.6, run: 3.4, reach: 1.6, dmg: 13, period: 1.1, armour: 3, radius: 0.55, sight: 35, xp: 8, spacing: 1.6 }),
  archer: kind(3, 'archer', { cost: 45, squad: 8, hp: 40, speed: 1.7, run: 3.6, reach: 1.2, dmg: 8, period: 2.5, armour: 0, radius: 0.55, sight: 70, range: range(6, 60), xp: 7, spacing: 1.7 }),
  cavalry: kind(4, 'cavalry', { cost: 90, squad: 6, hp: 120, speed: 3, run: 8, reach: 2.2, dmg: 18, period: 1.5, armour: 3, radius: 1, sight: 50, xp: 16, spacing: 2.8 }),
  trebuchet: kind(5, 'trebuchet', { cost: 110, squad: 1, hp: 250, speed: 0.8, run: 0.8, reach: 0, dmg: 120, period: 9, armour: 4, radius: 3, sight: 60, range: range(35, 130), xp: 40, spacing: 8 }),
  elephant: kind(6, 'elephant', { cost: 240, squad: 1, hp: 600, speed: 2, run: 5, reach: 4, dmg: 45, period: 2.5, armour: 5, radius: 2.2, sight: 45, xp: 60, spacing: 6 }),
  ram: kind(7, 'ram', { cost: 80, squad: 1, hp: 350, speed: 1, run: 1.4, reach: 3, dmg: 90, period: 3, armour: 6, radius: 2.2, sight: 30, xp: 30, spacing: 6 }),
  captain: kind(8, 'captain', { cost: 80, squad: 1, hp: 180, speed: 1.8, run: 3.8, reach: 1.8, dmg: 20, period: 1.2, armour: 5, radius: 0.6, sight: 50, xp: 40, spacing: 1.6 }),
  croc: kind(9, 'croc', { cost: 20, squad: 1, hp: 150, speed: 0.8, run: 4, reach: 2.2, dmg: 30, period: 2, armour: 4, radius: 1.4, sight: 15, xp: 12, spacing: 4 }),
  worker: kind(10, 'worker', { cost: 0, squad: 1, hp: 30, speed: 1.6, run: 3.2, reach: 1, dmg: 2, period: 1.5, armour: 0, radius: 0.5, sight: 20, xp: 2, spacing: 1.6 }),
});
export const KIND_BY_ID = Object.freeze(Object.values(KINDS));
