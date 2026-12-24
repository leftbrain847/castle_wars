// The townsfolk, captain and banner carrier: how they are baked (tools/castle_people/bake.mjs) and what a game needs to
// read the result. The rig, units and ambient occlusion are the soldiers' own (../config.js).
import { CASTLE_SOLDIERS } from '../config.js';

export const CASTLE_PEOPLE = {
  version: 1,
  fps: CASTLE_SOLDIERS.fps,
  unit: CASTLE_SOLDIERS.unit,
  body: CASTLE_SOLDIERS.body,
  bones: CASTLE_SOLDIERS.bones,
  /** Gear bones: right-hand piece (sword, mallet), left-hand or shoulder piece (shield, load), the banner's pole and the
   *  three moving columns of its flag. */
  gear: ['prop_r', 'prop_l', 'pole', 'flag1', 'flag2', 'flag3'],
  /** Most triangles at each level (near, middle, far): townsfolk as the soldiers, officers a little more. */
  caps: [1500, 400, 80],
  officerCaps: [2000, 600, 130],
  officers: ['captain', 'banner'],
  /** Darkness of each material as a share of the team colour (255 = the colour itself). */
  tone: { tunic: 255, skirt: 250, dress: 255, apron: 196, sleeve: 255, skin: 255, hair: 190, scarf: 228, cap: 206, hood: 232, belt: 140, hose: 244, boot: 182, sack: 238, tie: 170, timber: 216, grain: 180, mallet: 212, haft: 228, cloak: 232, hem: 196, helm: 255, slit: 120, plume: 255, pole: 216, finial: 246, flag: 255, device: 212, scabbard: 184 },
  /** The banner: the pole below and above the grip (m), the cloth's height and length, how far it hangs at rest (share of
   *  each column's length that goes down), its ripple (rad) and how many columns of quads it is drawn with. */
  flag: { butt: -1.04, top: 2.55, height: 1.02, length: 1.6, sag: 0.34, ripple: 0.55, waves: 1.6, columns: 6, notch: 0.36, gap: 0.018, floor: 1.5 },
  /** The officers stand this much over a soldier (mesh, gear and movement alike); the townsfolk's props over life size. */
  officerScale: 1.2,
  propScale: 1.3,
  /** Thicker limbs, hands and heads so a figure still reads at game distance, by level (near, middle, far). */
  chunk: { head: [1, 1.18, 1.22], limb: [1.04, 1.2, 1.25], arm: [1.2, 1.22, 1.25] },
};
