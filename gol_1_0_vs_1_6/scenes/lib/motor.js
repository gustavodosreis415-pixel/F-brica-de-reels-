// Motor 4 cilindros detalhado (geometria 100% Sculta: models/motor4d.glb) desenhado como
// ilustração técnica: sombreamento em faixas, contorno escuro, arestas marcadas e a face do
// corte em tom mais claro. Coordenadas do Sculta (Z para cima); o grupo raiz gira para Y-up.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const INK = 0x101a3a;
export const lineMat = new LineMaterial({ color: INK, linewidth: 2.2, worldUnits: false });

const CORES = {
  azul:     { corpo: 0x2456d6, corte: 0xa9bdf2, pistao: 0xe2372c },
  vermelho: { corpo: 0xe2372c, corte: 0xf6b3ab, pistao: 0xf39a1e },
};
const CINZA = { claro: 0xe6e8ec, medio: 0xc3c9d2, escuro: 0x8d95a2, preto: 0x3a4050 };

const CYL_X = [-0.18, -0.06, 0.06, 0.18];
const PHASE = [0, Math.PI, Math.PI, 0];      // 4 em linha: 1 e 4 juntos, 2 e 3 defasados 180°
const CR = 0.04, L = 0.15;

let grad;
function toon(color, vertexColors = false) {
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color: vertexColors ? 0xffffff : color, gradientMap: grad, vertexColors });
}

let partsP;
export function loadParts(url = 'http://local/models/motor4d.glb') {
  partsP ??= new Promise((res, rej) => new GLTFLoader().load(url, g => {
    const L = {};
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const name = (o.parent && o.parent !== g.scene && o.parent.type !== 'Scene') ? o.parent.name : o.name;
      const geo = o.geometry.clone(); for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
      geo.rotateX(Math.PI / 2); (L[name] ??= []).push(geo);
    });
    const P = {}; for (const k in L) P[k] = L[k].length > 1 ? mergeGeometries(L[k].map(x => x.index ? x.toNonIndexed() : x)) : L[k][0];
    console.log('pecas', Object.keys(P).join(','));
    res(P);
  }, undefined, rej));
  return partsP;
}

// pinta de outra cor as faces do plano de corte (normal para a frente, -Y, perto de y=0)
function sectionColored(geo, cBody, cCut) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.computeVertexNormals();
  const pos = g.attributes.position, n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const col = new Float32Array(pos.count * 3), A = new THREE.Color(cBody), C = new THREE.Color(cCut);
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    const y = (a.y + b.y + c.y) / 3;
    const k = (n.y < -0.95 && y > -0.013 && y < 0.002) ? C : A;
    for (let j = 0; j < 3; j++) { col[(i + j) * 3] = k.r; col[(i + j) * 3 + 1] = k.g; col[(i + j) * 3 + 2] = k.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const edgeCache = {};
function edges(key, geo, angle = 28) {
  if (!edgeCache[key]) { const eg = new THREE.EdgesGeometry(geo, angle); if (!eg.attributes.position) console.log('sem arestas', key, Object.keys(geo.attributes)); edgeCache[key] = new LineSegmentsGeometry().fromEdgesGeometry(eg); }
  return new LineSegments2(edgeCache[key], lineMat);
}

export async function buildEngine(variante = 'azul') {
  const P = await loadParts(), K = CORES[variante];
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2;
  const mk = (name, color, opts = {}) => {
    let geo = P[name], mat;
    if (opts.cut) { geo = sectionColored(geo, color, opts.cut); mat = toon(0, true); } else mat = toon(color);
    const m = new THREE.Mesh(geo, mat);
    if (opts.edges !== false) m.add(edges(name, P[name], opts.angle));
    if (opts.pos) m.position.set(...opts.pos);
    root.add(m); return m;
  };
  mk('block', K.corpo, { cut: K.corte });
  mk('pan', K.corpo); mk('frontplate', K.corpo);
  mk('bolts', CINZA.medio, { edges: false });
  mk('liners', CINZA.claro, { cut: 0xf4f5f7 });
  mk('head', CINZA.claro, { cut: 0xb8bfca });
  mk('camcarrier', CINZA.claro, { cut: 0xcdd2da });
  mk('caps', CINZA.medio);
  mk('valvestem', CINZA.escuro, { angle: 40 });
  mk('springs', 0x56607a, { edges: false });
  mk('retainers', CINZA.medio, { edges: false });
  const cam = mk('cam', CINZA.medio, { pos: [0, -0.01, 0.425], angle: 40 });
  const camgear = mk('camgear', CINZA.medio, { pos: [-0.335, 0, 0.425], angle: 40 });
  const crankgear = mk('crankgear', CINZA.medio, { pos: [-0.335, 0, 0], angle: 40 });
  mk('belt', CINZA.preto, { edges: false });
  mk('tensioner', CINZA.claro, { pos: [-0.335, -0.06, 0.2] });
  const pulley = mk('pulley', CINZA.escuro, { pos: [-0.368, 0, 0] });
  const fly = mk('flywheel', CINZA.medio, { pos: [0.31, 0, 0], angle: 40 });
  const crank = mk('crank', CINZA.medio, { angle: 35 });
  const pistons = CYL_X.map(() => mk('piston', K.pistao));
  const rods = CYL_X.map(() => mk('rod', CINZA.escuro));

  function setAngle(phi) {
    for (const o of [crank, crankgear, pulley, fly]) o.rotation.x = phi;
    cam.rotation.x = phi / 2; camgear.rotation.x = phi / 2;
    CYL_X.forEach((x, i) => {
      const c = Math.cos(PHASE[i]);
      const y = -CR * c * Math.sin(phi), z = CR * c * Math.cos(phi);
      const zp = z + Math.sqrt(L * L - y * y);
      pistons[i].position.set(x, 0, zp);
      rods[i].position.set(x, 0, zp);
      rods[i].rotation.x = Math.asin(y / L);
    });
  }
  setAngle(0.35);
  return { root, setAngle, pistons, rods, crank, cam, fly, camgear, pulley, belt: null };
}

export function camera(aspect, halfH = 0.36, target = [0, 0.15, 0]) {
  const cam = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 0.01, 20);
  cam.position.set(target[0] - 1.25, target[1] + 1.3, target[2] + 2.0);
  cam.lookAt(...target);
  return cam;
}

export function lights(scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 1.05));
  const d = new THREE.DirectionalLight(0xffffff, 2.0); d.position.set(-2.2, 2.8, 1.8); scene.add(d);
}

// sombra de contato suave (disco transparente embaixo do motor)
export function shadow(scene, y = -0.195, sx = 0.5, sz = 0.22) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(16,26,58,0.22)'); gr.addColorStop(1, 'rgba(16,26,58,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * sx, 2 * sz), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(0.03, y, 0.0); scene.add(m); return m;
}

export function projectLocal(obj, local, cam, w, h) {
  const v = new THREE.Vector3(...local); obj.localToWorld(v); v.project(cam);
  return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h];
}
