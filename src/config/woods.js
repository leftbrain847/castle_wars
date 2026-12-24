// Filling the map's woods so they read as woods from above (src/render/woods_fill.js). Drawing only. Metres.
export const WOODS = {
  spacing: 3.3,      // room each filler tree wants
  from: 0.3, full: 0.75, // wood density where filling starts, and where it is complete
  keep: 2.3,         // least room from the map's own trees
  most: 1900,        // most trees drawn to fill one map
  scale: 0.86,       // fillers are a little smaller, so the map's own trees stand out
  edge: 0.5,         // below this density a filler is a bush: the wood gets a skirt
};
