// Piezas: medallón (inspirado en el "Artefact 8" de Delaere et al. 2019), láminas, incensario puma, concha, caja inca, huesos.
import { THREE, BGU, V, clamp, lerp, rng, noise, fbm, canvasTex, sstep } from './base.js';

// ---------- mapa de alturas del medallón ----------
const HM = 1024;
const cm = document.createElement('canvas'); cm.width = cm.height = HM;
{
  const g = cm.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, HM, HM); g.translate(HM / 2, HM / 2); g.lineJoin = 'round'; g.lineCap = 'round';
  const L = (w, c = '#f2f2f2') => { g.lineWidth = w; g.strokeStyle = c; };
  const rr = (x, y, w, h, r, f) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } };
  // cabecitas de puma/cóndor alrededor (apéndices de rayo)
  const cab = (a, r, s, tipo) => {
    g.save(); g.rotate(a); g.translate(0, -r); g.scale(s, s); L(9);
    // rayo doble desde el marco
    g.beginPath(); g.moveTo(-16, 62); g.lineTo(-16, 30); g.moveTo(16, 62); g.lineTo(16, 30); g.stroke();
    if (tipo) { rr(-34, -34, 68, 62, 16, '#9a9a9a'); g.stroke(); g.beginPath(); g.arc(-13, -10, 9, 0, 7); g.moveTo(22, -10); g.arc(13, -10, 9, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-18, 14); g.lineTo(18, 14); g.stroke(); g.beginPath(); g.moveTo(-30, -34); g.lineTo(-24, -48); g.lineTo(-12, -34); g.moveTo(30, -34); g.lineTo(24, -48); g.lineTo(12, -34); g.stroke(); }
    else { g.beginPath(); g.arc(0, -4, 30, 0, 7); g.fillStyle = '#9a9a9a'; g.fill(); g.stroke(); g.beginPath(); g.arc(0, -4, 11, 0, 7); g.fillStyle = '#fff'; g.fill(); }
    g.restore();
  };
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); cab(a, lerp(420, 405, q), 1.0, i % 2 === 0); }
  // marco escalonado doble
  rr(-292, -292, 584, 584, 60, '#8a8a8a'); L(13); g.stroke(); rr(-262, -262, 524, 524, 44, '#4a4a4a'); L(9); g.stroke();
  // grecas en la banda del marco
  L(7); for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Math.PI / 2); for (let i = -3; i <= 3; i++) { const x = i * 66; g.beginPath(); g.moveTo(x - 24, -270); g.lineTo(x - 24, -284); g.lineTo(x + 6, -284); g.stroke(); } g.restore(); }
  // rostro casi cuadrado en relieve
  const gr = g.createRadialGradient(0, -20, 30, 0, 0, 260); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(1, '#8c8c8c');
  rr(-212, -205, 424, 425, 58, gr); L(12); g.stroke();
  // tocado: banda con escalones
  rr(-212, -205, 424, 78, 34, '#b8b8b8'); L(10); g.stroke(); L(8); g.beginPath(); for (let i = -2; i <= 2; i++) { const x = i * 78; g.moveTo(x - 26, -143); g.lineTo(x - 26, -166); g.lineTo(x - 9, -166); g.lineTo(x - 9, -186); g.lineTo(x + 9, -186); g.lineTo(x + 9, -166); g.lineTo(x + 26, -166); g.lineTo(x + 26, -143); } g.stroke();
  // ojos redondos con banda-lágrima
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 98, -46); rr(-38, 30, 76, 150, 14, '#b0b0b0'); L(9); g.stroke(); L(7); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 78 + i * 36, 10, 0, 7); g.stroke(); }
    g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fillStyle = '#e6e6e6'; g.fill(); L(12); g.stroke(); g.beginPath(); g.arc(0, 0, 39, 0, 7); g.fillStyle = '#5c5c5c'; g.fill(); L(9); g.stroke(); g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  // nariz en T
  g.fillStyle = '#f4f4f4'; g.beginPath(); g.roundRect(-20, -92, 40, 128, 14); g.fill(); L(8, '#fff'); g.stroke(); g.beginPath(); g.roundRect(-46, 22, 92, 34, 15); g.fill(); g.stroke();
  // boca rectangular con dientes
  rr(-50, 92, 100, 82, 18, '#3e3e3e'); L(12); g.stroke(); L(7, '#dcdcdc'); g.beginPath(); g.moveTo(-42, 133); g.lineTo(42, 133); for (let i = -1; i <= 1; i++) { g.moveTo(i * 24, 102); g.lineTo(i * 24, 165); } g.stroke();
}
const suave = document.createElement('canvas'); suave.width = suave.height = HM; { const g = suave.getContext('2d', { willReadFrequently: true }); g.filter = 'blur(3px)'; g.drawImage(cm, 0, 0); }
const HD = suave.getContext('2d').getImageData(0, 0, HM, HM).data;
const alt = (u, v) => { const x = clamp(u * HM, 0, HM - 2), y = clamp((1 - v) * HM, 0, HM - 2), X = x | 0, Y = y | 0, a = x - X, b = y - Y, p = (i, j) => HD[(j * HM + i) * 4] / 255; return lerp(lerp(p(X, Y), p(X + 1, Y), a), lerp(p(X, Y + 1), p(X + 1, Y + 1), a), b); };
// textura de martillado para láminas
export const bumpMartillo = canvasTex(512, 512, (g, w, h) => { const im = g.createImageData(w, h), r = rng(5), P = Array.from({ length: 170 }, () => [r() * w, r() * h, 14 + r() * 26]); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 1; for (const [a, b, q] of P) { let dx = Math.abs(x - a), dy = Math.abs(y - b); dx = Math.min(dx, w - dx); dy = Math.min(dy, h - dy); m = Math.min(m, (dx * dx + dy * dy) / (q * q)); } const v = 120 + 100 * Math.min(1, m) + 30 * noise(x / 3, y / 3); im.data.set([v, v, v, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); }, false);
bumpMartillo.wrapS = bumpMartillo.wrapT = THREE.RepeatWrapping;
const oroRough = canvasTex(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 90 + 150 * fbm(x / 22, y / 22, 1, 4); im.data.set([255, v, 255, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); }, false); oroRough.wrapS = oroRough.wrapT = THREE.RepeatWrapping;
export function matOro(env, o = {}) {
  return new THREE.MeshStandardMaterial({ color: o.color ?? 0xffac3a, metalness: 1, roughness: o.rough ?? 0.42, roughnessMap: oroRough, envMap: env, envMapIntensity: o.ei ?? 1.25, bumpMap: bumpMartillo, bumpScale: o.bump ?? 1.2, side: THREE.DoubleSide });
}
const texMed = new THREE.CanvasTexture(cm); texMed.anisotropy = 8;
const aoMed = canvasTex(HM, HM, (g) => { g.filter = 'blur(9px)'; g.drawImage(cm, 0, 0); g.filter = 'none'; const a = g.getImageData(0, 0, HM, HM), o = cm.getContext('2d').getImageData(0, 0, HM, HM).data; for (let i = 0; i < a.data.length; i += 4) { const v = clamp(0.8 + (o[i] - a.data[i]) / 105 + (o[i] - 120) / 900, 0.12, 1); a.data[i] = 255 * v; a.data[i + 1] = 255 * v * v ** .15; a.data[i + 2] = 255 * v ** 1.3; a.data[i + 3] = 255; } g.putImageData(a, 0, 0); });
let GM;
export function medallon(env, R = 1, rel = 0.075) {
  if (!GM) {
    const nr = 150, ns = 300, p = [], uv = [], id = []; const borde = a => 1 + 0.018 * Math.sin(3 * a + 1) + 0.014 * Math.sin(7 * a) + 0.012 * Math.sin(13 * a + 2) - 0.02 * Math.pow(Math.abs(Math.cos(2 * a)), 3);
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= ns; j++) { const a = j / ns * Math.PI * 2, r = i / nr * borde(a), x = Math.cos(a) * r, y = Math.sin(a) * r; const u = x * 0.485 + 0.5, v = y * 0.485 + 0.5; const e = sstep(1, 0.955, i / nr); let z = (alt(u, v) - 0.35) * rel * e + 0.03 * (fbm(x * 2.2 + 5, y * 2.2) - 0.5) + 0.035 * (1 - r * r); if (i / nr > 0.965) z += 0.012 * Math.sin((i / nr - 0.965) / 0.035 * Math.PI); p.push(x, y, z); uv.push(u, v); }
    const n1 = ns + 1; for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * n1 + j; id.push(a, a + n1, a + 1, a + 1, a + n1, a + n1 + 1); }
    GM = new THREE.BufferGeometry(); GM.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); GM.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); GM.setIndex(id); GM.computeVertexNormals();
  }
  const m = matOro(env, { rough: 0.5, bump: 2.2 }); m.map = aoMed; m.bumpMap = texMed; m.color.set(0xffb044);
  const me = new THREE.Mesh(GM, m); me.scale.setScalar(R); me.castShadow = me.receiveShadow = true;
  const g = new THREE.Group(); g.add(me); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 0.97, 0.03, 80), matOro(env)); c.rotation.x = Math.PI / 2; c.position.z = -0.02 * R; c.scale.set(R, R, R); g.add(c); g.userData.cara = me; return g;
}
// ---------- láminas recortadas ----------
const spl = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), true, 'centripetal'); return new THREE.Shape(c.getPoints(pts.length * 5).map(p => new THREE.Vector2(p.x, p.y))); };
const FORMAS = {
  // llama-puma de perfil, cola levantada, como las "wariwillka"
  puma: () => { const s = spl([[-.5, .28], [-.44, .36], [-.36, .38], [-.33, .48], [-.27, .38], [-.2, .3], [0, .24], [.22, .25], [.32, .32], [.36, .46], [.45, .5], [.5, .42], [.44, .37], [.42, .2], [.39, .02], [.4, -.26], [.38, -.33], [.25, -.33], [.27, -.22], [.22, -.06], [.05, -.1], [-.08, -.08], [-.1, -.26], [-.12, -.33], [-.26, -.33], [-.23, -.24], [-.27, -.04], [-.32, .1], [-.46, .16]]); const h = new THREE.Path(); h.absarc(-.36, .28, .025, 0, Math.PI * 2); s.holes.push(h); const k = new THREE.Path(); k.absarc(.08, .16, .028, 0, Math.PI * 2); s.holes.push(k); return s; },
  cuadro: () => { const s = new THREE.Shape(); const n = 40, q = []; for (let i = 0; i < n * 4; i++) { const k = i / n | 0, f = (i % n) / n - .5; const w = .5 + .012 * Math.sin(i * .7) + .008 * Math.sin(i * 1.9); q.push([[f, -w], [w, f], [-f, w], [-w, -f]][k]); } s.setFromPoints(q.map(p => new THREE.Vector2(p[0], p[1]))); for (const x of [-.06, .06]) { const h = new THREE.Path(); h.absarc(x, .4, .022, 0, Math.PI * 2); s.holes.push(h); } return s; },
  hoja: () => { const s = spl([[0, .5], [.16, .38], [.25, .1], [.2, -.25], [0, -.48], [-.19, -.24], [-.24, .1], [-.15, .39]]); const h = new THREE.Path(); h.absarc(0, .36, .035, 0, Math.PI * 2); s.holes.push(h); return s; },
  banda: () => { const s = new THREE.Shape(); s.setFromPoints([...Array(30)].map((_, i) => new THREE.Vector2(-1 + i / 14.5, -.09 + .012 * Math.sin(i))).concat([...Array(30)].map((_, i) => new THREE.Vector2(1 - i / 14.5, .09 + .012 * Math.sin(i * 1.3))))); return s; },
  ele: () => new THREE.Shape([[-.5, .55], [-.12, .6], [.08, .05], [.55, .05], [.55, -.42], [-.2, -.45], [-.26, .02]].map(p => new THREE.Vector2(...p))),
};
const GL = {};
export function geoLamina(tipo) {
  if (GL[tipo]) return GL[tipo]; const g = new THREE.ExtrudeGeometry(FORMAS[tipo](), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 2, curveSegments: 10 });
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + 0.05 * Math.sin(x * 3.1 + 1) * Math.cos(y * 2.7) + 0.02 * Math.sin(x * 9 + y * 7)); }
  g.computeVertexNormals(); return GL[tipo] = g;
}
export function lamina(tipo, env, s = 1, o = {}) { const m = new THREE.Mesh(geoLamina(tipo), matOro(env, { bump: 3, rough: .36, ...o })); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; return m; }

// ---------- incensario con cabeza de puma (cerámica gris-parda erosionada) ----------
const barro = canvasTex(512, 512, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / 40, y / 40, 2, 5), m = noise(x / 2.2, y / 2.2, 5); const k = .55 + .5 * n + .16 * m; im.data.set([158 * k, 134 * k, 108 * k, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); });
barro.wrapS = barro.wrapT = THREE.RepeatWrapping;
export function incensario() {
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ map: barro, roughness: .92, bumpMap: barro, bumpScale: 3, side: THREE.DoubleSide });
  const ns = 96, perfil = [[.34, 0], [.36, .05], [.32, .16], [.29, .34], [.3, .5], [.35, .7], [.41, .88], [.45, 1]]; const p = [], uv = [], id = []; const n = 40;
  const rad = v => { const k = v * (perfil.length - 1), i = Math.min(k | 0, perfil.length - 2), f = k - i; const s = f * f * (3 - 2 * f); return lerp(perfil[i][0], perfil[i + 1][0], s); };
  for (const cara of [0, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= ns; j++) { const a = j / ns * Math.PI * 2, v = i / n; const y = v * (1 + .1 * Math.abs(Math.sin(a * 3)) ** .7 - .05); const r = rad(v) - (cara ? .045 : 0) + .006 * Math.sin(a * 5 + v * 9); p.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(j / ns * 2, v); }
  const n1 = ns + 1, off = (n + 1) * n1; for (let i = 0; i < n; i++) for (let j = 0; j < ns; j++) { const a = i * n1 + j; id.push(a, a + n1, a + 1, a + 1, a + n1, a + n1 + 1); const b = a + off; id.push(b, b + 1, b + n1, b + 1, b + n1 + 1, b + n1); }
  for (let j = 0; j < ns; j++) { const a = n * n1 + j, b = a + off; id.push(a, b, a + 1, a + 1, b, b + 1); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(id); G.computeVertexNormals(); g.add(new THREE.Mesh(G, mat));
  // cabeza (hacia -x): esfera deformada en puma
  const S = new THREE.SphereGeometry(.2, 72, 54), q = S.attributes.position, v = V(); const b = (x, y, z, r, k) => k * Math.exp(-(((v.x - x) ** 2 + (v.y - y) ** 2 + (Math.abs(v.z) - z) ** 2) / (r * r)));
  for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const N = v.clone().normalize(); let d = b(-.18, -.045, .0, .1, .075) + b(-.17, -.05, .06, .05, .035) + b(-.13, .075, .085, .05, .035) - b(-.17, .035, .075, .03, .03) - b(-.2, -.09, .0, .035, .05) - b(-.17, -.095, .05, .03, .035) + b(-.2, .005, 0, .03, .03) + b(-.12, -.14, .02, .07, .03) + b(0, .17, .12, .05, .07); v.addScaledVector(N, d); q.setXYZ(i, v.x, v.y, v.z); }
  S.computeVertexNormals(); const cab = new THREE.Mesh(S, mat); cab.position.set(-.55, .98, 0); cab.scale.set(1.1, 1, 1); g.add(cab);
  const ojo = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: .5 }), hueso = new THREE.MeshStandardMaterial({ color: 0xe9dfc8, roughness: .6 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.024, 16, 12), ojo); o.position.set(-.725, 1.02, s * .078); g.add(o); }
  for (let k = -2; k <= 2; k++) { const d = new THREE.Mesh(new THREE.ConeGeometry(.011, .04, 8), hueso); d.position.set(-.805 + Math.abs(k) * .014, .905, k * .024); d.rotation.x = Math.PI; g.add(d); }
  // cuello y cola vertical curva
  const tubo = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), 40, r, 20), mat); g.add(tubo([[-.36, .72, 0], [-.44, .86, 0], [-.52, .96, 0]], .1));
  g.add(tubo([[.36, .55, 0], [.55, .66, 0], [.6, .95, 0], [.57, 1.25, 0]], .075)); const e = new THREE.Mesh(new THREE.SphereGeometry(.076, 20, 14), mat); e.position.set(.57, 1.25, 0); g.add(e);
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.userData.mats = [mat]; return g;
}
// ---------- concha Spondylus ----------
export function spondylus() {
  const S = new THREE.SphereGeometry(.5, 110, 60, 0, Math.PI * 2, 0, Math.PI / 2), p = S.attributes.position, c = []; const A = new THREE.Color(0xd8684a), B2 = new THREE.Color(0xf0ddc8), T = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x + .42), r = Math.hypot(x + .42, z); const co = Math.sin(a * 34) * .5 + .5; const k = 1 + .02 * co + .05 * (co > .75 ? Math.max(0, Math.sin(r * 36)) : 0); p.setXYZ(i, x * k, y * .5 * k + .012 * co, z * k); T.copy(A).lerp(B2, clamp(.25 + .6 * Math.sin(r * 14 + 1) * .5 + .35 * noise(x * 9, z * 9))); c.push(T.r, T.g, T.b); }
  S.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); S.computeVertexNormals(); const m = new THREE.Mesh(S, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 })); m.castShadow = true; return m;
}
// ---------- caja inca de andesita con tapón redondo ----------
export const texPiedra = canvasTex(512, 512, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / 60, y / 60, 4, 5), m = noise(x / 1.8, y / 1.8, 8), q = noise(x / 5, y / 5, 2) > .8 ? .82 : 1; const k = (.6 + .55 * n + .22 * m) * q; im.data.set([128 * k, 134 * k, 138 * k, 255], (y * w + x) * 4); } g.putImageData(im, 0, 0); });
texPiedra.wrapS = texPiedra.wrapT = THREE.RepeatWrapping;
export function cajaInca() {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: texPiedra, roughness: .85, bumpMap: texPiedra, bumpScale: 4 });
  const s = new THREE.Shape(); const w = .5, h = .375, r = .09; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  const hh = new THREE.Path(); hh.absarc(0, 0, .2, 0, Math.PI * 2, true); s.holes.push(hh);
  const G = new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 5, curveSegments: 40 }); G.rotateX(-Math.PI / 2); const p = G.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + .012 * Math.sin(y * 9 + z * 6), y + .008 * Math.sin(x * 8), z); } G.computeVertexNormals();
  g.add(new THREE.Mesh(G, mat)); const t = new THREE.Mesh(new THREE.LatheGeometry([[0, -.12], [.175, -.12], [.185, 0], [.19, .06], [.17, .1], [.1, .12], [0, .12]].map(p => new THREE.Vector2(...p)), 48), mat.clone()); t.material.color.set(0xd8d0c4); t.position.y = .42; g.add(t); g.userData.tapon = t;
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
// ---------- huesos limpios ----------
export function hueso(L = 1, seed = 1) {
  const n = 40, s = 24, p = [], id = [], r = rng(seed), f = r() * 6; for (let i = 0; i <= n; i++) { const v = i / n; const e = Math.abs(v - .5) * 2; const rad = .026 + .034 * Math.pow(e, 7) + .008 * e; for (let j = 0; j <= s; j++) { const a = j / s * Math.PI * 2; const dob = Math.pow(e, 9) * .022 * Math.cos(a * 2 + (v > .5 ? 0 : 1)); const R = i === 0 || i === n ? 0 : rad + dob; p.push(Math.cos(a) * R, (v - .5) * L, Math.sin(a) * R + .05 * Math.sin(v * Math.PI)); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const a = i * (s + 1) + j; id.push(a, a + s + 1, a + 1, a + 1, a + s + 1, a + s + 2); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setIndex(id); G.computeVertexNormals(); const m = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: 0xb9a27a, roughness: .75, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
}
export function costilla() { const c = new THREE.CatmullRomCurve3([[0, 0, 0], [.18, .3, 0], [.12, .62, 0], [-.14, .8, 0]].map(p => V(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 30, .02, 10), new THREE.MeshStandardMaterial({ color: 0xb9a27a, roughness: .75 })); m.castShadow = true; return m; }

export const contorno = t => { const p = FORMAS[t]().getPoints(10); return new THREE.CatmullRomCurve3(p.filter((q, i) => i === 0 || q.distanceTo(p[i - 1]) > .004).map(q => V(q.x, q.y, .02)), true, 'centripetal'); };
