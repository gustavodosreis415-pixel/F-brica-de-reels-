// Motor 4 cilindros (geometria do Sculta: models/motor4.glb) com estilo de ilustração:
// sombreamento em faixas (toon) + contorno preto. Coordenadas do Sculta (Z para cima),
// o grupo raiz gira -90° em X para o Y-up do three.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const lineMat = new LineMaterial({ color: 0x101a3a, linewidth: 3.0, worldUnits: false });
const edgeCache = {};
function edges(name, geo) {
  if (!edgeCache[name]) edgeCache[name] = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, 32));
  return new LineSegments2(edgeCache[name], lineMat);
}

export const PAL = {
  blue: 0x2a5ad8, red: 0xe2372c, ink: 0x101a3a,
  steel: 0xd9dde3, steel2: 0xb9bfc8, dark: 0x8d95a2, white: 0xf3f4f6,
};
const CYL_X = [-0.18, -0.06, 0.06, 0.18];
const PHASE = [0, Math.PI, Math.PI, 0];   // virabrequim de 4 em linha: 1-4 juntos, 2-3 a 180°
const CR = 0.04, L = 0.15, CAM_Z = 0.43;

let gradient;
function toon(color) {
  if (!gradient) {
    const d = new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]);
    gradient = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color, gradientMap: gradient });
}

let gltfPromise;
export function loadParts(url = 'http://local/models/motor4.glb') {
  gltfPromise ??= new Promise((res, rej) => new GLTFLoader().load(url, g => {
    const parts = {};
    g.scene.traverse(o => { if (o.isMesh) parts[o.name || o.parent.name] = o.geometry; });
    // glTF exportado em Y-up: volta para Z-up do modelo (o grupo raiz desfaz isso)
    for (const k in parts) { parts[k] = parts[k].clone(); parts[k].rotateX(Math.PI / 2); parts[k].computeVertexNormals(); }
    res(parts);
  }, undefined, rej));
  return gltfPromise;
}

export async function buildEngine(color) {
  const P = await loadParts();
  const root = new THREE.Group(); root.rotation.x = -Math.PI / 2;
  const mk = (name, mat) => { const m = new THREE.Mesh(P[name], mat); m.add(edges(name, P[name])); root.add(m); return m; };
  const body = toon(color), steel = toon(PAL.steel), steel2 = toon(PAL.steel2), dark = toon(PAL.dark), white = toon(PAL.white);
  ['block', 'head', 'cover', 'pan'].forEach(n => mk(n, body));
  mk('timing', white);
  mk('valves', steel2);
  mk('liners', toon(0xd3d8df));
  const cam = mk('cam', steel2); cam.position.set(0, 0, CAM_Z);
  const camP = mk('campulley', dark); camP.position.set(-0.335, 0, CAM_Z);
  const crank = mk('crank', steel2);
  const crankP = mk('crankpulley', dark); crankP.position.set(-0.345, 0, 0);
  const fly = mk('flywheel', dark); fly.position.set(0.325, 0, 0);
  const pistons = CYL_X.map(() => mk('piston', steel));
  const rods = CYL_X.map(() => mk('rod', dark));

  function setAngle(phi) {
    crank.rotation.x = phi; crankP.rotation.x = phi; fly.rotation.x = phi;
    cam.rotation.x = phi / 2; camP.rotation.x = phi / 2;
    CYL_X.forEach((x, i) => {
      const c = Math.cos(PHASE[i]);
      const y = -CR * c * Math.sin(phi), z = CR * c * Math.cos(phi);
      const zp = z + Math.sqrt(L * L - y * y);
      pistons[i].position.set(x, 0, zp);
      rods[i].position.set(x, 0, zp);
      rods[i].rotation.x = Math.asin(y / L);
    });
  }
  setAngle(0.6);
  return { root, setAngle, pistons, crank, cam, fly };
}

export function makeCamera(aspect, halfH = 0.3) {
  const cam = new THREE.OrthographicCamera(-halfH * aspect, halfH * aspect, halfH, -halfH, 0.01, 20);
  // frente-esquerda, um pouco de cima (frente do corte = -Y do Sculta = +Z do three)
  cam.position.set(-1.3, 1.45, 2.5);
  cam.lookAt(0, 0.14, 0);
  return cam;
}

export function addLights(scene) {
  scene.add(new THREE.AmbientLight(0xffffff, 1.0));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(-2.0, 2.6, 1.6); scene.add(d);
}

export function project(obj3dOrVec, camera, w, h, local) {
  const v = local ? local.clone() : new THREE.Vector3();
  if (obj3dOrVec.isObject3D) obj3dOrVec.localToWorld(v); else v.copy(obj3dOrVec);
  v.project(camera);
  return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
}
