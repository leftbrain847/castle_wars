// Turning XP into a squad, and keeping each side's unlock list true to its buildings.
import { AGES } from '../config/ages.js';
import { KINDS } from '../config/battle.js';
import { BUILDINGS, LATER_RECRUITS, MUSTER, RECRUITS, TOWN, WALLS } from '../config/town.js';
import { castleOf, finished, missing, no, ok, outerRing, pay, sideOf } from './util.js';
import { crowding } from './crowd.js';

const KINDS_HERE = Object.keys(RECRUITS);
const opensAt = (spec) => AGES.findIndex((a) => a.id === spec.age);

/** What the table says about a kind: { name, what, from, needs, cost, squad }, or null while it can't be had by anyone. */
export function recruitSpec(state, kind) {
  if (typeof kind !== 'string') return null;
  if (Object.hasOwn(RECRUITS, kind)) return RECRUITS[kind];
  if (!Object.hasOwn(LATER_RECRUITS, kind) || !Object.hasOwn(KINDS, kind)) return null;
  const spec = LATER_RECRUITS[kind];
  return (state.clock?.age ?? 0) >= opensAt(spec) ? spec : null;
}
const kindsNow = (state) => [...KINDS_HERE, ...Object.keys(LATER_RECRUITS).filter((k) => recruitSpec(state, k))];

// The finished building that trains `kind` in this castle, or null if it or a need is lacking.
function trainer(castle, { from, needs }) {
  if (missing(castle, needs)) return null;
  return castle.buildings.find((b) => b.kind === from && b.done >= 1 && b.hp > 0) || null;
}

// Enemy sides also need the kind on their list, which follows what the player has unlocked.
const allowed = (side, kind) => side.isPlayer || side.unlocked.has(kind);

const needName = (n) => {
  if (n.startsWith('stage:')) return (WALLS[n.slice(6)]?.name ?? n.slice(6)).toLowerCase();
  return (BUILDINGS[n]?.name ?? n).toLowerCase();
};

/** Squads this side has standing, and how many its town can keep: { squads, limit }. */
export function armySize(state, castle) {
  const { base, peoplePerSquad, most, mostWithKeep } = MUSTER.army;
  let squads = 0;
  for (const q of state.squads) if (q.side === castle.side && q.n > 0) squads++;
  const fed = base + Math.floor(castle.town.people.length / peoplePerSquad);
  return { squads, limit: Math.min(fed, finished(castle, 'keep') ? mostWithKeep : most) };
}

/** The most squads a side's town can keep, asked by side as the HUD does. Undefined while it has no castle. */
export function armyLimit(state, sideId = 0) {
  const castle = castleOf(state, state.sides.find((q) => q.id === sideId)?.castleId);
  return castle ? armySize(state, castle).limit : undefined;
}

// Why this kind can't be had right now: { reason, why }, or null when it can.
function blocker(state, side, castle, kind) {
  const { from, needs = [], cost } = recruitSpec(state, kind);
  const block = (reason, why = MUSTER.why[reason]) => ({ reason, why });
  if (castle.town.away) return block('moving');
  const need = missing(castle, [from, ...needs]);
  if (need) {
    const name = needName(need);
    return block('locked', `Needs ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`);
  }
  if (!allowed(side, kind)) return block('locked', 'Not yet unlocked');
  if (side.isPlayer) {
    const { squads, limit } = armySize(state, castle);
    if (squads >= limit) return block('army_full');
  }
  if (!crowding(castle).canRecruit) return block('full');
  if (side.xp < cost) return block('xp');
  return null;
}

export function recruitOptions(state, castle) {
  const side = sideOf(state, castle);
  if (!side) return [];
  return kindsNow(state).map((kind) => {
    const { name, what, cost, squad } = recruitSpec(state, kind);
    const stop = blocker(state, side, castle, kind);
    return { kind, name, what, cost, squad, group: 'army', ok: !stop, why: stop?.why ?? '' };
  });
}

// Charges and answers where the squad forms up; the sim makes the squad itself.
export function recruit(state, castle, kind) {
  const spec = recruitSpec(state, kind);
  if (!spec) return no('unknown_kind');
  const side = sideOf(state, castle);
  if (!side) return no('no_side');
  const stop = blocker(state, side, castle, kind);
  if (stop) return no(stop.reason);
  const spot = musterSpot(state, castle, trainer(castle, spec));
  if (!spot) return no('no_ground');
  if (!pay(state, castle, spec.cost)) return no('xp');
  return ok({ kind, count: spec.squad, ...spot });
}

// Outside the gate nearest the training building; other gates, then angles beside them, if it is wet.
function musterSpot(state, castle, building) {
  const ring = outerRing(castle);
  const reach = ring.r + MUSTER.out + (castle.moat >= 1 ? TOWN.moatWidth : 0);
  const away = (a) => Math.hypot(castle.x + Math.sin(a) * ring.r - building.x, castle.z + Math.cos(a) * ring.r - building.z);
  const gates = ring.gates.length ? [...ring.gates].sort((a, b) => away(a) - away(b)) : [0];
  for (let k = 0; k <= MUSTER.tries; k++) {
    const turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * MUSTER.turn;
    for (const gate of gates) {
      const h = gate + turn;
      const x = castle.x + Math.sin(h) * reach;
      const z = castle.z + Math.cos(h) * reach;
      if (!state.map.isWater(x, z) && state.map.inside?.(x, z) !== false) return { x, z, h };
    }
  }
  return null;
}

// The player's list is what any of their castles can train. Enemy lists are copied from it elsewhere,
// so they are left alone, as are names RECRUITS does not own: a later age puts its units on every side's list itself.
export function refreshUnlocks(state, castle) {
  const side = sideOf(state, castle);
  if (!side?.isPlayer || castle.town.away) return;
  for (let i = 0; i < KINDS_HERE.length; i++) {
    const kind = KINDS_HERE[i];
    const want = anyTrains(state, side, kind);
    if (want === side.unlocked.has(kind)) continue;
    if (want) side.unlocked.add(kind);
    else side.unlocked.delete(kind);
  }
}

function anyTrains(state, side, kind) {
  for (const c of state.castles) if (c.side === side.id && c.town?.people && trainer(c, RECRUITS[kind])) return true;
  return false;
}
