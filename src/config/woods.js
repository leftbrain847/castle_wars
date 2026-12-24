// Filling the map's woods so they read as woods from above (src/render/woods_fill.js). Drawing only. Metres.
export const WOODS = {
  spacing: 3.3,      // room each filler tree wants
  from: 0.3, full: 0.75, // wood density where filling starts, and where it is complete
  keep: 2.3,         // least room from the map's own trees
  most: 1900,        // most trees drawn to fill one map
  scale: 0.86,       // fillers are a little smaller, so the map's own trees stand out
  edge: 0.5,         // below this density a filler is a bush: the wood gets a skirt
  // Round soldiers and where the player looks these vanish, where the map's own trees only turn see-through.
  trees: { minKeep: 0, rim: 0, patch: { fade: 1 }, triBudget: 70000 },
  squad: 9, focus: 9, // metres cleared round each squad and round the look point
};
