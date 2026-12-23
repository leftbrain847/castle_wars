// Tiny DOM helper. Text always goes in as text, never as HTML.
const SVG = 'http://www.w3.org/2000/svg';
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, q] of Object.entries(v)) el.style.setProperty(p, q);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((c) => c != null));
  return el;
}
export function s(tag, props = {}, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
/** Write text only when it changed, so an idle HUD costs the page nothing. */
export const text = (el, v) => { v = String(v); if (el._t !== v) { el._t = v; el.textContent = v; } };
export const show = (el, on) => { on = !!on; if (el._on !== on) { el._on = on; el.hidden = !on; } };
export const flag = (el, name, on) => { on = !!on; const k = '_f_' + name; if (el[k] !== on) { el[k] = on; el.classList.toggle(name, on); } };
export const setVar = (el, name, v) => { const k = '_v' + name; if (el[k] !== v) { el[k] = v; el.style.setProperty(name, v); } };
