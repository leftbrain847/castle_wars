// The wave director: decides when the enemy attacks and with what, as the same orders a player gives.
import { ENEMY } from '../config/enemy.js';
import { KINDS } from '../config/battle.js';
import { castleSites } from '../map/index.js';
import { reach } from './ground.js';
import { copyUnlocks, earn } from './purse.js';
import { attackers, command, enlist, muster, sizeOf, warn } from './waves.js';
import { build, join, raid, settle } from './castles.js';

// One array, emptied and refilled every step: use the orders before calling directorStep again.
const orders = [];

export function directorInit(state) {
  if (state.director?.side !== undefined) return;
  const difficulty = ENEMY.difficultyPurse[state.difficulty] ? state.difficulty : ENEMY.difficulty;
  const side = raiderSide(state);
  side.xp = ENEMY.purse.start * ENEMY.difficultyPurse[difficulty];
  side.unlocked = new Set(); // filled every step by copyUnlocks
  state.director = {
    side: side.id, difficulty, rng: (Number(state.seed) ^ 0x5eed) | 0,
    founded: null,        // when the player's castle first appeared
    wave: 0,              // waves mustered so far
    size: sizeOf(1),      // size of the next wave, read by the HUD
    nextAt: 0,            // sim time the next wave musters, read by the HUD (0 until founded)
    lookAt: 0,
    style: null,          // style of the last wave, so it is not repeated
    coming: null,         // the wave that has been warned about
    waves: [],            // waves on the field
    pending: [], known: [], // squads just ordered, and squad ids from before that
    attackers: 0,         // soldiers in the attacks now on, garrisons left out
    attack: 'none',       // 'none' | 'small' | 'large', read by the town
  };
}

// The game may already have made the enemy side (the player picks its colour). If not, add one.
function raiderSide(state) {
  const found = state.sides.find((s) => !s.isPlayer);
  if (found) return found;
  const player = state.sides.find((s) => s.isPlayer);
  const side = {
    id: Math.max(...state.sides.map((s) => s.id)) + 1,
    name: ENEMY.name, isPlayer: false, castleId: null,
    color: ENEMY.colors.find((c) => c !== player.color),
  };
  state.sides.push(side);
  return side;
}

// The slow looks at the ground (tens of ms) are done once, in the step a castle is founded or a save is
// opened, and not in the middle of play. Both answers are remembered per map by the code that gives them.
const seen = new WeakSet();
function lookOver(map, castle) {
  seen.add(map);
  reach(map, castle);
  if (map.features) castleSites(map); // a bare test map has no sites
}

export function directorStep(state, dt) {
  orders.length = 0;
  const d = state.director;
  if (d?.side === undefined) return orders;
  copyUnlocks(state);
  const castle = state.castles.find((c) => c.side === 0);
  if (!castle) return orders;
  if (d.founded === null) {
    d.founded = state.t;
    d.nextAt = state.t + ENEMY.waves.first;
  }
  if (!seen.has(state.map)) lookOver(state.map, castle);
  earn(state, dt);
  const side = state.sides.find((s) => s.id === d.side);
  settle(state, side, castle, orders, dt);
  enlist(state, side, castle, orders);
  command(state, side, castle, orders);
  warn(state, side, castle, KINDS);
  raid(state, castle);
  const fielded = d.waves.length;
  muster(state, side, castle, KINDS, orders);
  if (d.waves.length > fielded) join(state, side, castle, orders);
  build(state, side, castle, orders);
  d.attack = d.waves.some((w) => w.size === 'large') ? 'large' : d.waves.length ? 'small' : 'none';
  d.attackers = attackers(d);
  return orders;
}
