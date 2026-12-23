import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createEffects } from '../src/render/effects.js';
import { EFFECTS } from '../src/config/render.js';

const map = { height: () => 1, isWater: (x) => x > 50, water: { level: 0 } }, sides = [{ color: 'blue' }, { color: 'red' }];
const drawn = (E, name) => { const m = E.group.children.find((c) => c.name === name); return m.visible ? m.geometry.instanceCount : 0; };
const shots = (kinds) => { const n = kinds.length, f = () => new Float32Array(n).fill(3); return { n, kind: Uint8Array.from(kinds), side: new Uint8Array(n), x: f(), y: f(), z: f(), vx: f(), vy: f(), vz: f() }; };

test('arrows, bolts and stones in the air are drawn, empty slots are not', () => {
  const E = createEffects({ map, sides }); E.update(shots([1, 0, 2, 3, 0, 1]), 0.5, 0.016, null); assert.equal(drawn(E, 'arrows'), 3); assert.equal(drawn(E, 'stones'), 1); E.dispose();
});
test('events it knows make something, others are ignored, and nothing breaks without a place', () => {
  const E = createEffects({ map, sides }); for (const type of Object.keys(EFFECTS.events)) { E.event({ type, x: 1, z: 1 }); E.event({ type, x: 80, z: 1 }); } E.event({ type: 'refused' }); E.event({ type: 'breach' }); E.event({ type: 'nobody_sends_this', x: 0, z: 0 });
  E.update({ n: 0 }, 0, 0.016, null); assert.ok(E.group.children.find((c) => c.name === 'puffs').visible); assert.ok(E.group.children.find((c) => c.name === 'chips').visible); E.dispose();
});
test('every event named in the config is one some lane really sends', () => {
  const read = (dir) => readdirSync(new URL(`../src/${dir}/`, import.meta.url)).map((f) => readFileSync(new URL(`../src/${dir}/${f}`, import.meta.url), 'utf8')).join('\n'), code = read('sim') + read('town') + read('enemy');
  for (const type of Object.keys(EFFECTS.events)) assert.ok(code.includes(`'${type}'`), type);
});
