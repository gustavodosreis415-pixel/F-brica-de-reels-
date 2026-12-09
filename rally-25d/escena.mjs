// Escena 2.5D: capas con profundidad real (fondo de bosque, taludes, asfalto, auto, maleza en
// primer plano) vistas por una cámara virtual con paneo, zoom, temblor, sombras y niebla.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ANCHO, ALTO, DURACION, MEDIO_ANCHO_PISTA, alturaEn, curva, lateral, estadoAuto, estadoCamara,
  metrosEn, rng, U_VERTICE, N_CONTROL,
} from './pista.mjs';

const azar = rng(20261209);
const entre = (a, b) => a + (b - a) * azar();
const elegir = (arr) => arr[Math.floor(azar() * arr.length)];

// ---------- Texturas pintadas en canvas ----------
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, { repetir = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function desenfocar(c, px) {
  if (!px) return c;
  const [d, x] = lienzo(c.width, c.height);
  x.filter = `blur(${px}px)`; x.drawImage(c, 0, 0);
  return d;
}

function pino(sem) {
  const r = rng(sem);
  const [c, x] = lienzo(256, 640);
  x.fillStyle = '#4a3322'; x.fillRect(120, 380, 16, 260);
  x.fillStyle = '#2e1f15'; x.fillRect(130, 380, 6, 260);
  const capas = 15 + Math.floor(r() * 5);
  for (let i = 0; i < capas; i++) {
    const f = i / capas;
    const y = 580 - f * 560, w = 118 * (1 - f * 0.86) + 10, h = 62 - f * 22;
    for (let k = 0; k < 26; k++) {
      const s = (k / 25) * 2 - 1;
      const px = 128 + s * w * (0.85 + r() * 0.2), py = y + Math.abs(s) * 10 + r() * 8;
      const luz = s < 0 ? 18 : 0;
      x.fillStyle = `hsl(${118 + r() * 22}, ${30 + r() * 15}%, ${11 + r() * 9 + luz * (1 - f) * 0.5}%)`;
      x.beginPath(); x.moveTo(128 + s * w * 0.25, y - h); x.lineTo(px - 9, py); x.lineTo(px + 9, py + 3); x.closePath(); x.fill();
    }
    x.fillStyle = `rgba(0,0,0,0.18)`; x.fillRect(128 - w * 0.6, y - 4, w * 1.2, 5);
  }
  return c;
}

function otonal(sem) {
  const r = rng(sem);
  const [c, x] = lienzo(512, 560);
  x.strokeStyle = '#3d2a1c'; x.lineCap = 'round';
  x.lineWidth = 18; x.beginPath(); x.moveTo(256, 560); x.lineTo(256, 300); x.stroke();
  x.lineWidth = 7;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(256, 380 - i * 22); x.lineTo(256 + (r() - 0.5) * 300, 200 - r() * 120); x.stroke(); }
  const paleta = [[36, 75, 38], [30, 70, 33], [44, 80, 45], [18, 65, 30], [52, 55, 30], [95, 30, 26], [25, 55, 22]];
  for (let k = 0; k < 900; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const px = 256 + Math.cos(a) * d * 215, py = 215 + Math.sin(a) * d * 175;
    const [h, s, l] = paleta[Math.floor(r() * paleta.length)];
    const luz = (256 - px) * 0.03 + (215 - py) * 0.04;
    x.fillStyle = `hsl(${h + (r() - 0.5) * 8}, ${s}%, ${Math.max(8, l + luz - 6 + r() * 6)}%)`;
    x.beginPath(); x.arc(px, py, 7 + r() * 16, 0, Math.PI * 2); x.fill();
  }
  return c;
}

function cespedTex() {
  const [c, x] = lienzo(1024, 1024);
  x.fillStyle = '#4d6b2c'; x.fillRect(0, 0, 1024, 1024);
  const r = rng(7);
  for (let i = 0; i < 26000; i++) {
    const px = r() * 1024, py = r() * 1024;
    x.strokeStyle = `hsl(${75 + r() * 35}, ${30 + r() * 25}%, ${18 + r() * 22}%)`;
    x.lineWidth = 1 + r() * 1.5;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 6, py - 4 - r() * 8); x.stroke();
  }
  for (let i = 0; i < 160; i++) {
    x.fillStyle = `hsla(${35 + r() * 20}, 45%, ${30 + r() * 15}%, 0.25)`;
    x.beginPath(); x.arc(r() * 1024, r() * 1024, 8 + r() * 30, 0, Math.PI * 2); x.fill();
  }
  return tex(c, { repetir: true });
}

function asfaltoTex() {
  const [c, x] = lienzo(512, 2048);
  x.fillStyle = '#4a4b4d'; x.fillRect(0, 0, 512, 2048);
  const r = rng(11);
  const img = x.getImageData(0, 0, 512, 2048);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 34;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n + 1;
  }
  x.putImageData(img, 0, 0);
  // Parches reparados y marcas de frenada/derrape.
  for (let i = 0; i < 10; i++) { x.fillStyle = `rgba(30,30,32,${0.15 + r() * 0.2})`; x.fillRect(r() * 400, r() * 2048, 60 + r() * 120, 80 + r() * 260); }
  for (let k = 0; k < 7; k++) {
    const base = 150 + r() * 210, y0 = r() * 2048, largo = 300 + r() * 900, curvo = (r() - 0.5) * 120;
    for (const off of [-48, 48]) {
      x.strokeStyle = `rgba(12,12,13,${0.25 + r() * 0.35})`; x.lineWidth = 14 + r() * 8;
      x.beginPath(); x.moveTo(base + off, y0); x.quadraticCurveTo(base + off + curvo, y0 + largo / 2, base + off + curvo * 0.3, y0 + largo); x.stroke();
    }
  }
  // Bordes con tierra.
  const g = x.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, 'rgba(110,88,60,0.85)'); g.addColorStop(0.07, 'rgba(110,88,60,0.0)');
  g.addColorStop(0.93, 'rgba(110,88,60,0.0)'); g.addColorStop(1, 'rgba(110,88,60,0.85)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 2048);
  x.strokeStyle = 'rgba(225,225,215,0.75)'; x.lineWidth = 7;
  x.beginPath(); x.moveTo(34, 0); x.lineTo(34, 2048); x.moveTo(478, 0); x.lineTo(478, 2048); x.stroke();
  return tex(c, { repetir: true });
}

function tierraTex() {
  const [c, x] = lienzo(256, 1024);
  x.fillStyle = '#6e5a3f'; x.fillRect(0, 0, 256, 1024);
  const r = rng(13);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `hsl(${28 + r() * 15}, ${20 + r() * 20}%, ${22 + r() * 28}%)`; x.fillRect(r() * 256, r() * 1024, 2 + r() * 3, 2 + r() * 3); }
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(77,107,44,1)'); g.addColorStop(0.3, 'rgba(77,107,44,0)'); g.addColorStop(0.7, 'rgba(77,107,44,0)'); g.addColorStop(1, 'rgba(77,107,44,1)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 1024);
  return tex(c, { repetir: true });
}

function pianoTex() {
  const [c, x] = lienzo(64, 512);
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f2f2ee' : '#c8161d'; x.fillRect(0, i * 64, 64, 64); }
  x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 0, 6, 512);
  return tex(c, { repetir: true });
}

function cieloTex() {
  const [c, x] = lienzo(16, 512);
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#9fb8cf'); g.addColorStop(0.55, '#d5dde0'); g.addColorStop(1, '#e6e0cf');
  x.fillStyle = g; x.fillRect(0, 0, 16, 512);
  return tex(c);
}

// Muro de bosque lejano (capa de fondo): copas superpuestas y desenfocadas.
function bosqueFondo(sem, alto = 512) {
  const r = rng(sem);
  const [c, x] = lienzo(2048, alto);
  for (let capa = 0; capa < 3; capa++) {
    for (let i = 0; i < 260; i++) {
      const px = r() * 2048, base = alto - r() * 40, h = alto * (0.45 + r() * 0.5) * (1 - capa * 0.15);
      const pine = r() < 0.6;
      const l = 20 + capa * 9 + r() * 6;
      if (pine) {
        x.fillStyle = `hsl(${120 + r() * 20}, 22%, ${l - 4}%)`;
        x.beginPath(); x.moveTo(px, base - h); x.lineTo(px - h * 0.18, base); x.lineTo(px + h * 0.18, base); x.fill();
      } else {
        const hue = elegir([35, 30, 42, 95, 22]);
        x.fillStyle = `hsl(${hue}, ${hue > 60 ? 22 : 50}%, ${l + 4}%)`;
        x.beginPath(); x.ellipse(px, base - h * 0.55, h * 0.3, h * 0.45, 0, 0, Math.PI * 2); x.fill();
      }
    }
  }
  return desenfocar(c, 3);
}

function espectador(sem) {
  const r = rng(sem);
  const [c, x] = lienzo(64, 160);
  const chaqueta = elegir(['#c0392b', '#1f4e8c', '#e67e22', '#2c3e50', '#f1c40f', '#27ae60', '#7f8c8d', '#ecf0f1']);
  x.fillStyle = elegir(['#2b2b33', '#3b4a6b', '#4b3b2b']);
  x.fillRect(20, 92, 10, 66); x.fillRect(34, 92, 10, 66);
  x.fillStyle = chaqueta; x.beginPath(); x.roundRect(14, 38, 36, 60, 8); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.2)'; x.fillRect(32, 38, 18, 60);
  x.fillStyle = elegir(['#f1c9a5', '#d9a77c', '#a8714a', '#7a4b2e']);
  x.beginPath(); x.arc(32, 24, 12, 0, Math.PI * 2); x.fill();
  if (r() < 0.5) { x.fillStyle = elegir(['#222', '#c0392b', '#1f4e8c']); x.fillRect(19, 10, 26, 8); }
  return c;
}

function maleza(sem) {
  const r = rng(sem);
  const [c, x] = lienzo(1024, 512);
  x.lineCap = 'round';
  for (let i = 0; i < 140; i++) {
    const px = 40 + r() * 944, h = 80 + r() * 400 * Math.sin((px / 1024) * Math.PI);
    x.strokeStyle = `hsl(${70 + r() * 40}, ${30 + r() * 20}%, ${12 + r() * 18}%)`;
    x.lineWidth = 3 + r() * 6;
    x.beginPath(); x.moveTo(px, 512); x.quadraticCurveTo(px + (r() - 0.5) * 60, 512 - h * 0.6, px + (r() - 0.5) * 220, 512 - h); x.stroke();
  }
  return desenfocar(c, 7);
}

function polvoTex() {
  const [c, x] = lienzo(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(170,150,120,0.55)'); g.addColorStop(0.6, 'rgba(160,140,110,0.22)'); g.addColorStop(1, 'rgba(160,140,110,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return tex(c);
}

function sombraTex() {
  const [c, x] = lienzo(256, 256);
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,0.7)'); g.addColorStop(0.6, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return tex(c, { srgb: false });
}

// ---------- Renderer ----------
const lienzoGL = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas: lienzoGL, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(ANCHO, ALTO, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = cieloTex();
scene.fog = new THREE.Fog(0xc9d0c8, 90, 420);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camara = new THREE.PerspectiveCamera(38, ANCHO / ALTO, 0.5, 900);

// Luz natural filtrada por la copa: sol cálido bajo desde la izquierda, cielo frío de relleno.
const sol = new THREE.DirectionalLight(0xfff0d6, 2.6);
sol.position.set(-70, 85, 30);
sol.target.position.set(5, 0, -20);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 300 });
sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04;
scene.add(sol, sol.target);
scene.add(new THREE.HemisphereLight(0xbcd2e6, 0x4b5a2c, 1.0));

// ---------- Terreno (talud y laderas) ----------
{
  const g = new THREE.PlaneGeometry(520, 520, 260, 260);
  g.rotateX(-Math.PI / 2);
  g.translate(-20, 0, -150);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, alturaEn(p.getX(i), p.getZ(i)) - 0.02);
  g.computeVertexNormals();
  const t = cespedTex(); t.repeat.set(70, 70);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  m.receiveShadow = true;
  scene.add(m);
}

// ---------- Cintas sobre la curva (asfalto, tierra, pianos) ----------
function cinta(u0, u1, desde, hasta, alzado, material, repetirMetros, n = 1400) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + (u1 - u0) * (i / n);
    const c = curva.getPoint(u), l = lateral(u), v = metrosEn(u) / repetirMetros;
    for (const [k, off] of [[0, desde], [1, hasta]]) {
      const x = c.x + l.x * off, z = c.z + l.z * off;
      pos.push(x, alturaEn(x, z) + alzado, z); uv.push(k, v);
    }
    if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
const W = MEDIO_ANCHO_PISTA;
cinta(0, 1, -W - 2.4, W + 2.4, 0.03, new THREE.MeshStandardMaterial({ map: tierraTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), 20);
cinta(0, 1, -W, W, 0.06, new THREE.MeshStandardMaterial({ map: asfaltoTex(), roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -2 }), 26);

// Lado interior del vértice (hacia el centro de la horquilla).
const centroHorquilla = new THREE.Vector3(5, 0, 7);
const pv = curva.getPoint(U_VERTICE), lv = lateral(U_VERTICE);
const signoInterior = Math.sign(lv.x * (centroHorquilla.x - pv.x) + lv.z * (centroHorquilla.z - pv.z)) || 1;
const du = 1 / (N_CONTROL - 1);
{
  const pm = new THREE.MeshStandardMaterial({ map: pianoTex(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 });
  const a = signoInterior * W, b = signoInterior * (W + 1.0);
  cinta(U_VERTICE - 1.3 * du, U_VERTICE + 2.2 * du, Math.min(a, b), Math.max(a, b), 0.1, pm, 4, 400);
  const c = -signoInterior * W, d = -signoInterior * (W + 0.9);
  cinta(U_VERTICE - 0.6 * du, U_VERTICE + 0.9 * du, Math.min(c, d), Math.max(c, d), 0.1, pm, 4, 200);
}

// ---------- Pila de neumáticos en el interior del vértice ----------
{
  const gNeum = new THREE.TorusGeometry(0.42, 0.17, 12, 28); gNeum.rotateX(Math.PI / 2);
  const mNeum = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
  for (let k = -3; k <= 3; k++) {
    const u = U_VERTICE + k * 0.22 * du;
    const c = curva.getPoint(u), l = lateral(u);
    const off = signoInterior * (W + 2.1);
    const x = c.x + l.x * off, z = c.z + l.z * off, y0 = alturaEn(x, z);
    const alto = 3 + (Math.abs(k) % 2);
    for (let h = 0; h < alto; h++) {
      const m = new THREE.Mesh(gNeum, mNeum);
      m.position.set(x + (azar() - 0.5) * 0.06, y0 + 0.17 + h * 0.33, z + (azar() - 0.5) * 0.06);
      m.castShadow = m.receiveShadow = true; scene.add(m);
    }
  }
}

// ---------- Árboles (billboards orientados a la cámara, con sombra) ----------
const muestrasPista = [];
for (let i = 0; i <= 600; i++) muestrasPista.push(curva.getPoint(i / 600));
const distPista = (x, z) => { let m = 1e9; for (const p of muestrasPista) m = Math.min(m, (p.x - x) ** 2 + (p.z - z) ** 2); return Math.sqrt(m); };
const CAM_REF = new THREE.Vector3(29, 0, 33);

const variantes = [];
for (let i = 0; i < 5; i++) variantes.push({ tipo: 'pino', c: pino(100 + i) });
for (let i = 0; i < 5; i++) variantes.push({ tipo: 'otono', c: otonal(200 + i) });
const mats = variantes.map((v) => [0, 2, 5].map((b) => new THREE.MeshStandardMaterial({
  map: tex(desenfocar(v.c, b)), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9,
})));

function arbol(x, z, escala = 1) {
  const vi = Math.floor(azar() * variantes.length), v = variantes[vi];
  const d = Math.hypot(x - CAM_REF.x, z - CAM_REF.z);
  const nivel = d < 45 ? 0 : d < 120 ? 1 : 2; // desenfoque por distancia (profundidad de campo)
  const alto = (v.tipo === 'pino' ? entre(15, 27) : entre(10, 17)) * escala;
  const ancho = alto * (v.tipo === 'pino' ? 0.4 : 0.92);
  const g = new THREE.PlaneGeometry(ancho, alto); g.translate(0, alto / 2 - 0.4, 0);
  const m = new THREE.Mesh(g, mats[vi][nivel]);
  m.position.set(x, alturaEn(x, z), z);
  m.rotation.y = Math.atan2(CAM_REF.x - x, CAM_REF.z - z) + (azar() - 0.5) * 0.3;
  m.castShadow = d < 140; m.receiveShadow = true;
  scene.add(m);
}

let colocados = 0;
for (let intento = 0; intento < 9000 && colocados < 950; intento++) {
  const x = entre(-190, 110), z = entre(-290, 22);
  // Despejar la vista de la cámara hacia la horquilla y el tramo de entrada.
  const enVista = x > -18 && x < 60 && z > -60;
  const dp = distPista(x, z);
  if (enVista && (azar() > 0.4 || dp < W + 9 || (x > 8 && z > -25))) continue;
  if (dp < W + 4.5) continue;
  if (Math.hypot(x - CAM_REF.x, z - CAM_REF.z) < 22) continue;
  arbol(x, z); colocados++;
}
// Grupos densos que tapan los extremos del tramo (el auto entra y sale entre los árboles).
for (const [cx, cz, n] of [[-70, -168, 26], [-38, -150, 12], [-112, -150, 26], [-95, -128, 12]]) {
  for (let i = 0; i < n; i++) {
    const x = cx + entre(-14, 14), z = cz + entre(-10, 14);
    if (distPista(x, z) > W + 1.5) arbol(x, z, 1.15);
  }
}

// Capa de fondo: muro de bosque lejano en arco (máxima profundidad, mínimo paralaje).
for (let i = 0; i < 9; i++) {
  const ang = THREE.MathUtils.degToRad(-75 + i * 19);
  const R = 330;
  const x = CAM_REF.x - 20 + Math.sin(ang) * -R * 0.2 + Math.sin(ang) * R, z = CAM_REF.z - Math.cos(ang) * R;
  const g = new THREE.PlaneGeometry(150, 70); g.translate(0, 28, 0);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex(bosqueFondo(300 + i)), transparent: true, fog: true, depthWrite: false }));
  m.position.set(x, alturaEn(x, Math.max(z, -280)) , z);
  m.lookAt(CAM_REF.x, m.position.y, CAM_REF.z);
  m.renderOrder = -1;
  scene.add(m);
}

// ---------- Talud medio: vallas y espectadores lejanos ----------
{
  const mPoste = new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.9 });
  const mCinta = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.7 });
  const gPoste = new THREE.CylinderGeometry(0.06, 0.07, 1.3, 6); gPoste.translate(0, 0.65, 0);
  const espTex = Array.from({ length: 10 }, (_, i) => new THREE.MeshStandardMaterial({ map: tex(espectador(400 + i)), alphaTest: 0.5, side: THREE.DoubleSide }));
  const gEsp = new THREE.PlaneGeometry(0.75, 1.85); gEsp.translate(0, 0.92, 0);
  // Por fuera del tramo de entrada, a la derecha del auto (u de 0.12 a 0.33).
  let prev = null;
  for (let u = 0.1; u < 0.34; u += 0.0045) {
    const c = curva.getPoint(u), l = lateral(u);
    const x = c.x + l.x * (W + 8), z = c.z + l.z * (W + 8), y = alturaEn(x, z);
    const poste = new THREE.Mesh(gPoste, mPoste); poste.position.set(x, y, z); poste.castShadow = true; scene.add(poste);
    const p = new THREE.Vector3(x, y + 1.05, z);
    if (prev) {
      const largo = p.distanceTo(prev);
      for (const dy of [0, -0.45]) {
        const cin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, largo), mCinta);
        cin.position.copy(p).add(prev).multiplyScalar(0.5); cin.position.y += dy;
        cin.lookAt(prev.x, prev.y + dy, prev.z); scene.add(cin);
      }
    }
    prev = p;
    if (azar() < 0.55) {
      const e = new THREE.Mesh(gEsp, elegir(espTex));
      const off = W + 10 + azar() * 6;
      const ex = c.x + l.x * off + (azar() - 0.5) * 1.5, ez = c.z + l.z * off + (azar() - 0.5) * 1.5;
      e.position.set(ex, alturaEn(ex, ez), ez);
      e.rotation.y = Math.atan2(CAM_REF.x - ex, CAM_REF.z - ez);
      e.castShadow = true; scene.add(e);
    }
  }
}

// ---------- Auto de rally rojo #2 "Classic" (genérico, sin marcas reales) ----------
function decalLateral(espejo) {
  const [c, x] = lienzo(1024, 256);
  x.clearRect(0, 0, 1024, 256);
  if (espejo) { x.translate(1024, 0); x.scale(-1, 1); }
  // Franjas blancas y negras a lo largo del costado.
  x.fillStyle = '#f4f4f0'; x.beginPath(); x.moveTo(0, 150); x.lineTo(1024, 110); x.lineTo(1024, 150); x.lineTo(0, 190); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.moveTo(0, 196); x.lineTo(1024, 156); x.lineTo(1024, 170); x.lineTo(0, 210); x.fill();
  // Número 2 en círculo blanco sobre la puerta.
  const cx = espejo ? 560 : 464;
  x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, 92, 62, 0, Math.PI * 2); x.fill();
  x.lineWidth = 8; x.strokeStyle = '#111'; x.stroke();
  x.save(); x.translate(cx, 92); if (espejo) x.scale(-1, 1);
  x.fillStyle = '#111'; x.font = 'bold 104px Arial Black, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('2', 0, 6); x.restore();
  // Rotulación "Classic".
  x.save(); x.translate(espejo ? 830 : 194, 230); if (espejo) x.scale(-1, 1);
  x.fillStyle = '#fff'; x.font = 'italic bold 60px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('Classic', 0, 0); x.restore();
  return tex(c);
}
function decalTrasero() {
  const [c, x] = lienzo(512, 160);
  x.fillStyle = '#fff'; x.font = 'italic bold 84px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('Classic', 256, 70);
  x.fillStyle = '#111'; x.fillRect(60, 128, 392, 10);
  return tex(c);
}
function decalCapo() {
  const [c, x] = lienzo(256, 256);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 128, 100, 0, Math.PI * 2); x.fill();
  x.lineWidth = 12; x.strokeStyle = '#111'; x.stroke();
  x.fillStyle = '#111'; x.font = 'bold 170px Arial Black, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('2', 128, 140);
  return tex(c);
}
function llantaTex() {
  const [c, x] = lienzo(256, 256);
  x.fillStyle = '#151515'; x.beginPath(); x.arc(128, 128, 128, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f2f2f2'; x.beginPath(); x.arc(128, 128, 92, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#9a9a9a';
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; x.beginPath(); x.ellipse(128 + Math.cos(a) * 52, 128 + Math.sin(a) * 52, 20, 12, a, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = '#d0d0d0'; x.beginPath(); x.arc(128, 128, 20, 0, Math.PI * 2); x.fill();
  return tex(c);
}

const auto = new THREE.Group();
const carroceria = new THREE.Group(); // se balancea sobre la suspensión
auto.add(carroceria);
const ruedas = [];
{
  const L = 4.45, A = 1.81;
  const rojo = new THREE.MeshPhysicalMaterial({ color: 0xc4101a, roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
  const vidrio = new THREE.MeshPhysicalMaterial({ color: 0x0c1014, roughness: 0.05, metalness: 0.4 });
  const negro = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
  // Perfil lateral (x a lo largo: delantera en +x).
  const perfil = new THREE.Shape();
  perfil.moveTo(-2.22, 0.3); perfil.lineTo(2.2, 0.3); perfil.lineTo(2.25, 0.55); perfil.lineTo(2.1, 0.78);
  perfil.lineTo(0.8, 0.92); perfil.lineTo(-1.6, 0.94); perfil.lineTo(-2.2, 0.9); perfil.lineTo(-2.25, 0.55); perfil.closePath();
  const gBase = new THREE.ExtrudeGeometry(perfil, { depth: A - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
  gBase.translate(0, 0, -(A - 0.12) / 2);
  const base = new THREE.Mesh(gBase, rojo); base.castShadow = true; carroceria.add(base);
  // Habitáculo: vidrios oscuros y techo rojo.
  const hab = new THREE.Shape();
  hab.moveTo(0.85, 0.92); hab.lineTo(0.05, 1.38); hab.lineTo(-1.05, 1.4); hab.lineTo(-1.62, 0.94); hab.closePath();
  const gHab = new THREE.ExtrudeGeometry(hab, { depth: A - 0.38, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  gHab.translate(0, 0, -(A - 0.38) / 2);
  const mHab = new THREE.Mesh(gHab, vidrio); mHab.castShadow = true; carroceria.add(mHab);
  const techo = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, A - 0.34), rojo); techo.position.set(-0.5, 1.41, 0); techo.castShadow = true; carroceria.add(techo);
  // Pilar central rojo.
  for (const s of [-1, 1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, 0.02), rojo); pil.position.set(-0.35, 1.16, s * (A - 0.34) / 2); pil.rotation.z = 0.1; carroceria.add(pil); }
  // Alerón trasero alto.
  const ala = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, A - 0.1), rojo); ala.position.set(-2.0, 1.28, 0); ala.rotation.z = 0.12; ala.castShadow = true; carroceria.add(ala);
  for (const s of [-1, 1]) {
    const pata = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.04), negro); pata.position.set(-2.0, 1.1, s * 0.6); carroceria.add(pata);
    const placa = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.02), negro); placa.position.set(-2.0, 1.28, s * (A / 2 - 0.04)); carroceria.add(placa);
  }
  // Calcas.
  const izq = decalLateral(false), der = decalLateral(true);
  for (const [s, t] of [[1, izq], [-1, der]]) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.07), new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: 0.3, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
    d.position.set(0, 0.62, s * (A / 2 + 0.002)); d.rotation.y = s > 0 ? 0 : Math.PI; carroceria.add(d);
  }
  const tr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshBasicMaterial({ map: decalTrasero(), transparent: true, polygonOffset: true, polygonOffsetFactor: -4 }));
  tr.position.set(-2.257, 0.72, 0); tr.rotation.y = -Math.PI / 2; carroceria.add(tr);
  const capo = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: decalCapo(), transparent: true, polygonOffset: true, polygonOffsetFactor: -4 }));
  capo.position.set(1.45, 0.876, 0); capo.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 - 0.0); capo.rotation.order = 'YXZ'; capo.rotateX(-0.1); carroceria.add(capo);
  // Faros y luces traseras.
  for (const s of [-1, 1]) {
    const faro = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.38), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6dd, emissiveIntensity: 0.6 }));
    faro.position.set(2.24, 0.62, s * 0.6); carroceria.add(faro);
    const luz = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.4), new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1010, emissiveIntensity: 0.5 }));
    luz.position.set(-2.27, 0.78, s * 0.62); carroceria.add(luz);
  }
  // Faros auxiliares de rally en el paragolpes.
  for (const s of [-1, 1]) {
    const aux = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 18), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 0.4 }));
    aux.rotation.z = Math.PI / 2; aux.position.set(2.28, 0.45, s * 0.3); carroceria.add(aux);
  }
  // Ruedas: neumático negro + llanta blanca.
  const gNeu = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 28); gNeu.rotateX(Math.PI / 2);
  const mNeu = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85 });
  const mLla = new THREE.MeshStandardMaterial({ map: llantaTex(), roughness: 0.4, metalness: 0.2 });
  const gLla = new THREE.CircleGeometry(0.33, 28);
  for (const [px, pz] of [[1.35, 0.78], [1.35, -0.78], [-1.32, 0.78], [-1.32, -0.78]]) {
    const r = new THREE.Group(); r.position.set(px, 0.34, pz);
    const n = new THREE.Mesh(gNeu, mNeu); n.castShadow = true; r.add(n);
    const ll = new THREE.Mesh(gLla, mLla); ll.position.z = Math.sign(pz) * 0.122; if (pz < 0) ll.rotation.y = Math.PI; r.add(ll);
    auto.add(r); ruedas.push(r);
  }
  // Pasos de rueda oscuros (sugeridos con cajas negras bajo la carrocería).
  const bajo = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, A - 0.2), negro); bajo.position.y = 0.3; carroceria.add(bajo);
}
// Sombra de contacto suave bajo el auto (asienta la carrocería en el asfalto).
const sombraContacto = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.9), new THREE.MeshBasicMaterial({ map: sombraTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
sombraContacto.rotation.x = -Math.PI / 2;
scene.add(sombraContacto);
scene.add(auto);

// ---------- Polvo / gravilla levantada (determinista en función del tiempo) ----------
const polvoMat = new THREE.SpriteMaterial({ map: polvoTex(), transparent: true, depthWrite: false, fog: true });
const POOL = 90;
const polvo = Array.from({ length: POOL }, () => { const s = new THREE.Sprite(polvoMat.clone()); scene.add(s); return s; });
function actualizarPolvo(t) {
  let i = 0;
  const paso = 1 / 45, vida = 1.6;
  for (let te = Math.floor((t - vida) / paso) * paso; te <= t && i < POOL; te += paso) {
    if (te < 1.6) continue;
    const a = estadoAuto(te);
    const fuerza = Math.min(1, Math.abs(a.aLat) / 12 + Math.max(0, -a.aLong) / 20 + a.rapidez / 90);
    if (!a.visible || fuerza < 0.18) continue;
    const edad = t - te, s = polvo[i++];
    const r = rng(Math.floor(te * 1000));
    const atras = a.dir.clone().multiplyScalar(-3.2 - edad * 2.5);
    const lado = a.lat.clone().multiplyScalar((r() - 0.5) * 2.2 + Math.sign(a.aLat) * edad * 1.8);
    s.position.copy(a.pos).add(atras).add(lado);
    s.position.y += 0.4 + edad * 1.1;
    const tam = 1.2 + edad * 4.5 * fuerza;
    s.scale.set(tam, tam, 1);
    s.material.opacity = Math.max(0, (1 - edad / vida)) ** 1.5 * 0.42 * fuerza * Math.min(1, edad * 6);
    s.material.rotation = r() * 6.28;
    s.visible = true;
  }
  for (; i < POOL; i++) polvo[i].visible = false;
}

// ---------- Maleza en primer plano (capa más cercana, máximo paralaje) ----------
{
  const mats = [0, 1, 2].map((k) => new THREE.MeshBasicMaterial({ map: tex(maleza(500 + k)), transparent: true, depthWrite: false, color: 0x8a9a7a }));
  for (const [x, z, w, h, k] of [[24.0, 27.5, 5.5, 2.0, 0], [34.0, 27.0, 6.0, 2.3, 1], [37.0, 29.0, 4.0, 1.6, 2]]) {
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - 0.25, 0);
    const m = new THREE.Mesh(g, mats[k]);
    m.position.set(x, alturaEn(x, z), z);
    m.rotation.y = Math.atan2(CAM_REF.x - x, CAM_REF.z - z);
    m.renderOrder = 10;
    scene.add(m);
  }
}

// ---------- Posproceso 2D: viñeta y grano ----------
const capa = document.getElementById('post');
capa.width = ANCHO; capa.height = ALTO;
const cx = capa.getContext('2d');
const [granoC, granoX] = lienzo(512, 512);
{
  const img = granoX.createImageData(512, 512); const r = rng(99);
  for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  granoX.putImageData(img, 0, 0);
}
const patronGrano = cx.createPattern(granoC, 'repeat');
function posproceso(t) {
  cx.clearRect(0, 0, ANCHO, ALTO);
  const g = cx.createRadialGradient(ANCHO / 2, ALTO / 2, ALTO * 0.45, ANCHO / 2, ALTO / 2, ALTO * 1.15);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.18)');
  cx.fillStyle = g; cx.fillRect(0, 0, ANCHO, ALTO);
  const r = rng(Math.floor(t * FPS_GRANO) + 1);
  cx.save(); cx.globalAlpha = 0.04; cx.globalCompositeOperation = 'overlay';
  cx.translate(-Math.floor(r() * 512), -Math.floor(r() * 512));
  cx.fillStyle = patronGrano; cx.fillRect(0, 0, ANCHO + 512, ALTO + 512);
  cx.restore();
}
const FPS_GRANO = 60;

// ---------- Fotograma ----------
const eje = new THREE.Vector3();
function fotograma(t) {
  // Auto
  const a = estadoAuto(t);
  auto.visible = sombraContacto.visible = a.visible;
  if (a.visible) {
    auto.position.copy(a.pos);
    auto.rotation.set(0, 0, 0);
    auto.rotation.order = 'YXZ';
    auto.rotation.y = a.yaw - Math.PI / 2 + a.derrape; // el modelo mira a +x
    carroceria.rotation.set(a.roll, 0, a.pitch * 0.6);
    carroceria.position.y = 0.02 + Math.sin(t * 31) * 0.008 * Math.min(1, a.rapidez / 30);
    auto.rotation.z = a.pitch * 0.4;
    for (const r of ruedas) r.children[0].rotation.z = r.children[1].rotation.z = -a.metros / 0.34;
    sombraContacto.position.set(a.pos.x, a.pos.y + 0.08, a.pos.z);
    sombraContacto.rotation.z = a.yaw - Math.PI / 2 + a.derrape;
  }
  actualizarPolvo(t);

  // Cámara
  const c = estadoCamara(t);
  camara.position.copy(c.pos);
  camara.fov = c.fov; camara.updateProjectionMatrix();
  camara.lookAt(c.mira);
  // Desvío de encuadre de la especificación (cameraTarget x/y) y temblor.
  camara.rotateY(-c.desvio[0] * 0.12);
  camara.rotateX(c.desvio[1] * 0.08);
  camara.rotateX(c.temblor[0] * 0.006);
  camara.rotateY(c.temblor[1] * 0.006);
  camara.rotateZ(c.temblor[2] * 0.004);
  eje.set(c.temblor[1], c.temblor[0], 0).multiplyScalar(0.03);
  camara.position.add(eje);

  renderer.render(scene, camara);
  posproceso(t);
}

window.__listo = true;
window.__fotograma = (t) => { fotograma(t); return true; };
window.__duracion = DURACION;
