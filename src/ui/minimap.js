// The whole map in a corner. Tap or drag on it to go there.
import { UI } from '../config/ui.js';
import { h } from './dom.js';
import { colorById, luminance } from './palette.js';
import { fromMap, paintGround, toMap } from './map_logic.js';

const M = UI.minimap;
export function minimap({ root, view }) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1), px = Math.round(M.px * dpr);
  const cv = h('canvas', { width: px, height: px }), g = cv.getContext('2d'), base = h('canvas', { width: M.base, height: M.base });
  let map = null, slow = 0, held = false;
  const go = (e) => { if (!map) return; const r = cv.getBoundingClientRect(), p = fromMap(map, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); view.lookAt(p.x, p.z); slow = 0; };
  const el = h('div', {
    class: 'cw-map', role: 'img', 'aria-label': 'Map',
    onpointerdown: (e) => { held = true; el.setPointerCapture(e.pointerId); go(e); }, onpointermove: (e) => { if (held) go(e); },
    onpointerup: () => { held = false; }, onpointercancel: () => { held = false; },
  }, cv);
  root.prepend(el);

  function dot(x, z, r, color, square) {
    const [a, b] = toMap(map, x, z, px);
    g.beginPath();
    if (square) g.rect(a - r, b - r, r * 2, r * 2); else g.arc(a, b, r, 0, Math.PI * 2);
    g.fillStyle = color; g.fill(); g.strokeStyle = luminance(color) > 0.6 ? '#12161b' : '#fff'; g.lineWidth = dpr * 1.2; g.stroke();
  }
  return {
    update(state, dt) {
      if (map !== state.map) {
        map = state.map; slow = 0;
        const c = base.getContext('2d'), im = c.createImageData(M.base, M.base);
        im.data.set(paintGround(map, M.base)); c.putImageData(im, 0, 0);
      }
      if ((slow -= dt) > 0) return;
      slow = 1 / UI.update.slowHz;
      g.imageSmoothingEnabled = true;
      g.drawImage(base, 0, 0, px, px);
      const paint = state.sides.map((s) => colorById(s.color).hex), color = (id) => paint[state.sides.findIndex((s) => s.id === id)] ?? '#ffffff';
      for (const c of state.castles) dot(c.x, c.z, 4.4 * dpr, color(c.side), true);
      if (state.caravan) dot(state.caravan.x, state.caravan.z, 3.4 * dpr, color(0), true);
      for (const q of state.squads) if (q.n > 0) dot(q.x, q.z, (q.side ? 3.6 : 2.6) * dpr, color(q.side), false);
      const f = view.focus(), [a, b] = toMap(map, f.x, f.z, px);
      g.beginPath(); g.arc(a, b, Math.max(5 * dpr, (f.r / map.size) * px), 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.6 * dpr; g.stroke();
    },
    destroy() { el.remove(); },
  };
}
