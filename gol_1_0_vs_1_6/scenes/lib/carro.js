// Hatch Gol G3 (geometria 100% Sculta: models/carro.glb) no mesmo estilo de ilustração do motor.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { lineMat } from './motor.js';

const PINTURA = { azul: 0x2456d6, vermelho: 0xe2372c };
const AX = 1.235, TY = 0.72, WR = 0.29;

let grad;
function toon(color) {
  if (!grad) {
    grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color, gradientMap: grad });
}

let pp;
function load() {
  pp ??= new Promise((res, rej) => new GLTFLoader().load('http://local/models/carro.glb', g => {
    const L = {};
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      const name = (o.parent && o.parent !== g.scene && o.parent.type !== 'Scene') ? o.parent.name : o.name;
      const geo = o.geometry.clone(); for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
      geo.rotateX(Math.PI / 2); (L[name] ??= []).push(geo);
    });
    const P = {}; for (const k in L) P[k] = L[k].length > 1 ? mergeGeometries(L[k].map(x => x.index ? x.toNonIndexed() : x)) : L[k][0];
    res(P);
  }, undefined, rej));
  return pp;
}
const ec = {};
const edges = (k, geo, a = 30) => new LineSegments2(ec[k] ??= new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, a)), lineMat);

export async function buildCar(cor = 'azul') {
  const P = await load();
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2;
  const mk = (n, c, a, parent = root) => { const mt = toon(c); if (/_\d|_l|_pb|_tr|light/.test(n)) Object.assign(mt, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); const m = new THREE.Mesh(P[n], mt); m.add(edges(n, P[n], a)); parent.add(m); return m; };
  mk('body', PINTURA[cor], 25);
  for (const k of Object.keys(P)) if (k.startsWith('glass_')) mk(k, 0x3d4a63, 25);
  mk('trim', 0x262a33, 30);
  for (const k of Object.keys(P)) if (k.startsWith('trim_')) mk(k, 0x262a33, 30);
  mk('lights', 0xf1f3f7, 30);
  for (const k of Object.keys(P)) if (k.startsWith('lights_')) mk(k, 0xf1f3f7, 30);
  mk('taillights', 0xd9261c, 30);
  const wheels = [];
  for (const [x, y] of [[AX, -TY], [AX, TY], [-AX, -TY], [-AX, TY]]) {
    const g = new THREE.Group(); g.position.set(x, y, WR); root.add(g);
    mk('tire', 0x2a2e38, 40, g);
    const r = mk('rim', 0xd5d9df, 40, g); if (y > 0) r.rotation.z = Math.PI; // aro virado para fora
    wheels.push(g);
  }
  const spin = a => wheels.forEach(w => w.rotation.y = a);
  return { root, wheels, spin };
}

// sombra de contato embaixo do carro
export function carShadow(scene) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 64, 8, 128, 64, 128);
  g.addColorStop(0, 'rgba(16,26,58,0.28)'); g.addColorStop(1, 'rgba(16,26,58,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; scene.add(m); return m;
}

// vistas: '34' = três-quartos de frente (frente para a direita); 'lado' = perfil (frente para a direita)
export function carCamera(aspect, vista = '34', halfH = 1.6, alvo = [0.05, 0.62, 0]) {
  const cam = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 0.1, 50);
  if (vista === 'lado') cam.position.set(alvo[0], alvo[1] + 0.35, 10);
  else cam.position.set(alvo[0] + 7.0, alvo[1] + 1.35, 7.0);
  cam.lookAt(...alvo); return cam;
}
