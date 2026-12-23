// Where a new squad stands: its own clear place beside the castle, not on top of another squad.
import { MUSTER_PLACE as M, KIND_BY_ID } from '../config/battle.js';

/** Half the width of a squad's formation, roughly. */
const halfOf = (kind, count) => Math.max(M.halfMin, KIND_BY_ID[kind].spacing * Math.sqrt(count) * M.halfShare);

function taken(state, x, z, half) {
  for (const q of state.squads) {
    const gap = half + halfOf(q.kind, q.size) + M.gap;
    if (Math.hypot(q.x - x, q.z - z) < gap) return true;
    if (q.flag && Math.hypot(q.flag.x - x, q.flag.z - z) < gap) return true;
  }
  return false;
}

/** Dry, not too steep, on the map, all over the ground the squad covers. */
function standable(map, x, z, half) {
  for (let k = 0; k < 5; k++) { // the middle and four sides
    const px = x + (k === 1 ? half : k === 2 ? -half : 0);
    const pz = z + (k === 3 ? half : k === 4 ? -half : 0);
    if (map.inside?.(px, pz) === false || map.isWater(px, pz) || map.slope(px, pz) > M.maxSlope) return false;
  }
  return true;
}

/**
 * The clear place nearest to `at` (where the town sends them): along the same circle round the castle,
 * to both sides in turn, then further out. Falls back to `at`, so a squad that is paid for always comes.
 */
export function musterPlace(state, castle, kind, count, at) {
  const half = halfOf(kind, count);
  if (!castle) return at;
  const angle = Math.atan2(at.x - castle.x, at.z - castle.z);
  const near = Math.hypot(at.x - castle.x, at.z - castle.z);
  for (let row = 0; row < M.rows; row++) {
    const r = near + row * M.rowStep;
    const turn = M.along / Math.max(r, 1);
    for (let k = 0; k * turn <= Math.PI * 2; k++) {
      const h = angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * turn;
      const x = castle.x + Math.sin(h) * r;
      const z = castle.z + Math.cos(h) * r;
      if (standable(state.map, x, z, half) && !taken(state, x, z, half)) return { x, z, h };
    }
  }
  return at;
}
