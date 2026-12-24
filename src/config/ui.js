// Everything a player can see or feel in the HUD. Metres and seconds, CSS pixels for screen sizes.
import { AGE_MINUTES } from './ages.js';

export const UI = {
  // The plastics you can pick. `foe` is the army you face: chosen to stay apart for colour-blind players too (tested).
  colors: [
    { id: 'blue', name: 'Blue', hex: '#2f6fde', foe: 'red' },
    { id: 'red', name: 'Red', hex: '#d8432f', foe: 'blue' },
    { id: 'gold', name: 'Gold', hex: '#e9b22c', foe: 'purple' },
    { id: 'purple', name: 'Purple', hex: '#7a46c4', foe: 'gold' },
    { id: 'green', name: 'Green', hex: '#1f9d63', foe: 'purple' },
    { id: 'ivory', name: 'Ivory', hex: '#efe9da', foe: 'red' },
  ],
  startColor: 'blue',
  foeMinDistance: 28, // Lab distance between you and your foe, in normal and red-green colour-blind sight
  shade: { panel: 0.8, panelBase: '#12161b', text: '#f4f6f3', textContrast: 7.5, lit: 0.3, deep: 0.38 },

  tap: { min: 44, squad: 46, letGo: 24 }, // smallest touch target; how near a tap must be to pick a squad, and to let the chosen one go
  update: { slowHz: 5 }, // how often texts and counts refresh (pins move every frame)

  squads: {
    enemyTap: 40,     // a tap this near an enemy squad (CSS pixels) means "attack them"
    pinHeight: 5.5,   // metres above the ground
    allGap: 9,        // metres between flags when everyone is sent at once
    near: 6,          // metres from its flag at which a squad counts as arrived
    names: {
      spear: 'Spearmen', sword: 'Swordsmen', archer: 'Archers', cavalry: 'Cavalry', trebuchet: 'Trebuchet',
      elephant: 'War elephant', ram: 'Ram', captain: 'Captain', worker: 'Townsfolk', croc: 'Crocodile',
    },
  },

  homeM: 45, // an enemy squad this near its own castle's wall is at home, not attacking
  status: { thereM: 22, soonS: 25, toastS: 3.2, sizes: { small: 'small', medium: 'medium', large: 'large' } },

  build: {
    tabs: [['town', 'Town'], ['walls', 'Walls'], ['army', 'Army']],
    walls: ['stakes', 'palisade', 'stone', 'moat', 'crocs', 'great_castle', 'watchtower', 'tower', 'gatehouse', 'keep'],
    placed: { inside: true, ring: true, gate: true }, // a `spot` in this table means you choose where it goes
    // One short line each: what it does for you.
    what: {
      yurt: 'The heart of the camp. Lose it and the game ends.', tent: 'Quick homes that pack up when you move.', house: 'Homes for more people.',
      well: 'Ends thirst, helps with fires.', granary: 'Newcomers arrive sooner.', market: 'Earns a little XP all the time.',
      barracks: 'Trains spearmen, then swordsmen.', range: 'Trains archers.', stables: 'Trains cavalry.', workshop: 'Builds trebuchets.', elephant_yard: 'Trains war elephants.',
      watchtower: 'Archers on it see and shoot further.', tower: 'A strong corner for the wall.', gatehouse: 'A gate that takes a beating.', keep: 'A far stronger heart than the yurt.',
      stakes: 'Slows attackers down.', palisade: 'A real wall of timber.', stone: 'Holds off everything but siege.', moat: 'Attackers must come by the gate.', crocs: 'Guards for the moat.', great_castle: 'The finest castle there is.',
      spear: 'Hold a line. Good against horses.', sword: 'Quick killers up close.', archer: 'Shoot from behind the line, better from high up.', cavalry: 'Fast. Hits archers and the flanks.', trebuchet: 'Throws stones at walls and crowds.', elephant: 'Walks through anything but spears.',
    },
  },

  grow: {
    escortSlope: 0.4, // steeper than this and they gather at the site itself
    escort: 26, // metres short of the new site where squads that march with the carts plant their flags
    ringPoints: 72, // corners of the circle drawn for a new wall
    step: 1,        // metres the slider moves at a time
    // By crowding(castle).mood.
    moods: {
      roomy: ['Room to spare', 'There is space for more people inside the walls.'],
      busy: ['Filling up', 'Work is a little slower. Think about where the town goes next.'],
      crowded: ['Crowded', 'Building is slow and trouble comes more often. Push the wall out, or move.'],
      full: ['Full', 'No room for recruits, and nobody else will come. Push the wall out, or move.'],
    },
    homeless: ['Short of homes', 'Build tents or houses, or push the wall out to make room for them.'],
    nudgeAt: ['crowded', 'full'], // say so once, each time the town gets this bad
    nudge: { crowded: 'The town is getting crowded. Tap the people count to expand or move.', full: 'The town is full. Tap the people count to expand or move.' },
    caravan: { pack: 'Loading the carts', walk: 'On the road', unpack: 'Setting up camp' },
  },

  // What each town problem means, and what fixing it is called.
  problems: {
    fire: ['Something is burning down.', 'Put it out'], thirst: ['People are leaving to find water.', 'Fetch water'],
    sickness: ['The sick can’t work, and it spreads.', 'Send a healer'], theft: ['Someone is after your stores.', 'Set a guard'],
    feud: ['Two families have stopped working.', 'Settle it'], festival: ['They want to celebrate. Newcomers would hear of it.', 'Pay for it'],
  },

  minimap: {
    px: 104, base: 108, // size on screen; pixels in the painted ground
    // by map.kinds number: grass, high, sand, rock, shore, bed, wood
    kinds: ['#8b9670', '#a8a284', '#cbb98c', '#8a857c', '#c0b38f', '#3f8299', '#6d7a5a'], water: '#3f8299',
    light: 0.09, // how strongly slopes are shaded
  },

  ages: { on: `A new age every ${AGE_MINUTES} minutes: on`, off: 'New ages: off' }, // the switch on the colour screen

  speeds: [1, 2],

  site: {
    // The best spots are found by asking siteReport on a grid, a few each frame so the map never stutters.
    grid: 15, perFrame: 6, edge: 0.1, keep: 5, apart: 0.12, // edge and apart are shares of the map's size
    // Set from real maps: strong plateaus have 1,300 to 6,000 m2, open meadow about 10,000.
    // [up to, word, strength 0..1]. The last row catches everything above.
    height: [[1.5, 'Low ground', 0.1], [4, 'A slight rise', 0.35], [9, 'High ground', 0.75], [Infinity, 'Commanding', 1]],
    water: [[25, 'At your walls', 1], [70, 'A short walk', 0.65], [400, 'Far', 0.3], [Infinity, 'None near', 0.05]],
    room: [[2400, 'Tight', 0.2], [4300, 'Room for a town', 0.5], [7500, 'Room to grow', 0.8], [Infinity, 'Wide open', 1]],
    forest: [[0.08, 'Bare', 0.1], [0.3, 'Some trees', 0.5], [1, 'Wooded', 0.9]],
    ways: [[1, 'One way in', 1], [2, 'Two ways in', 0.75], [4, 'A few ways in', 0.45], [Infinity, 'Open all round', 0.15]],
    strong: 0.7, weak: 0.3,
    middle: 0.27, // share of the map's size, out from the centre, that counts as the middle
    goodScore: 0.4,
    firstLook: 8, // how many of the map's own sites are weighed to choose where the screen opens
  },
};
