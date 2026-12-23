// Planting the yurt: the first moment of a castle, for the player and for enemy castles alike.
import { BUILDINGS, TOWN } from '../config/town.js';
import { buildable, castleOf, emit, newTown, nextId, no, ok, sideOf } from './util.js';
import { refreshCastle } from './build.js';
import { addPeople } from './people.js';
import { measureGround } from './crowd.js';

export function canFound(state, x, z) {
  if (!buildable(state.map, x, z)) return no(state.map.isWater(x, z) ? 'water' : 'steep');
  return ok();
}

// gate faces `gateAngle` (heading: 0 looks along +z).
export function foundCastle(state, sideId, x, z, { gateAngle = 0, xp = TOWN.startXp } = {}) {
  const can = canFound(state, x, z);
  if (!can.ok) return can;
  let id = 0;
  while (castleOf(state, id)) id++;
  const castle = {
    id, side: sideId, x, z, stage: 'yurt',
    rings: [{ r: TOWN.startRing, wall: 'none', gates: [gateAngle], hp: 0 }],
    moat: 0, crocs: 0, keepHp: BUILDINGS.yurt.hp, buildings: [], town: newTown(),
  };
  castle.buildings.push({ id: nextId(castle), kind: 'yurt', x, z, ry: gateAngle, done: 1, hp: BUILDINGS.yurt.hp });
  state.castles.push(castle);
  const side = sideOf(state, castle);
  side.castleId ??= id;
  side.xp = (side.xp || 0) + xp;
  addPeople(state, castle, TOWN.startFolk);
  measureGround(state, castle);
  refreshCastle(state, castle);
  emit(state, 'founded', x, z, { castle: id });
  return ok({ castle: id });
}
