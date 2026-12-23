// A town on the move, for a few draws: hand it the caravan's carts each frame and it draws bodies and rolling wheels, tilts them to the ground, and leaves a wreck where one is lost.
//
//   const road = caravanView(THREE, { shapePen }, { material: blue, height: (x, z) => y, full: { cart: 160, heart: 700 } }); scene.add(road.group);
//   road.look(distance); road.update(state.caravan?.carts ?? [], dt);        // carts: [{ kind, x, z, h, hp, heart }]
import { castleCart } from './carts.js';
import { bakeShade } from './shade.js';

export const CARAVAN = { // which load a building packs into; everything else is household goods
  load: { yurt: 'yurt', keep: 'yurt', tent: 'tent', granary: 'granary', trebuchet: 'siege', workshop: 'siege', empty: 'empty' }, other: 'goods',
  most: 16, near: 30, far: 95, slack: 5, battered: 0.6, base: 1.4, wreckFor: 45, // carts at once; metres for each level; share of strength; metres ahead and behind that tell the slope; seconds a wreck lies
};

export function caravanView(THREE, deps, { material, height = () => 0, full = {} } = {}) {
  const group = new THREE.Group(), store = new Map(), pools = new Map(), seen = new Map(), wrecks = [], at = new THREE.Object3D(), wheelAt = new THREE.Object3D(), m = new THREE.Matrix4(); let level = 1, tick = 0;
  at.rotation.order = wheelAt.rotation.order = 'YXZ';
  const cart = (load, damage) => { const k = `${load}|${damage}|${level}`; let c = store.get(k); if (!c) { c = castleCart(THREE, deps, { load, damage, level }); bakeShade(c.body); store.set(k, c); } return c; };
  const pool = (part, load, damage, geometry) => { const k = `${part}|${load}|${damage}|${level}`; let p = pools.get(k); if (!p) { p = new THREE.InstancedMesh(geometry, material, CARAVAN.most * (part === 'wheel' ? 4 : 1)); p.castShadow = p.receiveShadow = true; p.frustumCulled = false; p.count = 0; group.add(p); pools.set(k, p); } return p; };
  const add = (p, matrix) => { if (p.count < p.instanceMatrix.count) { p.setMatrixAt(p.count++, matrix); p.instanceMatrix.needsUpdate = true; } };
  function put(x, z, h, load, damage, roll) {
    const c = cart(load, damage), s = Math.sin(h), k = Math.cos(h), b = CARAVAN.base, y0 = height(x - s * b, z - k * b), y1 = height(x + s * b, z + k * b);
    at.position.set(x, (y0 + y1) / 2, z); at.rotation.y = h; at.rotation.x = -Math.atan2(y1 - y0, 2 * b); at.updateMatrix(); add(pool('body', load, damage, c.body), at.matrix);
    for (let i = 0; i < c.wheels.length; i++) { const w = c.wheels[i]; wheelAt.position.set(w.x, w.y, w.z); wheelAt.rotation.x = roll / c.radius; wheelAt.updateMatrix(); m.multiplyMatrices(at.matrix, wheelAt.matrix); add(pool('wheel', load, 0, c.wheel), m); }
  }
  const loadOf = (kind) => CARAVAN.load[kind] ?? CARAVAN.other;
  return {
    group, wrecks,
    look(distance) { const C = CARAVAN, a = C.near + (level === 0 ? C.slack : -C.slack), b = C.far + (level === 2 ? -C.slack : C.slack); level = distance < a ? 0 : distance > b ? 2 : 1; return level; },
    update(carts, dt) {
      tick++; for (const p of pools.values()) p.count = 0;
      for (let i = 0; i < carts.length; i++) {
        const c = carts[i]; let e = seen.get(c); if (!e) seen.set(c, e = { x: c.x, z: c.z, h: c.h, roll: 0, tick, load: loadOf(c.kind) }); const dx = c.x - e.x, dz = c.z - e.z;
        e.roll += dx * Math.sin(c.h) + dz * Math.cos(c.h); e.x = c.x; e.z = c.z; e.h = c.h; e.tick = tick; const most = c.hpMax ?? (c.heart ? full.heart : full.cart); put(c.x, c.z, c.h, e.load, most && c.hp < most * CARAVAN.battered ? 1 : 0, e.roll);
      }
      // a cart that is gone while others roll on was lost; when they have all gone, the town has arrived
      for (const [c, e] of seen) if (e.tick !== tick) { seen.delete(c); if (carts.length) wrecks.push({ x: e.x, z: e.z, h: e.h, load: e.load, t: CARAVAN.wreckFor }); }
      for (let i = wrecks.length - 1; i >= 0; i--) { const w = wrecks[i]; if ((w.t -= dt) <= 0) wrecks.splice(i, 1); else put(w.x, w.z, w.h, w.load, 2, 0); }
    },
    dispose() { for (const p of pools.values()) p.dispose(); for (const c of store.values()) { c.body.dispose(); c.wheel.dispose(); } pools.clear(); store.clear(); seen.clear(); group.removeFromParent(); },
  };
}
