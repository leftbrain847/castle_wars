// New squads get their own place, and squads without a flag guard the castle.
import { test } from 'node:test';
import assert from 'node:assert';
import { newGame, step } from '../src/sim/index.js';
import { addSquad } from '../src/sim/state.js';
import { STEP, KINDS } from '../src/config/battle.js';

// A town that lets the player hire anything, always sending it to the same spot outside the gate.
const town = (state, o, side) => {
  if (o.type === 'found') {
    state.castles.push({ id: 0, side, x: o.x, z: o.z, stage: 'yurt', rings: [{ r: 15, wall: 'none', gates: [0], hp: 0 }], moat: 0, crocs: 0, keepHp: 600, buildings: [], town: {} });
    state.sides[side].castleId = 0;
    return { ok: true };
  }
  return { ok: true, kind: o.kind, count: KINDS[o.kind].squad, x: 0, z: 23, h: 0 };
};
const camp = () => {
  const s = newGame({ seed: 5, systems: { townOrder: town, directorInit: null, directorStep: null } });
  step(s, STEP, [{ type: 'found', x: 0, z: 0 }]);
  assert.equal(s.status, 'play');
  return s;
};

test('twelve squads hired one after another never stand inside each other', () => {
  const s = camp();
  const kinds = ['spear', 'archer', 'sword', 'cavalry'];
  for (let i = 0; i < 12; i++) step(s, STEP, [{ type: 'recruit', kind: kinds[i % 4] }]);
  assert.equal(s.squads.length, 3 + 12);
  const u = s.units;
  let closest = Infinity;
  for (let i = 0; i < u.n; i++) {
    for (let j = 0; j < i; j++) {
      if (u.squad[i] !== u.squad[j]) closest = Math.min(closest, Math.hypot(u.x[i] - u.x[j], u.z[i] - u.z[j]));
    }
  }
  assert.ok(closest > 1.2, `two soldiers of different squads stand ${closest.toFixed(2)} m apart`);
  for (const q of s.squads) assert.ok(Math.hypot(q.x, q.z) > 15 && Math.hypot(q.x, q.z) < 80, 'by the castle');
});

test('squads with no flag come from every side to meet enemies who stop outside', () => {
  const s = camp();
  const mine = s.squads.map((q) => ({ id: q.id, x: q.x, z: q.z }));
  for (let k = -1; k <= 1; k++) {
    const foe = addSquad(s, { side: 1, kind: 'spear', x: 70, z: k * 14, h: -Math.PI / 2 });
    foe.flag = { x: 41, z: k * 14 }; // near the walls, but far from the squads behind the castle
    foe.order = 'march';
  }
  const fought = new Set();
  for (let i = 0; i < 600; i++) {
    step(s, STEP);
    for (const q of s.squads) if (q.engaged) fought.add(q.id);
  }
  for (const q of mine) assert.ok(fought.has(q.id), `the squad from ${q.x | 0},${q.z | 0} stood and watched`);
});

test('a squad with a flag stays with its flag', () => {
  const s = camp();
  const squad = s.squads[0];
  step(s, STEP, [{ type: 'flag', squad: squad.id, x: -45, z: 0 }]);
  for (let i = 0; i < 500; i++) step(s, STEP);
  const foe = addSquad(s, { side: 1, kind: 'spear', x: 60, z: 0, h: 0 });
  foe.flag = { x: 0, z: 0 };
  foe.order = 'attack';
  for (let i = 0; i < 250; i++) step(s, STEP);
  assert.ok(Math.hypot(squad.x + 45, squad.z) < 3);
});
