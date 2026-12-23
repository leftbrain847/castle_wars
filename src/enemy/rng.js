// Small seeded random numbers. The whole state is one integer kept on an object (mulberry32).
export function random(box) {
  box.rng = (box.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(box.rng ^ (box.rng >>> 15), 1 | box.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (box, [lo, hi]) => lo + (hi - lo) * random(box);

export const pick = (box, list) => list[Math.floor(random(box) * list.length)];

export function weighted(box, list, weightOf) {
  let left = random(box) * list.reduce((sum, item) => sum + weightOf(item), 0);
  for (const item of list) {
    left -= weightOf(item);
    if (left < 0) return item;
  }
  return list[list.length - 1];
}
