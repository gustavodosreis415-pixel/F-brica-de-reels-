// Reel "Bolivia tuvo mar": línea de tiempo, overlay 2D (subtítulos, números, etiquetas) y renderFrame.
import { THREE, W, H, FPS, DUR, renderer, effect, clamp, lerp, sstep, ease, easeOut } from './base.js';
import { WORDS, AMP } from '../datos/data.js';
import { createMap } from './mapa.js';
import { mapShots } from './tomas_mapa.js';
import { escenasApertura } from './apertura.js';
import { escenasHistoria } from './historia.js';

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
  ['1878', 7.76], ['1', 10.96], ['400 km', 11.92], ['1825', 16.88], ['2', 21.04],
  ['1879', 29.04], ['1904', 38.0], ['120.000 km²', 41.68], ['3', 46.64],
];
function drawNumbers(t) {
  for (const [txt, t0] of NUMS) {
    const lt = t - t0; if (lt < 0 || lt > 1.0) continue;
    const s = lt < 0.18 ? lerp(0.3, 1.12, easeOut(lt / 0.18)) : lt < 0.3 ? lerp(1.12, 1, (lt - 0.18) / 0.12) : 1 + (lt - 0.3) * 0.04;
    const a = lt > 0.85 ? 1 - (lt - 0.85) / 0.15 : 1;
    const single = txt.length === 1;
    const size = fitSize(txt, single ? 560 : 330, 980);
    const y = single ? 760 : 640;
    bigText(txt, W / 2, y, size, single ? '#ffffff' : '#FFD60A', a, s, 'Anton', single ? 26 : 22);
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
  if (t < 3.36) return; // en la portada ya está el título del reel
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
const SHOTS = [...escenasApertura(ctx), ...mapShots(ctx, map), ...escenasHistoria(ctx)].sort((a, b) => a.t0 - b.t0);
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
  drawNumbers(t);
  drawSubs(t);
  return out.toDataURL('image/jpeg', 0.92);
};
window.ready = true;
