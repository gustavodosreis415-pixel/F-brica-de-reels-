// Escena "Persecución": mundo, recorridos, guion de tiempos y cámaras.
import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import {
  rbox, toon, basic, add, hatch, pickup, person, mkPose, lerpPose, applyPose, POSES,
  rifle, smg, flash, banana,
} from './modelos.js';

export const W = 1080, H = 1920, FPS = 30, DUR = 80;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, w) => a + (b - a) * w;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ================= Renderer =================
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0035, defaultColor: [0, 0, 0] });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, W / H, 0.15, 1500);
scene.fog = new THREE.Fog(0xcfe6f5, 160, 560);

// cielo
{
  const g = new THREE.SphereGeometry(1000, 32, 16); const c = [];
  const top = new THREE.Color(0x3f97e0), hor = new THREE.Color(0xd4ecf8);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = clamp(p.getY(i) / 450, 0, 1); const col = hor.clone().lerp(top, Math.pow(k, 0.6)); c.push(col.r, col.g, col.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  m.userData.outlineParameters = { visible: false };
  scene.add(new THREE.Mesh(g, m));
}
const sun = new THREE.DirectionalLight(0xfff1d6, 2.3);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x8a8f6a, 1.25));

// ================= Mundo =================
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const R = rng(7);
add(scene, new THREE.PlaneGeometry(4000, 4000), toon(0x86b65e, { noLine: true }), [0, -0.12, 0], [-Math.PI / 2, 0, 0]).castShadow = false;

const roadTex = canvasTex(512, 308, (g, w, h) => {
  g.fillStyle = '#55585e'; g.fillRect(0, 0, w, h);
  const r2 = rng(3); for (let i = 0; i < 1600; i++) { g.fillStyle = r2() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.07)'; g.fillRect(r2() * w, r2() * h, 3, 3); }
  g.fillStyle = '#f2f2ee'; g.fillRect(0, 8, w, 9); g.fillRect(0, h - 17, w, 9);
  g.fillRect(0, h / 2 - 4, w * 0.36, 8);
});
roadTex.wrapS = THREE.RepeatWrapping; roadTex.repeat.set(1000 / 12, 1);
add(scene, new THREE.PlaneGeometry(1000, 7.2), toon(0xffffff, { map: roadTex, noLine: true }), [200, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false;
const asphalt = toon(0x55585e, { noLine: true });
add(scene, new THREE.PlaneGeometry(7, 200), asphalt, [0, -0.005, -103.6], [-Math.PI / 2, 0, 0]).castShadow = false;
add(scene, new THREE.PlaneGeometry(7, 200), asphalt, [90, -0.005, 103.6], [-Math.PI / 2, 0, 0]).castShadow = false;
const white = toon(0xf2f2ee, { noLine: true });
add(scene, new THREE.PlaneGeometry(6.4, 0.35), white, [0, 0.006, -6.4], [-Math.PI / 2, 0, 0]);
add(scene, new THREE.PlaneGeometry(0.15, 30), toon(0xf5c542, { noLine: true }), [0, 0.006, -22], [-Math.PI / 2, 0, 0]);

const curbM = toon(0xd6d0c2), curbSide = toon(0xbdb6a8);
function sidewalk(x0, x1, z0, z1) { const w = x1 - x0, d = z1 - z0; add(scene, new THREE.BoxGeometry(w, 0.16, d), curbM, [(x0 + x1) / 2, 0.08, (z0 + z1) / 2]).castShadow = false; }
sidewalk(-300, -3.5, -6.6, -3.6); sidewalk(3.5, 700, -6.6, -3.6);
sidewalk(-300, 86.5, 3.6, 6.6); sidewalk(93.5, 700, 3.6, 6.6);
sidewalk(-6.5, -3.5, -200, -6.6); sidewalk(3.5, 6.5, -200, -6.6);
sidewalk(86.5, 89.5 - 3, 6.6, 200); sidewalk(93.5, 96.5, 6.6, 200); sidewalk(83.5, 86.5, 6.6, 200);

// fachadas
const facades = [1, 2, 3].map(fl => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f7f3ec'; g.fillRect(0, 0, w, h);
  const fh = h / fl;
  for (let f = 0; f < fl; f++) {
    const y0 = h - (f + 1) * fh;
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y0 + fh - 6, w, 6);
    if (f === 0) {
      g.fillStyle = '#5a3d2a'; g.fillRect(w * 0.12, y0 + fh * 0.3, w * 0.16, fh * 0.7);
      g.fillStyle = '#3d5872'; g.fillRect(w * 0.4, y0 + fh * 0.3, w * 0.48, fh * 0.48);
      g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(w * 0.4, y0 + fh * 0.3, w * 0.48, fh * 0.48);
      g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(w * 0.12, y0 + fh * 0.3, w * 0.16, fh * 0.7);
    } else {
      for (let i = 0; i < 3; i++) {
        const x = w * (0.1 + i * 0.3);
        g.fillStyle = '#3d5872'; g.fillRect(x, y0 + fh * 0.25, w * 0.2, fh * 0.45);
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 4, y0 + fh * 0.25 + 4, w * 0.06, fh * 0.2);
        g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(x, y0 + fh * 0.25, w * 0.2, fh * 0.45);
        g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(x - 2, y0 + fh * 0.25 - 2, w * 0.2 + 4, fh * 0.45 + 4);
      }
    }
  }
}));
const PAL = [0xf2a48a, 0x9fd8c4, 0xf6d77e, 0x9cc6ea, 0xf3e6cf, 0xd98e62, 0xc9b3e0, 0xb8dc8f, 0xf0bfc8];
const matCache = new Map();
function bmats(col, fl, axisFront) {
  const k = col + '_' + fl + axisFront; if (matCache.has(k)) return matCache.get(k);
  const wall = toon(col), fac = toon(col, { map: facades[fl - 1] }), roof = toon(0x9a958c);
  const arr = axisFront === 'z' ? [wall, wall, roof, wall, fac, fac] : [fac, fac, roof, wall, wall, wall];
  matCache.set(k, arr); return arr;
}
const roofTile = toon(0xb8553a), awnCols = [0xd23b3b, 0x2f7fbf, 0x2f9f5f, 0xe2a12a];
function building(cx, cz, wx, wz, fl, axisFront, faceSign) {
  const h = fl * 3.2 + 0.4; const col = PAL[Math.floor(R() * PAL.length)];
  const m = new THREE.Mesh(new THREE.BoxGeometry(wx, h, wz), bmats(col, fl, axisFront));
  m.position.set(cx, h / 2, cz); m.castShadow = m.receiveShadow = true; scene.add(m);
  const r = R();
  if (r < 0.4) {
    const s = new THREE.Shape(); const a = axisFront === 'z' ? wz : wx;
    s.moveTo(-a / 2 - 0.3, 0); s.lineTo(a / 2 + 0.3, 0); s.lineTo(0, 1.6); s.lineTo(-a / 2 - 0.3, 0);
    const len = (axisFront === 'z' ? wx : wz) + 0.4;
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2);
    const rm = add(scene, g, roofTile, [cx, h, cz], [0, axisFront === 'z' ? Math.PI / 2 : 0, 0]);
  } else {
    add(scene, new THREE.BoxGeometry(wx + 0.2, 0.5, wz + 0.2), toon(0xe9e4da), [cx, h + 0.25, cz]);
  }
  if (R() < 0.45) {
    const ac = toon(awnCols[Math.floor(R() * awnCols.length)]);
    if (axisFront === 'z') add(scene, new THREE.BoxGeometry(wx * 0.6, 0.12, 1.2), ac, [cx + wx * 0.1, 2.7, cz + faceSign * (wz / 2 + 0.6)], [faceSign * 0.25, 0, 0]);
    else add(scene, new THREE.BoxGeometry(1.2, 0.12, wz * 0.6), ac, [cx + faceSign * (wx / 2 + 0.6), 2.7, cz], [0, 0, -faceSign * 0.25]);
  }
}
const trunkM = toon(0x7a5536), leafM = [toon(0x4f9a3e), toon(0x5fae48), toon(0x3f8a3a)];
function tree(x, z, s = 1) {
  add(scene, new THREE.CylinderGeometry(0.13 * s, 0.18 * s, 2.6 * s, 8), trunkM, [x, 1.3 * s, z]);
  const lm = leafM[Math.floor(R() * 3)];
  add(scene, new THREE.IcosahedronGeometry(1.5 * s, 1), lm, [x, 3.4 * s, z]);
  add(scene, new THREE.IcosahedronGeometry(1.05 * s, 1), lm, [x + 0.9 * s, 3.0 * s, z + 0.4 * s]);
  add(scene, new THREE.IcosahedronGeometry(1.0 * s, 1), lm, [x - 0.7 * s, 3.9 * s, z - 0.3 * s]);
}
const poleM = toon(0x6f747a);
function lamp(x, z, sg) {
  add(scene, new THREE.CylinderGeometry(0.07, 0.1, 6.5, 8), poleM, [x, 3.25, z]);
  add(scene, new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), poleM, [x, 6.4, z - sg * 0.75], [Math.PI / 2, 0, 0]);
  add(scene, new THREE.BoxGeometry(0.35, 0.14, 0.6), toon(0x3c4046), [x, 6.35, z - sg * 1.5]);
}
// filas de edificios sobre la avenida
for (const sg of [-1, 1]) {
  let x = -220;
  while (x < 720) {
    const wx = 7 + R() * 5, wz = 8 + R() * 5, fl = 1 + Math.floor(R() * 3);
    const cx = x + wx / 2;
    const gap = sg < 0 ? (cx > -9 && cx < 9) : (cx > 81 && cx < 99);
    if (!gap) building(cx, sg * (7.2 + wz / 2), wx - 0.3, wz, fl, 'z', -sg);
    x += wx;
  }
  for (let tx = -200; tx < 700; tx += 13 + R() * 6) {
    const gap = sg < 0 ? Math.abs(tx) < 9 : Math.abs(tx - 90) < 9;
    if (!gap && Math.abs(tx - 60) > 6 && Math.abs(tx - 404) > 6) tree(tx, sg * 5.6, 0.9 + R() * 0.25);
  }
  for (let lx = -190; lx < 700; lx += 32) {
    const gap = sg < 0 ? Math.abs(lx) < 8 : Math.abs(lx - 90) < 8;
    if (!gap && Math.abs(lx - 60) > 5 && Math.abs(lx - 404) > 5) lamp(lx + 7, sg * 4.1, sg);
  }
}
// filas sobre las calles laterales
for (const [sx, dir] of [[0, -1], [90, 1]]) for (const sg of [-1, 1]) {
  let z = 20;
  while (z < 200) {
    const wz = 7 + R() * 5, wx = 8 + R() * 5, fl = 1 + Math.floor(R() * 3);
    building(sx + sg * (7.2 + wx / 2), dir * (z + wz / 2), wx, wz - 0.3, fl, 'x', -sg);
    z += wz;
  }
  for (let tz = 12; tz < 180; tz += 14 + R() * 5) tree(sx + sg * 5.2, dir * tz, 0.9 + R() * 0.2);
}
// nubes
for (let i = 0; i < 14; i++) {
  const cx = -100 + i * 45 + R() * 20, cz = (R() < 0.5 ? -1 : 1) * (90 + R() * 150), cy = 70 + R() * 40;
  const cm = toon(0xffffff);
  for (let k = 0; k < 4; k++) add(scene, new THREE.SphereGeometry(6 + R() * 5, 14, 10), cm, [cx + k * 7 - 10, cy + R() * 3, cz + R() * 4], [0, 0, 0], [1.4, 0.65, 1]).castShadow = false;
}
// semáforos
function trafficLight(x) {
  add(scene, new THREE.CylinderGeometry(0.11, 0.13, 5.6, 10), poleM, [x, 2.8, 4.4]);
  add(scene, new THREE.CylinderGeometry(0.08, 0.08, 4.6, 8), poleM, [x, 5.4, 2.1], [Math.PI / 2, 0, 0]);
  add(scene, new THREE.CylinderGeometry(0.11, 0.13, 3.0, 10), poleM, [x, 1.5, -4.4]);
  const lights = { r: [], y: [], g: [] };
  for (const [hx, hy, hz] of [[x, 4.75, 0.2], [x, 2.45, -4.4]]) {
    add(scene, new THREE.BoxGeometry(0.42, 1.25, 0.46), toon(0x24272b), [hx, hy, hz]);
    add(scene, new THREE.BoxGeometry(0.06, 1.35, 0.6), toon(0x24272b), [hx + 0.22, hy, hz]);
    [['r', 0.38, 0xff2a2a], ['y', 0, 0xffc21a], ['g', -0.38, 0x2adf5a]].forEach(([k, dy, c]) => {
      const m = toon(c, { emissive: 0 });
      add(scene, new THREE.SphereGeometry(0.15, 16, 12), m, [hx - 0.2, hy + dy, hz], [0, 0, 0], [0.5, 1, 1]);
      add(scene, new THREE.BoxGeometry(0.2, 0.04, 0.38), toon(0x24272b), [hx - 0.28, hy + dy + 0.17, hz], [0, 0, -0.3]);
      lights[k].push(m);
    });
  }
  add(scene, new THREE.PlaneGeometry(0.4, 6.8), white, [x - 0.4, 0.006, 0], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) add(scene, new THREE.PlaneGeometry(2.6, 0.5), white, [x + 1.8, 0.006, -3.0 + i * 0.85], [-Math.PI / 2, 0, 0]);
  const colors = { r: 0xff2a2a, y: 0xffc21a, g: 0x2adf5a };
  return (state) => { for (const k of ['r', 'y', 'g']) for (const m of lights[k]) { m.emissive.setHex(state === k ? colors[k] : 0x000000); m.color.setHex(state === k ? 0xffffff : colors[k]).multiplyScalar(state === k ? 1 : 0.35); } };
}
const light1 = trafficLight(60.6), light2 = trafficLight(403.6);

// ================= Autos y gente =================
const G = hatch(0xd42a2f), P = pickup(0xf3f3ef);
const T0 = hatch(0x2f6fb8), T1 = hatch(0xf2c230), T2 = hatch(0x3f9d5a);
for (const c of [G, P, T0, T1, T2]) scene.add(c.root);

const man = person({ skin: 0xe2ad86, hair: 0x2b1d14, shirt: 0x2f74c0, sleeve: 'short', hairStyle: 'short' });
const wife = person({ skin: 0xc98f66, hair: 0x3e2414, shirt: 0xf0b62c, sleeve: 'short', hairStyle: 'long' });
const lady = person({ skin: 0xf0c6a8, hair: 0xd6d6d6, brow: 0xb5b5b5, shirt: 0x7b4a9e, hairStyle: 'bun', glasses: true, collar: 0xf4f0e6 });
const husb = person({ skin: 0xe9b896, hair: 0xf0f0f0, brow: 0xe0e0e0, shirt: 0x4f7a4a, hairStyle: 'cap', cap: 0x6b6f75, mustache: true });
G.body.add(man.root); man.root.position.copy(G.seat.driver);
G.body.add(wife.root); wife.root.position.copy(G.seat.pass);
P.body.add(lady.root); lady.root.position.copy(P.seat.driver);
P.body.add(husb.root); husb.root.position.copy(P.seat.rear);
// gente en los otros autos (conductores)
for (const [c, sk, sh, hs] of [[T0, 0xd9a07a, 0x8a3a3a, 'short'], [T1, 0xb07a55, 0x3a3a3a, 'short'], [T2, 0xf0c6a8, 0xe08a9a, 'long']]) {
  const p = person({ skin: sk, hair: 0x2b1d14, shirt: sh, hairStyle: hs, sleeve: 'short' });
  c.body.add(p.root); p.root.position.copy(c.seat.driver); applyPose(p, mkPose(POSES.drive));
}

const gunW = rifle(); wife.torso.add(gunW); gunW.position.set(0.32, 0.48, 0.02);
const gunH = smg(); husb.torso.add(gunH); gunH.position.set(0.36, 0.5, 0.0);
const flW = flash(), flH = flash(); gunW.add(flW); flW.position.copy(gunW.userData.muzzle); gunH.add(flH); flH.position.copy(gunH.userData.muzzle);
const peel = banana(); scene.add(peel);
// destellos de faros
const glowM = basic(0xfff3b0, { transparent: true, opacity: 0.7, additive: true });
const glows = [-1, 1].map(sg => { const m = add(G.body, new THREE.CircleGeometry(0.2, 24), glowM, [2.12, 0.7, sg * 0.5], [0, Math.PI / 2, 0]); m.castShadow = false; return m; });

// ================= Recorridos =================
class Path {
  constructor(keys) {
    this.k = keys.map(([t, x, z]) => ({ t, x, z }));
    const k = this.k, n = k.length;
    for (let i = 0; i < n; i++) {
      const a = k[Math.max(0, i - 1)], b = k[Math.min(n - 1, i + 1)], c = k[i];
      const still = (i > 0 && a.x === c.x && a.z === c.z) || (i < n - 1 && b.x === c.x && b.z === c.z);
      if (still || i === 0 || i === n - 1) { c.mx = 0; c.mz = 0; }
      else { c.mx = (b.x - a.x) / (b.t - a.t); c.mz = (b.z - a.z) / (b.t - a.t); }
    }
    this.cum = []; let d = 0, prev = this.pos(0);
    for (let i = 0; i <= DUR * 120 + 10; i++) { const p = this.pos(i / 120); d += Math.hypot(p.x - prev.x, p.z - prev.z); prev = p; this.cum.push(d); }
  }
  pos(t) {
    const k = this.k; if (t <= k[0].t) return { x: k[0].x, z: k[0].z };
    if (t >= k[k.length - 1].t) { const e = k[k.length - 1]; return { x: e.x, z: e.z }; }
    let i = 0; while (k[i + 1].t < t) i++;
    const a = k[i], b = k[i + 1], h = b.t - a.t, s = (t - a.t) / h;
    const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
    return { x: h00 * a.x + h10 * h * a.mx + h01 * b.x + h11 * h * b.mx, z: h00 * a.z + h10 * h * a.mz + h01 * b.z + h11 * h * b.mz };
  }
  vel(t) { const a = this.pos(t - 0.02), b = this.pos(t + 0.02); return { x: (b.x - a.x) / 0.04, z: (b.z - a.z) / 0.04 }; }
  speed(t) { const v = this.vel(t); return Math.hypot(v.x, v.z); }
  heading(t) {
    for (let d = 0; d < 60; d++) { const tt = t - d * 0.1; const v = this.vel(tt); if (Math.hypot(v.x, v.z) > 0.25) return Math.atan2(v.z, v.x); }
    for (let d = 0; d < 60; d++) { const tt = t + d * 0.1; const v = this.vel(tt); if (Math.hypot(v.x, v.z) > 0.25) return Math.atan2(v.z, v.x); }
    return 0;
  }
  dist(t) { return this.cum[clamp(Math.round(t * 120), 0, this.cum.length - 1)]; }
}
const LL = -1.75, RL = 1.75;
G.path = new Path([[0, 0, -62], [3.5, 0, -30], [6.5, 0, -12], [8.6, 0, -7.2], [9.6, 0, -6.6], [10.5, 0, -5.3], [11.1, 0, -5.0], [14.0, 0, -5.0],
  [15.0, 1.2, -2.9], [16.0, 5.5, -1.9], [17, 12, LL], [19, 27, LL], [20.8, 46, LL], [21.8, 50.5, LL], [37.8, 50.5, LL],
  [38.8, 53, LL], [40, 58.5, LL], [42, 78, LL], [44, 111, LL], [45, 129, LL], [46, 147, -1.0], [46.8, 162, 1.0], [47.5, 175, RL],
  [48.5, 194, RL], [49.5, 213, RL], [50.5, 232, RL], [51.2, 246, 1.6], [52.2, 265, -1.2], [52.8, 276, LL], [54, 298, LL], [55.2, 321, LL],
  [56.2, 340, LL], [57.2, 358, LL], [58, 371, LL], [59, 385, LL], [60, 398, LL], [61, 411, LL], [62, 424, LL], [63, 435.5, LL], [64, 446, LL],
  [65, 457, LL], [66, 466, LL], [68, 483, LL], [70, 499, LL], [72, 513, LL], [74, 526, LL], [76, 538, LL], [80, 560, LL]]);
P.path = new Path([[0, -150, LL], [9, -32, LL], [10.4, -14, LL], [12, -2, LL], [13.5, 9, -1.6], [15, 20, 1.4], [16, 27, RL], [18.5, 44, RL], [20.6, 55.5, RL], [21.4, 57, RL], [37.6, 57, RL],
  [38.6, 59.5, RL], [40, 67, RL], [42, 90, RL], [44, 125, RL], [46, 163, RL], [48, 201, RL], [50, 239, RL], [51.5, 267.5, 1.6], [52.5, 286.5, -1.2], [53.3, 301.7, LL],
  [54.2, 318.8, LL], [55.2, 337.8, LL], [56.2, 355, -1.6], [57.2, 372, 1.5], [57.9, 384, RL], [59, 400, 1.2], [60, 413, 2.0], [61, 423, 1.1], [62, 430.5, 1.9],
  [63, 434.6, 1.5], [64, 436.6, 1.65], [64.6, 437, 1.6], [80, 437, 1.6]]);
P.yawFn = (t) => { if (t < 57.98) return 0; const A = 0.42 * sstep(57.98, 58.5, t) * (1 - sstep(62.3, 64.6, t)); return A * Math.sin((t - 57.98) * 2 * Math.PI / 1.25) + 0.22 * sstep(61.5, 64.6, t); };
T0.path = new Path([[0, -110, LL], [8, -6, LL], [12, 38, LL], [17, 100, LL], [25, 220, LL], [63, 800, LL]]);
T1.path = new Path([[30, 42.4, LL], [63, 339.4, LL]]);
T2.path = new Path([[30, 111.6, RL], [58, 363.6, RL], [62, 388, RL], [63, 390, RL]]);
// (T1/T2 en línea recta: tangentes de extremos = 0, por eso se rehacen como rectas)
for (const T of [T1, T2]) { const k = T.path.k; for (let i = 0; i < k.length - 1; i++) { if (i === 0) { k[0].mx = (k[1].x - k[0].x) / (k[1].t - k[0].t); } } }
T1.path.k[1].mx = T1.path.k[0].mx; T2.path.k[0].mx = 9; T2.path.k[1].mx = 9; T2.path.k[2].mx = 3;
T1.path.cum = null; T2.path.cum = null;
for (const T of [T1, T2]) { T.path.cum = []; let d = 0, prev = T.path.pos(0); for (let i = 0; i <= DUR * 120 + 10; i++) { const p = T.path.pos(i / 120); d += Math.hypot(p.x - prev.x, p.z - prev.z); prev = p; T.path.cum.push(d); } }

const CARS = { G, P, T0, T1, T2 };
function updateCar(c, t) {
  const p = c.path.pos(t), h = c.path.heading(t);
  c.root.position.set(p.x, 0, p.z); c.root.rotation.y = -h + (c.yawFn ? c.yawFn(t) : 0);
  const acc = (c.path.speed(t + 0.08) - c.path.speed(t - 0.08)) / 0.16;
  let dh = c.path.heading(t + 0.1) - c.path.heading(t - 0.1); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const sp = c.path.speed(t);
  c.body.rotation.z = clamp(acc * 0.0045, -0.05, 0.035);
  c.body.rotation.x = clamp(-dh / 0.2 * sp * 0.0035, -0.06, 0.06);
  c.body.position.y = 0.01 * Math.sin(t * 23 + c.L) * Math.min(1, sp / 8);
  const steer = clamp(dh / 0.2 * 2.2 / Math.max(sp, 2), -0.5, 0.5);
  const d = c.path.dist(t);
  for (const w of c.wheels) { w.spin.rotation.z = -d / w.r; if (w.front) w.pivot.rotation.y = steer; }
  const braking = acc < -1.0 || sp < 0.3;
  for (const s of (c.tails || [])) {}
  c.mats.tailM.emissive.setHex(braking ? 0xff1a1a : 0x330000);
  c.speedNow = sp;
}
function carPointAt(c, local, t) { // punto local del auto en el tiempo t (sin cabeceo)
  const p = c.path.pos(t), h = c.path.heading(t) - (c.yawFn ? c.yawFn(t) : 0);
  const ca = Math.cos(-h), sa = Math.sin(-h);
  return V(p.x + local.x * ca + local.z * sa, local.y, p.z - local.x * sa + local.z * ca);
}
const wpt = (obj, x, y, z) => obj.localToWorld(V(x, y, z));

// ================= Guion: poses =================
function track(keys) { // keys: [t, pose]; mezcla suave
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [ta, a] = keys[i], [tb, b] = keys[i + 1];
      if (t < tb) return lerpPose(a, b, sstep(ta, tb, t));
    }
    return keys[keys.length - 1][1];
  };
}
const D = POSES.drive, S = POSES.sit;
const P_ = (...o) => mkPose(...o);
const outL = { lsx: 1.45, lsy: 0, lsz: -0.5, lex: 1.4, lez: 0.0, fingL: 1, lean: -0.28, tz: -0.12 }; // brazo izq. por la ventanilla, mano arriba
const outR = { rsx: -1.25, rsy: 0, rsz: -0.45, rex: -1.5, rez: 0.0, fingR: 1 };
const aim = { rsz: 1.45, rsx: -0.15, rez: 0.35, lsz: 1.35, lsx: -0.45, lez: 0.7, lex: 0.3 };
const manTrack = track([
  [0, P_(D, { brow: 0.4 })], [4.3, P_(D, { brow: 0.4 })], [4.7, P_(D, { hy: -0.45, brow: 0.2, mouth: 0.25 })], [5.5, P_(D, { hy: -0.4, mouth: 0.1 })], [5.9, P_(D, { brow: 0.3 })],
  [8.8, P_(D, { hy: 0.55 })], [10.2, P_(D, { hy: 0.6 })], [10.45, P_(D, { hy: -0.75, browUp: 1, eyeL: 1.3, eyeR: 1.3, mouth: 0.7 })],
  [11.1, P_(D, { hy: -0.7, browUp: 1, eyeL: 1.3, eyeR: 1.3, mouth: 0.7, tx: 0.05 })], [12.2, P_(D, { hy: -0.55, browUp: 0.6, mouth: 0.3 })],
  [14.5, P_(D, { hy: 0.3, browUp: 0.3 })], [16.5, P_(D, {})], [21.6, P_(D, { hy: -0.15 })],
  [24.4, P_(D, { hy: -0.15, brow: 0.9, mouth: 0.1 })], [25.0, P_(D, { hy: 0.5, hp: 0.18, brow: 0.6, mouth: 0.15, mouthW: 0.5 })], [26.2, P_(D, { hy: 0.45, hp: 0.15, brow: 0.5, mouthW: 0.5 })],
  [27.0, P_(D, { hy: -0.2, brow: 1.0 })], [32.6, P_(D, { hy: -0.2, brow: 0.6 })],
  [34.0, P_(D, { hy: -0.35, brow: -0.4, mouthW: 1.5 })], [34.25, P_(D, { hy: -0.35, brow: -0.4, mouthW: 1.6, eyeL: 0.05 })], [34.65, P_(D, { hy: -0.35, brow: -0.4, mouthW: 1.6, eyeL: 0.05 })], [34.85, P_(D, { hy: -0.35, brow: -0.3, mouthW: 1.4 })],
  [35.8, P_(D, { hy: -0.1, mouthW: 1.2 })], [36.0, P_(D, { browUp: 1, mouth: 0.7, tx: -0.05, eyeL: 1.3, eyeR: 1.3 })], [36.8, P_(D, { brow: 1.2, mouth: 0.2 })],
  [38, P_(D, { brow: 1.2, mouthW: 1.4 })], [57.9, P_(D, { brow: 1.2, mouthW: 1.4 })], [58.3, P_(D, { brow: -0.2, mouth: 0.5, mouthW: 1.3 })], [60.5, P_(D, { brow: 0.8, mouthW: 1.3 })],
  [64.6, P_(D, { brow: 0.5, mouthW: 1.5 })], [65.0, P_(D, outL, { brow: 0.6, mouth: 0.4, hy: -0.3 })], [66.4, P_(D, outL, { brow: 0.6, mouth: 0.3, hy: -0.3 })], [66.8, P_(D, { brow: -0.3, mouthW: 1.6 })],
  [72.4, P_(D, { brow: -0.3, mouthW: 1.6 })], [72.9, P_(D, { hy: -0.5, hp: 0.15, brow: -0.3, mouthW: 1.5 })], [73.6, P_(D, { hy: -0.5, hp: 0.15, brow: -0.3, mouthW: 1.5 })],
  [74.0, P_(D, { hy: -0.5, hp: 0.15, browUp: 1, mouth: 0.6 })], [75.2, P_(D, { hy: -0.3, hp: 0.05, brow: -0.4, mouthW: 1.7 })], [80, P_(D, { hy: -0.2, brow: -0.4, mouthW: 1.7 })],
]);
const AIMF = P_(aim, { lean: 0.55, tz: 0.22, ty: 0.14, hr: -0.45, brow: 1.4, mouth: 0.5 });
const AIMB = P_(aim, { lean: 0.55, tz: 0.22, ty: 0.14, twist: 2.5, hr: -0.3, brow: 1.4, mouth: 0.5 });
const wifeTrack = track([
  [0, P_(S, { hy: 0.3 })], [3.5, P_(S, { hy: 0.45, lsz: 1.3, lez: 1.4, lsx: 0.1, brow: 0.5, mouth: 0.3 })], [4.4, P_(S, { hy: 0.45, lsz: 1.5, lez: 1.1, brow: 0.6, mouth: 0.1 })],
  [5.2, P_(S, { hy: 0.4, lsz: 1.3, lez: 1.4, brow: 0.6, mouth: 0.35 })], [6.0, P_(S, { hy: 0.1 })],
  [10.2, P_(S, { hy: 0.1 })], [10.5, P_(S, { hy: 0.2, browUp: 1, mouth: 0.8, lsz: 1.0, rsz: 1.0, lez: 1.6, rez: 1.6, eyeL: 1.3, eyeR: 1.3 })], [12.4, P_(S, { hy: 0.3, browUp: 0.5, mouth: 0.2 })],
  [16, P_(S, {})], [21.8, P_(S, { hy: -0.15, brow: 0.6 })], [28.4, P_(S, { hy: -0.1, brow: 0.9 })],
  [28.8, P_(S, { brow: 1.3, mouth: 0.6, rsz: 2.35, rez: 0.5, rsx: 0.1, fingR: 1 })], [30.6, P_(S, { brow: 1.3, mouth: 0.4, rsz: 2.35, rez: 0.5, rsx: 0.1, fingR: 1 })],
  [31.0, P_(S, { brow: 1.0, hy: -0.1 })], [35.8, P_(S, { brow: 1.0 })], [36.0, P_(S, { browUp: 1, mouth: 0.8 })], [36.8, P_(S, { brow: 1.4, mouth: 0.3 })],
  [38.5, P_(S, { brow: 1.4, hy: -0.4, rsz: 0.8 })], [39.4, P_(S, aim, { brow: 1.4, mouth: 0.5 })],
  [40.2, AIMF], [62.7, AIMF], [63.3, AIMB], [64.4, AIMB], [64.9, P_(S, outR, { brow: 1.0, mouth: 0.5, hy: -0.6, lean: 0.2, tz: 0.08 })], [66.4, P_(S, outR, { brow: 1.0, mouth: 0.4, hy: -0.6, lean: 0.2, tz: 0.08 })],
  [66.8, P_(S, { brow: -0.3, mouthW: 1.5 })], [71.7, P_(S, { brow: -0.3, mouthW: 1.5 })], [72.2, P_(S, { hy: -1.6, twist: -0.35, brow: -0.2, mouthW: 1.4 })], [73.65, P_(S, { hy: -1.6, twist: -0.35, brow: -0.2, mouthW: 1.4 })],
  [73.9, P_(S, { hy: -1.6, twist: -0.35, browUp: 1, mouth: 0.8, eyeL: 1.3, eyeR: 1.3 })], [74.8, P_(S, { hy: -1.2, mouth: 0.5, brow: -0.4 })], [80, P_(S, { hy: -0.4, mouthW: 1.5, brow: -0.4 })],
]);
const SAD = P_(D, { brow: -0.9, browUp: 0.6, mouth: 0.12, mouthW: 0.7, hp: -0.25 });
const ladyTrack = track([
  [0, P_(D, { brow: 0.5 })], [9.9, P_(D, { brow: 0.6 })], [10.15, P_(D, { rsz: 1.2, rez: 0.2, rsx: 0.35, brow: 1.2, mouth: 0.7 })], [11.0, P_(D, { rsz: 1.2, rez: 0.2, rsx: 0.35, brow: 1.2, mouth: 0.7 })],
  [11.6, P_(D, { hy: 1.0, brow: 1.3, mouth: 0.3, mouthW: 0.6 })], [14.6, P_(D, { hy: 0.9, brow: 1.3, mouth: 0.3, mouthW: 0.6 })], [15.6, P_(D, { brow: 1.0 })],
  [21.4, P_(D, { brow: 1.1 })], [21.9, P_(D, outL, { hy: 0.5, brow: 1.3, mouth: 0.5 })], [23.6, P_(D, outL, { hy: 0.5, brow: 1.3, mouth: 0.3 })], [24.1, P_(D, { brow: 1.0 })],
  [26.3, P_(D, { brow: 1.0 })], [26.7, P_(D, outL, { hy: 0.7, brow: 1.4, mouth: 0.8 })], [28.1, P_(D, outL, { hy: 0.7, brow: 1.4, mouth: 0.6 })], [28.5, P_(D, { brow: 1.1 })],
  [30.7, P_(D, { brow: 1.1 })], [31.2, P_(D, { hy: 1.7, twist: 0.3, brow: 1.4, mouth: 0.6, lsz: 0.4 })], [32.4, P_(D, { hy: 1.7, twist: 0.3, brow: 1.4, mouth: 0.4, lsz: 0.4 })],
  [33.2, P_(D, { hy: 0.4, brow: 1.4, mouthW: 0.5 })], [34.9, P_(D, { hy: 0.5, brow: 1.5, mouth: 0.5, lsx: 1.0, lsz: 0.6, lez: 1.4 })],
  [35.25, P_(D, { hy: 0.6, brow: 1.5, mouth: 0.6, lsx: 1.3, lsz: -0.9, lez: 0.2 })], [35.8, P_(D, { hy: 0.6, brow: 1.4, mouth: 0.3 })],
  [37.5, P_(D, { brow: 1.4 })], [46.6, P_(D, { brow: 1.4, mouth: 0.4 })], [47.0, P_(D, { hy: 1.2, brow: 1.5, mouth: 0.6 })], [47.7, P_(D, { brow: 1.5 })],
  [53.6, P_(D, { brow: 1.5 })], [54.0, P_(D, { hy: 1.3, brow: 1.5, mouth: 0.7 })], [54.7, P_(D, { brow: 1.5 })], [57.95, P_(D, { brow: 1.5 })],
  [58.2, P_(D, { browUp: 1, mouth: 0.9, eyeL: 1.35, eyeR: 1.35 })], [62.5, P_(D, { browUp: 1, mouth: 0.8, eyeL: 1.35, eyeR: 1.35 })],
  [64.8, SAD], [80, SAD],
]);
const hAim = { rsz: 1.45, rsx: -0.1, rez: 0.3, lsz: 1.3, lsx: 0.45, lez: 0.75, lex: -0.3 };
const husbTrack = track([
  [0, P_(S, { eyeL: 0.08, eyeR: 0.08, hr: 0.3, hp: -0.25, mouth: 0.2 })], [40.9, P_(S, { eyeL: 0.08, eyeR: 0.08, hr: 0.3, hp: -0.25, mouth: 0.2 })],
  [41.3, P_(S, { browUp: 1, eyeL: 1.35, eyeR: 1.35, mouth: 0.6 })], [42.5, P_(S, { brow: 1.0, hy: 0.6 })], [43.4, P_(hAim, { brow: 1.4, mouth: 0.6 })],
  [57.9, P_(hAim, { brow: 1.4, mouth: 0.5 })], [58.2, P_(hAim, { browUp: 1, mouth: 0.8, eyeL: 1.3, eyeR: 1.3 })], [59.2, P_(hAim, { brow: 1.4, mouth: 0.6 })],
  [61.6, P_(hAim, { brow: 1.4, mouth: 0.6 })], [62.2, P_(hAim, { brow: 1.2 })], [64.8, P_(S, { brow: -0.9, browUp: 0.6, mouth: 0.1, mouthW: 0.7, hp: -0.3 })], [80, P_(S, { brow: -0.9, browUp: 0.6, mouth: 0.1, mouthW: 0.7, hp: -0.3 })],
]);

// ================= Tiros =================
const FIRE = [
  ['W', 40.9, 42.0], ['W', 42.4, 42.9], ['H', 44.2, 45.3], ['W', 46.0, 47.0], ['H', 45.9, 46.6], ['H', 47.2, 47.8], ['W', 47.6, 48.0],
  ['H', 49.0, 49.6], ['W', 51.0, 52.2], ['H', 53.4, 54.6], ['W', 54.8, 55.4], ['H', 59.4, 60.3], ['H', 60.8, 61.4], ['W', 63.5, 64.4],
];
const SHOTS = [];
{
  const r = rng(99);
  for (const [who, a, b] of FIRE) {
    const rate = who === 'W' ? 9.5 : 13;
    for (let t = a; t < b; t += 1 / rate) {
      const hit = r() < 0.62, k = r() < 0.15 ? 'glass' : 'metal';
      let local;
      if (who === 'W' && a > 63) local = hit ? V(1.7 + r() * 0.8, 1.15, -0.65 + r() * 1.3) : V(3 + r() * 3, 0, -2 + r() * 4);
      else if (who === 'W') local = hit ? V(-2.6 + r() * 1.2, 0.5 + r() * 0.75, -0.8 + r() * 1.6) : V(-3 - r() * 4, 0, -2 + r() * 4);
      else local = hit ? V(1.4 + r() * 0.7, 0.45 + r() * 0.6, -0.75 + r() * 1.5) : V(3 + r() * 5, 0, -2 + r() * 4);
      SHOTS.push({ who, t, hit, kind: hit ? k : 'ground', local, jit: r() });
    }
  }
  SHOTS.push({ who: 'W', t: 57.95, hit: true, kind: 'tire', local: V(-1.45, 0.38, -0.95), jit: 0.5 });
  SHOTS.sort((a, b) => a.t - b.t);
}
const BSPEED = 120;
const tracerM = basic(0xfff1a0), sparkM = basic(0xffc93a, { line: 0.003 });
const tracers = Array.from({ length: 24 }, () => { const m = add(scene, new THREE.CapsuleGeometry(0.018, 0.9, 3, 6), tracerM); m.castShadow = false; m.visible = false; return m; });
const sparks = Array.from({ length: 16 }, () => { const m = add(scene, new THREE.OctahedronGeometry(0.16, 0), sparkM); m.castShadow = false; m.visible = false; return m; });
// agujeros de bala (aparecen con los impactos)
const holeM = toon(0x16161a, { noLine: true }), holeRim = toon(0x9a9aa0, { noLine: true });
function mkHole(parent, pos, normal) {
  const g = new THREE.Group(); g.position.copy(pos); parent.add(g);
  g.lookAt(parent.localToWorld(pos.clone().add(normal))); // se corrige abajo
  add(g, new THREE.CircleGeometry(0.045, 12), holeRim, [0, 0, 0.002]); add(g, new THREE.CircleGeometry(0.028, 10), holeM, [0, 0, 0.004]);
  g.visible = false; return g;
}
const HOLES = [];
{
  const r = rng(5); let nW = 0, nH = 0, nHood = 0;
  for (const s of SHOTS) {
    if (!s.hit) continue;
    if (s.kind === 'tire') continue;
    if (s.who === 'W' && s.t > 63) { HOLES.push({ t: s.t + 0.05, car: P, pos: V(s.local.x, 1.15, s.local.z), n: V(0.12, 1, 0) }); continue; }
    if (s.who === 'W' && (nW++ % 2 === 0)) {
      const z = -0.75 + r() * 1.5, y = 0.6 + r() * 0.5;
      HOLES.push({ t: s.t + 0.05, car: P, pos: V(-2.72, y, z), n: V(-1, 0, 0) });
    }
    if (s.who === 'H' && (nH++ % 2 === 0)) {
      const onHood = r() < 0.25 && nHood++ < 4;
      HOLES.push({ t: s.t + 0.05, car: G, pos: onHood ? V(1.2 + r() * 0.6, 0.97, -0.6 + r() * 1.2) : V(2.155, 0.42 + r() * 0.08, -0.7 + r() * 1.4), n: onHood ? V(0.12, 1, 0) : V(1, 0, 0) });
    }
  }
  for (const h of HOLES) {
    const g = new THREE.Group(); h.car.body.add(g); g.position.copy(h.pos);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), h.n.clone().normalize()); g.quaternion.copy(q);
    add(g, new THREE.CircleGeometry(0.045, 12), holeRim, [0, 0, 0.004]).castShadow = false;
    add(g, new THREE.CircleGeometry(0.028, 10), holeM, [0, 0, 0.007]).castShadow = false;
    h.g = g; g.visible = false;
  }
}
// grieta del parabrisas
const crackTex = canvasTex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3; const r = rng(11);
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(128, 128); let x = 128, y = 128; const a = i / 9 * Math.PI * 2 + r() * 0.4; for (let k = 0; k < 4; k++) { x += Math.cos(a + (r() - 0.5) * 0.6) * 28; y += Math.sin(a + (r() - 0.5) * 0.6) * 28; g.lineTo(x, y); } g.stroke(); }
  g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(128, 128, 62, 0.3, 2.2); g.stroke();
  g.fillStyle = '#222'; g.beginPath(); g.arc(128, 128, 7, 0, Math.PI * 2); g.fill();
});
const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), (() => { const m = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false }); m.userData.outlineParameters = { visible: false }; return m; })());
G.body.add(crack); crack.position.set(0.5, 1.205, -0.25);
crack.quaternion.setFromUnitVectors(V(0, 0, 1), V(0.43, 0.9, 0).normalize()); crack.visible = false;
// humo
const smokeM = toon(0xa3a3a3, { emissive: 0x4a4a4a, transparent: true, opacity: 0.55, depthWrite: false });
const puffs = Array.from({ length: 10 }, (_, i) => { const m = add(scene, new THREE.SphereGeometry(0.2, 10, 8), smokeM); m.castShadow = false; m.visible = false; return m; });

// ================= Final: mira, goma, explosión, retrovisor =================
scene.add(camera);
const sights = new THREE.Group(); camera.add(sights); sights.visible = false;
// diseñado en unidades de pantalla (x/d, y/d; media altura = 1, media anchura = 0.5625); se escala con el fov
{
  const m = toon(0x1c1d20), wood = toon(0x8a4f26);
  const blk = (x0, x1, y0, y1, d, mat = m) => add(sights, new THREE.BoxGeometry((x1 - x0) * d, (y1 - y0) * d, 0.01 * d), mat, [(x0 + x1) / 2 * d, (y0 + y1) / 2 * d, -d]);
  // alza trasera con muesca (la muesca enmarca el blanco en el centro)
  blk(-0.26, -0.045, -0.5, -0.06, 0.3); blk(0.045, 0.26, -0.5, -0.06, 0.3);
  blk(-0.3, 0.3, -1.2, -0.48, 0.3);
  // guardamanos de madera y caño
  blk(-0.12, 0.12, -1.3, -1.0, 0.42, wood);
  blk(-0.035, 0.035, -1.0, -0.2, 0.55);
  // poste delantero con orejas laterales
  blk(-0.012, 0.012, -0.22, 0.0, 0.6);
  blk(-0.09, -0.065, -0.24, -0.06, 0.6); blk(0.065, 0.09, -0.24, -0.06, 0.6);
  blk(-0.09, 0.09, -0.3, -0.22, 0.6);
  // viñeta circular
  const vig = new THREE.Mesh(new THREE.RingGeometry(0.62 * 0.4, 4 * 0.4, 64), basic(0x000000, { transparent: true, opacity: 0.85 }));
  vig.position.z = -0.4; sights.add(vig);
  sights.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
}
const sightFlash = flash(); sights.add(sightFlash); sightFlash.position.set(0, 0.04 * 0.7, -0.7); sightFlash.rotation.y = Math.PI / 2; sightFlash.scale.setScalar(0.12);
// pedazos de goma y chispas de la llanta
const rubberM = toon(0x1d1d1f);
const chunks = Array.from({ length: 7 }, (_, i) => ({ m: add(scene, rbox(0.12 + (i % 3) * 0.04, 0.05, 0.09, 0.02), rubberM), v: V(-2 + Math.cos(i * 1.7) * 2.5, 2.5 + (i % 4), -2.5 - Math.sin(i) * 2) }));
const rimSparks = Array.from({ length: 6 }, () => { const m = add(scene, new THREE.OctahedronGeometry(0.07, 0), sparkM); m.castShadow = false; return m; });
// pareja de la camioneta, de pie en la vereda (después de bajarse)
const ladyS = person({ skin: 0xf0c6a8, hair: 0xd6d6d6, brow: 0xb5b5b5, shirt: 0x7b4a9e, hairStyle: 'bun', glasses: true, collar: 0xf4f0e6, legs: 0x4a4560 });
const husbS = person({ skin: 0xe9b896, hair: 0xf0f0f0, brow: 0xe0e0e0, shirt: 0x4f7a4a, hairStyle: 'cap', cap: 0x6b6f75, mustache: true, legs: 0x5a5048 });
scene.add(ladyS.root, husbS.root);
ladyS.root.position.set(440.6, 1.07, 3.9); husbS.root.position.set(441.6, 1.07, 4.5);
ladyS.root.rotation.y = 0.5; husbS.root.rotation.y = 0.4;
function matsOf(objs, hex) { const out = new Set(); for (const o of objs) o.traverse(m => { if (m.isMesh) for (const mm of [].concat(m.material)) if (mm.color && mm.color.getHex() === hex) out.add(mm); }); return [...out]; }
const sootSkin = [...matsOf([ladyS.root], 0xf0c6a8), ...matsOf([husbS.root], 0xe9b896)].map(m => [m, m.color.clone()]);
const pPaint = matsOf([P.body], 0xf3f3ef).map(m => [m, m.color.clone()]);
// explosión
const EXP = 73.6, expC = V(437, 1.2, 1.6);
const fireCols = [0xfff07a, 0xffc21a, 0xff8a1a, 0xff5a1a, 0xe0361a];
const fireballs = Array.from({ length: 9 }, (_, i) => {
  const r = rng(30 + i);
  const m = add(scene, new THREE.IcosahedronGeometry(1, 2), basic(fireCols[i % 5], { line: 0.003 }));
  m.castShadow = false;
  return { m, off: V((r() - 0.5) * 3.2, r() * 1.6, (r() - 0.5) * 2.2), R: 1.4 + r() * 1.8, d: r() * 0.25 };
});
const smokeDark = toon(0x7c7774, { noLine: true, emissive: 0x3a3634, transparent: true, opacity: 0.88, depthWrite: false });
const column = Array.from({ length: 9 }, () => { const m = add(scene, new THREE.IcosahedronGeometry(1, 1), smokeDark); m.castShadow = false; return m; });
const debris = Array.from({ length: 12 }, (_, i) => {
  const r = rng(60 + i);
  const m = add(scene, rbox(0.25 + r() * 0.5, 0.06 + r() * 0.1, 0.2 + r() * 0.4, 0.03), i % 3 ? toon(0xd8d8d2) : toon(0x26282b));
  return { m, v: V((r() - 0.5) * 16, 7 + r() * 10, (r() - 0.5) * 16), w: V(r() * 9, r() * 9, r() * 9) };
});
const flames = Array.from({ length: 7 }, (_, i) => { const m = add(P.body, new THREE.ConeGeometry(0.28, 1.1, 7), basic(i % 2 ? 0xff9a1a : 0xffd23a, { line: 0.003 })); m.castShadow = false; m.position.set(-2.2 + i * 0.75, 1.5, (i % 3 - 1) * 0.5); return m; });
const hemi = scene.children.find(o => o.isHemisphereLight);
// retrovisor interior con imagen real (cámara hacia atrás)
const mirrorRT = new THREE.WebGLRenderTarget(620, 160); mirrorRT.texture.wrapS = THREE.RepeatWrapping; mirrorRT.texture.repeat.x = -1;
const mirrorCam = new THREE.PerspectiveCamera(6, 0.27 / 0.07, 0.5, 1500);
add(G.body, new THREE.BoxGeometry(1.5, 0.01, 1.45), toon(0x8d877d, { noLine: true }), [-0.72, 1.385, 0]);
add(G.body, rbox(0.03, 0.085, 0.29, 0.03), toon(0x1d1e22), [0.03, 1.31, 0]);
add(G.body, new THREE.CylinderGeometry(0.01, 0.01, 0.08, 6), toon(0x1d1e22), [0.04, 1.37, 0]);
const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.068), (() => { const m = new THREE.MeshBasicMaterial({ map: mirrorRT.texture }); m.userData.outlineParameters = { visible: false }; return m; })());
mirrorGlass.position.set(0.012, 1.31, 0); mirrorGlass.rotation.y = -Math.PI / 2; G.body.add(mirrorGlass);
let mirrorOn = false;

// ================= Cámaras =================
const shots = [];
const SH = (a, b, f) => shots.push({ a, b, f });
const bodyPt = (c, x, y, z) => c.body.localToWorld(V(x, y, z));
const carC = (c, y = 0.9) => V(c.root.position.x, y, c.root.position.z);
let hideManHead = false;
SH(0, 3.4, (t, u) => ({ pos: V(2.9, 0.4, -40 - u * 0.6), look: carC(G, 0.75), fov: 40 }));
SH(3.4, 6.2, (t, u) => ({ pos: bodyPt(G, 1.6 - u * 0.15, 1.42, 0), look: bodyPt(G, -0.35, 1.2, 0), fov: 52 }));
SH(6.2, 8.8, (t, u) => ({ pos: bodyPt(G, 4.8 - u * 0.6, 0.95, -2.5 + u * 0.3), look: bodyPt(G, 1.4, 0.7, -0.3), fov: 40 }));
SH(8.8, 10.9, (t, u) => ({ pos: V(5.5 - u * 1.0, 8.5 - u * 0.8, -14.5), look: V(-4.0 + u * 2, 0, -3.0), fov: 56 }));
SH(10.9, 11.9, (t, u) => ({ pos: bodyPt(G, 1.25, 1.32, 0.15), look: bodyPt(G, -0.32, 1.28, -0.37), fov: 30, shake: t < 11.4 ? 0.02 : 0.004 }));
SH(11.9, 15.0, (t, u) => { const lk = bodyPt(P, 0.3, 1.5, -0.4); lk.x = Math.min(lk.x, 8); return { pos: V(2.7, 1.45, -3.7), look: lk, fov: 50 }; });
SH(15.0, 18.2, (t, u) => { const m = carC(G, 0).add(carC(P, 0)).multiplyScalar(0.5).add(V(5, 0, 0)); return { pos: m.clone().add(V(-3, 26 - u * 3, 0)), look: m, fov: 48, up: V(1, 0, 0) }; });
SH(18.2, 21.6, (t, u) => { const tgt = carC(G, 0.9).add(V(3.5, 0, 0)); tgt.x = Math.min(tgt.x, 56); return { pos: V(44.5, 1.0, -5.9), look: tgt, fov: 50 }; });
SH(21.6, 24.2, (t, u) => ({ pos: bodyPt(G, 1.0, 1.55, -0.1), look: bodyPt(P, 0.0, 1.5, -1.15), fov: 34 }));
SH(24.2, 26.2, (t, u) => ({ pos: bodyPt(G, 0.35 - u * 0.05, 1.3, -1.45), look: bodyPt(G, -0.32, 1.27, -0.37), fov: 34 }));
SH(26.2, 28.4, (t, u) => ({ pos: bodyPt(P, 1.6, 1.62, -1.25), look: bodyPt(P, -6, 1.1, -2.2), fov: 54 }));
SH(28.4, 30.6, (t, u) => ({ pos: bodyPt(G, 1.3 - u * 0.1, 1.32, 0.37), look: bodyPt(G, -0.3, 1.22, 0.37), fov: 38 }));
SH(30.6, 32.6, (t, u) => ({ pos: bodyPt(P, -0.5, 1.7, -1.6), look: bodyPt(P, 0.3, 1.6, -0.42), fov: 38 }));
SH(32.6, 33.8, (t, u) => ({ pos: bodyPt(G, 4.4, 0.95, 1.35), look: bodyPt(G, 1.0, 0.9, 0), fov: 46 }));
SH(33.8, 35.0, (t, u) => ({ pos: bodyPt(G, 1.25, 1.32, 0.15), look: bodyPt(G, -0.32, 1.28, -0.37), fov: 26 }));
SH(35.0, 37.0, (t, u) => { const b = peel.getWorldPosition(V()); return { pos: V(lerp(57, 51, sstep(35.1, 36.0, t)), 1.7, -5.6), look: b, fov: 56 }; });
SH(37.0, 38.4, (t, u) => ({ pos: bodyPt(G, -3.2, 2.0, 0.3), look: V(60.6, 2.6, -4.2), fov: 30 }));
SH(38.4, 40.6, (t, u) => ({ pos: bodyPt(G, 0.1 + u * 0.4, 0.8, 2.35), look: bodyPt(G, -0.2, 1.25, 0.4), fov: 54, shake: 0.006 }));
SH(40.6, 43.0, (t, u) => ({ pos: bodyPt(G, -2.1, 1.85, 1.9), look: carC(P, 1.2), fov: 48, shake: 0.012 }));
SH(43.0, 45.4, (t, u) => ({ pos: bodyPt(P, -4.6 + u * 0.6, 2.1, 1.0), look: bodyPt(P, -0.3, 2.15, 0), fov: 40, shake: 0.01 }));
SH(45.4, 48.4, (t, u) => { const c = carC(G, 0).add(carC(P, 0)).multiplyScalar(0.5); const a = 2.3 + u * 1.3; return { pos: c.clone().add(V(Math.cos(a) * 17, 12 - u * 3, Math.sin(a) * 17)), look: c, fov: 50 }; });
SH(48.4, 50.8, (t, u) => { const w = sstep(49.7, 50.4, t); const lk = carC(P, 0.9).lerp(carC(G, 0.9), w); return { pos: V(232, 0.55, 5.6), look: lk, fov: 54 }; });
SH(50.8, 53.2, (t, u) => ({ pos: bodyPt(G, 1.55, 1.36, 0.1), look: bodyPt(G, -0.3, 1.25, 0.1), fov: 55, shake: 0.008 }));
SH(53.2, 55.8, (t, u) => ({ pos: bodyPt(P, 0.35, 2.4, 0.22), look: carC(G, 1.0), fov: 56, shake: 0.01 }));
let sightOn = false;
SH(55.8, 58.4, (t, u) => {
  sightOn = true;
  const eye = gunW.localToWorld(V(-0.2, 0.1, 0));
  const tire = P.wheels[2].pivot.getWorldPosition(V()); tire.y -= 0.05;
  const sway = (1 - sstep(55.8, 57.6, t)) * 0.6 + 0.08;
  tire.z += smoothNoise(t * 0.5, 1) * sway; tire.y += smoothNoise(t * 0.5, 2) * sway * 0.5 + (t > 57.95 ? 0.35 * Math.exp(-(t - 57.95) * 7) : 0);
  return { pos: eye, look: tire, fov: lerp(26, 12, sstep(56.0, 57.6, t)) };
});
SH(58.4, 61.4, (t, u) => { const c = carC(P, 0); return { pos: V(c.x + 9 - u * 2.5, 1.1, 4.7), look: carC(P, 0.8).lerp(carC(G, 0.8), 0.2), fov: 50 }; });
SH(61.4, 63.0, (t, u) => { const c = carC(G, 0).add(carC(P, 0)).multiplyScalar(0.5); return { pos: c.clone().add(V(-4, 17 - u * 2, 0)), look: c, fov: 50, up: V(1, 0, 0) }; });
SH(63.0, 65.0, (t, u) => ({ pos: bodyPt(G, -1.6, 1.95, 1.75), look: bodyPt(P, 1.9, 1.1, 0), fov: 48, shake: 0.01 }));
SH(65.0, 66.6, (t, u) => ({ pos: bodyPt(G, 4.6 + u * 0.4, 1.85, 0.5), look: bodyPt(G, -0.5, 1.3, 0), fov: 50 }));
SH(66.6, 69.0, (t, u) => ({ pos: bodyPt(P, 3.5 - u * 0.4, 1.9, 0.1), look: bodyPt(P, 0.2, 1.75, 0), fov: 44 }));
SH(69.0, 71.6, (t, u) => ({ pos: V(423, 1.5, -0.8), look: V(448, 1.4, 2.8), fov: 48 }));
SH(71.6, 72.6, (t, u) => ({ pos: bodyPt(G, 1.3, 1.25, 0.3), look: bodyPt(G, -0.32, 1.3, 0.37), fov: 42 }));
SH(72.6, 75.2, (t, u) => { mirrorOn = true; return { pos: bodyPt(G, -0.85, 1.3, -0.05), look: bodyPt(G, 0.02, 1.29, 0), fov: 27, shake: 0.002 }; });
SH(75.2, 80.2, (t, u) => ({ pos: V(450 - u * 1.5, 2.0, -4.8), look: V(439.0, 1.5, 2.8), fov: 56 }));

// ================= Actualizar todo para el tiempo t =================
const smoothNoise = (t, s) => Math.sin(t * 13.1 + s) * 0.5 + Math.sin(t * 27.3 + s * 2) * 0.3 + Math.sin(t * 51.7 + s * 3) * 0.2;
function setTime(t) {
  for (const c of Object.values(CARS)) updateCar(c, t);
  T0.root.visible = t < 46; T1.root.visible = t > 36.5 && t < 65; T2.root.visible = t > 36.5 && t < 65;
  // goma pinchada: la camioneta se hunde atrás a la izquierda
  const flat = sstep(57.98, 58.25, t), w2 = P.wheels[2];
  if (w2.y0 === undefined) w2.y0 = w2.pivot.position.y;
  w2.pivot.position.y = w2.y0 - 0.08 * flat;
  P.body.rotation.x -= 0.035 * flat; P.body.rotation.z += 0.02 * flat;
  // explosión: salto de la carrocería
  const ex = t - EXP;
  if (ex > 0) { const hop = ex < 0.9 ? Math.sin(Math.min(1, ex / 0.9) * Math.PI) * 0.9 : 0; P.body.position.y += hop; P.body.rotation.z += hop * 0.12; P.body.rotation.x += hop * 0.08; }
  // semáforos
  light1(t < 17.5 ? 'g' : t < 19 ? 'y' : t < 37.6 ? 'r' : 'g');
  light2('g');
  // poses
  const talk = (q, k) => { if (q.mouth > 0.25) q.mouth *= 0.6 + 0.4 * Math.abs(Math.sin(t * k)); return q; };
  const qm = talk({ ...manTrack(t) }, 11); const qw = talk({ ...wifeTrack(t) }, 13); const ql = talk({ ...ladyTrack(t) }, 12); const qh = talk({ ...husbTrack(t) }, 14);
  // sacudida de la mano en los gestos
  if (ql.fingL) { ql.lsz += Math.sin(t * 22) * 0.12; }
  if (qw.fingR && qw.rsx < -0.5) qw.rsz += Math.sin(t * 20) * 0.1;
  // pestañeo
  for (const [q, s] of [[qm, 0], [qw, 1.3], [ql, 2.1]]) { const b = (t * 0.37 + s) % 1; if (b < 0.04) { q.eyeL *= 0.1; q.eyeR *= 0.1; } }
  applyPose(man, qm); applyPose(wife, qw); applyPose(lady, ql); applyPose(husb, qh);
  
  // ventanillas
  P.windows.FL.position.y = -0.55 * sstep(21.0, 21.6, t);
  G.windows.FR.position.y = -0.42 * sstep(38.5, 39.3, t);
  // techo solar y marido
  P.sun.position.x = lerp(-0.2, -0.82, sstep(42.5, 43.2, t)); P.sun.position.y = 1.86 + 0.03 * sstep(42.5, 42.7, t);
  const up = sstep(43.0, 43.6, t);
  husb.root.position.set(lerp(-0.5, -0.2, up), lerp(0.86, 1.5, up), 0);
  husb.root.rotation.y = Math.PI * (sstep(43.1, 43.7, t) - sstep(65.2, 66.0, t));
  gunH.visible = t > 43.0 && t < 65.2; gunW.visible = t > 38.7 && t < 64.75;
  // armas: compensar inclinación y apuntar
  gunW.rotation.set(-qw.lean * Math.cos(qw.twist || 0), -0.12 + Math.sin(t * 2) * 0.05 * (t < 55.8 ? 1 : 0.3), 0.02);
  gunH.rotation.set(0, -0.05, -0.05);
  // la pareja de la camioneta se baja y queda en la vereda
  const out = t > 69.0; lady.root.visible = husb.root.visible = !out; ladyS.root.visible = husbS.root.visible = out;
  if (out) {
    const qs = mkPose({ brow: -0.9, browUp: 0.6, mouth: 0.12, mouthW: 0.7, hp: -0.25, hy: 0.2 + 0.1 * Math.sin(t * 0.7), lsz: 0.1, rsz: 0.1, lez: 0.15, rez: 0.15, lsx: 0.1, rsx: -0.1 });
    const boom = sstep(EXP, EXP + 0.15, t);
    const shock = { ...qs, brow: lerp(qs.brow, 0.0, boom), mouth: lerp(qs.mouth ?? 0, 0.9, boom), eyeL: 1 + 0.4 * boom, eyeR: 1 + 0.4 * boom, lean: -0.15 * boom };
    applyPose(ladyS, shock); applyPose(husbS, { ...shock, hy: -0.15 });
    for (const [m, c0] of sootSkin) m.color.copy(c0).lerp(new THREE.Color(0x4a3a32), 0.65 * boom);
    for (const pp of [ladyS, husbS]) { pp.root.position.y = 1.07; pp.root.rotation.z = 0; pp.hair && (pp.hair.scale.y = 1 + 0.5 * boom); }
  }
  for (const [m, c0] of pPaint) m.color.copy(c0).lerp(new THREE.Color(0x4a4440), 0.85 * sstep(EXP, EXP + 0.3, t));
  scene.updateMatrixWorld();
  // tiros activos
  let lastW = -9, lastH = -9; let ti = 0, si = 0;
  for (const s of SHOTS) {
    if (s.t <= t) { if (s.who === 'W') lastW = s.t; else lastH = s.t; }
    if (s.t > t || t - s.t > 0.6) continue;
    const shooter = s.who === 'W' ? G : P, target = s.who === 'W' ? P : G;
    const gun = s.who === 'W' ? gunW : gunH;
    if (!s.origin) {
      const mzNow = gun.localToWorld(gun.userData.muzzle.clone());
      // fijamos el origen relativo al auto que dispara
      shooter.root.updateMatrixWorld(); s.originLocal = shooter.root.worldToLocal(mzNow.clone());
      s.origin = true;
    }
    const o = carPointAt(shooter, s.originLocal, s.t);
    const tg = carPointAt(target, s.local, s.t + 0.05);
    const dir = tg.clone().sub(o); const L = dir.length(); dir.normalize();
    const tl = L / BSPEED, dt = t - s.t;
    if (dt < tl && ti < tracers.length) {
      const m = tracers[ti++]; m.visible = true;
      m.position.copy(o).addScaledVector(dir, Math.min(L, dt * BSPEED + 0.6));
      m.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
    } else if (dt >= tl && dt < tl + 0.12 && si < sparks.length) {
      const m = sparks[si++]; m.visible = true; m.position.copy(s.kind === 'ground' ? tg : carPointAt(target, s.local, t));
      const k = 1 - (dt - tl) / 0.12; m.scale.setScalar(0.4 + k * (0.8 + s.jit)); m.rotation.set(s.jit * 5, t * 9, 0);
    }
  }
  for (let i = ti; i < tracers.length; i++) tracers[i].visible = false;
  for (let i = si; i < sparks.length; i++) sparks[i].visible = false;
  const fw = t - lastW < 0.045, fh = t - lastH < 0.04;
  flW.visible = fw; flH.visible = fh;
  if (fw) { flW.scale.setScalar(0.8 + Math.random() * 0.6); flW.rotation.x = Math.random() * 3; gunW.position.x = 0.28; } else gunW.position.x = 0.32;
  if (fh) { flH.scale.setScalar(0.7 + Math.random() * 0.5); flH.rotation.x = Math.random() * 3; gunH.position.x = 0.32; } else gunH.position.x = 0.36;
  for (const h of HOLES) h.g.visible = t >= h.t + 0.15;
  crack.visible = t > 52.05;
  G.heads[0].visible = t < 60.7; P.heads[0].visible = t < 64.0;
  P.tails[0].visible = t < 42.25;
  // luces del auto
  const fl = (t > 32.9 && t < 33.12) || (t > 33.3 && t < 33.52);
  G.mats.headM.emissive.setHex(fl ? 0xfff2b0 : 0x000000); for (const g of glows) g.visible = fl;
  const blinkOn = t > 6.0 && t < 15.6 && ((t - 6.0) % 0.7) < 0.36;
  G.mats.blinkM[0].emissive.setHex(blinkOn ? 0xff8a00 : 0x000000);
  // cáscara de banana
  peel.visible = t >= 34.9 && t < 52.4;
  if (peel.visible) {
    const src = bodyPt(P, 0.2, 1.45, -1.1);
    if (t < 35.2) { peel.position.copy(bodyPt(P, 0.25, 1.5, -1.0 - sstep(34.9, 35.2, t) * 0.2)); peel.rotation.set(0, 0, 0); }
    else if (t < 35.95) {
      const u = (t - 35.2) / 0.75; const a = carPointAt(P, V(0.1, 1.6, -1.25), 35.2), b = carPointAt(G, V(0.55, 1.21, 0.15), 35.95);
      peel.position.copy(a.lerp(b, u)); peel.position.y += Math.sin(u * Math.PI) * 1.4; peel.rotation.set(u * 9, u * 4, u * 6);
    } else if (t < 51.4) {
      G.body.updateMatrixWorld(); peel.position.copy(bodyPt(G, 0.55, 1.21, 0.15));
      peel.quaternion.copy(G.root.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -1.1));
      if (t < 36.1) peel.scale.set(1.2, 0.7, 1.2); else peel.scale.set(1, 1, 1);
    } else {
      const u = t - 51.4; peel.position.copy(bodyPt(G, 0.55 - u * 14, 1.21 + u * 3 - 4 * u * u, 0.15 + u * 2)); peel.rotation.set(u * 20, u * 8, u * 13);
    }
  }
  // humo de cubiertas y de motor
  let pi = 0;
  const puff = (pos, age, life, sz) => { if (pi >= puffs.length || age < 0 || age > life) return; const m = puffs[pi++]; m.visible = true; m.position.copy(pos); m.position.y += age * 0.8; m.scale.setScalar(sz * (0.5 + age / life * 1.6)); };
  if (t > 37.8 && t < 39.6) for (let k = 0; k < 5; k++) { const te = 37.85 + k * 0.22; puff(carPointAt(G, V(-1.4, 0.25, k % 2 ? 0.7 : -0.7), te), t - te, 0.9, 1.3); }
  if (t > 10.7 && t < 12.0) for (let k = 0; k < 3; k++) { const te = 10.75 + k * 0.15; puff(carPointAt(G, V(1.3, 0.25, k % 2 ? 0.7 : -0.7), te), t - te, 0.8, 1.0); }
  if (t > 57.98 && t < 59.2) for (let k = 0; k < 2; k++) { const te = 58.0 + k * 0.3; puff(carPointAt(P, V(-1.45, 0.3, -1.0), te), t - te, 0.8, 1.1); }
  if (t > 64.3 && t < EXP) for (let k = 0; k < 6; k++) { const ph = ((t - 64.3) * 0.45 + k / 6) % 1; const sm = sstep(64.3, 65.3, t); puff(bodyPt(P, 1.9 - ph * 0.6, 1.25 + ph * 0.3, -0.3 + k * 0.12), ph * 2.2, 2.3, 0.42 * sm + 0.01); }
  // humo negro del incendio (sobre las llamas) después de la explosión
  if (t > EXP + 0.8) for (let k = 0; k < 4; k++) { const ph = ((t - EXP) * 0.4 + k / 4) % 1; puff(V(437 - 1 + k * 0.7, 2.4 + ph * 1.5, 1.6), ph * 2.5, 2.6, 0.8); }
  for (let i = pi; i < puffs.length; i++) puffs[i].visible = false;

  scene.updateMatrixWorld();
  // pedazos de goma y chispas de la llanta
  for (const [i, c] of chunks.entries()) {
    const a = t - 57.98; c.m.visible = a > 0 && a < 1.3;
    if (c.m.visible) { const o = carPointAt(P, V(-1.45, 0.4, -1.0), 57.98); c.m.position.set(o.x + c.v.x * a, Math.max(-0.05, o.y + c.v.y * a - 4.9 * a * a), o.z + c.v.z * a); c.m.rotation.set(a * 9 + i, a * 7, a * 5); }
  }
  for (const [i, m] of rimSparks.entries()) {
    m.visible = t > 58.1 && t < 64.4 && P.path.speed(t) > 2;
    if (m.visible) { const ph = (t * 6 + i / 6) % 1; m.position.copy(bodyPt(P, -1.45 - ph * 0.9, 0.06 + ph * 0.25 - ph * ph * 0.3, -1.0 - ph * 0.2)); m.scale.setScalar(0.5 * (1 - ph) + 0.1); }
  }
  // explosión
  for (const fb of fireballs) {
    const a = ex - fb.d; fb.m.visible = a > 0 && a < 1.6;
    if (fb.m.visible) { const g = 1 - Math.exp(-a * 5); fb.m.position.copy(expC).add(fb.off.clone().multiplyScalar(g)); fb.m.position.y += a * 1.6; fb.m.scale.setScalar(fb.R * (0.2 + g) * (a > 0.9 ? Math.max(0.02, 1 - (a - 0.9) / 0.7) : 1)); }
  }
  for (const [i, m] of column.entries()) {
    const a = ex - 0.25 - i * 0.06; m.visible = a > 0;
    if (m.visible) { const g = 1 - Math.exp(-a * 1.2); m.position.set(437 + Math.sin(i * 2.3) * 1.2 * g + a * 0.4, 2 + g * (3 + i * 0.7) + a * 0.5, 1.6 + Math.cos(i * 1.7) * 1.2 * g); m.scale.setScalar(0.5 + g * (1.1 + (i % 3) * 0.35)); }
  }
  for (const d of debris) {
    d.m.visible = ex > 0;
    if (ex > 0) { const a = Math.min(ex, 3); const y = expC.y + d.v.y * a - 9.8 * a * a / 2; const land = y < 0; const ta = land ? (d.v.y + Math.sqrt(d.v.y * d.v.y + 2 * 9.8 * expC.y)) / 9.8 : a;
      d.m.position.set(expC.x + d.v.x * ta, land ? 0.02 : y, expC.z + d.v.z * ta); d.m.rotation.set(d.w.x * ta, d.w.y * ta, d.w.z * ta); }
  }
  for (const [i, f] of flames.entries()) { f.visible = ex > 0.5; if (f.visible) { const k = 0.8 + 0.35 * Math.sin(t * 17 + i * 2.1); f.scale.set(1, k * (1.2 + (i % 3) * 0.4), 1); f.position.y = 1.5 + k * 0.4; } }
  hemi.intensity = 1.25 + (ex > 0 ? 2.2 * Math.exp(-ex * 2.5) : 0);
  // cámara
  hideManHead = false; sightOn = false; mirrorOn = false;
  const sh = shots.find(s => t >= s.a && t < s.b) || shots[shots.length - 1];
  const c = sh.f(t, (t - sh.a) / (sh.b - sh.a));
  camera.position.copy(c.pos); camera.up.copy(c.up || V(0, 1, 0));
  const lk = c.look.clone();
  if (c.shake) { camera.position.x += smoothNoise(t, 1) * c.shake * 4; camera.position.y += smoothNoise(t, 2) * c.shake * 4; lk.y += smoothNoise(t, 3) * c.shake * 3; }
  const fireShake = (fw || fh) ? 0.012 : 0; lk.x += (Math.random() - 0.5) * fireShake * 2; lk.y += (Math.random() - 0.5) * fireShake * 2;
  camera.lookAt(lk); camera.fov = c.fov; camera.updateProjectionMatrix();
  sights.visible = sightOn; wife.hd.visible = !sightOn; if (sightOn) gunW.visible = false;
  sightFlash.visible = sightOn && t - lastW < 0.05;
  if (sightOn) { const k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); sights.scale.set(k, k, 1); sights.position.y = (t > 57.95 ? -0.004 * Math.exp(-(t - 57.95) * 8) : 0); sights.rotation.x = (t > 57.95 ? 0.03 * Math.exp(-(t - 57.95) * 8) : 0); }
  mirrorGlass.visible = t > 69;
  // sol siguiendo la acción
  sun.target.position.copy(lk); sun.position.copy(lk).add(V(18, 34, 14));
  sun.target.updateMatrixWorld();
  return { cam: camera.position.clone(), shot: shots.indexOf(sh) };
}

// ================= API para el render y el audio =================
window.renderFrame = (f) => {
  const t = f / FPS; setTime(t);
  if (mirrorOn) {
    G.body.updateMatrixWorld();
    mirrorCam.position.copy(bodyPt(G, 0.0, 1.31, 0)); mirrorCam.position.x -= 0; mirrorCam.lookAt(V(437, 1.6, 1.6));
    mirrorGlass.visible = false; sights.visible = false;
    renderer.setRenderTarget(mirrorRT); effect.render(scene, mirrorCam); renderer.setRenderTarget(null);
    mirrorGlass.visible = true;
  }
  effect.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.93);
};
window.audioPlan = () => {
  const frames = [];
  for (let f = 0; f < Math.ceil(DUR * FPS); f++) {
    const t = f / FPS; const r = setTime(t);
    const car = c => ({ x: c.root.position.x, z: c.root.position.z, v: c.path.speed(t) });
    frames.push({ t, cam: [r.cam.x, r.cam.y, r.cam.z], shot: r.shot, G: car(G), P: car(P), T0: car(T0), T1: car(T1), T2: car(T2) });
  }
  const shotsOut = SHOTS.map(s => {
    const sh = s.who === 'W' ? G : P, tg = s.who === 'W' ? P : G;
    return { who: s.who, t: s.t, kind: s.kind, hitT: s.t + 0.06, pos: [sh.path.pos(s.t).x, sh.path.pos(s.t).z], tpos: [tg.path.pos(s.t).x, tg.path.pos(s.t).z] };
  });
  return { fps: FPS, dur: DUR, frames, shots: shotsOut, cuts: shots.map(s => s.a) };
};
window.ready = true;
