// Castles and caravans on screen, drawn by the engine's castle kit from the plain state. Pieces are made a few
// milliseconds at a time, so finishing a tower never stops the game.
import * as THREE from 'three';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { castleTexture, castleMaterial, castleLibrary, castleView, caravanView } from '../../vendor/3d_engine/kits/castle/index.js';
import { CASTLES, teamColor } from '../config/render.js';
import { BUILDINGS } from '../config/town.js';

export function createStrongholds({ map, sides }) {
  const group = new THREE.Group(), lib = castleLibrary(THREE, { shapePen }), texture = castleTexture(THREE), paint = sides.map((s) => castleMaterial(THREE, texture, teamColor(s.color))), height = (x, z) => map.height(x, z);
  const full = Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, b.hp])), views = new Map(); let road = null, time = 0, trial = null;
  return {
    group,
    update(state) {
      for (const c of state.castles) { let v = views.get(c.id); if (!v) { v = castleView(THREE, lib, { material: paint[c.side] ?? paint[0], height, full, towers: CASTLES.towers }); views.set(c.id, v); group.add(v.group); } v.sync(c); v.at = c; }
      for (const v of views.values()) { // an enemy close to the wall shuts the gates, on screen as in the rules
        const r = Math.max(...v.at.rings.map((q) => q.r)) + CASTLES.gateShutsAt; let near = false;
        for (let i = 0; i < state.squads.length && !near; i++) { const q = state.squads[i]; near = q.side !== v.at.side && q.n > 0 && Math.hypot(q.x - v.at.x, q.z - v.at.z) < r; }
        v.gate = near ? 0 : 1;
      }
      for (const [id, v] of views) if (!state.castles.some((c) => c.id === id)) { v.group.removeFromParent(); v.dispose?.(); views.delete(id); }
    },
    /** Every frame. all: finish everything now (behind the title). */
    draw(dt, camera, caravan, side, all = false) {
      // behind the title one tent is drawn and taken away again, so the first castle finds its shaders ready
      if (trial) { trial.group.removeFromParent(); trial.dispose(); trial = null; }
      if (all && !views.size) { trial = castleView(THREE, lib, { material: paint[0], height }); trial.sync({ x: 0, z: 0, rings: [], buildings: [{ kind: 'tent', x: 0, z: 0, ry: 0, done: 1, hp: 60 }], town: { work: [] } }); trial.work(Infinity); trial.look(50); group.add(trial.group); }
      time += dt; for (const m of paint) if (m.userData.time) m.userData.time.value = time; const p = camera.position;
      for (const v of views.values()) { v.work(all ? Infinity : CASTLES.workMs); v.look(Math.hypot(p.x - v.at.x, p.y - map.height(v.at.x, v.at.z), p.z - v.at.z)); v.update(dt); }
      if (caravan?.carts) { if (!road) { road = caravanView(THREE, { shapePen }, { material: paint[side] ?? paint[0], height, full: { cart: CASTLES.cartHp, heart: CASTLES.heartHp } }); group.add(road.group); } road.look(Math.hypot(p.x - caravan.x, p.y, p.z - caravan.z)); road.update(caravan.carts, dt); road.group.visible = true; } else if (road) road.group.visible = false;
    },
    posts: (id) => views.get(id)?.posts ?? [],
    dispose() { for (const v of views.values()) { v.group.removeFromParent(); v.dispose?.(); } road?.dispose?.(); for (const m of paint) m.dispose(); texture.dispose(); group.removeFromParent(); },
  };
}
