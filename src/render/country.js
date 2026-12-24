// The engine's ground and woods, fed from the game's own map. Same calls as land.js and trees.js, which stay as the
// plain versions (scripts/look.mjs still draws with them).
import { createLand as engineLand } from '../../vendor/3d_engine/land.js';
import { createToyTrees, groundUnder } from '../../vendor/3d_engine/toy_trees.js';
import { createDressing, scatterDressing } from '../../vendor/3d_engine/land_dressing.js';
import { COUNTRY, LAND_LOOK } from '../config/render.js';
import { KIND } from '../config/map.js';
import { beyondMaterial, createBeyond, groundMarks } from './ground_marks.js';
import { createMoats } from './moats.js';
import { createFill } from './woods_fill.js';
import { createShoreWater } from '../../vendor/3d_engine/shore_water.js';
import { createRipples } from './land.js';
import { gridSize, waterLevelOf } from './land_mesh.js';

export function createCountry(map) {
  const n = gridSize(map), sand = new Float32Array(n * n), rock = new Float32Array(n * n), of = COUNTRY.kinds;
  const paint = () => { for (let k = 0; k < n * n; k++) { const q = map.kinds[k]; sand[k] = q === KIND.sand ? of.sand : q === KIND.shore ? of.shore : q === KIND.bed ? of.bed : 0; rock[k] = q === KIND.rock ? of.rock : 0; } }; paint();
  const drawn = map.h.slice(); // what is drawn: moats are dug here, never in the map the rules use
  const marks = groundMarks(map), land = engineLand({ n, cell: map.cell, size: map.size, h: drawn }, { sand, rock, path: marks.path, seed: map.seed ?? 1, config: { ...marks.tint, waterLevel: waterLevelOf(map, LAND_LOOK), ...COUNTRY.land, colors: { ...marks.tint?.colors, ...COUNTRY.land.colors } } }), lakes = () => (map.features?.lakes ?? []).map(({ x, z }) => ({ kind: 'lake', level: waterLevelOf(map, LAND_LOOK), x, z })), water = createShoreWater({ n, cell: map.cell, size: map.size, h: map.h }, lakes(), { seed: map.seed ?? 1 }), ripples = createRipples(), far = beyondMaterial(map, land.material), beyond = createBeyond(map, far.material);
  land.group.add(water.group, beyond.mesh);
  const span = (b) => [b.x0, b.z0, b.x1, b.z1].map((v, i) => Math.max(0, Math.min(n - 1, (i < 2 ? Math.floor : Math.ceil)((v + map.size / 2) / map.cell))));
  const moats = createMoats({ map, waterMaterial: ripples.material, ground: { h: drawn, redraw: (box) => land.setHeights(box), reset(box) { const [i0, j0, i1, j1] = span(box); for (let j = j0; j <= j1; j++) drawn.set(map.h.subarray(j * n + i0, j * n + i1 + 1), j * n + i0); } } });
  land.group.add(moats.group);
  return {
    moats, group: land.group,
    update(camera, seconds) { land.update(camera); water.update(seconds); ripples.update(seconds); },
    rebuild(x0, z0, x1, z1) { paint(); const r = { x0, z0, x1, z1 }; const [i0, j0, i1, j1] = span(r); for (let j = j0; j <= j1; j++) drawn.set(map.h.subarray(j * n + i0, j * n + i1 + 1), j * n + i0); land.setHeights(r); land.setKinds(r); water.setHeights(); water.setBodies(lakes()); moats.again(); },
    dispose() { moats.dispose(); beyond.dispose(); far.dispose(); water.dispose(); ripples.dispose(); land.dispose(); },
  };
}

export function createWoods(map) {
  const T = map.forest?.trees ?? { n: 0 }, list = [], C = COUNTRY.trees;
  for (let i = 0; i < T.n; i++) { // the map says round or pine; a few of the round ones are drawn tall or as bushes, always the same ones
    const x = T.x[i], z = T.z[i], pick = (Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * 43758.5453) % 1;
    list.push({ x, y: map.height(x, z) - C.sink, z, kind: T.kind[i] === 1 ? 'pine' : pick < C.tall ? 'tall' : pick < C.tall + C.bush ? 'bush' : 'round', s: T.s[i] * C.scale, ry: pick * 97, ...groundUnder(map, x, z) });
  }
  const woods = createToyTrees(list, { seed: map.seed ?? 1 }), level = waterLevelOf(map, LAND_LOOK), stones = createDressing(scatterDressing(map, { waterLevel: level, seed: map.seed ?? 1, isWater: map.isWater }), { seed: map.seed ?? 1 }), ids = list.map((_, i) => i), near = new Float32Array(C.near * 3); let cleared = '';
  const fill = T.n ? createFill(map, list) : null; if (fill) woods.group.add(fill.group); // the picture's own trees: the rules never see these
  woods.group.add(stones.group); near.count = 0; let time = 0; const eye = { x: 0, z: 0, r: C.focus };
  return {
    group: woods.group, count: list.length,
    /** Fells the trees inside castles, and plants them again when a castle has moved away. */
    clear(castles) {
      let sig = ''; for (const c of castles) sig += `${c.id}:${c.x | 0},${c.z | 0},${Math.max(0, ...c.rings.map((r) => r.r)) | 0},${c.buildings.length};`;
      if (sig === cleared) return; cleared = sig;
      stones.setKeepOut(castles.map((c) => ({ x: c.x, z: c.z, r: Math.max(0, ...c.rings.map((r) => r.r)) + C.keepClear }))); // rocks and reeds too
      const isGone = (t) => castles.some((c) => Math.hypot(t.x - c.x, t.z - c.z) < Math.max(0, ...c.rings.map((r) => r.r)) + C.keepClear); fill?.clear(isGone);
      for (let i = 0; i < list.length; i++) {
        const t = list[i], gone = isGone(t);
        if (gone && ids[i] >= 0) { woods.remove(ids[i]); ids[i] = -1; } else if (!gone && ids[i] < 0) ids[i] = woods.add(t);
      }
    },
    /** squads: trees over soldiers fade as well as those where the player looks. */
    update(focus, camera, dt, squads = []) {
      let k = 0; for (let i = 0; i < squads.length && k < C.near; i++) if (squads[i].n > 0) { near[k * 3] = squads[i].x; near[k * 3 + 1] = squads[i].z; near[k * 3 + 2] = C.squad; k++; }
      near.count = k; eye.x = focus.x; eye.z = focus.z; woods.update(camera, eye, near, dt); fill?.update(camera, focus, squads, dt); time += dt; stones.update(camera, time);
    },
    dispose() { stones.dispose(); fill?.dispose(); woods.dispose(); },
  };
}
