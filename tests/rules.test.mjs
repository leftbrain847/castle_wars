import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step } from '../src/sim/game.js';
import { rules } from '../src/rules.js';
import { sheetRows, playerCastle } from '../src/ui/build_logic.js';

const founded = (seed = 11) => {
  const state = newGame({ seed });
  for (let r = 0; r < 240; r += 10) for (let a = 0; a < 6.2; a += 0.5) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (rules.siteReport(state.map, x, z).ok && rules.canFound(state, x, z).ok) { step(state, 0.1, [{ type: 'found', x, z }]); return state; } }
  throw new Error('nowhere to found');
};

test('the build sheet has something to build, and nothing twice', () => {
  const rows = sheetRows(founded(), rules); assert.ok(rows.town.length > 2, 'town'); assert.ok(rows.walls.length > 0, 'walls'); assert.ok(rows.army.length > 0, 'army');
  for (const g of Object.values(rows)) assert.equal(new Set(g.map((r) => r.kind)).size, g.length);
});
test('what the sheet offers can really be ordered: a barracks, then spearmen from it', () => {
  const state = founded(), castle = playerCastle(state), row = sheetRows(state, rules).town.find((r) => r.kind === 'barracks'); assert.ok(row.ok, JSON.stringify(row));
  const spot = rules.suggestSpot(state, castle, 'barracks'); assert.ok(rules.canPlace(state, castle, 'barracks', spot.x, spot.z).ok);
  step(state, 0.1, [{ type: 'build', castle: castle.id, kind: 'barracks', x: spot.x, z: spot.z }]);
  assert.deepEqual(state.events.filter((e) => e.type === 'refused' && !e.order?.side).map((e) => e.why), []);
  for (let i = 0; i < 1400 && !(castle.buildings.find((b) => b.kind === 'barracks')?.done >= 1); i++) step(state, 0.1, []);
  assert.equal(castle.buildings.find((b) => b.kind === 'barracks').done, 1); state.sides[0].xp = 500;
  assert.ok(sheetRows(state, rules).army.find((r) => r.kind === 'spear').ok); const before = state.squads.filter((q) => !q.side).length;
  step(state, 0.1, [{ type: 'recruit', kind: 'spear' }]); assert.equal(state.squads.filter((q) => !q.side).length, before + 1);
});
