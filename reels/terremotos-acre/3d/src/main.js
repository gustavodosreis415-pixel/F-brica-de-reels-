// Reel "Terremotos en Acre": línea de tiempo, overlay 2D (subtítulos, números, etiquetas) y renderFrame.
import { THREE, W, H, FPS, DUR, renderer, effect, clamp, lerp, sstep, ease, easeOut } from './base.js';
import { WORDS, AMP } from '../datos/data.js';
import { createMap } from './mapa.js';
import { mapShots } from './tomas_mapa.js';
import { escenas } from './escenas.js';

const fonts = [['Anton', '/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'],
['Archivo Black', '/node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2']];
for (const [n, u] of fonts) { const f = new FontFace(n, `url(${u})`); await f.load(); document.fonts.add(f); }

const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 3000);
const ctx = { camera, g, amp: t => AMP[clamp(Math.round(t * FPS), 0, AMP.length - 1)] ?? 0 };

// ---------- overlay ----------
export function project(v, cam = camera) { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z < 1]; }
ctx.project = project;
function rrect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// etiqueta chica con flecha: texto en (x,y), flecha hasta (ax,ay)
ctx.label = (text, x, y, ax, ay, a = 1, o = {}) => {
  if (a <= 0) return;
  g.save(); g.globalAlpha = clamp(a, 0, 1);
  const fs = o.size ?? 36; g.font = `${fs}px "Archivo Black"`; const tw = g.measureText(text).width;
  const pw = tw + 28, ph = fs + 20, px = x - pw / 2, py = y - ph / 2;
  if (ax !== undefined) {
    // flecha: del borde de la etiqueta al punto
    const sx = clamp(ax, px + 10, px + pw - 10), sy = ay > y ? py + ph : py;
    const k = easeOut(a * 1.4);
    const ex = lerp(sx, ax, k), ey = lerp(sy, ay, k);
    g.strokeStyle = '#000'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    const ang = Math.atan2(ey - sy, ex - sx);
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 3; g.beginPath();
    g.moveTo(ex, ey); g.lineTo(ex - 22 * Math.cos(ang - 0.45), ey - 22 * Math.sin(ang - 0.45)); g.lineTo(ex - 22 * Math.cos(ang + 0.45), ey - 22 * Math.sin(ang + 0.45)); g.closePath(); g.fill(); g.stroke();
  }
  rrect(px, py, pw, ph, ph / 2); g.fillStyle = o.bg ?? 'rgba(12,16,24,0.78)'; g.fill(); g.lineWidth = 3; g.strokeStyle = o.border ?? 'rgba(255,255,255,0.9)'; g.stroke();
  g.fillStyle = o.color ?? '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 2);
  g.restore();
};
// flecha gruesa 2D
ctx.arrow = (x0, y0, x1, y1, col = '#fff', a = 1, w = 14) => {
  if (a <= 0) return; g.save(); g.globalAlpha = clamp(a, 0, 1); const ang = Math.atan2(y1 - y0, x1 - x0), hl = w * 2.4;
  const xe = x1 - Math.cos(ang) * hl * 0.8, ye = y1 - Math.sin(ang) * hl * 0.8;
  for (const [c, lw] of [['#000', w + 8], [col, w]]) { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(xe, ye); g.stroke(); }
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - hl * Math.cos(ang - 0.5), y1 - hl * Math.sin(ang - 0.5)); g.lineTo(x1 - hl * Math.cos(ang + 0.5), y1 - hl * Math.sin(ang + 0.5)); g.closePath();
  g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 4; g.fill(); g.stroke(); g.restore();
};
// ícono redondo: ✓ verde o ✗ rojo
ctx.icon = (x, y, ok, r = 60, a = 1, s = 1) => {
  if (a <= 0) return; g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = ok ? '#22b14c' : '#e0262b'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = r * 0.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
  if (ok) { g.moveTo(-r * 0.45, 0); g.lineTo(-r * 0.1, r * 0.35); g.lineTo(r * 0.5, -r * 0.35); } else { g.moveTo(-r * 0.4, -r * 0.4); g.lineTo(r * 0.4, r * 0.4); g.moveTo(r * 0.4, -r * 0.4); g.lineTo(-r * 0.4, r * 0.4); }
  g.stroke(); g.restore();
};
ctx.labelAt = (text, v, dx, dy, a, o) => { const [x, y, ok] = project(v); if (!ok) return; ctx.label(text, x + dx, y + dy, x, y, a, o); };
// texto grande con borde
function bigText(text, x, y, size, fill, a = 1, s = 1, font = 'Anton', stroke = 16) {
  g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s);
  g.font = `${size}px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 30; g.shadowOffsetY = 10;
  g.strokeStyle = '#000'; g.lineWidth = stroke; g.strokeText(text, 0, 0); g.shadowColor = 'transparent';
  g.fillStyle = fill; g.fillText(text, 0, 0); g.restore();
}
ctx.bigText = bigText;
function fitSize(text, size, maxW, font = 'Anton') { g.font = `${size}px "${font}"`; const w = g.measureText(text).width; return w > maxW ? size * maxW / w : size; }
ctx.fitSize = fitSize;

// números enormes (1 s cada uno)
const NUMS = [
  ['2024', 12.48], ['6,6', 15.52, 'MAGNITUD'], ['614 km', 22.48, 'DE PROFUNDIDAD'], ['12', 47.84, 'LUGARES EN EL MUNDO'],
];
// frases grandes arriba: [líneas, desde, hasta]
const BIG = [
  [['TERREMOTO', 'EN BRASIL'], 0, 2.4],
  [['¿CÓMO PUEDE TEMBLAR', 'Y NO ROMPERSE NADA?'], 3.84, 6.45],
  [['Y LO MÁS IMPORTANTE:', 'LO QUE NADIE', 'TE ENSEÑÓ'], 7.6, 10.12],
  [['CÓMO SOBREVIVIR', 'A UN TERREMOTO'], 10.16, 11.84],
  [['1. AGÁCHATE'], 52.16, 52.94],
  [['2. CÚBRETE', 'BAJO UNA MESA FIRME'], 52.96, 54.7],
  [['3. AGÁRRATE FUERTE'], 54.72, 55.74],
  [['4. LEJOS DE', 'VENTANAS Y VIDRIOS'], 55.76, 57.58],
  [['EN LA CALLE:', 'LUGAR ABIERTO'], 58.72, 61.7],
  [['¿SABÍAS QUE BRASIL', 'TAMBIÉN TIEMBLA?'], 61.75, 63.6],
];
function drawBig(t) {
  for (const [lines, t0, t1] of BIG) {
    if (t < t0 || t >= t1) continue; const lt = t - t0;
    const s = t0 === 0 ? 1 : lt < 0.15 ? lerp(0.5, 1.08, easeOut(lt / 0.15)) : lt < 0.25 ? lerp(1.08, 1, (lt - 0.15) / 0.1) : 1;
    const a = t1 - t < 0.12 && t1 < 63.5 ? (t1 - t) / 0.12 : 1;
    const n = lines.length, lh = n > 2 ? 125 : 150, y0 = 250;
    lines.forEach((l, i) => bigText(l, W / 2, y0 + i * lh, fitSize(l, n > 2 ? 120 : 140, 990), i === 0 ? '#ffffff' : '#FFD60A', a, s, 'Anton', 18));
  }
}
function drawNumbers(t) {
  for (const [txt, t0, cap] of NUMS) {
    const lt = t - t0; if (lt < 0 || lt > 1.0) continue;
    const s = lt < 0.18 ? lerp(0.3, 1.12, easeOut(lt / 0.18)) : lt < 0.3 ? lerp(1.12, 1, (lt - 0.18) / 0.12) : 1 + (lt - 0.3) * 0.04;
    const a = lt > 0.85 ? 1 - (lt - 0.85) / 0.15 : 1;
    const single = txt.length === 1;
    const size = fitSize(txt, single ? 560 : 330, 980);
    const y = single ? 760 : 640;
    bigText(txt, W / 2, y, size, single ? '#ffffff' : '#FFD60A', a, s, 'Anton', single ? 26 : 22);
    if (cap) bigText(cap, W / 2, y + size * 0.62, fitSize(cap, 80, 900), '#ffffff', a, s, 'Anton', 12);
  }
}

// subtítulos palabra por palabra (frases cortas)
const CHUNKS = []; {
  let cur = [];
  WORDS.forEach((w, i) => {
    cur.push(w); const end = /[.,?:!…]$/.test(w.t) || cur.length >= 3 || (WORDS[i + 1] && WORDS[i + 1].s - w.e > 0.35);
    if (end) { CHUNKS.push(cur); cur = []; }
  });
  if (cur.length) CHUNKS.push(cur);
}
function drawSubs(t) {
  const i = CHUNKS.findIndex((c, k) => t >= c[0].s - 0.05 && t < (CHUNKS[k + 1] ? Math.min(CHUNKS[k + 1][0].s - 0.05, c[c.length - 1].e + 0.6) : c[c.length - 1].e + 0.8));
  if (i < 0) return;
  const words = CHUNKS[i].filter(w => t >= w.s - 0.05).map(w => w.t.replace(/[,.:]$/, '').toUpperCase());
  if (!words.length) return;
  const txt = words.join(' '); const size = fitSize(txt, 60, 900, 'Archivo Black');
  g.save(); g.font = `${size}px "Archivo Black"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = '#000'; g.lineWidth = 11; g.strokeText(txt, W / 2, 1530); g.fillStyle = '#fff'; g.fillText(txt, W / 2, 1530); g.restore();
}

// ---------- tomas ----------
const map = await createMap();
const SHOTS = [...mapShots(ctx, map), ...escenas(ctx)].sort((a, b) => a.t0 - b.t0);
for (let i = 0; i < SHOTS.length; i++) SHOTS[i].t1 = SHOTS[i + 1] ? SHOTS[i + 1].t0 : DUR;

window.renderFrame = (f) => {
  const t = f / FPS;
  const s = SHOTS.findLast(s => t >= s.t0) ?? SHOTS[0];
  const lt = t - s.t0;
  camera.fov = 50; camera.near = 0.05; camera.far = 3000; camera.up.set(0, 1, 0); camera.updateProjectionMatrix();
  const sc = s.render(t, lt, s.t1 - s.t0);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  renderer.setRenderTarget(null); effect.render(sc, camera);
  // golpe de zoom en cada corte
  const punch = s.noPunch ? 0 : Math.max(0, 1 - lt / 0.25);
  const z = 1 + 0.08 * easeOut(punch);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.drawImage(renderer.domElement, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
  if (punch > 0.6) { g.fillStyle = `rgba(255,255,255,${(punch - 0.6) * 0.5})`; g.fillRect(0, 0, W, H); }
  if (s.overlay) s.overlay(t, lt, s.t1 - s.t0);
  drawBig(t);
  drawNumbers(t);
  drawSubs(t);
  return out.toDataURL('image/jpeg', 0.92);
};
window.ready = true;
