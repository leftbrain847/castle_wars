// Everything a player can see or feel in the HUD. Metres and seconds, CSS pixels for screen sizes.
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

  tap: { min: 44, squad: 46 }, // smallest touch target; how near a tap must be to a squad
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

  site: {
    // The best spots are found by asking siteReport on a grid, a few each frame so the map never stutters.
    grid: 15, perFrame: 6, edge: 0.1, keep: 5, apart: 0.12, // edge and apart are shares of the map's size
    // [up to, word, strength 0..1]. The last row catches everything above.
    height: [[1.5, 'Low ground', 0.1], [4, 'A slight rise', 0.35], [9, 'High ground', 0.75], [Infinity, 'Commanding', 1]],
    water: [[25, 'At your walls', 1], [70, 'A short walk', 0.65], [150, 'Far', 0.3], [Infinity, 'None near', 0.05]],
    room: [[1200, 'Tight', 0.2], [2600, 'Room for a town', 0.55], [5000, 'Room to grow', 0.8], [Infinity, 'Wide open', 1]],
    forest: [[0.08, 'Bare', 0.1], [0.3, 'Some trees', 0.5], [1, 'Wooded', 0.9]],
    ways: [[1, 'One way in', 1], [2, 'Two ways in', 0.75], [4, 'A few ways in', 0.45], [Infinity, 'Open all round', 0.15]],
    strong: 0.7, weak: 0.3,
  },
};
