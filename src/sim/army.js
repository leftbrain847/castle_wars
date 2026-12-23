// How many squads a side may lead: one rule for the player and every enemy.
import { ARMY } from '../config/battle.js';

const hasKeep = (castle) => castle.buildings.some((b) => b.kind === 'keep' && b.done >= 1 && b.hp > 0);

export function armyLimit(state, side) {
  return state.castles.some((c) => c.side === side && hasKeep(c)) ? ARMY.withKeep : ARMY.squads;
}

export const squadsOf = (state, side) => state.squads.reduce((n, q) => n + (q.side === side ? 1 : 0), 0);
