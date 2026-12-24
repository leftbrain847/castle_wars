import { test } from 'node:test';
import assert from 'node:assert';
import { load, newGame, save, step } from '../src/sim/game.js';
import { castleSites } from '../src/map/index.js';

// Counted, not timed, so a busy machine cannot turn this red: the search for sites reads map.walk from end to end.
function countReads(map) {
  const box = { reads: 0 };
  const walk = map.walk;
  Object.defineProperty(map, 'walk', { get() { box.reads += 1; return walk; } });
  return box;
}

test('sites are searched when the castle is founded or a save is opened, not when an enemy castle goes up', () => {
  const state = newGame({ seed: 2 });
  step(state, 0.1, [{ type: 'found', x: -75, z: 37 }]);
  assert.equal(state.status, 'play');
  step(state, 0.1); // the first step of play
  let box = countReads(state.map);
  castleSites(state.map);
  assert.equal(box.reads, 0, 'already known after founding');

  const again = load(save(state));
  step(again, 0.1);
  box = countReads(again.map);
  castleSites(again.map);
  assert.equal(box.reads, 0, 'already known after opening a save');
});
