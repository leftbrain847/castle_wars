// The toy soldiers' numbers: how they are baked (tools/castle_soldiers/bake.mjs) and what a game needs to read the result. Metres,
// seconds, +y up, the figure faces +z, its left is +x.
export const CASTLE_SOLDIERS = {
  version: 1,
  fps: 30,
  unit: 1 / 8192,
  /** The engine body whose rig the soldiers move on. */
  body: 'kits/football/assets/players/body.gltf',
  /** Body bones kept (in file order) and the finer ones folded into them: fists are closed, toes are one with the boot. */
  bones: ['Hips', 'Spine', 'Spine1', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'],
  gear: ['prop_r', 'prop_l', 'string', 'arrow'],
  /** Most triangles at each level, gear included (near, middle, far). */
  caps: [1500, 400, 80],
  /** Head, hands and gear against life size: they have to read small. */
  big: { head: 1.243, hand: 1.18, gear: 1.1 },
  grip: 0.029, // radius of what a near hand closes on (the sword's grip; spear and bow are about this)
  /** Weapons' thickness at the near, middle and far levels (times true size x gear), so they are not one pixel wide far off. */
  thick: [1.3, 1.8, 1.8],
  shield: 0.8, // share of a full heater shield's size
  /** The face and hands cut from the engine's body (tools/castle_soldiers/skin.mjs). Lengths in metres of a true head,
   *  from its joint: what is kept (below, above, behind), how far past life its forms go (gain, push), where the eyes, brow
   *  and mouth are; triangles at the near and middle levels, and for a hand; the grip the fingers close in. */
  skin: {
    /** The face at the near and middle levels: a row of verts at each height, columns at these bearings (degrees). */
    faces: [
      { rows: [-0.093, -0.07, -0.053, -0.044, -0.033, -0.022, -0.006, 0.013, 0.033, 0.05, 0.078], cols: [0, 7, 17, 29, 48, 94, 140] },
      { rows: [-0.085, -0.045, -0.008, 0.016, 0.07], cols: [0, 17, 46, 120] },
    ],
    /** A finger's half-thickness at the knuckle, middle joint, last joint and tip. */
    radius: { index: [0.0191, 0.0185, 0.0165, 0.0125], middle: [0.0191, 0.0185, 0.0165, 0.0125], ring: [0.0185, 0.0178, 0.0158, 0.0119], pinky: [0.0165, 0.0158, 0.0145, 0.0112], thumb: [0.0277, 0.0231, 0.0191, 0.0132] },
    // what is cut from the body and deepened: heights and depth from the head's joint
    face: {
      below: -0.099, above: 0.085, back: -0.064, smooth: 14, gain: 1.2, lift: 0.35, browY: 0.033, eyeY: 0.013, eyeX: 0.031, mouthY: -0.044,
      push: { brow: 0.004, socket: 0, nose: 0.003, chin: 0.004, jaw: 0.006 },
      /** On the near face: verts at row y (an index into rows) and these bearings are pushed out or in, and shaded. */
      form: {
        chin: { y: 1, at: [0, 7, 17], push: 0.004 },
        underlip: { y: 2, at: [0, 7], push: -0.002, tone: 200 },
        mouth: { y: 3, at: [0, 7, 17], push: -0.004, tone: 160 },
        nostril: { y: 5, at: [0, 7], tone: 190 },
        nose: { y: 6, at: [0], push: 0.006 },
        eye: { y: 7, at: [17], push: -0.004, tone: 125 },
        lid: { y: 7, at: [7, 29], push: -0.002, tone: 215 },
        brow: { y: 8, at: [7, 17, 29], push: 0.008, tone: 215 },
        glabella: { y: 8, at: [0], push: 0.005 },
      },
    },
    shade: { socket: 205, groove: 185 },
    grip: {
      index: [44, 58, 32, 2], middle: [48, 60, 34, 0], ring: [52, 60, 34, 1], pinky: [50, 55, 30, 3], thumb: [50, 44, 12, 24],
      hold: { at: [-0.009, 0.083, 0.052], along: [0.88, 0.46, 0.08], radius: 0.029 },
    },
  },
  /** Darkness of each material as a share of the team colour (255 = the colour itself). */
  tone: { tunic: 255, skirt: 255, fold: 0.82, mail: 250, link: 222, device: 255, belt: 140, hose: 244, boot: 182, face: 255, hand: 255, helm: 228, brim: 214, wood: 240, blade: 255, hilt: 205, shield: 255, rim: 232, boss: 246, quiver: 185, fletch: 250, string: 225 },
  ao: { face: 0.96, faceShade: 0.72, rays: 160, reach: 0.35, strength: 0.34, floor: 0.68, shield: 0.95, far: 0.96 },
  rest: 0.004,
};
