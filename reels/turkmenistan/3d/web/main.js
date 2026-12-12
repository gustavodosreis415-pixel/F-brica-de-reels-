import * as THREE from 'three';
import { OutlineEffect } from './outline.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawFlag } from './flags.js';

const W = 1080, H = 1920, FPS = 30;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const eout = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const eback = t => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const ramp = (x, a, b) => clamp((x - a) / (b - a));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const D2R = Math.PI / 180;

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0036, defaultColor: [0.04, 0.05, 0.09] }); effect.autoClear = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1830);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 3000);
const VIEW_SHIFT = 120; // push subject upward (captions live low)
camera.setViewOffset(W, H, 0, VIEW_SHIFT, W, H);

const gm = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
const mats = {};
function M(color, o = {}) {
  const k = color + JSON.stringify(o); if (mats[k]) return mats[k];
  let m = o.basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshToonMaterial({ color, gradientMap: gm });
  if (o.vc) m.vertexColors = true;
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.depthWrite ?? true; }
  if (o.side) m.side = o.side;
  if (o.noOutline) m.userData.outlineParameters = { visible: false };
  if (o.thick) m.userData.outlineParameters = { thickness: o.thick };
  if (o.flat) m.flatShading = true;
  return mats[k] = m;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xdfefff, 0x34465f, 1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dc, 1.75); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);

// stars
{
  const r = rng(5), n = 1800, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); p.set([s * Math.cos(a) * 900, u * 900, s * Math.sin(a) * 900], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 2.2, sizeAttenuation: false })));
}

// =====================================================================
// GLOBE
// =====================================================================
const R = 10, H0 = 0.07;
function dir(lon, lat, out = V3()) { const l = lon * D2R, p = lat * D2R; return out.set(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)); }
const globe = new THREE.Group(); scene.add(globe);
const GEO = window.GEO;
const REG = {}; GEO.regions.forEach(r => REG[r.id] = r);

// subdivide a lon/lat polyline (flat array) so no segment exceeds `step` degrees
function densify(flat, step = 0.8, closed = true) {
  const pts = []; const n = flat.length / 2;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a0 = flat[i * 2], a1 = flat[i * 2 + 1], j = (i + 1) % n, b0 = flat[j * 2], b1 = flat[j * 2 + 1];
    const L = Math.hypot(b0 - a0, b1 - a1), k = Math.max(1, Math.ceil(L / step));
    for (let s = 0; s < k; s++) pts.push([lerp(a0, b0, s / k), lerp(a1, b1, s / k)]);
  }
  if (!closed) pts.push([flat[(n - 1) * 2], flat[(n - 1) * 2 + 1]]);
  else pts.push(pts[0]);
  return pts;
}
// geometry builder: tops + walls, with per-vertex dir + kind (0 base / 1 top) so it can be lifted
function buildPieceArrays(reg, walls = true) {
  const D = [], K = [], N = [];
  const t = reg.tris, a = V3(), b = V3(), c = V3(), e1 = V3(), e2 = V3(), cr = V3();
  for (let i = 0; i < t.length; i += 6) {
    dir(t[i], t[i + 1], a); dir(t[i + 2], t[i + 3], b); dir(t[i + 4], t[i + 5], c);
    e1.subVectors(b, a); e2.subVectors(c, a); cr.crossVectors(e1, e2);
    const tri = cr.dot(a) >= 0 ? [a, b, c] : [a, c, b];
    tri.forEach(v => { D.push(v.x, v.y, v.z); K.push(1); N.push(v.x, v.y, v.z); });
  }
  if (walls) {
    const cen = dir(reg.c[0], reg.c[1]);
    reg.rings.forEach(ring => {
      const pts = densify(ring, 0.8, true);
      for (let i = 0; i < pts.length - 1; i++) {
        const pa = dir(pts[i][0], pts[i][1]), pb = dir(pts[i + 1][0], pts[i + 1][1]);
        const edge = pb.clone().sub(pa); if (edge.lengthSq() < 1e-12) continue;
        const nrm = edge.clone().cross(pa).normalize();
        const mid = pa.clone().add(pb).multiplyScalar(0.5);
        if (nrm.dot(mid.clone().sub(cen)) < 0) nrm.negate();
        // quad: aT aB bB / aT bB bT  -> choose winding so geometric normal ~ nrm
        const verts = [[pa, 1], [pa, 0], [pb, 0], [pa, 1], [pb, 0], [pb, 1]];
        const g0 = pa.clone().multiplyScalar(R + H0), g1 = pa.clone().multiplyScalar(R), g2 = pb.clone().multiplyScalar(R);
        const gn = g1.clone().sub(g0).cross(g2.clone().sub(g0));
        const order = gn.dot(nrm) >= 0 ? verts : [verts[0], verts[2], verts[1], verts[3], verts[5], verts[4]];
        order.forEach(([v, k]) => { D.push(v.x, v.y, v.z); K.push(k); N.push(nrm.x, nrm.y, nrm.z); });
      }
    });
  }
  return { D: new Float32Array(D), K: new Uint8Array(K), N: new Float32Array(N) };
}
class Piece {
  constructor(reg, color, opts = {}) {
    this.reg = reg; const A = buildPieceArrays(reg, true); this.A = A;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(A.D.length), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(A.N, 3));
    this.geo = g; this.slab = opts.slab || 0;
    this.baseMat = M(color); this.mesh = mesh(g, this.baseMat); this.mesh.frustumCulled = false;
    (opts.parent || globe).add(this.mesh); this.lift = null; this.setLift(0);
  }
  setLift(l) {
    if (l === this.lift) return; this.lift = l;
    const p = this.geo.attributes.position.array, D = this.A.D, K = this.A.K;
    const r1 = R + H0 + l, r0 = this.slab ? r1 - this.slab : R - 0.02;
    for (let i = 0; i < K.length; i++) { const r = K[i] ? r1 : r0; p[i * 3] = D[i * 3] * r; p[i * 3 + 1] = D[i * 3 + 1] * r; p[i * 3 + 2] = D[i * 3 + 2] * r; }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeBoundingSphere();
  }
}
// ribbons (borders, rivers, graticule) lying on the sphere
function ribbonGeo(lines, width, height, closed, step = 0.8) {
  const P = []; const pa = V3(), pb = V3(), up = V3();
  const r = R + height;
  lines.forEach(flat => {
    const pts = densify(flat, step, closed);
    for (let i = 0; i < pts.length - 1; i++) {
      dir(pts[i][0], pts[i][1], up); pa.copy(up).multiplyScalar(r); dir(pts[i + 1][0], pts[i + 1][1], pb).multiplyScalar(r);
      const tdir = pb.clone().sub(pa); const L = tdir.length(); if (L < 1e-6) continue; tdir.divideScalar(L);
      const side = tdir.clone().cross(up).normalize().multiplyScalar(width / 2);
      const ext = tdir.clone().multiplyScalar(width * 0.35);
      const a0 = pa.clone().sub(ext).sub(side), a1 = pa.clone().sub(ext).add(side), b0 = pb.clone().add(ext).sub(side), b1 = pb.clone().add(ext).add(side);
      const n = a1.clone().sub(a0).cross(b0.clone().sub(a0));
      if (n.dot(up) >= 0) P.push(a0, a1, b0, a1, b1, b0); else P.push(a0, b0, a1, a1, b0, b1);
    }
  });
  const arr = new Float32Array(P.length * 3); P.forEach((v, i) => arr.set([v.x, v.y, v.z], i * 3));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3)); return g;
}
const HOOK_END = 2.32;
const SPECIAL = { tkm: 'TKM' };
const SPECIAL_IDS = new Set(Object.values(SPECIAL));
const PIECES = {};
const GOLD = 0xF4B63F;
{
  // ocean
  const ocean = mesh(new THREE.SphereGeometry(R, 160, 120), M(0x2f6fb8), 0, 0, 0, globe); ocean.castShadow = false;
  const ant = mesh(new THREE.SphereGeometry(R + 0.04, 120, 10, 0, Math.PI * 2, Math.PI * 0.835, Math.PI * 0.165), M(0xf2f6fa), 0, 0, 0, globe);
  // graticule
  const grat = [];
  for (let lon = -180; lon < 180; lon += 15) { const f = []; for (let lat = -80; lat <= 80; lat += 2) f.push(lon, lat); grat.push(f); }
  for (let lat = -75; lat <= 75; lat += 15) { const f = []; for (let lon = -180; lon <= 180; lon += 2) f.push(lon, lat); grat.push(f); }
  const gr = mesh(ribbonGeo(grat, 0.018, 0.006, false), M(0x5b93d4, { basic: true, noOutline: true }), 0, 0, 0, globe); gr.castShadow = false; gr.receiveShadow = false;
  // merged static land (vertex colors)
  const D = [], N = [], C = [], col = new THREE.Color();
  GEO.regions.forEach(reg => {
    if (SPECIAL_IDS.has(reg.id) || reg.kind === 'cmp') return;
    const isLake = reg.kind === 'lake';
    const A = buildPieceArrays(reg, !isLake);
    col.set(isLake ? '#5aa2e0' : reg.color).convertSRGBToLinear();
    const rTop = R + H0 + (isLake ? 0.004 : 0);
    for (let i = 0; i < A.K.length; i++) {
      const r = A.K[i] ? rTop : R - 0.02;
      D.push(A.D[i * 3] * r, A.D[i * 3 + 1] * r, A.D[i * 3 + 2] * r); N.push(A.N[i * 3], A.N[i * 3 + 1], A.N[i * 3 + 2]); C.push(col.r, col.g, col.b);
    }
  });
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(D), 3));
  lg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  const land = mesh(lg, M(0xffffff, { vc: true }), 0, 0, 0, globe); land.frustumCulled = false;
  // borders
  const thin = [], thick = [], lakeR = [];
  GEO.regions.forEach(reg => { if (reg.kind === 'cmp') return; (reg.kind === 'lake' ? lakeR : reg.kind === 'state' ? thin : thick).push(...reg.rings); });
  Object.values(GEO.countryRings).forEach(rs => thick.push(...rs));
  const bmat = M(0x1b2535, { basic: true, noOutline: true });
  [[thin, 0.022], [thick, 0.042]].forEach(([L, w]) => { const m = mesh(ribbonGeo(L, w, H0 + 0.006, true), bmat, 0, 0, 0, globe); m.castShadow = false; m.frustumCulled = false; });
  const lm = mesh(ribbonGeo(lakeR, 0.016, H0 + 0.008, true), M(0x23507f, { basic: true, noOutline: true }), 0, 0, 0, globe); lm.castShadow = false;
  // rivers
  const rv = mesh(ribbonGeo(GEO.rivers, 0.03, H0 + 0.01, false, 0.5), M(0x3d8fdc, { basic: true, noOutline: true }), 0, 0, 0, globe); rv.castShadow = false; rv.frustumCulled = false;
  // special pieces
  for (const k in SPECIAL) PIECES[k] = new Piece(REG[SPECIAL[k]], new THREE.Color(REG[SPECIAL[k]].color).getHex());
}
// ---------- flags ----------
const flagTex = {}, flagURL = {};
function ftex(code) { if (!flagTex[code]) { const cv = drawFlag(code); flagTex[code] = new THREE.CanvasTexture(cv); flagTex[code].colorSpace = THREE.SRGBColorSpace; flagURL[code] = cv.toDataURL(); } return flagTex[code]; }
function makeFlag(code) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 8), M(0xe8e8e8), 0, 0.4, 0, inner);
  mesh(new THREE.SphereGeometry(0.03, 10, 8), M(0xF4B63F), 0, 0.81, 0, inner);
  mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 12), M(0x555555), 0, 0.015, 0, inner);
  const cg = new THREE.PlaneGeometry(0.48, 0.32, 12, 6); cg.translate(0.24, 0, 0);
  const cloth = mesh(cg, new THREE.MeshToonMaterial({ map: ftex(code), gradientMap: gm, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: ftex(code), emissiveIntensity: 0.4 }), 0.012, 0.62, 0, inner);
  cloth.userData.base = cg.attributes.position.array.slice();
  g.userData = { inner, cloth }; g.visible = false; scene.add(g);
  return g;
}
function placeFlag(f, lon, lat, rad, t, scale = 1) {
  f.visible = true; const d = dir(lon, lat); f.position.copy(d).multiplyScalar(rad);
  f.quaternion.setFromUnitVectors(V3(0, 1, 0), d); f.scale.setScalar(scale);
  // yaw toward camera (3/4 view)
  const lc = f.worldToLocal(camera.position.clone()); f.userData.inner.rotation.y = Math.atan2(lc.x, lc.z) - 0.7;
  const c = f.userData.cloth, b = c.userData.base, p = c.geometry.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) { const x = b[i]; p[i + 2] = Math.sin(x * 14 - t * 7) * 0.035 * (x / 0.48); p[i + 1] = b[i + 1] - x * x * 0.08; }
  c.geometry.attributes.position.needsUpdate = true; c.geometry.computeVertexNormals();
}
['TKM', 'KAZ', 'UZB'].forEach(ftex);
const FLAGS = { TKM: makeFlag('TKM'), TKM2: makeFlag('TKM') };
// ---------- cities ----------
const CITY = {}; GEO.cities.forEach(c => CITY[c.name] = c);
const cityMarkers = {};
GEO.cities.forEach(c => {
  const g = new THREE.Group(); g.visible = false; globe.add(g);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), M(c.cap ? 0xd7262e : 0xffffff), 0, 0.025, 0, g);
  if (c.cap) mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), M(0xffffff), 0, 0.05, 0, g);
  cityMarkers[c.name] = g;
});
function showCity(name, lift, scale) {
  const c = CITY[name]; if (!c) return null; const g = cityMarkers[name]; g.visible = true;
  const d = dir(c.lon, c.lat); g.position.copy(d).multiplyScalar(R + H0 + lift + 0.003); g.quaternion.setFromUnitVectors(V3(0, 1, 0), d); g.scale.setScalar(scale);
  return g.position.clone().add(d.multiplyScalar(0.06 * scale));
}

// ---------- props ----------
const PROPS = {};
function propSet(key, pts, kind) {
  let geoA, matA, geoB, matB;
  if (kind === 'jungle') { geoA = new THREE.IcosahedronGeometry(1, 0); matA = M(0x2f8a3e, { flat: true }); geoB = new THREE.CylinderGeometry(0.25, 0.3, 1, 5); matB = M(0x6b4022); }
  if (kind === 'pine') { geoA = new THREE.ConeGeometry(1, 2.4, 6); matA = M(0x2a6b45, { flat: true }); geoB = new THREE.CylinderGeometry(0.25, 0.3, 1, 5); matB = M(0x5c3a1e); }
  if (kind === 'rock') { geoA = new THREE.IcosahedronGeometry(1, 0); matA = M(0xb85a32, { flat: true }); }
  if (kind === 'reef') { geoA = new THREE.SphereGeometry(1, 10, 6); matA = M(0x4fe0d2, { thick: 0.002 }); }
  if (kind === 'ice') { geoA = new THREE.IcosahedronGeometry(1, 0); matA = M(0xf4fbff, { flat: true }); }
  if (kind === 'peak') { geoA = new THREE.ConeGeometry(1, 1.6, 6); matA = M(0x8d8a86, { flat: true }); geoB = new THREE.ConeGeometry(0.45, 0.72, 6); matB = M(0xffffff, { flat: true }); }
  if (kind === 'dune') { geoA = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2); matA = M(0xd9a55e, { flat: true }); }
  if (kind === 'city') { geoA = new THREE.BoxGeometry(1, 2, 1); matA = M(0xfbfaf5); geoB = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); matB = M(0xF4B63F); }
  if (kind === 'green') { geoA = new THREE.IcosahedronGeometry(1, 0); matA = M(0x5a9a3a, { flat: true }); }
  if (kind === 'pillar') { geoA = new THREE.CylinderGeometry(0.6, 1, 4, 5); matA = M(0xc89b6a, { flat: true }); }
  const A = new THREE.InstancedMesh(geoA, matA, pts.length); A.castShadow = true; globe.add(A); A.frustumCulled = false;
  const B = geoB ? new THREE.InstancedMesh(geoB, matB, pts.length) : null; if (B) { B.castShadow = true; B.frustumCulled = false; globe.add(B); }
  const r = rng(key.length * 13);
  PROPS[key] = { A, B, kind, pts, rnd: pts.map(() => [r(), r(), r()]) };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V3(), _p = V3(), _d = V3();
function showProps(key, lift, scale, appear) { // appear: 0..1
  const P = PROPS[key]; P.A.visible = true; if (P.B) P.B.visible = true;
  P.pts.forEach((pt, i) => {
    const rr = P.rnd[i]; const k = eback(clamp(appear * 1.6 - rr[0] * 0.6)); const s = scale * (0.7 + rr[1] * 0.6) * k;
    dir(pt[0], pt[1], _d); _q.setFromUnitVectors(V3(0, 1, 0), _d); _q2.setFromAxisAngle(V3(0, 1, 0), rr[2] * 6); _q.multiply(_q2);
    const base = R + H0 + lift + (P.kind === 'reef' || P.kind === 'ice' ? -H0 + 0.01 : 0);
    const off = { jungle: [1.0, 0.45], pine: [1.25, 0.35], rock: [0.5, 0], reef: [0.2, 0], ice: [0.35, 0], peak: [0.8, 0], pillar: [2, 0], dune: [0, 0], city: [1, 0], green: [0.5, 0] }[P.kind];
    const sxy = P.kind === 'dune' ? [1.7, 0.42] : P.kind === 'city' ? [1, 0.7 + rr[1] * 1.3] : P.kind === 'reef' ? [1.6, 0.35] : P.kind === 'rock' ? [1, 0.55] : [1, 1];
    _p.copy(_d).multiplyScalar(base + off[0] * s * sxy[1]); _s.set(s * sxy[0], s * sxy[1], s * sxy[0]); _m.compose(_p, _q, _s); P.A.setMatrixAt(i, _m);
    if (P.B) {
      if (P.kind === 'city') { _p.copy(_d).multiplyScalar(base + 2 * s * sxy[1]); _s.set(s * .5, s * .5, s * .5); }
      else if (P.kind === 'peak') { _p.copy(_d).multiplyScalar(base + 1.24 * s); _s.set(s, s, s); }
      else { _p.copy(_d).multiplyScalar(base + 0.5 * s * 0.6); _s.set(s * 0.6, s * 0.6, s * 0.6); }
      _m.compose(_p, _q, _s); P.B.setMatrixAt(i, _m);
    }
  });
  P.A.instanceMatrix.needsUpdate = true; if (P.B) P.B.instanceMatrix.needsUpdate = true;
}
function gold(k, lift) { PIECES[k].mesh.material = M(GOLD, { thick: 0.0048 }); PIECES[k].setLift(lift); }

// arc line Greenland -> Denmark
const arc = new THREE.Mesh(new THREE.BufferGeometry(), M(0xFFD23F, { basic: true, noOutline: true })); globe.add(arc); arc.visible = false;
let arcH = 0.22;
function arcGeo(a, b, k) {
  const pts = []; const da = dir(a[0], a[1]), db = dir(b[0], b[1]);
  for (let i = 0; i <= 60 * k; i++) { const t = i / 60; const v = da.clone().lerp(db, t).normalize(); pts.push(v.multiplyScalar(R + H0 + 0.05 + Math.sin(t * Math.PI) * (arcH || 1.6))); }
  if (pts.length < 2) return new THREE.BufferGeometry();
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.035, 6);
}
// =====================================================================
// overlay
// =====================================================================
const capEl = document.getElementById('cap'), hookEl = document.getElementById('hook'), cardEl = document.getElementById('card'), labsEl = document.getElementById('labs');
const WORDS = window.WORDS;
const KEY = new Set(['infierno.', 'apagando.', 'turkmenistán,', 'extraño', 'final', 'desierto:', 'karakum,', 'negra', 'capital', 'planeta.', 'asjabad', 'guinness', 'mármol', 'blanco,', 'densa', 'raro.', 'onu', 'neutral.', 'alianzas', 'pelear', 'mejor.', 'cráter', 'décadas:', 'satélites', 'tercio', 'apague?', 'comenta', 'millones', 'kilómetros', 'metros']);
const PRIO = w => /\d/.test(w) ? 3 : KEY.has(w.toLowerCase()) ? 2 : 0;
const cards = [];
{
  let cur = []; const flush = () => { if (cur.length) cards.push(cur); cur = []; };
  WORDS.forEach((w, i) => {
    cur.push(i); const txt = w[0], next = WORDS[i + 1];
    const len = cur.map(k => WORDS[k][0]).join(' ').length;
    if (/[.?!]$/.test(txt) || (/,$/.test(txt) && cur.length >= 2)) flush();
    else if (cur.length >= 4 || len > 18) flush();
    else if (next && next[1] - w[2] > 0.3) flush();
  });
  flush();
  for (let i = cards.length - 1; i > 0; i--) if (cards[i].length === 1 && cards[i - 1].length <= 2 && !/[.?!,]$/.test(WORDS[cards[i - 1].slice(-1)[0]][0])) { cards[i - 1] = cards[i - 1].concat(cards[i]); cards.splice(i, 1); }
}
const cardTimes = cards.map((c, i) => [WORDS[c[0]][1] - 2 / 30, i + 1 < cards.length ? WORDS[cards[i + 1][0]][1] - 2 / 30 : window.DUR + 1]);
const cardHL = cards.map(c => { let best = -1, bp = 0; c.forEach(k => { const p = PRIO(WORDS[k][0]); if (p > bp) { bp = p; best = k; } }); return best; });
let lastCap = -2;
function captions(t) {
  let ci = -1; for (let i = 0; i < cards.length; i++) if (t >= cardTimes[i][0] && t < cardTimes[i][1]) ci = i;
  if (t < HOOK_END) ci = -1; // hook title carries the first line
  if (ci !== lastCap) { lastCap = ci; capEl.innerHTML = ci < 0 ? '' : cards[ci].map(k => `<span class="w${k === cardHL[ci] ? ' hl' : ''}">${WORDS[k][0].replace(/,$/, '')}</span>`).join(' '); }
  if (ci >= 0) { const k = (t - cardTimes[ci][0]) * 30; capEl.style.transform = `scale(${k < 3 ? lerp(0.88, 1.04, k / 3) : k < 6 ? lerp(1.04, 1, (k - 3) / 3) : 1})`; }
}
function hook(t) {
  if (t < HOOK_END) { const k = t * 30; hookEl.innerHTML = `<div class="l1 stroke">¿UNA PUERTA AL<br><b>INFIERNO?</b></div>`; hookEl.style.transform = `scale(${1.06 - 0.06 * clamp(k / 8)})`; hookEl.style.opacity = t > HOOK_END - .2 ? (HOOK_END - t) / 0.2 : 1; }
  else hookEl.innerHTML = '';
}
const fmt = n => Math.round(n).toLocaleString('de-DE');
function card(spec, t) {
  if (!spec) { cardEl.style.display = 'none'; return; }
  cardEl.style.display = 'flex';
  const k = (t - spec.t0) * 30; cardEl.style.transform = `translateX(${k < 6 ? lerp(-40, 0, eout(k / 6)) : 0}px)`; cardEl.style.opacity = clamp(k / 4);
  let big = '';
  if (spec.num && t >= spec.num.t - 0.05) { const v = spec.num.v * eout(ramp(t, spec.num.t, spec.num.t + (spec.num.dur ?? 0.9))); big = `<div class="km">${fmt(v)}${spec.num.suf || ''}</div>`; }
  if (spec.year && t >= (spec.year.t ?? 0) - 0.05) { const sk = spec.year.strike != null ? clamp((t - spec.year.strike) / 0.25) : 0; big = `<div class="km yr">${spec.year.v}${sk > 0 ? `<i style="width:${(sk * 108).toFixed(0)}%"></i>` : ''}</div>`; }
  const rows = (spec.rows || []).filter(r => t >= (r.t ?? 0)).map(r => `<div class="row">${r.flag ? `<img src="${flagURL[r.flag]}">` : ''}${r.n} <b>${r.v}</b></div>`).join('');
  const pie = spec.pie ? (typeof spec.pie === 'number' ? spec.pie : spec.pie(t)) : 0;
  cardEl.innerHTML = (spec.rk ? `<div class="rk ${spec.out ? 'out' : ''}">${spec.rk}</div>` : '') + (spec.pie ? `<div class="pie" style="background:conic-gradient(#F4B63F 0 ${pie}%, #cfd6df ${pie}% 100%)"></div>` : '') +
    `<div><div class="nm">${spec.flag ? `<img src="${flagURL[spec.flag]}">` : ''}${spec.name}</div>${spec.sub ? `<div class="sub">${spec.sub}</div>` : ''}${big}${rows}</div>`;
}
const _v = V3();
function labels(list, t) {
  let html = '';
  list.forEach(L => {
    if (t < (L.t ?? -1) || t > (L.t1 ?? 999) || !L.pos) return;
    _v.copy(L.pos);
    // hide if on far side of globe
    if (L.globe !== false) { const toCam = camera.position.clone().sub(_v); if (toCam.dot(_v.clone().normalize()) < 0) return; }
    _v.project(camera); if (_v.z > 1) return;
    const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
    if (x < -50 || x > W + 50 || y < 0 || y > H) return;
    const k = (t - (L.t ?? 0)) * 30; const s = k < 4 ? lerp(0.4, 1.08, k / 4) : k < 7 ? lerp(1.08, 1, (k - 4) / 3) : 1;
    html += `<div class="lab ${L.cls || ''}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;scale:${s}">${L.text}</div>`;
  });
  labsEl.innerHTML = html;
}
const onG = (lon, lat, h = H0 + 0.02) => dir(lon, lat).multiplyScalar(R + h);

// =====================================================================
// camera helpers
// =====================================================================
function globeView(lon, lat, dist, tilt = 0, heading = 0) {
  const up = dir(lon, lat); const north = V3(0, 1, 0).sub(up.clone().multiplyScalar(up.y)); if (north.lengthSq() < 1e-6) north.set(0, 0, -1); north.normalize();
  const east = north.clone().cross(up);
  const fwd = north.clone().multiplyScalar(Math.cos(heading * D2R)).add(east.clone().multiplyScalar(Math.sin(heading * D2R)));
  const P = up.clone().multiplyScalar(R + H0);
  const pos = P.clone().add(up.clone().multiplyScalar(dist * Math.cos(tilt * D2R))).sub(fwd.clone().multiplyScalar(dist * Math.sin(tilt * D2R)));
  return { pos, look: P, up: fwd };
}
const lonLerp = (a, b, k) => { let d = b - a; if (d > 180) d -= 360; if (d < -180) d += 360; return a + d * k; };
const gv = (a, b) => p => { const k = ease(p); return globeView(lonLerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3] || 0, b[3] || 0, k), lerp(a[4] || 0, b[4] || 0, k)); };

// ---------- props ----------
propSet('dunes', GEO.props.dunes, 'dune');
propSet('green', GEO.props.green, 'green');
propSet('city', GEO.props.city, 'city');
const DAR = [58.44, 40.25], ASH = [58.38, 37.95], TKC = [59.3, 39.1];
{ // dunas alrededor del cráter
  const r = rng(17), pts = [];
  while (pts.length < 70) { const a = r() * 6.283, d = 0.42 + r() * 0.7; pts.push([DAR[0] + Math.cos(a) * d * 1.3, DAR[1] + Math.sin(a) * d]); }
  propSet('cdunes', pts, 'dune');
}
// marco local sobre la esfera: y = arriba, x = este, z = sur
function frameAt(lon, lat, rad, obj) {
  const up = dir(lon, lat), north = V3(0, 1, 0).sub(up.clone().multiplyScalar(up.y)).normalize(), east = north.clone().cross(up);
  const m = new THREE.Matrix4().makeBasis(east, up, north.clone().negate()); obj.quaternion.setFromRotationMatrix(m); obj.position.copy(up).multiplyScalar(rad);
}

// ---------- cráter de Darvaza ----------
const crater = new THREE.Group(); globe.add(crater);
const flames = [];
{
  const mound = mesh(new THREE.CylinderGeometry(1.15, 1.6, 0.42, 22, 1, true), M(0xb98a58, { flat: true, side: THREE.DoubleSide }), 0, 0.21, 0, crater);
  const rim = mesh(new THREE.TorusGeometry(1.02, 0.18, 6, 22), M(0x9a7552, { flat: true }), 0, 0.44, 0, crater); rim.rotation.x = Math.PI / 2;
  const wall = mesh(new THREE.CylinderGeometry(1.0, 0.66, 0.4, 22, 1, true), M(0x5a3b28, { flat: true, side: THREE.DoubleSide }), 0, 0.25, 0, crater);
  const floor = mesh(new THREE.CircleGeometry(0.68, 22), M(0xff6a1a, { emissive: 0xff5a10, ei: 0.9 }), 0, 0.06, 0, crater); floor.rotation.x = -Math.PI / 2;
  crater.userData.floor = floor;
  const r = rng(23);
  const fg = new THREE.ConeGeometry(1, 1, 6); fg.translate(0, 0.5, 0);
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283, k = i < 20 ? Math.sqrt(r()) * 0.5 : 0.55 + r() * 0.3;
    const g = new THREE.Group(); g.position.set(Math.cos(a) * k, k < 0.6 ? 0.06 : 0.06 + (k - 0.55) * 1.0, Math.sin(a) * k); crater.add(g);
    const o = mesh(fg, M(0xff4d12, { emissive: 0xff3a00, ei: 0.75, thick: 0.002 }), 0, 0, 0, g); o.castShadow = false;
    const y = mesh(fg, M(0xffd23f, { emissive: 0xffb000, ei: 0.8, noOutline: true }), 0, 0.02, 0, g); y.castShadow = false;
    flames.push({ g, o, y, h: 0.45 + r() * 0.65, w: 0.08 + r() * 0.07, ph: r() * 50 });
  }
  const N = 80, sg = new THREE.OctahedronGeometry(0.03, 0);
  const sp = new THREE.InstancedMesh(sg, M(0xffd23f, { basic: true, noOutline: true }), N); sp.frustumCulled = false; crater.add(sp);
  crater.userData.sparks = sp; crater.userData.sp = Array.from({ length: N }, () => [r() * 6.283, Math.sqrt(r()) * 0.6, r(), 0.4 + r() * 0.6]);
  crater.visible = false;
}
const CR_SCALE = 0.05;
function showCrater(t, level, scale = CR_SCALE, lift = 0) {
  crater.visible = true; frameAt(DAR[0], DAR[1], R + H0 + lift, crater); crater.scale.setScalar(scale);
  flames.forEach(f => {
    const n = 0.65 + 0.35 * Math.sin(t * 9 + f.ph) + 0.2 * Math.sin(t * 23 + f.ph * 2);
    const lv = Math.max(0.0001, level * n);
    f.o.scale.set(f.w * Math.sqrt(level), f.h * lv, f.w * Math.sqrt(level)); f.y.scale.set(f.w * 0.55 * Math.sqrt(level), f.h * 0.6 * lv, f.w * 0.55 * Math.sqrt(level));
    f.g.rotation.y = t * 2 + f.ph;
  });
  crater.userData.floor.material.emissiveIntensity = 0.25 + 0.7 * Math.min(1, level);
  const sp = crater.userData.sparks, m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  crater.userData.sp.forEach(([a, k, ph, v], i) => {
    const life = (t * v * 0.7 + ph) % 1, s = (1 - life) * Math.min(1, level * 1.2);
    m4.compose(V3(Math.cos(a + life) * k, 0.1 + life * 1.8 * Math.min(1, 0.4 + level), Math.sin(a + life) * k), q, V3(s, s, s)); sp.setMatrixAt(i, m4);
  });
  sp.instanceMatrix.needsUpdate = true;
}

// ---------- escudo de neutralidad ----------
const shield = mesh(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(0x7fe9ff, { opacity: 0.3, depthWrite: false, thick: 0.002 }), 0, 0, 0);
shield.castShadow = false; globe.add(shield); shield.visible = false;
function showShield(k, t) { shield.visible = k > 0.01; const g = new THREE.Group(); frameAt(TKC[0], TKC[1], R + H0, shield); shield.scale.set(1.15 * k, 0.6 * k * (1 + 0.03 * Math.sin(t * 4)), 0.8 * k); }

// ---------- tanques y aviones (se alejan) ----------
const army = [];
{
  const ol = M(0x6b7a3a), dk = M(0x4a5528), gr = M(0xa9b4bf);
  const tank = () => { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(2.2, 0.7, 1.4), ol, 0, 0.55, 0, g); mesh(new THREE.BoxGeometry(1.1, 0.55, 0.95), dk, -0.15, 1.15, 0, g); const b = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 6), dk, 1.05, 1.18, 0, g); b.rotation.z = Math.PI / 2; for (const z of [-0.65, 0.65]) mesh(new THREE.BoxGeometry(2.4, 0.45, 0.32), dk, 0, 0.22, z, g); return g; };
  const plane = () => { const g = new THREE.Group(); const f = mesh(new THREE.CylinderGeometry(0.28, 0.38, 3.6, 8), gr, 0, 0, 0, g); f.rotation.z = Math.PI / 2; const n = mesh(new THREE.ConeGeometry(0.28, 0.9, 8), gr, 2.25, 0, 0, g); n.rotation.z = -Math.PI / 2; mesh(new THREE.BoxGeometry(1.1, 0.1, 4.2), gr, 0, 0, 0, g); mesh(new THREE.BoxGeometry(0.6, 0.9, 0.1), gr, -1.6, 0.45, 0, g); mesh(new THREE.BoxGeometry(0.5, 0.08, 1.6), gr, -1.6, 0.05, 0, g); return g; };
  for (const [lon, lat, kind] of [[54.6, 41.3, 't'], [61.0, 41.6, 't'], [64.2, 38.6, 't'], [57.0, 37.9, 't'], [53.5, 39.3, 'p'], [60.0, 42.2, 'p'], [62.6, 36.4, 'p'], [56.4, 40.8, 'p']]) {
    const o = kind === 't' ? tank() : plane(); globe.add(o); o.visible = false;
    const b = Math.atan2(lat - TKC[1], (lon - TKC[0]) * 0.78);
    army.push({ o, lon, lat, kind, b });
  }
}
function showArmy(t, t0) {
  army.forEach(u => {
    const d = (t - t0) * (u.kind === 'p' ? 2.8 : 1.2) + 0.3; const lon = u.lon + Math.cos(u.b) * d / 0.78, lat = u.lat + Math.sin(u.b) * d;
    u.o.visible = true; frameAt(lon, lat, R + H0 + (u.kind === 'p' ? 0.35 : 0), u.o); u.o.scale.setScalar(u.kind === 'p' ? 0.075 : 0.07);
    u.o.rotateY(u.b); if (u.kind === 'p') u.o.rotateX(Math.sin(t * 3 + u.lon) * 0.1);
  });
}

// ---------- satélite ----------
const sat = new THREE.Group(); globe.add(sat); sat.visible = false;
{
  mesh(new THREE.BoxGeometry(1, 1, 1.4), M(0xe0b84a), 0, 0, 0, sat);
  for (const s of [-1, 1]) { const a = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 5), M(0xbbbbbb), s * 0.85, 0, 0, sat); a.rotation.z = Math.PI / 2; mesh(new THREE.BoxGeometry(2.4, 0.06, 1.1), M(0x2f5fc4, { emissive: 0x0a1a50, ei: 0.5 }), s * 2.4, 0, 0, sat); }
  mesh(new THREE.ConeGeometry(0.5, 0.4, 10, 1, true), M(0xf2f2f2, { side: THREE.DoubleSide }), 0, -0.7, 0, sat).rotation.x = Math.PI;
  mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.4, 8), M(0x222222), 0, -0.55, 0.45, sat);
}
const beam = mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), M(0x8dffb0, { opacity: 0.28, depthWrite: false, noOutline: true, side: THREE.DoubleSide }), 0, 0, 0);
beam.geometry.translate(0, -0.5, 0); beam.castShadow = false; globe.add(beam); beam.visible = false;
function showSat(t, t0) {
  const k = t - t0; const lon = DAR[0] - 3 + k * 1.2, lat = DAR[1] + 1.5 - k * 0.25;
  sat.visible = beam.visible = true; frameAt(lon, lat, R + 1.05, sat); sat.scale.setScalar(0.11); sat.rotateY(0.6 + k * 0.15); sat.rotateZ(Math.sin(k) * 0.08);
  const a = sat.position.clone(), b = dir(DAR[0], DAR[1]).multiplyScalar(R + H0);
  beam.position.copy(a); beam.quaternion.setFromUnitVectors(V3(0, -1, 0), b.clone().sub(a).normalize());
  const pulse = 0.5 + 0.5 * Math.sin(t * 6); beam.scale.set(0.12 + 0.03 * pulse, a.distanceTo(b), 0.12 + 0.03 * pulse);
}

function hideDynamic() {
  Object.values(FLAGS).forEach(f => f.visible = false);
  Object.values(cityMarkers).forEach(g => g.visible = false);
  Object.values(PROPS).forEach(P => { P.A.visible = false; if (P.B) P.B.visible = false; });
  for (const k in PIECES) { PIECES[k].setLift(0); PIECES[k].mesh.material = PIECES[k].baseMat; }
  arc.visible = false; crater.visible = false; shield.visible = false; sat.visible = beam.visible = false; army.forEach(u => u.o.visible = false);
}

// =====================================================================
// TOMAS (siguen la voz)
// =====================================================================
const SH = []; function shot(t0, o) { SH.push({ t0, ...o }); }
const NAMES = { Ashgabat: 'Asjabad', Tashkent: 'Taskent', Tehran: 'Teherán', Kabul: 'Kabul', Baku: 'Bakú', Mashhad: 'Mashhad', Herat: 'Herat', Bukhara: 'Bujará', 'Türkmenbaşy': 'Turkmenbashi', Mary: 'Mary', 'Türkmenabat': 'Türkmenabat', 'Daşoguz': 'Dashoguz', Balkanabat: 'Balkanabat' };
const cityLab = (n, t, lift = 0, txt) => ({ city: n, lift, text: txt || NAMES[n] || n, cls: 'city' + (CITY[n] && CITY[n].cap ? ' cap' : ''), t });
const ctry = (text, lon, lat, t) => ({ text, pos: onG(lon, lat, H0 + 0.05), cls: 'country', t });
const darLab = (t, h = 0.06, txt = 'Darvaza') => ({ text: txt, pos: onG(DAR[0], DAR[1], H0 + h), cls: 'state', t });
const liftAnim = (t, t0, hi = 0.25) => hi * eback(ramp(t, t0, t0 + 0.5)) + Math.sin(t * 2.2) * 0.01;
const NEIGH = t => [ctry('KAZAJISTÁN', 62, 46.5, t), ctry('UZBEKISTÁN', 64.2, 41.6, t + 0.1), ctry('IRÁN', 55, 33.5, t + 0.2), ctry('AFGANISTÁN', 65.5, 34.2, t + 0.25), { text: 'Mar Caspio', pos: onG(51, 41.5, 0.02), cls: 'country', t: t + 0.3 }];
const TKM_CARD = { name: 'Turkmenistán', sub: 'Asia Central', flag: 'TKM' };

// 1 PORTADA: cráter de fuego, cámara en picada
shot(0, {
  cam: gv([DAR[0] - 0.05, DAR[1] - 0.12, 0.75, 32, 0], [DAR[0], DAR[1] - 0.03, 0.33, 46, 8]),
  up(p, t) { showCrater(t, 1.15); showProps('cdunes', 0, 0.016, 1); },
  labels: t => []
});
// 2 y se está apagando
shot(2.32, {
  cam: gv([DAR[0] + 0.04, DAR[1] - 0.06, 0.3, 50, 20], [DAR[0], DAR[1] - 0.03, 0.24, 56, 40]),
  up(p, t) { showCrater(t, 1.1 - 0.85 * Math.sin(clamp((t - 2.4) / 1.2) * Math.PI)); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [darLab(2.5, 0.05)],
  card: { name: 'Cráter de Darvaza', sub: 'Turkmenistán', flag: 'TKM', t0: 2.5 }
});
// 3 Turkmenistán, en Asia Central
shot(3.68, {
  cam: gv([62, 36, 26, 4, 0], [59.3, 39.3, 13.5, 12, 0]),
  up(p, t) { gold('tkm', liftAnim(t, 4.0)); placeFlag(FLAGS.TKM, 58.4, 40.6, R + H0 + PIECES.tkm.lift, t, 1.5); },
  labels: t => NEIGH(4.6).concat([cityLab('Ashgabat', 5.2, PIECES.tkm.lift)]),
  card: { ...TKM_CARD, t0: 4.0 }
});
// 4 el país más extraño… quédate, el final da vuelta todo
shot(7.28, {
  cam: gv([58, 39.6, 9.5, 24, -25], [59, 40, 8.2, 30, 15]),
  up(p, t) { gold('tkm', 0.25 + Math.sin(t * 2.2) * 0.01); placeFlag(FLAGS.TKM, 61.5, 38.4, R + H0 + 0.25, t, 1.4); },
  labels: t => [{ text: '?', pos: onG(DAR[0], DAR[1], H0 + 0.6 + 0.04 * Math.sin(t * 8)), cls: 'gold q', t: 7.5 }, cityLab('Ashgabat', 7.4, 0.25)],
  card: { name: 'El final', sub: 'da vuelta todo', flag: 'TKM', t0: 7.6 }
});
// 5 casi tres cuartas partes: desierto
shot(9.52, {
  cam: gv([59.5, 38.4, 6.2, 30, 0], [59.2, 39.2, 5.4, 36, 0]),
  up(p, t) { gold('tkm', 0); showProps('dunes', 0, 0.04, ramp(t, 9.7, 11.2)); showProps('green', 0, 0.022, 1); },
  labels: t => [cityLab('Ashgabat', 9.6), cityLab('Türkmenabat', 9.8), cityLab('Daşoguz', 10.0)],
  card: { name: 'Desierto de Karakum', sub: '≈ 3/4 del país', flag: 'TKM', pie: t => 75 * eout(ramp(t, 9.76, 10.9)), t0: 9.7 }
});
// 6 el Karakum, arena negra hasta donde alcanza la vista
shot(12.08, {
  cam: gv([57.6, 39.3, 1.9, 62, 70], [59.0, 39.7, 1.7, 66, 80]),
  up(p, t) { showProps('dunes', 0, 0.04, 1); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [{ text: 'Desierto de Karakum', pos: onG(58.9, 39.9, H0 + 0.1), cls: 'state', t: 12.4 }],
  card: { name: 'Karakum', sub: '"arena negra"', flag: 'TKM', pie: 75, t0: 12.2 }
});
// 7 su capital parece de otro planeta
shot(15.04, {
  cam: gv([58.9, 37.2, 3.4, 24, -20], [58.4, 37.85, 1.6, 40, 0]),
  up(p, t) { showProps('city', 0, 0.014, ramp(t, 15.2, 16.4)); showProps('green', 0, 0.022, 1); showProps('dunes', 0, 0.04, 1); },
  labels: t => [cityLab('Ashgabat', 15.4, 0, 'Asjabad')],
  card: { name: 'Asjabad', sub: 'la capital', flag: 'TKM', t0: 15.3 }
});
// 8 Guinness 2013: 543 edificios
shot(17.36, {
  cam: gv([58.2, 37.75, 0.95, 52, 30], [58.45, 37.8, 0.8, 58, 70]),
  up(p, t) { showProps('city', 0, 0.014, 1); showProps('green', 0, 0.022, 1); },
  labels: t => [cityLab('Ashgabat', 17.4, 0, 'Asjabad')],
  card: { name: 'Récord Guinness', sub: 'año 2013', flag: 'TKM', t0: 17.5, num: { v: 543, suf: ' edificios', t: 19.68 } }
});
// 9 mármol blanco: 4.500.000 m²
shot(21.04, {
  cam: gv([58.5, 38.1, 0.7, 64, 160], [58.3, 38.05, 0.6, 68, 200]),
  up(p, t) { showProps('city', 0, 0.014, 1); showProps('green', 0, 0.022, 1); },
  labels: t => [{ text: 'Mármol blanco', pos: onG(58.36, 37.98, H0 + 0.06), cls: 'state', t: 21.5 }],
  card: { name: 'Mármol blanco', sub: 'en las fachadas', flag: 'TKM', t0: 21.1, rows: [{ n: 'Edificios', v: '543', t: 21.1 }], num: { v: 4500000, suf: ' m²', t: 22.72, dur: 1.0 } }
});
// 10 la ciudad de mármol más densa del mundo, en medio del desierto
shot(24.80, {
  cam: gv([58.38, 37.9, 0.9, 40, 0], [58.6, 38.6, 3.8, 22, 0]),
  up(p, t) { showProps('city', 0, 0.014, 1); showProps('dunes', 0, 0.04, 1); showProps('green', 0, 0.022, 1); },
  labels: t => [cityLab('Ashgabat', 24.9, 0, 'Asjabad'), { text: 'Desierto', pos: onG(59.4, 39.4, H0 + 0.08), cls: 'country', t: 26.8 }],
  card: { name: 'La más densa', sub: 'ciudad de mármol del mundo', flag: 'TKM', t0: 25.0 }
});
// 11 y eso no es lo más raro
shot(28.08, {
  cam: gv([62, 37, 14, 6, 0], [59.3, 39.2, 9.5, 14, 0]),
  up(p, t) { gold('tkm', liftAnim(t, 28.3, 0.2)); },
  labels: t => [{ text: '?', pos: onG(59.3, 39.2, H0 + 0.5 + 0.05 * Math.sin(t * 9)), cls: 'gold q', t: 28.6 }],
  card: null
});
// 12 1995: la ONU lo reconoce neutral
shot(29.92, {
  cam: gv([59.3, 37.8, 10, 18, -10], [59.3, 38.4, 8.5, 26, 10]),
  up(p, t) { gold('tkm', 0.12); showShield(eback(ramp(t, 31.6, 32.3)), t); placeFlag(FLAGS.TKM, 58.4, 40.6, R + H0 + 0.12, t, 1.4); },
  labels: t => [{ text: 'NEUTRAL', pos: onG(59.3, 39.2, H0 + 1.1), cls: 'gold big', t: 33.1 }].concat(NEIGH(30.2)),
  card: { name: 'ONU', sub: 'país permanentemente neutral', flag: 'TKM', t0: 30.0, year: { v: '1995', t: 30.08 } }
});
// 13 no entra en alianzas militares con nadie
shot(34.48, {
  cam: gv([59.3, 37.5, 11, 22, 0], [59.6, 38.0, 12, 26, 0]),
  up(p, t) { gold('tkm', 0.12); showShield(1, t); showArmy(t, 34.48); },
  labels: t => [{ text: 'Sin alianzas', pos: onG(59.3, 39.2, H0 + 1.0), cls: 'gold', t: 35.1 }],
  card: { name: 'Sin alianzas', sub: 'militares con nadie', flag: 'TKM', t0: 34.6 }
});
// 14 un país entero que decidió no pelear nunca
shot(36.80, {
  cam: gv([58.0, 38.6, 3.3, 52, -40], [58.6, 38.9, 2.9, 58, -10]),
  up(p, t) { gold('tkm', 0.08); placeFlag(FLAGS.TKM, 58.9, 39.4, R + H0 + 0.08, t, 1.1); showProps('dunes', 0.08, 0.04, 1); },
  labels: t => [cityLab('Ashgabat', 37.0, 0.08, 'Asjabad')],
  card: { name: 'Nunca pelear', sub: 'un país entero', flag: 'TKM', t0: 37.0 }
});
// 15 falta lo mejor
shot(39.44, {
  cam: gv([58.0, 37.0, 6.5, 20, 0], [DAR[0], DAR[1] - 0.6, 2.4, 40, 0]),
  up(p, t) { showProps('dunes', 0, 0.04, 1); showCrater(t, 1.1, CR_SCALE * 3); },
  labels: t => [{ text: '?', pos: onG(DAR[0], DAR[1], H0 + 0.35), cls: 'gold q', t: 39.6 }],
  card: null
});
// 16 a 260 kilómetros de la capital
shot(40.64, {
  cam: gv([58.2, 38.5, 4.6, 26, -15], [58.45, 39.1, 4.0, 32, 0]),
  up(p, t) { showProps('dunes', 0, 0.04, 1); showCrater(t, 1.1, CR_SCALE * 3); arc.visible = true; arc.geometry.dispose(); arc.geometry = arcGeo(ASH, DAR, ramp(t, 40.8, 41.9)); },
  labels: t => [cityLab('Ashgabat', 40.7, 0, 'Asjabad'), darLab(41.8, 0.25)],
  card: { name: 'Asjabad → Darvaza', sub: 'distancia', flag: 'TKM', t0: 40.7, num: { v: 260, suf: ' km', t: 40.88, dur: 0.8 } }
});
// 17 cráter de 70 metros que arde hace décadas: la Puerta del Infierno
shot(42.80, {
  cam: gv([DAR[0] - 0.1, DAR[1] + 0.06, 0.32, 58, 115], [DAR[0] - 0.05, DAR[1] + 0.03, 0.22, 64, 150]),
  up(p, t) { showCrater(t, 1.25); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [darLab(45.3, 0.06, 'Puerta del Infierno')],
  card: { name: 'Puerta del Infierno', sub: 'cráter que arde hace décadas', flag: 'TKM', t0: 42.9, num: { v: 70, suf: ' m de diámetro', t: 43.36, dur: 0.6 } }
});
// 18 todos repiten que lo prendieron en 1971
shot(46.56, {
  cam: gv([DAR[0] + 0.25, DAR[1] - 0.3, 1.2, 40, -40], [DAR[0] + 0.1, DAR[1] - 0.12, 0.8, 46, -20]),
  up(p, t) { showCrater(t, 1.0); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [darLab(46.7, 0.06)],
  card: { name: 'El mito', sub: '"lo prendieron en…"', flag: 'TKM', t0: 46.7, year: { v: '1971', t: 48.24, strike: 49.1 } }
});
// 19 los satélites dicen otra cosa: 1988
shot(49.60, {
  cam: p => { const k = ease(p); const tgt = dir(DAR[0] - 1.2 + k * 0.6, DAR[1] + 0.6, V3()).multiplyScalar(R + 0.45); const up = dir(DAR[0], DAR[1]); const side = V3(0, 1, 0).cross(up).normalize(); return { pos: tgt.clone().add(side.multiplyScalar(lerp(2.4, 2.0, k))).add(up.clone().multiplyScalar(0.25)).add(V3(0, -0.5, 0)), look: tgt, up }; },
  up(p, t) { showSat(t, 49.6); showCrater(t, t < 51.3 ? 0.0 : eout(ramp(t, 51.3, 52.2)) * 1.1, CR_SCALE * 3); showProps('dunes', 0, 0.04, 1); },
  labels: t => [darLab(50.2, 0.2)],
  card: { name: 'Los satélites', sub: 'el fuego empezó en', flag: 'TKM', t0: 49.8, year: { v: '1988', t: 52.16 }, rows: [{ n: '1971', v: '✗', t: 50.3 }] }
});
// 20 …y ahora se está apagando
shot(53.44, {
  cam: gv([DAR[0] + 0.08, DAR[1] - 0.1, 0.36, 48, -60], [DAR[0] + 0.03, DAR[1] - 0.05, 0.3, 52, -80]),
  up(p, t) { showCrater(t, lerp(1.15, 0.3, ease(ramp(t, 53.5, 54.7)))); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [],
  card: { name: 'Se está apagando', sub: 'Puerta del Infierno', flag: 'TKM', t0: 53.5 }
});
// 21 en 2025 ya ardía un tercio
shot(54.80, {
  cam: gv([DAR[0], DAR[1] - 0.2, 0.65, 40, 10], [DAR[0], DAR[1] - 0.12, 0.5, 46, -10]),
  up(p, t) { showCrater(t, 0.33); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [darLab(55.0, 0.04)],
  card: { name: 'En 2025', sub: 'arde ≈ 1/3 de lo de antes', flag: 'TKM', pie: t => 100 - 67 * eout(ramp(t, 56.4, 57.2)), t0: 54.9 }
});
// 22 ¿irías a verla antes de que se apague? (vuelve al cráter: bucle)
shot(57.62, {
  cam: p => { const k = ease(p); const near = globeView(DAR[0] - 0.05, DAR[1] - 0.12, 0.75, 32, 0), far = globeView(59.3, 39.0, 9, 10, 0); return k < 0.5 ? globeView(lonLerp(DAR[0], 59.3, ease(k * 2)), lerp(DAR[1] - 0.05, 39.0, ease(k * 2)), lerp(0.5, 9, ease(k * 2)), lerp(44, 10, ease(k * 2)), 0) : globeView(lonLerp(59.3, DAR[0] - 0.05, ease(k * 2 - 1)), lerp(39.0, DAR[1] - 0.12, ease(k * 2 - 1)), lerp(9, 0.75, ease(k * 2 - 1)), lerp(10, 32, ease(k * 2 - 1)), 0); },
  up(p, t) { showCrater(t, 0.38); showProps('cdunes', 0, 0.016, 1); },
  labels: t => [],
  card: { name: '¿Irías a verla?', sub: 'antes de que se apague · comenta ↓', flag: 'TKM', t0: 57.8 }
});
SH.forEach((s, i) => s.t1 = i + 1 < SH.length ? SH[i + 1].t0 : window.DUR + 0.1);

// =====================================================================
// frame driver
// =====================================================================
window.setFrame = function (f) {
  const t = f / FPS;
  let si = 0; for (let i = 0; i < SH.length; i++) if (t >= SH[i].t0) si = i;
  const S = SH[si]; const p = clamp((t - S.t0) / (S.t1 - S.t0));
  globe.visible = true;
  hideDynamic();
  const c = S.cam(p);
  const kf = (t - S.t0) * FPS; const punch = kf < 6 ? (1 - kf / 6) : 0;
  camera.position.copy(c.pos); camera.up.copy(c.up); camera.lookAt(c.look);
  camera.near = Math.max(0.004, c.pos.distanceTo(c.look) * 0.02); camera.fov = 40 * (1 - 0.08 * punch * punch); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  S.up && S.up(p, t, f);
  // lights follow camera
  const dist = c.pos.distanceTo(c.look);
  const right = V3().setFromMatrixColumn(camera.matrixWorld, 0), upv = V3().setFromMatrixColumn(camera.matrixWorld, 1), back = V3().setFromMatrixColumn(camera.matrixWorld, 2);
  sun.target.position.copy(c.look); sun.position.copy(c.look).add(right.multiplyScalar(-0.55 * dist)).add(upv.multiplyScalar(0.75 * dist)).add(back.multiplyScalar(0.6 * dist));
  const sc = sun.shadow.camera, sz = Math.max(0.25, dist * 0.75); sc.left = -sz; sc.right = sz; sc.top = sz; sc.bottom = -sz; sc.near = dist * 0.05; sc.far = dist * 4; sc.updateProjectionMatrix();
  // overlay
  hook(t); captions(t);
  card(S.card, t);
  const L = (S.labels ? S.labels(t) : []).map(l => l.city ? { ...l, pos: showCity(l.city, l.lift || 0, Math.max(0.6, dist / 9)) } : l);
  labels(L, t);
  effect.render(scene, camera);
  const img = document.getElementById('shot');
  img.src = canvas.toDataURL('image/jpeg', 0.96);
  return img.decode().then(() => si);
};
window.ready = true;
