// One step of the battle, in order. The parts are in the files beside this one.
import { beginStep, ctx } from './ctx.js';
import { syncRings, countPress } from './walls.js';
import { updateMorale, lose } from './morale.js';
import { updateSquads, finishSquads } from './squads.js';
import { actUnits, resolveDamage } from './fight.js';
import { pushApart } from './move.js';
import { stepShots } from './shots.js';
import { stepStones } from './siege.js';
import { bridges } from './moat.js';
import { spawnCrocs } from './crocs.js';

export { setFlag } from './squads.js';

/** Forget squads with nobody left standing (their fallen keep lying until sweepFallen clears them). */
function dropEmpty(state) {
  const { squads } = state;
  let kept = 0;
  for (let k = 0; k < squads.length; k++) if (ctx.info[k].n) squads[kept++] = squads[k];
  if (kept === squads.length) return false;
  squads.length = kept;
  return true;
}

export function battleStep(state, dt) {
  syncRings(state);
  spawnCrocs(state);
  beginStep(state);
  if (dropEmpty(state)) beginStep(state);
  bridges(state, dt);
  countPress(state);
  updateMorale(state, dt);
  updateSquads(state, dt);
  const waiting = actUnits(state, dt);
  pushApart(state);
  stepShots(state, dt);
  stepStones(state, dt);
  resolveDamage(state, lose);
  finishSquads(state, waiting, dt);
}
