// Utilidades comuns das cenas: setas curvas, etiquetas e espera de carregamento.
export const NS = 'http://www.w3.org/2000/svg';
export const ov = () => document.querySelector('svg.ov');
export function svg(tag, attrs, parent = ov()) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e); return e;
}
export function defs() {
  const d = svg('defs', {});
  for (const [id, col, sz] of [['ah', '#101a3a', 6], ['ahr', '#e2372c', 6], ['ahb', '#2a5ad8', 6], ['ahk', '#101a3a', 2.6], ['ahr2', '#e2372c', 2.6], ['ahb2', '#2a5ad8', 2.6]]) {
    const m = svg('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: sz, markerHeight: sz, orient: 'auto-start-reverse' }, d);
    svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m);
  }
}
export function arrow(d, color = '#101a3a', w = 4, mk = 'ah', halo = false) {
  if (halo) svg('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': w + 8, 'stroke-linecap': 'round' });
  return svg('path', { d, fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'marker-end': `url(#${mk})` });
}
export function label(txt, lx, ly, tx, ty, cls = 'lbl') {
  const c = document.getElementById('c');
  const d = document.createElement('div'); d.className = cls; d.textContent = txt;
  d.style.left = lx + 'px'; d.style.top = ly + 'px'; c.appendChild(d);
  const r = d.getBoundingClientRect();
  const below = ty > ly + r.height;
  const sx = lx + r.width / 2, sy = below ? ly + r.height + 2 : ly - 2;
  d.arrow = arrow(`M${sx},${sy} C${sx},${(sy + ty) / 2} ${(sx + tx) / 2},${ty} ${tx},${ty}`);
  d.aim = (tx, ty) => d.arrow.setAttribute('d', `M${sx},${sy} C${sx},${(sy + ty) / 2} ${(sx + tx) / 2},${ty} ${tx},${ty}`);
  return d;
}
export async function ready() {
  await Promise.all([...document.images].map(i => i.decode()));
  await document.fonts.ready;
  // títulos numa linha só: reduz a fonte até caber
  for (const t of document.querySelectorAll('.title')) {
    t.style.whiteSpace = 'nowrap'; let fs = parseFloat(getComputedStyle(t).fontSize);
    const r = document.createRange(); r.selectNodeContents(t);
    while (r.getBoundingClientRect().width > 1000 && fs > 60) { fs -= 2; t.style.fontSize = fs + 'px'; }
  }
}
