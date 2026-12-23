import { test } from 'node:test';
import assert from 'node:assert';
import { planCastle, castleSignature, quarter } from '../src/render/castle_plan.js';
import { CASTLE_LOOK } from '../src/config/render.js';
import { fakeState } from './fixtures/fake_state.mjs';

const TAU = Math.PI * 2;
const segs = (fn = () => 100) => Array.from({ length: 24 }, (_, i) => fn(i));
const ringOf = (o = {}) => ({ r: 30, wall: 'stone', gates: [0], hp: 2400, hpMax: 100, segs: segs(), ...o });
const castle = (o = {}) => ({ id: 1, side: 0, x: 10, z: -5, stage: 3, keepHp: 200, rings: [ringOf()], buildings: [], ...o });
const of = (pieces, kind) => pieces.filter((p) => p.kind === kind);
const fromCentre = (c, p) => Math.hypot(p.x - c.x, p.z - c.z);
const bearing = (c, p) => (Math.atan2(p.x - c.x, p.z - c.z) + TAU) % TAU; // the battle lane's angle: 0 is +z, grows to +x

test('angle 0 is +z and grows toward +x', () => {
  const c = castle({ rings: [ringOf({ gates: [Math.PI / 2] })] }), posts = of(planCastle(c), 'gate');
  for (const p of posts) assert.ok(p.x > c.x + 29 && Math.abs(p.z - c.z) < 3.3);
});

test('walls are straight runs on the ring that close up, facing out, each with its segment', () => {
  const c = castle({ rings: [ringOf({ gates: [] })] }), walls = of(planCastle(c), 'wall');
  assert.equal(walls.length, 24);
  for (const w of walls) {
    assert.ok(w.len <= CASTLE_LOOK.segment + 1e-6);
    for (const s of [-1, 1]) { // both ends lie on the circle; local x in world is (cos ry, -sin ry)
      const end = { x: w.x + ((s * w.len) / 2) * Math.cos(w.ry), z: w.z - ((s * w.len) / 2) * Math.sin(w.ry) };
      assert.ok(Math.abs(fromCentre(c, end) - 30) < 1e-6);
    }
    assert.ok(Math.sin(w.ry) * (w.x - c.x) + Math.cos(w.ry) * (w.z - c.z) > 0, 'local +z faces out');
    assert.equal(w.seg, Math.floor(bearing(c, w) / (TAU / 24)));
  }
  assert.ok(Math.abs(walls.reduce((s, w) => s + w.len, 0) - TAU * 30) < 1);
});

test('towers stand on the ring a few segments apart', () => {
  const c = castle(), towers = of(planCastle(c), 'corner');
  assert.ok(towers.length >= 8 && towers.length <= 14);
  for (const p of towers) assert.ok(Math.abs(fromCentre(c, p) - 30) < 1e-6);
});

test('a gate is left open at its angle, with two posts and a lintel', () => {
  const c = castle(), pieces = planCastle(c), gate = [c.x, c.z + 30];
  for (const w of of(pieces, 'wall')) assert.ok(Math.hypot(w.x - gate[0], w.z - gate[1]) > w.len / 2 + CASTLE_LOOK.gate / 2 - 0.3);
  for (const p of of(pieces, 'corner')) assert.ok(Math.hypot(p.x - gate[0], p.z - gate[1]) > CASTLE_LOOK.gate / 2 + 1);
  const posts = of(pieces, 'gate');
  assert.equal(posts.length, 2);
  assert.ok(Math.abs(Math.hypot(posts[0].x - posts[1].x, posts[0].z - posts[1].z) - CASTLE_LOOK.gate) < 1e-6);
  assert.equal(of(pieces, 'lintel').length, 1);
  assert.equal(of(planCastle(castle({ rings: [ringOf({ gates: [-Math.PI / 2, Math.PI] })] })), 'gate').length, 4);
});

test('a gatehouse takes the place of the plain gate and faces out', () => {
  const c = castle({ buildings: [{ id: 3, kind: 'gatehouse', x: 10, z: 25, ry: 2, done: 1, hp: 100 }] }), pieces = planCastle(c);
  assert.equal(of(pieces, 'gate').length + of(pieces, 'lintel').length, 0);
  assert.ok(Math.abs(of(pieces, 'gatehouse')[0].ry) < 1e-9);
});

test('a segment at 0 is a breach, at half or under is broken', () => {
  const c = castle({ rings: [ringOf({ gates: [], segs: segs((i) => (i === 4 ? 0 : i === 5 ? 50 : i === 6 ? 51 : 100)) })] });
  const walls = of(planCastle(c), 'wall');
  assert.deepEqual([4, 5, 6, 7].map((i) => walls.find((w) => w.seg === i).state), ['breach', 'broken', 'whole', 'whole']);
});

test('segs may be missing, and wall none draws nothing', () => {
  const c = castle({ rings: [{ r: 15, wall: 'stakes', gates: [], hp: 100 }] });
  assert.ok(of(planCastle(c), 'wall').every((w) => w.state === 'whole'));
  assert.equal(planCastle(castle({ rings: [{ r: 15, wall: 'none', gates: [0], hp: 0 }] })).length, 0);
  const low = castle({ rings: [{ r: 15, wall: 'palisade', gates: [], hp: 600, hpMax: 100 }] });
  assert.ok(of(planCastle(low), 'wall').every((w) => w.state === 'broken' && w.h === CASTLE_LOOK.walls.palisade.h));
});

test('buildings keep their place, get a footprint, and unknown kinds become houses', () => {
  const list = planCastle(castle({ rings: [], buildings: [{ id: 4, kind: 'yurt', x: 1, z: 2, ry: 0.5, done: 0.4, hp: 50 }, { id: 5, kind: 'pagoda', x: 3, z: 4, ry: 0, done: 2, hp: 100 }] }));
  assert.deepEqual([list[0].kind, list[0].x, list[0].z, list[0].ry, list[0].done, list[0].r, list[0].state], ['yurt', 1, 2, 0.5, 0.4, CASTLE_LOOK.buildings.yurt.r, 'broken']);
  assert.deepEqual([list[1].kind, list[1].done, list[1].w, list[1].state], ['house', 1, CASTLE_LOOK.buildings.house.w, 'whole']);
});

test('every building the town can put up has a size inside its footprint', () => {
  const radius = { yurt: 3.8, tent: 2.2, house: 3.6, well: 1.6, granary: 3.4, market: 4.2, barracks: 4.8, range: 4.8, stables: 5.2, workshop: 5.2, elephant_yard: 6.4, watchtower: 1.8, tower: 2.8, gatehouse: 5.2, keep: 7 }; // the gatehouse is wider than the town's 4: its towers must flank the 6.4 m gateway
  for (const [kind, limit] of Object.entries(radius)) {
    const s = CASTLE_LOOK.buildings[kind];
    assert.ok(s && s.h > 0, kind);
    assert.ok((s.w ? Math.hypot(s.w, s.d) / 2 : s.r) <= limit, kind);
  }
});

test('health counts in quarters', () => {
  assert.deepEqual([100, 76, 75, 1, 0, -5].map((hp) => quarter(hp, 100)), [4, 4, 3, 1, 0, 0]);
});

test('the signature changes on tenths, quarters, walls and stage, and not on smaller steps', () => {
  const c = fakeState().castles[0], base = castleSignature(c);
  const after = (fn) => { const d = structuredClone(c); fn(d); return castleSignature(d); };
  assert.equal(castleSignature(structuredClone(c)), base);
  assert.equal(c.buildings.find((b) => b.id === 6).done, 0.45);
  const six = (d) => d.buildings.find((b) => b.id === 6);
  assert.equal(after((d) => { six(d).done = 0.49; }), base);
  assert.notEqual(after((d) => { six(d).done = 0.51; }), base);
  assert.equal(after((d) => { d.rings[1].segs[0] = 400; d.buildings[0].hp = 80; }), base);
  assert.notEqual(after((d) => { d.rings[1].segs[0] = 250; }), base);
  assert.notEqual(after((d) => { d.rings[0].wall = 'stone'; }), base);
  assert.notEqual(after((d) => { d.stage++; }), base);
  assert.notEqual(after((d) => { d.buildings.pop(); }), base);
});
