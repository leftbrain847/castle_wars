// The castle's toy soldiers: two baked files, drawn by src/army.js. Nothing else is needed at run time (config.js has the
// numbers; tools/castle_soldiers/bake.mjs makes the files). Kit rule: imports nothing from src/.
//
//   const data = readArmyData(await (await fetch(SOLDIER_FILES.json)).json(), await (await fetch(SOLDIER_FILES.bin)).arrayBuffer());
//   const army = createArmy(data, { sides: ['#2f6fde', '#d8432f'], scale: 1.25 });
export { CASTLE_SOLDIERS } from './config.js';
export const SOLDIER_FILES = { json: new URL('./assets/army.json', import.meta.url).href, bin: new URL('./assets/army.bin', import.meta.url).href };
