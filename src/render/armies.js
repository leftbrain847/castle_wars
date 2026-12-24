// Everybody on the field, drawn by the engine: soldiers, riders and townsfolk as baked, animated armies; trebuchets,
// elephants, rams and crocs as a herd with moving parts. Which clip plays, and when a blow lands, follows the sim.
import { readArmyData } from '../../vendor/3d_engine/army_data.js';
import { createArmy } from '../../vendor/3d_engine/army.js';
import { driveArmies } from '../../vendor/3d_engine/army_drive.js';
import { createBeasts } from '../../vendor/3d_engine/beast_rig.js';
import { driveBeasts } from '../../vendor/3d_engine/beast_drive.js';
import { SIEGE_KINDS, SIEGE_MOVES, SIEGE_SIZE } from '../../vendor/3d_engine/kits/siege/index.js';
import { CASTLE_CAVALRY } from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/index.js';
import { CASTLE_PEOPLE } from '../../vendor/3d_engine/kits/castle/soldiers/people/index.js';
import * as THREE from 'three';
import { ARMIES, MACHINES, teamColor } from '../config/render.js';
import { FOLK_ACTS_DRAWN } from './folk.js';

/** The number of the figure that draws this kind. A kind the engine has no figure for yet gets its stand-in and is never left out. */
export function drawnAs(men, name) { const own = men.kind(name); return own >= 0 ? own : men.kind(ARMIES.standIn[name] ?? ARMIES.standIn.any); }

const read = ([json, bin]) => readArmyData(json, bin);

/** kinds: the sim's KIND_BY_ID (names and periods); acts: its act names by number; blows: { attack, shoot, engine }: when in its period a blow lands, an arrow leaves, a machine lets go (0..1). */
export function createArmies({ files, kinds, acts, blows, sides, waterLevel = -Infinity, moatWater = () => null, slots, folkSlots }) { // slots: how many places the sim's unit list has; every army must know them all, or it drops men with high numbers
  const colours = sides.map((s) => teamColor(s.color)), group = new THREE.Group(); group.name = 'armies';
  const data = { foot: read(files.foot), riders: read(files.riders), people: read(files.people) };
  const make = (d, o) => { const a = createArmy(d, { sides: colours, scale: ARMIES.scale, ...o }); group.add(a.group); return a; };
  const foot = make(data.foot, { max: slots, trisBudget: ARMIES.tris.foot }), riders = make(data.riders, { max: slots, trisBudget: ARMIES.tris.riders, cfg: { triCaps: CASTLE_CAVALRY.triCaps } }), people = make(data.people, { max: slots + folkSlots, trisBudget: ARMIES.tris.people, cfg: { triCaps: CASTLE_PEOPLE.officerCaps } });
  const men = driveArmies([{ army: foot, data: data.foot }, { army: riders, data: data.riders }, { army: people, data: data.people }]);
  const herd = createBeasts(SIEGE_KINDS, { sides: colours }), beasts = driveBeasts(herd, SIEGE_MOVES); group.add(herd.group);

  const manKind = kinds.map((k) => (MACHINES.includes(k.name) ? -1 : drawnAs(men, k.name))), beast = kinds.map((k) => (MACHINES.includes(k.name) ? k.name : null)), manAct = acts.map((a) => men.act(a)), RUN = acts.indexOf('run'), SHOOT = acts.indexOf('shoot');
  const worker = men.kind('worker'), woman = men.kind('woman'), folkAct = FOLK_ACTS_DRAWN.map((a) => men.act(a));
  return {
    group, foot, riders, people, herd,
    /** at: blended places; n and units: the sim's; folkAt, folk: the same for townsfolk (src/render/folk.js). */
    draw(at, n, units, folkAt, folk, dt, camera, viewHeight) {
      men.begin(dt); beasts.begin(dt);
      for (let i = 0; i < n; i++) {
        const k = units.kind[i]; if (!k) continue; const act = units.act[i], period = kinds[k].period || 1, blow = act !== SHOOT ? blows.attack : beast[k] ? blows.engine : blows.shoot;
        if (beast[k]) { const y = beast[k] === 'croc' ? moatWater(at.x[i], at.z[i]) ?? Math.max(waterLevel, at.y[i]) : at.y[i]; beasts.put(i, beast[k], units.side[i], at.x[i], y, at.z[i], at.h[i], acts[act], units.actT[i], period, blow, units.speed[i], SIEGE_SIZE[beast[k]]); }
        else men.put(i, manKind[k], units.side[i], at.x[i], at.y[i], at.z[i], at.h[i], manAct[act], act === RUN ? Math.max(units.speed[i], 2) : units.speed[i], units.actT[i], period, blow);
      }
      for (let i = 0, base = units.kind.length; i < folk.n; i++) if (folk.kind[i] === 1) men.put(base + i, (i * 3) % 5 < 2 ? woman : worker, folk.side[i], folkAt.x[i], folkAt.y[i], folkAt.z[i], folkAt.h[i], folkAct[folk.act[i]], folk.speed[i], -1);
      men.end(camera, viewHeight); beasts.end(); herd.update(dt, camera);
    },
    dispose() { foot.dispose(); riders.dispose(); people.dispose(); herd.dispose?.(); group.removeFromParent(); },
  };
}
