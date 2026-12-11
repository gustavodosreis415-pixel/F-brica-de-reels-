// Brasil vs Argentina en 3D low poly.
// Los modelos salen de Sculta (modelos/*.sculta -> glb/*.glb); aquí solo se animan.
// window.renderAt(t) dibuja el cuadro del segundo t (determinista: sirve para renderizar cuadro a cuadro).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import palabras from '../palabras.json';

const W = 1080, H = 1920, DUR = 61.776;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .3;
const camera = new THREE.PerspectiveCamera(40, W / H, 0.5, 600);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, W, H);
gtao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: 12 });
gtao.blendIntensity = .9;
composer.addPass(gtao);
composer.addPass(new OutputPass());

// ---------- utilidades ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const eOut = k => 1 - Math.pow(1 - k, 3);
const eInOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const eBack = k => { const c = 1.9; return k <= 0 ? 0 : k >= 1 ? 1 : 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const pop = (t, t0, d = .4) => eBack(seg(t, t0, t0 + d));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lerpV = (a, b, k) => a.clone().lerp(b, k);

// ---------- cielo, luces, mar ----------
function gradiente(top, bottom) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
const cieloMapa = gradiente('#0b1a44', '#1d4f9a');
const cieloDia = gradiente('#5fa8e8', '#cfe6f7');
const cieloTarde = gradiente('#1b2a5e', '#f0a25a');

const hemi = new THREE.HemisphereLight(0xdfeeff, 0x3b4a3a, 1.0);
scene.add(hemi);
const sol = new THREE.DirectionalLight(0xfff2dd, 2.6);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
sol.shadow.radius = 3;
Object.assign(sol.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 250 });
sol.shadow.bias = -0.0004;
sol.shadow.normalBias = 0.03;
scene.add(sol, sol.target);
function luz(x, y, z, tx = 0, ty = 0, tz = 0, half = 60) {
  sol.position.set(x, y, z); sol.target.position.set(tx, ty, tz);
  const c = sol.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix();
}

const marGeo = new THREE.PlaneGeometry(260, 260, 160, 160);
marGeo.rotateX(-Math.PI / 2);
const marBase = marGeo.attributes.position.array.slice();
const mar = new THREE.Mesh(marGeo, new THREE.MeshPhysicalMaterial({ color: 0x1d5fb0, roughness: .28, metalness: 0, clearcoat: .6, clearcoatRoughness: .25 }));
mar.position.set(0, -0.35, 4);
mar.receiveShadow = true;
scene.add(mar);
function olas(t) {
  const p = marGeo.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) {
    const x = marBase[i], z = marBase[i + 2];
    p[i + 1] = Math.sin(x * .35 + t * 1.3) * .16 + Math.cos(z * .3 - t * 1.1) * .16 + Math.sin((x + z) * .9 + t * 2.1) * .05;
  }
  marGeo.attributes.position.needsUpdate = true;
  marGeo.computeVertexNormals();
}

// ---------- carga de los modelos de Sculta ----------
const loader = new GLTFLoader();
const cargar = n => new Promise((ok, mal) => loader.load(`glb/${n}.glb`, g => ok(g.scene), undefined, mal));
function preparar(root) {
  root.traverse(o => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { m.needsUpdate = true; });
    }
  });
  return root;
}
function tintar(root, nombre, color) {
  root.traverse(o => {
    if (o.isMesh && o.material.name === nombre) { o.material = o.material.clone(); o.material.color.set(color); }
  });
}
const M = {};

// grupos por escena
const G = {};
function grupo(n) { const g = new THREE.Group(); g.name = n; scene.add(g); G[n] = g; return g; }

let mapa, brasilN = [], argentinaN = [], arboles, andes, fantasmas = [], torreB = [], torreA = [];
let caja, pelota, equis, sp = {}, ba = {}, bal1, bal2, estadio, copasB = [], copasA = [], cajaFinal;

function balanza(izq, der) {
  const g = new THREE.Group();
  const b = M.balanza.clone(true);
  const base = b.getObjectByName('base'), viga = b.getObjectByName('viga');
  const plato = b.getObjectByName('plato'), cuerdas = b.getObjectByName('cuerdas');
  g.add(base);
  const piv = new THREE.Group(); piv.position.set(0, 6.5, 0); g.add(piv);
  viga.position.set(0, 0, 0); piv.add(viga);
  const pans = [-4.7, 4.7].map((x, i) => {
    const p = new THREE.Group();
    const pl = plato.clone(true), cu = cuerdas.clone(true);
    p.add(pl, cu);
    const carga = i ? der : izq; if (carga) { carga.position.y = -2.62; p.add(carga); }
    g.add(p); return p;
  });
  g.userData = { piv, pans };
  return g;
}
function inclinar(bal, ang) {
  const { piv, pans } = bal.userData;
  piv.rotation.z = ang;
  [-4.7, 4.7].forEach((x, i) => {
    pans[i].position.set(x * Math.cos(ang), 6.5 + x * Math.sin(ang), 0);
  });
}
function pilaMonedas(n, r = 1, th = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = M.moneda.clone(true); m.scale.set(r, th, r);
    m.position.y = (0.1 + i * 0.2) * th; m.rotation.y = i * 0.7;
    m.position.x = Math.sin(i * 12.9898) * .05 * r; m.position.z = Math.cos(i * 78.233) * .05 * r; g.add(m);
  }
  g.userData.n = n; g.userData.th = th;
  return g;
}
// muestra k monedas (con caída de la última)
function crecerPila(g, t, t0, t1) {
  const n = g.userData.n, th = g.userData.th, kids = g.children;
  const k = seg(t, t0, t1) * n;
  kids.forEach((m, i) => {
    const f = clamp(k - i);
    m.visible = f > 0;
    m.position.y = (0.1 + i * 0.2) * th + (1 - eOut(f)) * 4 * th;
  });
}

async function init() {
  await document.fonts.load('900 40px M'); await document.fonts.load('800 40px M');
  const nombres = ['mapa', 'caja', 'pelota', 'equis', 'moneda', 'balanza', 'persona', 'saopaulo', 'buenosaires', 'estadio', 'copa'];
  const r = await Promise.all(nombres.map(cargar));
  nombres.forEach((n, i) => M[n] = preparar(r[i]));

  // MAPA
  mapa = grupo('mapa'); mapa.add(M.mapa);
  M.mapa.traverse(o => {
    if (!o.isMesh && !o.isGroup && !o.isObject3D) return;
    if (/^brasil/.test(o.name)) brasilN.push(o);
    if (/^argentina/.test(o.name)) argentinaN.push(o);
  });
  arboles = M.mapa.getObjectByName('arboles'); andes = M.mapa.getObjectByName('andes');
  // copias "fantasma" de Argentina para el ×3
  for (let i = 0; i < 2; i++) {
    const f = new THREE.Group();
    argentinaN.forEach(n => {
      const c = n.clone(true);
      c.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(0x8fd0ff); o.material.transparent = true; o.material.opacity = .9; o.material.emissive = new THREE.Color(0x1a4a80); } });
      f.add(c);
    });
    mapa.add(f); fantasmas.push(f);
  }
  // torres de monedas en el mapa
  const tB = pilaMonedas(36, 2.0, 2.6), tA = pilaMonedas(11, 2.0, 2.6);
  tB.position.set(6.0, 1, -8.5); tA.position.set(-6.6, 1, 16);
  mapa.add(tB, tA); torreB = tB; torreA = tA;

  // CAJA ? + PELOTA con X (sobre el mapa)
  caja = M.caja; scene.add(caja);
  pelota = M.pelota; scene.add(pelota);
  equis = M.equis; scene.add(equis);

  // SÃO PAULO: gente
  const gsp = grupo('saopaulo'); gsp.add(M.saopaulo);
  sp.verdes = []; sp.azules = [];
  const pv = M.persona.clone(true); tintar(pv, 'camisa', 0x23b14d);
  const pa = M.persona.clone(true); tintar(pa, 'camisa', 0x3d9df0);
  for (let i = 0; i < 21; i++) {
    const p = pv.clone(true), row = Math.floor(i / 7), col = i % 7;
    p.position.set(-4.2 + (col - 3) * .82 + (row % 2) * .2, .4, 2 + (row - 1) * .95);
    p.rotation.y = (Math.sin(i * 7.3) * .25);
    gsp.add(p); sp.verdes.push(p);
  }
  for (let i = 0; i < 5; i++) {
    const p = pa.clone(true);
    const pos = [[-0.8, 1.4], [0.8, 1.4], [0, 2.3], [-0.9, 2.9], [0.9, 2.9]][i];
    p.position.set(4.2 + pos[0], .4, -0.2 + pos[1]);
    p.rotation.y = Math.sin(i * 3.1) * .25;
    gsp.add(p); sp.azules.push(p);
  }

  // BALANZA 1: dinero con ?
  const gb1 = grupo('balanza1');
  const pi = pilaMonedas(5, 1.1), pd = pilaMonedas(5, 1.1);
  bal1 = balanza(pi, pd); gb1.add(bal1);
  const cajaB = M.caja.clone(true); cajaB.scale.setScalar(.9); cajaB.position.set(0, 9.2, 0); gb1.add(cajaB); G.balanza1.userData.caja = cajaB;
  const piso1 = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, .4, 12), new THREE.MeshStandardMaterial({ color: 0x23355f, flatShading: true }));
  piso1.position.y = -.2; piso1.receiveShadow = true; gb1.add(piso1);

  // BALANZA 2: Brasil grande vs monedas por habitante
  const gb2 = grupo('balanza2');
  const miniBR = new THREE.Group();
  brasilN.forEach(n => miniBR.add(n.clone(true)));
  const bb = new THREE.Box3().setFromObject(miniBR); const cbr = bb.getCenter(new THREE.Vector3());
  miniBR.children.forEach(c => c.position.sub(v3(cbr.x, 0, cbr.z)));
  const miniW = new THREE.Group(); miniW.add(miniBR); miniBR.scale.set(.16, .9, .16);
  const pilaA = pilaMonedas(9, 1.0);
  bal2 = balanza(miniW, pilaA); gb2.add(bal2);
  const piso2 = piso1.clone(); gb2.add(piso2);
  G.balanza2.userData.pila = pilaA;

  // BUENOS AIRES: renta por persona
  const gba = grupo('buenosaires'); gba.add(M.buenosaires);
  ba.arg = pa.clone(true); ba.arg.position.set(-1.25, 0, 9); ba.arg.scale.setScalar(1.25);
  ba.bra = pv.clone(true); ba.bra.position.set(1.25, 0, 9); ba.bra.scale.setScalar(1.25);
  ba.pilaA = pilaMonedas(15, .7, 1.2); ba.pilaA.position.set(-2.6, 0, 5.2);
  ba.pilaB = pilaMonedas(11, .7, 1.2); ba.pilaB.position.set(2.6, 0, 5.2);
  gba.add(ba.arg, ba.bra, ba.pilaA, ba.pilaB);
  ba.autos = M.buenosaires.getObjectByName('autos');
  const ciudadSP = M.saopaulo.getObjectByName('ciudad'); if (ciudadSP) ciudadSP.position.z = -22;
  M.buenosaires.updateMatrixWorld(true);
  const wp = new THREE.Vector3();
  if (ba.autos) ba.autos.traverse(o => { if (o.isMesh) { o.getWorldPosition(wp); if (wp.z > 2) o.visible = false; } });

  // ESTADIO + copas
  const ge = grupo('estadio'); ge.add(M.estadio);
  for (let i = 0; i < 5; i++) { const c = M.copa.clone(true); c.scale.setScalar(2.1); c.position.set(-15.5 + i * 2.6, 3.0, 1); ge.add(c); copasB.push(c); }
  for (let i = 0; i < 3; i++) {
    const c = M.copa.clone(true); c.scale.setScalar(2.1); c.position.set(6.0 + i * 2.6, 3.0, 1);
    if (i === 2) c.traverse(o => { if (o.isMesh && o.material.name === 'oro') { o.material = o.material.clone(); } });
    ge.add(c); copasA.push(c);
  }
}

// ---------- línea de tiempo ----------
const E = [
  ['apertura', 0, 6.22], ['caja', 6.22, 11.14], ['tamano', 11.14, 18.24], ['gente', 18.24, 22.4],
  ['dinero', 22.4, 26.5], ['economia', 26.5, 34.1], ['numero', 34.1, 38.9], ['renta', 38.9, 47.62],
  ['rica', 47.62, 51.96], ['futbol', 51.96, 58.04], ['final', 58.04, DUR + 1],
];
const MARCADOR = [[0, 0, 0], [13.02, 1, 0], [19.4, 2, 0], [28.04, 3, 0], [41.84, 3, 1], [53.78, 4, 1], [57.28, 4, 2]];

function alturas(t, hb, ha, hr = .6) {
  brasilN.forEach(n => n.scale.y = Math.max(.05, hb));
  argentinaN.forEach(n => n.scale.y = Math.max(.05, ha));
  M.mapa.children.forEach(n => { if (/^resto/.test(n.name)) n.scale.y = hr; });
  if (arboles) { arboles.position.y = hb - 1; arboles.visible = hb > .3; }
  if (andes) { andes.position.y = ha - 1; andes.visible = ha > .3; }
}

function mostrar(...nombres) {
  for (const k in G) G[k].visible = nombres.includes(k);
  mar.visible = nombres.includes('mapa');
  caja.visible = pelota.visible = equis.visible = false;
  fantasmas.forEach(f => f.visible = false);
  torreB.visible = torreA.visible = false;
}

function camara(pos, look, fov = 40) {
  camera.position.copy(pos); camera.fov = fov; camera.lookAt(look); camera.updateProjectionMatrix();
}

// ---------- HUD ----------
const $ = id => document.getElementById(id);
const hud = { score: $('sc'), titulo: $('titulo'), big: $('big'), chip: $('chip'), bars: $('bars'), cap: $('cap'), labels: $('labels'), flash: $('flash') };
function setPop(el, html, k, extra = '') {
  if (!html || k <= 0) { el.style.display = 'none'; return; }
  el.style.display = '';
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
  el.style.transform = `translateX(-50%) scale(${k})` + extra;
}
function barras(t, lista) {
  if (!lista) { hud.bars.style.display = 'none'; return; }
  hud.bars.style.display = '';
  let h = '';
  for (const b of lista) {
    const k = eOut(seg(t, b.t, b.t + .7));
    const vis = t >= b.t - .05;
    h += `<div class="bar" style="opacity:${vis ? 1 : 0}"><div class="top"><span style="color:${b.c}">${b.n}</span><span>${b.v}</span></div>
      <div class="track"><div class="fill" style="width:${(b.f * k * 100).toFixed(2)}%;background:${b.c}"></div></div></div>`;
  }
  hud.bars.innerHTML = h;
}
function etiquetas(lista) {
  let h = '';
  for (const l of lista || []) {
    if (l.k <= 0) continue;
    const p = l.p.clone().project(camera);
    if (p.z > 1) continue;
    const x = (p.x * .5 + .5) * W, y = (-p.y * .5 + .5) * H;
    h += `<div class="lbl ${l.c}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;transform:translate(-50%,-50%) scale(${l.k.toFixed(3)})">${l.txt}</div>`;
  }
  hud.labels.innerHTML = h;
}
// subtítulos: grupos de hasta 4 palabras, cortados en la puntuación
const grupos = [];
{
  let g = [];
  palabras.forEach((w, i) => {
    g.push(w);
    const fin = /[.,!?…]$/.test(w.w) && !/^\d+[.,]\d+$/.test(w.w) || g.length >= 4;
    if (fin || i === palabras.length - 1) { grupos.push(g); g = []; }
  });
}
const RESALTE = /^(quase|ninguém|não|futebol|tamanho|8,5|três|213|46|dinheiro|vira|monstro|2,28|triplo|número|adivinha|renda|14\.900|10\.700|maior|rica|cinco|três|última|Argentina|Brasil|você|aí)/i;
function subtitulos(t) {
  let gi = -1;
  for (let i = 0; i < grupos.length; i++) if (t >= grupos[i][0].s - .05) gi = i;
  if (gi < 0) { hud.cap.innerHTML = ''; return; }
  const g = grupos[gi];
  const fin = gi + 1 < grupos.length ? grupos[gi + 1][0].s - .05 : DUR;
  if (t > Math.max(fin, g[g.length - 1].e + .5)) { hud.cap.innerHTML = ''; return; }
  hud.cap.innerHTML = g.map(w => {
    const on = t >= w.s && t < w.e + .08;
    const col = on ? ' class="on"' : (RESALTE.test(w.w.replace(/[.,!?]/g, '')) ? ' style="color:#ffd60a"' : '');
    return `<span${col}>${w.w}</span>`;
  }).join(' ');
}

// ---------- cuadro ----------
window.renderAt = function (t) {
  const e = E.find(x => t >= x[1] && t < x[2]) || E[E.length - 1];
  const [nom, a, b] = e;
  const lt = t - a;
  const punch = .84 + .16 * eOut(seg(lt, 0, .35));
  let titulo = null, tk = 0, big = null, bk = 0, chip = null, ck = 0, chipTop = 640, chipCls = 'red', bars = null, labels = [];
  scene.fog = null;
  olas(t);

  if (nom === 'apertura' || nom === 'final') {
    mostrar('mapa');
    scene.background = cieloMapa;
    luz(30, 60, 30, 0, 0, 4);
    const ini = nom === 'apertura';
    const hb = ini ? lerp(.15, 2.4, eBack(seg(t, .1, .9))) : 2.4;
    const ha = ini ? lerp(.15, 2.4, eBack(seg(t, .45, 1.25))) : 2.4;
    alturas(t, hb, ha);
    const k = ini ? eInOut(seg(t, 0, 6.2)) : 1 - eInOut(seg(t, 58.04, DUR));
    const pos = lerpV(v3(4, 78, 58), v3(-2, 100, 70), k);
    camara(pos, v3(-1, 0, 2), 40 * punch);
    if (ini) {
      big = '<span style="color:#3ddc68;font-size:118px">BRASIL</span><br><span style="font-size:80px">vs</span><br><span style="color:#6cc4ff;font-size:118px">ARGENTINA</span>';
      bk = pop(t, 0, .45);
      chip = 'QUEM GANHA?'; ck = pop(t, 1.0); chipTop = 720;
      labels = [
        { txt: 'BRASIL', c: 'g', p: v3(6, hb + 1, -8), k: pop(t, .5) },
        { txt: 'ARGENTINA', c: 'a', p: v3(-6.5, ha + 1, 17), k: pop(t, .8) },
      ];
    } else {
      big = '<span style="font-size:104px">QUEM GANHA</span><br><span style="color:#ffd60a;font-size:104px">PRA VOCÊ?</span>';
      bk = pop(t, 58.04, .45);
      chip = 'COMENTA AÍ'; ck = pop(t, 60.4); chipTop = 1340;
      labels = [
        { txt: 'BRASIL', c: 'g', p: v3(6, 3.4, -8), k: pop(t, 59.1) },
        { txt: 'ARGENTINA', c: 'a', p: v3(-6.5, 3.4, 17), k: pop(t, 59.98) },
      ];
    }
  }

  else if (nom === 'caja') {
    mostrar('mapa'); scene.background = cieloMapa; luz(30, 60, 30, 0, 0, 4);
    alturas(t, 2.4, 2.4);
    const k = eInOut(seg(lt, 0, 4.9));
    const pos = lerpV(v3(0, 40, 44), v3(2, 34, 36), k);
    const look = v3(0, 6, 6);
    camara(pos, look, 40 * punch);
    // caja "?" flotando delante de la cámara
    caja.visible = true;
    const fw = look.clone().sub(pos).normalize();
    const cpos = pos.clone().add(fw.clone().multiplyScalar(26));
    caja.position.copy(cpos).add(v3(0, 1.2 + Math.sin(t * 2.2) * .35, 0));
    const ks = pop(t, 6.3, .5);
    caja.scale.setScalar(2.6 * ks);
    caja.rotation.set(-.15, Math.sin(t * 1.4) * .5 + t * .6, 0);
    caja.lookAt && null;
    // pelota tachada abajo a la derecha, aparece cuando dice "futebol"
    const kp = pop(t, 9.9, .45);
    pelota.visible = equis.visible = kp > 0;
    const ppos = cpos.clone().add(v3(3.0, -5.6, 2));
    pelota.position.copy(ppos); pelota.scale.setScalar(1.7 * kp); pelota.rotation.set(t * 1.5, t * 2, 0);
    equis.position.copy(ppos).add(fw.clone().multiplyScalar(-2.2)); equis.scale.setScalar(1.6 * pop(t, 10.3, .35));
    equis.quaternion.copy(camera.quaternion);
    titulo = 'FICA ATÉ O FINAL'; tk = pop(t, 6.25);
    chip = 'E NÃO É O FUTEBOL'; ck = pop(t, 10.1); chipTop = 1340;
  }

  else if (nom === 'tamano') {
    mostrar('mapa'); scene.background = cieloMapa; luz(40, 60, 30, 0, 0, 4);
    const kb = eOut(seg(t, 13.6, 14.9)), ka = eOut(seg(t, 13.9, 14.9));
    const hb = lerp(1.2, 1.2 + 8.5 * 1.25, kb), ha = lerp(1.2, 2.78 * 1.25 + .6, ka);
    alturas(t, hb, ha);
    const ang = lerp(-.35, .15, eInOut(seg(lt, 0, 7.1)));
    const R = 92;
    const pos = v3(Math.sin(ang) * R * .6 + 4, lerp(56, 44, eInOut(seg(lt, 0, 3))), Math.cos(ang) * R + 6);
    camara(pos, v3(-1, 4, 0), 40 * punch);
    // ×3: dos copias de Argentina se apilan encima
    fantasmas.forEach((f, i) => {
      const t0 = 16.58 + i * .32, k = eOut(seg(t, t0, t0 + .45));
      f.visible = k > 0;
      f.children.forEach(c => c.scale.y = 2.78 * 1.25 * .98);
      f.position.y = ha + i * 2.78 * 1.25 + (1 - k) * 18;
    });
    titulo = t >= 16.58 ? 'TAMANHO · ×3' : 'TAMANHO'; tk = t >= 16.58 ? pop(t, 16.58, .35) : pop(t, 11.2);
    bars = [
      { n: 'BRASIL', v: '8,5 M km²', f: 1, c: '#2fd162', t: 13.68 },
      { n: 'ARGENTINA', v: '2,78 M km²', f: 2.78 / 8.5, c: '#5fb8ff', t: 14.1 },
    ];
    labels = [
      { txt: 'BRASIL', c: 'g', p: v3(6, hb + 1.2, -8), k: pop(t, 11.3) },
      { txt: 'ARGENTINA', c: 'a', p: v3(-6.5, ha + 1.2 + (t > 16.9 ? 2 * 2.78 * 1.25 : 0), 17), k: pop(t, 11.5) },
    ];
  }

  else if (nom === 'gente') {
    mostrar('saopaulo'); scene.background = cieloDia; scene.fog = new THREE.Fog(0xcfe6f7, 90, 320);
    luz(25, 50, 30, 0, 0, 0, 40);
    const k = eInOut(seg(lt, 0, 4.2));
    camara(lerpV(v3(-1, 6.5, 31), v3(1, 5.5, 27), k), v3(0, 1.8, -2), 42 * punch);
    sp.verdes.forEach((p, i) => { const s = pop(t, 19.35 + i * .03, .35); p.visible = s > 0; p.scale.setScalar(s); });
    sp.azules.forEach((p, i) => { const s = pop(t, 20.95 + i * .05, .35); p.visible = s > 0; p.scale.setScalar(s); });
    titulo = 'GENTE'; tk = pop(t, 18.3);
    bars = [
      { n: 'BRASIL', v: '213 M', f: 1, c: '#2fd162', t: 19.4 },
      { n: 'ARGENTINA', v: '46 M', f: 46 / 213, c: '#5fb8ff', t: 21.0 },
    ];
    labels = [{ txt: 'SÃO PAULO', c: 'n', p: v3(-14, 3, -10), k: pop(t, 18.6) }];
  }

  else if (nom === 'dinero') {
    mostrar('balanza1'); scene.background = cieloTarde;
    luz(15, 30, 25, 0, 4, 0, 20);
    const k = eInOut(seg(lt, 0, 4.1));
    camara(lerpV(v3(0, 8, 31), v3(0, 7, 27), k), v3(0, 4.6, 0), 42 * punch);
    let ang = Math.sin(t * 3) * .05 * (1 - seg(t, 25.2, 25.5));
    ang += lerp(0, -.22, eBack(seg(t, 25.5, 26.1)));
    inclinar(bal1, ang);
    const cb = G.balanza1.userData.caja;
    cb.rotation.y = t * 1.2; cb.position.y = 8.6 + Math.sin(t * 2) * .2; cb.scale.setScalar(.9 * pop(t, 22.5, .5));
    titulo = 'E O DINHEIRO?'; tk = pop(t, 22.45);
    chip = 'A HISTÓRIA VIRA...'; ck = pop(t, 25.2); chipTop = 1330; chipCls = 'navy';
    labels = [
      { txt: 'BRASIL', c: 'g', p: v3(-4.7 * Math.cos(ang), 6.5 - 4.7 * Math.sin(ang) - 3.4, 0), k: pop(t, 22.7) },
      { txt: 'ARGENTINA', c: 'a', p: v3(4.7 * Math.cos(ang), 6.5 + 4.7 * Math.sin(ang) - 3.4, 0), k: pop(t, 22.9) },
    ];
  }

  else if (nom === 'economia') {
    mostrar('mapa'); scene.background = cieloMapa; luz(30, 60, 30, 0, 0, 4);
    alturas(t, 1, 1);
    torreB.visible = torreA.visible = true;
    crecerPila(torreB, t, 28.8, 30.9);
    crecerPila(torreA, t, 31.6, 32.6);
    const k = eInOut(seg(lt, 0, 7.6));
    camara(lerpV(v3(4, 46, 84), v3(0, 40, 74), k), v3(-1.5, 8, 3), 40 * punch);
    titulo = 'ECONOMIA'; tk = pop(t, 26.55);
    bars = [
      { n: 'BRASIL', v: 'US$ 2,28 tri', f: 1, c: '#2fd162', t: 28.82 },
      { n: 'ARGENTINA', v: 'US$ 683 bi', f: .683 / 2.28, c: '#5fb8ff', t: 31.8 },
    ];
    chip = 'MAIS QUE O TRIPLO'; ck = pop(t, 32.38); chipTop = 1340; chipCls = 'gold';
  }

  else if (nom === 'numero') {
    mostrar('mapa'); scene.background = cieloMapa; luz(30, 60, 30, 0, 0, 4);
    alturas(t, 1, 1);
    const pos = v3(Math.sin(t * .15) * 6, 46, 48), look = v3(0, 4, 4);
    camara(pos, look, 40 * punch);
    caja.visible = true;
    const fw = look.clone().sub(pos).normalize();
    caja.position.copy(pos).add(fw.multiplyScalar(26)).add(v3(0, -.5 + Math.sin(t * 2) * .3, 0));
    caja.scale.setScalar(2.2 * pop(t, 34.15, .5) * (1 + .05 * Math.sin(t * 6)));
    caja.rotation.set(-.2, t * 1.1, 0);
    titulo = 'UM NÚMERO'; tk = pop(t, 35.4); hud.titulo.className = 'pill red';
    chip = 'VOCÊ ADIVINHA?'; ck = pop(t, 38.0); chipTop = 1330; chipCls = 'gold';
  }

  else if (nom === 'renta') {
    mostrar('buenosaires'); scene.background = cieloDia; scene.fog = new THREE.Fog(0xcfe6f7, 50, 140);
    luz(-20, 45, 30, 0, 0, 0, 45);
    const k = eInOut(seg(lt, 0, 8.7));
    camara(lerpV(v3(0, 7.5, 25), v3(0, 6.8, 22), k), v3(0, 2.4, 0), 42 * punch);
    if (ba.autos) ba.autos.children.forEach((c, i) => { c.position.y = 0; });
    crecerPila(ba.pilaA, t, 41.84, 42.7);
    crecerPila(ba.pilaB, t, 44.98, 45.7);
    titulo = 'RENDA POR PESSOA'; tk = pop(t, 38.95);
    bars = [
      { n: 'ARGENTINA', v: 'US$ 14.900', f: 1, c: '#5fb8ff', t: 41.84 },
      { n: 'BRASIL', v: 'US$ 10.700', f: 10.7 / 14.9, c: '#2fd162', t: 44.98 },
    ];
    chip = 'A ARGENTINA GANHA!'; ck = pop(t, 42.6); chipTop = 610; chipCls = 'blue';
    labels = [
      { txt: 'ARGENTINO', c: 'a', p: v3(-1.25, 2.9, 9), k: pop(t, 40.3) },
      { txt: 'BRASILEIRO', c: 'g', p: v3(1.25, 2.9, 9), k: pop(t, 46.6) },
      { txt: 'BUENOS AIRES', c: 'n', p: v3(0, 25.5, -18), k: pop(t, 39.2) },
    ];
  }

  else if (nom === 'rica') {
    mostrar('balanza2'); scene.background = cieloTarde;
    luz(15, 30, 25, 0, 4, 0, 20);
    const k = eInOut(seg(lt, 0, 4.3));
    camara(lerpV(v3(0, 8.5, 40), v3(0, 7, 36), k), v3(0, 4.2, 0), 42 * punch);
    const ang = lerp(.2, -.24, eBack(seg(t, 49.3, 50.1)));
    inclinar(bal2, ang);
    titulo = 'MAIOR ≠ MAIS RICA'; tk = pop(t, 47.7);
    chip = 'POR HABITANTE: ARGENTINA'; ck = pop(t, 49.1); chipTop = 1330; chipCls = 'blue';
    labels = [
      { txt: 'BRASIL · 8,5 M km²', c: 'g', p: v3(-4.7 * Math.cos(ang), 6.5 - 4.7 * Math.sin(ang) - 1.4, 0), k: pop(t, 47.9) },
      { txt: 'US$ 14.900', c: 'a', p: v3(4.7 * Math.cos(ang), 6.5 + 4.7 * Math.sin(ang) + .2, 0), k: pop(t, 50.4) },
    ];
  }

  else if (nom === 'futbol') {
    mostrar('estadio'); scene.background = cieloDia; scene.fog = new THREE.Fog(0xcfe6f7, 70, 170);
    luz(30, 60, 25, 0, 0, 0, 45);
    const ang = lerp(-.25, .25, eInOut(seg(lt, 0, 6.1)));
    camara(v3(Math.sin(ang) * 72 - 2, 48, Math.cos(ang) * 72), v3(-2, 2, 0), 42 * punch);
    copasB.forEach((c, i) => { const s = pop(t, 53.78 + i * .08, .4); c.visible = s > 0; c.scale.setScalar(2.1 * s); c.rotation.y = ang; });
    copasA.forEach((c, i) => {
      const s = pop(t, 54.98 + i * .1, .4); c.visible = s > 0; c.scale.setScalar(2.1 * s);
      c.rotation.y = ang;
      if (i === 2) {
        const k = eBack(seg(t, 56.3, 57.0));
        c.position.y = 3 + k * 3.2; c.scale.setScalar(2.1 * s * (1 + k * .45)); c.rotation.y = ang + k * Math.PI * 2;
        c.traverse(o => { if (o.isMesh && o.material.name === 'oro') o.material.emissive = new THREE.Color(0xffb000).multiplyScalar(k * .5); });
      }
    });
    titulo = 'FUTEBOL'; tk = pop(t, 52.3);
    labels = [
      { txt: 'BRASIL · 5 COPAS', c: 'g', p: v3(-10.3, 9.5, 1), k: pop(t, 54.2) },
      { txt: 'ARGENTINA · 3', c: 'a', p: v3(8.6, 9.5, 1), k: pop(t, 55.0) },
    ];
    chip = 'A ÚLTIMA: ARGENTINA'; ck = pop(t, 56.5); chipTop = 1330; chipCls = 'blue';
  }

  if (nom !== 'numero') hud.titulo.className = 'pill' + (nom === 'dinero' ? ' gold' : '');
  composer.render();

  // HUD
  const m = MARCADOR.filter(x => t >= x[0]).pop();
  const sc = `${m[1]} — ${m[2]}`;
  if (hud.score.textContent !== sc) hud.score.textContent = sc;
  const golpe = MARCADOR.find(x => x[0] > 0 && t >= x[0] && t < x[0] + .4);
  hud.score.style.transform = golpe ? `scale(${1 + .15 * Math.sin(seg(t, golpe[0], golpe[0] + .4) * Math.PI)})` : '';
  setPop(hud.titulo, titulo, tk);
  setPop(hud.big, big, bk);
  setPop(hud.chip, chip, ck);
  hud.chip.style.top = chipTop + 'px';
  hud.chip.className = 'pill ' + chipCls;
  hud.big.style.top = nom === 'final' ? '230px' : '250px';
  barras(t, bars);
  etiquetas(labels);
  subtitulos(t);
  hud.flash.style.opacity = (.35 * (1 - seg(lt, 0, .12))).toFixed(3);
};

window.ready = init().then(() => { window.renderAt(0); return true; });
