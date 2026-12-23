// Soldiers, riders and townsfolk drawn by the engine's armies (vendor army.js): real bodies and motions, both sides in the
// same draws, near, middle and far levels. Everything else (siege engines, beasts, carts) is handed to units.js.
// Same shape as createUnits, so the picture swaps one for the other: { group, update, counts, dispose }.
import * as THREE from 'three';
import { createArmy, readArmyData } from '../../vendor/3d_engine/army.js';
import { driveArmies } from '../../vendor/3d_engine/army_drive.js';
import { CASTLE_CAVALRY } from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/config.js';
import footJson from '../../vendor/3d_engine/kits/castle/soldiers/assets/army.json';
import footBin from '../../vendor/3d_engine/kits/castle/soldiers/assets/army.bin';
import horseJson from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/assets/cavalry.json';
import horseBin from '../../vendor/3d_engine/kits/castle/soldiers/cavalry/assets/cavalry.bin';
import peopleJson from '../../vendor/3d_engine/kits/castle/soldiers/people/assets/people.json';
import peopleBin from '../../vendor/3d_engine/kits/castle/soldiers/people/assets/people.bin';
import { teamColor } from '../config/render.js';
import { ARCHERY, FIGHT, KINDS } from '../config/battle.js';
import { createUnits } from './units.js';

const bytes = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); // a bundled file may sit anywhere in a bigger buffer
const FILES = { foot: [footJson, footBin], horse: [horseJson, horseBin, { triCaps: CASTLE_CAVALRY.triCaps }], people: [peopleJson, peopleBin] };
const read = {}; // each file is read once a page, however many games are played
const dataOf = (name) => (read[name] ??= readArmyData(FILES[name][0], bytes(FILES[name][1])));

/** Some of a kind are drawn as another: about two in five townsfolk are women. Who is who hangs on the slot, so nobody changes. */
const MIX = { worker: { as: 'woman', of: 5, every: 2 } };

/** tall: () => the picture's height in real pixels, which picks the levels. files: which of FILES this crowd needs. */
export function createMen({ kindNames, actNames, sides, C, tall, files = ['foot', 'horse', 'people'], ...rest }) {
  const armies = files.map((f) => ({ data: dataOf(f), army: createArmy(dataOf(f), { max: C.cap, scale: C.scale, sides: sides.map((s) => teamColor(s.color)), cfg: FILES[f][2] }) }));
  const drive = driveArmies(armies), kind = kindNames.map((k) => drive.kind(k)), act = actNames.map((a) => drive.act(a));
  const mix = kindNames.map((k) => (MIX[k] ? { ...MIX[k], kind: drive.kind(MIX[k].as) } : null));
  // when a blow lands: the battle's own numbers, so arrows leave the bow and swords arrive on the beat
  const period = kindNames.map((k) => KINDS[k]?.period ?? 0), shoot = actNames.indexOf('shoot');
  const others = createUnits({ kindNames: kindNames.map((k, i) => (kind[i] < 0 ? k : 'none')), actNames, sides, C, ...rest });
  const group = new THREE.Group(); group.name = 'men'; group.add(others.group); for (const a of armies) group.add(a.army.group);
  const counts = { total: 0 }; let was = 0;
  return {
    group, counts, armies,
    update(blended, n, units, t, camera) {
      others.update(blended, n, units, t, camera);
      drive.begin(Math.min(0.1, Math.max(0, t - was))); was = t;
      const clock = blended.actT || units.actT;
      for (let i = 0; i < n; i++) {
        const k = units.kind[i], m = mix[k]; let K = kind[k]; if (!(K >= 0)) continue;
        if (m && (i * 3) % m.of < m.every) K = m.kind;
        drive.put(i, K, units.side[i], blended.x[i], blended.y[i], blended.z[i], blended.h[i], act[units.act[i]], units.speed[i], clock[i], period[k], units.act[i] === shoot ? ARCHERY.looseAt : FIGHT.blowAt);
      }
      drive.end(camera, tall());
      counts.total = others.counts.total; for (const a of armies) counts.total += a.army.stats().drawn;
    },
    dispose() { others.dispose(); for (const a of armies) a.army.dispose(); group.clear(); },
  };
}
