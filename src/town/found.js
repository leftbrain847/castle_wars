// Planting the yurt: the first moment of a castle, for the player and for enemy castles alike.
import { BUILDINGS, TOWN } from '../config/town.js';
import { buildable, emit, makeRing, newTown, nextId, no, ok, sideOf } from './util.js';
import { refreshCastle } from './build.js';
import { addPeople } from './people.js';
import { measureGround } from './crowd.js';
import { goodGate } from './expand.js';

export function canFound(state, x, z) {
  if (!buildable(state.map, x, z)) return no(state.map.isWater(x, z) ? 'water' : 'steep');
  return ok();
}

// The gate and the yurt's door face `gateAngle` (heading: 0 looks along +z).
export function foundCastle(state, sideId, x, z, { gateAngle, xp = TOWN.startXp } = {}) {
  if (!Number.isFinite(gateAngle)) gateAngle = 0;
  const can = canFound(state, x, z);
  if (!can.ok) return can;
  const id = state.nextId++;
  const castle = {
    id, side: sideId, x, z, stage: 'yurt',
    rings: [makeRing(TOWN.startRing, [gateAngle])],
    moat: 0, crocs: 0, keepHp: BUILDINGS.yurt.hp, keepMax: BUILDINGS.yurt.hp, buildings: [], town: newTown(),
  };
  castle.buildings.push({ id: nextId(castle), kind: 'yurt', x, z, ry: gateAngle, done: 1, hp: BUILDINGS.yurt.hp });
  const gate = goodGate(state.map, castle, TOWN.startRing, gateAngle); // not into a lake or a cliff if there is a choice
  castle.rings[0].gates[0] = gate;
  castle.buildings[0].ry = gate;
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
