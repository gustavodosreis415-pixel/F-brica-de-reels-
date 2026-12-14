import * as THREE from 'three';
import { OutlineEffect } from './outline.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 1080, H = 1920, FPS = 30;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const eout = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const ramp = (x, a, b) => clamp((x - a) / (b - a));
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- renderer ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0042, defaultColor: [0.05, 0.05, 0.07] }); effect.autoClear = true;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 4000);

const gm = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
const mats = {};
function M(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (mats[k]) return mats[k];
  let m;
  if (o.basic) m = new THREE.MeshBasicMaterial({ color });
  else m = new THREE.MeshToonMaterial({ color, gradientMap: gm });
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.opacity !== undefined) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.depthWrite ?? false; }
  if (o.side) m.side = o.side;
  if (o.noOutline) m.userData.outlineParameters = { visible: false };
  if (o.thick) m.userData.outlineParameters = { thickness: o.thick };
  if (o.flat) m.flatShading = true;
  return mats[k] = m;
}
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m); return m;
}
const box = (w, h, d, c, x, y, z, p, o) => mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : M(c, o), x, y, z, p);
const rbox = (w, h, d, r, c, x, y, z, p) => mesh(new RoundedBoxGeometry(w, h, d, 3, r), typeof c === 'object' ? c : M(c), x, y, z, p);
const cyl = (rt, rb, h, c, x, y, z, p, seg = 20, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'object' ? c : M(c, o), x, y, z, p);
const sph = (r, c, x, y, z, p, o) => mesh(new THREE.SphereGeometry(r, 20, 14), typeof c === 'object' ? c : M(c, o), x, y, z, p);
function cap(r, len, c, p) { return mesh(new THREE.CapsuleGeometry(r, len, 6, 14), typeof c === 'object' ? c : M(c), 0, 0, 0, p); }

// streak texture for moving water
function streakTex(bg, fg, n = 60, seed = 3) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  const r = rng(seed);
  for (let i = 0; i < n; i++) { g.fillStyle = r() < .6 ? fg : 'rgba(255,255,255,.55)'; const x = r() * 256, w = 2 + r() * 6, y = r() * 256, h = 30 + r() * 120; g.fillRect(x, y, w, h); g.fillRect(x, y - 256, w, h); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- lights / sky ----------
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6a8f4a, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 1.9); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);
function setSun(center, dir, size, intensity = 1.9) {
  sun.target.position.copy(center); sun.position.copy(center).add(dir.clone().normalize().multiplyScalar(size * 2));
  const c = sun.shadow.camera; c.left = -size; c.right = size; c.top = size; c.bottom = -size; c.near = 1; c.far = size * 5; c.updateProjectionMatrix();
  sun.intensity = intensity;
}
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x3d8fe6) }, bot: { value: new THREE.Color(0xc9ecff) } },
  vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vp; void main(){ float h = clamp(normalize(vp).y*1.6+0.1,0.,1.); gl_FragColor = vec4(mix(bot,top,h),1.); }'
});
skyMat.userData.outlineParameters = { visible: false };
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat); scene.add(sky);
const SKY_DAY = [0x3d8fe6, 0xc9ecff], SKY_RAIN = [0x4b5563, 0x9aa3ad];
function setSky(a, b, fogNear = 200, fogFar = 1400) {
  skyMat.uniforms.top.value.set(a); skyMat.uniforms.bot.value.set(b);
  scene.fog.color.set(b); scene.fog.near = fogNear; scene.fog.far = fogFar;
}
scene.fog = new THREE.Fog(0xc9ecff, 200, 1400);
const sunDisk = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshBasicMaterial({ color: 0xfff3a0, fog: false }));
sunDisk.material.userData.outlineParameters = { thickness: 0.004 };
scene.add(sunDisk);

// ---------- character ----------
function makeEngineer() {
  const C = {};
  const g = new THREE.Group(); C.g = g;
  const skin = M(0xf0b98a), vest = M(0xff7417), shirt = M(0x2d6bb3), jeans = M(0x2b3a5e), boot = M(0x4a2c17),
    hat = M(0xffd21f), dark = M(0x1a1410), refl = M(0xe9f2f2), hair = M(0x3b2416);
  const hips = new THREE.Group(); hips.position.y = 0.9; g.add(hips); C.hips = hips;
  const mkLeg = s => {
    const up = new THREE.Group(); up.position.set(0.11 * s, 0, 0); hips.add(up);
    const u = cap(0.085, 0.3, jeans, up); u.position.y = -0.2;
    const knee = new THREE.Group(); knee.position.y = -0.42; up.add(knee);
    const l = cap(0.075, 0.3, jeans, knee); l.position.y = -0.2;
    const f = rbox(0.15, 0.1, 0.27, 0.04, boot, 0, -0.42, 0.05, knee);
    return { up, knee };
  };
  C.legL = mkLeg(1); C.legR = mkLeg(-1);
  const torso = new THREE.Group(); hips.add(torso); C.torso = torso;
  const belly = cap(0.19, 0.34, shirt, torso); belly.position.y = 0.3; belly.scale.z = 0.78;
  const v = rbox(0.44, 0.46, 0.33, 0.1, vest, 0, 0.3, 0, torso);
  box(0.452, 0.045, 0.34, refl, 0, 0.36, 0, torso); box(0.452, 0.045, 0.34, refl, 0, 0.2, 0, torso);
  box(0.06, 0.4, 0.345, refl, 0.1, 0.33, 0, torso); box(0.06, 0.4, 0.345, refl, -0.1, 0.33, 0, torso);
  box(0.46, 0.06, 0.3, M(0x3b2a20), 0, 0.07, 0, torso);
  cyl(0.07, 0.08, 0.12, skin, 0, 0.6, 0, torso);
  const head = new THREE.Group(); head.position.y = 0.82; torso.add(head); C.head = head;
  const hd = sph(0.2, skin, 0, 0, 0, head); hd.scale.set(1, 1.08, 1);
  sph(0.045, skin, 0.2, -0.01, 0, head); sph(0.045, skin, -0.2, -0.01, 0, head);
  sph(0.035, M(0xe8a273), 0, -0.02, 0.2, head);
  C.eyes = [];
  for (const s of [1, -1]) {
    const e = sph(0.034, dark, 0.075 * s, 0.03, 0.175, head); e.scale.set(1, 1.35, 0.6); C.eyes.push(e);
    sph(0.011, M(0xffffff, { basic: true, noOutline: true }), 0.075 * s + 0.01, 0.05, 0.198, head).castShadow = false;
  }
  C.brows = [1, -1].map(s => { const b = rbox(0.1, 0.03, 0.035, 0.012, hair, 0.078 * s, 0.11, 0.18, head); b.userData.s = s; return b; });
  sph(0.07, M(0x3b2416), 0, 0.075, -0.07, head).scale.set(2.6, 1.6, 2.4); // hair back
  // mouth
  C.mouthOpen = sph(0.05, M(0x5a1a1a), 0, -0.09, 0.172, head); C.mouthOpen.scale.set(1, 0.5, 0.4);
  C.smile = mesh(new THREE.TorusGeometry(0.045, 0.011, 6, 16, Math.PI), M(0x5a1a1a), 0, -0.075, 0.18, head); C.smile.rotation.z = Math.PI;
  // hard hat
  const hh = mesh(new THREE.SphereGeometry(0.225, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hat, 0, 0.07, 0, head);
  cyl(0.29, 0.29, 0.025, hat, 0, 0.075, 0.03, head, 28);
  box(0.06, 0.05, 0.46, hat, 0, 0.29, 0, head);
  const mkArm = s => {
    const sh = new THREE.Group(); sh.position.set(0.26 * s, 0.52, 0); torso.add(sh);
    const u = cap(0.068, 0.24, shirt, sh); u.position.y = -0.17;
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    const f = cap(0.06, 0.22, shirt, el); f.position.y = -0.15;
    const hand = sph(0.065, skin, 0, -0.32, 0.01, el); hand.scale.set(0.9, 1.1, 0.75);
    const th = cap(0.025, 0.05, skin, el); th.position.set(-0.05 * s, -0.29, 0.04); th.rotation.z = 0.6 * s;
    return { sh, el };
  };
  C.armL = mkArm(1); C.armR = mkArm(-1);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return C;
}
// pose: values in radians. arms: [raise forward (x), out sideways (z), elbow]
function pose(C, p = {}, t = 0) {
  const br = p.breath ?? 1;
  C.torso.position.y = Math.sin(t * 2.2) * 0.006 * br;
  C.torso.rotation.set(p.lean ?? 0, p.twist ?? 0, p.tilt ?? 0);
  C.head.rotation.set(p.headX ?? Math.sin(t * 1.3) * 0.03, p.headY ?? Math.sin(t * 0.9) * 0.06, p.headZ ?? 0);
  const arm = (A, s, v) => { v = v || [0, 0.12, 0.2]; A.sh.rotation.set(-v[0], 0, v[1] * s); A.el.rotation.set(-v[2], 0, 0); };
  arm(C.armL, 1, p.armL); arm(C.armR, -1, p.armR);
  const leg = (L, v) => { v = v || [0, 0]; L.up.rotation.x = -v[0]; L.knee.rotation.x = v[1]; };
  leg(C.legL, p.legL); leg(C.legR, p.legR);
  C.hips.position.y = 0.9 + (p.hipY ?? 0);
  const bl = p.blink ?? ((t % 3.1) < 0.12);
  C.eyes.forEach(e => e.scale.y = bl ? 0.15 : 1.35 * (p.eyeBig ?? 1));
  const bt = { worried: [-0.38, 0.12], angry: [0.4, 0.09], raised: [0, 0.15], neutral: [0.05, 0.11], sad: [-0.25, 0.1] }[p.brow || 'neutral'];
  C.brows.forEach(b => { b.rotation.z = bt[0] * b.userData.s * -1 * -1; b.rotation.z = -bt[0] * b.userData.s; b.position.y = bt[1]; });
  const mo = p.mouth ?? 0;
  C.mouthOpen.visible = mo > 0.08 || p.smile === false; C.mouthOpen.scale.set(p.oShape ? 0.7 : 1, 0.25 + mo * 0.75, 0.4);
  C.smile.visible = !C.mouthOpen.visible && p.smile !== false;
}
const talk = f => clamp((window.AMP[f] || 0) * 1.3);

// ---------- helpers for nature ----------
function tree(p, x, y, z, s = 1, r = Math.random) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g);
  cyl(0.25, 0.35, 2.2, 0x7a4a26, 0, 1.1, 0, g, 6);
  const greens = [0x3f9b3a, 0x57b33f, 0x2f8a46];
  const c = mesh(new THREE.IcosahedronGeometry(1.5, 0), M(greens[Math.floor(r() * 3)], { flat: true }), 0, 3.1, 0, g); c.scale.y = 1.25; c.rotation.y = r() * 3;
  if (r() < 0.5) { const c2 = mesh(new THREE.IcosahedronGeometry(1.0, 0), M(greens[Math.floor(r() * 3)], { flat: true }), 0.6, 4.2, 0.2, g); }
  return g;
}
function pine(p, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g);
  cyl(0.2, 0.3, 1.5, 0x6b4022, 0, 0.75, 0, g, 6);
  mesh(new THREE.ConeGeometry(1.4, 2.6, 7), M(0x2e7d3a, { flat: true }), 0, 2.6, 0, g);
  mesh(new THREE.ConeGeometry(1.0, 2.0, 7), M(0x3a9445, { flat: true }), 0, 3.8, 0, g);
  return g;
}
function hill(p, x, y, z, sx, sy, sz, c = 0x5fae4a, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(1, 2); const r = rng(seed);
  const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 1 + (r() - .5) * 0.12; pos.setXYZ(i, pos.getX(i) * k, Math.max(pos.getY(i), -0.1) * k, pos.getZ(i) * k); }
  geo.computeVertexNormals();
  const m = mesh(geo, M(c, { flat: true }), x, y, z, p); m.scale.set(sx, sy, sz); return m;
}
function cloud(p, x, y, z, s = 1, c = 0xffffff) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); p.add(g);
  const m = M(c);
  [[0, 0, 0, 3], [3, -0.5, 0, 2.3], [-3, -0.6, 0.3, 2.2], [1.4, 1.5, 0, 2.2], [-1.5, 1.1, -0.4, 2]].forEach(a => { const q = sph(a[3], m, a[0], a[1], a[2], g); q.castShadow = false; });
  return g;
}
function tower(p, x, y, z, s = 1, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = ry; p.add(g);
  const m = M(0x9aa3ad);
  for (const a of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const l = cyl(0.12, 0.12, 12.4, m, a[0] * 0.9, 6, a[1] * 0.9, g, 4); l.rotation.set(a[1] * 0.1, 0, -a[0] * 0.1); }
  box(6, 0.3, 0.3, m, 0, 11, 0, g); box(4.5, 0.3, 0.3, m, 0, 8.5, 0, g);
  cyl(0.2, 0.6, 2, m, 0, 12.8, 0, g, 4);
  for (const xx of [-2.8, 2.8, -2.1, 2.1]) cyl(0.12, 0.12, 0.8, M(0xdfe7ee), xx, xx * xx > 6 ? 10.5 : 8, 0, g, 6);
  return g;
}
function lineBetween(p, a, b, r = 0.06, c = 0x222222) {
  const d = b.clone().sub(a); const m = cyl(r, r, d.length(), M(c), 0, 0, 0, p, 5);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); m.castShadow = false; return m;
}
function house(p, x, y, z, ry = 0, wall = 0xf4e6c8, roof = 0xd2473a) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  box(6, 3.6, 5, wall, 0, 1.8, 0, g);
  const r = mesh(new THREE.CylinderGeometry(3.9, 3.9, 6.6, 3), M(roof), 0, 4.45, 0, g); r.rotation.z = Math.PI / 2; r.scale.set(1, 1, 0.78); r.rotation.x = 0; r.rotation.set(0, Math.PI / 2, Math.PI / 2); r.scale.set(0.62, 1, 1);
  box(1.1, 2.1, 0.2, 0x7a4526, 0, 1.05, 2.55, g);
  for (const xx of [-1.9, 1.9]) { box(1.1, 1.0, 0.2, 0x9fd8ff, xx, 2.1, 2.55, g); box(1.3, 0.16, 0.3, 0xffffff, xx, 1.55, 2.6, g); }
  box(0.7, 1.8, 0.7, 0xa04a3a, 1.8, 5.2, -0.8, g);
  return g;
}
function car(p, x, y, z, ry = 0, c = 0xe5483b) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  rbox(4.2, 1.0, 1.9, 0.35, c, 0, 0.85, 0, g); rbox(2.3, 0.9, 1.7, 0.35, c, -0.2, 1.65, 0, g);
  box(2.0, 0.6, 1.75, 0x9fd8ff, -0.2, 1.7, 0, g);
  for (const a of [[1.3, 1], [1.3, -1], [-1.3, 1], [-1.3, -1]]) { const w = cyl(0.45, 0.45, 0.35, 0x1e1e1e, a[0], 0.45, a[1] * 0.9, g, 14); w.rotation.x = Math.PI / 2; }
  return g;
}

// ---------- particles ----------
function particles(p, n, geo, mat) {
  const im = new THREE.InstancedMesh(geo, mat, n); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; p.add(im);
  im.count = n; return im;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();
function setInst(im, i, x, y, z, s, rx = 0, ry = 0, rz = 0, sy) {
  _p.set(x, y, z); _q.setFromEuler(_e.set(rx, ry, rz)); _s.set(s, sy ?? s, s); _m4.compose(_p, _q, _s); im.setMatrixAt(i, _m4);
}

// =====================================================================
// SET 1: VALLEY (the dam)
// =====================================================================
const valley = new THREE.Group(); scene.add(valley);
const VL = {};
{
  const g = valley, r = rng(7);
  // ground
  box(3000, 2, 3000, 0x79c05a, 0, -1, 0, g).receiveShadow = true;
  // dam body (extruded profile)
  const prof = new THREE.Shape([[0, 0], [0, 20], [4, 20], [4, 17], [16, 1], [16, 0]].map(a => new THREE.Vector2(a[0], a[1])));
  const damGeo = new THREE.ExtrudeGeometry(prof, { depth: 90, bevelEnabled: false });
  const damG = new THREE.Group(); g.add(damG); VL.damG = damG;
  const dam = mesh(damGeo, M(0xd9d6cf), 40, 0, 0, damG); dam.rotation.y = -Math.PI / 2;
  // crest road + railings + lamps
  box(90, 0.25, 4, 0x55585e, -5, 20.12, 2, damG);
  box(90, 0.1, 0.25, 0xffd21f, -5, 20.3, 2, damG);
  for (const zz of [0.15, 3.85]) { box(90, 0.12, 0.12, 0xf2f2f2, -5, 20.85, zz, damG); for (let x = -49; x <= 39; x += 2.5) box(0.12, 0.7, 0.12, 0xf2f2f2, x, 20.6, zz, damG); }
  for (let x = -46; x <= 38; x += 12) { cyl(0.1, 0.12, 3, 0x6b7280, x, 21.5, 3.7, damG, 8); sph(0.3, M(0xfff6c0, { emissive: 0xfff2a0, ei: 0.4 }), x, 23.1, 3.7, damG); }
  // joint bands on downstream face
  for (let i = 0; i < 20; i++) {
    const x = -46 + i * 4.3;
    const pen = cyl(0.85, 0.85, 20.5, M(0xb9b4aa), x, 9.42, 10.56, damG, 18); pen.rotation.x = -0.6435;
    const ring = cyl(0.95, 0.95, 0.3, M(0x8c877d), x, 15.5, 5.9, damG, 18); ring.rotation.x = -0.6435;
  }
  // powerhouse
  box(88, 7, 8, 0xe9e2d4, -5, 3.5, 20, damG);
  box(88.6, 0.6, 8.6, 0x8a8f99, -5, 7.2, 20, damG);
  box(88.2, 1.0, 8.2, 0xff7a1a, -5, 6.0, 20, damG);
  for (let i = 0; i < 20; i++) { const x = -46 + i * 4.3; box(2.6, 2.4, 0.2, 0x3a5f86, x, 3.2, 24.05, damG); box(0.5, 7, 0.4, 0xcfc6b5, x + 2.15, 3.5, 24.05, damG); }
  // spillway
  const sp = new THREE.Group(); g.add(sp); VL.sp = sp;
  box(4, 20, 16, 0xd9d6cf, 42, 10, 8, sp);
  VL.gates = [];
  for (let i = 0; i < 15; i++) box(0.6, 9, 5, 0xd2cec6, 44.3 + i * 2.3, 16.5, 0.8, sp);
  for (let i = 0; i < 14; i++) { const gt = box(1.7, 5.4, 0.5, 0xd8492f, 45.45 + i * 2.3, 15.0, 0.4, sp); VL.gates.push(gt); }
  box(34, 1.2, 5.6, 0xd2cec6, 60.3, 21.4, 0.8, sp); // bridge on top
  box(34, 0.3, 0.3, 0xffd21f, 60.3, 22.1, -1.6, sp);
  // crest block below gates
  box(34, 12, 6, 0xcfcbc3, 60.3, 6, 1, sp);
  // chute slab
  const chuteLen = Math.hypot(47, 9), ang = Math.atan2(9, 47);
  const ch = box(33, 1, chuteLen, 0xc8c4bc, 60.3, 7.5, 27.5, sp); ch.rotation.x = ang;
  for (const xx of [43.3, 77.3]) { const wl = box(1, 3, chuteLen, 0xbdb8af, xx, 8.6, 27.5, sp); wl.rotation.x = ang; }
  const lip = box(33, 2.5, 6, 0xc8c4bc, 60.3, 3.6, 53, sp); lip.rotation.x = -0.35;
  // water on chute (when open)
  VL.chuteTex = streakTex('#3f9be0', '#e8f6ff', 70, 11); VL.chuteTex.repeat.set(4, 3);
  VL.chuteWater = mesh(new THREE.PlaneGeometry(32, chuteLen), M(0xffffff, { noOutline: true }), 60.3, 8.25, 27.5, sp);
  VL.chuteWater.material = new THREE.MeshToonMaterial({ map: VL.chuteTex, gradientMap: gm, transparent: true, opacity: 1 }); VL.chuteWater.material.userData.outlineParameters = { visible: false };
  VL.chuteWater.rotation.x = -Math.PI / 2 + ang; VL.chuteWater.castShadow = false;
  // gate outflow sheet (short, at gates)
  VL.gateWater = mesh(new THREE.PlaneGeometry(32, 6), VL.chuteWater.material, 60.3, 12.5, 3.2, sp); VL.gateWater.rotation.x = -0.9; VL.gateWater.castShadow = false;
  // spray particles
  VL.spray = particles(sp, 420, new THREE.IcosahedronGeometry(1, 1), M(0xffffff, { thick: 0.0018 }));
  VL.spray2 = particles(sp, 160, new THREE.IcosahedronGeometry(1, 1), M(0xcfeaff, { noOutline: true, opacity: 0.6 }));
  VL.sprayR = rng(99); VL.sprayData = []; for (let i = 0; i < 580; i++) VL.sprayData.push([VL.sprayR(), VL.sprayR(), VL.sprayR(), VL.sprayR()]);

  // abutments / terrain
  box(60, 22, 80, 0x6fb24f, -80, 11, 5, g); box(60.4, 2, 80.4, 0x8a6a48, -80, 1, 5, g);
  box(60, 22, 80, 0x6fb24f, 108, 11, 5, g);
  hill(g, -95, 15, -20, 45, 22, 45, 0x5fae4a, 2); hill(g, 120, 15, -10, 45, 24, 50, 0x66b84f, 3);
  hill(g, -215, 0, 70, 50, 26, 50, 0x5fae4a, 4); hill(g, 170, 0, 110, 60, 30, 70, 0x57a646, 5);
  hill(g, -160, 0, 260, 80, 40, 80, 0x63ad4c, 6); hill(g, 210, 0, 280, 90, 45, 90, 0x5aa648, 8);
  hill(g, -40, 0, 520, 120, 50, 80, 0x6ab452, 9);
  // lake + islands
  VL.lake = box(1400, 2, 1000, M(0x2f86d6, { noOutline: true }), 0, 16, -500.2, g); VL.lake.castShadow = false;
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3; hill(g, Math.sin(a) * (250 + r() * 300), 10, -150 - r() * 450, 40 + r() * 60, 20 + r() * 25, 40 + r() * 50, [0x5fae4a, 0x4f9e44, 0x6ab452][i % 3], 20 + i); }
  VL.ripples = particles(g, 60, new THREE.CircleGeometry(1, 12), M(0xbfe6ff, { noOutline: true, basic: true }));
  VL.ripR = []; for (let i = 0; i < 60; i++) VL.ripR.push([(r() - .5) * 120, -4 - r() * 90, r()]);
  // downstream river
  VL.river = box(150, 0.6, 900, M(0x2f86d6, { noOutline: true }), 18, 0.3, 470, g); VL.river.castShadow = false;
  box(4, 1.6, 880, 0x9b7a55, -58, 0.5, 480, g); box(4, 1.6, 880, 0x9b7a55, 94, 0.5, 480, g);
  VL.riverTex = streakTex('#2f86d6', '#7cc4f5', 40, 5); VL.riverTex.repeat.set(6, 30);
  const rv = mesh(new THREE.PlaneGeometry(146, 880), new THREE.MeshToonMaterial({ map: VL.riverTex, gradientMap: gm, transparent: true, opacity: 0.55, depthWrite: false }), 18, 0.62, 480, g);
  rv.rotation.x = -Math.PI / 2; rv.material.userData.outlineParameters = { visible: false }; rv.castShadow = false;
  // foam at plunge pool + powerhouse tailrace
  VL.foam = particles(g, 160, new THREE.IcosahedronGeometry(1, 1), M(0xffffff, { thick: 0.0018 }));
  VL.foamR = []; for (let i = 0; i < 160; i++) VL.foamR.push([r(), r(), r()]);
  // overflow sheet on dam face
  VL.overTex = streakTex('#5fb0ea', '#ffffff', 80, 21); VL.overTex.repeat.set(8, 2);
  VL.over = mesh(new THREE.PlaneGeometry(88, 21), new THREE.MeshToonMaterial({ map: VL.overTex, gradientMap: gm, transparent: true, opacity: 0, depthWrite: false }), -5, 10.2, 11.6, damG);
  VL.over.rotation.x = -0.6435; VL.over.material.userData.outlineParameters = { visible: false }; VL.over.castShadow = false;
  // trees
  for (let i = 0; i < 70; i++) {
    let x, z, y = 0;
    const side = r() < 0.5 ? -1 : 1;
    if (side < 0) { x = -64 - r() * 120; z = 30 + r() * 260; } else { x = 98 + r() * 120; z = 50 + r() * 260; }
    if (x > -110 && x < -50 && z < 45) y = 22; if (x > 78 && x < 138 && z < 45) y = 22;
    if (x < -88 && x > -162 && z > 48 && z < 115) continue; // stadium field
    tree(g, x, y, z, 1.3 + r() * 1.3, r);
  }
  for (let i = 0; i < 26; i++) { pine(g, -62 - r() * 45, 22, -30 + r() * 70, 1.4 + r(), r); pine(g, 82 + r() * 50, 22, -30 + r() * 70, 1.4 + r()); }
  // towers + cables
  const tw = [[112, 0, 70], [128, 0, 130], [146, 0, 190], [164, 0, 250]].map(a => tower(g, a[0], a[1], a[2], 1.6, 0.3));
  for (let i = 0; i < 3; i++) for (const dx of [-2.8, 2.8]) lineBetween(g, tw[i].localToWorld(V3(dx, 10.1, 0)), tw[i + 1].localToWorld(V3(dx, 10.1, 0)), 0.08);
  [[-70, 0, 60], [-88, 0, 130], [-100, 0, 200]].forEach(a => tower(g, a[0], a[1], a[2], 1.6, -0.2));
  // house downstream (final shot)
  VL.house = house(g, -72, 0, 150, 0.6);
  tree(g, -82, 0, 146, 1.6, r); tree(g, -64, 0, 160, 1.3, r);
  car(g, -66, 0, 143, 1.9);
  for (let i = 0; i < 9; i++) box(0.25, 1.2, 0.25, 0xffffff, -78 + i * 1.6, 0.6, 157, g);
  box(14, 0.2, 0.15, 0xffffff, -71.6, 1.0, 157, g);
  // clouds
  VL.clouds = new THREE.Group(); g.add(VL.clouds);
  [[-60, 70, -120, 3], [40, 80, -200, 4], [120, 65, -60, 3], [-140, 75, 40, 3.5], [10, 90, -350, 5], [180, 85, -250, 4.5], [-30, 60, 300, 3]].forEach(a => cloud(VL.clouds, a[0], a[1], a[2], a[3]));
  VL.dark = new THREE.Group(); g.add(VL.dark);
  for (let i = 0; i < 9; i++) cloud(VL.dark, -80 + i * 22, 48 + r() * 10, -40 - r() * 60, 3.4 + r() * 1.5, 0x6b7280);
  // rain
  const rp = new Float32Array(1500 * 6); VL.rainR = []; for (let i = 0; i < 1500; i++) VL.rainR.push([r(), r(), r()]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  VL.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xdbe7f3, transparent: true, opacity: 0.7 })); VL.rain.frustumCulled = false; g.add(VL.rain);
  // stadiums (210)
  const bowl = new THREE.LatheGeometry([[2.0, 0], [2.4, 0], [2.6, 1.0], [2.35, 1.05], [1.6, 0.25], [1.6, 0]].map(a => new THREE.Vector2(a[0], a[1])), 24);
  VL.stB = particles(g, 210, bowl, M(0xe9e6e0)); VL.stF = particles(g, 210, new THREE.CylinderGeometry(1.6, 1.6, 0.3, 20), M(0x4fbf4a));
  VL.stB.castShadow = true;
  // engineer
  VL.eng = makeEngineer(); g.add(VL.eng.g); VL.eng.g.scale.setScalar(1.6);
  // umbrella
  VL.umb = new THREE.Group(); VL.eng.g.add(VL.umb); VL.umb.position.set(-0.32, 1.0, 0.3);
  cyl(0.018, 0.018, 1.3, 0x222222, 0, 0.6, 0, VL.umb, 6);
  mesh(new THREE.SphereGeometry(0.7, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), M(0xd7262e, { side: THREE.DoubleSide }), 0.3, 1.05, -0.3, VL.umb);
}
function valleyReset() {
  setSky(...SKY_DAY, 250, 1500);
  setSun(V3(0, 10, 30), V3(-0.6, 1, 0.7), 140, 1.9);
  hemi.intensity = 1.25; sunDisk.position.set(-900, 1100, -1500); sunDisk.lookAt(0, 0, 0); sunDisk.visible = true;
  VL.lake.position.y = 16; VL.damG.scale.y = 1; VL.damG.visible = true;
  VL.over.material.opacity = 0; VL.over.visible = false;
  VL.gates.forEach(gt => gt.position.y = 15.0);
  VL.chuteWater.visible = VL.gateWater.visible = false;
  VL.spray.count = 0; VL.spray2.count = 0; VL.foam.count = 0;
  VL.dark.visible = false; VL.rain.visible = false; VL.clouds.visible = true;
  VL.stB.count = 0; VL.stF.count = 0;
  VL.eng.g.visible = false; VL.umb.visible = false;
  VL.ripples.count = 0;
}
function valleyWater(f, flow, t) {
  // flow: 0..1 spillway intensity
  VL.chuteTex.offset.y = -f * 0.09; VL.riverTex.offset.y = -f * 0.004; VL.overTex.offset.y = f * 0.06;
  if (flow > 0) {
    VL.chuteWater.visible = VL.gateWater.visible = true;
    VL.chuteWater.material.opacity = clamp(flow * 1.5);
    const n = Math.floor(420 * flow), n2 = Math.floor(160 * flow);
    VL.spray.count = n; VL.spray2.count = n2;
    for (let i = 0; i < 580; i++) {
      const d = VL.sprayData[i]; const im = i < 420 ? VL.spray : VL.spray2; const k = i < 420 ? i : i - 420;
      if (k >= im.count) continue;
      const life = 1.6, ph = ((t / life) + d[0]) % 1, tt = ph * life;
      const x = 45 + d[1] * 31, vz = 16 + d[2] * 8, vy = 8 + d[3] * 7;
      const y = 5 + vy * tt - 9.8 * tt * tt * 0.5, z = 55 + vz * tt;
      const s = (i < 420 ? 0.45 : 1.3) * (0.5 + ph * 1.6) * (y < 0 ? 0 : 1);
      setInst(im, k, x, Math.max(y, 0.5), z, s, d[0] * 6, d[1] * 6, 0);
    }
    VL.spray.instanceMatrix.needsUpdate = VL.spray2.instanceMatrix.needsUpdate = true;
    VL.foam.count = Math.floor(160 * flow);
    for (let i = 0; i < VL.foam.count; i++) { const d = VL.foamR[i]; const ph = (t * 0.4 + d[2]) % 1; setInst(VL.foam, i, 44 + d[0] * 34, 0.8, 70 + d[1] * 40 + ph * 20, (1.2 + d[2] * 2) * Math.sin(ph * Math.PI), d[0] * 5, 0, 0, 0.5); }
    VL.foam.instanceMatrix.needsUpdate = true;
  }
}
function engAt(x, y, z, ry) { VL.eng.g.visible = true; VL.eng.g.position.set(x, y, z); VL.eng.g.rotation.set(0, ry, 0); }

// =====================================================================
// SET 2: MAP ROOM
// =====================================================================
const room = new THREE.Group(); scene.add(room);
const MR = {};
{
  const g = room;
  box(60, 1, 50, 0xc08a55, 0, -0.5, 0, g);
  for (let i = -6; i <= 6; i++) box(0.1, 0.02, 50, 0x9c6c3e, i * 4.6, 0.01, 0, g, { noOutline: true });
  box(60, 30, 1, 0xf3e3c3, 0, 15, -20, g); box(1, 30, 50, 0xe9d3ad, -24, 15, 0, g);
  box(60, 1.6, 1.2, 0xffffff, 0, 0.8, -19.6, g);
  // window
  box(14, 9, 0.4, 0xffffff, 6, 15, -19.4, g); box(13, 8, 0.3, 0x8fd3ff, 6, 15, -19.2, g, { basic: true });
  box(0.3, 8, 0.5, 0xffffff, 6, 15, -19.1, g); box(13, 0.3, 0.5, 0xffffff, 6, 15, -19.1, g);
  cloud(g, 3, 16.5, -19.0, 0.35); sph(0.9, M(0xffe066, { basic: true }), 10, 17.5, -19.05, g);
  hill(g, 6, 11, -19.1, 6, 1.5, 0.1, 0x63b04d, 40);
  // shelf + books
  box(12, 0.4, 3, 0x8a5a33, -12, 12, -18.3, g); box(12, 0.4, 3, 0x8a5a33, -12, 17, -18.3, g);
  const bc = [0xd7262e, 0x1f6fd1, 0xffd23f, 0x2b9a3e, 0x7c3aed, 0xf97316];
  for (let i = 0; i < 18; i++) box(0.5, 2 + (i * 7 % 5) * 0.25, 2, bc[i % 6], -17.5 + i * 0.62, 13.2 + (i * 7 % 5) * 0.12, -18.3, g);
  for (let i = 0; i < 9; i++) box(0.5, 2.2, 2, bc[(i + 3) % 6], -17.5 + i * 0.62, 18.3, -18.3, g);
  sph(1.0, M(0x2b9a3e), -7.5, 18.4, -18.3, g);
  // table
  box(30, 0.8, 20, 0x7a4a26, 0, 7.6, 0, g);
  for (const a of [[-13, -8], [13, -8], [-13, 8], [13, 8]]) box(1, 7.2, 1, 0x5e381c, a[0], 3.6, a[1], g);
  // plant + lamp + chair
  cyl(1.2, 0.9, 2.2, 0xc2562f, -19, 1.1, 12, g, 14); for (let i = 0; i < 6; i++) { const l = mesh(new THREE.IcosahedronGeometry(1.1, 0), M(0x3f9b3a, { flat: true }), -19 + Math.sin(i) * 0.9, 3.2 + i * 0.35, 12 + Math.cos(i) * 0.9, g); }
  cyl(0.15, 0.15, 14, 0x333333, 18, 7, -12, g, 8); mesh(new THREE.ConeGeometry(2, 2.2, 16, 1, true), M(0xffd23f, { side: THREE.DoubleSide }), 18, 14.5, -12, g);
  // map base
  const mapG = new THREE.Group(); mapG.position.y = 8.0; g.add(mapG); MR.mapG = mapG;
  box(26, 0.4, 17, 0x7fc4ef, 0, 0.2, 0, mapG);
  const ext = (pts, c, h) => { const s = new THREE.Shape(pts.map(a => new THREE.Vector2(a[0], a[1]))); const m = mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }), M(c), 0, 0.4, 0, mapG); m.rotation.x = -Math.PI / 2; return m; };
  // map coordinates: x right(east), y(shape) = -z (north = -z)
  // river path (Paraná) from north to south
  const riv = [[1.5, 8.4], [1.0, 5.5], [1.8, 2.6], [0.6, 0.0], [0.9, -2.4], [-0.6, -4.5], [-3.5, -5.6], [-7, -6.2], [-12.9, -6.6]];
  MR.riv = riv;
  // Paraguay (west of river, north of the lower bend)
  ext([[-12.9, 8.4], [1.3, 8.4], [0.8, 5.5], [1.6, 2.6], [0.4, 0], [0.7, -2.4], [-0.8, -4.3], [-3.6, -5.3], [-7, -5.9], [-12.9, -6.3]], 0xd9534f, 0.9);
  // Brazil (east)
  ext([[1.7, 8.4], [12.9, 8.4], [12.9, -1.5], [8, -1.8], [4.5, -2.2], [1.1, -2.4], [2.0, 0], [2.0, 2.6], [1.2, 5.5]], 0x3aa655, 1.3);
  // Argentina (south)
  ext([[1.1, -2.6], [4.5, -2.4], [8, -2.0], [12.9, -1.7], [12.9, -8.4], [-12.9, -8.4], [-12.9, -6.9], [-7, -6.5], [-3.4, -5.9], [-0.4, -4.7]], 0xd9c58a, 0.7);
  const curve = new THREE.CatmullRomCurve3(riv.map(a => V3(a[0], 1.05, -a[1])));
  const rm = mesh(new THREE.TubeGeometry(curve, 80, 0.28, 8), M(0x1f6fd1), 0, 0, 0, mapG); rm.scale.y = 0.4; rm.position.y = 0.6;
  MR.damPos = V3(1.15, 1.5, -4.8);
  const pin = new THREE.Group(); pin.position.copy(MR.damPos); mapG.add(pin); MR.pin = pin;
  cyl(0.08, 0.08, 1.6, 0x333333, 0, 0.8, 0, pin, 8); sph(0.45, 0xd7262e, 0, 1.8, 0, pin);
  MR.ring = mesh(new THREE.TorusGeometry(1, 0.08, 6, 30), M(0xd7262e), 0, 0.05, 0, pin); MR.ring.rotation.x = Math.PI / 2;
  // power bars
  MR.bars = [];
  for (const [x, z, c] of [[-6, -1, 0xffd23f], [7, -3.5, 0xffd23f]]) {
    const bg = new THREE.Group(); bg.position.set(x, 1.4, z); mapG.add(bg);
    cyl(1.1, 1.1, 7, M(0xffffff, { opacity: 0.25 }), 0, 3.5, 0, bg, 24).castShadow = false;
    const fill = cyl(1.0, 1.0, 1, c, 0, 0.5, 0, bg, 24, { emissive: 0xffb300, ei: 0.35 });
    cyl(1.25, 1.25, 0.4, 0x333333, 0, 0, 0, bg, 24);
    MR.bars.push({ bg, fill });
  }
  // bolt icons
  MR.bolts = MR.bars.map(b => { const bo = boltMesh(); bo.scale.setScalar(0.8); b.bg.add(bo); return bo; });
  MR.eng = makeEngineer(); g.add(MR.eng.g); MR.eng.g.scale.setScalar(6); MR.eng.g.position.set(-14, 0, 8); MR.eng.g.rotation.y = 0.7;
}
function boltMesh(c = 0xffd23f) {
  const s = new THREE.Shape([[0.2, 1], [-0.5, -0.1], [0, -0.1], [-0.3, -1], [0.55, 0.25], [0.05, 0.25], [0.35, 1]].map(a => new THREE.Vector2(a[0], a[1])));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), M(c, { emissive: 0xffb300, ei: 0.5 })); return m;
}
function roomReset() {
  setSky(0xa3d4ff, 0xf3e3c3, 200, 900); sunDisk.visible = false;
  setSun(V3(0, 8, 0), V3(0.5, 1.2, 0.8), 30, 1.6); hemi.intensity = 1.35;
  MR.bars.forEach(b => b.bg.visible = false);
}

// =====================================================================
// SET 3: GORGE with straight wall (fails)
// =====================================================================
const gorge = new THREE.Group(); scene.add(gorge);
const GO = {};
{
  const g = gorge, r = rng(31);
  box(400, 2, 400, 0x79c05a, 0, -1, 0, g);
  box(16, 0.4, 120, 0x9b7a55, 0, 0.1, 0, g);
  for (const s of [-1, 1]) {
    box(20, 14, 120, 0x9a6b45, s * 18, 7, 0, g); box(20.2, 1.2, 120.2, 0x6fb24f, s * 18, 14.4, 0, g);
    for (let i = 0; i < 10; i++) { const b = mesh(new THREE.IcosahedronGeometry(2 + r() * 2, 0), M(0x8a5c3a, { flat: true }), s * (8.5 + r() * 1.5), 2 + r() * 10, -50 + i * 11 + r() * 5, g); b.rotation.set(r() * 3, r() * 3, r() * 3); }
    for (let i = 0; i < 9; i++) tree(g, s * (14 + r() * 12), 15, -50 + i * 12 + r() * 6, 1 + r() * 0.6, r);
  }
  hill(g, -60, 0, -120, 60, 35, 40, 0x5fae4a, 41); hill(g, 70, 0, -140, 70, 40, 50, 0x66b84f, 42); hill(g, 0, 0, 160, 80, 25, 40, 0x63ad4c, 43);
  cloud(g, -20, 45, -120, 3); cloud(g, 30, 55, -160, 4);
  // wall chunks 6x4
  GO.chunks = [];
  const cw = 16 / 6, chh = 12 / 4;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const c = box(cw - 0.04, chh - 0.04, 0.9, 0xd9d6cf, -8 + cw * (i + .5), chh * (j + .5), 0, g);
    c.userData = { i, j, x: c.position.x, y: c.position.y, v: [(r() - .5) * 6, 4 + r() * 6, 10 + r() * 10], w: [(r() - .5) * 6, (r() - .5) * 6, (r() - .5) * 6] };
    GO.chunks.push(c);
  }
  // cracks
  GO.cracks = new THREE.Group(); g.add(GO.cracks);
  const crackPts = [[0, 1, 1.5, 4, -0.5, 6.5, 1, 9, 0.2, 11.5], [-4, 3, -2.5, 5.5, -3.5, 8], [4.5, 2, 3, 5, 5, 7.5, 3.5, 10]];
  crackPts.forEach(cp => { for (let k = 0; k < cp.length - 2; k += 2) { const a = V3(cp[k], cp[k + 1], 0.5), b = V3(cp[k + 2], cp[k + 3], 0.5); lineBetween(GO.cracks, a, b, 0.12, 0x111111); } });
  // water block upstream
  GO.water = box(16, 1, 70, M(0x2f86d6), 0, 0.5, -35.5, g); GO.water.castShadow = false;
  GO.wTex = streakTex('#2f86d6', '#8fd0ff', 40, 9);
  GO.flood = box(16, 1, 1, new THREE.MeshToonMaterial({ color: 0x3f96e0, gradientMap: gm }), 0, 0, 0, g); GO.flood.castShadow = false;
  GO.foam = particles(g, 140, new THREE.IcosahedronGeometry(1, 0), M(0xffffff, { flat: true })); GO.fr = []; for (let i = 0; i < 140; i++) GO.fr.push([r(), r(), r()]);
  // arrows
  GO.arrows = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const a = new THREE.Group(); a.position.set(-5 + i * 5, 2.2 + j * 3.4, -3); g.add(a);
    const sh = cyl(0.35, 0.35, 3, 0xd7262e, 0, 0, -1.5, a, 10); sh.rotation.x = Math.PI / 2;
    const hd = mesh(new THREE.ConeGeometry(0.9, 1.4, 14), M(0xd7262e), 0, 0, 0.6, a); hd.rotation.x = Math.PI / 2;
    GO.arrows.push(a);
  }
  GO.eng = makeEngineer(); g.add(GO.eng.g); GO.eng.g.scale.setScalar(2.2); GO.eng.g.position.set(13, 15, 8); GO.eng.g.rotation.y = -1.1;
}
function gorgeReset() {
  setSky(...SKY_DAY, 150, 600); sunDisk.visible = true; sunDisk.position.set(-400, 600, -900); sunDisk.lookAt(0, 0, 0);
  setSun(V3(0, 5, 0), V3(-0.5, 1, 0.6), 50, 1.9); hemi.intensity = 1.25;
}
function gorgeState(push, crack, brk, t, f) {
  // push 0..1 bowing ; crack 0..1 ; brk = seconds since break (or <0)
  const lvl = 4 + push * 7.5;
  GO.water.scale.y = lvl; GO.water.position.y = lvl / 2;
  GO.cracks.visible = crack > 0; GO.cracks.scale.set(1, clamp(crack * 1.4), 1);
  GO.arrows.forEach((a, k) => { a.visible = push > 0.05 && brk < 0; const s = 0.6 + push * 0.6; a.scale.setScalar(s); a.position.z = -3.2 + Math.sin(t * 10 + k) * 0.35 * push; });
  GO.chunks.forEach(c => {
    const u = c.userData; const bow = Math.sin(((u.x + 8) / 16) * Math.PI) * (u.y / 12);
    if (brk < 0) { c.position.set(u.x, u.y, bow * push * 0.9 + (crack > 0 ? Math.sin(f * 2.1 + u.i * 3) * 0.05 * crack : 0)); c.rotation.set(0, 0, 0); }
    else { const tt = brk * (0.6 + (u.y / 12) * 0.8); c.position.set(u.x + u.v[0] * tt, Math.max(u.y + u.v[1] * tt - 4.9 * tt * tt, 1), bow * 0.9 + u.v[2] * tt * 1.3); c.rotation.set(u.w[0] * tt, u.w[1] * tt, u.w[2] * tt); }
  });
  if (brk >= 0) {
    GO.flood.visible = true; const L = Math.min(brk * 40, 70), h = Math.max(11.5 - brk * 3, 3);
    GO.flood.scale.set(1, h, L + 0.1); GO.flood.position.set(0, h / 2, L / 2);
    GO.water.scale.y = Math.max(11.5 - brk * 4, 2.5); GO.water.position.y = GO.water.scale.y / 2;
    GO.foam.count = 140;
    GO.fr.forEach((d, i) => setInst(GO.foam, i, -7.5 + d[0] * 15, h * (0.5 + d[1] * 0.6), L * d[2] + 0.5, (0.6 + d[1]) * clamp(brk * 3), d[0] * 9 + brk * 3, d[1] * 9, 0));
    GO.foam.instanceMatrix.needsUpdate = true;
  } else { GO.flood.visible = false; GO.foam.count = 0; }
}

// =====================================================================
// SET 4: CUTAWAY (hollow dam, penstock, turbine)
// =====================================================================
const cut = new THREE.Group(); scene.add(cut);
const CU = {};
{
  const g = cut, r = rng(55);
  box(600, 2, 600, 0x79c05a, 0, -1, 0, g);
  // rock base
  box(24, 4, 120, 0x8a6a48, 0, -1.9, 20, g);
  const P = [[0, 0], [0, 40], [8, 40], [8, 34], [32, 2], [32, 0]];
  const sh = new THREE.Shape(P.map(a => new THREE.Vector2(a[0], a[1])));
  const hole = [[4, 4], [26, 4], [10, 28], [4, 32]];
  sh.holes.push(new THREE.Path(hole.map(a => new THREE.Vector2(a[0], a[1]))));
  const L = 20;
  const dg = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false });
  const dam = new THREE.Mesh(dg, [M(0xf0e9da), M(0xc9c4ba)]); dam.castShadow = dam.receiveShadow = true;
  dam.rotation.y = -Math.PI / 2; dam.position.set(10, 0, 0); g.add(dam);
  // back wall to close the cell (far end)
  const backShape = new THREE.Shape(hole.map(a => new THREE.Vector2(a[0], a[1])));
  const bw = mesh(new THREE.ExtrudeGeometry(backShape, { depth: 0.5, bevelEnabled: false }), M(0xa8a399), -9.4, 0, 0, g); bw.rotation.y = -Math.PI / 2;
  // plug that slides out (solid -> hollow)
  CU.plug = mesh(new THREE.ExtrudeGeometry(backShape, { depth: L - 0.6, bevelEnabled: false }), M(0xb3ab9c), 10.0, 0, 0, g); CU.plug.rotation.y = -Math.PI / 2;
  // interior lamps + stairs
  for (let k = 0; k < 4; k++) { sph(0.35, M(0xfff2a0, { emissive: 0xffe680, ei: 1 }), -8.8, 8 + k * 5.5, 6 + (k % 2) * 2, g); }
  for (let k = 0; k < 8; k++) box(3, 0.4, 1.2, 0x8a8f99, -6, 4.2 + k * 0.8, 6 + k * 1.2, g);
  // upstream lake block
  CU.lake = box(20, 36, 80, M(0x2f86d6, { opacity: 0.85, depthWrite: true }), 0, 18, -40.1, g); CU.lake.castShadow = false;
  // penstock (half pipe) along downstream face: from (z=9,y=31) to (z=31,y=6)
  const a0 = V3(2, 32, 10.5), a1 = V3(2, 6.5, 30.8), a2 = V3(2, 3.2, 38.5);
  CU.path = new THREE.CatmullRomCurve3([V3(2, 33, 6), a0, V3(2, 19, 20.5), a1, a2]);
  const tube = new THREE.TubeGeometry(CU.path, 80, 2.0, 20, false);
  CU.pipe = new THREE.Mesh(tube, M(0x9aa3ad, { side: THREE.DoubleSide, opacity: 0.35, depthWrite: false })); g.add(CU.pipe);
  CU.pipe2 = new THREE.Mesh(new THREE.TubeGeometry(CU.path, 80, 2.05, 20, false), M(0x6b7280, { opacity: 0.15 })); g.add(CU.pipe2);
  // pipe flanges
  for (let k = 1; k < 10; k++) { const pt = CU.path.getPointAt(k / 10), tg = CU.path.getTangentAt(k / 10); const fl = mesh(new THREE.TorusGeometry(2.1, 0.22, 8, 24), M(0x6b7280), 0, 0, 0, g); fl.position.copy(pt); fl.lookAt(pt.clone().add(tg)); }
  // water particles in pipe
  CU.wp = particles(g, 260, new THREE.SphereGeometry(1, 8, 6), M(0x58b4f0, { noOutline: true }));
  CU.wp2 = particles(g, 90, new THREE.SphereGeometry(1, 8, 6), M(0xffffff, { noOutline: true }));
  CU.wr = []; for (let i = 0; i < 350; i++) CU.wr.push([r(), r(), r(), r()]);
  // powerhouse cut (z 32..50, y 0..16), open towards +x
  box(20, 1, 20, 0xcfc6b5, 0, 0.5, 41, g);
  box(20, 16, 1, 0xe9e2d4, 0, 8, 50.5, g); box(1, 16, 20, 0xe2d9c6, -9.5, 8, 41, g); box(20, 1, 20, 0x8a8f99, 0, 16.5, 41, g);
  box(20.2, 1.2, 0.6, 0xff7a1a, 0, 14, 50.9, g);
  // spiral case + runner + shaft + generator
  CU.tg = new THREE.Group(); CU.tg.position.set(2, 3.6, 42); g.add(CU.tg);
  const sc = mesh(new THREE.TorusGeometry(4.2, 1.6, 12, 32, Math.PI * 1.25), M(0x8c94a0), 0, 0, 0, CU.tg); sc.rotation.x = Math.PI / 2; sc.rotation.z = Math.PI * 0.6; sc.scale.z = 0.8;
  CU.runner = new THREE.Group(); CU.tg.add(CU.runner);
  cyl(1.2, 0.8, 1.8, 0xcf9b4a, 0, 0, 0, CU.runner, 20);
  for (let k = 0; k < 13; k++) { const bl = box(2.1, 1.4, 0.18, 0xe0b45e, 0, 0, 0, CU.runner); const a = k / 13 * Math.PI * 2; bl.position.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9); bl.rotation.set(0.5, -a, 0); }
  cyl(0.45, 0.45, 7, 0x6b7280, 0, 4.2, 0, CU.tg, 14);
  CU.gen = new THREE.Group(); CU.gen.position.y = 8.4; CU.tg.add(CU.gen);
  cyl(4.2, 4.2, 3.2, 0xd7262e, 0, 0, 0, CU.gen, 32); cyl(4.4, 4.4, 0.5, 0x333333, 0, 1.6, 0, CU.gen, 32); cyl(2.2, 2.2, 0.6, 0xffd23f, 0, 1.9, 0, CU.gen, 24);
  CU.genStripe = box(0.5, 3.25, 0.3, 0xffffff, 4.1, 0, 0, CU.gen);
  // gauge
  CU.gauge = new THREE.Group(); g.add(CU.gauge); CU.gauge.position.copy(CU.path.getPointAt(0.55)).add(V3(2.6, 0.8, 0)); CU.gauge.rotation.y = Math.PI / 2;
  cyl(1.4, 1.4, 0.5, 0x333333, 0, 0, 0, CU.gauge, 32).rotation.x = Math.PI / 2;
  const face = cyl(1.2, 1.2, 0.55, 0xffffff, 0, 0, 0.05, CU.gauge, 32); face.rotation.x = Math.PI / 2;
  const red = mesh(new THREE.RingGeometry(0.75, 1.1, 20, 1, -0.35, 1.2), M(0xd7262e, { basic: true, noOutline: true }), 0, 0, 0.34, CU.gauge);
  const grn = mesh(new THREE.RingGeometry(0.75, 1.1, 20, 1, 0.85, 1.9), M(0x2b9a3e, { basic: true, noOutline: true }), 0, 0, 0.34, CU.gauge);
  CU.needle = new THREE.Group(); CU.needle.position.z = 0.4; CU.gauge.add(CU.needle);
  box(0.12, 1.0, 0.08, 0x111111, 0, 0.45, 0, CU.needle); sph(0.16, 0x111111, 0, 0, 0, CU.needle);
  cyl(0.25, 0.25, 1.4, 0x6b7280, 0, -1.6, -0.3, CU.gauge, 10);
  // bulb (luz)
  CU.bulb = new THREE.Group(); CU.bulb.position.set(2, 25, 46); g.add(CU.bulb);
  CU.bulbGlass = sph(2.2, M(0xfff7c2), 0, 0, 0, CU.bulb); CU.bulbOn = M(0xffe14d, { emissive: 0xffd000, ei: 1.0 });
  cyl(1.1, 1.1, 1.6, 0x9aa3ad, 0, -2.4, 0, CU.bulb, 16); cyl(0.8, 0.5, 0.8, 0x333333, 0, -3.4, 0, CU.bulb, 16);
  CU.glow = mesh(new THREE.SphereGeometry(3.6, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1a0, transparent: true, opacity: 0, depthWrite: false }), 0, 0, 0, CU.bulb); CU.glow.material.userData.outlineParameters = { visible: false }; CU.glow.castShadow = false;
  lineBetween(g, V3(2, 21.2, 46), V3(2, 17, 46), 0.15);
  // background
  hill(g, -80, 0, -60, 60, 50, 40, 0x5fae4a, 61); hill(g, 90, 0, -80, 70, 45, 50, 0x66b84f, 62); hill(g, 120, 0, 60, 60, 30, 60, 0x57a646, 63); hill(g, -110, 0, 90, 60, 30, 50, 0x63ad4c, 64);
  for (let i = 0; i < 22; i++) tree(g, 22 + r() * 60, 0, -20 + r() * 110, 1.6 + r(), r);
  for (let i = 0; i < 12; i++) tree(g, -25 - r() * 50, 0, 30 + r() * 60, 1.6 + r(), r);
  CU.river = box(30, 0.6, 200, M(0x2f86d6, { noOutline: true }), 0, 0.3, 150, g);
  cloud(g, -30, 70, -150, 4); cloud(g, 60, 80, -120, 3.5); cloud(g, 120, 60, 80, 3);
  tower(g, 30, 0, 60, 2); tower(g, 45, 0, 100, 2);
  CU.eng = makeEngineer(); g.add(CU.eng.g); CU.eng.g.scale.setScalar(1.9);
}
function cutReset() {
  setSky(...SKY_DAY, 250, 1000); sunDisk.visible = true; sunDisk.position.set(900, 900, -1200); sunDisk.lookAt(0, 0, 0);
  setSun(V3(0, 15, 20), V3(1, 1.1, 0.4), 70, 1.9); hemi.intensity = 1.3;
  CU.plug.visible = false; CU.eng.g.visible = false;
  CU.wp.count = 0; CU.wp2.count = 0; CU.glow.material.opacity = 0; CU.bulbGlass.material = M(0xfff7c2);
}
function cutWater(t, amount = 1, speed = 1) {
  CU.wp.count = Math.floor(260 * amount); CU.wp2.count = Math.floor(90 * amount);
  for (let i = 0; i < 350; i++) {
    const d = CU.wr[i]; const im = i < 260 ? CU.wp : CU.wp2; const k = i < 260 ? i : i - 260; if (k >= im.count) continue;
    const u = (d[0] + t * 0.35 * speed) % 1; const pt = CU.path.getPointAt(u);
    const rr = 1.5 * Math.sqrt(d[1]), a = d[2] * Math.PI * 2;
    const tg = CU.path.getTangentAt(u); _q.setFromUnitVectors(V3(0, 1, 0), tg); _p.set(pt.x + Math.cos(a) * rr, pt.y + Math.sin(a) * rr * 0.8, pt.z + Math.sin(a) * rr * 0.5); const sc = 0.16 + d[3] * 0.14; _s.set(sc, sc * 4, sc); _m4.compose(_p, _q, _s); im.setMatrixAt(k, _m4);
  }
  CU.wp.instanceMatrix.needsUpdate = CU.wp2.instanceMatrix.needsUpdate = true;
}

// =====================================================================
// SET 5: TURBINE HALL
// =====================================================================
const hall = new THREE.Group(); scene.add(hall);
const HA = {};
{
  const g = hall;
  const len = 130;
  box(len + 20, 1, 34, 0xb8b2a6, len / 2 - 10, -0.5, 0, g);
  for (let i = 0; i < 14; i++) box(len + 20, 0.03, 0.15, 0x9a948a, len / 2 - 10, 0.02, -16 + i * 2.5, g, { noOutline: true });
  box(len + 20, 30, 1, 0xe9e2d4, len / 2 - 10, 15, -17, g);
  box(len + 20, 1, 34, 0xd8d0c0, len / 2 - 10, 30, 0, g);
  // windows + columns on back wall
  for (let i = 0; i < 22; i++) { const x = -8 + i * 6.5; box(1.2, 30, 1.6, 0xcfc6b5, x, 15, -16.2, g); box(4.2, 8, 0.3, 0x8fd3ff, x + 3.25, 20, -16.4, g, { basic: true }); box(4.4, 0.4, 0.6, 0xffffff, x + 3.25, 15.8, -16.2, g); }
  box(len + 20, 1.2, 0.4, 0xff7a1a, len / 2 - 10, 11.5, -16.2, g);
  // crane
  box(len + 20, 1.2, 1.2, 0xffd23f, len / 2 - 10, 26, -14, g); box(len + 20, 1.2, 1.2, 0xffd23f, len / 2 - 10, 26, 14, g);
  HA.crane = new THREE.Group(); g.add(HA.crane);
  box(1.6, 1.8, 30, 0xffb000, 0, 27.4, 0, HA.crane); box(3, 2, 3, 0x333333, 0, 25.8, 0, HA.crane);
  cyl(0.06, 0.06, 8, 0x222222, 0, 21, 0, HA.crane, 5); mesh(new THREE.TorusGeometry(0.6, 0.15, 6, 14, Math.PI * 1.4), M(0x333333), 0, 16.8, 0, HA.crane);
  // railings along walkway
  box(len + 20, 0.15, 0.15, 0xffd23f, len / 2 - 10, 1.3, 7.5, g);
  for (let x = -8; x < len + 8; x += 3) box(0.15, 1.3, 0.15, 0xffd23f, x, 0.65, 7.5, g);
  // generators: 20
  HA.gens = [];
  for (let i = 0; i < 20; i++) {
    const gg = new THREE.Group(); gg.position.set(i * 6.4, 0, -4); g.add(gg);
    cyl(2.7, 2.9, 1.8, 0xe2dccf, 0, 0.9, 0, gg, 28);
    const ring = cyl(2.5, 2.5, 0.5, 0xd7262e, 0, 2.05, 0, gg, 28);
    const top = cyl(1.4, 1.6, 0.9, 0x6b7280, 0, 2.6, 0, gg, 20);
    const cap = cyl(0.6, 0.6, 0.5, 0xffd23f, 0, 3.2, 0, gg, 14);
    const stripe = box(0.3, 0.55, 0.4, 0xffffff, 2.45, 2.05, 0, gg);
    const rot = new THREE.Group(); gg.add(rot); rot.add(stripe); rot.add(cap);
    const bolt = boltMesh(); bolt.position.set(-0.3, 5.2, 0); bolt.scale.setScalar(0.9); gg.add(bolt);
    HA.gens.push({ gg, ring, rot, bolt });
  }
  // waves (two tubes) over halves
  HA.waves = [0x1f6fd1, 0x2b9a3e].map(c => { const m = mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V3(0, 0, 0), V3(1, 0, 0)), 2, 0.3, 6), M(c), 0, 0, 0, g); return m; });
  HA.eng = makeEngineer(); g.add(HA.eng.g); HA.eng.g.scale.setScalar(2.2); HA.eng.g.position.set(30, 0, 4); HA.eng.g.rotation.y = 0.4;
}
function waveGeo(x0, x1, y, z, freq, amp, phase) {
  const pts = []; for (let i = 0; i <= 120; i++) { const x = lerp(x0, x1, i / 120); pts.push(V3(x, y + Math.sin((x - x0) * freq + phase) * amp, z)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.28, 6);
}
function hallReset() {
  setSky(0xd8d0c0, 0xe9e2d4, 150, 500); sunDisk.visible = false;
  setSun(V3(60, 0, 0), V3(0.3, 1, 0.8), 90, 1.4); hemi.intensity = 1.5;
  HA.gens.forEach(G => { G.ring.material = M(0xd7262e); G.bolt.visible = false; });
  HA.waves.forEach(w => w.visible = false);
}
function hallSpin(t, speedA = 1, speedB = 1) { HA.gens.forEach((G, i) => { G.rot.rotation.y = t * (i < 10 ? speedA : speedB) * 3; }); }

// =====================================================================
// SET 6: WATERFALLS (×40)
// =====================================================================
const falls = new THREE.Group(); scene.add(falls);
const FA = {};
{
  const g = falls, r = rng(77);
  box(2000, 2, 2000, 0x4f9e44, 0, -1, 0, g);
  FA.tex = streakTex('#e9f7ff', '#9fd4f7', 90, 17); FA.tex.repeat.set(3, 1);
  const wm = new THREE.MeshToonMaterial({ map: FA.tex, gradientMap: gm }); wm.userData.outlineParameters = { visible: false };
  const unit = new THREE.Group();
  const cliff = mesh(new THREE.CylinderGeometry(10, 10, 9, 20, 1, true, -Math.PI * 0.45, Math.PI * 0.9), M(0x8a5c3a, { side: THREE.DoubleSide, flat: true }), 0, 4.5, 0, unit);
  const top = mesh(new THREE.RingGeometry(10, 16, 20, 1, Math.PI * 0.05, Math.PI * 0.9), M(0x4f9e44, { side: THREE.DoubleSide }), 0, 9, 0, unit); top.rotation.x = -Math.PI / 2;
  const sheet = mesh(new THREE.CylinderGeometry(9.5, 9.5, 9, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84), wm, 0, 4.5, 0, unit); sheet.castShadow = false;
  const pool = mesh(new THREE.CircleGeometry(9.4, 24), M(0x3a9be0, { noOutline: true }), 0, 0.2, 0, unit); pool.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 10; i++) { const s = sph(0.8 + r() * 1.2, M(0xffffff), Math.sin(i * 0.6 - 2.7) * 7.5, 0.6, Math.cos(i * 0.6 - 2.7) * 7.5, unit); }
  for (let i = 0; i < 7; i++) { const a = -1.3 + i * 0.43; tree(unit, Math.sin(a) * 13, 9, Math.cos(a) * 13, 0.9 + r() * 0.4, r); }
  unit.rotation.y = Math.PI;
  FA.units = [];
  for (let k = 0; k < 40; k++) {
    const u = k === 0 ? unit : unit.clone(); const col = k % 8, row = Math.floor(k / 8);
    u.position.set((col - 3.5) * 34, 0, -row * 34); g.add(u); FA.units.push(u);
  }
  FA.units[0].position.set(0, 0, 0);
  cloud(g, -80, 120, -260, 8); cloud(g, 120, 140, -320, 9);
}
function fallsReset() {
  setSky(...SKY_DAY, 300, 1400); sunDisk.visible = true; sunDisk.position.set(-700, 900, -1500); sunDisk.lookAt(0, 0, 0);
  setSun(V3(0, 0, -60), V3(-0.4, 1, 0.7), 170, 1.9); hemi.intensity = 1.25;
}

const SETS = { valley, room, gorge, cut, hall, falls };
const RESETS = { valley: valleyReset, room: roomReset, gorge: gorgeReset, cut: cutReset, hall: hallReset, falls: fallsReset };

// =====================================================================
// overlay (captions / labels / hook / impact)
// =====================================================================
const capEl = document.getElementById('cap'), hookEl = document.getElementById('hook'), impEl = document.getElementById('impact'), labsEl = document.getElementById('labs');
const WORDS = window.WORDS;
const KEY = new Set(['frenas', 'caudalosos', 'represa?', 'itaipú,', 'peor.', '196', 'paraná,', 'brasil', 'paraguay,', '210', 'maracaná.', 'empuja', 'parte,', 'represa.', 'hueca', 'cáscara', 'llueve,', 'arriba.', 'vertedero.', '14', '62.000', '40', 'iguazú.', 'difícil,', 'luz', 'presión', '20', '700', 'itaipú', '14.000', '86%', '9%', 'ojo,', '50', '60.', 'dos', '10', 'aguantó.', 'itaipú?', 'comenta.', 'gigante.', 'fuerte', 'compuertas', 'turbinas', 'brasil.', 'frecuencias,']);
const PRIO = w => /\d/.test(w) ? 3 : KEY.has(w.toLowerCase()) ? 2 : 0;
const cards = [];
{
  let cur = [];
  const flush = () => { if (cur.length) cards.push(cur); cur = []; };
  WORDS.forEach((w, i) => {
    cur.push(i);
    const txt = w[0]; const next = WORDS[i + 1];
    const longCard = cur.map(k => WORDS[k][0]).join(' ').length;
    if (/[.?!]$/.test(txt) || (/,$/.test(txt) && cur.length >= 2)) flush();
    else if (cur.length >= 4 || longCard > 16) flush();
    else if (next && next[1] - w[2] > 0.25) flush();
  });
  flush();
  // merge single-word tail cards into previous when tiny
  for (let i = cards.length - 1; i > 0; i--) if (cards[i].length === 1 && cards[i - 1].length <= 3 && !/[.?!]$/.test(WORDS[cards[i - 1].slice(-1)[0]][0])) { cards[i - 1] = cards[i - 1].concat(cards[i]); cards.splice(i, 1); }
}
const cardTimes = cards.map((c, i) => [WORDS[c[0]][1] - 2 / 30, i + 1 < cards.length ? WORDS[cards[i + 1][0]][1] - 2 / 30 : window.DUR + 1]);
const cardHL = cards.map(c => { let best = -1, bp = 0; c.forEach(k => { const p = PRIO(WORDS[k][0]); if (p > bp) { bp = p; best = k; } }); return best; });
let lastCard = -2;
function captions(t) {
  let ci = -1; for (let i = 0; i < cards.length; i++) if (t >= cardTimes[i][0] && t < cardTimes[i][1]) ci = i;
  if (ci !== lastCard) {
    lastCard = ci;
    capEl.innerHTML = ci < 0 ? '' : cards[ci].map(k => { const w = WORDS[k][0].replace(/[,]$/, ''); return k === cardHL[ci] ? `<span class="w hl"><span>${w}</span></span>` : `<span class="w">${w}</span>`; }).join(' ');
  }
  if (ci >= 0) {
    const k = (t - cardTimes[ci][0]) * 30; const s = k < 3 ? lerp(0.85, 1.07, k / 3) : k < 6 ? lerp(1.07, 1, (k - 3) / 3) : 1;
    capEl.style.transform = `scale(${s})`;
  }
}
function hook(t) {
  if (t < 2.4) {
    const k = t * 30; const s = k < 4 ? lerp(0.6, 1.08, k / 4) : k < 8 ? lerp(1.08, 1, (k - 4) / 4) : 1;
    hookEl.innerHTML = `<div class="l1">ITAIPÚ · BRASIL / PARAGUAY</div><div class="l2 stroke">¿CÓMO FRENAS<br>ESTE RÍO?</div>`;
    hookEl.style.transform = `scale(${s})`; hookEl.style.opacity = t > 2.2 ? (2.4 - t) / 0.2 : 1;
  } else hookEl.innerHTML = '';
}
function impact(spec, t) {
  if (!spec || t < spec.t || t > (spec.t1 ?? 99)) { impEl.innerHTML = ''; return; }
  const k = (t - spec.t) * 30; const s = k < 4 ? lerp(0.3, 1.15, k / 4) : k < 8 ? lerp(1.15, 1, (k - 4) / 4) : 1;
  impEl.className = 'stroke ' + (spec.cls || '');
  impEl.innerHTML = `<span>${spec.text}</span>${spec.sub ? `<small class="stroke">${spec.sub}</small>` : ''}`;
  impEl.style.transform = `scale(${s}) rotate(${spec.rot ?? -2}deg)`;
  if (spec.top) impEl.style.top = spec.top + 'px'; else impEl.style.top = '300px';
}
const _v = new THREE.Vector3();
function labels(list, t) {
  let html = '';
  (list || []).forEach(L => {
    if (t < (L.t ?? -1) || t > (L.t1 ?? 999)) return;
    _v.copy(L.pos).project(camera); if (_v.z > 1) return;
    const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
    const k = (t - (L.t ?? 0)) * 30; const s = k < 4 ? lerp(0.4, 1.1, k / 4) : k < 7 ? lerp(1.1, 1, (k - 4) / 3) : 1;
    html += `<div class="lab ${L.cls || ''}" style="left:${x}px;top:${y}px;transform:translate(-50%,-100%) scale(${s})">${L.text}</div>`;
  });
  labsEl.innerHTML = html;
}

// =====================================================================
// SHOTS
// =====================================================================
const cam = (p0, p1, l0, l1, fov0 = 40, fov1) => p => ({ pos: p0.clone().lerp(p1, p), look: l0.clone().lerp(l1, p), fov: lerp(fov0, fov1 ?? fov0, p) });
const SH = [];
function shot(t0, set, o) { SH.push({ t0, set, ...o }); }

// 1 hook: spillway roaring, low angle downstream
shot(0, 'valley', {
  cam: cam(V3(-20, 4, 118), V3(-14, 5, 100), V3(30, 14, 20), V3(30, 15, 10), 46, 42), ease: 'lin',
  up(p, t, f) { valleyWater(f, 1, t); VL.gates.forEach(gt => gt.position.y = 20.4); }
});
// 2 engineer worried on crest
shot(2.40, 'valley', {
  cam: cam(V3(-1.2, 24.3, 9.5), V3(-0.8, 24.0, 8.0), V3(-2.8, 22.3, 1.5), V3(-2.8, 22.4, 1.5), 38, 34),
  up(p, t, f) {
    valleyWater(f, 1, t); VL.gates.forEach(gt => gt.position.y = 20.4); engAt(-3, 20.25, 1.8, 0.25);
    pose(VL.eng, { brow: 'worried', mouth: talk(f), armL: [0.6, 0.2, 1.6], armR: [0.6, 0.2, 1.6], headY: 0.15, lean: 0.05 }, t);
  }
});
// 3 aerial establishing orbit
shot(4.08, 'valley', {
  cam: p => { const a = lerp(-0.55, -0.25, p); return { pos: V3(Math.sin(a) * 150 + 10, lerp(85, 70, p), Math.cos(a) * 150 + 30), look: V3(10, 8, 10), fov: 42 }; },
  labels: [{ text: 'ITAIPÚ', pos: V3(-5, 26, 2), cls: 'red big', t: 4.75 }],
  up(p, t, f) { valleyWater(f, 1, t); VL.gates.forEach(gt => gt.position.y = 20.4); }
});
// 4 engineer: each solution, worse problem
shot(5.92, 'valley', {
  cam: cam(V3(-3.0, 23.6, 11), V3(-3.2, 23.0, 7.5), V3(-3.2, 22.6, 1.8), V3(-3.2, 22.9, 1.8), 34, 30),
  up(p, t, f) {
    valleyWater(f, 0, t); engAt(-3.2, 20.25, 1.8, 0.0);
    const k = ease(ramp(t, 6.4, 6.8));
    pose(VL.eng, { brow: t > 6.9 ? 'worried' : 'raised', mouth: talk(f), armL: [lerp(0.2, 2.6, k), 0.4, lerp(0.3, 1.9, k)], armR: [0.5, lerp(0.15, 0.9, ease(ramp(t, 6.0, 6.3))), 1.3], tilt: 0.06 * k, headZ: -0.1 * k }, t);
  }
});
// 5 wall rises from riverbed
shot(7.84, 'valley', {
  cam: cam(V3(-75, 34, 85), V3(-62, 30, 75), V3(-5, 8, 6), V3(-5, 10, 6), 42),
  up(p, t, f) {
    VL.lake.position.y = lerp(-0.6, 2, p); VL.damG.scale.y = Math.max(0.02, eout(ramp(t, 7.9, 9.3)));
    VL.sp.visible = true;
  }
});
// 6 low angle, 196 m
shot(9.44, 'valley', {
  cam: cam(V3(-22, 1.5, 44), V3(-20, 2.5, 38), V3(-10, 22, 8), V3(-10, 23, 8), 50, 46),
  impact: { text: '196 M', t: 9.6, sub: 'DE ALTURA', cls: 'white' },
  up(p, t, f) { VL.lake.position.y = 16; }
});
// 7 map: Brasil / Paraguay
shot(11.68, 'room', {
  cam: cam(V3(0.5, 34, 24), V3(0.5, 30, 20), V3(0.5, 8, -2.5), V3(0.8, 8, -3), 42, 40),
  labels: [{ text: 'PARAGUAY', pos: V3(-2.6, 9.6, -0.5), cls: 'red', t: 11.95 }, { text: 'BRASIL', pos: V3(5.5, 10.0, -1), cls: 'green', t: 12.3 }, { text: 'ITAIPÚ', pos: V3(1.15, 11.6, -4.8), cls: 'yellow', t: 11.7 }, { text: 'RÍO PARANÁ', pos: V3(1.0, 9.3, 4.5), cls: 'blue noarrow', t: 12.0 }],
  up(p, t, f) { const s = 1 + 0.25 * Math.sin(t * 6); MR.ring.scale.set(s, s, s); }
});
// 8 210 stadiums
shot(13.04, 'valley', {
  cam: cam(V3(-170, 55, 175), V3(-160, 48, 160), V3(-115, 4, 80), V3(-105, 5, 70), 44),
  impact: { text: '210', sub: 'ESTADIOS DE CONCRETO', t: 13.92, cls: 'red' },
  up(p, t, f) {
    VL.stB.count = VL.stF.count = 210;
    for (let i = 0; i < 210; i++) {
      const col = i % 15, row = Math.floor(i / 15); const x = -158 + col * 4.9, z = 50 + row * 4.6;
      const appear = 13.1 + (i / 210) * 2.2; const k = clamp((t - appear) * 6); const s = k < 0.7 ? k / 0.7 * 1.15 : lerp(1.15, 1, (k - 0.7) / 0.3);
      setInst(VL.stB, i, x, 0, z, s, 0, 0, 0); _m4.identity(); VL.stB.getMatrixAt(i, _m4); _m4.scale(V3(1.3, 1, 1)); VL.stB.setMatrixAt(i, _m4);
      setInst(VL.stF, i, x, 0.15 * s, z, s); VL.stF.getMatrixAt(i, _m4); _m4.scale(V3(1.3, 1, 1)); VL.stF.setMatrixAt(i, _m4);
    }
    VL.stB.instanceMatrix.needsUpdate = VL.stF.instanceMatrix.needsUpdate = true;
  }
});
// 9 water pushes a straight wall
shot(15.76, 'gorge', {
  cam: cam(V3(3, 22, 34), V3(2, 19, 28), V3(0, 5, -4), V3(0, 6, -4), 46),
  up(p, t, f) { gorgeState(ease(ramp(t, 15.8, 18.2)), 0, -1, t, f); pose(GO.eng, { brow: 'worried', armL: [0.4, 0.3, 1.2], armR: [0.4, 0.3, 1.2], eyeBig: 1.1 }, t); }
});
// 10 cracks (punch in)
shot(18.32, 'gorge', {
  cam: cam(V3(6, 7, 14), V3(4, 6.5, 10.5), V3(0, 6, 0), V3(0, 6, 0), 46, 42),
  up(p, t, f) { gorgeState(1, ramp(t, 18.35, 19.1), -1, t, f); }
});
// 11 break + flood
shot(19.36, 'gorge', {
  cam: p => { const b = cam(V3(10, 26, 50), V3(14, 30, 62), V3(0, 4, 4), V3(0, 3, 10), 50)(p); b.pos.x += Math.sin(p * 60) * 0.5 * (1 - p); b.pos.y += Math.cos(p * 55) * 0.5 * (1 - p); return b; },
  up(p, t, f) { gorgeState(1, 1, t - 19.4, t, f); pose(GO.eng, { brow: 'worried', mouth: 1, oShape: true, smile: false, armL: [2.8, 0.3, 0.3], armR: [2.8, 0.3, 0.3], eyeBig: 1.3 }, t); }
});
// 12 hollow reveal
shot(20.72, 'cut', {
  cam: p => { const a = lerp(1.75, 1.2, ease(p)); return { pos: V3(Math.sin(a) * 78, lerp(30, 24, p), Math.cos(a) * 78 + 16), look: V3(0, 17, 16), fov: 42 }; },
  labels: [{ text: 'HUECA', pos: V3(10, 18, 13), cls: 'red', t: 21.5 }],
  up(p, t, f) { const k = eout(ramp(t, 21.1, 21.9)); CU.plug.visible = k < 1; CU.plug.position.x = 10 + k * 40; }
});
// 13 inside the shell
shot(22.32, 'cut', {
  cam: cam(V3(9.5, 5.2, 22), V3(8.5, 5.0, 20), V3(-4, 14, 8), V3(-4, 18, 7), 62, 58),
  up(p, t, f) { CU.eng.g.visible = true; CU.eng.g.position.set(1.5, 4, 13); CU.eng.g.rotation.y = 0.9; pose(CU.eng, { brow: 'raised', headX: -0.5, armR: [2.4, 0.5, 0.2], mouth: talk(f) }, t); }
});
// 14 rain on crest
shot(23.84, 'valley', {
  cam: cam(V3(1.5, 22.5, 8.5), V3(1.2, 22.2, 7.6), V3(-1.5, 23.4, 1.5), V3(-1.5, 23.6, 1.5), 40, 36),
  rain: 1,
  up(p, t, f) {
    engAt(-1.5, 20.25, 1.8, 0.4); VL.umb.visible = true;
    pose(VL.eng, { brow: 'worried', headX: -0.35, armR: [0.9, 0.05, 0.9], armL: [0.2, 0.15, 0.2], mouth: talk(f) }, t);
  }
});
// 15 lake rises, overtop
shot(24.80, 'valley', {
  cam: cam(V3(-78, 30, 60), V3(-72, 28, 52), V3(-5, 14, 4), V3(-5, 15, 4), 40),
  rain: 1,
  labels: [{ text: '¡SE DESBORDA!', pos: V3(-5, 26, 2), cls: 'red', t: 26.2 }],
  up(p, t, f) {
    const k = ease(ramp(t, 24.9, 26.4)); VL.lake.position.y = lerp(16, 19.7, k);
    const o = ramp(t, 26.1, 26.6); VL.over.visible = o > 0; VL.over.material.opacity = o * 0.95; valleyWater(f, 0, t);
  }
});
// 16 reveal spillway
shot(27.12, 'valley', {
  cam: cam(V3(104, 44, 80), V3(97, 38, 72), V3(60, 12, 20), V3(60, 12, 18), 44),
  labels: [{ text: 'VERTEDERO', pos: V3(60.3, 23.5, 0.8), cls: 'red big', t: 27.6 }],
  up(p, t, f) { }
});
// 17 14 gates open one by one
shot(28.56, 'valley', {
  cam: cam(V3(60, 12.5, 28), V3(60, 13.2, 22), V3(60, 17, 1), V3(60, 18, 1), 50, 48),
  impact: { text: '14', sub: 'COMPUERTAS', t: 28.6, cls: 'red', top: 260 },
  up(p, t, f) {
    let open = 0;
    VL.gates.forEach((gt, i) => { const k = eout(ramp(t, 28.7 + i * 0.09, 29.2 + i * 0.09)); gt.position.y = lerp(15, 20.4, k); open += k; });
    valleyWater(f, ease(open / 14) * ramp(t, 28.9, 30.3), t);
  }
});
// 18 huge jet, 62.000 m3/s
shot(30.40, 'valley', {
  cam: cam(V3(110, 10, 120), V3(100, 14, 105), V3(55, 10, 50), V3(55, 12, 40), 46),
  impact: { text: '62.000 m³/s', t: 30.5, cls: 'white', sub: 'POR SEGUNDO' },
  up(p, t, f) { valleyWater(f, 1, t); VL.gates.forEach(gt => gt.position.y = 20.4); }
});
// 19 ×40 Iguazú
shot(32.56, 'falls', {
  cam: p => { const k = ease(ramp(p, 0.15, 1)); return { pos: V3(0, lerp(10, 190, k), lerp(32, 240, k)), look: V3(0, lerp(5, 0, k), lerp(0, -70, k)), fov: 44 }; },
  impact: { text: '×40', sub: 'LAS CATARATAS DEL IGUAZÚ', t: 32.65, cls: 'red' },
  up(p, t, f) { FA.tex.offset.y = f * 0.05; FA.units.forEach((u, k) => u.visible = k === 0 || t > 33.05 + k * 0.03); }
});
// 20 engineer: the hardest part (sunny, serious)
shot(34.96, 'valley', {
  cam: cam(V3(-6, 22.9, 6.6), V3(-5.6, 22.8, 5.0), V3(-4, 22.6, 1.8), V3(-4, 22.65, 1.8), 34, 30),
  up(p, t, f) { valleyWater(f, 0, t); engAt(-4, 20.25, 1.8, -0.45); pose(VL.eng, { brow: 'angry', mouth: talk(f), armL: [0.25, 0.1, 2.3], armR: [0.25, 0.1, 2.3], twist: 0.0, headY: -0.1 }, t); }
});
// 21a water -> light
shot(36.80, 'cut', {
  cam: cam(V3(20, 23, 50), V3(17, 23.5, 48.5), V3(2, 21.5, 46), V3(2, 22, 46), 44, 40),
  up(p, t, f) {
    cutWater(t, 1, 1.6); const on = ramp(t, 37.55, 37.85);
    CU.bulbGlass.material = on > 0.5 ? CU.bulbOn : M(0xfff7c2); CU.glow.material.opacity = on * (0.35 + 0.08 * Math.sin(t * 20));
    CU.runner.rotation.y = t * 6;
  }
});
// 21b pressure gauge
shot(38.0, 'cut', {
  cam: p => { const g = CU.gauge.position; return { pos: V3(g.x + lerp(11, 8, p), g.y + 1.2, g.z + lerp(3, 2, p)), look: V3(g.x, g.y + 0.2, g.z), fov: 44 }; },
  labels: [{ text: 'PRESIÓN', pos: V3(0, 0, 0), dyn: 'gauge', cls: 'red', t: 38.4 }],
  up(p, t, f) {
    cutWater(t, 1, 1.6); CU.bulbGlass.material = CU.bulbOn; CU.glow.material.opacity = 0.35;
    const pr = ease(ramp(t, 38.1, 39.3)); CU.needle.rotation.z = lerp(1.9, -0.5, pr) + Math.sin(t * 50) * 0.06 * pr;
    CU.gauge.position.x = CU.path.getPointAt(0.55).x + 2.6 + Math.sin(t * 70) * 0.05 * pr;
  }
});
// 22 down the penstock
shot(39.60, 'cut', {
  cam: p => { const u = lerp(0.12, 0.86, ease(p)); const pt = CU.path.getPointAt(u); const ah = CU.path.getPointAt(Math.min(u + 0.1, 1)); return { pos: pt.clone().add(V3(7.5, 3, 0)), look: ah.clone().add(V3(0, -1, 0)), fov: 52 }; },
  impact: { text: '20 TUBOS', t: 40.4, cls: 'white', sub: 'GIGANTES' },
  up(p, t, f) { cutWater(t, 1, 1.6); CU.runner.rotation.y = t * 6; }
});
// 23 turbine macro 700 MW
shot(42.08, 'cut', {
  cam: p => { const a = lerp(0.4, 1.3, p); const c = CU.tg.position; return { pos: V3(c.x + 8 + Math.cos(a) * 1.5, c.y + 1.6, c.z + Math.sin(a) * 3.5), look: V3(c.x, c.y + 0.6, c.z), fov: 48 }; },
  impact: { text: '700 MW', sub: 'CADA TURBINA', t: 42.9, cls: 'red' },
  up(p, t, f) { cutWater(t, 1, 1.6); CU.runner.rotation.y = t * 9; CU.gen.rotation.y = t * 9; }
});
// 24 hall wide 14.000 MW
shot(44.48, 'hall', {
  cam: cam(V3(-12, 16, 26), V3(-4, 14, 22), V3(50, 2, -4), V3(58, 2, -4), 46),
  impact: { text: '14.000 MW', t: 45.45, cls: 'red' },
  up(p, t, f) { hallSpin(t); HA.gens.forEach((G, i) => { G.bolt.visible = t > 45.4 + i * 0.03; G.bolt.rotation.y = t * 2 + i; G.bolt.position.y = 5.2 + Math.sin(t * 6 + i) * 0.3; }); pose(HA.eng, { brow: 'raised', armL: [2.6, 0.5, 0.2], armR: [2.6, 0.5, 0.2], mouth: talk(f) }, t); }
});
// 25 map bars 86% / 9%
shot(46.96, 'room', {
  cam: cam(V3(-3, 34, 40), V3(3, 32, 37), V3(-0.5, 12, -2), V3(0.5, 11.5, -2), 46),
  labels: [{ text: 'PARAGUAY', pos: V3(-6, 10, 1.5), cls: 'red', t: 47.2 }, { text: 'BRASIL', pos: V3(7, 10.3, -1), cls: 'green', t: 49.0 }],
  up(p, t, f) {
    MR.bars.forEach(b => b.bg.visible = true);
    const k1 = eout(ramp(t, 47.2, 48.0)) * 0.86, k2 = eout(ramp(t, 49.4, 49.9)) * 0.09;
    [k1, k2].forEach((k, i) => { const b = MR.bars[i]; b.fill.scale.y = Math.max(k * 7, 0.01); b.fill.position.y = k * 3.5; MR.bolts[i].position.set(-0.1, k * 7 + 1.6, 0); MR.bolts[i].rotation.y = t * 2; });
    MR.pctA = Math.round(k1 * 100); MR.pctB = Math.round(k2 * 100);
  },
  labelsDyn: t => [{ text: MR.pctA + '%', pos: V3(-6, 8 + 1.4 + MR.bars[0].fill.scale.y + 3.2, -1), cls: 'yellow big noarrow', t: 47.2 }, { text: MR.pctB + '%', pos: V3(7, 8 + 1.4 + MR.bars[1].fill.scale.y + 3.2, -3.5), cls: 'yellow big noarrow', t: 49.4 }]
});
// 26 "ojo" engineer CU in the hall
shot(50.88, 'hall', {
  cam: cam(V3(31.3, 4.0, 9.5), V3(31.2, 3.9, 8.6), V3(30.3, 3.5, 4), V3(30.3, 3.55, 4), 36, 33),
  up(p, t, f) { hallSpin(t); pose(HA.eng, { brow: 'raised', mouth: talk(f), armR: [2.3, -0.05, 2.45], armL: [0.2, 0.15, 0.3], headY: -0.25, headX: 0.05 }, t); HA.eng.g.rotation.y = 0.5; }
});
// 27 two frequencies close-up
shot(51.84, 'hall', {
  cam: cam(V3(64, 13, 18), V3(64, 12, 15), V3(64, 4, -4), V3(64, 4.5, -4), 44),
  labels: [{ text: 'PARAGUAY 50 HZ', pos: V3(57.6, 9.5, -4), cls: 'blue', t: 51.9 }, { text: 'BRASIL 60 HZ', pos: V3(70.4, 9.5, -4), cls: 'green', t: 52.9 }],
  up(p, t, f) {
    hallSpin(t, 1.0, 1.2); HA.gens[9].ring.material = M(0x1f6fd1); HA.gens[10].ring.material = M(0x2b9a3e);
    HA.waves[0].visible = true; HA.waves[1].visible = t > 52.9;
    HA.waves[0].geometry.dispose(); HA.waves[0].geometry = waveGeo(52, 61.5, 7, -4, 50 / 50 * 2.2, 0.8, -t * 10);
    HA.waves[1].geometry.dispose(); HA.waves[1].geometry = waveGeo(66.5, 76, 7, -4, 60 / 50 * 2.2, 0.8, -t * 12);
  }
});
// 28 whole hall split in two colors
shot(53.84, 'hall', {
  cam: cam(V3(60, 40, 40), V3(60, 36, 34), V3(60, 0, -4), V3(60, 0, -4), 50),
  labels: [{ text: '50 HZ', pos: V3(28, 8, -4), cls: 'blue big', t: 54.6 }, { text: '60 HZ', pos: V3(92, 8, -4), cls: 'green big', t: 55.0 }],
  up(p, t, f) {
    hallSpin(t, 1.0, 1.2);
    HA.gens.forEach((G, i) => { const on = t > 54.2 + (i < 10 ? i : i - 10) * 0.06; G.ring.material = on ? M(i < 10 ? 0x1f6fd1 : 0x2b9a3e) : M(0xd7262e); });
    HA.waves.forEach(w => w.visible = true);
    HA.waves[0].geometry.dispose(); HA.waves[0].geometry = waveGeo(-3, 61, 9, -4, 0.35, 1.2, -t * 8);
    HA.waves[1].geometry.dispose(); HA.waves[1].geometry = waveGeo(61, 125, 9, -4, 0.42, 1.2, -t * 9.6);
  }
});
// 29 10 turbines per country (low dolly)
shot(56.24, 'hall', {
  cam: cam(V3(-6, 5, 12), V3(20, 5, 12), V3(30, 3, -4), V3(70, 3, -4), 46),
  labels: [{ text: '10 × PARAGUAY', pos: V3(29, 7.5, -4), cls: 'blue', t: 56.4 }, { text: '10 × BRASIL', pos: V3(93, 7.5, -4), cls: 'green', t: 56.9 }],
  up(p, t, f) { hallSpin(t, 1.0, 1.2); HA.gens.forEach((G, i) => G.ring.material = M(i < 10 ? 0x1f6fd1 : 0x2b9a3e)); HA.eng.g.visible = false; }
});
// 30 the wall held: hero low angle + engineer on crest
shot(57.92, 'valley', {
  cam: cam(V3(-14, 2.5, 46), V3(-12, 3.5, 40), V3(-6, 20, 4), V3(-6, 21, 4), 44, 40),
  impact: { text: 'AGUANTÓ', t: 58.6, cls: 'red', top: 260 },
  up(p, t, f) { valleyWater(f, 0.5, t); VL.gates.forEach((gt, i) => gt.position.y = i % 3 === 0 ? 20.4 : 15); engAt(-6, 20.25, 2.8, 0.2); VL.eng.g.scale.setScalar(2.4); pose(VL.eng, { brow: 'neutral', armL: [2.7, 0.4, 0.3], armR: [2.7, 0.4, 0.3], mouth: 0.5, smile: true }, t); }
});
// 31 downstream house, would you live here? (rhymes with opening)
shot(59.28, 'valley', {
  cam: cam(V3(-86, 4, 190), V3(-80, 5, 172), V3(-40, 12, 60), V3(-20, 14, 20), 44, 42),
  up(p, t, f) { valleyWater(f, 1, t); VL.gates.forEach(gt => gt.position.y = 20.4); }
});
SH.forEach((s, i) => s.t1 = i + 1 < SH.length ? SH[i + 1].t0 : window.DUR + 0.1);

// =====================================================================
// frame driver
// =====================================================================
let activeSet = null;
window.setFrame = function (f) {
  const t = f / FPS;
  let si = 0; for (let i = 0; i < SH.length; i++) if (t >= SH[i].t0) si = i;
  const S = SH[si]; const p = clamp((t - S.t0) / (S.t1 - S.t0));
  for (const k in SETS) SETS[k].visible = k === S.set;
  RESETS[S.set]();
  if (S.set === 'valley') { VL.sp.visible = true; VL.eng.g.scale.setScalar(1.6); VL.ripples.count = 0; }
  if (S.rain) {
    setSky(...SKY_RAIN, 120, 700); sun.intensity = 0.9; hemi.intensity = 0.95; sunDisk.visible = false; VL.dark.visible = true; VL.clouds.visible = false; VL.rain.visible = true;
  }
  S.up && S.up(p, t, f);
  const c = S.cam(S.ease === 'lin' ? p : p);
  // punch-in on cut
  const kf = (t - S.t0) * FPS; const punch = kf < 6 ? (1 - kf / 6) : 0;
  camera.position.copy(c.pos); camera.fov = c.fov * (1 - 0.1 * punch * punch); camera.updateProjectionMatrix();
  // gentle handheld drift
  const dr = 0.0025 * c.pos.distanceTo(c.look);
  camera.lookAt(c.look.clone().add(V3(Math.sin(t * 1.3) * dr, Math.sin(t * 1.7 + 1) * dr, 0)));
  camera.updateMatrixWorld(true);
  sky.position.copy(camera.position);
  if (S.rain && VL.rain.visible) {
    const pos = VL.rain.geometry.attributes.position; const cp = camera.position;
    VL.rainR.forEach((d, i) => { const x = cp.x + (d[0] - .5) * 60, z = cp.z + (d[1] - .5) * 60 - 15, y = cp.y + 20 - ((d[2] * 40 + t * 45) % 40); pos.setXYZ(i * 2, x, y, z); pos.setXYZ(i * 2 + 1, x + 0.1, y - 1.4, z + 0.15); });
    pos.needsUpdate = true;
  }
  // overlay
  hook(t); captions(t); impact(S.impact, t);
  let L = (S.labels || []).map(l => l.dyn === 'gauge' ? { ...l, pos: CU.gauge.position.clone().add(V3(0, 2.2, 0)) } : l);
  if (S.labelsDyn) L = L.concat(S.labelsDyn(t));
  labels(L, t);
  effect.render(scene, camera);
  const img = document.getElementById('shot');
  img.src = canvas.toDataURL('image/jpeg', 0.96);
  return img.decode().then(() => si);
};
window.SHOTS = SH.map(s => [s.t0, s.t1, s.set]);
window.ready = true;
