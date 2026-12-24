// The town's buildings, each told apart from far off by its outline: the yurt's low dome, tents, the striped pavilion, gabled houses, the well's little roof, stalls,
// the thatched granary on stones, the long barracks, targets, stables and the workshop's crane. One geometry each, centred on its footprint, door towards +z.
//
//   const geo = castleBuilding(THREE, { shapePen }, { kind: 'house', level: 1, damage: 0, seed: 7 });
//   geo.userData.marks -> { door: [x, y, z], smoke: [x, y, z] | undefined, flag: [x, y, z] | undefined };  builtTo(geo, 0.5) shows it half built
import { castlePen } from './pen.js';
import { BUILDINGS } from './buildings_parts.js';
import { yurt, tent, pavilion } from './buildings_camp.js';
import { house, well, market, granary, barracks, range, stables, workshop } from './buildings_town.js';
import { elephant_yard } from './buildings_yard.js';

export { BUILDINGS };
const DRAW = { yurt, tent, pavilion, house, well, granary, market, barracks, range, stables, workshop, elephant_yard };

export function castleBuilding(THREE, { shapePen }, { kind = 'house', level = 0, damage = 0, seed = 1 } = {}) {
  if (!DRAW[kind]) throw new Error(`castle kit: no building '${kind}'`);
  const pen = castlePen(shapePen, { seed, level }), marks = DRAW[kind](pen, { damage, seed }), geo = pen.geometry(THREE);
  geo.userData.marks = marks; return geo;
}
