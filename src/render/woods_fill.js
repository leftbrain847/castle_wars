// More trees for the picture only (lane MG): the map plants about 800 with room between them, which looks like an
// orchard from above. This closes the woods up where the map says they are thick. Nothing in the rules sees these.
//   const fill = createFill(map, list); group.add(fill.group); fill.clear(isGone); fill.update(camera, focus, squads, dt)
// They are drawn apart from the map's own trees so that round soldiers they can vanish altogether: visibility is never lost.
import { createToyTrees, plantForest } from '../../vendor/3d_engine/toy_trees.js';
import { WOODS } from '../config/woods.js';
import { smooth } from '../map/noise.js';

export function fillWoods(map, own, C = WOODS) {
  const { density } = map.forest, thick = new Float32Array(density.length);
  for (let k = 0; k < thick.length; k++) thick[k] = density[k] > C.from ? smooth(C.from, C.full, density[k]) : 0;
  const at = (x, z) => density[Math.round((z + map.size / 2) / map.cell) * map.n + Math.round((x + map.size / 2) / map.cell)];
  const cell = Math.max(4, C.keep), bins = new Map(), key = (i, j) => i * 100003 + j;
  for (const t of own) {
    const k = key(Math.floor(t.x / cell), Math.floor(t.z / cell));
    if (bins.has(k)) bins.get(k).push(t); else bins.set(k, [t]);
  }
  const crowded = (x, z) => {
    const a = Math.floor(x / cell), b = Math.floor(z / cell);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) if (bins.get(key(i, j))?.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < C.keep ** 2)) return true;
    return false;
  };
  const fill = plantForest(map, thick, { seed: map.seed ?? 1, spacing: C.spacing, keepOut: crowded, minHeight: (map.water?.level ?? 0) + 1.2, maxSlope: 0.4 })
    .filter((t) => at(t.x, t.z) > 0.05); // none on the bare strip beside a cliff, ramp or shore
  // the thickest places first, so a cap thins the edges and never the hearts
  fill.sort((a, b) => at(b.x, b.z) - at(a.x, a.z) || a.x - b.x || a.z - b.z);
  return fill.slice(0, C.most).map((t) => ({ ...t, s: t.s * C.scale, kind: at(t.x, t.z) < C.edge ? 'bush' : t.kind }));
}

export function createFill(map, own, C = WOODS) {
  const list = fillWoods(map, own, C), trees = createToyTrees(list, { seed: (map.seed ?? 1) + 13, config: C.trees }), ids = list.map((_, i) => i);
  const near = new Float32Array(24 * 3), eye = { x: 0, z: 0, r: C.focus };
  near.count = 0;
  return {
    group: trees.group, count: list.length, stats: trees.stats,
    /** isGone(tree): inside a castle, say. Fells those and plants the rest again. */
    clear(isGone) {
      for (let i = 0; i < list.length; i++) {
        const gone = isGone(list[i]);
        if (gone && ids[i] >= 0) { trees.remove(ids[i]); ids[i] = -1; } else if (!gone && ids[i] < 0) ids[i] = trees.add(list[i]);
      }
    },
    update(camera, focus, squads, dt) {
      let k = 0;
      for (let i = 0; i < squads.length && k < 24; i++) if (squads[i].n > 0) { near[k * 3] = squads[i].x; near[k * 3 + 1] = squads[i].z; near[k * 3 + 2] = C.squad; k++; }
      near.count = k; eye.x = focus.x; eye.z = focus.z;
      trees.update(camera, eye, near, dt);
    },
    dispose() { trees.dispose(); },
  };
}
