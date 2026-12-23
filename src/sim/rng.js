// mulberry32. The whole state is the uint32 `s`, so it saves as { s }. rng() and rng.next() are the same.
function next() {
  this.s = (this.s + 0x6d2b79f5) >>> 0;
  let t = this.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function range(a, b) { return a + (b - a) * this.next(); }
function int(n) { return Math.floor(this.next() * n); }
function toJSON() { return { s: this.s }; }

export function makeRng(seed) {
  const rng = () => rng.next();
  return Object.assign(rng, { s: seed >>> 0, next, range, int, toJSON });
}
