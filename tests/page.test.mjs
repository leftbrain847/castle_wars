import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the page has one place for the game code and loads nothing from elsewhere', () => {
  const html = read('src/page/index.html');
  assert.equal(html.split('<!-- BUNDLE -->').length, 2);
  assert.doesNotMatch(html, /https?:\/\/|<link|@import|@font-face/);
  for (const id of ['view', 'ui', 'title', 'said', 'bar']) assert.match(html, new RegExp(`id="${id}"`));
});
test('every order the HUD can give is one the joined systems answer', async () => {
  const [{ newGame, step }, ground, town] = await Promise.all([import('../src/sim/index.js'), import('../src/map/index.js'), import('../src/town/index.js')]);
  const main = read('src/main.js'); for (const s of ['makeMap', 'findPath', 'townOrder', 'townStep']) assert.match(main, new RegExp(`${s}: (ground|town)\\.${s}`));
  const systems = { makeMap: ground.makeMap, findPath: ground.findPath, townOrder: town.townOrder, townStep: town.townStep }, state = newGame({ seed: 11, systems });
  let at = null; for (let r = 0; r < 200 && !at; r += 10) for (let a = 0; a < 6.2; a += 0.5) { const x = Math.sin(a) * r, z = Math.cos(a) * r; if (town.canFound(state, x, z).ok) { at = { x, z }; break; } }
  step(state, 0.1, [{ type: 'found', ...at }]); assert.equal(state.status, 'play'); assert.equal(state.castles[0].buildings[0].kind, 'yurt');
  assert.ok(state.events.some((e) => e.type === 'founded' && e.castle === state.sides[0].castleId), 'main.js moves the camera on this event');
});
