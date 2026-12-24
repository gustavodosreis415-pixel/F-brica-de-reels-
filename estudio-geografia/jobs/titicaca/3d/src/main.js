// Línea de tiempo + rótulos + subtítulos. window.renderFrame(cuadro, escala, tipo)
import { THREE, W, H, FPS, DUR, V, clamp, lerp, easeOut, renderer, dibujar } from './base.js';
import { WORDS } from '../datos/data.js';
for (const [n, u] of [['Anton', '/node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2'], ['Archivo Black', '/node_modules/@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2']]) { const f = new FontFace(n, `url(${u})`); await f.load(); document.fonts.add(f); }
const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
const mini = document.createElement('canvas');
const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 400);
export const ctx = { camera, g };
ctx.project = (v) => { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
// texto con contorno tinta: ctx.rotulo('TXT', x, y, tam, color, t, desde, hasta, {maxW, font})
ctx.rotulo = (txt, x, y, tam, col, t, t0, t1, o = {}) => {
  if (t < t0 - 0.001 || t >= t1) return; const lt = t - t0; const inst = o.instante || t0 <= 0;
  const s = inst ? 1 : lt < 0.13 ? lerp(0.6, 1.07, easeOut(lt / 0.13)) : lt < 0.23 ? lerp(1.07, 1, (lt - 0.13) / 0.1) : 1;
  const a = Math.min(inst ? 1 : clamp(lt / 0.06 + 0.35), t1 >= DUR - 0.05 ? 1 : clamp((t1 - t) / 0.1)) * (o.alpha ?? 1);
  g.save(); g.globalAlpha = a; const font = o.font ?? 'Anton'; g.font = `${tam}px "${font}"`; const w = g.measureText(txt).width, mw = o.maxW ?? 860; const k = w > mw ? mw / w : 1;
  g.translate(x, y); g.scale(s * k * (o.escala ?? 1), s * k * (o.escala ?? 1)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(2,14,26,.65)'; g.shadowBlur = 26; g.shadowOffsetY = 6; g.strokeStyle = '#04182B'; g.lineWidth = o.borde ?? Math.max(8, tam * 0.13); g.strokeText(txt, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = col; g.fillText(txt, 0, 0); g.restore();
};
function subs(t) {
  const i = WORDS.findIndex((w, i) => t >= w.s - 0.03 && t < (WORDS[i + 1] ? Math.min(WORDS[i + 1].s - 0.03, w.e + 0.5) : w.e + 0.6)); if (i < 0) return; const w = WORDS[i];
  const txt = w.t.replace(/[,.:;]$/, '').toUpperCase(); const lt = t - w.s + 0.03; const s = lt < 0.09 ? lerp(0.85, 1, easeOut(lt / 0.09)) : 1;
  g.save(); g.font = '96px "Archivo Black"'; const k = Math.min(1, 900 / g.measureText(txt).width); g.translate(W / 2, 1560); g.scale(s * k, s * k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; g.strokeStyle = '#000'; g.lineWidth = 17; g.strokeText(txt, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.fillText(txt, 0, 0); g.restore();
}
// cada módulo exporta tomas(ctx) -> [{id,t0,t1,render(t,lt,d,camera)->scene, overlay?(t,lt,d), post?:{} }]
const solo = new URLSearchParams(location.search).get('solo');
const MODS = solo ? solo.split(',') : ['arrecife', 'mapa', 'mesa', 'superficie'];
let TOMAS = []; for (const m of MODS) { const x = await import(`./${m}.js`); TOMAS.push(...await x.tomas(ctx)); }
TOMAS.sort((a, b) => a.t0 - b.t0);
window.renderFrame = (f, esc = 1, tipo = 'image/jpeg') => {
  const t = f / FPS; const s = TOMAS.find(s => t >= s.t0 - 1e-3 && t < s.t1 - 1e-3) ?? TOMAS.at(-1); const lt = t - s.t0, d = s.t1 - s.t0;
  camera.near = 0.05; camera.far = 400;
  const sc = s.render(t, lt, d, camera); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  dibujar(sc, camera, typeof s.post === 'function' ? s.post(t, lt, d) : s.post, f);
  const z = s.sinGolpe || t < 0.3 ? 1 : 1 + 0.05 * (1 - easeOut(lt / 0.2));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.drawImage(renderer.domElement, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
  s.overlay?.(t, lt, d); subs(t);
  if (esc === 1) return out.toDataURL(tipo, 0.97);
  mini.width = W * esc; mini.height = H * esc; const m = mini.getContext('2d'); m.imageSmoothingQuality = 'high'; m.drawImage(out, 0, 0, mini.width, mini.height); return mini.toDataURL(tipo, 0.9);
};
window.ready = true;
