// The castle's toy lancer: two baked files, drawn by src/army.js as the kind `cavalry`. config.js has the numbers;
// tools/castle_cavalry/bake.mjs makes the files. Kit rule: imports nothing from src/.
//
//   const data = readArmyData(await (await fetch(CAVALRY_FILES.json)).json(), await (await fetch(CAVALRY_FILES.bin)).arrayBuffer());
//   const army = createArmy(data, { sides: ['#2f6fde', '#d8432f'], scale: 1.25, cfg: { triCaps: CASTLE_CAVALRY.triCaps } });
export { CASTLE_CAVALRY } from './config.js';
export const CAVALRY_FILES = { json: new URL('./assets/cavalry.json', import.meta.url).href, bin: new URL('./assets/cavalry.bin', import.meta.url).href };
