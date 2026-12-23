// Battle effects in very few draws: soft dust and smoke, stone chips and splinters, water splashes, arrows and stones in
// flight and arrows left in the ground. Particles are written once, when they are born, into ring buffers; the vertex
// shader works out everything else from time, so a frame costs one uniform on the CPU. Spawns make no arrays or objects.
//
//   const fx = createBeastFx({ sides: ['#2f6fde', '#d8432f'] }); scene.add(fx.group);
//   fx.update(dt);                                                  // once a frame
//   fx.dust(x, y, z, { size, amount, color, dx, dz });              // feet, wheels, a landing (y is the ground)
//   fx.smoke(x, y, z, { size, amount, color, dx, dz });
//   fx.impact(x, y, z, { kind: 'stone', power, nx, ny, nz, groundY });   // 'stone' | 'wood' | 'earth'
//   fx.splash(x, y, z, { size });                                   // y is the water
//   fx.trail(x, y, z, { size, color });                             // one puff behind a stone
//   fx.shots.begin(); fx.shots.arrow(x, y, z, dx, dy, dz, side); fx.shots.stone(x, y, z, side, size, spin); fx.shots.end();
//   fx.shots.stuck(x, y, z, dx, dy, dz, side);                      // (x, y, z): where it went in; (dx, dy, dz): its flight
//   const s = lob(from, to, { speed: 30 }); lobAt(s, t, out);       // a path that lands on `to`
//
// Draws: puffs (with drops and rings), chips (with splinters), arrows, stones, stuck arrows. Metres, y up.
import * as THREE from 'three';

/** Every number. Colours are sRGB hex (or 0xrrggbb in a call). */
export const BEAST_FX = {
  gravity: 9.81, ground: 0, shadows: false,               // ground: where chips rest unless a call says; shadows: chips cast them
  sides: ['#2f6fde', '#d8432f'], roughness: 0.42, metalness: 0.02,
  cap: { puffs: 900, chips: 600, arrows: 600, stones: 40, stuck: 200 },
  most: 4,                                                // the most `amount` or `power` one call takes
  // the light puffs are drawn with (they are not lit by the scene): set it to the game's sun and sky
  light: { sun: [-40, 48, 32], sunColor: '#fff3df', sunStrength: 0.95, skyColor: '#dfe8ff', skyStrength: 0.56, groundColor: '#a08a66' },
  puff: {
    lumps: 0.62, soft: 0.5,                               // how ragged the edge is, and where it starts to fade
    groundFade: 0.3,                                      // of its radius: how far above the ground a puff is whole
    dust: { color: '#cdb78f', count: 6, size: 0.75, life: [0.9, 1.7], alpha: 0.72, spread: 1.3, up: 0.45, drag: 2.4, rise: 0.12, grow: 0.35 },
    smoke: { color: '#57524d', count: 5, size: 0.7, life: [2.2, 3.6], alpha: 0.7, spread: 0.3, up: 1.3, drag: 0.9, rise: 0.75, grow: 0.3 },
    trail: { color: '#e4ddcd', size: 0.34, life: 0.65, alpha: 0.5, drag: 3, rise: 0.05, grow: 0.5 },
    foam: { color: '#e9f2f4', count: 5, size: 0.45, life: [0.5, 0.95], alpha: 0.7, spread: 0.8, up: 1.6, drag: 3, rise: -0.25, grow: 0.4 },
  },
  drop: { color: '#d6ecf2', count: 34, size: 0.065, speed: [2.6, 6.2], out: 0.42, life: 1.4, alpha: 0.92 },
  ring: { color: '#e6f3f5', count: 3, size: 1.9, life: 1.3, delay: 0.2, alpha: 0.75 },
  impact: {                                               // puff: size of its dust; chips: how many at power 1, long side (m), speed (m/s), share that are splinters
    puff: 1.25,
    stone: { chips: 18, size: [0.22, 0.5], speed: [3, 7.5], splinters: 0, color: '#bab5a8', shade: '#77726a', dust: '#c8c0ae' },
    wood: { chips: 18, size: [0.22, 0.46], speed: [3, 7], splinters: 0.75, color: '#c59a64', shade: '#7a5636', dust: '#c2a87f' },
    earth: { chips: 16, size: [0.19, 0.42], speed: [2.5, 6], splinters: 0, color: '#7d6443', shade: '#54422c', dust: '#ab9168' },
  },
  chip: { life: [1.8, 3], shrink: 0.45, bounce: 0.28, spin: [6, 16], rough: 0.55, lift: 3 },
  arrow: { length: 1.15, shaft: 0.045, head: [0.1, 0.26], fletch: [0.16, 0.32], streak: 1.5, streakAlpha: 0.3, bury: 0.32 },
  stone: { size: 0.45, lumps: 0.16 },
};
const G = BEAST_FX.gravity;

// ---------------------------------------------------------------- ballistics
/**
 * The path from `from` to `to` ({x, y, z}): { speed } (the flat path, or the high one with high: true) or { angle }
 * (radians above level). Returns { vx, vy, vz, t, x, y, z, g } (t: seconds to land on `to`), or null if out of reach.
 */
export function lob(from, to, { speed, angle, high = false, gravity = G } = {}) {
  const dx = to.x - from.x, dz = to.z - from.z, h = to.y - from.y, d = Math.hypot(dx, dz), g = gravity;
  let vh, vy, t;
  if (angle !== undefined) {
    const c = Math.cos(angle), s = Math.sin(angle), rise = d * s / c - h;
    if (!(d > 1e-6 && c > 1e-6 && rise > 1e-9)) return null;
    const v = Math.sqrt(g * d * d / (2 * c * c * rise)); vh = v * c; vy = v * s; t = d / vh;
  } else {
    if (!(speed > 0)) return null;
    const v2 = speed * speed;
    if (d <= 1e-6) { // straight up or down
      const q = v2 - 2 * g * h; if (q < 0) return null;
      vh = 0; vy = h >= 0 ? speed : -speed; t = h >= 0 ? (vy - Math.sqrt(q)) / g : (vy + Math.sqrt(q)) / g;
    } else {
      const q = v2 * v2 - g * (g * d * d + 2 * h * v2); if (q < 0) return null;
      const th = Math.atan((v2 + (high ? 1 : -1) * Math.sqrt(q)) / (g * d)); vh = speed * Math.cos(th); vy = speed * Math.sin(th); t = d / vh;
    }
  }
  const k = d > 1e-6 ? vh / d : 0;
  return { vx: dx * k, vy, vz: dz * k, t, x: from.x, y: from.y, z: from.z, g };
}
/** Where a lob() path is at time t (s): writes out[0..2] and returns out. */
export function lobAt(shot, t, out = [0, 0, 0]) {
  out[0] = shot.x + shot.vx * t; out[1] = shot.y + shot.vy * t - 0.5 * shot.g * t * t; out[2] = shot.z + shot.vz * t; return out;
}

// ---------------------------------------------------------------- buffers
/** One instanced, interleaved buffer: fields are [name, size]. Only what was written since the last draw is uploaded. */
function instances(geometry, cap, fields) {
  const stride = fields.reduce((n, f) => n + f[1], 0), array = new Float32Array(cap * stride), buffer = new THREE.InstancedInterleavedBuffer(array, stride);
  buffer.setUsage(THREE.DynamicDrawUsage);
  let at = 0; for (const [name, size] of fields) { geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, at)); at += size; }
  // one range object for good: three's own add and clear would make a new one every frame
  const range = { start: 0, count: 0 }; buffer.updateRanges.push(range); buffer.clearUpdateRanges = () => { range.count = 0; };
  geometry.instanceCount = 0;
  return {
    array, stride, cap, buffer, geometry,
    /** Instances first..first+n-1 changed. */
    mark(first, n) {
      const a = first * stride, b = a + n * stride;
      if (range.count === 0) { range.start = a; range.count = b - a; } else { const e = Math.max(range.start + range.count, b); if (a < range.start) range.start = a; range.count = e - range.start; }
      buffer.needsUpdate = true;
    },
  };
}
const PUFF = 0, SMOKE = 1, TRAIL = 2, FOAM = 3, DROP = 4, RING = 5; // kinds in the soft draw
const KINDS = ['dust', 'smoke', 'trail', 'foam'];

// ---------------------------------------------------------------- soft puffs, drops, rings
const SOFT_VERT = /* glsl */`
attribute vec4 aPos;   // xyz, birth
attribute vec4 aVel;   // xyz, life
attribute vec4 aLook;  // size (radius), seed, kind, ground height
attribute vec4 aTint;  // linear rgb, alpha
uniform float uTime; uniform vec3 uSunDir; uniform float uGravity;
uniform vec4 uMove[4]; // per puff kind: drag, rise, size at birth, -
varying vec2 vUv; varying vec4 vTint; varying vec3 vSun; varying vec3 vUp; varying vec3 vInfo; varying vec2 vHeight;
#include <fog_pars_vertex>
void main() {
  float age = uTime - aPos.w, k = age / aVel.w, size = aLook.x, kind = aLook.z;
  if (age < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 q = position.xy; vUv = q; vTint = aTint; vInfo = vec3(aLook.y, kind, age);
  vSun = normalize(mat3(viewMatrix) * uSunDir); vUp = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
  vec3 p = aPos.xyz; vec4 mvPosition; float height;
  if (kind > 4.5) { // a ring lying on the water
    float s = size * (0.12 + 0.88 * (1.0 - (1.0 - k) * (1.0 - k)));
    vec4 w = modelMatrix * vec4(p + vec3(q.x, 0.0, q.y) * s, 1.0); mvPosition = viewMatrix * w; height = 1e3;
    vTint.a *= (1.0 - k) * smoothstep(0.0, 0.08, k);
  } else if (kind > 3.5) { // a drop: falls, stretched along its flight
    p += aVel.xyz * age; p.y -= 0.5 * uGravity * age * age;
    vec3 v = aVel.xyz - vec3(0.0, uGravity * age, 0.0);
    mvPosition = modelViewMatrix * vec4(p, 1.0);
    vec3 vv = mat3(modelViewMatrix) * v; float l = length(vv.xy);
    vec2 along = l > 1e-4 ? vv.xy / l : vec2(0.0, 1.0); float stretch = 1.0 + min(l * 0.22, 1.6);
    mvPosition.xy += (along * q.y * stretch + vec2(along.y, -along.x) * q.x) * size;
    height = p.y - aLook.w; vTint.a *= 1.0 - smoothstep(0.75, 1.0, k);
  } else {
    vec4 m = uMove[int(kind + 0.5)];
    p += aVel.xyz * ((1.0 - exp(-m.x * age)) / m.x); p.y += m.y * age;
    float out1 = 1.0 - exp(-age * 5.0);
    float s = size * (m.z + (1.0 - m.z) * out1) * (1.0 + 0.45 * k);
    mvPosition = modelViewMatrix * vec4(p, 1.0);
    mvPosition.xyz += vec3(q * s * 1.15, 0.0);
    // height of this corner over the ground: the quad faces the camera
    height = (p.y + dot(q * s * 1.15, vUp.xy) - aLook.w) / max(s, 0.01);
    vTint.a *= smoothstep(0.0, 0.07, k) * pow(1.0 - smoothstep(0.25, 1.0, k), 1.3);
  }
  vHeight = vec2(height, k);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SOFT_FRAG = /* glsl */`
uniform vec3 uSunLight; uniform vec3 uSkyLight; uniform vec3 uGroundLight; uniform float uLumps; uniform float uSoft; uniform float uGroundFade;
varying vec2 vUv; varying vec4 vTint; varying vec3 vSun; varying vec3 vUp; varying vec3 vInfo; varying vec2 vHeight;
#include <fog_pars_fragment>
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float kind = vInfo.y; vec3 col; float a;
  float r = length(vUv);
  if (kind > 4.5) {
    float wob = (noise(vUv * 5.0 + vInfo.x * 31.0) - 0.5) * 0.12;
    float d = r + wob;
    a = smoothstep(0.66, 0.86, d) * (1.0 - smoothstep(0.88, 1.0, d)) + 0.6 * smoothstep(0.36, 0.46, d) * (1.0 - smoothstep(0.48, 0.56, d));
    col = vTint.rgb * (uSkyLight + uSunLight * 0.75);
  } else if (kind > 3.5) {
    a = 1.0 - smoothstep(0.55, 1.0, r);
    vec3 N = vec3(vUv, sqrt(max(1.0 - r * r, 0.0)));
    col = vTint.rgb * (uSkyLight + uSunLight * (0.35 + 0.65 * max(dot(N, vSun), 0.0))) + uSunLight * pow(max(dot(N, normalize(vSun + vec3(0.0, 0.0, 1.0))), 0.0), 18.0) * 0.6;
  } else {
    float s = vInfo.x * 37.0, t = vInfo.z * 0.25;
    vec2 p = vUv * 1.9 + s;
    vec2 big = vec2(noise(p + vec2(t, 0.0)), noise(p + vec2(19.7, 7.3 - t)));
    float fine = noise(p * 2.7 + vec2(3.1, t * 2.0));
    float d = r + ((big.x - 0.5) * 0.75 + (fine - 0.5) * 0.35) * uLumps;
    a = 1.0 - smoothstep(uSoft, 1.0, d);
    a *= 1.0 - smoothstep(0.86, 1.02, r); // never to the quad's edge
    a *= 0.8 + 0.35 * fine;
    // a lumpy ball: its normal is a sphere's, pushed about by the noise
    vec2 n2 = vUv * 0.95 + (big - 0.5) * 1.5 + (fine - 0.5) * 0.45;
    vec3 N = normalize(vec3(n2, sqrt(max(1.0 - dot(vUv, vUv) * 0.75, 0.08))));
    float lit = smoothstep(-0.45, 0.95, dot(N, vSun));
    float up = 0.5 + 0.5 * dot(N, vUp);
    col = vTint.rgb * (mix(uGroundLight, uSkyLight, up) + uSunLight * lit);
    float h = vHeight.x; // over the ground, in radii
    a *= smoothstep(-0.02, uGroundFade, h);
  }
  a *= vTint.a;
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ---------------------------------------------------------------- chips and splinters
/** Triangles from corner lists (flat: every face its own corners). aShape: 0 chip, 1 splinter. */
function facets(parts) {
  const position = [], shape = [];
  for (const [kind, points, faces] of parts) for (const f of faces) for (const i of f) { position.push(...points[i]); shape.push(kind); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aShape', new THREE.Float32BufferAttribute(shape, 1)); g.computeVertexNormals();
  return g;
}
function chipGeometry() {
  // a broken lump (about 1 long) and a long splinter with a torn end
  const lump = [[0.52, 0.02, 0.05], [-0.46, -0.04, 0.12], [0.06, 0.31, -0.04], [-0.05, -0.26, 0.02], [0.1, 0.03, 0.42], [-0.12, 0.06, -0.38], [0.3, 0.2, 0.22]];
  const lumpF = [[0, 2, 6], [0, 6, 4], [6, 2, 4], [2, 1, 4], [4, 1, 3], [4, 3, 0], [0, 3, 5], [5, 3, 1], [5, 1, 2], [0, 5, 2]];
  const sliver = [[0, 0.01, 0.8], [0.13, 0, 0.1], [-0.02, 0.1, 0.02], [-0.12, -0.03, 0], [0.01, -0.07, 0.04], [0.09, 0.02, -0.62], [-0.07, 0.01, -0.42]];
  const sliverF = [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [1, 2, 5], [2, 3, 6], [2, 6, 5], [3, 4, 6], [4, 5, 6], [4, 1, 5]];
  return facets([[0, lump, lumpF], [1, sliver, sliverF]]);
}
const CHIP_HEAD = /* glsl */`
attribute float aShape; attribute vec4 aPos; attribute vec4 aVel; attribute vec4 aLook; attribute vec4 aTint;
uniform float uTime; uniform float uGravity; uniform float uBounce; uniform float uShrink;
varying vec3 vTint;
vec3 about(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
`;
// aLook: size, spin (rad/s), shape, ground. Lands, bounces once, lies flat, shrinks away.
const CHIP_MOVE = /* glsl */`
float age = uTime - aPos.w, size = aLook.x, seed = aTint.a;
float alive = step(0.0, age) * step(age, aVel.w) * step(abs(aShape - aLook.z), 0.5);
size *= alive * (1.0 - smoothstep(aVel.w - uShrink, aVel.w, age));
float rest = aLook.w + size * mix(0.2, 0.06, aLook.z);
float drop = max(aPos.y - rest, 0.0), land = (aVel.y + sqrt(aVel.y * aVel.y + 2.0 * uGravity * drop)) / uGravity;
float fly = min(age, land);
vec3 at = aPos.xyz + aVel.xyz * fly; at.y -= 0.5 * uGravity * fly * fly;
float turn = aLook.y * max(land - age, 0.0);
if (age >= land) {
  float t2 = age - land, up = (uGravity * land - aVel.y) * uBounce, air = 2.0 * up / uGravity, tb = min(t2, air);
  at.y = rest + up * tb - 0.5 * uGravity * tb * tb; at.xz += aVel.xz * 0.3 * tb;
  turn = aLook.y * 0.25 * max(air - t2, 0.0);
}
at.y = max(at.y, aLook.w);
float yaw = seed * 6.2831853;
vec3 axis = normalize(vec3(sin(seed * 91.7), sin(seed * 47.3 + 2.0) * 0.5, cos(seed * 91.7)) + vec3(0.001));
`;
function chipPatch(shader, U, depth) {
  Object.assign(shader.uniforms, U);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${CHIP_HEAD}`)
    .replace('#include <begin_vertex>', `${CHIP_MOVE}\nvec3 transformed = about(about(position * size, vec3(0.0, 1.0, 0.0), yaw), axis, turn) + at;\nvTint = aTint.rgb;`);
  if (depth) return;
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint;');
}

// ---------------------------------------------------------------- arrows and stones
/** An arrow along +z, its middle at the origin. aShade: how light; aAlpha: 1, or the streak's fade. */
export function beastArrowGeometry(streak = true, A = BEAST_FX.arrow) {
  const position = [], shade = [], alpha = [], L = A.length / 2, r = A.shaft, [hw, hl] = A.head, [fw, fl] = A.fletch;
  const tri = (a, b, c, s, aa = 1, ba = 1, ca = 1) => { position.push(...a, ...b, ...c); shade.push(s, s, s); alpha.push(aa, ba, ca); };
  const ring = (i, n, rad, z) => [Math.cos(i / n * Math.PI * 2) * rad, Math.sin(i / n * Math.PI * 2) * rad, z];
  for (let i = 0; i < 5; i++) { const a = ring(i, 5, r, -L), b = ring(i + 1, 5, r, -L), c = ring(i + 1, 5, r, L - hl), d = ring(i, 5, r, L - hl); tri(a, b, c, 1.25); tri(a, c, d, 1.25); }
  for (let i = 0; i < 4; i++) { const a = ring(i, 4, hw, L - hl), b = ring(i + 1, 4, hw, L - hl); tri(a, b, [0, 0, L], 0.45); tri(b, a, [0, 0, L - hl * 1.25], 0.45); }
  for (let i = 0; i < 3; i++) {
    const t = i / 3 * Math.PI * 2 + Math.PI / 2, at = (w, z) => [Math.cos(t) * w, Math.sin(t) * w, z];
    const a = at(r, -L + fl), b = at(fw, -L + fl * 0.45), c = at(fw, -L - 0.03), d = at(r, -L + 0.05);
    tri(a, b, d, 0.9); tri(b, c, d, 0.9);
  }
  if (streak) for (const [x, y] of [[r * 1.3, 0], [0, r * 1.3]]) {
    const a = [x, y, -L], b = [-x, -y, -L], c = [0, 0, -L - A.streak];
    tri(a, b, c, 2.6, A.streakAlpha, A.streakAlpha, 0); tri([x * 0.5, y * 0.5, -L], [0, 0, -L - A.streak * 0.7], [-x * 0.5, -y * 0.5, -L], 2.6, A.streakAlpha, 0, A.streakAlpha);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aShade', new THREE.Float32BufferAttribute(shade, 1)); g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1)); g.computeVertexNormals();
  return g;
}
/** A lumpy faceted rock of radius 1. */
function stoneGeometry() {
  const ico = new THREE.IcosahedronGeometry(1, 1), p = ico.attributes.position.array.slice();
  for (let i = 0; i < p.length; i += 3) { const k = 1 + BEAST_FX.stone.lumps * Math.sin(p[i] * 5.1 + 1) * Math.sin(p[i + 1] * 4.3 + 2) * Math.sin(p[i + 2] * 6.2 + 3) * 2; p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; }
  ico.dispose();
  const g = new THREE.InstancedBufferGeometry(), n = p.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aShade', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1)); g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1)); g.computeVertexNormals();
  return g;
}
const SHOT_HEAD = /* glsl */`
attribute float aShade; attribute float aAlpha; attribute vec4 aAt; attribute vec4 aDir;   // xyz + side; direction + scale
uniform vec3 uSides[2];
varying vec3 vPaint; varying float vAlpha;
`;
function shotPatch(shader, U) {
  Object.assign(shader.uniforms, U);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${SHOT_HEAD}`)
    .replace('#include <beginnormal_vertex>', `
vec3 fwd = normalize(aDir.xyz), across = normalize(cross(abs(fwd.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), fwd));
mat3 turn = mat3(across, cross(fwd, across), fwd);
vec3 objectNormal = turn * normal;`)
    .replace('#include <begin_vertex>', `
vec3 transformed = turn * (position * aDir.w) + aAt.xyz;
vec3 side = aAt.w > 0.5 ? uSides[1] : uSides[0];
vPaint = aShade > 1.0 ? mix(side, vec3(1.0), min((aShade - 1.0) * 0.25, 0.5)) : side * aShade; vAlpha = aAlpha;`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaint; varying float vAlpha;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb = vPaint; diffuseColor.a *= vAlpha;');
}

// ---------------------------------------------------------------- the effects
/** o: { sides, cap, shadows, light, seed } (each falls back to BEAST_FX). */
export function createBeastFx(o = {}) {
  const C = BEAST_FX, cap = { ...C.cap, ...o.cap }, light = { ...C.light, ...o.light }, sides = o.sides ?? C.sides;
  const group = new THREE.Group(); group.name = 'beast_fx';
  const TIME = { value: 0 };
  const mesh = (name, geometry, material, order = 0) => { const m = new THREE.Mesh(geometry, material); m.name = name; m.frustumCulled = false; m.renderOrder = order; m.visible = false; group.add(m); return m; };

  // soft
  const softGeometry = new THREE.InstancedBufferGeometry();
  softGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); softGeometry.setIndex([0, 1, 2, 0, 2, 3]);
  const soft = instances(softGeometry, cap.puffs, [['aPos', 4], ['aVel', 4], ['aLook', 4], ['aTint', 4]]);
  const lin = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
  const softMaterial = new THREE.ShaderMaterial({
    name: 'beast_fx_soft', vertexShader: SOFT_VERT, fragmentShader: SOFT_FRAG, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
  });
  Object.assign(softMaterial.uniforms, {
    uTime: TIME, uGravity: { value: C.gravity }, uSunDir: { value: new THREE.Vector3(...light.sun).normalize() },
    uSunLight: { value: lin(light.sunColor, light.sunStrength) }, uSkyLight: { value: lin(light.skyColor, light.skyStrength) }, uGroundLight: { value: lin(light.groundColor, light.skyStrength) },
    uLumps: { value: C.puff.lumps }, uSoft: { value: C.puff.soft }, uGroundFade: { value: C.puff.groundFade },
    uMove: { value: KINDS.map((k) => new THREE.Vector4(C.puff[k].drag, C.puff[k].rise, C.puff[k].grow, 0)) },
  });
  const softMesh = mesh('puffs', softGeometry, softMaterial, 2);

  // chips
  const chipGeo = chipGeometry(), chips = instances(chipGeo, cap.chips, [['aPos', 4], ['aVel', 4], ['aLook', 4], ['aTint', 4]]);
  const chipU = { uTime: TIME, uGravity: { value: C.gravity }, uBounce: { value: C.chip.bounce }, uShrink: { value: C.chip.shrink } };
  const chipMaterial = new THREE.MeshStandardMaterial({ roughness: C.chip.rough, metalness: 0, flatShading: true, side: THREE.DoubleSide });
  chipMaterial.onBeforeCompile = (s) => chipPatch(s, chipU, false); chipMaterial.customProgramCacheKey = () => 'beast_fx_chip';
  const chipMesh = mesh('chips', chipGeo, chipMaterial);
  chipMesh.receiveShadow = true;
  if (o.shadows ?? C.shadows) {
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = (s) => chipPatch(s, chipU, true); depth.customProgramCacheKey = () => 'beast_fx_chip_depth';
    chipMesh.customDepthMaterial = depth; chipMesh.castShadow = true;
  }

  // arrows and stones: one look, three buffers
  const shotU = { uSides: { value: [new THREE.Color(sides[0]), new THREE.Color(sides[1] ?? sides[0])] } };
  const shotMaterial = (blend) => {
    const m = new THREE.MeshStandardMaterial({ roughness: C.roughness, metalness: C.metalness, side: THREE.DoubleSide, transparent: blend, forceSinglePass: true });
    m.onBeforeCompile = (s) => shotPatch(s, shotU); m.customProgramCacheKey = () => 'beast_fx_shot'; return m;
  };
  const solid = shotMaterial(false), streaked = shotMaterial(true);
  const shotPool = (name, geometry, n, material) => { const p = instances(geometry, n, [['aAt', 4], ['aDir', 4]]); p.mesh = mesh(name, geometry, material); p.mesh.receiveShadow = true; p.n = 0; return p; };
  const arrows = shotPool('arrows', beastArrowGeometry(true), cap.arrows, streaked);
  const stones = shotPool('stones', stoneGeometry(), cap.stones, solid);
  const stuck = shotPool('stuck', beastArrowGeometry(false), cap.stuck, solid);

  // ---- spawning. Numbers go through typed arrays, so nothing is boxed or made.
  const R = new Float32Array(4096); // our own dice: the same battle looks the same
  for (let i = 0, a = (o.seed ?? 1) >>> 0; i < R.length; i++) { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); R[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  let dice = 0, puffNext = 0, chipNext = 0, stuckNext = 0, puffEnd = 0, chipEnd = 0;
  const rnd = () => R[dice = (dice + 1) & 4095];
  const S = new Float64Array(16), T = new Float64Array(3); // one particle; one colour
  const tints = new Map(), scratch = new THREE.Color();
  /** Colour (hex string or 0xrrggbb) into T, linear. A string is worked out once. */
  function tint(c) {
    if (typeof c === 'number') { scratch.setHex(c); T[0] = scratch.r; T[1] = scratch.g; T[2] = scratch.b; return; }
    let v = tints.get(c);
    if (!v) { scratch.set(c); v = Float32Array.of(scratch.r, scratch.g, scratch.b); tints.set(c, v); }
    T[0] = v[0]; T[1] = v[1]; T[2] = v[2];
  }
  function write(pool, i) {
    const a = pool.array, q = i * pool.stride;
    for (let k = 0; k < 16; k++) a[q + k] = S[k];
    if (i + 1 > pool.geometry.instanceCount) pool.geometry.instanceCount = i + 1;
    pool.mark(i, 1);
  }
  /** S[0..11] set by the caller; colour from T. */
  function soft1(alpha) {
    S[12] = T[0]; S[13] = T[1]; S[14] = T[2]; S[15] = alpha;
    write(soft, puffNext); puffNext = (puffNext + 1) % cap.puffs;
    const end = S[3] + S[7]; if (end > puffEnd) puffEnd = end;
    softMesh.visible = true;
  }
  const amountOf = (v) => (v === undefined ? 1 : Math.min(C.most, Math.max(0, v)));
  /** A cluster of puffs of one kind. P: C.puff[...]. */
  function cloud(x, y, z, kind, P, size, amount, color, dx, dz, ground) {
    const n = Math.max(1, Math.round(P.count * amount)); tint(color ?? P.color);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, out = i === 0 ? 0 : 0.35 + 0.65 * rnd(), r = P.size * size, c = Math.cos(a), s = Math.sin(a), shade = 0.88 + 0.24 * rnd();
      S[0] = x + c * out * r * 0.45; S[1] = y + r * (0.3 + 0.3 * rnd()); S[2] = z + s * out * r * 0.45; S[3] = TIME.value - rnd() * 0.03;
      S[4] = c * out * P.spread * size + dx; S[5] = P.up * size * (0.3 + rnd()); S[6] = s * out * P.spread * size + dz; S[7] = P.life[0] + (P.life[1] - P.life[0]) * rnd();
      S[8] = r * (i === 0 ? 1 : 0.55 + 0.45 * rnd()); S[9] = rnd(); S[10] = kind; S[11] = ground;
      const k0 = T[0], k1 = T[1], k2 = T[2]; T[0] *= shade; T[1] *= shade; T[2] *= shade; soft1(P.alpha); T[0] = k0; T[1] = k1; T[2] = k2;
    }
  }
  const NONE = Object.freeze({});

  const shots = {
    begin() { arrows.n = 0; stones.n = 0; },
    arrow(x, y, z, dx, dy, dz, side = 0) {
      if (arrows.n >= cap.arrows) return;
      const a = arrows.array, q = arrows.n++ * 8;
      a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = side; a[q + 4] = dx; a[q + 5] = dy; a[q + 6] = dz; a[q + 7] = 1;
    },
    stone(x, y, z, side = 0, size = C.stone.size, spin = 0) {
      if (stones.n >= cap.stones) return;
      const a = stones.array, q = stones.n++ * 8;
      a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = side; a[q + 4] = Math.sin(spin) * 0.8; a[q + 5] = Math.sin(spin * 0.7 + 1) * 0.7; a[q + 6] = Math.cos(spin); a[q + 7] = size;
    },
    end() {
      for (let i = 0; i < 2; i++) { const p = i === 0 ? arrows : stones; p.geometry.instanceCount = p.n; p.mesh.visible = p.n > 0; if (p.n > 0) p.mark(0, p.n); }
    },
    stuck(x, y, z, dx, dy, dz, side = 0) {
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, back = (C.arrow.length / 2 - C.arrow.bury) / l, a = stuck.array, q = stuckNext * 8;
      a[q] = x - dx * back; a[q + 1] = y - dy * back; a[q + 2] = z - dz * back; a[q + 3] = side; a[q + 4] = dx; a[q + 5] = dy; a[q + 6] = dz; a[q + 7] = 1;
      if (stuckNext + 1 > stuck.geometry.instanceCount) stuck.geometry.instanceCount = stuckNext + 1;
      stuck.mark(stuckNext, 1); stuck.mesh.visible = true; stuckNext = (stuckNext + 1) % cap.stuck;
    },
  };

  return {
    group, shots,
    get time() { return TIME.value; },
    update(dt) {
      TIME.value += dt;
      if (softMesh.visible && TIME.value > puffEnd) softMesh.visible = false;
      if (chipMesh.visible && TIME.value > chipEnd) chipMesh.visible = false;
    },
    dust(x, y, z, p = NONE) { cloud(x, y, z, PUFF, C.puff.dust, p.size ?? 1, amountOf(p.amount), p.color, p.dx ?? 0, p.dz ?? 0, p.groundY ?? y); },
    smoke(x, y, z, p = NONE) { cloud(x, y, z, SMOKE, C.puff.smoke, p.size ?? 1, amountOf(p.amount), p.color, p.dx ?? 0, p.dz ?? 0, p.groundY ?? y - 10); },
    trail(x, y, z, p = NONE) {
      const P = C.puff.trail, r = P.size * (p.size ?? 1); tint(p.color ?? P.color);
      S[0] = x; S[1] = y; S[2] = z; S[3] = TIME.value;
      S[4] = (rnd() - 0.5) * 0.4; S[5] = (rnd() - 0.5) * 0.4; S[6] = (rnd() - 0.5) * 0.4; S[7] = P.life;
      S[8] = r * (0.8 + 0.4 * rnd()); S[9] = rnd(); S[10] = TRAIL; S[11] = y - 100;
      soft1(P.alpha);
    },
    impact(x, y, z, p = NONE) {
      const K = C.impact[p.kind ?? 'stone'] ?? C.impact.stone, power = amountOf(p.power), ground = p.groundY ?? C.ground;
      let nx = p.nx ?? 0, ny = p.ny ?? 1, nz = p.nz ?? 0; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
      const grow = 0.7 + 0.3 * power, puff = grow * C.impact.puff;
      cloud(x + nx * 0.25, Math.max(ground, y - 0.3 + ny * 0.1), z + nz * 0.25, PUFF, C.puff.dust, puff, power, K.dust, nx * 1.1, nz * 1.1, ground);
      const n = Math.round(K.chips * power);
      for (let i = 0; i < n; i++) {
        const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, w = Math.sqrt(1 - u * u), speed = (K.speed[0] + (K.speed[1] - K.speed[0]) * rnd()) * Math.sqrt(grow);
        let vx = w * Math.cos(a) + nx * 1.1, vy = u * 0.8 + ny * 1.1, vz = w * Math.sin(a) + nz * 1.1;
        const m = speed / (Math.sqrt(vx * vx + vy * vy + vz * vz) || 1), splinter = rnd() < K.splinters ? 1 : 0;
        S[0] = x + nx * 0.15; S[1] = Math.max(ground + 0.05, y + ny * 0.15); S[2] = z + nz * 0.15; S[3] = TIME.value;
        S[4] = vx * m; S[5] = vy * m + C.chip.lift * rnd(); S[6] = vz * m; S[7] = C.chip.life[0] + (C.chip.life[1] - C.chip.life[0]) * rnd();
        S[8] = (K.size[0] + (K.size[1] - K.size[0]) * rnd() * rnd()) * (splinter ? 1.7 : 1); S[9] = C.chip.spin[0] + (C.chip.spin[1] - C.chip.spin[0]) * rnd(); S[10] = splinter; S[11] = ground;
        tint(rnd() < 0.3 ? K.shade : K.color);
        S[12] = T[0]; S[13] = T[1]; S[14] = T[2]; S[15] = rnd();
        write(chips, chipNext); chipNext = (chipNext + 1) % cap.chips;
        const end = S[3] + S[7]; if (end > chipEnd) chipEnd = end;
        chipMesh.visible = true;
      }
    },
    splash(x, y, z, p = NONE) {
      const size = p.size ?? 1, D = C.drop, W = C.ring, root = Math.sqrt(size);
      tint(D.color);
      for (let i = 0, n = Math.round(D.count * Math.min(C.most, root)); i < n; i++) {
        const a = rnd() * Math.PI * 2, up = (D.speed[0] + (D.speed[1] - D.speed[0]) * rnd()) * root, out = up * D.out * (0.3 + 0.7 * rnd());
        S[0] = x + Math.cos(a) * 0.3 * size; S[1] = y; S[2] = z + Math.sin(a) * 0.3 * size; S[3] = TIME.value - rnd() * 0.04;
        S[4] = Math.cos(a) * out; S[5] = up; S[6] = Math.sin(a) * out; S[7] = D.life * root;
        S[8] = D.size * root * (0.6 + 0.8 * rnd()); S[9] = rnd(); S[10] = DROP; S[11] = y;
        soft1(D.alpha);
      }
      tint(W.color);
      for (let i = 0; i < W.count; i++) {
        S[0] = x; S[1] = y + 0.03 + i * 0.004; S[2] = z; S[3] = TIME.value + i * W.delay; S[4] = 0; S[5] = 0; S[6] = 0; S[7] = W.life;
        S[8] = W.size * size * (1 - i * 0.22); S[9] = rnd(); S[10] = RING; S[11] = y;
        soft1(W.alpha * (1 - i * 0.2));
      }
      cloud(x, y, z, FOAM, C.puff.foam, size, 1, undefined, 0, 0, y);
    },
    dispose() {
      group.removeFromParent();
      for (const m of group.children) { m.geometry.dispose(); m.customDepthMaterial?.dispose(); }
      for (const m of [softMaterial, chipMaterial, solid, streaked]) m.dispose();
    },
  };
}
