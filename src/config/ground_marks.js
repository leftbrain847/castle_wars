// What helps a player read the land: worn tracks, a tint by height, and country beyond the map's edge. Metres.
export const MARKS = {
  track: {
    width: 3.4, amount: 0.9,  // a worn track up each ramp; amount 0..1 is how bare it is
    lead: 16,                 // how far it runs on past the ramp's foot and head
    fade: 14,                 // and thins out over this much at each end
    every: 2, soften: 3,      // spacing of its points; how often its corners are rounded off
  },
  tint: { highFrom: 3.5, highTo: 9.5, colors: { high: '#aaa178' } }, // grass turns pale and dry between these heights
  beyond: {
    rings: [-1, 10, 24, 44, 72, 110, 160, 230, 320, 440, 580], // metres past the edge
    along: 8,                 // spacing of points along the edge
    tuck: 0.12,               // the first ring sits this far under the map's own ground
    roll: 15, rollSpan: 130,  // hills out there: how high, how wide
    from: 20, full: 260,      // no hills nearer the edge than this, full height by here
    settle: 150,              // the edge's own ups and downs die away over this much
    cell: 8,                  // spacing of the shading out there
    least: 0.6,               // never lower than this above the water, or the ground turns to sand
  },
};
