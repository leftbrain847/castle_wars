// The read-only questions the HUD may ask (docs/interfaces.md, The HUD), answered by the lanes that own them.
// Where two lanes call the same question differently, the difference is settled here and nowhere else.
import * as town from './town/index.js';
import * as ground from './map/index.js';
import { save } from './sim/game.js';

export const rules = {
  ...ground, ...town, save,
  // the HUD hands over the castle and asks for recruits separately; the town wants the side and lists both
  buildOptions: (state, castle) => town.buildOptions(state, castle?.side ?? 0).filter((r) => r.group !== 'army'),
};
