// One sun with a soft shadow that follows where the player looks, a sky/ground fill, fog and tone mapping.
// The number of lights never changes, so nothing recompiles during play.
import * as THREE from 'three';
import { LIGHT, SHADOW } from '../config/render.js';

// a tiny sky painted into a few pixels, made once: enough for a sheen on plastic and water
function sky(renderer, env) {
  const w = 32, h = 16, data = new Float32Array(w * h * 4);
  const top = new THREE.Color(env.top), mid = new THREE.Color(env.horizon), low = new THREE.Color(env.ground), c = new THREE.Color();
  for (let j = 0; j < h; j++) {
    const up = ((j + 0.5) / h) * 2 - 1; // row 0 looks down
    c.copy(mid).lerp(up > 0 ? top : low, Math.min(1, Math.abs(up) * 1.6)).multiplyScalar(env.power);
    for (let i = 0; i < w; i++) data.set([c.r, c.g, c.b, 1], (j * w + i) * 4);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const gen = new THREE.PMREMGenerator(renderer), target = gen.fromEquirectangular(t);
  gen.dispose(); t.dispose();
  return target;
}

export function createLight(scene, renderer, { phone = false } = {}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = LIGHT.exposure;
  scene.background = new THREE.Color(LIGHT.sky);
  scene.fog = new THREE.Fog(LIGHT.sky, LIGHT.fog[0], LIGHT.fog[1]);
  const env = sky(renderer, LIGHT.env);
  scene.environment = env.texture;

  const hemi = new THREE.HemisphereLight(LIGHT.hemiSky, LIGHT.hemiGround, LIGHT.hemiPower);
  const sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
  const size = phone ? SHADOW.mapPhone : SHADOW.mapDesktop;
  sun.castShadow = true; sun.shadow.mapSize.set(size, size); sun.shadow.bias = SHADOW.bias;
  scene.add(hemi, sun, sun.target);

  const from = new THREE.Vector3(...LIGHT.sunFrom).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(from).normalize(), up = new THREE.Vector3().crossVectors(from, right);
  const at = new THREE.Vector3();
  let half = 0;
  return {
    sun, hemi,
    update(focus, dist) {
      const want = dist * SHADOW.span, steps = SHADOW.steps;
      let next = steps[steps.length - 1];
      for (let i = 0; i < steps.length; i++) if (steps[i] >= want) { next = steps[i]; break; }
      const texel = (2 * next) / size;
      if (next !== half) {
        half = next;
        const c = sun.shadow.camera;
        c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = half * 4 + 200;
        c.updateProjectionMatrix();
        sun.shadow.normalBias = SHADOW.normalBias * Math.max(1, texel / 0.09);
      }
      // move the shadow's box in whole texels across the sun's view, so shadow edges do not crawl as we pan
      at.set(focus.x, focus.y, focus.z);
      const x = at.dot(right), y = at.dot(up);
      at.addScaledVector(right, Math.round(x / texel) * texel - x).addScaledVector(up, Math.round(y / texel) * texel - y);
      sun.target.position.copy(at);
      sun.position.copy(at).addScaledVector(from, half * 2 + 100);
      sun.target.updateMatrixWorld();
      // seen from high up, the haze starts further off, so the whole map stays readable
      scene.fog.near = Math.max(LIGHT.fog[0], dist * 1.4);
      scene.fog.far = LIGHT.fog[1] + dist * 1.5;
    },
    dispose() {
      scene.remove(hemi, sun, sun.target); sun.shadow.map?.dispose(); env.dispose(); scene.environment = null;
    },
  };
}
