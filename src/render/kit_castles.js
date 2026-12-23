// Castles and caravans drawn with 3D_engine's castle kit, in place of castles.js: same call, plus frame() once a picture.
//   const castles = createCastles({ map, sides }); scene.add(castles.group);
//   castles.update(state);                 // after each sim step
//   castles.frame(camera, dt);             // every picture: draws new pieces a few ms at a time, picks detail, moves gates and flags
import * as THREE from 'three';
import { shapePen } from '../../vendor/3d_engine/shape_pen.js';
import { castleTexture, castleMaterial, castleLibrary, castleView, caravanView } from '../../vendor/3d_engine/kits/castle/index.js';
import { BUILDINGS, MOVE } from '../config/town.js';
import { teamColor } from '../config/render.js';

export const KIT_LOOK = { ms: 3, alarm: 38, towers: 2 }; // time a picture may spend drawing new pieces; metres outside the wall at which an enemy shuts the gates; a tower on every nth corner of a stone ring

export function createCastles({ map, sides }) {
  const group = new THREE.Group(), tex = castleTexture(THREE), lib = castleLibrary(THREE, { shapePen }), height = (x, z) => map.height(x, z), full = {}; let t = 0, stamp = 0, first = true, road = null;
  for (const k of Object.keys(BUILDINGS)) full[k] = BUILDINGS[k].hp;
  const paints = sides.map((s) => castleMaterial(THREE, tex, teamColor(s.color))), views = new Map();
  const near = (state, c, reach) => { const u = state.units; for (let i = 0; i < u.n; i++) if (u.kind[i] && u.side[i] !== c.side && u.hp[i] > 0 && Math.hypot(u.x[i] - c.x, u.z[i] - c.z) < reach) return true; return false; };
  return {
    group, views,
    update(state) {
      stamp++;
      for (const c of state.castles) {
        let v = views.get(c.id); if (!v) { v = castleView(THREE, lib, { material: paints[c.side], height, full, towers: KIT_LOOK.towers }); group.add(v.group); views.set(c.id, v); }
        v.stamp = stamp; v.at = c; v.sync(c); v.gate = near(state, c, (c.rings.at(-1)?.r ?? 14) + KIT_LOOK.alarm) ? 0 : 1;
      }
      for (const [id, v] of views) if (v.stamp !== stamp) { v.dispose(); views.delete(id); }
      if (state.caravan) { const c = state.castles.find((q) => q.id === state.caravan.castle); road ??= caravanView(THREE, { shapePen }, { material: paints[c?.side ?? 0], height, full: { cart: MOVE.cartHp, heart: MOVE.heartCartHp } }); if (!road.group.parent) group.add(road.group); }
      this.carts = state.caravan?.carts ?? [];
      if (first && views.size) { first = false; for (const v of views.values()) v.work(1e9); } // behind the title there is time
    },
    frame(camera, dt) {
      t += dt; for (const m of paints) m.userData.time.value = t; let ms = KIT_LOOK.ms;
      for (const v of views.values()) { const d = Math.hypot(camera.position.x - v.at.x, camera.position.y - map.height(v.at.x, v.at.z), camera.position.z - v.at.z); v.look(d); const t0 = performance.now(); if (ms > 0) v.work(ms); ms -= performance.now() - t0; v.update(dt); }
      if (road) { const lead = this.carts[0]; if (lead) road.look(Math.hypot(camera.position.x - lead.x, camera.position.y - map.height(lead.x, lead.z), camera.position.z - lead.z)); road.update(this.carts, dt); }
    },
    dispose() { for (const v of views.values()) v.dispose(); views.clear(); road?.dispose(); for (const m of paints) m.dispose(); tex.dispose(); group.removeFromParent(); },
  };
}
