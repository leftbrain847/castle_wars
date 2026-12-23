// Every figure in the game: one instanced mesh per kind, all painted by ONE material with a team colour per figure,
// and one more for the soft contact shadows underneath. Nothing is made while playing.
import * as THREE from 'three';
import { LAND_LOOK, SHADOW, teamColor } from '../config/render.js';
import { poseOf } from './blend.js';
import { unitGeometry } from './unit_shapes.js';

// How each kind takes the shared motions. move/turn: how much of the lunge and lean a body that shape can make.
// roll/lift: big things fall onto their side rather than their back. blob: shadow size across and along.
const MAN = { move: 1, turn: 1, alive: true, blob: [1, 1] };
const BODY = {
  cavalry: { move: 0.8, turn: 0.45, alive: true, roll: 1.45, lift: 0.35, blob: [1.1, 2.4] },
  elephant: { move: 0.6, turn: 0.25, alive: true, roll: 1.45, lift: 0.9, blob: [2.3, 3.4] },
  trebuchet: { move: 0, turn: 0.08, roll: 0.45, lift: 0, blob: [2.6, 3.8] },
  ram: { move: 1, turn: 0.08, roll: 0.45, lift: 0, blob: [2.2, 3.9] },
  cart: { move: 0, turn: 0.25, roll: 1.2, lift: 0.2, blob: [1.5, 2.6] },
  croc: { move: 0.5, turn: 0.2, alive: true, roll: Math.PI, lift: 0.3, blob: null, floats: true },
};

/** A soft dark disc lying flat: solid in the middle, gone at the rim (the fade is in the corner colours). */
function blobGeometry(seg = 14) {
  const pos = [0, 0, 0], col = [0, 0, 0, 1], idx = [];
  for (const [r, a] of [[0.55, 0.8], [1, 0]]) for (let k = 0; k < seg; k++) {
    const t = (k / seg) * Math.PI * 2;
    pos.push(Math.cos(t) * r, 0, -Math.sin(t) * r); col.push(0, 0, 0, a);
  }
  for (let k = 0; k < seg; k++) {
    const i = 1 + k, j = 1 + ((k + 1) % seg);
    idx.push(0, i, j, i, i + seg, j, j, i + seg, j + seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}

function instanced(geometry, material, cap, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, cap);
  mesh.name = name; mesh.count = 0; mesh.frustumCulled = false; // figures are culled one by one instead
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}
// send only the used part to the GPU; the range object is reused so nothing is made per frame
function send(attribute, range, count) {
  if (!count) return;
  range.count = count * attribute.itemSize;
  attribute.updateRanges.length = 0; attribute.updateRanges.push(range);
  attribute.needsUpdate = true;
}

export function createUnits({ kindNames, actNames, sides, C, plastic, shadow = SHADOW, waterLevel = LAND_LOOK.waterLevel, moatWater = () => null }) {
  const group = new THREE.Group(); group.name = 'units';
  const material = new THREE.MeshStandardMaterial({ roughness: plastic.roughness, metalness: plastic.metalness, vertexColors: true });
  const paint = sides.map((s) => new THREE.Color(teamColor(s.color)));
  const cap = C.cap, made = new Map(), counts = { total: 0 };

  const record = (name) => {
    if (made.has(name)) return made.get(name);
    const mesh = instanced(unitGeometry(name), material, cap, name);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    const body = BODY[name] || MAN;
    const r = { name, mesh, body, n: 0, painted: new Int16Array(cap).fill(-1), repaint: false,
      scale: body.alive ? C.scale : 1, matrices: { start: 0, count: 0 }, colors: { start: 0, count: 0 } };
    made.set(name, r); counts[name] = 0;
    return r;
  };
  // by the sim's kind number; 'none' is an empty slot and is never drawn
  const known = ['spear', 'sword', 'archer', 'cavalry', 'trebuchet', 'elephant', 'ram', 'captain', 'croc', 'worker', 'townsfolk', 'cart'];
  const byKind = kindNames.map((k) => (k === 'none' ? null : record(known.includes(k) ? k : 'sword')));
  const records = [...made.values()];

  const B = shadow.blob;
  const blobMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: B.opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const blob = instanced(blobGeometry(), blobMaterial, cap, 'blobs');
  const blobRange = { start: 0, count: 0 };
  group.add(blob);

  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), around = new THREE.Sphere(new THREE.Vector3(), 8);
  const at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, 'YXZ');
  const matrix = new THREE.Matrix4(), flat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pose = {};

  /** blended: {x,y,z,h[,actT]} from createBlend().at(); units: the sim's own arrays for kind, side and act. */
  function update(blended, n, units, t, camera) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const r of records) { r.n = 0; r.repaint = false; }
    let blobs = 0;
    const clock = blended.actT || units.actT;
    for (let i = 0; i < n; i++) {
      const r = byKind[units.kind[i]] === undefined ? made.get('sword') || null : byKind[units.kind[i]];
      if (!r || r.n >= cap) continue;
      const body = r.body, s = r.scale, x = blended.x[i], z = blended.z[i], h = blended.h[i];
      const y = body.floats ? moatWater(x, z) ?? Math.max(blended.y[i], waterLevel) : blended.y[i]; // a moat's water lies under the ground the rules see
      around.center.set(x, y + 2, z); // the margin keeps shadows that reach into the picture from popping
      if (!frustum.intersectsSphere(around)) continue;

      poseOf(actNames[units.act[i]], clock[i], t, i, pose);
      const sin = Math.sin(h), cos = Math.cos(h), px = pose.x * body.move * s, pz = pose.z * body.move * s;
      let rx = pose.rx * body.turn, rz = pose.rz * body.turn, ry = pose.ry * body.turn, py = pose.y * body.turn;
      if (pose.fall && body.roll) { rx = 0; rz = body.roll * pose.fall * (i & 1 ? 1 : -1); ry = 0; py = body.lift * pose.fall; }
      at.set(x + px * cos + pz * sin, y + py * s, z - px * sin + pz * cos);
      tilt.set(rx, h + ry, rz);
      matrix.compose(at, turn.setFromEuler(tilt), size.setScalar(s));
      const k = r.n++;
      r.mesh.setMatrixAt(k, matrix);
      const side = units.side[i] < paint.length ? units.side[i] : 0;
      if (r.painted[k] !== side) { r.painted[k] = side; r.mesh.setColorAt(k, paint[side]); r.repaint = true; }

      if (body.blob && blobs < cap) {
        // a fallen man's shadow stretches back under where he lies
        const lain = body.roll ? 0 : pose.fall, back = -0.9 * lain * s;
        at.set(x + back * sin, y + B.lift, z + back * cos);
        size.set(B.r * body.blob[0] * s, 1, B.r * body.blob[1] * s * (1 + 1.3 * lain));
        blob.setMatrixAt(blobs++, matrix.compose(at, flat.setFromAxisAngle(up, h), size));
      }
    }
    let total = 0;
    for (const r of records) {
      r.mesh.count = counts[r.name] = r.n; total += r.n;
      send(r.mesh.instanceMatrix, r.matrices, r.n);
      if (r.repaint) send(r.mesh.instanceColor, r.colors, r.n);
    }
    counts.total = total;
    blob.count = blobs;
    send(blob.instanceMatrix, blobRange, blobs);
  }

  function dispose() {
    for (const r of records) { r.mesh.geometry.dispose(); r.mesh.dispose(); }
    blob.geometry.dispose(); blob.dispose(); blobMaterial.dispose(); material.dispose();
    group.clear();
  }
  return { group, update, counts, dispose };
}
