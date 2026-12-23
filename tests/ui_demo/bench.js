// A bench for the HUD alone: a flat painted map stands in for the game. Serve the repo root and open tests/ui_demo/.
import { createUI } from '../../src/ui/index.js';
import { makeMap } from '../../src/map/index.js';
import { makeFake, fakeRules } from './fake.js';

const cv = document.getElementById('c'), g = cv.getContext('2d'), cam = { x: 0, z: 0, k: 1.6 }; // k: pixels a metre
const TILT = 0.62;
const view = {
  project(x, y, z) { const X = innerWidth / 2 + (x - cam.x) * cam.k, Y = innerHeight / 2 + ((z - cam.z) * TILT - y) * cam.k; return { x: X, y: Y, visible: X > -60 && X < innerWidth + 60 && Y > -60 && Y < innerHeight + 60 }; },
  lookAt(x, z) { cam.x = x; cam.z = z; },
  focus: () => ({ x: cam.x, z: cam.z, r: innerHeight / 2 / cam.k }),
};
const ground = (cx, cy) => ({ x: cam.x + (cx - innerWidth / 2) / cam.k, z: cam.z + (cy - innerHeight / 2) / cam.k / TILT, clientX: cx, clientY: cy });
let state = null, paint = null;
const ui = createUI({ root: document.getElementById('stage'), view, rules: fakeRules, newSeed: () => 7, onNew: () => { bench.renewed = true; } });
globalThis.bench = { ui, view, cam, orders: [], get state() { return state; }, start(opt) { state = makeFake({ map: makeMap(opt.seed ?? 7), after: (s) => ui.stepped(s), attack: !location.search.includes('calm'), ...opt }); paint = picture(state.map); } };

function picture(map) {
  const n = 320, c = new OffscreenCanvas(n, n), q = c.getContext('2d'), im = q.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i / n - 0.5) * map.size, z = (j / n - 0.5) * map.size, y = map.height(x, z), l = 1 + (y - map.height(x + 3, z + 3)) * 0.12, k = (j * n + i) * 4;
    const col = map.isWater(x, z) ? [74, 138, 150] : y > 8 ? [176, 168, 140] : [140, 150, 112];
    for (let a = 0; a < 3; a++) im.data[k + a] = col[a] * l;
    im.data[k + 3] = 255;
  }
  q.putImageData(im, 0, 0);
  return c;
}
let from = null;
cv.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY, cx: cam.x, cz: cam.z, far: false }; });
cv.addEventListener('pointermove', (e) => {
  if (!from) return;
  if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) from.far = true;
  if (from.far) { cam.x = from.cx - (e.clientX - from.x) / cam.k; cam.z = from.cz - (e.clientY - from.y) / cam.k / TILT; }
});
cv.addEventListener('pointerup', (e) => { if (from && !from.far) ui.tap(ground(e.clientX, e.clientY)); from = null; });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const w = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio);
  if (cv.width !== w * d) { cv.width = w * d; cv.height = H * d; }
  g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#8f9a78'; g.fillRect(0, 0, w, H);
  if (state) {
    const s = state.map.size, a = view.project(-s / 2, 0, -s / 2);
    g.drawImage(paint, a.x, a.y, s * cam.k, s * cam.k * TILT);
    state.advance(dt * ui.rate);
    const u = state.units;
    for (let i = 0; i < u.n; i++) if (u.kind[i]) { const p = view.project(u.x[i], u.y[i], u.z[i]); g.fillStyle = u.side[i] ? '#d8432f' : '#2f6fde'; g.fillRect(p.x - 1.5, p.y - 5, 3, 6); }
    ui.update(state, dt);
    for (const o of ui.takeOrders()) { bench.orders.push(o); state.obey(o); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (!location.hash) bench.start(await ui.choose({ saved: new URLSearchParams(location.search).has('saved') ? { json: '{}', what: '14 minutes in' } : null }));
else bench.start({ color: location.hash.slice(1), foe: 'red', seed: 7 });
