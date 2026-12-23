// Castles and caravans on screen, drawn by the engine's castle kit from the plain state. Pieces are made a few
// milliseconds at a time, so finishing a tower never stops the game.
import * as THREE from 'three';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { castleTexture, castleMaterial, castleLibrary, castleView, caravanView } from '../../vendor/3d_engine/kits/castle/index.js';
import { CASTLES, teamColor } from '../config/render.js';
import { BUILDINGS } from '../config/town.js';

export function createStrongholds({ map, sides }) {
  const group = new THREE.Group(), lib = castleLibrary(THREE, { shapePen }), texture = castleTexture(THREE), paint = sides.map((s) => castleMaterial(THREE, texture, teamColor(s.color))), height = (x, z) => map.height(x, z);
  const full = Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, b.hp])), views = new Map(); let road = null, time = 0;
  return {
    group,
    update(state) {
      for (const c of state.castles) { let v = views.get(c.id); if (!v) { v = castleView(THREE, lib, { material: paint[c.side] ?? paint[0], height, full, towers: CASTLES.towers }); views.set(c.id, v); group.add(v.group); } v.sync(c); v.at = c; }
      for (const [id, v] of views) if (!state.castles.some((c) => c.id === id)) { v.group.removeFromParent(); v.dispose?.(); views.delete(id); }
    },
    /** Every frame. all: finish everything now (behind the title). */
    draw(dt, camera, caravan, side, all = false) {
      time += dt; for (const m of paint) if (m.userData.time) m.userData.time.value = time; const p = camera.position;
      for (const v of views.values()) { v.work(all ? Infinity : CASTLES.workMs); v.look(Math.hypot(p.x - v.at.x, p.y - map.height(v.at.x, v.at.z), p.z - v.at.z)); v.update(dt); }
      if (caravan?.carts) { if (!road) { road = caravanView(THREE, { shapePen }, { material: paint[side] ?? paint[0], height, full: { cart: CASTLES.cartHp, heart: CASTLES.heartHp } }); group.add(road.group); } road.look(Math.hypot(p.x - caravan.x, p.y, p.z - caravan.z)); road.update(caravan.carts, dt); road.group.visible = true; } else if (road) road.group.visible = false;
    },
    posts: (id) => views.get(id)?.posts ?? [],
    dispose() { for (const v of views.values()) { v.group.removeFromParent(); v.dispose?.(); } road?.dispose?.(); for (const m of paint) m.dispose(); texture.dispose(); group.removeFromParent(); },
  };
}
