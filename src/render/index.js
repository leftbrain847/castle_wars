// The game's picture: takes the state the sim makes and draws it. Knows no rules and changes nothing in the state.
//   const pic = createPicture({ canvas, state, names }); pic.stepped(state)      after every sim step
//   pic.draw(state, alpha, dt)      every frame, alpha 0..1 between the last two steps      pic.pick(px, py) -> { x, y, z } | null
import * as THREE from 'three';
import { LAND_LOOK, FOLK, PICTURE, UNITS_LOOK, PLASTIC, SHADOW, MACHINES } from '../config/render.js';
import { VIEW } from '../config/view.js';
import { createView, rayGround } from './view_math.js';
import { createBlend } from './blend.js';
import { createArmies } from './armies.js';
import { createUnits } from './units.js';
import { SOLDIER_DATA } from './soldier_files.js';
import { createFolk } from './folk.js';
import { createEffects } from './effects.js';
import { createCountry, createWoods } from './country.js';
import { waterLevelOf } from './land_mesh.js';
import { createCastles } from './kit_castles.js';
import { createRubble } from './rubble.js';
import { createGroundRings } from './ground_rings.js';
import { BUILDINGS } from '../config/town.js';
import { createLight } from './light.js';

const isPhone = () => { try { return matchMedia('(max-width: 940px)').matches || /iPhone|iPad|iPod|Android/.test(navigator.userAgent); } catch { return false; } };

// drawn once behind the title and taken away, so the first castle finds its shaders ready
const TENT = { castles: [{ id: -1, side: 0, x: 0, z: 0, rings: [], buildings: [{ id: 1, kind: 'tent', x: 0, z: 0, ry: 0, done: 1, hp: 60 }], town: { work: [] } }], units: { n: 0 } };

/** Each piece is made by one entry, in order, so a loading screen can show progress and leave a frame between them. */
export function pictureSteps({ canvas, state, names, from = null, phone = isPhone() }) {
  // from: the picture before this one. Its renderer is always kept (the shaders stay ready); its land, woods and light
  // are kept too when the map is the same one.
  const same = from && from.parts.map.seed === state.map.seed, P = { phone, map: state.map, renderer: from?.renderer }, scene = same ? from.scene : new THREE.Scene();
  if (same) Object.assign(P, { land: from.parts.land, trees: from.parts.trees, light: from.parts.light });
  const add = (key, made) => { P[key] = made; if (made.group) scene.add(made.group); };
  return { P, scene, steps: [
    ['Drawing board', () => {
      P.renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      P.camera = new THREE.PerspectiveCamera(VIEW.fov, 1, VIEW.near, VIEW.far); P.view = createView(state.map, VIEW);
      P.light ??= createLight(scene, P.renderer, { phone });
    }],
    ['Raising the hills', () => { if (!same) add('land', createCountry(state.map)); }],
    ['Planting the forest', () => { if (!same) add('trees', createWoods(state.map)); P.trees.clear(state.castles); }],
    ['Building walls', () => { add('castles', createCastles({ map: state.map, sides: state.sides })); P.castles.update(state.castles.length ? state : TENT); }],
    ['Painting soldiers', () => {
      P.blend = createBlend(state.units.x.length);
      add('units', createArmies({ files: SOLDIER_DATA, kinds: names.kindList, acts: names.acts, blows: names.blows, sides: state.sides, slots: state.units.x.length, folkSlots: FOLK.cap }));
      add('machines', createUnits({ kindNames: names.kindList.map((k) => (MACHINES.includes(k.name) ? k.name : 'none')), actNames: names.acts, sides: state.sides, C: UNITS_LOOK, plastic: PLASTIC, shadow: SHADOW, waterLevel: waterLevelOf(state.map, LAND_LOOK), moatWater: P.land.moats.waterAt }));
      add('rubble', createRubble({ map: state.map })); P.rubble.update(state.director?.ruins); add('rings', createGroundRings({ map: state.map, sides: state.sides })); add('effects', createEffects({ map: state.map, sides: state.sides })); P.blend.take(state.units);
      P.folk = createFolk(FOLK.cap); P.folkBlend = createBlend(FOLK.cap); P.folkBlend.take(P.folk.take(state));
    }],
  ] };
}

export function createPicture({ P, scene }) {
  const { renderer, camera, view } = P, eye = { ex: 0, ey: 0, ez: 0, tx: 0, ty: 0, tz: 0 }, focus = { x: 0, y: 0, z: 0 };
  const n = P.blend.cap, out = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n) };
  const near = { x: new Float32Array(FOLK.cap), y: new Float32Array(FOLK.cap), z: new Float32Array(FOLK.cap), h: new Float32Array(FOLK.cap) };
  let w = 1, h = 1, t = 0, first = true; // the first draw of every game happens behind the title: shaders of a picture that was cleared away are gone
  const place = () => {
    view.eye(eye); camera.position.set(eye.ex, eye.ey, eye.ez); camera.lookAt(eye.tx, eye.ty, eye.tz); camera.updateMatrixWorld();
    focus.x = eye.tx; focus.y = eye.ty; focus.z = eye.tz;
  };
  return {
    scene, camera, view, renderer, parts: P,
    resize(width, height, dpr = 1) {
      w = Math.max(1, width); h = Math.max(1, height); renderer.setPixelRatio(Math.min(dpr, P.phone ? PICTURE.dprPhone : PICTURE.dprDesktop)); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.fov = view.fovFor ? view.fovFor(w, h) : VIEW.fov; camera.updateProjectionMatrix();
    },
    stepped(state) {
      P.blend.take(state.units); P.folkBlend.take(P.folk.take(state)); P.castles.update(state); P.trees.clear(state.castles); P.rubble.update(state.director?.ruins); P.land.moats.update(state);
      for (const e of state.events ?? []) P.effects.event(e);
    },
    draw(state, alpha, dt, marks = null) {
      t += dt; view.step(dt); place();
      P.blend.at(alpha, dt, out);
      P.land.update(camera, t); P.trees.update(focus, camera, dt, state.squads); P.light.update(focus, view.dist);
      P.machines.update(out, state.units.n, state.units, t, camera); P.folkBlend.at(alpha, dt, near); P.units.draw(out, state.units.n, state.units, near, P.folk.slots, dt, camera, h * renderer.getPixelRatio());
      P.castles.frame(camera, dt); P.effects.update(state.shots, alpha, dt, state.units);
      if (first) { P.effects.prime(focus.x, focus.z); P.effects.update({ n: 1, kind: [1], side: [0], x: [focus.x], y: [focus.y], z: [focus.z], vx: [0], vy: [1], vz: [0] }, 0, 0.001, null); }
      P.rings.update(marks, state.squads, BUILDINGS, t);
      renderer.render(scene, camera);
      if (first) { first = false; P.castles.update(state); } // the tent behind the title has done its work
    },
    pick: (px, py) => rayGround(px, py, w, h, P.map, {}, view),
/** next: the state the following picture will show; the ground is kept when it is the same map. The renderer always is. */
    dispose(next) {
      const keep = next && next.map.seed === P.map.seed;
      for (const k of ['castles', 'units', 'machines', 'effects', 'rings', 'rubble', ...(keep ? [] : ['land', 'trees', 'light'])]) { P[k]?.dispose?.(); P[k]?.group?.removeFromParent(); }
    },
  };
}
