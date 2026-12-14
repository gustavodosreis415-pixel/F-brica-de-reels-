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
const SS = +(new URLSearchParams(location.search).get('ss') || 1); // supersampling: 2 = dibuja a 2160x3840
renderer.setPixelRatio(SS); renderer.setSize(W, H, false);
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
const SPECIAL = { ama: 'BRA:Amazonas', ala: 'USA:Alaska', qld: 'AUS:Queensland', nun: 'CAN:Nunavut', grl: 'GRL', kra: 'RUS:Krasnoyarsk', wa: 'AUS:Western Australia', sak: 'RUS:Sakha (Yakutia)', dnk: 'DNK' };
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
  PIECES.ama.goldR = 0;
}
// comparison copies (slabs that fly over the globe)
const CMP = {};
for (const [k, c] of [['COL', 0x3a6fd8], ['VEN', 0xd8473a], ['MEX', 0x2f9b52]]) {
  const grp = new THREE.Group(); globe.add(grp);
  const p = new Piece(REG['CMP_' + k], c, { slab: 0.06, parent: grp });
  p.mesh.material = M(c, { opacity: 0.82, thick: 0.0045 });
  CMP[k] = { grp, p, from: dir(REG['CMP_' + k].c[0], REG['CMP_' + k].c[1]) };
}
function slerpTo(grp, from, to, k) { const q = new THREE.Quaternion().setFromUnitVectors(from, to); grp.quaternion.identity().slerp(q, k); }

// ---------- flags ----------
const flagTex = {}, flagURL = {};
function ftex(code) { if (!flagTex[code]) { const cv = drawFlag(code); flagTex[code] = new THREE.CanvasTexture(cv); flagTex[code].colorSpace = THREE.SRGBColorSpace; flagURL[code] = cv.toDataURL(); } return flagTex[code]; }
['BRA', 'USA', 'AUS', 'CAN', 'DNK', 'GRL', 'RUS', 'COL', 'VEN', 'MEX', 'CHN', 'IND', 'ARG', 'SAKHA'].forEach(ftex);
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
const FLAGS = {};
['BRA', 'USA', 'AUS', 'CAN', 'DNK', 'GRL', 'RUS', 'COL', 'VEN', 'MEX'].forEach(c => FLAGS[c] = makeFlag(c));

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
    const off = { jungle: [1.0, 0.45], pine: [1.25, 0.35], rock: [0.5, 0], reef: [0.2, 0], ice: [0.35, 0], peak: [0.8, 0], pillar: [2, 0] }[P.kind];
    const sxy = P.kind === 'reef' ? [1.6, 0.35] : P.kind === 'rock' ? [1, 0.55] : [1, 1];
    _p.copy(_d).multiplyScalar(base + off[0] * s * sxy[1]); _s.set(s * sxy[0], s * sxy[1], s * sxy[0]); _m.compose(_p, _q, _s); P.A.setMatrixAt(i, _m);
    if (P.B) {
      if (P.kind === 'peak') { _p.copy(_d).multiplyScalar(base + 1.24 * s); _s.set(s, s, s); }
      else { _p.copy(_d).multiplyScalar(base + 0.5 * s * 0.6); _s.set(s * 0.6, s * 0.6, s * 0.6); }
      _m.compose(_p, _q, _s); P.B.setMatrixAt(i, _m);
    }
  });
  P.A.instanceMatrix.needsUpdate = true; if (P.B) P.B.instanceMatrix.needsUpdate = true;
}
propSet('amazonas', GEO.props.amazonas, 'jungle');
propSet('krasno', GEO.props.krasno, 'pine');
propSet('sakha', GEO.props.sakha, 'pine');
propSet('wa', GEO.props.wa, 'rock');
propSet('peaks', [[-151.0, 63.07], [-152.5, 62.6], [-149.5, 63.3], [-147.5, 63.4], [-153.8, 61.8], [-145.5, 63.0], [-141.5, 61.3], [-143.5, 61.6], [-150.5, 68.2], [-155, 67.9], [-146, 68.3]], 'peak');
{
  const reef = []; const r = rng(9);
  for (let i = 0; i < 70; i++) { const t = i / 69; reef.push([lerp(143.6, 153.0, t) + (r() - 0.3) * 0.8 + (t < 0.5 ? 0.6 : 0), lerp(-10.8, -24.2, t) + (r() - .5) * 0.6]); }
  propSet('reef', reef, 'reef');
  const ice = []; const g = REG.GRL; const cx = g.c[0], cy = g.c[1];
  g.rings[0].forEach((v, i, a) => { if (i % 2 || (i / 2) % 9) return; const lon = a[i], lat = a[i + 1]; const k = 1.0 + r() * 0.5; ice.push([cx + (lon - cx) * k + (r() - .5), cy + (lat - cy) * (1 + (k - 1) * 0.4)]); });
  propSet('ice', ice.filter(p => p[1] < 80), 'ice');
  const pil = []; for (let i = 0; i < 16; i++) pil.push([127.2 + i * 0.12 + r() * 0.05, 61.0 + Math.sin(i) * 0.1 + r() * 0.08]);
  propSet('pillars', pil, 'pillar');
}
function hideDynamic() {
  Object.values(FLAGS).forEach(f => f.visible = false);
  Object.values(cityMarkers).forEach(g => g.visible = false);
  Object.values(PROPS).forEach(P => { P.A.visible = false; if (P.B) P.B.visible = false; });
  for (const k in PIECES) { PIECES[k].setLift(0); PIECES[k].mesh.material = PIECES[k].baseMat; }
  for (const k in CMP) { CMP[k].grp.visible = false; CMP[k].grp.quaternion.identity(); }
  arc.visible = false;
}
function gold(k, lift) { PIECES[k].mesh.material = M(GOLD, { thick: 0.0048 }); PIECES[k].setLift(lift); }

// arc line Greenland -> Denmark
const arc = new THREE.Mesh(new THREE.BufferGeometry(), M(0xFFD23F, { basic: true, noOutline: true })); globe.add(arc); arc.visible = false;
function arcGeo(a, b, k) {
  const pts = []; const da = dir(a[0], a[1]), db = dir(b[0], b[1]);
  for (let i = 0; i <= 60 * k; i++) { const t = i / 60; const v = da.clone().lerp(db, t).normalize(); pts.push(v.multiplyScalar(R + H0 + 0.05 + Math.sin(t * Math.PI) * 1.6)); }
  if (pts.length < 2) return new THREE.BufferGeometry();
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.035, 6);
}

// =====================================================================
// BARS
// =====================================================================
function makeBars(items, scale, spacing) {
  const g = new THREE.Group(); g.visible = false; scene.add(g);
  const floor = mesh(new THREE.CylinderGeometry(60, 60, 0.4, 64), M(0x163056), 0, -0.2, 0, g);
  for (let i = -30; i <= 30; i += 2) { mesh(new THREE.BoxGeometry(120, 0.02, 0.04), M(0x24467a, { basic: true, noOutline: true }), 0, 0.01, i, g); mesh(new THREE.BoxGeometry(0.04, 0.02, 120), M(0x24467a, { basic: true, noOutline: true }), i, 0.01, 0, g); }
  const bars = items.map((it, i) => {
    const x = i * spacing + (it.gap || 0);
    const h = it.v * scale;
    const bm = mesh(new RoundedBoxGeometry(1.3, 1, 1.3, 3, 0.12), M(it.gold ? GOLD : it.col || 0x8fb3d9, it.gold ? { thick: 0.005 } : {}), x, 0, 0, g);
    const fl = makeFlag(it.flag); g.add(fl); fl.userData.inner.scale.setScalar(1.6);
    return { it, x, h, bm, fl };
  });
  return { g, bars };
}
const STATE_BARS = makeBars([
  { n: 'Sajá', v: 3.084, flag: 'RUS' }, { n: 'Australia Occ.', v: 2.643, flag: 'AUS' }, { n: 'Krasnoyarsk', v: 2.367, flag: 'RUS' }, { n: 'Groenlandia', v: 2.166, flag: 'GRL' },
  { n: 'Nunavut', v: 2.093, flag: 'CAN' }, { n: 'Queensland', v: 1.852, flag: 'AUS' }, { n: 'Alaska', v: 1.718, flag: 'USA', gold: true }, { n: 'Amazonas', v: 1.559, flag: 'BRA', col: 0x9aa3ad, gap: 1.6 }], 2.1, 2.2);
const fence = mesh(new THREE.BoxGeometry(0.06, 4.6, 2.2), M(0xd7262e, { opacity: 0.55, depthWrite: false }), 6 * 2.2 + 1.9, 2.3, 0, STATE_BARS.g);
const COUNTRY_BARS = makeBars([
  { n: 'Rusia', v: 17.10, flag: 'RUS' }, { n: 'Canadá', v: 9.98, flag: 'CAN' }, { n: 'EE.UU.', v: 9.83, flag: 'USA' }, { n: 'China', v: 9.60, flag: 'CHN' }, { n: 'Brasil', v: 8.52, flag: 'BRA' },
  { n: 'Australia', v: 7.69, flag: 'AUS' }, { n: 'India', v: 3.29, flag: 'IND' }, { n: 'Sajá', v: 3.08, flag: 'SAKHA', gold: true }, { n: 'Argentina', v: 2.78, flag: 'ARG' }], 0.5, 2.2);
function updateBars(B, t, grow, extra = {}) {
  B.g.visible = true;
  B.bars.forEach((b, i) => {
    const k = eout(clamp(grow * 1.8 - i * 0.1));
    let h = Math.max(b.h * k, 0.02);
    if (extra.drop && b.it.col) h = Math.max(h * (1 - 0.0 * extra.drop), 0.02);
    b.bm.scale.set(1, h, 1); b.bm.position.y = h / 2; b.bm.position.x = b.x;
    b.fl.visible = k > 0.05; b.fl.position.set(b.x, h, 0); b.fl.quaternion.identity(); b.fl.scale.setScalar(1);
    const lc = b.fl.worldToLocal(camera.position.clone()); b.fl.userData.inner.rotation.y = Math.atan2(lc.x, lc.z) - 0.7;
    const c = b.fl.userData.cloth, bb = c.userData.base, p = c.geometry.attributes.position.array;
    for (let j = 0; j < p.length; j += 3) { const x = bb[j]; p[j + 2] = Math.sin(x * 14 - t * 7 - i) * 0.035 * (x / 0.48); }
    c.geometry.attributes.position.needsUpdate = true;
  });
}

// =====================================================================
// overlay
// =====================================================================
const capEl = document.getElementById('cap'), hookEl = document.getElementById('hook'), cardEl = document.getElementById('card'), labsEl = document.getElementById('labs');
const WORDS = window.WORDS;
const KEY = new Set(['¿alaska', 'grande', 'séptimo.', 'amazonas,', 'brasil,', 'colombia', 'venezuela,', 'top', 'alaska,', 'queensland,', 'australia,', 'nunavut,', 'canadá,', 'méxico', 'groenlandia,', 'dinamarca.', 'krasnoyarsk,', 'rusia,', 'occidental,', 'tercio', 'sajá,', 'octavo', 'comenta.', 'millones,', 'país,']);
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
  if (t < 2.72) ci = -1; // hook title carries the first line
  if (ci !== lastCap) { lastCap = ci; capEl.innerHTML = ci < 0 ? '' : cards[ci].map(k => `<span class="w${k === cardHL[ci] ? ' hl' : ''}">${WORDS[k][0].replace(/,$/, '')}</span>`).join(' '); }
  if (ci >= 0) { const k = (t - cardTimes[ci][0]) * 30; capEl.style.transform = `scale(${k < 3 ? lerp(0.88, 1.04, k / 3) : k < 6 ? lerp(1.04, 1, (k - 3) / 3) : 1})`; }
}
function hook(t) {
  if (t < 2.72) { const k = t * 30; hookEl.innerHTML = `<div class="l1 stroke">¿ALASKA ES EL<br><b>MÁS GRANDE?</b></div>`; hookEl.style.transform = `scale(${k < 4 ? lerp(0.6, 1.06, k / 4) : k < 8 ? lerp(1.06, 1, (k - 4) / 4) : 1})`; hookEl.style.opacity = t > 2.5 ? (2.72 - t) / 0.22 : 1; }
  else hookEl.innerHTML = '';
}
const fmt = n => Math.round(n).toLocaleString('de-DE');
function card(spec, t) {
  if (!spec) { cardEl.style.display = 'none'; return; }
  cardEl.style.display = 'flex';
  const k = (t - spec.t0) * 30; cardEl.style.transform = `translateX(${k < 6 ? lerp(-40, 0, eout(k / 6)) : 0}px)`; cardEl.style.opacity = clamp(k / 4);
  let km = '';
  if (spec.km && t >= (spec.kt ?? spec.t0) - 0.05) { const v = spec.km * eout(ramp(t, spec.kt ?? spec.t0, (spec.kt ?? spec.t0) + 1.2)); km = `<div class="km">${fmt(v)} km²</div>`; }
  const rows = (spec.rows || []).filter(r => t >= (r.t ?? 0)).map(r => `<div class="row"><img src="${flagURL[r.flag]}">${r.n} <b>${r.v}</b></div>`).join('');
  cardEl.innerHTML = (spec.rk ? `<div class="rk ${spec.out ? 'out' : ''}">${spec.rk}</div>` : '') + (spec.pie ? `<div class="pie" style="background:conic-gradient(#F4B63F 0 ${spec.pie}%, #cfd6df ${spec.pie}% 100%)"></div>` : '') +
    `<div><div class="nm">${spec.flag ? `<img src="${flagURL[spec.flag]}">` : ''}${spec.name}</div>${spec.sub ? `<div class="sub">${spec.sub}</div>` : ''}${km}${rows}</div>`;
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

// =====================================================================
// SHOTS
// =====================================================================
const SH = []; function shot(t0, o) { SH.push({ t0, ...o }); }
const cityLab = (n, t, lift = 0, txt) => ({ city: n, lift, text: txt || n.replace('Bogota', 'Bogotá').replace('Moscow', 'Moscú').replace('Mexico City', 'Ciudad de México').replace('København', 'Copenhague'), cls: 'city' + (CITY[n] && CITY[n].cap ? ' cap' : ''), t });
const ctry = (text, lon, lat, t) => ({ text, pos: onG(lon, lat, H0 + 0.05), cls: 'country', t });
const CARDS = {
  ama: { name: 'Amazonas', sub: 'Brasil', flag: 'BRA', km: 1559000 },
  ala: { rk: '#7', name: 'Alaska', sub: 'Estados Unidos', flag: 'USA', km: 1718000 },
  qld: { rk: '#6', name: 'Queensland', sub: 'Australia', flag: 'AUS', km: 1852000 },
  nun: { rk: '#5', name: 'Nunavut', sub: 'Canadá', flag: 'CAN', km: 2093000 },
  grl: { rk: '#4', name: 'Groenlandia', sub: 'Dinamarca', flag: 'GRL', km: 2166000 },
  kra: { rk: '#3', name: 'Krasnoyarsk', sub: 'Rusia', flag: 'RUS', km: 2367000 },
  wa: { rk: '#2', name: 'Australia Occidental', sub: 'Australia', flag: 'AUS', km: 2643000 },
  sak: { rk: '#1', name: 'Rep. de Sajá', sub: 'Rusia', flag: 'RUS', km: 3084000 },
};
const liftAnim = (t, t0, hi = 0.32) => hi * eback(ramp(t, t0, t0 + 0.5)) + Math.sin(t * 2.2) * 0.012;

// 1 hook: Alaska rises
shot(0, {
  set: 'globe', cam: gv([-150, 62, 9.5, 22, -10], [-152, 63, 8.2, 28, 0]),
  up(p, t) { gold('ala', liftAnim(t, 0.15)); placeFlag(FLAGS.USA, -152, 64.5, R + H0 + PIECES.ala.lift, t, 1.4); },
  labels: t => [cityLab('Anchorage', 0.5, PIECES.ala.lift), cityLab('Juneau', 0.7, 0), ctry('CANADÁ', -125, 60, 0.6)]
});
// 2 bars: Alaska is only 7th
shot(2.72, {
  set: 'sbars', cam: p => { const k = ease(p); return { pos: V3(lerp(-7, -1, k), lerp(10, 8.5, k), lerp(15, 13, k)), look: V3(lerp(8, 12.5, k), 2.4, 0), up: V3(0, 1, 0) }; },
  up(p, t) { updateBars(STATE_BARS, t, ramp(t, 2.72, 3.5)); fence.visible = false; },
  labels: t => barLabels(STATE_BARS, t, 2.9, 7),
  card: { rk: '#7', name: 'Alaska', sub: 'apenas el 7º', flag: 'USA', t0: 3.3 }
});
// 3 Amazonas in Brasil (wide)
shot(4.88, {
  set: 'globe', cam: gv([-56, -12, 17, 12, 0], [-60, -8, 14.5, 16, 0]),
  up(p, t) { gold('ama', liftAnim(t, 5.25)); placeFlag(FLAGS.BRA, -64.5, -4.5, R + H0 + PIECES.ama.lift, t, 1.6); },
  labels: t => [cityLab('Manaus', 5.6, PIECES.ama.lift), cityLab('Brasília', 6.1), ctry('BRASIL', -48, -14, 5.0), ctry('PERÚ', -75, -9.5, 5.2), ctry('COLOMBIA', -73, 4, 5.2), ctry('BOLIVIA', -64.5, -17, 5.2)],
  card: { ...CARDS.ama, km: 0, t0: 5.3 }
});
// 4 Amazonas close: area, jungle, river
shot(6.80, {
  set: 'globe', cam: gv([-62, -7.5, 7.2, 32, -15], [-64.5, -6, 6.2, 38, 10]),
  up(p, t) { gold('ama', 0); showProps('amazonas', 0, 0.075, ramp(t, 6.85, 7.8)); },
  labels: t => [cityLab('Manaus', 6.9), { text: 'Río Amazonas', pos: onG(-58.2, -2.9, H0 + 0.05), cls: 'city', t: 7.4 }],
  card: { ...CARDS.ama, t0: 6.8, kt: 6.8 }
});
// 5 bigger than Colombia and Venezuela (each fits inside)
shot(10.24, {
  set: 'globe', cam: gv([-67, -1, 12.5, 18, 0], [-66, -1.5, 11.5, 20, 0]),
  up(p, t) {
    gold('ama', 0.12);
    const A = dir(-64.6, -4.3);
    const c = CMP.COL, v = CMP.VEN;
    c.grp.visible = t < 11.75; c.p.setLift(0.22 + 0.05 * eback(ramp(t, 10.3, 10.6)));
    slerpTo(c.grp, c.from, A, ease(ramp(t, 10.75, 11.35)));
    v.grp.visible = t > 11.5; v.p.setLift(0.27);
    slerpTo(v.grp, v.from, dir(-63.4, -4.6), ease(ramp(t, 11.65, 12.2)));
  },
  labels: t => [{ text: 'Colombia', pos: CMP.COL.grp.localToWorld(onG(REG.CMP_COL.c[0], REG.CMP_COL.c[1], H0 + 0.35)), cls: 'blue', t: 10.3, t1: 11.75 },
  { text: 'Venezuela', pos: CMP.VEN.grp.localToWorld(onG(REG.CMP_VEN.c[0], REG.CMP_VEN.c[1], H0 + 0.35)), cls: 'red', t: 11.5 }, ctry('AMAZONAS', -64.6, -6.8, 10.3)],
  card: { name: 'Amazonas', flag: 'BRA', sub: '1.559.000 km²', t0: 10.24, rows: [{ flag: 'COL', n: 'Colombia', v: '1.142.000', t: 10.5 }, { flag: 'VEN', n: 'Venezuela', v: '916.000', t: 11.6 }] }
});
// 6 not in top 7
shot(12.32, {
  set: 'sbars', cam: p => { const k = ease(p); return { pos: V3(lerp(2, 4, k), 8.5, lerp(17, 16, k)), look: V3(lerp(13.5, 14.5, k), 2.2, 0), up: V3(0, 1, 0) }; },
  up(p, t) { updateBars(STATE_BARS, t, 1); fence.visible = true; fence.scale.y = eout(ramp(t, 12.9, 13.4)); },
  labels: t => barLabels(STATE_BARS, t, 12.3, 7).concat([{ text: 'TOP 7', pos: V3(6 * 2.2 + 1.9, 5.2, 0), cls: 'red', t: 13.0, globe: false }]),
  card: { rk: '—', out: true, name: 'Amazonas', sub: 'fuera del top 7', flag: 'BRA', t0: 13.5 }
});
// 7 #7 Alaska wide
shot(14.48, {
  set: 'globe', cam: gv([-128, 56, 17, 12, 0], [-140, 60, 14.5, 18, 0]),
  up(p, t) { gold('ala', liftAnim(t, 14.9)); placeFlag(FLAGS.USA, -152, 64.5, R + H0 + PIECES.ala.lift, t, 1.6); },
  labels: t => [ctry('CANADÁ', -110, 58, 14.6), ctry('EE.UU.', -100, 41, 14.6), cityLab('Anchorage', 15.4, PIECES.ala.lift)],
  card: { ...CARDS.ala, t0: 14.9, kt: 16.2 }
});
// 8 Alaska close: mountains, Yukon
shot(16.24, {
  set: 'globe', cam: gv([-150, 61.5, 7.5, 34, -20], [-151, 62.5, 6.6, 40, 0]),
  up(p, t) { gold('ala', 0); showProps('peaks', 0, 0.16, ramp(t, 16.3, 17.2)); },
  labels: t => [cityLab('Anchorage', 16.4), cityLab('Fairbanks', 16.6), cityLab('Juneau', 16.8), { text: 'Denali', pos: onG(-151, 63.07, H0 + 0.45), cls: 'city', t: 17.2 }, { text: 'Río Yukón', pos: onG(-157.5, 64.7, H0 + 0.05), cls: 'city', t: 17.5 }],
  card: { ...CARDS.ala, t0: 14.9, kt: 16.2 }
});
// 9 #6 Queensland wide
shot(18.64, {
  set: 'globe', cam: gv([136, -27, 15.5, 10, 0], [139, -25, 13.5, 14, 0]),
  up(p, t) { gold('qld', liftAnim(t, 19.4)); placeFlag(FLAGS.AUS, 144.5, -22, R + H0 + PIECES.qld.lift, t, 1.6); },
  labels: t => [ctry('AUSTRALIA', 125, -27, 18.8), cityLab('Brisbane', 19.9, PIECES.qld.lift), cityLab('Sydney', 20.2), cityLab('Canberra', 20.4)],
  card: { ...CARDS.qld, t0: 19.4, kt: 21.2 }
});
// 10 Queensland close + reef
shot(21.28, {
  set: 'globe', cam: gv([146, -19, 7.6, 32, 15], [146.5, -20, 6.8, 38, 0]),
  up(p, t) { gold('qld', 0); showProps('reef', 0, 0.045, ramp(t, 21.4, 22.6)); },
  labels: t => [cityLab('Cairns', 21.4), cityLab('Brisbane', 21.6), { text: 'Gran Barrera de Coral', pos: onG(151.5, -18.5, 0.1), cls: 'city', t: 22.0 }],
  card: { ...CARDS.qld, t0: 19.4, kt: 21.2 }
});
// 11 #5 Nunavut
shot(23.84, {
  set: 'globe', cam: gv([-98, 58, 18, 10, 0], [-92, 63, 15.5, 16, 0]),
  up(p, t) { gold('nun', liftAnim(t, 24.6)); placeFlag(FLAGS.CAN, -95, 66.5, R + H0 + PIECES.nun.lift, t, 1.7); },
  labels: t => [ctry('CANADÁ', -112, 56, 24.0), ctry('GROENLANDIA', -42, 73, 24.2), cityLab('Iqaluit', 25.2, PIECES.nun.lift), cityLab('Ottawa', 25.4)],
  card: { ...CARDS.nun, t0: 24.6, kt: 26.5 }
});
// 12 bigger than all Mexico
shot(26.40, {
  set: 'globe', cam: gv([-100, 42, 24, 6, 0], [-95, 56, 19, 10, 0]),
  up(p, t) {
    gold('nun', 0.12); placeFlag(FLAGS.CAN, -95, 66.5, R + H0 + 0.12, t, 2.0);
    const m = CMP.MEX; m.grp.visible = true; m.p.setLift(0.24 + 0.05 * eback(ramp(t, 26.5, 26.9)));
    slerpTo(m.grp, m.from, dir(-92, 66.5), ease(ramp(t, 27.6, 28.9)));
  },
  labels: t => [{ text: 'México', pos: CMP.MEX.grp.localToWorld(onG(REG.CMP_MEX.c[0], REG.CMP_MEX.c[1], H0 + 0.4)), cls: 'green', t: 26.6 }, ctry('NUNAVUT', -80, 63, 26.5)],
  card: { name: 'Nunavut', flag: 'CAN', sub: 'más de 2 millones km²', t0: 26.4, rows: [{ flag: 'CAN', n: 'Nunavut', v: '2.093.000', t: 26.5 }, { flag: 'MEX', n: 'México', v: '1.964.000', t: 27.7 }] }
});
// 13 #4 Greenland wide
shot(29.60, {
  set: 'globe', cam: gv([-45, 66, 17, 8, 0], [-42, 70, 14.5, 14, 0]),
  up(p, t) { gold('grl', liftAnim(t, 30.4)); placeFlag(FLAGS.GRL, -40, 74, R + H0 + PIECES.grl.lift, t, 1.7); },
  labels: t => [ctry('CANADÁ', -100, 60, 29.7), ctry('ISLANDIA', -18.5, 64.8, 29.9), cityLab('Nuuk', 30.9, PIECES.grl.lift)],
  card: { ...CARDS.grl, t0: 30.4, kt: 31.4 }
});
// 14 Greenland close: ice
shot(31.44, {
  set: 'globe', cam: gv([-46, 66, 8.2, 34, 20], [-44, 68, 7.2, 40, 0]),
  up(p, t) { gold('grl', 0); showProps('ice', 0, 0.055, ramp(t, 31.5, 32.5)); },
  labels: t => [cityLab('Nuuk', 31.6), { text: 'Bahía de Baffin', pos: onG(-62, 72, 0.02), cls: 'country', t: 31.9 }],
  card: { ...CARDS.grl, t0: 30.4, kt: 31.4 }
});
// 15 belongs to Denmark
shot(33.76, {
  set: 'globe', cam: gv([-30, 64, 17, 10, 0], [-8, 60, 16, 12, 0]),
  up(p, t) {
    gold('grl', 0.15); PIECES.dnk.mesh.material = M(0xd7262e, { thick: 0.0048 }); PIECES.dnk.setLift(0.15 * eback(ramp(t, 34.3, 34.7)));
    placeFlag(FLAGS.GRL, -40, 74, R + H0 + 0.15, t, 1.7); placeFlag(FLAGS.DNK, 9.5, 56, R + H0 + PIECES.dnk.lift, t, 1.7);
    arc.visible = true; arc.geometry.dispose(); arc.geometry = arcGeo([-51.7, 64.2], [12.5, 55.7], ramp(t, 33.9, 34.9));
  },
  labels: t => [cityLab('Nuuk', 33.8), cityLab('København', 34.6), ctry('DINAMARCA', 9, 58.3, 34.5)],
  card: { name: 'Groenlandia', flag: 'GRL', sub: 'pertenece a', t0: 33.76, rows: [{ flag: 'DNK', n: 'Dinamarca', v: '', t: 34.5 }] }
});
// 16 #3 Krasnoyarsk wide
shot(35.52, {
  set: 'globe', cam: gv([88, 52, 20, 8, 0], [93, 60, 17, 14, 0]),
  up(p, t) { gold('kra', liftAnim(t, 36.3)); placeFlag(FLAGS.RUS, 94, 66, R + H0 + PIECES.kra.lift, t, 2.0); },
  labels: t => [ctry('RUSIA', 70, 60, 35.6), ctry('MONGOLIA', 103, 47, 35.8), ctry('CHINA', 95, 37, 35.9), cityLab('Krasnoyarsk', 36.9, PIECES.kra.lift), cityLab('Norilsk', 37.2, PIECES.kra.lift)],
  card: { ...CARDS.kra, t0: 36.3, kt: 38.3 }
});
// 17 Krasnoyarsk close: taiga + Yenisei
shot(38.32, {
  set: 'globe', cam: gv([92, 58, 9.5, 34, 0], [91, 62, 8.5, 40, 0]),
  up(p, t) { gold('kra', 0); showProps('krasno', 0, 0.072, ramp(t, 38.4, 39.4)); },
  labels: t => [cityLab('Krasnoyarsk', 38.5), cityLab('Norilsk', 38.8), { text: 'Río Yeniséi', pos: onG(86.5, 62.5, H0 + 0.05), cls: 'city', t: 39.3 }],
  card: { ...CARDS.kra, t0: 36.3, kt: 38.3 }
});
// 18 #2 Western Australia wide
shot(41.12, {
  set: 'globe', cam: gv([134, -28, 16, 8, 0], [128, -26, 14, 14, 0]),
  up(p, t) { gold('wa', liftAnim(t, 41.9)); placeFlag(FLAGS.AUS, 121.5, -25, R + H0 + PIECES.wa.lift, t, 1.7); },
  labels: t => [ctry('AUSTRALIA', 140, -24, 41.2), cityLab('Perth', 42.4, PIECES.wa.lift), cityLab('Canberra', 42.6)],
  card: { ...CARDS.wa, t0: 41.9, kt: 43.4 }
});
// 19 WA close: desert rocks
shot(43.36, {
  set: 'globe', cam: gv([120, -27, 8.5, 34, -15], [121.5, -25, 7.6, 40, 0]),
  up(p, t) { gold('wa', 0); showProps('wa', 0, 0.07, ramp(t, 43.4, 44.4)); },
  labels: t => [cityLab('Perth', 43.5), { text: 'Desierto', pos: onG(124, -24, H0 + 0.05), cls: 'country', t: 43.9 }],
  card: { ...CARDS.wa, t0: 41.9, kt: 43.4 }
});
// 20 one third of Australia
shot(45.84, {
  set: 'globe', cam: gv([133, -26, 13.5, 4, 0], [133, -26, 12.5, 6, 0]),
  up(p, t) { gold('wa', 0.2 + Math.sin(t * 2.2) * 0.01); placeFlag(FLAGS.AUS, 121.5, -25, R + H0 + 0.2, t, 1.6); },
  labels: t => [{ text: '1/3', pos: onG(122, -26, H0 + 0.4), cls: 'gold', t: 46.1 }, { text: '2/3', pos: onG(142, -26, H0 + 0.1), cls: '', t: 46.4 }],
  card: { name: 'Australia Occidental', flag: 'AUS', sub: '≈ 1/3 de Australia', pie: 34, t0: 45.9 }
});
// 21 #1 Sakha wide
shot(47.52, {
  set: 'globe', cam: gv([118, 55, 21, 8, 0], [124, 63, 17, 14, 0]),
  up(p, t) { gold('sak', liftAnim(t, 48.2)); placeFlag(FLAGS.RUS, 124, 66, R + H0 + PIECES.sak.lift, t, 2.0); },
  labels: t => [ctry('RUSIA', 100, 60, 47.6), ctry('CHINA', 115, 45, 47.8), ctry('MONGOLIA', 103, 47, 47.8), cityLab('Yakutsk', 49.6, PIECES.sak.lift)],
  card: { ...CARDS.sak, t0: 48.2, kt: 51.0 }
});
// 22 Sakha close: taiga, Lena river, Lena pillars
shot(50.96, {
  set: 'globe', cam: gv([126, 59, 9, 36, -10], [127, 61.5, 7.8, 42, 0]),
  up(p, t) { gold('sak', 0); showProps('sakha', 0, 0.072, ramp(t, 51.0, 52.0)); showProps('pillars', 0, 0.05, ramp(t, 51.6, 52.4)); },
  labels: t => [cityLab('Yakutsk', 51.1), { text: 'Río Lena', pos: onG(124.5, 63.5, H0 + 0.05), cls: 'city', t: 51.5 }, { text: 'Pilares del Lena', pos: onG(127.8, 60.85, H0 + 0.3), cls: 'city', t: 52.4 }],
  card: { ...CARDS.sak, t0: 48.2, kt: 51.0 }
});
// 23 would be 8th largest country
shot(54.32, {
  set: 'cbars', cam: p => { const k = ease(p); return { pos: V3(lerp(-8, 4, k), lerp(12, 7, k), lerp(16, 12, k)), look: V3(lerp(8, 15.4, k), lerp(3.5, 1.8, k), 0), up: V3(0, 1, 0) }; },
  up(p, t) { updateBars(COUNTRY_BARS, t, ramp(t, 54.35, 55.2)); },
  labels: t => barLabels(COUNTRY_BARS, t, 54.6, 7),
  card: { rk: '8º', name: 'Rep. de Sajá', sub: 'si fuera un país', flag: 'SAKHA', t0: 55.5 }
});
// 24 outro: all seven, ends on Alaska (loop)
shot(57.92, {
  set: 'globe', cam: p => { const k = ease(p); return globeView(lonLerp(125, -152, k), lerp(55, 62, k), lerp(26, 10, k), lerp(5, 22, k), lerp(0, -10, k)); },
  up(p, t) { ['sak', 'kra', 'nun', 'grl', 'ala'].forEach(k => gold(k, 0.3 + Math.sin(t * 2.2) * 0.012)); placeFlag(FLAGS.USA, -152, 64.5, R + H0 + 0.3, t, 1.6); },
  labels: t => [{ text: '#1', pos: onG(124, 64, 0.5), cls: 'state', t: 58.0 }, { text: '#3', pos: onG(94, 64, 0.5), cls: 'state', t: 58.0 }, { text: '#5', pos: onG(-90, 67, 0.5), cls: 'state', t: 58.0 }, { text: '#4', pos: onG(-40, 72, 0.5), cls: 'state', t: 58.0 }, { text: '#7', pos: onG(-150, 63, 0.5), cls: 'state', t: 58.0 }],
  card: { name: '¿Cuál te sorprendió?', sub: 'Comenta 👇', t0: 58.2 }
});
SH.forEach((s, i) => s.t1 = i + 1 < SH.length ? SH[i + 1].t0 : window.DUR + 0.1);

function barLabels(B, t, t0, gold7) {
  return B.bars.map((b, i) => ({ text: `${b.it.n}<small>${b.it.v.toFixed(B === COUNTRY_BARS ? 1 : 2).replace('.', ',')} M km²</small>`, pos: V3(b.x, -0.15, 1.0), cls: 'bar' + (b.it.gold ? ' gold' : ''), t: t0 + i * 0.08, globe: false }));
}

// =====================================================================
// frame driver
// =====================================================================
window.setFrame = function (f) {
  const t = f / FPS;
  let si = 0; for (let i = 0; i < SH.length; i++) if (t >= SH[i].t0) si = i;
  const S = SH[si]; const p = clamp((t - S.t0) / (S.t1 - S.t0));
  globe.visible = S.set === 'globe'; STATE_BARS.g.visible = S.set === 'sbars'; COUNTRY_BARS.g.visible = S.set === 'cbars';
  hideDynamic();
  const c = S.cam(p);
  const kf = (t - S.t0) * FPS; const punch = kf < 6 ? (1 - kf / 6) : 0;
  camera.position.copy(c.pos); camera.up.copy(c.up); camera.lookAt(c.look);
  camera.fov = 40 * (1 - 0.08 * punch * punch); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  S.up && S.up(p, t, f);
  // lights follow camera
  const dist = c.pos.distanceTo(c.look);
  const right = V3().setFromMatrixColumn(camera.matrixWorld, 0), upv = V3().setFromMatrixColumn(camera.matrixWorld, 1), back = V3().setFromMatrixColumn(camera.matrixWorld, 2);
  sun.target.position.copy(c.look); sun.position.copy(c.look).add(right.multiplyScalar(-0.55 * dist)).add(upv.multiplyScalar(0.75 * dist)).add(back.multiplyScalar(0.6 * dist));
  const sc = sun.shadow.camera, sz = Math.max(4, dist * 0.75); sc.left = -sz; sc.right = sz; sc.top = sz; sc.bottom = -sz; sc.near = 0.1; sc.far = dist * 4; sc.updateProjectionMatrix();
  // overlay
  hook(t); captions(t);
  card(S.card, t);
  const L = (S.labels ? S.labels(t) : []).map(l => l.city ? { ...l, pos: showCity(l.city, l.lift || 0, Math.max(0.6, dist / 9)) } : l);
  labels(L, t);
  effect.render(scene, camera);
  const img = document.getElementById('shot');
  img.src = canvas.toDataURL('image/jpeg', SS > 1 ? 0.97 : 0.96);
  return img.decode().then(() => si);
};
window.ready = true;
