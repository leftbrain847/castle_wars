// The town: building, people, crowding, expanding, moving, problems. See docs/interfaces.md.
import { castleOf, no } from './util.js';
import { foundCastle } from './found.js';
import { build, cancel, refreshCastle } from './build.js';
import { peopleStep } from './people.js';
import { crowdStep } from './crowd.js';
import { recruit, refreshUnlocks } from './recruit.js';
import { expand } from './expand.js';
import { move, moveStep } from './move.js';
import { problemStep, solve } from './problems.js';

export { canFound, foundCastle } from './found.js';
export { build, buildOptions, canPlace, cancel, suggestSpot } from './build.js';
export { crowding } from './crowd.js';
export { armyLimit, armySize, recruit, recruitOptions, recruitSpec } from './recruit.js';
export { expand, expandReport } from './expand.js';
export { hurtCaravan, move, moveReport } from './move.js';
export { solve } from './problems.js';

// One order from the player's page or an enemy's director. Always answers { ok, reason? }.
export function townOrder(state, order, sideId = 0) {
  if (order.type === 'found') return foundCastle(state, sideId, order.x, order.z, order);
  const id = order.castle ?? state.sides.find((s) => s.id === sideId)?.castleId;
  const castle = castleOf(state, id);
  if (!castle) return no('no_castle');
  if (castle.side !== sideId) return no('not_yours');
  switch (order.type) {
    case 'build': return build(state, castle, order);
    case 'cancel': return cancel(state, castle, order);
    case 'recruit': return recruit(state, castle, order.kind);
    case 'expand': return expand(state, castle, order.r);
    case 'move': return move(state, castle, order.x, order.z);
    case 'solve': return solve(state, castle, order.problem);
    default: return no('unknown_order');
  }
}

export function townStep(state, dt) {
  if (state.status !== 'play') return;
  for (const castle of state.castles) {
    if (!castle.town?.people) continue;
    refreshCastle(state, castle);
    refreshUnlocks(state, castle);
    crowdStep(state, castle, dt);
    peopleStep(state, castle, dt);
  }
  moveStep(state, dt);
  problemStep(state, dt);
}
