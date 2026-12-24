// Everybody on the field, drawn by the engine: soldiers, riders and townsfolk as baked, animated armies. Which clip plays,
// and when a blow lands, follows the sim. Trebuchets, elephants, rams and crocs are units.js's until the engine's siege kit is in.
import { readArmyData } from '../../vendor/3d_engine/army_data.js';
import { createArmy } from '../../vendor/3d_engine/army.js';
import { driveArmies } from '../../vendor/3d_engine/army_drive.js';
import { CASTLE_CAVALRY } from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/index.js';
import { CASTLE_PEOPLE } from '../../vendor/3d_engine/kits/castle/soldiers/people/index.js';
import * as THREE from 'three';
import { ARMIES, MACHINES, teamColor } from '../config/render.js';
import { FOLK_ACTS_DRAWN } from './folk.js';

const read = ([json, bin]) => readArmyData(json, bin);

/** kinds: the sim's KIND_BY_ID (names and periods); acts: its act names by number; blows: { attack, shoot, engine }: when in its period a blow lands, an arrow leaves, a machine lets go (0..1). */
export function createArmies({ files, kinds, acts, blows, sides, slots, folkSlots }) { // slots: how many places the sim's unit list has; every army must know them all, or it drops men with high numbers
  const colours = sides.map((s) => teamColor(s.color)), group = new THREE.Group(); group.name = 'armies';
  const data = { foot: read(files.foot), riders: read(files.riders), people: read(files.people) };
  const make = (d, o) => { const a = createArmy(d, { sides: colours, scale: ARMIES.scale, ...o }); group.add(a.group); return a; };
  const foot = make(data.foot, { max: slots, trisBudget: ARMIES.tris.foot }), riders = make(data.riders, { max: slots, trisBudget: ARMIES.tris.riders, cfg: { triCaps: CASTLE_CAVALRY.triCaps } }), people = make(data.people, { max: slots + folkSlots, trisBudget: ARMIES.tris.people, cfg: { triCaps: CASTLE_PEOPLE.officerCaps } });
  const men = driveArmies([{ army: foot, data: data.foot }, { army: riders, data: data.riders }, { army: people, data: data.people }]);

  const machine = kinds.map((k) => MACHINES.includes(k.name)), manKind = kinds.map((k) => (MACHINES.includes(k.name) ? -1 : men.kind(k.name))), manAct = acts.map((a) => men.act(a)), RUN = acts.indexOf('run'), SHOOT = acts.indexOf('shoot');
  const worker = men.kind('worker'), woman = men.kind('woman'), folkAct = FOLK_ACTS_DRAWN.map((a) => men.act(a));
  return {
    group, foot, riders, people,
    /** at: blended places; n and units: the sim's; folkAt, folk: the same for townsfolk (src/render/folk.js). */
    draw(at, n, units, folkAt, folk, dt, camera, viewHeight) {
      men.begin(dt);
      for (let i = 0; i < n; i++) {
        const k = units.kind[i]; if (!k || machine[k]) continue; const act = units.act[i], period = kinds[k].period || 1, blow = act !== SHOOT ? blows.attack : blows.shoot;
        men.put(i, manKind[k], units.side[i], at.x[i], at.y[i], at.z[i], at.h[i], manAct[act], act === RUN ? Math.max(units.speed[i], 2) : units.speed[i], units.actT[i], period, blow);
      }
      for (let i = 0, base = units.kind.length; i < folk.n; i++) if (folk.kind[i] === 1) men.put(base + i, (i * 3) % 5 < 2 ? woman : worker, folk.side[i], folkAt.x[i], folkAt.y[i], folkAt.z[i], folkAt.h[i], folkAct[folk.act[i]], folk.speed[i], -1);
      men.end(camera, viewHeight);
    },
    dispose() { foot.dispose(); riders.dispose(); people.dispose(); group.removeFromParent(); },
  };
}
