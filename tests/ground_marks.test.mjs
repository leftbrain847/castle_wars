// Worn tracks, the tint by height and the land past the map's edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeMap } from '../src/map/index.js';
import { MARKS } from '../src/config/ground_marks.js';
import { groundMarks, trackLine, createBeyond } from '../src/render/ground_marks.js';

const maps = [1, 2, 3, 11, 222, 3333].map((seed) => makeMap(seed));

test('nearly every ramp gets a track, on ground people can walk, and little else is painted', () => {
  let ramps = 0, tracks = 0;
  for (const map of maps) {
    const { path } = groundMarks(map);
    let painted = 0;
    path.forEach((v, k) => {
      assert.ok(v >= 0 && v <= 1);
      if (v > 0) { painted++; assert.ok(map.walk[k], 'paint on a cliff or in water'); }
    });
    assert.ok(painted > 50 && painted < map.n * map.n * 0.05, `seed ${map.seed}: ${painted} points painted`);
    for (const p of map.features.plateaus) for (const r of p.ramps) {
      ramps++;
      const line = trackLine(map, p, r);
      if (!line) continue;
      tracks++;
      // it climbs: starts low, ends on top
      assert.ok(map.height(line.at(-1).x, line.at(-1).z) > map.height(line[0].x, line[0].z) + 2, `seed ${map.seed}: a track that does not climb`);
    }
  }
  assert.ok(tracks >= ramps * 0.9, `${tracks} tracks for ${ramps} ramps`);
});

test('the same map gives the same marks, and the map is not touched', () => {
  const map = makeMap(7), h = Float32Array.from(map.h), kinds = Uint8Array.from(map.kinds);
  assert.deepEqual(groundMarks(map).path, groundMarks(makeMap(7)).path);
  assert.deepEqual(map.h, h);
  assert.deepEqual(map.kinds, kinds);
});

test('the land beyond meets the edge, faces up, stays dry and uses the given material', () => {
  const material = new THREE.MeshBasicMaterial();
  for (const map of maps) {
    const { mesh, triangles, dispose } = createBeyond(map, material), p = mesh.geometry.attributes.position, at = mesh.geometry.index.array, half = map.size / 2;
    assert.equal(mesh.material, material);
    assert.ok(triangles < 8000, `${triangles} triangles`);
    let far = 0;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), out = Math.max(Math.abs(x), Math.abs(z)) - half;
      far = Math.max(far, out);
      assert.ok(Number.isFinite(y));
      if (out > 0) assert.ok(y > map.water.level + 1.5, 'low enough to turn to sand');
      else assert.ok(Math.abs(y - map.height(x, z)) < MARKS.beyond.tuck + 1e-4, 'a step at the seam');
    }
    assert.ok(far >= 460, 'ends before the haze does');
    for (let t = 0; t < at.length; t += 3) {
      const [a, b, c] = [at[t], at[t + 1], at[t + 2]];
      const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
      assert.ok(up > 0, 'a triangle faces down');
    }
    dispose();
  }
});
