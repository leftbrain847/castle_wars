// The land past the edge has shading of its own, so nothing on the map's last row is stretched to the horizon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeMap } from '../src/map/index.js';
import { MARKS } from '../src/config/ground_marks.js';
import { beyondHeight, beyondMaterial } from '../src/render/ground_marks.js';

const ground = () => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (s) => Object.assign(s.uniforms, { uShape: { value: 'map' }, uDetail: { value: 'shared' }, uLight: { value: 'shared' } });
  m.customProgramCacheKey = () => 'land_ground';
  return m;
};

test('a slope at the edge dies away instead of running on for ever', () => {
  for (const seed of [222, 3333]) {
    const map = makeMap(seed), half = map.size / 2, out = MARKS.beyond.settle + 20;
    const spread = (far) => { const all = []; for (let t = -half; t <= half; t += 8) all.push(beyondHeight(map, t, -half - far) - beyondHeight(map, t + 8, -half - far)); return Math.max(...all.map(Math.abs)); };
    assert.ok(spread(out) < Math.max(1, spread(0)), `seed ${seed}`);
    assert.equal(beyondHeight(map, 40, -half), map.height(40, -half), 'it starts where the map stops');
  }
});

test('same shader as the ground, own shading, and the ground itself is left alone', () => {
  const map = makeMap(222), base = ground(), { material, dispose } = beyondMaterial(map, base), shader = { uniforms: {} };
  assert.notEqual(material, base);
  assert.equal(material.customProgramCacheKey(), base.customProgramCacheKey());
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uDetail.value, 'shared');
  const { uShape, uGrid } = shader.uniforms, n = uGrid.value.z, at = uShape.value.image.data;
  assert.ok(uShape.value.isDataTexture && at.length === n * n * 4);
  assert.ok(uGrid.value.x >= map.size / 2 + MARKS.beyond.rings.at(-1), 'shading must reach as far as the land does');
  // no stripe: far out, the lean of the ground changes along the way instead of staying what it was at the edge
  const lean = (x, z) => { const i = Math.round((x + uGrid.value.x) / uGrid.value.y), j = Math.round((z + uGrid.value.x) / uGrid.value.y); return THREE.DataUtils.fromHalfFloat(at[(j * n + i) * 4]); };
  let same = 0, all = 0;
  for (let x = -300; x <= 300; x += 8) for (let far = 200; far < 500; far += 60) { all++; if (Math.abs(lean(x, -320 - far) - lean(x, -320)) < 1e-4) same++; }
  assert.ok(same < all * 0.2, `${same} of ${all} points still lean as the edge does`);
  dispose();
});
