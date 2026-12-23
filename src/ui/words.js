import { BUILDINGS, EXPAND, MOVE, MUSTER, TOWN, WALLS, WORKS } from '../config/town.js';

// Plain words for the reasons the rules give. Unknown reasons still say something true.
export const REASONS = {
  water: 'That’s open water.', slope: 'Too steep to build on.', off_map: 'That’s off the map.', no_ground: 'Too little flat ground here.',
  xp: 'Not enough XP yet.', cost: 'Not enough XP yet.', too_few_xp: 'Not enough XP yet.', no_xp: 'Not enough XP yet.',
  overlap: 'Something is already there.', outside: 'That’s outside the walls.', wall: 'Too close to the wall.', max: 'You have as many as you can use.', full: 'The town is full. Expand or move first.',
  too_close: 'Too close to where you are now.', too_small: 'That’s too small a step.', too_big: 'That’s as far as the wall can go.', moving: 'The town is already on the move.', crooked: 'Too little usable ground out there.',
  no_room: 'No room inside the walls. Expand or move.', blocks_gate: 'That would block the way to the gate.', near_gate: 'Too close to the gate.', on_wall: 'That’s on the wall.',
  bad_ground: 'That ground can’t be built on.', bad_spot: 'Pick a spot on the map.', at_max: 'You have as many as you can use.', not_next: 'Build the step before it first.', bad_ring: 'That wall can’t be built on.',
  army_full: 'You lead as many squads as you can. A keep lets you lead more.', field_full: 'The field is full. No more soldiers for now.', locked: 'You can’t train those yet.', finished: 'That’s already finished.', no_job: 'That job is gone.', no_problem: 'That’s already over.', not_now: 'Not just now.',
  not_playing: 'The game isn’t running.', no_castle: 'You need a castle first.', no_side: 'You need a castle first.', not_yours: 'That isn’t yours.', bad_order: 'That didn’t work. Try again.',
  not_ready: 'Not in the game yet.', not_available: 'Not in the game yet.', enemies_inside: 'Not while enemies are inside the walls.', already_founded: 'Your castle already stands.', not_your_squad: 'That squad isn’t yours.',
};
const TOWN_WORDS = [TOWN.why, MUSTER.why, EXPAND.why, MOVE.why];
const needs = (code) => { // needs_barracks, needs_stone
  if (typeof code !== 'string' || !code.startsWith('needs_')) return null;
  const k = code.slice(6), name = (BUILDINGS[k] ?? WALLS[k] ?? WORKS[k])?.name.toLowerCase() ?? k.replaceAll('_', ' ');
  return `Needs ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name} first.`;
};
/** A rule may answer with a code or with its own sentence. The town's own words win over the ones here. */
export const reason = (code) => (typeof code === 'string' && code.includes(' ') ? code : null) ?? TOWN_WORDS.find((w) => w && Object.hasOwn(w, code))?.[code] ?? REASONS[code] ?? needs(code) ?? 'That can’t be done right now.';
