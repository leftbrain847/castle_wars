// The player's camera (lane RN): how far it goes and how it feels under a finger.
export const VIEW = {
  fov: 42, near: 0.5, far: 900,
  portrait: { hfov: 32, max: 56 },    // degrees: held upright, the lens widens up to `max` so the sides are not too thin (56 still keeps the sky out)
  dist: { start: 48, site: 210, min: 16, max: 300 },
  pitch: { near: 0.52, far: 0.8 },   // radians down from level: low and close to the men, high over the map
  yaw: 0,
  // Ground between the eye and what it looks at: the camera rises until the view is clear, and after founding it also
  // looks for the side with the clearest view.
  clear: { from: 5, step: 3, over: 0.26, most: 1.28, ease: 3.5, sides: 16, wide: 9, turnCost: 0.05 }, // metres from the look point where checking starts and its step; how far (as a slope) the sight line stays above the ground; steepest pitch; per second; directions tried; metres to each side that should be clear too; pitch a quarter turn must save
  fit: 1.12,                          // room left round a circle that has to fit the picture
  edge: 30,                           // metres the view centre stays inside the map's edge
  glide: { friction: 5.5, min: 0.6, max: 160 }, // after a flick: per second, m/s
  smooth: 14,                         // per second: how fast the camera catches up with what the hand asked for
  ground: { lift: 2.2, clear: 5, ease: 4 }, // look point above the ground; least height of the eye over the ground under it
  tap: { px: 10, ms: 350 }, turnDeadzone: 0.09, wheel: 0.0014, keysTurn: 1.6,
  travel: 5,                          // per second: how fast goTo eases across the map (slower than `smooth`, so the eye can follow)
  mouseTurn: 0.006,                   // radians per pixel of a right or shift drag
  keyPan: 60, keyRepeat: 0.07,        // an arrow press drags this many pixels; Q/E turn keysTurn for this many seconds
  flick: { window: 100, rest: 60, span: 20 }, // ms: speed is measured over `window`; a finger still for `rest` throws nothing
  twoMin: 24,                         // pixels: fingers closer than this give no steady zoom or twist
};
