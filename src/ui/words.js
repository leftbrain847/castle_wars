import { EXPAND, MOVE, MUSTER, TOWN } from '../config/town.js';

// Plain words for the reasons the rules give. Unknown reasons still say something true.
export const REASONS = {
  water: 'That’s open water.', slope: 'Too steep to build on.', off_map: 'That’s off the map.', no_ground: 'Too little flat ground here.',
  xp: 'Not enough XP yet.', cost: 'Not enough XP yet.', too_few_xp: 'Not enough XP yet.', no_xp: 'Not enough XP yet.',
  overlap: 'Something is already there.', outside: 'That’s outside the walls.', wall: 'Too close to the wall.', max: 'You have as many as you can use.', full: 'The town is full. Expand or move first.',
  too_close: 'Too close to where you are now.', too_small: 'That’s too small a step.', too_big: 'That’s as far as the wall can go.', moving: 'The town is already on the move.', crooked: 'Too little usable ground out there.',
  not_ready: 'Not in the game yet.', not_available: 'Not in the game yet.', enemies_inside: 'Not while enemies are inside the walls.', already_founded: 'Your castle already stands.', not_your_squad: 'That squad isn’t yours.',
};
const TOWN_WORDS = [TOWN.why, MUSTER.why, EXPAND.why, MOVE.why];
/** A rule may answer with a code or with its own sentence. The town's own words win over the ones here. */
export const reason = (code) => (typeof code === 'string' && code.includes(' ') ? code : null) ?? TOWN_WORDS.find((w) => w && Object.hasOwn(w, code))?.[code] ?? REASONS[code] ?? 'That can’t be done right now.';
