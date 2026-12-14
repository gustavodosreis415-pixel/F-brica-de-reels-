import * as THREE from 'three';
import { OutlineEffect } from './outline.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawFlag, fleur } from './flags.js';

const W = 1080, H = 1920, FPS = 30;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const eout = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const ein = t => { t = clamp(t); return t * t * t; };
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
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0034, defaultColor: [0.05, 0.05, 0.08] }); effect.autoClear = true;
const scene = new THREE.Scene();
const SKY = new THREE.Color(0x9fd3f5);
scene.background = SKY.clone();
scene.fog = new THREE.Fog(SKY.getHex(), 100, 1000);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.001, 3000);
scene.add(camera);
const VIEW_SHIFT = 130;
camera.setViewOffset(W, H, 0, VIEW_SHIFT, W, H);

const gm = new THREE.DataTexture(new Uint8Array([135, 135, 135, 255, 200, 200, 200, 255, 255, 255, 255, 255]), 3, 1);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
const mats = {};
function M(color, o = {}) {
  const k = color + JSON.stringify(o); if (mats[k]) return mats[k];
  let m = o.basic ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshToonMaterial({ color, gradientMap: gm });
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.depthWrite ?? true; }
  if (o.side) m.side = o.side;
  if (o.noOutline) m.userData.outlineParameters = { visible: false };
  if (o.thick) m.userData.outlineParameters = { thickness: o.thick };
  if (o.flat) m.flatShading = true;
  return mats[k] = m;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }
const box = (w, h, d, c, x, y, z, p, o) => mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : M(c, o), x, y, z, p);
const rbox = (w, h, d, r, c, x, y, z, p) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), typeof c === 'object' ? c : M(c), x, y, z, p);
const cyl = (rt, rb, h, c, x, y, z, p, seg = 16, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'object' ? c : M(c, o), x, y, z, p);
const sph = (r, c, x, y, z, p, o) => mesh(new THREE.SphereGeometry(r, 18, 12), typeof c === 'object' ? c : M(c, o), x, y, z, p);
function cap(r, len, c, p) { return mesh(new THREE.CapsuleGeometry(r, len, 6, 12), typeof c === 'object' ? c : M(c), 0, 0, 0, p); }
function cvTex(cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const loader = new THREE.TextureLoader();
function ltex(url) { const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x5a6a50, 1.45); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 1.9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);

// =====================================================================
// TERRAIN (units: km; x east, z south, y up)
// =====================================================================
const HG = window.HGT;
function dec(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Float32Array(u.buffer); }
for (const k of ['eur', 'pyr', 'loc', 'near']) HG[k].arr = dec(HG[k].data);
function sampleH(k, x, z) { // meters
  const d = HG[k]; const fx = (x - d.x0) / (d.x1 - d.x0) * (d.w - 1), fz = (z - d.z0) / (d.z1 - d.z0) * (d.h - 1);
  if (fx < 0 || fz < 0 || fx > d.w - 1 || fz > d.h - 1) return null;
  const ix = Math.min(d.w - 2, Math.floor(fx)), iz = Math.min(d.h - 2, Math.floor(fz)), ax = fx - ix, az = fz - iz, A = d.arr;
  const a = A[iz * d.w + ix], b = A[iz * d.w + ix + 1], c = A[(iz + 1) * d.w + ix], e = A[(iz + 1) * d.w + ix + 1];
  return lerp(lerp(a, b, ax), lerp(c, e, ax), az);
}
const LOCEX = 1.5;
function terrain(k, tex, hole, holeY, mat) {
  const d = HG[k];
  const geo = new THREE.PlaneGeometry(d.x1 - d.x0, d.z1 - d.z0, d.w - 1, d.h - 1); geo.rotateX(-Math.PI / 2);
  geo.translate((d.x0 + d.x1) / 2, 0, (d.z0 + d.z1) / 2);
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    let y = d.arr[i] / 1000; const x = P.getX(i), z = P.getZ(i);
    if (hole && x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1) y = holeY;
    P.setY(i, y);
  }
  geo.computeVertexNormals();
  const m = mat || new THREE.MeshBasicMaterial({ map: tex });
  m.userData.outlineParameters = { visible: false };
  const me = new THREE.Mesh(geo, m); me.receiveShadow = true; scene.add(me);
  return me;
}
const shrink = (d, m) => ({ x0: d.x0 + m, x1: d.x1 - m, z0: d.z0 + m, z1: d.z1 - m });
const TEX = { eur: ltex('tex_eur.jpg'), pyr: ltex('tex_pyr.jpg'), loc: ltex('tex_loc.jpg'), old: ltex('tex_old.jpg') };
const T_EUR = terrain('eur', TEX.eur, shrink(HG.pyr, 12), -2.0);
T_EUR.position.y = -0.05;
const T_PYR = terrain('pyr', TEX.pyr, shrink(HG.loc, 0.35), -0.08);
// local terrain: lambert + old-map wipe
const U = { wipe: { value: -1 }, oldMap: { value: TEX.old } };
const locMat = new THREE.MeshLambertMaterial({ map: TEX.loc, emissive: 0xffffff, emissiveMap: TEX.loc, emissiveIntensity: 0.42 });
locMat.onBeforeCompile = sh => {
  sh.uniforms.oldMap = U.oldMap; sh.uniforms.wipe = U.wipe;
  sh.fragmentShader = 'uniform sampler2D oldMap; uniform float wipe;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#ifdef USE_MAP
  vec4 sdc = texture2D( map, vMapUv ); vec4 oc = texture2D( oldMap, vMapUv );
  float wk = smoothstep(wipe - 0.04, wipe + 0.04, vMapUv.x * 0.8 + (1.0 - vMapUv.y) * 0.2);
  float oldK = 1.0 - wk; diffuseColor *= mix(sdc, oc, oldK);
#endif`)
    .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
  vec4 emc = texture2D( emissiveMap, vEmissiveMapUv ); vec4 eoc = texture2D( oldMap, vEmissiveMapUv );
  float wk2 = smoothstep(wipe - 0.04, wipe + 0.04, vEmissiveMapUv.x * 0.8 + (1.0 - vEmissiveMapUv.y) * 0.2);
  totalEmissiveRadiance *= mix(emc.rgb, eoc.rgb * 1.25, 1.0 - wk2);
#endif`);
};
const T_LOC = terrain('loc', TEX.loc, shrink(HG.near, 0.03), -0.012, locMat);
const T_NEAR = terrain('near', TEX.loc, null, 0, locMat);
{ const uv = T_NEAR.geometry.attributes.uv, P = T_NEAR.geometry.attributes.position, d = HG.loc;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (P.getX(i) - d.x0) / (d.x1 - d.x0), 1 - (P.getZ(i) - d.z0) / (d.z1 - d.z0)); }
T_NEAR.castShadow = false; T_LOC.scale.y = LOCEX; T_NEAR.scale.y = LOCEX;
T_LOC.castShadow = false;

// water for local area
function streakTex(bg, fg, n = 70, seed = 3) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const g = cv.getContext('2d'); const r = rng(seed);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512); g.strokeStyle = fg; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = r() * 512, y = r() * 512, l = 20 + r() * 60; g.lineWidth = 2 + r() * 2; g.globalAlpha = 0.14 + r() * 0.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); g.beginPath(); g.moveTo(x - 512, y); g.lineTo(x - 512 + l, y); g.stroke(); }
  const t = cvTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const wTex = streakTex('#3f9ec0', '#bfe9f5', 26); wTex.repeat.set(160, 110);
const WATER = mesh(new THREE.PlaneGeometry(HG.loc.x1 - HG.loc.x0, HG.loc.z1 - HG.loc.z0), new THREE.MeshToonMaterial({ color: 0xffffff, map: wTex, gradientMap: gm }), (HG.loc.x0 + HG.loc.x1) / 2, 0.0006, (HG.loc.z0 + HG.loc.z1) / 2, scene);
WATER.rotation.x = -Math.PI / 2; WATER.castShadow = false; WATER.material.userData.outlineParameters = { visible: false };

// =====================================================================
// LOCAL SET (meters) — island at origin
// =====================================================================
const LOCAL = new THREE.Group(); LOCAL.scale.setScalar(0.001); scene.add(LOCAL);
const groundY = (xm, zm) => { const h = sampleH('near', xm / 1000, zm / 1000) ?? sampleH('loc', xm / 1000, zm / 1000); return h === null ? 0 : Math.max(0.6, h * LOCEX); };

// --- island ---
const ISL = new THREE.Group(); ISL.rotation.y = 0.058; LOCAL.add(ISL);
const ISL_LEN = 224;
function halfW(x) { const c = -18; const L = x < c ? 112 + c : 112 - c; const u = (x - c) / L; return 19 * Math.pow(clamp(1 - u * u), 0.55) * (x > c ? (1 - 0.25 * Math.max(0, u)) : 1); }
const islPts = [];
for (let i = 0; i <= 60; i++) { const x = -112 + 224 * i / 60; islPts.push([x, halfW(x)]); }
for (let i = 60; i >= 0; i--) { const x = -112 + 224 * i / 60; islPts.push([x, -halfW(x)]); }
function islandShape(filter) {
  const s = new THREE.Shape(); let first = true;
  islPts.forEach(p => { if (filter && !filter(p[0])) return; if (first) { s.moveTo(p[0], p[1]); first = false; } else s.lineTo(p[0], p[1]); });
  return s;
}
{
  const g = new THREE.ExtrudeGeometry(islandShape(), { depth: 4.0, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 1.4, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, -1.4, 0);
  const isl = new THREE.Mesh(g, [M(0x6fbf4a), M(0x9a9184)]); isl.receiveShadow = true; isl.castShadow = true; ISL.add(isl); ISL.userData.ground = isl;
}
const ISL_TOP = 3.2;
// grass tufts / path
const path = mesh(new THREE.ExtrudeGeometry(islandShape(), { depth: 0.05, bevelEnabled: false }), M(0x8dd05c), 0, 0, 0, ISL);
path.rotation.x = -Math.PI / 2; path.scale.set(0.97, 0.9, 1); path.position.y = ISL_TOP; path.castShadow = false;
path.material.userData.outlineParameters = { visible: false };
// trees on island (plane trees)
const islTrees = new THREE.Group(); ISL.add(islTrees);
{
  const r = rng(21);
  const greens = [0x3f9b3a, 0x52ad3e, 0x2f8a46, 0x67b84a];
  for (let i = 0; i < 26; i++) {
    const x = -96 + 192 * (i / 25) + (r() - 0.5) * 5; const hw = halfW(x) - 4; if (hw < 2) continue;
    const z = (r() * 2 - 1) * hw * 0.8; if (Math.abs(x) < 16 && Math.abs(z) < 12) continue; if (Math.abs(x - 38) < 13 || x < -80) continue;
    const s = 0.8 + r() * 0.5;
    const g = new THREE.Group(); g.position.set(x, ISL_TOP, z); g.scale.setScalar(s); islTrees.add(g);
    cyl(0.35, 0.55, 6, 0xb8a68a, 0, 3, 0, g, 7);
    const c = mesh(new THREE.IcosahedronGeometry(4.2, 1), M(greens[Math.floor(r() * 4)], { flat: true }), 0, 8.2, 0, g); c.scale.set(1, 0.85, 1); c.rotation.y = r() * 3;
    const c2 = mesh(new THREE.IcosahedronGeometry(2.8, 1), M(greens[Math.floor(r() * 4)], { flat: true }), (r() - 0.5) * 3, 10.5, (r() - 0.5) * 3, g);
  }
}
// monolith (commemorative stone)
const MONO = new THREE.Group(); MONO.position.set(0, ISL_TOP, 0); ISL.add(MONO);
{
  const st = M(0xd9d2c2), st2 = M(0xbfb6a3);
  box(7, 0.5, 7, st2, 0, 0.25, 0, MONO); box(5.4, 0.5, 5.4, st, 0, 0.75, 0, MONO); box(4, 0.5, 4, st2, 0, 1.25, 0, MONO);
  const p = mesh(new THREE.CylinderGeometry(0.95, 1.35, 4.2, 4), st, 0, 3.6, 0, MONO); p.rotation.y = Math.PI / 4;
  const tp = mesh(new THREE.CylinderGeometry(0.1, 1.05, 0.9, 4), st2, 0, 6.15, 0, MONO); tp.rotation.y = Math.PI / 4;
  // inscription plate
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320; const g = cv.getContext('2d');
  g.fillStyle = '#cfc6b2'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#6d6250';
  for (let i = 0; i < 9; i++) g.fillRect(40, 50 + i * 26, 176 - (i % 3) * 30, 8);
  const pl = mesh(new THREE.PlaneGeometry(1.4, 1.7), new THREE.MeshToonMaterial({ map: cvTex(cv), gradientMap: gm }), 0, 3.4, 1.19, MONO); pl.rotation.x = -0.09;
}

// --- flags ---
const flagTex = {}; function ftex(code) { if (!flagTex[code]) flagTex[code] = cvTex(drawFlag(code, 600, 400)); return flagTex[code]; }
const FLAGS = [];
function makeFlagPole(parent, x, y, z, poleH, fw, code) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  cyl(0.12 * fw / 4, 0.16 * fw / 4, poleH, 0xdedede, 0, poleH / 2, 0, g, 10);
  sph(0.28 * fw / 4, 0xf2c230, 0, poleH + 0.1, 0, g);
  const fg = new THREE.Group(); fg.position.y = poleH - fw / 3 - 0.2; g.add(fg);
  const geo = new THREE.PlaneGeometry(fw, fw * 2 / 3, 16, 6); geo.translate(fw / 2, 0, 0);
  const mat = new THREE.MeshToonMaterial({ map: ftex(code), side: THREE.DoubleSide, gradientMap: gm, emissive: 0xffffff, emissiveMap: ftex(code), emissiveIntensity: 0.35 });
  const fm = mesh(geo, mat, 0, 0, 0, fg);
  const base = Float32Array.from(geo.attributes.position.array);
  const F = { g, fg, fm, mat, base, fw, code, seed: FLAGS.length * 1.7 };
  F.set = c => { if (F.code !== c) { F.code = c; mat.map = ftex(c); mat.emissiveMap = ftex(c); mat.needsUpdate = true; } };
  FLAGS.push(F); return F;
}
function waveFlags(t) {
  FLAGS.forEach(F => {
    if (!F.g.visible) return; let p = F.g; let vis = true; while (p) { if (!p.visible) { vis = false; break; } p = p.parent; } if (!vis) return;
    const P = F.fm.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = F.base[i * 3], y = F.base[i * 3 + 1]; const u = x / F.fw;
      P.setZ(i, Math.sin(u * 7 - t * 7 + F.seed + y * 0.3) * 0.09 * F.fw * u);
      P.setY(i, y - u * u * 0.03 * F.fw);
    }
    P.needsUpdate = true; F.fm.geometry.computeVertexNormals();
  });
}
// flag spin/switch helper: returns rotation; swaps texture at mid
function flagSwitch(F, t, tc, a, b, dur = 0.5) {
  const k = ramp(t, tc - dur / 2, tc + dur / 2);
  F.fg.rotation.y = Math.PI * 2 * ease(k);
  F.set(k < 0.5 ? a : b);
  return k;
}
const ISL_FLAG = makeFlagPole(ISL, 38, ISL_TOP, 6, 16, 7, 'ESP');
const BANK = new THREE.Group(); LOCAL.add(BANK);
const FLAG_ES = makeFlagPole(BANK, 40, groundY(40, 76), 76, 22, 11, 'ESP');
const FLAG_FR = makeFlagPole(BANK, -40, groundY(-40, -76), -76, 22, 11, 'FRA');

// --- confetti burst (flag colors) ---
const CONF = (() => {
  const n = 160, geo = new THREE.PlaneGeometry(1, 0.6);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.material.userData.outlineParameters = { visible: false }; im.castShadow = false; ISL.add(im); im.frustumCulled = false;
  const r = rng(77), P = []; for (let i = 0; i < n; i++) P.push([r() * 2 - 1, r() * 0.8 + 0.4, r() * 2 - 1, r() * 6, r()]);
  return { im, P, n };
})();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V3(), _p = V3();
const CCOL = { ESP: [0xAA151B, 0xF1BF00], FRA: [0x002654, 0xffffff, 0xED2939] };
function confetti(t, t0, at, code, scale = 1) {
  const k = t - t0; const im = CONF.im; if (k < 0 || k > 1.6) { im.visible = false; return; }
  im.visible = true; const cols = CCOL[code];
  CONF.P.forEach((p, i) => {
    const sp = 9 * scale; _p.set(at.x + p[0] * sp * k, at.y + p[1] * 16 * scale * k - 9.8 * k * k * scale, at.z + p[2] * sp * k);
    _e.set(p[3] + k * 6, p[3] * 2 + k * 5, 0); _q.setFromEuler(_e); _s.setScalar(scale * (1 - ramp(k, 1.1, 1.6)));
    _m.compose(_p, _q, _s); im.setMatrixAt(i, _m); im.setColorAt(i, new THREE.Color(cols[i % cols.length]));
  });
  im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
}

// --- houses & trees (instanced on loc terrain) ---
const HOUSES = new THREE.Group(); LOCAL.add(HOUSES);
{
  const L = HG.houses, n = L.length;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), M(0xf3efe6), n);
  const rg = new THREE.CylinderGeometry(0.62, 0.62, 1, 3, 1); rg.rotateZ(Math.PI / 2); rg.rotateX(Math.PI / 6); rg.scale(1.1, 0.5, 1.0); rg.translate(0, 0.25, 0);
  // simple gable roof as triangular prism
  const roofG = new THREE.BufferGeometry();
  { const v = [-0.55, 0, -0.6, 0.55, 0, -0.6, 0, 0.45, -0.6, -0.55, 0, 0.6, 0.55, 0, 0.6, 0, 0.45, 0.6]; const idx = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4, 0, 1, 4, 0, 4, 3]; roofG.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); roofG.setIndex(idx); roofG.computeVertexNormals(); }
  const roof = new THREE.InstancedMesh(roofG, M(0xc0503a, { flat: true }), n);
  const r = rng(5);
  L.forEach((h, i) => {
    const xm = h[0] * 1000, zm = h[1] * 1000; const y = groundY(xm, zm);
    const w = 9 + h[3] * 9, d = 8 + r() * 6, ht = 6 + r() * 8 + (h[3] > 0.85 ? 10 : 0);
    _q.setFromEuler(_e.set(0, h[2] * Math.PI, 0));
    _m.compose(_p.set(xm, y - 1, zm), _q, _s.set(w, ht + 1, d)); body.setMatrixAt(i, _m);
    _m.compose(_p.set(xm, y + ht, zm), _q, _s.set(w, ht * 0.35 + 3, d)); roof.setMatrixAt(i, _m);
    const rc = [0xc0503a, 0xb5452f, 0x9a3d2f, 0xc96a45, 0x6b6f78][Math.floor(r() * 5)];
    roof.setColorAt(i, new THREE.Color(rc)); body.setColorAt(i, new THREE.Color([0xf3efe6, 0xffffff, 0xece3d0, 0xf6eadb][Math.floor(r() * 4)]));
  });
  [body, roof].forEach(m => { m.castShadow = true; m.receiveShadow = true; HOUSES.add(m); });
}
const FOREST = new THREE.Group(); LOCAL.add(FOREST);
{
  const L = HG.trees, n = L.length;
  const can = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0).translate(0, 1.4, 0), M(0x3f8f3a, { flat: true }), n);
  const r = rng(9);
  L.forEach((h, i) => {
    const xm = h[0] * 1000, zm = h[1] * 1000; const y = groundY(xm, zm); const s = 5 + h[2] * 6;
    _m.compose(_p.set(xm, y - 1, zm), _q.setFromEuler(_e.set(0, r() * 3, 0)), _s.set(s, s * 1.15, s)); can.setMatrixAt(i, _m);
    can.setColorAt(i, new THREE.Color([0x3f8f3a, 0x2f7d36, 0x4f9e3f, 0x367a32][Math.floor(r() * 4)]));
  });
  can.castShadow = true; can.receiveShadow = true; FOREST.add(can);
}
// near-bank trees and promenade (denser detail close to island)
const NEAR = new THREE.Group(); LOCAL.add(NEAR);
{
  const r = rng(31);
  for (let i = 0; i < 70; i++) {
    const side = i % 2 ? 1 : -1; const x = -330 + r() * 660; const z = side * (112 + r() * 60);
    const y = groundY(x, z); if (y < 1.5) continue;
    const s = 0.8 + r() * 0.6; const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); NEAR.add(g);
    cyl(0.4, 0.6, 5, 0x8a6a48, 0, 2.5, 0, g, 6);
    mesh(new THREE.IcosahedronGeometry(3.6, 0), M([0x3f9b3a, 0x52ad3e, 0x2f8a46][i % 3], { flat: true }), 0, 7, 0, g);
  }
}

// =====================================================================
// PEOPLE
// =====================================================================
function makePerson(o = {}) {
  const C = { o };
  const g = new THREE.Group(); C.g = g;
  const skin = M(o.skin ?? 0xf0b98a), top = M(o.top ?? 0x2d6bb3), pants = M(o.pants ?? 0x2b3a5e), shoe = M(o.shoes ?? 0x2a1c12),
    dark = M(0x1a1410), hair = M(o.hair ?? 0x3b2416), sleeve = M(o.sleeve ?? o.top ?? 0x2d6bb3);
  const hips = new THREE.Group(); hips.position.y = 0.9; g.add(hips); C.hips = hips;
  const mkLeg = s => {
    const up = new THREE.Group(); up.position.set(0.11 * s, 0, 0); hips.add(up);
    const u = cap(0.085, 0.3, pants, up); u.position.y = -0.2;
    const knee = new THREE.Group(); knee.position.y = -0.42; up.add(knee);
    const l = cap(0.075, 0.3, o.boots ? shoe : pants, knee); l.position.y = -0.2;
    if (o.stock) { const st = cap(0.078, 0.22, M(o.stock), knee); st.position.y = -0.22; }
    rbox(0.15, 0.1, 0.27, 0.04, shoe, 0, -0.42, 0.05, knee);
    return { up, knee };
  };
  C.legL = mkLeg(1); C.legR = mkLeg(-1);
  const torso = new THREE.Group(); hips.add(torso); C.torso = torso;
  const belly = cap(0.2, 0.32, top, torso); belly.position.y = 0.3; belly.scale.z = 0.78;
  rbox(0.44, 0.46, 0.32, 0.1, top, 0, 0.32, 0, torso);
  if (o.jacketLong) { const sk = cyl(0.24, 0.3, 0.36, top, 0, -0.05, 0, torso, 14); sk.scale.z = 0.8; }
  if (o.belt) box(0.47, 0.07, 0.34, M(o.belt), 0, 0.1, 0, torso);
  if (o.buttons) for (let i = 0; i < 4; i++) sph(0.018, M(o.buttons), 0, 0.18 + i * 0.1, 0.165, torso);
  if (o.sash) { const sa = box(0.08, 0.62, 0.35, M(o.sash), 0, 0.3, 0, torso); sa.rotation.z = 0.7; }
  if (o.chain) { const ch = mesh(new THREE.TorusGeometry(0.15, 0.018, 6, 20, Math.PI), M(o.chain), 0, 0.5, 0.15, torso); ch.rotation.z = Math.PI; }
  cyl(0.07, 0.08, 0.12, skin, 0, 0.6, 0, torso);
  if (o.collar === 'golilla') { const c = cyl(0.2, 0.2, 0.05, M(0xf7f3ea), 0, 0.6, 0.02, torso, 18); c.rotation.x = 0.25; }
  if (o.collar === 'lace') { const c = mesh(new THREE.ConeGeometry(0.16, 0.18, 10), M(0xf7f3ea), 0, 0.5, 0.13, torso); c.rotation.x = Math.PI; }
  if (o.ermine) { const c = mesh(new THREE.TorusGeometry(0.21, 0.07, 8, 18), M(0xf4f1ea), 0, 0.56, 0, torso); c.rotation.x = Math.PI / 2; c.scale.set(1, 0.8, 1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; sph(0.02, dark, Math.cos(a) * 0.22, 0.6, Math.sin(a) * 0.18, torso); } }
  if (o.cape) {
    const cg = new THREE.CylinderGeometry(0.26, 0.5, 1.25, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    const cp = mesh(cg, new THREE.MeshToonMaterial({ color: o.cape, gradientMap: gm, side: THREE.DoubleSide, map: o.capeTex || null }), 0, 0.0, -0.02, torso); C.cape = cp;
  }
  const head = new THREE.Group(); head.position.y = 0.82; torso.add(head); C.head = head;
  const hd = sph(0.2, skin, 0, 0, 0, head); hd.scale.set(1, 1.08, 1);
  sph(0.045, skin, 0.2, -0.01, 0, head); sph(0.045, skin, -0.2, -0.01, 0, head);
  sph(0.035, M(0xe8a273), 0, -0.02, 0.2, head);
  C.eyes = [];
  for (const s of [1, -1]) {
    const e = sph(0.032, dark, 0.075 * s, 0.03, 0.175, head); e.scale.set(1, 1.35, 0.6); C.eyes.push(e);
    sph(0.01, M(0xffffff, { basic: true, noOutline: true }), 0.075 * s + 0.01, 0.05, 0.196, head).castShadow = false;
  }
  C.brows = [1, -1].map(s => { const b = rbox(0.1, 0.028, 0.035, 0.012, hair, 0.078 * s, 0.11, 0.18, head); b.userData.s = s; return b; });
  // hair
  if (o.longHair) { const hb = sph(0.1, hair, 0, -0.02, -0.06, head); hb.scale.set(2.6, 2.9, 2.2); for (const s of [1, -1]) { const lk = sph(0.09, hair, 0.19 * s, -0.17, -0.02, head); lk.scale.set(0.8, 2.0, 1.1); } }
  else { const hb = sph(0.07, hair, 0, 0.075, -0.07, head); hb.scale.set(2.6, 1.6, 2.4); }
  if (o.mustache) { for (const s of [1, -1]) { const m = cap(0.016, 0.07, hair, head); m.position.set(0.045 * s, -0.06, 0.19); m.rotation.z = (Math.PI / 2 - 0.35) * s; } }
  if (o.beard) { const b = sph(0.06, hair, 0, -0.17, 0.12, head); b.scale.set(1.5, 1.1, 0.9); }
  if (o.goatee) { const b = mesh(new THREE.ConeGeometry(0.035, 0.08, 8), hair, 0, -0.19, 0.16, head); b.rotation.x = Math.PI; }
  C.mouthOpen = sph(0.05, M(0x5a1a1a), 0, -0.1, 0.17, head); C.mouthOpen.scale.set(1, 0.5, 0.4);
  C.smile = mesh(new THREE.TorusGeometry(0.042, 0.011, 6, 14, Math.PI), M(0x5a1a1a), 0, -0.085, 0.178, head); C.smile.rotation.z = Math.PI;
  // hats
  if (o.hat === 'crown') {
    const gold = M(0xf2c230, { emissive: 0x6b4a00, ei: 0.4 });
    cyl(0.17, 0.165, 0.09, gold, 0, 0.2, 0, head, 16);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const p = mesh(new THREE.ConeGeometry(0.035, 0.11, 4), gold, Math.sin(a) * 0.16, 0.29, Math.cos(a) * 0.16, head); }
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; sph(0.022, M(i % 2 ? 0xd2283a : 0x2a63d6), Math.sin(a) * 0.17, 0.2, Math.cos(a) * 0.17, head); }
    sph(0.12, M(o.crownCap ?? 0xb3141c), 0, 0.23, 0, head).scale.y = 0.6;
  } else if (o.hat === 'beret') {
    const b = sph(0.21, M(o.hatColor ?? 0x1c2433), 0, 0.15, -0.01, head); b.scale.set(1.1, 0.36, 1.1);
  } else if (o.hat === 'navycap') {
    cyl(0.205, 0.2, 0.1, M(0x10141f), 0, 0.15, 0, head, 18); const tp = cyl(0.25, 0.23, 0.07, M(0xffffff), 0, 0.23, 0, head, 18);
    const pk = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 14, 1, false, -Math.PI / 2, Math.PI), M(0x0a0a0a), 0, 0.12, 0.1, head); pk.rotation.y = Math.PI / 2;
    sph(0.03, M(0xf2c230), 0, 0.16, 0.2, head);
  } else if (o.hat === 'bachi') {
    cyl(0.21, 0.2, 0.06, M(0x10141f), 0, 0.15, 0, head, 18); cyl(0.24, 0.215, 0.07, M(0xffffff), 0, 0.21, 0, head, 18);
    sph(0.06, M(0xe0242e), 0, 0.27, 0, head);
  } else if (o.hat === 'wide') {
    cyl(0.34, 0.34, 0.025, M(o.hatColor ?? 0x2a2a2a), 0, 0.16, 0, head, 20); cyl(0.18, 0.2, 0.18, M(o.hatColor ?? 0x2a2a2a), 0, 0.26, 0, head, 16);
    if (o.plume) { const pl = sph(0.07, M(o.plume), 0.12, 0.33, -0.05, head); pl.scale.set(0.8, 2.2, 0.8); pl.rotation.z = -0.6; }
  }
  const mkArm = s => {
    const sh = new THREE.Group(); sh.position.set(0.26 * s, 0.52, 0); torso.add(sh);
    const u = cap(0.068, 0.24, sleeve, sh); u.position.y = -0.17;
    if (o.epaulette) { const ep = box(0.14, 0.03, 0.14, M(o.epaulette), 0, 0.06, 0, sh); }
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    const f = cap(0.06, 0.22, sleeve, el); f.position.y = -0.15;
    if (o.cuff) { const cf = cyl(0.075, 0.075, 0.07, M(o.cuff), 0, -0.25, 0, el, 12); }
    const hand = sph(0.062, o.gloves ? M(o.gloves) : skin, 0, -0.32, 0.01, el); hand.scale.set(0.9, 1.1, 0.75);
    const th = cap(0.024, 0.05, o.gloves ? M(o.gloves) : skin, el); th.position.set(-0.05 * s, -0.29, 0.04); th.rotation.z = 0.6 * s;
    const hold = new THREE.Group(); hold.position.set(0, -0.34, 0.03); el.add(hold);
    return { sh, el, hold };
  };
  C.armL = mkArm(1); C.armR = mkArm(-1);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return C;
}
function pose(C, p = {}, t = 0) {
  C.torso.position.y = Math.sin(t * 2.2) * 0.006;
  C.torso.rotation.set(p.lean ?? 0, p.twist ?? 0, p.tilt ?? 0);
  C.head.rotation.set(p.headX ?? Math.sin(t * 1.3) * 0.03, p.headY ?? Math.sin(t * 0.9) * 0.06, p.headZ ?? 0);
  const arm = (A, s, v) => { v = v || [0, 0.12, 0.2]; A.sh.rotation.set(-v[0], v[3] ?? 0, v[1] * s); A.el.rotation.set(-v[2], 0, 0); };
  arm(C.armL, 1, p.armL); arm(C.armR, -1, p.armR);
  const leg = (L, v) => { v = v || [0, 0]; L.up.rotation.x = -v[0]; L.knee.rotation.x = v[1]; };
  leg(C.legL, p.legL); leg(C.legR, p.legR);
  C.hips.position.y = 0.9 + (p.hipY ?? 0);
  const bl = (t + (C.o.blinkOff ?? 0)) % 3.1 < 0.12;
  C.eyes.forEach(e => e.scale.y = bl ? 0.15 : 1.35);
  const bt = { worried: [-0.38, 0.12], angry: [0.4, 0.09], raised: [0, 0.15], neutral: [0.05, 0.11] }[p.brow || 'neutral'];
  C.brows.forEach(b => { b.rotation.z = -bt[0] * b.userData.s; b.position.y = bt[1]; });
  const mo = p.mouth ?? 0;
  C.mouthOpen.visible = mo > 0.08; C.mouthOpen.scale.set(1, 0.25 + mo * 0.75, 0.4);
  C.smile.visible = !C.mouthOpen.visible && p.smile !== false;
}
const walkPose = (t, sp = 7, a = 0.45) => { const s = Math.sin(t * sp); return { legL: [s * a, Math.max(0, -s) * 0.6], legR: [-s * a, Math.max(0, s) * 0.6], armL: [-s * 0.4, 0.1, 0.25], armR: [s * 0.4, 0.1, 0.25] }; };

// =====================================================================
// CANVAS ART: calendar pages, clock, sign
// =====================================================================
const MONTHS = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const MAB = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const ownerOf = m => (m >= 1 && m <= 6) ? 'ESP' : 'FRA';
const flagCv = { ESP: drawFlag('ESP', 120, 80), FRA: drawFlag('FRA', 120, 80) };
const pageTex = {};
function monthPage(m) {
  if (pageTex[m]) return pageTex[m];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 600; const g = cv.getContext('2d');
  const own = ownerOf(m), col = own === 'ESP' ? '#c8202a' : '#1f4fa8';
  g.fillStyle = '#fbf8f1'; g.fillRect(0, 0, 512, 600);
  g.fillStyle = col; g.fillRect(0, 0, 512, 170);
  g.font = 'bold 30px ArchivoBlack, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center'; g.fillText('2026'.replace('2026', ''), 256, 40);
  g.font = (MONTHS[m].length > 8 ? '92px' : '112px') + ' Anton, sans-serif'; g.fillStyle = '#fff'; g.fillText(MONTHS[m], 256, 140);
  g.drawImage(flagCv[own], 512 - 110, 18, 84, 56); g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(512 - 110, 18, 84, 56);
  g.font = '38px Anton, sans-serif'; g.fillStyle = '#333';
  for (let d = 0; d < DAYS[m]; d++) { const c = d % 7, r = Math.floor(d / 7); g.fillStyle = c >= 5 ? col : '#3a3a3a'; g.fillText(String(d + 1), 52 + c * 68, 240 + r * 72); }
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; for (let r = 0; r < 5; r++) { g.beginPath(); g.moveTo(20, 255 + r * 72); g.lineTo(492, 255 + r * 72); g.stroke(); }
  return pageTex[m] = cvTex(cv);
}
// desk calendar
function makeCalendar(scale = 1) {
  const g = new THREE.Group(); g.scale.setScalar(scale);
  const W_ = 1.0, H_ = 1.17;
  rbox(W_ + 0.12, 0.16, 0.5, 0.05, 0x2a2f3a, 0, -H_ - 0.05, -0.12, g);
  const back = box(W_ + 0.06, H_ + 0.08, 0.04, 0x3a4050, 0, -H_ / 2, -0.05, g); back.rotation.x = -0.12;
  const pages = new THREE.Group(); pages.rotation.x = -0.12; g.add(pages);
  box(W_, H_, 0.06, 0xf4f0e6, 0, -H_ / 2, -0.01, pages);
  for (let i = 0; i < 7; i++) { const r = mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12), M(0xbfc4cc), -0.42 + i * 0.14, 0.0, 0.03, pages); r.rotation.y = Math.PI / 2; }
  const under = mesh(new THREE.PlaneGeometry(W_, H_), new THREE.MeshToonMaterial({ map: monthPage(0), gradientMap: gm, emissive: 0xffffff, emissiveMap: monthPage(0), emissiveIntensity: 0.45 }), 0, -H_ / 2, 0.025, pages);
  const hinge = new THREE.Group(); hinge.position.set(0, 0, 0.03); pages.add(hinge);
  const topG = new THREE.PlaneGeometry(W_, H_); topG.translate(0, -H_ / 2, 0);
  mesh(topG, M(0xefe9dc, { side: THREE.BackSide }), 0, 0, 0.0, hinge);
  const top = mesh(topG, new THREE.MeshToonMaterial({ map: monthPage(0), gradientMap: gm, side: THREE.FrontSide, emissive: 0xffffff, emissiveMap: monthPage(0), emissiveIntensity: 0.45 }), 0, 0, 0.002, hinge);
  const C = { g, under, top, hinge, cur: -1 };
  C.setPages = (a, b) => { const ta = monthPage(a), tb = monthPage(b); top.material.map = ta; top.material.emissiveMap = ta; under.material.map = tb; under.material.emissiveMap = tb; top.material.needsUpdate = under.material.needsUpdate = true; };
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return C;
}
// calendar flip sequence: months list, flip times; returns current month index
function calFlip(C, t, months, times, dur = 0.35) {
  let i = 0; while (i < times.length && t >= times[i] + dur) i++;
  const a = months[Math.min(i, months.length - 1)], b = months[Math.min(i + 1, months.length - 1)];
  C.setPages(a, b);
  const k = i < times.length ? ramp(t, times[i], times[i] + dur) : 0;
  C.hinge.rotation.x = -Math.PI * 1.05 * ease(k); C.top.visible = k < 0.98;
  return { cur: k > 0.5 ? b : a, k };
}

function clockTex() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d'); const c = 512;
  g.fillStyle = '#fbf8f1'; g.beginPath(); g.arc(c, c, 500, 0, 7); g.fill();
  for (let m = 0; m < 12; m++) {
    const a0 = (m / 12) * Math.PI * 2 - Math.PI / 2, a1 = ((m + 1) / 12) * Math.PI * 2 - Math.PI / 2;
    g.fillStyle = ownerOf(m) === 'ESP' ? (m % 2 ? '#d8323a' : '#f1bf00') : (m % 2 ? '#2a5bb8' : '#f4f4f4');
    g.beginPath(); g.moveTo(c, c); g.arc(c, c, 470, a0, a1); g.closePath(); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 4; g.stroke();
    const am = (a0 + a1) / 2; g.save(); g.translate(c + Math.cos(am) * 380, c + Math.sin(am) * 380); g.rotate(am + Math.PI / 2);
    g.font = '64px Anton, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111'; g.lineWidth = 8; g.strokeStyle = '#fff'; g.strokeText(MAB[m], 0, 0); g.fillText(MAB[m], 0, 0); g.restore();
  }
  g.lineWidth = 18; g.strokeStyle = '#1a1a1a'; g.beginPath(); g.arc(c, c, 492, 0, 7); g.stroke();
  g.fillStyle = '#fbf8f1'; g.beginPath(); g.arc(c, c, 190, 0, 7); g.fill(); g.lineWidth = 8; g.stroke();
  g.drawImage(flagCv.ESP, c - 150, c - 120, 120, 80); g.drawImage(flagCv.FRA, c + 30, c - 120, 120, 80);
  g.font = '54px Anton, sans-serif'; g.fillStyle = '#111'; g.textAlign = 'center'; g.fillText('6 + 6', c, c + 70);
  return cvTex(cv);
}
function signTex() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
  g.strokeStyle = '#d0181f'; g.lineWidth = 56; g.beginPath(); g.arc(256, 256, 218, 0, 7); g.stroke();
  // walker pictogram
  g.fillStyle = '#111'; g.beginPath(); g.arc(266, 128, 30, 0, 7); g.fill();
  g.lineWidth = 34; g.lineCap = 'round'; g.strokeStyle = '#111';
  g.beginPath(); g.moveTo(258, 180); g.lineTo(240, 290); g.stroke();
  g.beginPath(); g.moveTo(240, 290); g.lineTo(200, 390); g.stroke(); g.beginPath(); g.moveTo(240, 290); g.lineTo(296, 380); g.stroke();
  g.beginPath(); g.moveTo(255, 200); g.lineTo(200, 260); g.stroke(); g.beginPath(); g.moveTo(255, 200); g.lineTo(310, 250); g.stroke();
  g.strokeStyle = '#d0181f'; g.lineWidth = 50; g.beginPath(); g.moveTo(110, 110); g.lineTo(402, 402); g.stroke();
  return cvTex(cv);
}

// =====================================================================
// SCENE PROPS
// =====================================================================
const DYN = {};
function dyn(name, obj, parent = ISL) { DYN[name] = obj; parent.add(obj); obj.visible = false; return obj; }
// cover calendar (camera-attached)
const CAL1 = makeCalendar(1); camera.add(CAL1.g); CAL1.g.visible = false;
// month ring
const RING = new THREE.Group(); dyn('ring', RING, LOCAL);
const RING_T = [];
for (let m = 0; m < 12; m++) {
  const g = new THREE.Group(); RING.add(g);
  const mat = new THREE.MeshToonMaterial({ map: monthPage(m), gradientMap: gm, emissive: 0xffffff, emissiveMap: monthPage(m), emissiveIntensity: 0.4, transparent: true });
  const pl = mesh(new THREE.BoxGeometry(27, 32, 1.6), [M(0xdedede), M(0xdedede), M(0xdedede), M(0xdedede), mat, M(0xdedede)], 0, 0, 0, g);
  RING_T.push({ g, mat, pl });
}
// old-map island highlight ring
const ISL_GLOW = dyn('islglow', mesh(new THREE.ExtrudeGeometry(islandShape(), { depth: 0.3, bevelEnabled: true, bevelSize: 9, bevelThickness: 0.2, bevelSegments: 1 }), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.8 })));
ISL_GLOW.rotation.x = -Math.PI / 2; ISL_GLOW.position.y = 0.4; ISL_GLOW.material.userData.outlineParameters = { visible: false };
// big glowing beacon for far views
const BEACON = new THREE.Group(); dyn('beacon', BEACON, scene);
{
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,240,150,1)'); gr.addColorStop(0.25, 'rgba(255,210,63,.9)'); gr.addColorStop(1, 'rgba(255,210,63,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cvTex(cv), depthTest: false, transparent: true })); BEACON.add(sp); BEACON.userData.sp = sp; sp.renderOrder = 10;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthTest: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; BEACON.add(ring); BEACON.userData.ring = ring; ring.renderOrder = 11;
  ring.material.userData.outlineParameters = { visible: false };
}
// border glow line on pyr terrain
const BORDER = new THREE.Group(); dyn('border', BORDER, scene);
const BPTS = (() => {
  const raw = HG.border.slice().reverse(); // east (Mediterranean) -> west (Bidasoa)
  const pts = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i], b = raw[i + 1]; const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8));
    for (let k = 0; k < n; k++) pts.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]);
  }
  pts.push(raw[raw.length - 1]); return pts;
})();
let BLEN = [0]; for (let i = 1; i < BPTS.length; i++) BLEN.push(BLEN[i - 1] + Math.hypot(BPTS[i][0] - BPTS[i - 1][0], BPTS[i][1] - BPTS[i - 1][1]));
function ribbon(width, yoff, ex) {
  const pos = [], idx = [];
  BPTS.forEach((p, i) => {
    const q = BPTS[Math.min(i + 1, BPTS.length - 1)], o = BPTS[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dz = q[1] - o[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const h = Math.max(0, (sampleH('pyr', p[0], p[1]) ?? 0)) / 1000 * ex + yoff;
    pos.push(p[0] - dz * width, h, p[1] + dx * width, p[0] + dz * width, h, p[1] - dx * width);
    if (i < BPTS.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const BCORE = new THREE.Mesh(ribbon(0.9, 0.5, 3), new THREE.MeshBasicMaterial({ color: 0xfff3a0, side: THREE.DoubleSide, depthTest: false }));
const BGLOW = new THREE.Mesh(ribbon(3.2, 0.45, 3), new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthTest: false }));
[BCORE, BGLOW].forEach((m, i) => { m.material.userData.outlineParameters = { visible: false }; m.renderOrder = 5 - i; BORDER.add(m); });
const BHEAD = sph(2.6, M(0xffffff, { basic: true, noOutline: true }), 0, 0, 0, BORDER); BHEAD.material.depthTest = false; BHEAD.renderOrder = 6;
function borderDraw(k) { const n = Math.floor(k * (BPTS.length - 1)); [BCORE, BGLOW].forEach(m => m.geometry.setDrawRange(0, n * 6)); const p = BPTS[Math.max(0, n)]; BHEAD.position.set(p[0], Math.max(0, sampleH('pyr', p[0], p[1]) ?? 0) / 1000 * 3 + 0.6, p[1]); return p; }

// 1659 set: pavilion, tables, kings, period flags, guards
const P1659 = new THREE.Group(); dyn('p1659', P1659);
const KING_ES = makePerson({ top: 0x15151a, sleeve: 0x15151a, pants: 0x15151a, shoes: 0x0e0e10, stock: 0x15151a, collar: 'golilla', chain: 0xf2c230, hat: 'crown', crownCap: 0xb3141c, hair: 0xb07a3a, mustache: true, goatee: true, cape: 0x7a1020, skin: 0xf1c4a0, blinkOff: 0.7 });
const fleurCv = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#1d3f9a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#f2c230'; [[64, 64], [192, 64], [128, 160], [64, 224], [192, 224]].forEach(p => fleur(g, p[0], p[1], 34)); const t = cvTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
const KING_FR = makePerson({ top: 0x1d3f9a, sleeve: 0x1d3f9a, pants: 0x1d3f9a, stock: 0xf4f1ea, shoes: 0x2a1c12, collar: 'lace', ermine: true, hat: 'crown', crownCap: 0x1d3f9a, hair: 0x3a2414, longHair: true, cape: 0xffffff, capeTex: fleurCv, skin: 0xf3c9a6, blinkOff: 1.9 });
P1659.add(KING_ES.g, KING_FR.g);
{
  // pavilion
  const pv = new THREE.Group(); P1659.add(pv); pv.position.set(0, ISL_TOP, 0);
  box(30, 0.3, 18, 0xa8312e, 0, 0.15, 0, pv); // carpet
  for (const x of [-14, 14]) for (const z of [-8, 8]) cyl(0.35, 0.35, 7, 0xf1e6cf, x, 3.5, z, pv, 10);
  const roofG = new THREE.CylinderGeometry(0.5, 21, 4.5, 4, 1); roofG.rotateY(Math.PI / 4); roofG.scale(1.05, 1, 0.65);
  const stripes = (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f4ead2' : (i % 4 === 0 ? '#b3141c' : '#1d3f9a'); g.fillRect(i * 32, 0, 32, 64); } return cvTex(cv); })();
  mesh(roofG, new THREE.MeshToonMaterial({ map: stripes, gradientMap: gm }), 0, 9.2, 0, pv);
  box(30.5, 0.8, 18.5, 0xf2c230, 0, 7.1, 0, pv);
  // long table
  const tbl = new THREE.Group(); tbl.position.set(0, 0.3, -2.5); pv.add(tbl);
  box(10, 0.18, 2.4, 0x6b3f22, 0, 1.0, 0, tbl);
  box(5.05, 0.9, 2.45, 0xb3141c, -2.5, 0.6, 0, tbl); box(5.05, 0.9, 2.45, 0x1d3f9a, 2.5, 0.6, 0, tbl);
  box(0.9, 0.02, 1.2, 0xf8f3e3, -0.7, 1.11, 0, tbl).rotation.y = 0.1; box(0.9, 0.02, 1.2, 0xf8f3e3, 0.7, 1.11, 0.05, tbl).rotation.y = -0.08;
  const ink = cyl(0.12, 0.14, 0.2, 0x111111, 0, 1.2, -0.6, tbl);
  const quill = mesh(new THREE.ConeGeometry(0.06, 0.9, 6), M(0xffffff), 0.05, 1.55, -0.6, tbl); quill.rotation.z = -0.4;
  for (const x of [-4, 4]) { const ch = new THREE.Group(); ch.position.set(x, 0, 1.8); tbl.add(ch); box(1, 0.12, 1, 0x7a4a26, 0, 0.6, 0, ch); box(1, 1.6, 0.12, x < 0 ? 0xb3141c : 0x1d3f9a, 0, 1.4, 0.45, ch); for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) box(0.1, 0.6, 0.1, 0x5a3418, a, 0.3, b, ch); }
  P1659.userData.table = tbl;
}
const F_BURG = makeFlagPole(P1659, -17, ISL_TOP, 9, 11, 5, 'BURG');
const F_FROY = makeFlagPole(P1659, 17, ISL_TOP, 9, 11, 5, 'FROY');
const F_BURG2 = makeFlagPole(P1659, -60, ISL_TOP, -6, 9, 4, 'BURG');
const F_FROY2 = makeFlagPole(P1659, 60, ISL_TOP, -6, 9, 4, 'FROY');
const GUARDS = [];
for (let i = 0; i < 4; i++) {
  const es = i < 2;
  const C = makePerson(es ? { top: 0xa8312e, sleeve: 0xf2c230, pants: 0x3a2a1a, hat: 'wide', hatColor: 0x222222, plume: 0xffffff, mustache: true, boots: true, blinkOff: i } : { top: 0x1d3f9a, sleeve: 0xf4f1ea, pants: 0x1d3f9a, hat: 'wide', hatColor: 0x222222, plume: 0xf4f1ea, boots: true, blinkOff: i * 1.3 });
  const hal = new THREE.Group(); C.armR.hold.add(hal); cyl(0.025, 0.025, 2.6, 0x6b4a2a, 0, 0.3, 0, hal, 6); const bl = mesh(new THREE.ConeGeometry(0.1, 0.45, 4), M(0xd9dde3), 0, 1.75, 0, hal);
  C.g.position.set((es ? -1 : 1) * (11 + (i % 2) * 3.5), ISL_TOP + 0.3, 6.5); C.g.rotation.y = (es ? 1 : -1) * 0.5; P1659.add(C.g); GUARDS.push(C);
}
// boats & fishermen
function makeBoat(len, hullC, trimC) {
  const g = new THREE.Group();
  const s = new THREE.Shape(); const L = len / 2, Wd = len * 0.2;
  s.moveTo(-L, -Wd * 0.8); s.lineTo(L * 0.4, -Wd); s.quadraticCurveTo(L * 0.95, -Wd * 0.6, L, 0); s.quadraticCurveTo(L * 0.95, Wd * 0.6, L * 0.4, Wd); s.lineTo(-L, Wd * 0.8); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: len * 0.17, bevelEnabled: false }); geo.rotateX(Math.PI / 2);
  const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); const f = 1 + y / (len * 0.17) * 0.45; P.setX(i, P.getX(i) * (y < -0.01 ? Math.min(1, f + 0.4) : 1)); P.setZ(i, P.getZ(i) * (y < -0.01 ? f : 1)); }
  geo.computeVertexNormals(); geo.translate(0, len * 0.1, 0);
  mesh(geo, [M(trimC), M(hullC)], 0, 0, 0, g);
  const fl = box(len * 0.75, 0.05, Wd * 1.4, 0x8a6a48, -len * 0.06, len * 0.04, 0, g);
  box(0.25, 0.08, Wd * 1.6, 0x7a5a38, -len * 0.15, len * 0.09, 0, g);
  return g;
}
const BOATS = new THREE.Group(); dyn('boats', BOATS);
const FISH = [];
const fishers = [];
{
  const spec = [
    { x: 124, z: 17, ry: Math.PI * 0.5 + 0.5, hull: 0xd23a2a, trim: 0xf1bf00, side: 'ES' },
    { x: 139, z: 10, ry: Math.PI * 0.5 + 0.1, hull: 0xf1bf00, trim: 0xd23a2a, side: 'ES' },
    { x: 126, z: -15, ry: -Math.PI * 0.5 - 0.4, hull: 0x2a5bb8, trim: 0xffffff, side: 'FR' },
    { x: 141, z: -8, ry: -Math.PI * 0.5 - 0.1, hull: 0xffffff, trim: 0x2a5bb8, side: 'FR' },
  ];
  spec.forEach((s, i) => {
    const b = makeBoat(7, s.hull, s.trim); b.position.set(s.x, 0.4, s.z); b.rotation.y = s.ry; BOATS.add(b);
    const C = makePerson(s.side === 'ES' ? { top: [0xe0e0e0, 0x2c5f8a][i % 2], sleeve: [0xe0e0e0, 0x2c5f8a][i % 2], pants: 0x3a3a46, hat: 'beret', hatColor: i % 2 ? 0xb3141c : 0x1c2433, mustache: i % 2 === 0, blinkOff: i } : { top: [0x2a4f8f, 0xe8e2d0][i % 2], sleeve: [0x2a4f8f, 0xe8e2d0][i % 2], pants: 0x23304a, hat: 'beret', hatColor: 0x1c2433, beard: i % 2 === 1, hair: 0x5a3a20, blinkOff: i * 0.7 });
    C.g.position.set(-0.6, 0.55, 0); C.g.rotation.y = Math.PI / 2; b.add(C.g); fishers.push({ C, b, s });
    if (i % 2 === 0) { const C2 = makePerson({ top: 0x6b8f3a, pants: 0x333333, hat: 'beret', hatColor: 0x1c2433, beard: true, blinkOff: 2 + i }); C2.g.position.set(-2.4, 0.55, 0.3); C2.g.rotation.y = Math.PI / 2 + 0.3; b.add(C2.g); fishers.push({ C: C2, b, s, second: true }); }
    // net
    const net = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const g = cv.getContext('2d'); g.strokeStyle = 'rgba(235,225,200,.95)'; g.lineWidth = 3; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 16, 0); g.lineTo(k * 16, 128); g.stroke(); g.beginPath(); g.moveTo(0, k * 16); g.lineTo(128, k * 16); g.stroke(); } const t = cvTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
    const n = mesh(new THREE.PlaneGeometry(3, 1.6, 6, 3), new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 }), 1.0, 0.6, 1.45, b); n.rotation.x = -1.0; n.material.userData.outlineParameters = { visible: false };
  });
  const fg = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const f = new THREE.Group(); const bd = sph(0.18, M(0xc9d6e0, { emissive: 0x334455, ei: 0.3 }), 0, 0, 0, f); bd.scale.set(2.2, 0.8, 0.6);
    const tl = mesh(new THREE.ConeGeometry(0.16, 0.3, 4), M(0xa9b6c0), -0.48, 0, 0, f); tl.rotation.z = Math.PI / 2;
    BOATS.add(f); FISH.push(f);
  }
}
function fishJump(t) {
  const r = rng(4);
  FISH.forEach((f, i) => {
    const per = 1.3 + r(), ph = r() * per, k = ((t + ph) % per) / per;
    const bx = 118 + r() * 28, bz = (r() > 0.5 ? 1 : -1) * (2 + r() * 20);
    const air = k < 0.6; f.visible = air;
    const u = k / 0.6; f.position.set(bx + u * 3, 0.5 + Math.sin(u * Math.PI) * 2.2, bz);
    f.rotation.set(0, r() * 6, Math.cos(u * Math.PI) * 1.0);
  });
}
// split overlays & clock
const SPLIT = new THREE.Group(); dyn('split', SPLIT);
const halfES = mesh(new THREE.ShapeGeometry(islandShape(x => x <= 0.5)), new THREE.MeshBasicMaterial({ map: ftex('ESP'), transparent: true, opacity: 0.85 }), 0, ISL_TOP + 0.25, 0, SPLIT);
const halfFR = mesh(new THREE.ShapeGeometry(islandShape(x => x >= -0.5)), new THREE.MeshBasicMaterial({ map: ftex('FRA'), transparent: true, opacity: 0.85 }), 0, ISL_TOP + 0.25, 0, SPLIT);
[halfES, halfFR].forEach(h => {
  h.rotation.x = -Math.PI / 2; h.castShadow = false; h.material.userData.outlineParameters = { visible: false };
  const uv = h.geometry.attributes.uv, P = h.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (P.getX(i) + 112) / 112 % 1.0001, (P.getY(i) + 20) / 40);
});
{ // fix uv for FR half (x in 0..112)
  const uv = halfFR.geometry.attributes.uv, P = halfFR.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 112, (P.getY(i) + 20) / 40);
  const uv2 = halfES.geometry.attributes.uv, P2 = halfES.geometry.attributes.position; for (let i = 0; i < uv2.count; i++) uv2.setXY(i, (P2.getX(i) + 112) / 112, (P2.getY(i) + 20) / 40);
}
const DIVIDER = box(0.8, 2.5, 44, 0xffffff, 0, ISL_TOP + 1.2, 0, SPLIT, { emissive: 0xffffff, ei: 0.5 });
const CLOCK = new THREE.Group(); SPLIT.add(CLOCK); CLOCK.position.set(0, 70, 0);
mesh(new THREE.CylinderGeometry(41, 41, 3, 64), M(0x1a1a1a), 0, 0, -1.6, CLOCK).rotation.x = Math.PI / 2;
{ const f = mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshBasicMaterial({ map: clockTex() }), 0, 0, 0.1, CLOCK); f.material.userData.outlineParameters = { visible: false }; }
const HAND = new THREE.Group(); HAND.position.z = 2; CLOCK.add(HAND);
box(2.6, 30, 1.2, 0x111111, 0, 14, 0, HAND); mesh(new THREE.ConeGeometry(3.2, 6, 3), M(0x111111), 0, 31, 0, HAND); cyl(3, 3, 1.6, 0xf2c230, 0, 0, 0.4, HAND).rotation.x = Math.PI / 2;
// ceremony
const CERE = new THREE.Group(); dyn('cere', CERE); CERE.position.set(38, 0, -3);
const SOLD = [];
{
  const es = { top: 0x16213a, sleeve: 0x16213a, pants: 0x16213a, hat: 'navycap', gloves: 0xffffff, belt: 0xffffff, buttons: 0xf2c230, epaulette: 0xf2c230, shoes: 0x0b0b0b };
  const fr = { top: 0x141c30, sleeve: 0x141c30, pants: 0x141c30, hat: 'bachi', gloves: 0xffffff, belt: 0xffffff, buttons: 0xf2c230, shoes: 0x0b0b0b };
  for (let i = 0; i < 8; i++) {
    const isES = i < 4; const C = makePerson({ ...(isES ? es : fr), mustache: i % 3 === 0, blinkOff: i * 0.4, skin: [0xf0b98a, 0xe8b08a, 0xd9a07a, 0xf3c9a6][i % 4] });
    const off = i % 4 === 0;
    if (!off) { const rifle = new THREE.Group(); C.armR.hold.add(rifle); box(0.07, 1.2, 0.1, 0x3a2a1a, 0, 0.35, 0, rifle); box(0.03, 0.5, 0.03, 0x2a2a2a, 0, 1.1, 0, rifle); C.rifle = rifle; }
    const row = i % 4;
    C.g.position.set(isES ? (off ? -1.4 : -9 - row * 2.2 + 2.2) : (off ? 1.4 : 9 + row * 2.2 - 2.2), ISL_TOP, off ? 0 : 3.2);
    C.g.rotation.y = isES ? Math.PI / 2 : -Math.PI / 2; if (!off) C.g.rotation.y += isES ? -0.9 : 0.9;
    CERE.add(C.g); SOLD.push({ C, isES, off });
  }
  const key = new THREE.Group(); const gold = M(0xf2c230, { emissive: 0x8a6400, ei: 0.5 });
  mesh(new THREE.TorusGeometry(0.09, 0.03, 8, 16), gold, 0, 0.12, 0, key); box(0.04, 0.3, 0.04, gold, 0, -0.08, 0, key); box(0.08, 0.05, 0.03, gold, 0.05, -0.2, 0, key); box(0.06, 0.04, 0.03, gold, 0.04, -0.12, 0, key);
  CERE.add(key); CERE.userData.key = key; key.scale.setScalar(1.4);
}
const F_CES = makeFlagPole(CERE, -6, ISL_TOP, -7, 9, 4, 'ESP');
const F_CFR = makeFlagPole(CERE, 6, ISL_TOP, -7, 9, 4, 'FRA');
// prohibited sign
const SIGN = new THREE.Group(); dyn('sign', SIGN); SIGN.position.set(-100, ISL_TOP, 0); SIGN.rotation.y = -Math.PI / 2;
cyl(0.12, 0.12, 3.2, 0x8a8f96, 0, 1.6, 0, SIGN, 8);
mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.12, 40), [M(0xbfbfbf), new THREE.MeshBasicMaterial({ map: signTex() }), M(0xbfbfbf)], 0, 3.6, 0, SIGN).rotation.x = Math.PI / 2;
// perimeter dashed glow (6.800 m²)
const PERIM = (() => {
  const pts = islPts.map(p => V3(p[0] * 1.06, ISL_TOP + 0.6, -p[1] * 1.12)); pts.push(pts[0].clone());
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0xffd23f, dashSize: 4, gapSize: 2.5, linewidth: 2 })); l.computeLineDistances();
  const tube = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, 0.7, 6, true), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0, 0, 0);
  tube.material.userData.outlineParameters = { visible: false }; tube.castShadow = false;
  return tube;
})();
dyn('perim', PERIM);
// calendar for scene 12 (world)
const CAL2 = makeCalendar(9); dyn('cal2', CAL2.g, LOCAL);
// flying pages
const FLY = [];
for (let i = 0; i < 2; i++) { const p = mesh(new THREE.PlaneGeometry(9, 10.5), new THREE.MeshToonMaterial({ map: monthPage(11), gradientMap: gm, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: monthPage(11), emissiveIntensity: 0.45 }), 0, 0, 0); dyn('fly' + i, p, LOCAL); FLY.push(p); }

export { };
window.__core = { THREE, scene, camera, effect, sun, hemi, clamp, lerp, ease, eout, eback, ramp, rng, V3, M, mesh, box, cyl, sph, T_EUR, T_PYR, T_LOC, WATER, LOCAL, ISL, HOUSES, FOREST, NEAR, BANK, FLAGS, CONF, renderer, ISL_FLAG, FLAG_ES, FLAG_FR, CAL1, CAL2, FLY, RING, RING_T, ISL_GLOW, BEACON, BORDER, borderDraw, BLEN, BPTS, P1659, KING_ES, KING_FR, GUARDS, F_BURG, F_FROY, BOATS, fishers, fishJump, SPLIT, halfES, halfFR, HAND, CLOCK, CERE, SOLD, SIGN, PERIM, MONO, islTrees, DYN, U, sampleH, groundY, waveFlags, flagSwitch, calFlip, confetti, pose, walkPose, ISL_TOP, ftex, monthPage, wTex, SKY, LOCEX, HG, DIVIDER };
import('./shots.js');
