import { test } from 'node:test';
import assert from 'node:assert';
import { setUpFight, setUpSiege, runFight, tally } from '../src/sim/match.js';
import { save } from '../src/sim/index.js';
import { isAlive } from '../src/sim/state.js';
import { KINDS } from '../src/config/battle.js';

const SPEC = { a: [{ kind: 'spear', count: 24 }], b: [{ kind: 'archer', count: 8 }, { kind: 'cavalry', count: 6 }] };
const of = (s, side) => [...s.units.kind.keys()].filter((i) => isAlive(s.units, i) && s.units.side[i] === side);
const kill = (s, side, n = Infinity) => of(s, side).slice(0, n).forEach((i) => { s.units.hp[i] = 0; });

test('the same input gives the same fight', () => {
  const once = () => {
    const s = setUpFight({ seed: 4, ...SPEC });
    const result = runFight(s, { maxS: 30 });
    return [result, save(s)];
  };
  assert.deepEqual(once(), once());
  assert.notEqual(save(setUpFight({ seed: 4, ...SPEC })), save(setUpFight({ seed: 5, ...SPEC })));
});

test('a fight starts in play with no town, each side attacking the other centre', () => {
  const s = setUpFight({ seed: 1, ...SPEC });
  assert.equal(s.status, 'play');
  assert.equal(s.castles.length, 0);
  assert.deepEqual([of(s, 0).length, of(s, 1).length], [24, 14]);
  for (const q of s.squads) {
    assert.equal(q.order, 'attack');
    assert.ok(q.side === 0 ? q.flag.z > 0 && q.z < 0 : q.flag.z < 0 && q.z > 0);
  }
});

test('mirror swaps the ends with an exact half turn', () => {
  const plain = setUpFight({ seed: 2, ...SPEC });
  const swapped = setUpFight({ seed: 2, ...SPEC, mirror: true });
  assert.equal(plain.units.n, swapped.units.n);
  for (let i = 0; i < plain.units.n; i++) {
    assert.equal(plain.units.side[i], swapped.units.side[i]);
    assert.ok(Math.abs(plain.units.x[i] + swapped.units.x[i]) < 1e-3);
    assert.ok(Math.abs(plain.units.z[i] + swapped.units.z[i]) < 1e-3);
  }
});

test('a side wiped before the first step is scored at once', () => {
  const s = setUpFight({ seed: 1, ...SPEC });
  kill(s, 1);
  const r = runFight(s, { maxS: 10 });
  assert.deepEqual([r.winner, r.end, r.seconds, r.alive], [0, 'wiped', 0, [24, 0]]);
});

test('a side wiped during the fight is scored', () => {
  const s = setUpFight({
    seed: 1, ...SPEC,
    systems: { townStep: (state) => { kill(state, 1); kill(state, 0, 3); } },
  });
  const r = runFight(s, { maxS: 10 });
  assert.deepEqual([r.winner, r.end, r.seconds], [0, 'wiped', 0.1]);
  assert.equal(r.alive[1], 0);
  assert.deepEqual([r.alive[0] + r.lost[0], r.alive[1] + r.lost[1]], [24, 14]);
  assert.equal(r.xp[0], 8 * KINDS.archer.xp + 6 * KINDS.cavalry.xp);
  assert.equal(r.xp[1], r.lost[0] * KINDS.spear.xp);
  assert.equal(r.hpLeft[1], 0);
});

test('running out of time is nobody’s win', () => {
  const r = runFight(setUpFight({ seed: 1, ...SPEC }), { maxS: 0.5 });
  assert.deepEqual([r.winner, r.end, r.seconds], [null, 'time', 0.5]);
});

test('a siege ends when the keep falls or the attackers are gone, not when the garrison is', () => {
  const spec = { seed: 1, wall: 'stone', attackers: [{ kind: 'sword', count: 10 }] };
  const s = setUpSiege(spec);
  assert.equal(s.castles[0].rings[0].wall, 'stone');
  assert.equal(s.sides[0].castleId, s.castles[0].id);
  assert.equal(runFight(s, { maxS: 0.3 }).end, 'time');
  s.castles[0].keepHp = 0;
  assert.deepEqual([runFight(s).winner, runFight(s).end], [1, 'keep']);
  const held = setUpSiege({ ...spec, garrison: [{ kind: 'archer', count: 8 }] });
  kill(held, 1);
  assert.equal(runFight(held).winner, 0);
});

test('tally runs every seed from both ends', () => {
  const t = tally({ ...SPEC, maxS: 0.3 }, [1, 2]);
  assert.deepEqual([t.fights, t.stalemates, t.win], [4, 4, [0, 0]]);
  assert.ok(Math.abs(t.seconds - 0.3) < 1e-9);
});
