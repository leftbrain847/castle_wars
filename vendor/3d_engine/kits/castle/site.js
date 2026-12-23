// The building site the game shows beside anything going up: wooden scaffold poles with ledgers, a ladder, a little stone and timber waiting. Its own small geometry on the
// castle material, so the finished piece holds none of it. Fits inside the same w x d footprint; nothing is drawn far off.
//
//   const site = buildingSite(THREE, { shapePen }, { w: 8, d: 7, h: 5, level: 1, seed: 3 });   // show while building, remove when done
import { castlePen } from './pen.js';

export const SITE = { inset: 0.2, rise: 0.75, most: 5.5, ledgers: [0.45, 0.92], lean: 0.9 }; // metres in from the edge; scaffold height as a share of h and its cap; ledger heights; the ladder's foot

export function buildingSite(THREE, { shapePen }, { w = 6, d = 6, h = 4, level = 0, seed = 1 } = {}) {
  const p = castlePen(shapePen, { seed, level });
  if (level < 2) {
    const near = level === 0, x = w / 2 - SITE.inset, z = d / 2 - SITE.inset, H = Math.min(SITE.most, h * SITE.rise), R = p.R;
    const rod = (a, b, r, o = {}) => p.rod('wood', a, b, r, { seg: 4, ...o }), lump = (slot, cx, y, cz, a, b, c, ry, k = 1) => p.block(slot, cx, y, cz, a, b, c, { b: 0, ry, k });
    // poles down one side and along the back, tied by ledgers
    const poles = [[-x, z], [-x, -z], [0, -z], [x, -z], ...(near ? [[x, 0]] : [])];
    for (const [px, pz] of poles) rod([px, -0.2, pz], [px, H * (0.94 + R() * 0.12), pz], 0.07, { k: 0.8 + R() * 0.2 });
    for (const q of near ? SITE.ledgers : SITE.ledgers.slice(1)) { const y = H * q; rod([-x, y, z], [-x, y, -z], 0.055); rod([-x, y + 0.05, -z], [x, y + 0.05, -z], 0.055); if (near) rod([x, y, -z], [x, y, 0], 0.055); }
    // the ladder against the side's upper ledger
    const top = H * SITE.ledgers[1] + 0.35, foot = -x + Math.min(SITE.lean, x * 0.6), rungs = near ? 4 : 3, lz = z * 0.35;
    for (const s of [-0.3, 0.3]) rod([foot, -0.1, lz + s], [-x + 0.08, top, lz + s], 0.05);
    for (let i = 1; i <= rungs; i++) { const t = i / (rungs + 1); const rx = foot + (-x + 0.08 - foot) * t; rod([rx, top * t, lz - 0.3], [rx, top * t, lz + 0.3], 0.035); }
    if (near) lump('planks', -x + 0.35, H * SITE.ledgers[0] + 0.07, -z * 0.35, 0.65, 0.09, z * 0.9, 0);
    // dressed stone and timber waiting at the front right
    const sx = x - 0.55, sz = z - 0.45;
    lump('stone', sx, -0.05, sz, 0.8, 0.5, 0.55, R() * 0.4 - 0.2); lump('stone', sx - 0.1, 0.45, sz, 0.6, 0.38, 0.5, R() * 0.6 - 0.3);
    if (near) { lump('stone', sx - 0.8, -0.05, sz + 0.1, 0.55, 0.42, 0.45, R() - 0.5); lump('stone', sx + 0.1, -0.05, sz - 0.55, 0.45, 0.35, 0.4, R() - 0.5, 0.85);
      for (let i = 0; i < 3; i++) { const bx = x - 0.25 - (i < 2 ? i * 0.3 : 0.15), y = i < 2 ? 0.13 : 0.38; rod([bx, y, -z * 0.55], [bx, y, z * 0.3], 0.12, { open: false, k: 0.75 + R() * 0.3 }); } }
  }
  return p.geometry(THREE);
}
