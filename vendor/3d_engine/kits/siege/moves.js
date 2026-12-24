// How a battle sim's acts are played by the siege kinds (src/beast_drive.js): sim act -> clip, and when in the clip the blow lands.
//   const drive = driveBeasts(createBeasts(SIEGE_KINDS, { sides }), SIEGE_MOVES);
import { trebuchetTrack } from './trebuchet.js';
import { ELEPHANT } from './elephant.js';
import { CROC } from './croc.js';
import { RAM } from './ram.js';
import { BALLISTA } from './ballista.js';
import { CANNON } from './cannon.js';

export const SIEGE_MOVES = {
  trebuchet: { idle: 'ready', walk: 'roll', run: 'roll', shoot: { act: 'throw', hit: trebuchetTrack().release.t, reload: 'load', after: 3.4 }, fall: 'wreck' },
  ballista: { idle: 'ready', walk: 'roll', run: 'roll', shoot: { act: 'shoot', hit: BALLISTA.release, reload: 'load', after: 1 }, fall: 'wreck' },
  cannon: { idle: 'ready', walk: 'roll', run: 'roll', shoot: { act: 'fire', hit: CANNON.release, reload: 'load', after: 1.6 }, fall: 'wreck' },
  elephant: { idle: 'idle', walk: 'walk', run: 'charge', attack: { act: 'attack', hit: ELEPHANT.attack.hit }, fall: 'fall' },
  croc: { idle: 'float', walk: 'swim', run: 'swim', attack: { act: 'lunge', hit: CROC.lunge.bite }, fall: 'die' },
  ram: { idle: 'ready', walk: 'roll', run: 'roll', attack: { act: 'swing', hit: RAM.hit, loop: true }, fall: 'wreck' },
};

/** How much bigger than life each kind is best drawn so it reads from about 45 m on a phone: pass it as put()'s `scale`, or add()'s. */
export const SIEGE_SIZE = { trebuchet: 1, elephant: 1.15, ram: 1.1, ladder: 1, ballista: 1.4, croc: 1.4, cannon: 1.5 };
