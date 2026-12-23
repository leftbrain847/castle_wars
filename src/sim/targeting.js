// Who a unit goes for: the nearest enemy it can get at.
import { HASH_CELL, SQUAD, KIND_BY_ID, ARCHERY, WALL } from '../config/battle.js';
import { isAlive } from './state.js';
import { ctx, cellOf, isEnemy } from './ctx.js';
import { walledOff } from './walls.js';
import { inWard } from './garrison.js';

/** Extra range for standing higher; less for standing lower. */
export function rangeBonus(dy) {
  const h = Math.max(-ARCHERY.rangeHeightMax, Math.min(ARCHERY.rangeHeightMax, dy));
  return h * ARCHERY.rangePerM;
}

const look = { i: -1, best: -1, score: Infinity, radius: 0, ward: null };

function consider(state, j, melee, post, leash) {
  const u = state.units;
  const { i } = look;
  if (!isEnemy(state, u.side[i], u.side[j]) || !isAlive(u, j)) return;
  const d = Math.hypot(ctx.px[j] - ctx.px[i], ctx.pz[j] - ctx.pz[i]);
  // by true distance, never by which cells were searched: that would favour one way of facing
  if (d > look.radius) return;
  const kind = KIND_BY_ID[u.kind[i]];
  let score = d;
  if (!melee) {
    if (d > kind.range.max + rangeBonus(u.y[i] - u.y[j])) return;
    // too close to shoot: only if nothing else is in range
    if (d < kind.range.min) score += kind.range.max * 2;
  }
  if (score >= look.score) return;
  if (post && Math.hypot(ctx.px[j] - post.x, ctx.pz[j] - post.z) > leash) return;
  if (melee) {
    // nobody swims after a croc, and a garrison stays in
    if (KIND_BY_ID[u.kind[j]].name === 'croc' && d > kind.reach + KIND_BY_ID[u.kind[j]].radius) return;
    if (look.ward && !inWard(state, look.ward, ctx.px[j], ctx.pz[j])) return;
  }
  if (melee && walledOff(state, ctx.px[i], ctx.pz[i], ctx.px[j], ctx.pz[j])
    && !(look.ward && WALL.overKinds.includes(kind.name) && d <= kind.reach + kind.radius + WALL.over)) return;
  look.score = score;
  look.best = j;
}

/** Nearest enemy of unit i within `radius`, searching outward ring by ring. -1 if none. */
function search(state, i, radius, melee, post, leash) {
  const { cols, head, next } = ctx;
  look.i = i;
  look.radius = radius;
  look.best = -1;
  look.score = Infinity;
  const cx = cellOf(ctx.px[i]);
  const cz = cellOf(ctx.pz[i]);
  const rings = Math.ceil(radius / HASH_CELL);
  for (let ring = 0; ring <= rings; ring++) {
    if (look.score <= (ring - 1) * HASH_CELL) break; // nothing further out can be nearer
    for (let row = cz - ring; row <= cz + ring; row++) {
      if (row < 0 || row >= cols) continue;
      const edge = row === cz - ring || row === cz + ring;
      for (let col = cx - ring; col <= cx + ring; col += edge ? 1 : ring * 2) {
        if (col >= 0 && col < cols) {
          for (let j = head[row * cols + col]; j >= 0; j = next[j]) consider(state, j, melee, post, leash);
        }
      }
    }
  }
  return look.best;
}

/** The target unit i should have now, for its squad's orders. */
export function pickTarget(state, i, squad, info) {
  const kind = KIND_BY_ID[state.units.kind[i]];
  if (!squad.engaged || kind.reach <= 0) return -1;
  if (kind.range) return search(state, i, kind.range.max + rangeBonus(ARCHERY.rangeHeightMax), false, null, 0);
  // nobody to look for when the nearest enemy squad is far out of sight
  if (info.gap > kind.sight + SQUAD.chaseSlack) return -1;
  const post = squad.order === 'hold' ? (squad.post ? squad : (squad.flag ?? squad)) : null;
  look.ward = squad.ward === null || squad.ward === undefined ? null : squad;
  const found = search(state, i, kind.sight, true, post, SQUAD.leash);
  look.ward = null;
  return found;
}

/** An enemy close enough to strike right now, for those who are not looking for a fight. */
export function nearFoe(state, i) {
  return search(state, i, KIND_BY_ID[state.units.kind[i]].reach, true, null, 0);
}
