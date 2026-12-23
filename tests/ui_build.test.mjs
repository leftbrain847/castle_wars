import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UI } from '../src/config/ui.js';
import { step } from '../src/sim/index.js';
import { ICONS } from '../src/ui/icons.js';
import { attackLine, clock, foesLeft, sheetRows } from '../src/ui/build_logic.js';
import { fakeRules, makeFake } from './ui_demo/fake.js';

const play = (opt) => { const s = makeFake(opt ?? {}); step(s, 0.1, [{ type: 'found', x: 0, z: 0 }]); s.sides[0].xp = 100; return s; };

test('the sheet sorts things into tabs, what you can afford first', () => {
  const r = sheetRows(play(), fakeRules);
  assert.deepEqual(r.walls.map((q) => q.kind), ['stakes', 'palisade', 'moat']);
  assert.deepEqual(r.army.map((q) => [q.kind, q.ok]), [['spear', true], ['archer', false]]);
  const firstNo = r.town.findIndex((q) => !q.ok);
  assert.ok(r.town.slice(firstNo).every((q) => !q.ok));
});
test('too dear keeps its description; blocked says why', () => {
  const s = play(), town = Object.fromEntries(sheetRows(s, fakeRules).town.map((q) => [q.kind, q]));
  assert.equal(town.workshop.ok, false);
  assert.equal(town.workshop.line, UI.build.what.workshop);
  assert.equal(town.house.line, 'Needs a stake fence first.');
  s.sides[0].xp = 5;
  assert.ok(sheetRows(s, fakeRules).town.every((q) => !q.ok), 'price is checked even when the rule forgets to');
});
test('only things with a spot are placed by hand', () => {
  const r = sheetRows(play(), fakeRules);
  assert.equal(r.town.find((q) => q.kind === 'tent').placed, true);
  assert.equal(r.walls.find((q) => q.kind === 'stakes').placed, false);
  assert.ok(r.army.every((q) => !q.placed));
});
test('no castle or no rules gives an empty sheet, not an error', () => {
  assert.deepEqual(sheetRows(makeFake({}), fakeRules), { town: [], walls: [], army: [] });
  assert.deepEqual(sheetRows(play(), {}), { town: [], walls: [], army: [] });
});
test('everything with a description has an icon', () => { for (const k of Object.keys(UI.build.what)) assert.ok(ICONS.includes(k), k); });
test('the attack line counts down, warns, then counts attackers', () => {
  const s = play();
  assert.deepEqual(attackLine(s), { kind: 'none', text: '' });
  s.director = { nextAt: s.t + 80, size: 'large' };
  assert.deepEqual(attackLine(s), { kind: 'next', text: 'Large attack 1:20' });
  s.director = { nextAt: s.t + 9.2 };
  assert.deepEqual(attackLine(s), { kind: 'soon', text: 'Attack 0:10' });
  assert.equal(foesLeft(s.units), 0);
  assert.equal(attackLine(s, 48).text, '48 attacking');
  assert.equal(clock(-3), '0:00');
});
test('the price tag says how many XP you are short, only when that is the reason', () => {
  const s = play(), town = Object.fromEntries(sheetRows(s, fakeRules).town.map((q) => [q.kind, q.short]));
  assert.equal(town.workshop, 30); assert.equal(town.tent, 0); assert.equal(town.house, 0);
});
