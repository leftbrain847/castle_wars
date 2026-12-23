// The castle's townsfolk, captain and banner carrier: two baked files in the soldiers' format, drawn by src/army.js.
// Kit rule: imports nothing from src/.
//
//   const data = readArmyData(await (await fetch(PEOPLE_FILES.json)).json(), await (await fetch(PEOPLE_FILES.bin)).arrayBuffer());
//   const people = createArmy(data, { sides: ['#2f6fde', '#d8432f'], scale: 1.25, cfg: { triCaps: CASTLE_PEOPLE.officerCaps } });
//   kinds: worker, woman, captain, banner
export { CASTLE_PEOPLE } from './config.js';
export const PEOPLE_FILES = { json: new URL('./assets/people.json', import.meta.url).href, bin: new URL('./assets/people.bin', import.meta.url).href };
