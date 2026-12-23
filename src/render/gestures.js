// Fingers, mouse and keys on the map, turned into camera calls. Pointer events only; no three.
import { VIEW } from '../config/view.js';

const SAMPLES = 8;

export function attachGestures(el, view, { onTap, onDragStart, now = () => performance.now(), C = VIEW } = {}) {
  // two fixed finger slots and a ring of recent positions, reused so moves allocate nothing
  const a = { id: null, x: 0, y: 0 }, b = { id: null, x: 0, y: 0 };
  const st = new Float64Array(SAMPLES), sx = new Float64Array(SAMPLES), sy = new Float64Array(SAMPLES);
  let count = 0, head = 0;
  let left = 0, top = 0, w = 1, h = 1;
  let startX = 0, startY = 0, startT = 0, dragging = false, tappable = false, turning = false;
  let midX = 0, midY = 0, spread = 0, angle = 0, twist = 0, twisting = false;

  const measure = () => { const r = el.getBoundingClientRect(); left = r.left; top = r.top; w = r.width || 1; h = r.height || 1; };
  const place = (p, e) => { p.x = e.clientX - left; p.y = e.clientY - top; };
  const sample = (t, x, y) => { st[head] = t; sx[head] = x; sy[head] = y; head = (head + 1) % SAMPLES; count = Math.min(SAMPLES, count + 1); };
  const startDrag = () => { if (!dragging) { dragging = true; tappable = false; onDragStart?.(); } };

  function startPair() {
    midX = (a.x + b.x) / 2; midY = (a.y + b.y) / 2;
    spread = Math.hypot(b.x - a.x, b.y - a.y); angle = Math.atan2(b.y - a.y, b.x - a.x);
    twist = 0; twisting = false;
  }

  function movePair() {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, s = Math.hypot(b.x - a.x, b.y - a.y), g = Math.atan2(b.y - a.y, b.x - a.x);
    view.panBy(mx - midX, my - midY, w, h, mx, my);
    if (s > C.twoMin && spread > C.twoMin) {
      view.zoomBy(s / spread, mx, my, w, h);
      let d = Math.atan2(Math.sin(g - angle), Math.cos(g - angle));
      if (!twisting) { // a pinch is never quite straight: only a clear twist turns, and then from where it got clear
        twist += d; d = 0;
        if (Math.abs(twist) > C.turnDeadzone) { twisting = true; d = twist - Math.sign(twist) * C.turnDeadzone; }
      }
      if (d) view.turnBy(d, mx, my, w, h);
    }
    midX = mx; midY = my; spread = s; angle = g;
  }

  function down(e) {
    const mouse = e.pointerType === 'mouse';
    if (mouse && e.button !== 0 && e.button !== 2) return;
    if (a.id !== null && (b.id !== null || turning || e.pointerId === a.id)) return; // a third finger is ignored
    if (a.id === null) {
      measure(); place(a, e); a.id = e.pointerId;
      turning = mouse && (e.button === 2 || e.shiftKey);
      startX = a.x; startY = a.y; startT = now();
      dragging = false; tappable = !turning && !view.gliding; // a touch that catches a glide is not a tap
      count = head = 0; sample(startT, a.x, a.y);
      view.stopGlide();
    } else {
      place(b, e); b.id = e.pointerId;
      startDrag(); startPair();
    }
    try { el.setPointerCapture?.(e.pointerId); } catch { /* the pointer may already be gone */ }
    e.preventDefault?.();
  }

  function moveEvent(e) {
    const p = e.pointerId === a.id ? a : e.pointerId === b.id ? b : null;
    if (!p) return;
    const px = p.x, py = p.y;
    place(p, e);
    if (b.id !== null) return movePair();
    if (!dragging) {
      if (Math.hypot(a.x - startX, a.y - startY) <= C.tap.px) return;
      startDrag();
      // catch up the whole way from the first touch, so the same ground stays under the finger
      if (turning) view.turnBy((a.x - startX) * C.mouseTurn);
      else view.panBy(a.x - startX, a.y - startY, w, h, a.x, a.y);
    } else if (turning) view.turnBy((a.x - px) * C.mouseTurn);
    else view.panBy(a.x - px, a.y - py, w, h, a.x, a.y);
    sample(now(), a.x, a.y);
  }

  function throwIt() {
    const t = now(), last = (head + SAMPLES - 1) % SAMPLES;
    if (count < 2 || t - st[last] > C.flick.rest) return;
    let first = last;
    for (let n = 1; n < count; n++) {
      const i = (last + SAMPLES - n) % SAMPLES;
      if (st[last] - st[i] > C.flick.window) break;
      first = i;
    }
    const ms = st[last] - st[first];
    if (ms < C.flick.span) return;
    view.flick(((sx[last] - sx[first]) * 1000) / ms, ((sy[last] - sy[first]) * 1000) / ms, w, h, a.x, a.y);
  }

  function end(e, cancelled) {
    const first = e.pointerId === a.id;
    if (!first && e.pointerId !== b.id) return;
    if (b.id !== null) { // one of two lifts: the other carries on as a pan from where it is
      if (first) { a.id = b.id; a.x = b.x; a.y = b.y; }
      b.id = null;
      count = head = 0; sample(now(), a.x, a.y);
      return;
    }
    a.id = null;
    if (cancelled) return;
    place(a, e);
    if (dragging) { if (!turning) throwIt(); }
    else if (tappable && now() - startT <= C.tap.ms && Math.hypot(a.x - startX, a.y - startY) <= C.tap.px) onTap?.(a.x, a.y);
  }
  const up = (e) => end(e, false), cancel = (e) => end(e, true);

  function wheel(e) {
    e.preventDefault?.();
    measure();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1; // lines and pages, in pixels
    view.zoomBy(Math.exp(-e.deltaY * unit * C.wheel), e.clientX - left, e.clientY - top, w, h, true);
  }

  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, turn = C.keysTurn * C.keyRepeat, p = C.keyPan;
    if (k === 'q' || k === 'e') view.turnBy(k === 'q' ? -turn : turn, undefined, undefined, undefined, undefined, true);
    else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      measure();
      view.panBy(k === 'ArrowLeft' ? p : k === 'ArrowRight' ? -p : 0, k === 'ArrowUp' ? p : k === 'ArrowDown' ? -p : 0, w, h, w / 2, h / 2, true);
    } else return;
    e.preventDefault?.();
  }

  const menu = (e) => e.preventDefault?.(); // the right button turns the map
  const keys = el.ownerDocument?.defaultView ?? el; // a canvas has no keyboard focus, so listen on the window
  const on = [
    [el, 'pointerdown', down], [el, 'pointermove', moveEvent], [el, 'pointerup', up], [el, 'pointercancel', cancel],
    [el, 'lostpointercapture', cancel], [el, 'wheel', wheel, { passive: false }], [el, 'contextmenu', menu], [keys, 'keydown', key],
  ];
  for (const [t, type, fn, opt] of on) t.addEventListener(type, fn, opt);
  const touchAction = el.style?.touchAction;
  if (el.style) el.style.touchAction = 'none';

  return {
    detach() {
      for (const [t, type, fn, opt] of on) t.removeEventListener(type, fn, opt);
      if (el.style) el.style.touchAction = touchAction;
      a.id = b.id = null;
    },
  };
}
