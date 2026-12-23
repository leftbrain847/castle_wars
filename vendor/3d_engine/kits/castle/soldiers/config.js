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
  /** Weapons' thickness at the near, middle and far levels (times true size x gear), so they are not one pixel wide far off. */
  thick: [1.3, 1.8, 1.8],
  shield: 0.8, // share of a full heater shield's size
  /** Darkness of each material as a share of the team colour (255 = the colour itself). */
  tone: { tunic: 255, skirt: 255, fold: 0.82, mail: 250, link: 222, device: 255, belt: 140, hose: 244, boot: 182, face: 255, eye: 80, hand: 255, helm: 255, brim: 232, wood: 240, blade: 255, hilt: 205, shield: 255, rim: 232, boss: 246, quiver: 185, fletch: 250, string: 225 },
  ao: { rays: 160, reach: 0.35, strength: 0.34, floor: 0.68, shield: 0.95, far: 0.96 },
  rest: 0.004,
};
