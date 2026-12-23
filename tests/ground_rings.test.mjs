import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGroundRings } from '../src/render/ground_rings.js';
import { RINGS } from '../src/config/render.js';
const map = { height: (x) => x * 0.1 }, make = () => createGroundRings({ map, sides: [{ color: 'blue' }] }), shown = (g) => g.group.children.filter((m) => m.visible), squads = [{ id: 4, side: 0, n: 9, x: 5, z: 5, flag: { x: 30, z: 0 } }, { id: 5, side: 0, n: 0, x: 9, z: 9 }, { id: 6, side: 1, n: 9, x: 1, z: 1 }];

test('nothing chosen, nothing drawn; a chosen squad gets a ring and one at its flag', () => {
  const g = make(); g.update({ selected: -1, all: false }, squads, {}, 0); assert.equal(shown(g).length, 0); g.update({ selected: 4 }, squads, {}, 0); assert.equal(shown(g).length, 2); g.update({ selected: -1, all: true }, squads, {}, 0); assert.equal(shown(g).length, 2); g.update(null, squads, {}, 0); assert.equal(shown(g).length, 0);
});
test('a ring lies on the ground all the way round and has the building’s size', () => {
  const g = make(); g.update({ selected: -1, ghost: { kind: 'barracks', x: 10, z: 0, ok: true } }, [], { barracks: { r: 4.8 } }, 0); const p = shown(g)[0].geometry.attributes.position; let far = 0;
  for (let i = 0; i < p.count; i++) { assert.ok(Math.abs(p.getY(i) - (p.getX(i) * 0.1 + RINGS.over)) < 1e-4); far = Math.max(far, Math.hypot(p.getX(i) - 10, p.getZ(i))); } assert.ok(Math.abs(far - 4.8) < 0.01);
});
test('a bad spot is not drawn like a good one', () => { const g = make(), c = (ok) => { g.update({ selected: -1, site: { x: 0, z: 0, ok } }, [], {}, 0); return shown(g)[0].material.color.getHexString(); }; assert.notEqual(c(true), c(false)); });
