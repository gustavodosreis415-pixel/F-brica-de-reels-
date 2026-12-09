// Escena 2.5D: capas con profundidad real (fondo de bosque, taludes, asfalto, auto, maleza en
// primer plano) vistas por una cámara virtual con paneo, zoom, temblor, sombras y niebla.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ANCHO, ALTO, DURACION, MEDIO_ANCHO_PISTA, alturaEn, curva, lateral, estadoAuto, estadoCamara,
  metrosEn, rng, U_VERTICE, N_CONTROL, CAM_BASE,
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
  const [c, x] = lienzo(256, 1024);
  // Tronco recto de pino silvestre: marrón anaranjado arriba, gris abajo.
  const g = x.createLinearGradient(0, 300, 0, 1024);
  g.addColorStop(0, '#9a5a32'); g.addColorStop(0.5, '#7a4a2c'); g.addColorStop(1, '#4b3a2e');
  x.fillStyle = g; x.beginPath(); x.moveTo(121, 200); x.lineTo(135, 200); x.lineTo(141, 1024); x.lineTo(115, 1024); x.fill();
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(131, 200, 10, 824);
  for (let i = 0; i < 6; i++) { const y = 380 + r() * 400; x.strokeStyle = '#3e2a1c'; x.lineWidth = 3; x.beginPath(); x.moveTo(128, y); x.lineTo(128 + (r() - 0.5) * 70, y - 30); x.stroke(); }
  // Copa irregular en el tercio superior.
  for (let k = 0; k < 420; k++) {
    const y = 20 + Math.pow(r(), 0.8) * 360, ancho = 30 + (y / 380) * 85;
    const px = 128 + (r() - 0.5) * 2 * ancho, py = y;
    const luz = px < 128 ? 6 : 0;
    x.fillStyle = `hsl(${105 + r() * 30}, ${22 + r() * 15}%, ${10 + r() * 10 + luz}%)`;
    x.beginPath(); x.ellipse(px, py, 10 + r() * 16, 6 + r() * 9, (r() - 0.5), 0, Math.PI * 2); x.fill();
  }
  return c;
}

function otonal(sem) {
  const r = rng(sem);
  const [c, x] = lienzo(512, 560);
  x.strokeStyle = '#3d2a1c'; x.lineCap = 'round';
  x.strokeStyle = '#d8d4c8'; x.lineWidth = 14; x.beginPath(); x.moveTo(256, 560); x.lineTo(256, 260); x.stroke(); x.strokeStyle = '#3d2a1c';
  x.lineWidth = 7;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(256, 380 - i * 22); x.lineTo(256 + (r() - 0.5) * 300, 200 - r() * 120); x.stroke(); }
  const paleta = [[46, 85, 50], [42, 80, 45], [50, 75, 55], [36, 75, 40], [30, 65, 35], [80, 30, 30], [52, 60, 42]];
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
sol.position.set(-90, 110, 10);
sol.target.position.set(0, 0, 10);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400 });
sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04;
scene.add(sol, sol.target);
scene.add(new THREE.HemisphereLight(0xbcd2e6, 0x4b5a2c, 1.0));

// ---------- Terreno: pasto junto a la pista, suelo de agujas de pino en el bosque ----------
const muestrasPista = [];
for (let i = 0; i <= 700; i++) muestrasPista.push(curva.getPoint(i / 700));
const alturasPista = muestrasPista.map((p) => alturaEn(p.x, p.z));
function cercaPista(x, z) {
  let m = 1e9, k = 0;
  for (let i = 0; i < muestrasPista.length; i++) { const p = muestrasPista[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) { m = d; k = i; } }
  return [Math.sqrt(m), alturasPista[k]];
}
const distPista = (x, z) => cercaPista(x, z)[0];
const CAM_REF = CAM_BASE.clone();
{
  const g = new THREE.PlaneGeometry(560, 560, 240, 240);
  g.rotateX(-Math.PI / 2);
  g.translate(-10, 0, 0);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const verde = new THREE.Color(1, 1, 1), agujas = new THREE.Color(1.15, 0.72, 0.42), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const [d, hp] = Math.abs(x) < 160 && Math.abs(z) < 200 ? cercaPista(x, z) : [99, 0];
    // Plataforma de la pista: plana de lado a lado, se funde con el relieve en el arcén.
    const k = THREE.MathUtils.smoothstep(d, MEDIO_ANCHO_PISTA + 2.6, MEDIO_ANCHO_PISTA + 7);
    p.setY(i, THREE.MathUtils.lerp(hp - 0.05, alturaEn(x, z) - 0.02, k));
    // El talud de dentro de la S es pasto verde; el resto se vuelve bosque.
    const talud = Math.exp(-(((x - 10) / 14) ** 2) - (((z + 50) / 26) ** 2));
    const f = THREE.MathUtils.smoothstep(d, 9, 20) * (1 - talud);
    tmp.copy(verde).lerp(agujas, f);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const t = cespedTex(); t.repeat.set(80, 80);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, vertexColors: true }));
  m.receiveShadow = true;
  scene.add(m);
}

// ---------- Cintas sobre la curva (asfalto, tierra, pianos) ----------
function cinta(u0, u1, desde, hasta, alzado, material, repetirMetros, n = 1400) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + (u1 - u0) * (i / n);
    const c = curva.getPoint(u), l = lateral(u), v = metrosEn(u) / repetirMetros, hc = alturaEn(c.x, c.z);
    for (const [k, off] of [[0, desde], [1, hasta]]) {
      const x = c.x + l.x * off, z = c.z + l.z * off;
      pos.push(x, hc + alzado, z); uv.push(k, v);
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

// Lado exterior del barrido inferior (izquierda del encuadre): pianos y pila de neumáticos.
const du = 1 / (N_CONTROL - 1);
function ladoExterior(u) {
  const t1 = curva.getTangent(u - 0.01), t2 = curva.getTangent(u + 0.01), l = lateral(u);
  const giro = new THREE.Vector3().subVectors(t2, t1); // apunta hacia el interior de la curva
  return -Math.sign(giro.dot(l)) || 1;
}
const signoExt = ladoExterior(U_VERTICE);
{
  const pm = new THREE.MeshStandardMaterial({ map: pianoTex(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -3 });
  const a = signoExt * W, b = signoExt * (W + 1.1);
  cinta(U_VERTICE - 0.7 * du, U_VERTICE + 3.4 * du, Math.min(a, b), Math.max(a, b), 0.1, pm, 4, 500);
  // Grava clara por dentro, junto a la cámara.
  const gm = new THREE.MeshStandardMaterial({ color: 0xcfc6b4, map: tierraTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
  const c = -signoExt * W, d = -signoExt * (W + 5);
  void gm; void c; void d;
}
{
  const gNeum = new THREE.TorusGeometry(0.42, 0.17, 12, 28); gNeum.rotateX(Math.PI / 2);
  const mNeum = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
  for (let k = -3; k <= 3; k++) {
    const u = U_VERTICE - 0.35 * du + k * 0.07 * du;
    const c = curva.getPoint(u), l = lateral(u);
    const off = signoExt * (W + 3.2);
    const x = c.x + l.x * off, z = c.z + l.z * off, y0 = alturaEn(c.x, c.z) - 0.05;
    for (let h = 0; h < 4; h++) {
      const m = new THREE.Mesh(gNeum, mNeum);
      m.position.set(x + (azar() - 0.5) * 0.06, y0 + 0.17 + h * 0.33, z + (azar() - 0.5) * 0.06);
      m.castShadow = m.receiveShadow = true; scene.add(m);
    }
  }
}

// ---------- Árboles (billboards orientados a la cámara, con sombra) ----------

const variantes = [];
for (let i = 0; i < 6; i++) variantes.push({ tipo: 'pino', c: pino(100 + i) });
for (let i = 0; i < 4; i++) variantes.push({ tipo: 'pino', c: pino(110 + i) });
for (let i = 0; i < 4; i++) variantes.push({ tipo: 'otono', c: otonal(200 + i) });
const mats = variantes.map((v) => [0, 2, 5].map((b) => new THREE.MeshStandardMaterial({
  map: tex(desenfocar(v.c, b)), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9,
})));

function arbol(x, z, escala = 1) {
  const vi = Math.floor(azar() * variantes.length), v = variantes[vi];
  const d = Math.hypot(x - CAM_REF.x, z - CAM_REF.z);
  const nivel = d < 45 ? 0 : d < 120 ? 1 : 2; // desenfoque por distancia (profundidad de campo)
  const alto = (v.tipo === 'pino' ? entre(22, 32) : entre(7, 13)) * escala;
  const ancho = alto * (v.tipo === 'pino' ? 0.25 : 0.85);
  const g = new THREE.PlaneGeometry(ancho, alto); g.translate(0, alto / 2 - 0.4, 0);
  const m = new THREE.Mesh(g, mats[vi][nivel]);
  m.position.set(x, alturaEn(x, z), z);
  m.rotation.y = Math.atan2(CAM_REF.x - x, CAM_REF.z - z) + (azar() - 0.5) * 0.3;
  m.castShadow = d < 140; m.receiveShadow = true;
  scene.add(m);
}

let colocados = 0;
for (let intento = 0; intento < 20000 && colocados < 1500; intento++) {
  const x = entre(-170, 150), z = entre(-230, 220);
  const dCam = Math.hypot(x - CAM_REF.x, z - CAM_REF.z);
  if (dCam < 9 || dCam > 240) continue;
  // Despejar el interior de la S (talud verde) y la vista de la cámara a la curva.
  if (x > -15 && x < 24 && z > -92 && z < 2) continue;
  const dp = distPista(x, z);
  if (dp < W + 5) continue;
  if (z > -95 && z < -20 && x < -15 && dp < W + 9) continue; // aire detrás de los neumáticos
  arbol(x, z); colocados++;
}
// Árboles que tapan la entrada (arriba) y la salida (tras la loma).
for (const [cx, cz, n] of [[30, -112, 18], [14, -116, 10]]) {
  for (let i = 0; i < n; i++) {
    const x = cx + entre(-12, 12), z = cz + entre(-10, 10);
    if (distPista(x, z) > W + 2) arbol(x, z, 1.0);
  }
}

// Capa de fondo: muro de bosque lejano en arco (máxima profundidad, mínimo paralaje).
for (let i = 0; i < 16; i++) {
  const ang = (i / 16) * Math.PI * 2;
  const R = 270;
  const x = CAM_REF.x + Math.sin(ang) * R, z = CAM_REF.z - Math.cos(ang) * R;
  const g = new THREE.PlaneGeometry(112, 80); g.translate(0, 30, 0);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex(bosqueFondo(300 + i)), transparent: true, fog: true, depthWrite: false }));
  m.position.set(x, alturaEn(x, THREE.MathUtils.clamp(z, -230, 220)) - 4, z);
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
  for (let u = 0.0; u < 0.2; u += 0.004) {
    const c = curva.getPoint(u), l = lateral(u);
    const x = c.x + l.x * (W + 5), z = c.z + l.z * (W + 5), y = alturaEn(x, z);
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
      const off = W + 6.5 + azar() * 4;
      const ex = c.x + l.x * off + (azar() - 0.5) * 1.5, ez = c.z + l.z * off + (azar() - 0.5) * 1.5;
      e.position.set(ex, alturaEn(ex, ez), ez);
      e.rotation.y = Math.atan2(CAM_REF.x - ex, CAM_REF.z - ez);
      e.castShadow = true; scene.add(e);
    }
  }
}

// ---------- Auto de rally rojo #2 "Classic" (genérico, sin marcas reales) ----------
function decalLateral(espejo) {
  // Lienzo = costado de 4,3 m x 0,6 m (de y=0,3 a y=0,9). Delantera a la derecha (o a la izquierda si espejo).
  const [c, x] = lienzo(1024, 256);
  const X = (m) => { const px = ((m + 2.15) / 4.3) * 1024; return espejo ? 1024 - px : px; };
  const Y = (m) => ((0.9 - m) / 0.6) * 256;
  // Franjas blanca y negra que suben hacia la trompa.
  x.fillStyle = '#f4f4f0'; x.beginPath(); x.moveTo(X(-2.15), Y(0.5)); x.lineTo(X(2.15), Y(0.58)); x.lineTo(X(2.15), Y(0.51)); x.lineTo(X(-2.15), Y(0.43)); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.moveTo(X(-2.15), Y(0.415)); x.lineTo(X(2.15), Y(0.495)); x.lineTo(X(2.15), Y(0.47)); x.lineTo(X(-2.15), Y(0.39)); x.fill();
  // Número 2 en la puerta trasera.
  const nx = X(-0.45), ny = Y(0.69);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(nx, ny, 50, 0, Math.PI * 2); x.fill();
  x.lineWidth = 7; x.strokeStyle = '#111'; x.stroke();
  x.fillStyle = '#111'; x.font = 'bold 82px Arial Black, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('2', nx, ny + 5);
  // Rotulación "Classic" en la puerta delantera.
  x.fillStyle = '#fff'; x.font = 'italic bold 52px Georgia, serif';
  x.fillText('Classic', X(0.42), Y(0.36));
  // Recortar los pasos de rueda.
  x.globalCompositeOperation = 'destination-out';
  for (const wx of [-1.32, 1.35]) { x.beginPath(); x.ellipse(X(wx), Y(0.36), (0.47 / 4.3) * 1024, (0.47 / 0.6) * 256, 0, 0, Math.PI * 2); x.fill(); }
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
  // Bajos con pasos de rueda recortados (las ruedas quedan a la vista).
  perfil.moveTo(-2.22, 0.3); perfil.lineTo(-1.76, 0.3);
  perfil.absarc(-1.32, 0.36, 0.44, Math.PI, 0, true);
  perfil.lineTo(0.91, 0.3);
  perfil.absarc(1.35, 0.36, 0.44, Math.PI, 0, true);
  perfil.lineTo(2.2, 0.3); perfil.lineTo(2.25, 0.55); perfil.lineTo(2.1, 0.78);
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
    const d = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.6), new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: 0.3, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
    d.position.set(0.02, 0.6, s * (A / 2 + 0.002)); d.rotation.y = s > 0 ? 0 : Math.PI; carroceria.add(d);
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
  const bajo = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, A - 0.2), negro); bajo.position.set(-0.2, 0.33, 0); carroceria.add(bajo);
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
  for (const [x, z, w, h, k] of [[-4.5, -1.5, 3.0, 1.5, 0], [-6.0, 1.0, 2.5, 1.2, 1], [3.0, 7.5, 2.5, 1.3, 2], [-3.5, 8.0, 3.0, 1.4, 0]]) {
    const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - 0.25, 0);
    const m = new THREE.Mesh(g, mats[k]);
    m.position.set(x, alturaEn(x, z) - 0.1, z);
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
const vista = document.getElementById('vista');
vista.width = ANCHO; vista.height = ALTO;
const vx = vista.getContext('2d');
const eje = new THREE.Vector3();
function colocar(t) {
  const a = estadoAuto(t);
  auto.visible = sombraContacto.visible = a.visible;
  if (a.visible) {
    auto.position.copy(a.pos);
    auto.rotation.set(0, 0, 0);
    auto.rotation.order = 'YXZ';
    auto.rotation.y = a.yaw - Math.PI / 2 + a.derrape; // el modelo mira a +x
    carroceria.rotation.set(a.roll, 0, a.pitch * 0.6);
    carroceria.position.y = 0.07 + Math.sin(t * 31) * 0.008 * Math.min(1, a.rapidez / 30);
    auto.rotation.z = a.pitch * 0.4;
    for (const r of ruedas) r.children[0].rotation.z = r.children[1].rotation.z = -a.metros / 0.34;
    sombraContacto.position.set(a.pos.x, a.pos.y + 0.08, a.pos.z);
    sombraContacto.rotation.z = a.yaw - Math.PI / 2 + a.derrape;
  }
  actualizarPolvo(t);

  const c = estadoCamara(t);
  camara.position.copy(c.pos);
  camara.fov = c.fov; camara.updateProjectionMatrix();
  camara.lookAt(c.mira);
  camara.rotateY(-c.desvio[0] * 0.08);
  camara.rotateX(c.desvio[1] * 0.06);
  camara.rotateX(c.temblor[0] * 0.006);
  camara.rotateY(c.temblor[1] * 0.006);
  camara.rotateZ(c.temblor[2] * 0.004);
  eje.set(c.temblor[1], c.temblor[0], 0).multiplyScalar(0.03);
  camara.position.add(eje);
}

// Subfotogramas: más donde la cámara barre rápido o el auto pasa cerca (obturador 180°).
function subfotogramas(t) {
  if (t >= 12.15) return 1;
  if (t > 6.0 && t < 8.9) return 4;
  if (t > 5.0 && t < 9.8) return 3;
  return 1;
}
function fotograma(t) {
  const k = subfotogramas(t);
  const obturador = 1 / 120;
  vx.globalAlpha = 1;
  for (let i = 0; i < k; i++) {
    const ti = k === 1 ? t : t - obturador / 2 + (obturador * i) / (k - 1);
    colocar(ti);
    renderer.render(scene, camara);
    vx.globalAlpha = 1 / (i + 1);
    vx.drawImage(lienzoGL, 0, 0);
  }
  vx.globalAlpha = 1;
  posproceso(t);
}

window.__listo = true;
window.__fotograma = (t) => { fotograma(t); return true; };
window.__duracion = DURACION;
