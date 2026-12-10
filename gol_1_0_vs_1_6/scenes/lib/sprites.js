// Sprites de objetos modelados em Sculta (models/props.glb) + o carro, no mesmo estilo toon.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { lineMat } from './motor.js';
import { buildCar } from './carro.js';

const COR = { azul: 0x2456d6, vermelho: 0xe2372c };
let grad;
const toon = color => {
  if (!grad) { grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true; }
  return new THREE.MeshToonMaterial({ color, gradientMap: grad });
};
let pp;
const load = () => pp ??= new Promise((res, rej) => new GLTFLoader().load('http://local/models/props.glb', g => {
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
const ec = {};
async function part(name, color, parent, pos = [0, 0, 0], ang = 30) {
  const P = await load();
  const m = new THREE.Mesh(P[name], toon(color));
  m.add(new LineSegments2(ec[name] ??= new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(P[name], ang)), lineMat));
  m.position.set(...pos); parent.add(m); return m;
}
const zup = scene => { const g = new THREE.Group(); g.rotation.x = -Math.PI / 2; scene.add(g); return g; };

// câmera ortográfica que enquadra o objeto visto da direção dir (coords three.js, Y para cima)
function fit(scene, aspect, dir, pad = 1.06, alvo) {
  scene.updateMatrixWorld(true);
  const box = alvo || new THREE.Box3().setFromObject(scene);
  const c = box.getCenter(new THREE.Vector3());
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
  cam.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(40)); cam.lookAt(c); cam.updateMatrixWorld(true);
  const inv = cam.matrixWorldInverse; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  let hw = (x1 - x0) / 2 * pad, hh = (y1 - y0) / 2 * pad; if (hw / hh > aspect) hh = hw / aspect; else hw = hh * aspect;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  Object.assign(cam, { left: cx - hw, right: cx + hw, top: cy + hh, bottom: cy - hh }); cam.updateProjectionMatrix();
  return cam;
}

async function carro(scene, cor, pos, rotZ = 0) {
  const c = await buildCar(cor); c.root.position.set(...pos); c.root.rotation.z = rotZ;
  // buildCar já devolve root com rotation.x = -PI/2 (Z para cima)
  scene.add(c.root); return c;
}

export const SPRITES = {
  async bomba(scene, aspect, cor) {
    const g = zup(scene);
    await part('bomba_corpo', COR[cor], g); await part('bomba_preto', 0x262a33, g); await part('bomba_tela', 0xf1f3f7, g);
    return fit(scene, aspect, [1.3, 0.9, 2.2]);
  },
  async balanca(scene, aspect) {
    const g = zup(scene);
    await part('bal_base', 0x8d95a2, g);
    await part('bal_braco', 0x3a4050, g, [0, 0, 1.0]);
    await part('bal_prato2', 0xc3c9d2, g, [-0.72, 0, 1.0]); await part('bal_prato2', 0xc3c9d2, g, [0.72, 0, 1.0]);
    // uma bomba em cada prato (azul = 1.0, vermelha = 1.6), em equilíbrio
    for (const [x, c] of [[-0.72, 'azul'], [0.72, 'vermelho']]) {
      const b = new THREE.Group(); b.rotation.z = x < 0 ? 0.35 : -0.35; b.position.set(x, 0, 1.185); b.scale.setScalar(0.40); g.add(b);
      await part('bomba_corpo', COR[c], b); await part('bomba_preto', 0x262a33, b); await part('bomba_tela', 0xf1f3f7, b);
    }
    return fit(scene, aspect, [0.35, 0.55, 2.2]);
  },
  async vin(scene, aspect, tipo) {
    const g = zup(scene);
    await part('estrada', 0x5d6573, g); await part('faixa', 0xffffff, g, [0, 0, 0.002]);
    if (tipo === 'cidade') {
      await part('calcada', 0xe6e8ec, g);
      for (const [n, x] of [['predio_a', -3.2], ['predio_b', -1.6], ['predio_c', 0.2], ['predio_b', 1.9], ['predio_a', 3.6]]) { await part(n, 0xe6e8ec, g, [x, 3.3, 0.14]); await part(n + '_jan', 0x3d4a63, g, [x, 3.3, 0.14]); }
      await carro(scene, 'azul', [-0.4, 0, 0.6]);
      return fit(scene, aspect, [3.2, 2.6, 8], 1.0, new THREE.Box3(new THREE.Vector3(-3.8, -0.4, -1.6), new THREE.Vector3(3.8, 3.9, 3.8)));
    }
    if (tipo === 'estrada') {
      for (const x of [-4.5, -1.5, 2.5, 5]) await part('arvore', 0x8d95a2, g, [x, 2.4 + (x > 0 ? 0.6 : 0), 0]);
      await carro(scene, 'vermelho', [0.6, 0, 0.6]);
      return fit(scene, aspect, [3.2, 2.0, 8], 1.0, new THREE.Box3(new THREE.Vector3(-2.4, -0.3, -1.4), new THREE.Vector3(3.6, 1.8, 2.6)));
    }
    // subida: estrada e carro inclinados 12°
    g.rotation.z = 0; const h = new THREE.Group(); h.rotation.z = 12 * Math.PI / 180; scene.add(h); h.add(g);
    for (const x of [-4, -1.2, 3.2]) await part('arvore', 0x8d95a2, g, [x, 2.2, 0]);
    const c = await buildCar('vermelho'); c.root.position.set(0.4, 0, 0.6); h.add(c.root);
    return fit(scene, aspect, [0.6, 0.9, 8], 1.0, new THREE.Box3(new THREE.Vector3(-2.4, -0.6, -1), new THREE.Vector3(3.0, 2.4, 3)));
  },
};
