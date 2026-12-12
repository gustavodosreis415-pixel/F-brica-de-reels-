// Mapa 3D toon con contorno fino, estilo del reel de Alaska (estados-grandes).
import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
const W = 1080, H = 1350;
const LON0 = -68, LAT0 = -52, K = Math.cos(LAT0 * Math.PI / 180);
const X = lo => (lo - LON0) * K, Z = la => -(la - LAT0);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const effect = new OutlineEffect(renderer, { defaultThickness: 0.003, defaultColor: [0.04, 0.05, 0.09] });
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2f6fb8);
const gm = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
const toon = (c, o = {}) => { const m = new THREE.MeshToonMaterial({ color: c, gradientMap: gm }); if (o.noOutline) m.userData.outlineParameters = { visible: false }; return m; };
const basic = c => { const m = new THREE.MeshBasicMaterial({ color: c }); m.userData.outlineParameters = { visible: false }; return m; };
scene.add(new THREE.HemisphereLight(0xdfefff, 0x34465f, 1.5));
const sun = new THREE.DirectionalLight(0xfff3dc, 1.9); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
scene.add(sun, sun.target);
// océano y retícula
const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), toon(0x2f6fb8, { noOutline: true })); ocean.rotation.x = -Math.PI / 2; ocean.receiveShadow = true; scene.add(ocean);
const grat = new THREE.Group(); scene.add(grat);
// países extruidos
const LAND = {}, colorDe = { CHL: 0xF4B63F, SPI: 0xeef4f8 };
for (const p of window.PAISES) {
  const shapes = p.polys.map(poly => {
    const s = new THREE.Shape(poly[0].map(([lo, la]) => new THREE.Vector2(X(lo), -Z(la))));
    for (const h of poly.slice(1)) s.holes.push(new THREE.Path(h.map(([lo, la]) => new THREE.Vector2(X(lo), -Z(la)))));
    return s;
  });
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, toon(colorDe[p.iso] ?? p.color)); m.castShadow = m.receiveShadow = true;
  scene.add(m); LAND[p.iso] = m;
}
const extras = new THREE.Group(); scene.add(extras);
function tubo(pts, y, r, col, dash = 0) {
  const v = pts.map(([lo, la]) => new THREE.Vector3(X(lo), y, Z(la)));
  const curve = new THREE.CatmullRomCurve3(v, false, 'catmullrom', 0.2);
  if (!dash) { const t = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(64, pts.length * 20), r, 10), toon(col)); t.castShadow = true; extras.add(t); return; }
  const L = curve.getLength(), n = Math.floor(L / dash);
  for (let i = 0; i < n; i += 2) {
    const a = curve.getPointAt(i / n), b = curve.getPointAt(Math.min(1, (i + 1) / n));
    const c = new THREE.LineCurve3(a, b); const t = new THREE.Mesh(new THREE.TubeGeometry(c, 2, r, 8), toon(col)); t.castShadow = true; extras.add(t);
  }
}
// Escena pedida: { lon, lat, ancho (grados visibles), incl (grados de inclinación), giro, alto, alzaChile, lineas:[{pts,col,r,dash}], puntos:{nombre:[lon,lat]} }
window.render = (e) => {
  extras.clear();
  const alto = e.alto ?? e.ancho * 0.022;
  for (const [iso, m] of Object.entries(LAND)) { m.scale.y = alto * (iso === 'CHL' ? 1.5 : 1); m.position.y = iso === 'CHL' ? alto * (e.alzaChile ?? 0.3) : 0; }
  // retícula dibujada en la textura del océano (así nunca pasa por encima de la tierra)
  const paso = e.ancho < 12 ? 1 : 5, cw = 4096, lo0 = X(e.lon) - e.ancho * 1.5, z0 = Z(e.lat) - e.ancho * 2.5, tam = e.ancho * 4;
  const cv = document.createElement('canvas'); cv.width = cv.height = cw; const g = cv.getContext('2d');
  g.fillStyle = '#2f6fb8'; g.fillRect(0, 0, cw, cw); g.strokeStyle = '#5b93d4'; g.lineWidth = 5;
  const px = v => v / tam * cw;
  for (let lo = -100; lo <= -20; lo += paso) { const x = px(X(lo) - lo0); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, cw); g.stroke(); }
  for (let la = -80; la <= 0; la += paso) { const y = px(Z(la) - z0); g.beginPath(); g.moveTo(0, y); g.lineTo(cw, y); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  ocean.geometry.dispose(); ocean.geometry = new THREE.PlaneGeometry(tam, tam); ocean.position.set(lo0 + tam / 2, 0, z0 + tam / 2);
  ocean.material.map = tex; ocean.material.color.set(0xffffff); ocean.material.needsUpdate = true;
  const top = alto * 0.45;
  for (const l of e.lineas ?? []) tubo(l.pts, top + (l.y ?? 0) * alto, e.ancho * (l.r ?? 0.0035), l.col, l.dash ? e.ancho * l.dash : 0);
  // cámara
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.01, 1000);
  const tgt = new THREE.Vector3(X(e.lon), 0, Z(e.lat));
  const dist = e.ancho / (2 * Math.tan(THREE.MathUtils.degToRad(30) / 2) * (W / H)) ;
  const inc = THREE.MathUtils.degToRad(e.incl ?? 55), giro = THREE.MathUtils.degToRad(e.giro ?? 0);
  cam.position.set(tgt.x + Math.sin(giro) * Math.cos(inc) * dist, Math.sin(inc) * dist, tgt.z + Math.cos(giro) * Math.cos(inc) * dist);
  cam.lookAt(tgt); cam.updateMatrixWorld();
  const sc = e.ancho * 1.2;
  Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 0.1, far: dist * 6 }); sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(tgt.x - e.ancho * 0.6, e.ancho * 1.4, tgt.z - e.ancho * 0.9); sun.target.position.copy(tgt); sun.shadow.bias = -0.0005;
  effect.render(scene, cam);
  // posiciones en pantalla de los puntos (para las etiquetas)
  const pos = {};
  for (const [k, [lo, la, h]] of Object.entries(e.puntos ?? {})) {
    const v = new THREE.Vector3(X(lo), (h ?? 1) * top, Z(la)).project(cam); pos[k] = [Math.round((v.x + 1) / 2 * W), Math.round((1 - v.y) / 2 * H)];
  }
  return { img: renderer.domElement.toDataURL('image/png'), pos };
};
window.ready = true;
