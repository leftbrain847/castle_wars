// A whole castle on screen for about one draw: hand it the castle's plain state and it keeps up. Finished pieces are packed into one mesh; only what is being built, and gates,
// doors and bridges that move, are meshes of their own. New pieces are drawn a few milliseconds at a time (work), so nothing stutters when a tower is finished or a wall falls.
//
//   const lib = castleLibrary(THREE, { shapePen });                                   // once: every castle shares it
//   const view = castleView(THREE, lib, { material: castleMaterial(THREE, tex, '#2f6fde'), height: (x, z) => y });   scene.add(view.group);
//   view.sync(castle);                          // when the state changed (cheap when it didn't): { x, z, rings, buildings, town }, docs in plan.js
//   view.work(3); view.look(distance); view.update(dt);   // every frame: build for 3 ms, pick the level of detail, move gates and flags
//   view.gate = 1;                              // 0 shut, 1 open
//   view.posts                                  // [{ x, y, z, ry }]: where archers stand on walls and towers
import { CASTLE } from './config.js';
import { builtTo } from './pen.js';
import { planCastle } from './plan.js';
import { bakeShade } from './shade.js';
import { buildingSite, towerSite, wallSite } from './site.js';
import { WALLS } from './walls.js';
import { BUILDINGS } from './buildings.js';
import { CASTLE_MAKERS } from './makers.js';

// scaffolding round what is tall: towerSite's options, and the wall a wall's scaffold stands behind (metres from its middle line)
export const SITES = {
  tower: { round: 3.7, h: 9 }, watchtower: { round: 2.7, h: 7 }, gatehouse: { twin: [4.75, 0.8, 3.05], h: 9 }, keep: { w: 13, d: 11.6, h: 9 }, great: { w: 16.4, d: 14, h: 9 },
  wall: { stone: { out: 1.75 }, palisade: { out: 2.1 } },
};
export const VIEW = { near: 34, far: 105, slack: 6, start: 1, gateSpeed: 0.7, spare: 1.25, keep: 160 }; // metres to the castle's middle for each level; slack stops flicker; share of a gate's swing a second; room to grow; pieces kept for reuse

/** Draws each different piece once and keeps it. makers: more kinds, or other drawings of the kit's (makers.js). */
export function castleLibrary(THREE, deps, makers = {}) {
  const M = { ...CASTLE_MAKERS, ...makers }, store = new Map(), missing = new Set();
  const key = (p, level) => `${p.make}|${level}|${Object.values(p.o).join('|')}`;
  return {
    knows: (make) => { if (M[make]) return true; if (!missing.has(make)) { missing.add(make); console.warn(`castle kit: nothing draws '${make}'`); } return false; },
    peek: (p, level) => store.get(key(p, level)),
    get(p, level) { const k = key(p, level); let v = store.get(k); if (v) { store.delete(k); store.set(k, v); return v; } v = M[p.make](THREE, deps, { ...p.o, level }); bakeShade(v.geometry); store.set(k, v); if (store.size > VIEW.keep) store.delete(store.keys().next().value); return v; },
    /** the scaffolding round a thing of this kind, or along a wall piece (o: its options) -> a geometry, or null when there is none to show */
    site(kind, level, o) {
      const wall = kind === 'wall', k = `site|${kind}|${level}${wall ? `|${o.kind}|${o.length}|${o.seed % 2}` : ''}`; let g = store.get(k);
      if (g === undefined) {
        g = wall ? (SITES.wall[o.kind] ? wallSite(THREE, deps, { ...SITES.wall[o.kind], h: WALLS[o.kind].height, length: o.length, seed: o.seed, level }) : null)
          : SITES[kind] ? towerSite(THREE, deps, { ...SITES[kind], level, seed: 1 }) : BUILDINGS[kind]?.w ? buildingSite(THREE, deps, { ...BUILDINGS[kind], level, seed: 1 }) : null;
        if (g && !g.index.count) g = null; store.set(k, g);
      }
      return g;
    },
    get size() { return store.size; },
  };
}

/** Packs placed pieces into one geometry, reusing its arrays when they are big enough. rising: in build order across all of them, so a whole wall goes up together. */
const RISE = 8;
function pack(THREE, mesh, items, rising = false) {
  let nv = 0, ni = 0; for (const { g } of items) { nv += g.attributes.position.count; ni += g.index.count; }
  let G = mesh.geometry; const small = !G.index || G.attributes.position.count < nv || G.index.count < ni;
  if (small) {
    G.dispose(); G = mesh.geometry = new THREE.BufferGeometry(); const v = Math.ceil(nv * VIEW.spare) + 4, a = (A, n, norm) => new THREE.BufferAttribute(new A(v * n), n, norm);
    G.setAttribute('position', a(Float32Array, 3)); G.setAttribute('normal', a(Int8Array, 4, true)); G.setAttribute('uv', a(Float32Array, 2)); G.setAttribute('paint', a(Uint8Array, 4, true)); G.setIndex(new THREE.BufferAttribute(new Uint32Array(Math.ceil(ni * VIEW.spare) + 3), 1));
  }
  const P = G.attributes.position.array, N = G.attributes.normal.array, U = G.attributes.uv.array, C = G.attributes.paint.array, I = G.index.array, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let v = 0, i = 0;
  for (const { g, p, x0, y0, z0 } of items) {
    const a = g.attributes, p0 = a.position.array, n0 = a.normal.array, count = a.position.count, c = Math.cos(p.ry), s = Math.sin(p.ry), dx = p.x - x0, dy = p.y - y0, dz = p.z - z0;
    for (let k = 0; k < count; k++) {
      const q = (v + k) * 3, m = (v + k) * 4, x = p0[k * 3], z = p0[k * 3 + 2], X = x * c + z * s + dx, Y = p0[k * 3 + 1] + dy, Z = z * c - x * s + dz, nx = n0[k * 4], nz = n0[k * 4 + 2];
      P[q] = X; P[q + 1] = Y; P[q + 2] = Z; N[m] = nx * c + nz * s; N[m + 1] = n0[k * 4 + 1]; N[m + 2] = nz * c - nx * s;
      if (X < lo[0]) lo[0] = X; if (Y < lo[1]) lo[1] = Y; if (Z < lo[2]) lo[2] = Z; if (X > hi[0]) hi[0] = X; if (Y > hi[1]) hi[1] = Y; if (Z > hi[2]) hi[2] = Z;
    }
    U.set(a.uv.array, v * 2); C.set(a.paint.array, v * 4); const J = g.index.array; if (!rising) { for (let k = 0; k < J.length; k++) I[i + k] = J[k] + v; i += J.length; } v += count;
  }
  if (rising) { const steps = []; for (let r = 0; r < RISE; r++) { let first = 0; for (const { g } of items) { const S = g.userData.steps, J = g.index.array, n = S.length; for (let q = 0; q < n; q++) if (Math.floor((q * RISE) / n) === r) for (let k = q ? S[q - 1] : 0; k < S[q]; k++) I[i++] = J[k] + first; first += g.attributes.position.count; } steps.push(i); } G.userData.steps = steps; }
  for (const k of ['position', 'normal', 'uv', 'paint']) G.attributes[k].needsUpdate = true; G.index.needsUpdate = true; G.setDrawRange(0, ni);
  if (nv) { G.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); G.boundingSphere = G.boundingBox.getBoundingSphere(new THREE.Sphere()); } else G.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
  mesh.visible = nv > 0;
}

const WALLED = new Set(['wall', 'corner', 'gate']);

export function castleView(THREE, lib, { material, height = () => 0, full = {}, towers = 0 } = {}) {
  const group = new THREE.Group(), solid = CASTLE.levels.map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), material); m.castShadow = m.receiveShadow = true; m.visible = false; group.add(m); return m; });
  let plan = [], sign = '', level = VIEW.start, want = VIEW.start, version = 0, x0 = 0, y0 = 0, z0 = 0; const packed = CASTLE.levels.map(() => -1), growing = new Map(), rise = { mesh: null, key: '', level: -1, items: [], over: false }, moving = new Map(), idle = [], up = new THREE.Vector3(0, 1, 0), to = new THREE.Vector3();
  const name = (p) => `${p.make}|${p.x.toFixed(2)}|${p.z.toFixed(2)}|${p.ry.toFixed(3)}|${Object.values(p.o).join('|')}`;
  const spare = () => { const m = idle.pop() ?? new THREE.Mesh(new THREE.BufferGeometry(), material); m.castShadow = m.receiveShadow = m.visible = true; group.add(m); return m; }, retire = (m) => { m.removeFromParent(); m.geometry.dispose(); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); idle.push(m); }, drop = (e) => { retire(e.mesh); if (e.site) { retire(e.site); e.site = null; } };
  /** the same vertices with a draw range of its own */
  const share = (g) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.userData = g.userData; q.boundingSphere = g.boundingSphere; q.boundingBox = g.boundingBox; return q; };
  const view = {
    group, gate: 0, posts: [],
    /** The castle's state now. -> true when something changed */
    sync(castle) {
      const next = planCastle(castle, { height, full, towers }).filter((p) => lib.knows(p.make)), done = next.filter((p) => p.done >= 1), s = `${castle.x}|${castle.z}|${done.map(name).join()}`;
      x0 = castle.x; z0 = castle.z; y0 = height(x0, z0); group.position.set(x0, y0, z0); plan = next;
      const now = new Set(); rise.items = next.filter((p) => p.done < 1 && WALLED.has(p.make)); rise.over = !rise.items.length && !!rise.mesh; for (const p of next) if (p.done < 1 && !WALLED.has(p.make)) { const k = name(p); now.add(k); const e = growing.get(k); if (e) e.p = p; else growing.set(k, { p, mesh: null, level: -1 }); }
      for (const [k, e] of growing) if (!now.has(k)) { if (e.mesh) e.over = true; else growing.delete(k); } // it stays in sight until the packed mesh has it
      if (s === sign) return false; sign = s; version++; return true;
    },
    /** Draw missing pieces for about `ms` milliseconds. -> true when everything is up to date */
    work(ms = 3, now = () => performance.now()) {
      const end = now() + ms;
      for (const e of growing.values()) if (e.level !== want && !e.over) { const v = lib.get(e.p, want); if (!e.mesh) e.mesh = spare(); else e.mesh.geometry.dispose(); e.mesh.geometry = share(v.geometry); e.level = want; const g = lib.site(e.p.make, want); if (g) { e.site ??= spare(); e.site.geometry.dispose(); e.site.geometry = share(g); } else if (e.site) { retire(e.site); e.site = null; } /* scaffolding until it is finished */ if (now() > end) return false; }
      for (const e of growing.values()) if (e.mesh && !e.over) { builtTo(e.mesh.geometry, e.p.done); e.mesh.position.set(e.p.x - x0, e.p.y - y0, e.p.z - z0); e.mesh.rotation.y = e.p.ry; if (e.site) { e.site.position.copy(e.mesh.position); e.site.rotation.y = e.p.ry; } }
      if (rise.items.length) { // a wall going up is one mesh, however many pieces it has
        const key = rise.items.map(name).join(); if (key !== rise.key || rise.level !== want) { const items = []; for (const p of rise.items) { const had = lib.peek(p, want), v = lib.get(p, want); items.push({ g: v.geometry, p, x0, y0, z0 }); if (!had && now() > end) return false; } rise.mesh ??= spare(); for (const p of rise.items) if (p.make === 'wall') { const g = lib.site('wall', want, p.o); if (g) items.push({ g, p, x0, y0, z0 }); } // the ring's scaffolding rides in the same mesh
          pack(THREE, rise.mesh, items, true); rise.key = key; rise.level = want; }
        builtTo(rise.mesh.geometry, Math.max(1 / RISE, rise.items[0].done)); // the first course and the scaffold's foot show at once
      }
      if (packed[want] !== version) {
        const items = []; for (const p of plan) { if (p.done < 1) continue; const had = lib.peek(p, want), v = lib.get(p, want); items.push({ g: v.geometry, p, x0, y0, z0, v }); if (!had && now() > end) return false; } // carries on next time: pieces already drawn are kept
        pack(THREE, solid[want], items); packed[want] = version; settle(items);
      }
      if (level !== want || !solid[level].visible) { level = want; solid.forEach((m, i) => { m.visible = i === level && m.geometry.drawRange.count > 0; }); }
      return true;
    },
    /** Pick the level of detail from the camera's distance to the castle's middle. */
    look(distance) { const S = VIEW.slack, a = VIEW.near + (want === 0 ? S : -S), b = VIEW.far + (want === 2 ? -S : S); want = distance < a ? 0 : distance > b ? 2 : 1; return want; },
    /** Gates and bridges move towards `gate`. Allocates nothing. */
    update(dt) { for (const e of moving.values()) { const d = view.gate - e.at; if (!d) continue; e.at += Math.sign(d) * Math.min(Math.abs(d), VIEW.gateSpeed * dt); for (const q of e.parts) { q.at = e.at; place(q); } } },
    get triangles() { let t = solid[level].geometry.drawRange.count / 3; for (const e of growing.values()) if (e.mesh) t += (Math.min(e.mesh.geometry.drawRange.count, e.mesh.geometry.index.count) + (e.site?.geometry.index.count ?? 0)) / 3; if (rise.mesh) t += rise.mesh.geometry.drawRange.count / 3; for (const e of moving.values()) for (const q of e.parts) t += q.mesh.geometry.index.count / 3; return Math.round(t); },
    get level() { return level; },
    dispose() { for (const m of [...solid, ...idle]) m.geometry.dispose(); for (const e of [...growing.values(), ...[...moving.values()].flatMap((q) => q.parts)]) { e.mesh?.geometry.dispose(); e.site?.geometry.dispose(); } rise.mesh?.geometry.dispose(); growing.clear(); moving.clear(); group.removeFromParent(); },
  };
  function place(e) {
    const m = e.mesh, q = e.q, v = q.from + (q.to - q.from) * e.at * e.at * (3 - 2 * e.at);
    if (q.turn === 'x') m.rotation.x = v; else if (q.turn === 'y') m.rotation.y = v; else if (q.turn === 'slide') m.position.y = q.y + v;
    else { const [, by, bz] = q.end, c = Math.cos(v), s = Math.sin(v); to.set(q.end[0] - q.x, q.hinge[1] + by * c - bz * s - q.y, q.hinge[2] + by * s + bz * c - q.z); m.scale.y = to.length(); m.quaternion.setFromUnitVectors(up, to.divideScalar(m.scale.y || 1)); } // a chain follows its bridge
  }
  function settle(items) { // after packing: drop finished scaffolds, renew moving parts, note where soldiers stand
    for (const [k, e] of growing) if (e.over) { drop(e); growing.delete(k); }
    if (rise.over) { retire(rise.mesh); rise.mesh = null; rise.key = ''; rise.over = false; }
    const seen = new Set(); view.posts = [];
    for (const { p, v } of items) {
      const c = Math.cos(p.ry), s = Math.sin(p.ry); for (const q of v.geometry.userData.posts ?? []) view.posts.push({ x: p.x + q.x * c + q.z * s, y: p.y + q.y, z: p.z + q.z * c - q.x * s, ry: p.ry + (q.ry ?? 0) });
      if (!v.moving?.length) continue; const k = name(p); seen.add(k); let e = moving.get(k); if (!e) { moving.set(k, e = { frame: new THREE.Group(), at: view.gate, parts: [] }); group.add(e.frame); }
      e.frame.position.set(p.x - x0, p.y - y0, p.z - z0); e.frame.rotation.y = p.ry;
      while (e.parts.length > v.moving.length) retire(e.parts.pop().mesh);
      v.moving.forEach((q, i) => { let m = e.parts[i]?.mesh; if (m) m.geometry.dispose(); else m = spare(); e.frame.add(m); m.geometry = share(q.geometry); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1); m.position.set(q.x, q.y, q.z); e.parts[i] = { mesh: m, q, at: e.at }; place(e.parts[i]); });
    }
    for (const [k, e] of moving) if (!seen.has(k)) { for (const q of e.parts) retire(q.mesh); group.remove(e.frame); moving.delete(k); }
  }
  return view;
}
