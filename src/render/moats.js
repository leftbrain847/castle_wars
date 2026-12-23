// Moats on screen: the ditch is dug into the drawn ground, water lies in it, and a plank bridge crosses at every gate that
// has no gatehouse of its own (a gatehouse brings a drawbridge). The map the rules use is never touched.
import * as THREE from 'three';
import { MOATS } from '../config/render.js';
import { MOAT } from '../config/battle.js';
import { moatOf, isWet } from '../sim/moat.js';
import { moatLevels, levelAt, digMoat } from './moat_plan.js';

/** ground: { h (the drawn heights), reset(box), redraw(box) }. waterMaterial: the lakes' own, so no new shader. */
export function createMoats({ map, ground, waterMaterial }) {
  const group = new THREE.Group(), made = new Map(), planks = new THREE.MeshStandardMaterial({ color: MOATS.wood, roughness: 0.85, metalness: 0 }); group.name = 'moats';
  const water = (m, levels) => {
    const n = MOATS.around, rows = MOATS.across, pos = [], col = [], uv = [], nor = [], idx = [], c0 = new THREE.Color(MOATS.water);
    for (let i = 0; i <= n; i++) for (let k = 0; k < rows.length; k++) { const a = (i / n) * Math.PI * 2, r = m.r + rows[k][0] * (m.outer - m.inner) / 2, x = m.x + Math.sin(a) * r, z = m.z + Math.cos(a) * r; pos.push(x, levels[i % n], z); nor.push(0, 1, 0); uv.push(x / MOATS.tile, z / MOATS.tile); col.push(c0.r, c0.g, c0.b, rows[k][1]); }
    const w = rows.length; for (let i = 0; i < n; i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k, b = a + w; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, waterMaterial); mesh.receiveShadow = true; mesh.renderOrder = -1; return mesh;
  };
  const bridge = (m, gate) => {
    const long = m.outer - m.inner + MOATS.overlap * 2, box = new THREE.BoxGeometry(MOATS.bridge, 0.22, long).translate(0, 0, long / 2), hinge = new THREE.Mesh(box, planks), r = m.inner - MOATS.overlap, x = m.x + Math.sin(gate) * r, z = m.z + Math.cos(gate) * r;
    hinge.position.set(x, map.height(x, z) + 0.12, z); hinge.rotation.order = 'YXZ'; hinge.rotation.y = gate; const far = map.height(m.x + Math.sin(gate) * (m.outer + MOATS.overlap), m.z + Math.cos(gate) * (m.outer + MOATS.overlap)); hinge.userData.flat = -Math.atan2(far - map.height(x, z), long); hinge.castShadow = hinge.receiveShadow = true; return hinge;
  };
  const drop = (e) => { for (const o of [e.water, ...e.bridges]) if (o) { o.removeFromParent(); o.geometry.dispose(); } };
  const signOf = (state, c, m) => `${c.x.toFixed(1)},${c.z.toFixed(1)},${m.inner.toFixed(1)},${m.outer.toFixed(1)},${isWet(state, c)},${c.fill?.done >= 1 ? c.fill.angle.toFixed(2) : ''},${c.rings.map((r) => r.gates.map((g) => g.toFixed(2))).join('/')},${c.buildings.filter((b) => b.kind === 'gatehouse' && b.done >= 1).length}`;
  return {
    group,
    /** After each sim step. Digs only when a moat is finished, filled, or left behind. */
    update(state) {
      let changed = false; const live = new Set();
      for (const c of state.castles) { const m = moatOf(c); if (!m) continue; live.add(c.id); const sign = signOf(state, c, m), e = made.get(c.id); if (e?.sign === sign) continue; if (e) drop(e); made.set(c.id, { sign, box: e?.box, fresh: true, water: null, bridges: [], castle: c }); changed = true; }
      for (const [id, e] of made) if (!live.has(id)) { drop(e); if (e.box) { ground.reset(e.box); ground.redraw(e.box); } made.delete(id); changed = true; }
      if (changed) {
        for (const e of made.values()) if (e.box) ground.reset(e.box); // the ground as it was, then every moat dug again, so two that touch both stay
        for (const e of made.values()) {
          const c = e.castle, s = moatOf(c), m = { x: c.x, z: c.z, r: s.r, inner: s.inner, outer: s.outer, fill: c.fill?.done >= 1 ? { angle: c.fill.angle, half: MOAT.fillHalf } : null }, levels = moatLevels(map, m, MOATS), was = e.box; e.box = digMoat(ground.h, map, m, levels, MOATS); if (!e.fresh) continue; e.fresh = false; e.levels = levels; if (was) ground.redraw(was); ground.redraw(e.box);
          if (isWet(state, c)) { e.water = water(m, levels); group.add(e.water); }
          const housed = c.buildings.filter((b) => b.kind === 'gatehouse' && b.done >= 1).map((b) => Math.atan2(b.x - c.x, b.z - c.z)), outer = c.rings.reduce((a, b) => (b.r > a.r ? b : a));
          for (const g of outer.gates) if (!housed.some((a) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.15)) { const b = bridge(m, g); e.bridges.push(b); group.add(b); }
        }
      }
      for (const e of made.values()) for (const b of e.bridges) b.rotation.x = b.userData.flat * (e.castle.bridge ?? 1) - (1 - (e.castle.bridge ?? 1)) * MOATS.up;
    },
    /** The drawn ground was put back to the map's: dig every moat again at the next update. */
    again() { for (const e of made.values()) e.sign = ''; },
    /** The water's height in a moat at (x, z), or null where there is none. */
    waterAt(x, z) { for (const e of made.values()) { const m = moatOf(e.castle); if (!m || !e.levels) continue; const d = Math.hypot(x - e.castle.x, z - e.castle.z); if (d > m.inner - 1 && d < m.outer + 1) return levelAt(e.levels, Math.atan2(x - e.castle.x, z - e.castle.z)); } return null; },
    dispose() { for (const e of made.values()) drop(e); planks.dispose(); group.removeFromParent(); },
  };
}
