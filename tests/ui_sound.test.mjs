import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND } from '../src/config/sound.js';
import { createSound, loudness } from '../src/ui/sound.js';

const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) { assert.ok(v > 0, 'an exponential ramp to zero throws in a browser'); } });
function fakeContext() {
  const made = [];
  const node = (extra = {}) => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), playbackRate: param(), ...extra });
  const src = () => { const n = node({ start() {}, stop() {} }); made.push(n); return n; };
  return { made, state: 'suspended', currentTime: 0, sampleRate: 100, destination: {}, resume() { this.state = 'running'; }, suspend() { this.state = 'suspended'; },
    createDynamicsCompressor: node, createGain: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: src, createOscillator: src,
    createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
}
const make = (storage) => { const ctx = fakeContext(), s = createSound({ makeContext: () => ctx, storage }); return { ctx, s }; };

test('silent before the first touch, then every recipe plays', () => {
  const { s, ctx } = make();
  assert.equal(s.play('tap'), false);
  s.wake();
  for (const name of Object.keys(SOUND.sounds)) {
    ctx.currentTime += 100; ctx.made.splice(0).forEach((n) => n.onended?.());
    assert.equal(s.play(name), true, name);
  }
});
test('every order sound exists', () => { for (const v of Object.values(SOUND.orders)) assert.ok(SOUND.sounds[v], v); });
test('a battle cannot drown the phone, and the horn still gets through', () => {
  const { s, ctx } = make(); s.wake();
  for (let i = 0; i < 400; i++) { ctx.currentTime += 0.2; s.hear([{ type: 'clash', x: 0, z: 0 }, { type: 'death', x: 0, z: 0 }, { type: 'wall_hit', x: 0, z: 0 }]); }
  assert.ok(s.playing <= SOUND.voices, `${s.playing} voices`);
  assert.equal(s.play('attack_coming'), true);
});
test('the same sound twice at once plays once', () => {
  const { s } = make(); s.wake();
  assert.equal(s.play('clash'), true); assert.equal(s.play('clash'), false);
});
test('near sounds fade with distance from where you look; unknown events are ignored', () => {
  const f = { x: 0, z: 0, r: 40 };
  assert.equal(loudness(10, 0, f), 1); assert.equal(loudness(400, 0, f), 0);
  assert.ok(loudness(60, 0, f) > 0 && loudness(60, 0, f) < 1);
  const { s, ctx } = make(); s.wake();
  s.hear([{ type: 'clash', x: 400, z: 0 }, { type: 'nothing_known' }], f, () => 0);
  assert.equal(ctx.made.length, 0);
});
test('off is remembered; broken storage or no sound at all never breaks the game', () => {
  const box = new Map(), store = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  make(store).s.set(false);
  assert.equal(make(store).s.on, false);
  const bad = createSound({ makeContext: () => { throw new Error('none'); }, storage: { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } } });
  bad.wake(); bad.set(false); bad.set(true);
  assert.equal(bad.play('tap'), false);
});
