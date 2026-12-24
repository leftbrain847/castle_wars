import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createArmies, drawnAs } from '../src/render/armies.js';
import { MACHINES } from '../src/config/render.js';
import { KIND_BY_ID } from '../src/config/battle.js';
import { ACT } from '../src/sim/state.js';
const at = '../vendor/3d_engine/kits/castle/soldiers/', load = (p) => { const u = new URL(at + p, import.meta.url), bin = readFileSync(new URL(u.href.replace('.json', '.bin'))); return [JSON.parse(readFileSync(u, 'utf8')), new Uint8Array(bin).buffer]; };

test('every kind of unit is drawn by an army or listed as a machine, once', () => {
  const files = { foot: load('assets/army.json'), riders: load('cavalry/assets/cavalry.json'), people: load('people/assets/people.json') }, slots = KIND_BY_ID.length, F = () => new Float32Array(slots), zero = { kind: [], n: 0 };
  const A = createArmies({ files, kinds: KIND_BY_ID, acts: Object.keys(ACT).sort((a, b) => ACT[a] - ACT[b]), blows: { attack: 0.5, shoot: 0.5, engine: 0.5 }, sides: [{ color: 'blue' }], slots, folkSlots: 1 }), camera = new THREE.PerspectiveCamera(40, 1, 1, 500); camera.position.set(0, 20, 40); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  for (const m of MACHINES) assert.ok(KIND_BY_ID.some((k) => k.name === m), `${m} is not a kind`);
  const drawn = (k) => { const units = { kind: new Uint8Array(slots), side: new Uint8Array(slots), act: new Uint8Array(slots), actT: F(), speed: F() }; units.kind[0] = k; A.draw({ x: F(), y: F(), z: F(), h: F() }, 1, units, {}, zero, 0.1, camera, 900); return [A.foot, A.riders, A.people].reduce((n, a) => { a.group.traverse((o) => { n += o.isInstancedMesh ? o.count : o.geometry?.isInstancedBufferGeometry ? o.geometry.instanceCount : 0; }); return n; }, 0); };
  const none = drawn(0); for (let k = 1; k < slots; k++) { const n = drawn(k) - none, name = KIND_BY_ID[k].name; if (MACHINES.includes(name)) assert.equal(n, 0, `${name} would be drawn twice`); else assert.ok(n > 0, `${name} is not drawn`); }
  A.dispose();
});

test('a kind without a figure of its own is drawn as its stand-in', () => {
  const known = ['spear', 'sword', 'archer'], men = { kind: (n) => known.indexOf(n) };
  assert.equal(drawnAs(men, 'archer'), 2); assert.equal(drawnAs(men, 'handgunner'), 2); assert.equal(drawnAs(men, 'nobody_yet'), 1);
  assert.equal(drawnAs({ kind: (n) => (n === 'handgunner' ? 7 : 2) }, 'handgunner'), 7, 'its own figure wins once it is there');
});
