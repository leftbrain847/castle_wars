// Sieges: who may pass a gate, and what a fallen piece of wall lets through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findPath, makeField, wallsOf } from '../src/map/path.js';
import { MAP } from '../src/config/map.js';

const PARTS = 24, R = 30, THICK = 2;

function flat(size = 160, cell = MAP.cell) {
  const n = size / cell + 1;
  return { size, cell, n, h: new Float32Array(n * n), walk: new Uint8Array(n * n).fill(1), forest: { density: new Float32Array(n * n) } };
}
const gap = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

// Worked out here, not with the code under test: inside stone means in the ring, in a standing part.
const inStone = (p, segs) => {
  if (Math.abs(Math.hypot(p.x, p.z) - R) >= THICK / 2) return false;
  const turn = (Math.atan2(p.x, p.z) / (2 * Math.PI) + 1) % 1;
  return segs[Math.floor(turn * PARTS)] > 0;
};

test('attackers are kept out by shut gates and get in only where the wall has fallen', () => {
  const map = flat();
  const outside = { x: 0, z: 70 }, keep = { x: 0, z: 0 }, out = { x: 0, z: 0 };
  for (let hole = 0; hole < PARTS; hole++) {
    const segs = new Array(PARTS).fill(100);
    const castle = { x: 0, z: 0, rings: [{ r: R, wall: 'stone', gates: [0], segs }, { r: 45, wall: 'none', gates: [], segs }] };

    const friend = findPath(map, outside, keep, wallsOf(castle));
    assert.ok(gap(friend.at(-1), keep) < 1e-9, 'its own people use the gate');
    const kept = findPath(map, outside, keep, wallsOf(castle, false));
    assert.ok(gap(kept.at(-1), keep) > R, 'walked through a shut gate');
    assert.equal(makeField(map, keep, wallsOf(castle, false)).dir(outside.x, outside.z, out), false);

    segs[hole] = 0; // the same castle object, so this also proves the change is noticed
    const walls = wallsOf(castle, false);
    const path = findPath(map, outside, keep, walls);
    assert.ok(gap(path.at(-1), keep) < 1e-9, `hole ${hole} not used`);
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k], steps = Math.ceil(gap(a, b) / 0.25);
      for (let s = 0; s <= steps; s++) {
        const p = { x: a.x + (b.x - a.x) * s / steps, z: a.z + (b.z - a.z) * s / steps };
        assert.ok(!inStone(p, segs), `path through stone, hole ${hole}`);
      }
    }
    const field = makeField(map, keep, walls), p = { ...outside };
    for (let s = 0; s < 800 && gap(p, keep) > 0.5; s++) {
      assert.ok(field.dir(p.x, p.z, out));
      p.x += out.x * 0.5; p.z += out.z * 0.5;
      assert.ok(!inStone(p, segs), `soldier in stone, hole ${hole}`);
    }
    assert.ok(gap(p, keep) <= 0.5, `soldier never arrived, hole ${hole}`);
  }
});
