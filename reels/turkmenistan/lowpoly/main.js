// Turkmenistán — video vertical 3D low-poly (three.js). window.renderAt(t) dibuja el cuadro del segundo t.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 1080, H = 1920;
const glc = document.getElementById('gl');
const out = document.getElementById('out');
const ctx = out.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// ---------- utilidades ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const easeIn = t => Math.pow(clamp(t), 2.2);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, metalness: 0, ...o });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function imageData(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data }; }
function sample(im, u, v) { // bilinear, u,v en px
  u = clamp(u, 0, im.w - 1.001); v = clamp(v, 0, im.h - 1.001);
  const x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y, r = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const p = (yy, xx) => im.d[(yy * im.w + xx) * 4 + k];
    r[k] = lerp(lerp(p(y, x), p(y, x + 1), fx), lerp(p(y + 1, x), p(y + 1, x + 1), fx), fy);
  }
  return r;
}

// Terreno facetado: plano desplazado, sin índices, color por cara.
function terrain({ w, d, sx, sz, height, color, cx = 0, cz = 0, jitter = 0, seed = 1, filter = null, mat = null }) {
  const g = new THREE.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position, r = rng(seed);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const ix = i % (sx + 1), iz = Math.floor(i / (sx + 1));
    if (jitter && ix > 0 && ix < sx && iz > 0 && iz < sz) { x += (r() - .5) * jitter * w / sx; z += (r() - .5) * jitter * d / sz; p.setX(i, x); p.setZ(i, z); }
    p.setY(i, height(x, z));
  }
  let ng = g.toNonIndexed();
  let pos = ng.attributes.position;
  if (filter) {
    const keep = [];
    for (let f = 0; f < pos.count; f += 3) {
      const x = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3, y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3, z = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3;
      if (filter(x, y, z)) for (let k = 0; k < 3; k++) keep.push(pos.getX(f + k), pos.getY(f + k), pos.getZ(f + k));
    }
    ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); pos = ng.attributes.position;
  }
  ng.computeVertexNormals();
  const cols = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let f = 0; f < pos.count; f += 3) {
    const x = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3, y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3, z = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3;
    color(x, y, z, c, r);
    for (let k = 0; k < 3; k++) cols.set([c.r, c.g, c.b], (f + k) * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(ng, mat || new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95, metalness: 0 }));
  m.receiveShadow = true;
  return m;
}
function jitterColor(c, hex, r, amt = .06) { c.set(hex); const hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h + (r() - .5) * amt * .3, clamp(hsl.s + (r() - .5) * amt), clamp(hsl.l + (r() - .5) * amt)); return c; }

function skyDome(stops) { // stops: [[y(-1..1), hex], ...]
  const g = new THREE.SphereGeometry(3000, 24, 16); const p = g.attributes.position; const cols = []; const c = new THREE.Color(), c2 = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 3000; let j = 0; while (j < stops.length - 2 && y > stops[j + 1][0]) j++;
    const t = clamp((y - stops[j][0]) / (stops[j + 1][0] - stops[j][0])); c.set(stops[j][1]); c2.set(stops[j + 1][1]); c.lerp(c2, t); cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10; return m;
}
function stars(n = 900, seed = 3) {
  const r = rng(seed), p = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = Math.asin(r() * .95 + .03); p.push(Math.cos(a) * Math.cos(e) * 2500, Math.sin(e) * 2500, Math.sin(a) * Math.cos(e) * 2500); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: .85 }));
}

// ---------- fuego ----------
function makeFire(spots, seed = 5, scale = 1) {
  const group = new THREE.Group(), r = rng(seed), flames = [];
  const geo = new THREE.ConeGeometry(1, 1, 5, 1); geo.translate(0, .5, 0);
  const mats = [glow(0xff3c00, .9), glow(0xff9a00, .9), glow(0xfff0a0, .95)];
  for (const s of spots) {
    const f = new THREE.Group(); f.position.copy(s.p);
    const layers = [[1, 0], [.68, 1], [.36, 2]].map(([k, mi]) => { const m = new THREE.Mesh(geo, mats[mi]); m.userData.k = k; f.add(m); return m; });
    group.add(f); flames.push({ f, layers, h: s.h * scale, w: s.w * scale, ph: r() * 100, sp: 1.6 + r() * 1.5 });
  }
  // chispas
  const N = 260, sg = new THREE.TetrahedronGeometry(.45), sm = glow(0xffc040, 1);
  const sparks = new THREE.InstancedMesh(sg, sm, N); sparks.frustumCulled = false; group.add(sparks);
  const sp = []; for (let i = 0; i < N; i++) { const s = spots[Math.floor(r() * spots.length)]; sp.push({ x: s.p.x + (r() - .5) * 4, z: s.p.z + (r() - .5) * 4, y0: s.p.y, v: 6 + r() * 14, ph: r(), H: 30 + r() * 50, sw: r() * 6 }); }
  const dm = new THREE.Object3D();
  return {
    group, update(t, level) {
      for (const fl of flames) {
        const n = .55 + .9 * fbm(t * fl.sp + fl.ph, fl.ph, 3);
        const lv = clamp(level * (0.75 + .5 * vnoise(fl.ph, t * .7)), 0, 1.3);
        fl.f.visible = lv > .02;
        fl.f.rotation.y = t * 1.3 + fl.ph;
        for (const m of fl.layers) {
          const k = m.userData.k;
          m.scale.set(fl.w * k * (.85 + .25 * Math.sin(t * 11 + fl.ph)) * Math.sqrt(lv), fl.h * k * n * lv * (1 + .15 * Math.sin(t * 17 + fl.ph * 3)), fl.w * k * Math.sqrt(lv));
        }
      }
      for (let i = 0; i < N; i++) {
        const s = sp[i]; const life = ((t * s.v / s.H + s.ph) % 1);
        const y = s.y0 + life * s.H * Math.min(1, .4 + level);
        dm.position.set(s.x + Math.sin(t * 2 + i) * s.sw * life, y, s.z + Math.cos(t * 1.7 + i) * s.sw * life);
        const sc = (1 - life) * Math.min(1, level * 1.3) * (i % 3 ? 1 : 1.8);
        dm.scale.setScalar(Math.max(sc, .0001)); dm.rotation.set(t * 3 + i, t * 2, 0); dm.updateMatrix(); sparks.setMatrixAt(i, dm.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    }
  };
}

// ---------- mundo del cráter ----------
const CR = 35, CD = 20;
function dunes(x, z, amp = 1) {
  return amp * (2.2 * fbm(x * .012, z * .012) + 1.4 * Math.sin(x * .03 + 2 * fbm(x * .01, z * .01)) * fbm(x * .02 + 5, z * .02));
}
function craterH(x, z) {
  const r = Math.hypot(x, z); let h = dunes(x, z);
  if (r < CR) { const k = r / CR, w = smooth(.42, 1, k); h = lerp(-CD + fbm(x * .15, z * .15) * 4, h, Math.pow(w, 1.4)); }
  else h += 2.6 * Math.exp(-(((r - CR) / 7) ** 2));
  return h;
}
let craterWorld;
function getCrater() {
  if (craterWorld) return craterWorld;
  const s = new THREE.Scene();
  const isFloor = (x, y, z) => Math.hypot(x, z) < CR && y < -CD * .62;
  const colorFn = (x, y, z, c, r) => {
    const rr = Math.hypot(x, z);
    if (rr < CR * 1.02 && y < -1) { const d = clamp(-y / CD); jitterColor(c, d > .62 ? 0x40281c : 0x6e5a4b, r, .12); if (d > .45) c.lerp(new THREE.Color(0x8a3518), (d - .45) * 1.2); }
    else { jitterColor(c, 0xc8a26c, r, .1); if (rr < CR * 1.5) c.lerp(new THREE.Color(0x8c7a66), .45); }
  };
  const ground = terrain({ w: 1400, d: 1400, sx: 240, sz: 240, height: craterH, color: colorFn, jitter: .45, seed: 11, filter: (x, y, z) => !isFloor(x, y, z) });
  const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, emissive: 0xff4a10, emissiveIntensity: .8 });
  const floor = terrain({ w: 1400, d: 1400, sx: 240, sz: 240, height: craterH, color: colorFn, jitter: .45, seed: 11, filter: isFloor, mat: floorMat });
  s.add(ground, floor);
  // rocas sueltas
  const r = rng(21), rocks = [];
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = CR * (1.1 + r() * 2.5), g = new THREE.DodecahedronGeometry(.8 + r() * 2.5, 0); const x = Math.cos(a) * d, z = Math.sin(a) * d; g.translate(x, craterH(x, z) + .3, z); rocks.push(g); }
  const rockM = new THREE.Mesh(mergeGeometries(rocks), std(0x7a6450)); rockM.castShadow = rockM.receiveShadow = true; s.add(rockM);
  // fuego: por todo el fondo y las paredes
  const spots = [];
  for (let i = 0; i < 95; i++) {
    const a = r() * 6.28, k = i < 40 ? Math.sqrt(r()) * .5 : .5 + r() * .4, x = Math.cos(a) * CR * k, z = Math.sin(a) * CR * k;
    spots.push({ p: V(x, craterH(x, z) - .3, z), h: (i < 40 ? 7 : 4) + r() * 9, w: 1.3 + r() * 2.2 });
  }
  const fire = makeFire(spots, 9); s.add(fire.group);
  const fl1 = new THREE.PointLight(0xff6a1a, 9000, 0, 2); fl1.position.set(0, -CD + 10, 0);
  const fl2 = new THREE.PointLight(0xff7a2a, 5000, 0, 2); fl2.position.set(0, 14, 0);
  s.add(fl1, fl2);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); s.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 900 }); sun.shadow.bias = -.0015;
  s.add(sun, sun.target);
  const skies = {
    night: skyDome([[-.2, 0x070b22], [.02, 0x14205a], [.25, 0x0b1440], [1, 0x02040f]]),
    day: skyDome([[-.2, 0xd9c7a2], [.02, 0xcfe6f5], [.3, 0x6fb3e8], [1, 0x2c78c9]]),
    dawn: skyDome([[-.2, 0x5a3a52], [.0, 0xffb06a], [.08, 0xff8a7a], [.3, 0x8a7ac8], [1, 0x23305e]]),
    sepia: skyDome([[-.2, 0xb8a080], [.02, 0xe8d8b8], [1, 0x9a8a70]]),
  };
  Object.values(skies).forEach(k => s.add(k));
  const st = stars(); s.add(st);
  // pozos y tuberías (hoy)
  const wells = new THREE.Group(); s.add(wells);
  const pipeM = std(0xf2c230, { roughness: .5 }), steel = std(0x9aa3ab, { roughness: .5 }), red = std(0xd23a2a);
  const pipe = (a, b, rad = .9) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(rad, rad, d.length(), 6); const m = new THREE.Mesh(g, pipeM); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; wells.add(m); };
  const station = V(95, craterH(95, 55) + 1, 55);
  const tank = (x, z, rr, h) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, h, 10), steel); m.position.set(x, craterH(x, z) + h / 2, z); m.castShadow = true; wells.add(m); const c = new THREE.Mesh(new THREE.CylinderGeometry(rr * .3, rr, 2, 10), steel); c.position.set(x, craterH(x, z) + h + 1, z); wells.add(c); };
  tank(100, 50, 8, 10); tank(118, 64, 6, 8); tank(84, 70, 5, 7);
  const wellPts = [];
  for (const [x, z] of [[-70, 30], [-55, -60], [20, -78], [70, -30], [-20, 75]]) {
    const y = craterH(x, z); const base = new THREE.Mesh(new THREE.BoxGeometry(6, 1.5, 6), steel); base.position.set(x, y + .75, z); wells.add(base);
    const der = new THREE.Mesh(new THREE.CylinderGeometry(.6, 3.2, 16, 4, 1, true), red); der.position.set(x, y + 9, z); der.castShadow = true; wells.add(der);
    const valve = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 4), pipeM); valve.position.set(x, y + 2.2, z); wells.add(valve);
    pipe(V(x, y + 1.2, z), V(station.x, station.y + .3, station.z)); wellPts.push(V(x, y + 17, z));
  }
  for (const a of [.3, 1.2]) { const x = Math.cos(a) * CR * 1.05, z = Math.sin(a) * CR * 1.05; pipe(V(x, craterH(x, z) + 1, z), station, 1.1); }
  // calendario gigante (1971)
  const cal = new THREE.Group(); s.add(cal);
  const board = new THREE.Mesh(new THREE.BoxGeometry(44, 52, 2), std(0x7a4a2a)); cal.add(board);
  const pageTex = y => { const c = document.createElement('canvas'); c.width = 512; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#f4ead2'; x.fillRect(0, 0, 512, 600); x.fillStyle = '#b8322a'; x.fillRect(0, 0, 512, 120); x.fillStyle = '#fff'; x.font = '900 70px Montserrat'; x.textAlign = 'center'; x.fillText('AÑO', 256, 88); x.fillStyle = '#2a2018'; x.font = '900 170px Montserrat'; x.fillText(String(y), 256, 330); x.strokeStyle = '#c9b48a'; x.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) x.strokeRect(40 + j * 62, 380 + i * 52, 52, 42); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const years = []; for (let y = 1957; y <= 1971; y++) years.push(y);
  const pages = years.map((y, i) => { const piv = new THREE.Group(); piv.position.set(0, 24, 1.1 + (years.length - i) * .02); const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 46), new THREE.MeshStandardMaterial({ map: pageTex(y), side: THREE.DoubleSide, roughness: 1 })); m.position.y = -23; piv.add(m); cal.add(piv); return piv; });
  for (const xx of [-12, 0, 12]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, .4, 4, 8), steel); ring.position.set(xx, 25, 1.5); cal.add(ring); }
  cal.position.set(0, 42, -20); cal.rotation.x = -.15;

  const mood = (m, lvl) => {
    for (const k in skies) skies[k].visible = k === m;
    st.visible = m === 'night';
    const cfg = {
      night: { hemi: [0x4058b0, 0x1a1020, .55], sun: [0x9fb0ff, .5, V(-200, 300, -150)], fog: [0x0b1236, .0016] },
      day: { hemi: [0xcfe8ff, 0x8a6a40, 1.1], sun: [0xfff4e0, 2.6, V(-250, 300, 180)], fog: [0xcfe0ee, .0011] },
      dawn: { hemi: [0xffb8a0, 0x403050, .8], sun: [0xff9a50, 2.2, V(-500, 90, -300)], fog: [0xd8909a, .0016] },
      sepia: { hemi: [0xffffff, 0x8a7a60, 1.1], sun: [0xffffff, 2.2, V(-250, 300, 180)], fog: [0xd8c8a8, .0014] },
    }[m];
    hemi.color.set(cfg.hemi[0]); hemi.groundColor.set(cfg.hemi[1]); hemi.intensity = cfg.hemi[2];
    sun.color.set(cfg.sun[0]); sun.intensity = cfg.sun[1]; sun.position.copy(cfg.sun[2]); sun.target.position.set(0, 0, 0);
    s.fog = new THREE.FogExp2(cfg.fog[0], cfg.fog[1]);
    const day = m === 'night' ? 1 : .45;
    fl1.intensity = 9000 * lvl * day; fl2.intensity = (m === 'night' ? 2200 : 5000) * lvl * day;
    floorMat.emissiveIntensity = .9 * Math.min(1, lvl);
  };
  craterWorld = { scene: s, fire, mood, wells, cal, pages, years, wellPts, station, fl1 };
  return craterWorld;
}

// ---------- mundo del mapa ----------
const LON0 = 58.5, LAT0 = 39.0, KX = Math.cos(39 * Math.PI / 180) * 10, KZ = 10;
const geoXZ = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
let paises, topo, sat, mapWorld;
function inPoly(lon, lat, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)) c = !c; } return c; }
const TKM = () => paises.Turkmenistan.slice().sort((a, b) => b.length - a.length)[0];
function elevAt(lon, lat) { const v = sample(topo, (lon + 180) / 360 * topo.w, (90 - lat) / 180 * topo.h)[0]; return v; }
function mapH(x, z) { const lon = x / KX + LON0, lat = -z / KZ + LAT0; const v = elevAt(lon, lat); const water = isWater(lon, lat, v); return water ? -.25 : Math.sqrt(v) * 1.05 + .15; }
function isWater(lon, lat, v) { if (v > 1.5) return false; const [r, g, b] = sample(sat, (lon + 180) / 360 * sat.w, (90 - lat) / 180 * sat.h); return b > r + 6 && b > g - 4; }
function getMap() {
  if (mapWorld) return mapWorld;
  const s = new THREE.Scene(), tk = TKM();
  const c2 = new THREE.Color();
  const colorFn = (x, y, z, c, r) => {
    const lon = x / KX + LON0, lat = -z / KZ + LAT0;
    const [R, G, B] = sample(sat, (lon + 180) / 360 * sat.w, (90 - lat) / 180 * sat.h);
    c.setRGB(R / 255, G / 255, B / 255, THREE.SRGBColorSpace);
    const hsl = {}; c.getHSL(hsl);
    const water = y < 0;
    if (water) c.setHSL(.58, .55, .28 + (r() - .5) * .04);
    else {
      let sat2 = clamp(hsl.s * 1.55 + .08), l = clamp(hsl.l * 1.05 + (r() - .5) * .05);
      if (y > 5) { sat2 *= .8; l = lerp(l, .9, smooth(9, 14, y)); }
      c.setHSL(hsl.h + (r() - .5) * .01, sat2, l);
    }
    const inside = inPoly(lon, lat, tk);
    if (!inside) { c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * .5, hsl.l * .62); }
    else { c.getHSL(hsl); c.setHSL(hsl.h, clamp(hsl.s * 1.1), clamp(hsl.l * 1.12)); }
  };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .95 });
  const ground = terrain({ w: 40 * KX, d: 22 * KZ, sx: 270, sz: 150, cx: (60 - LON0) * KX, cz: -(39 - LAT0) * KZ, height: mapH, color: colorFn, jitter: .3, seed: 4, mat });
  s.add(ground);
  // contorno brillante de Turkmenistán
  const pts = tk.map(([lon, lat]) => { const [x, z] = geoXZ(lon, lat); return V(x, Math.max(mapH(x, z), 0) + .5, z); });
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const outline = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 3, .32, 5, true), new THREE.MeshBasicMaterial({ color: 0x5bff7e, fog: false }));
  const outlineGlow = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 3, 1.3, 6, true), glow(0x2bff5a, .35));
  s.add(outline, outlineGlow);
  // pared‑escudo
  const wallPos = [], hW = 7;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; wallPos.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y + hW, b.z, a.x, a.y, a.z, b.x, b.y + hW, b.z, a.x, a.y + hW, a.z); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  const uv = []; for (let i = 0; i < pts.length; i++) uv.push(0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const wallTex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(80,255,140,1)'); g.addColorStop(1, 'rgba(80,255,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
  const wall = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ map: wallTex, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); wall.scale.y = 1; s.add(wall);
  // fronteras de vecinos (tenues)
  for (const [n, polys] of Object.entries(paises)) { if (n === 'Turkmenistan') continue; for (const p of polys) { const v = p.map(([lon, lat]) => { const [x, z] = geoXZ(lon, lat); return V(x, Math.max(mapH(x, z), 0) + .35, z); }); s.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28 }))); } }
  const hemi = new THREE.HemisphereLight(0xdfefff, 0x5a4a3a, 1.1); s.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6); sun.position.set(-120, 140, 90); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -200, right: 200, top: 160, bottom: -160, near: 10, far: 600 }); sun.shadow.bias = -.002; s.add(sun, sun.target);
  const sky = skyDome([[-1, 0x050a1c], [0, 0x0c1a3d], [1, 0x02050e]]); s.add(sky);
  const st = stars(600, 9); s.add(st);
  // pulso, línea de energía, pregunta, ciudad
  const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48), glow(0x9dffb0, .9)); ring.rotation.x = -Math.PI / 2; s.add(ring);
  const [ax, az] = geoXZ(58.38, 37.95), [dx, dz] = geoXZ(58.44, 40.25);
  const ASH = V(ax, mapH(ax, az) + .6, az), DAR = V(dx, mapH(dx, dz) + .6, dz);
  const arc = new THREE.QuadraticBezierCurve3(ASH, V((ax + dx) / 2, 9, (az + dz) / 2), DAR);
  const lineG = new THREE.TubeGeometry(arc, 80, .35, 6, false);
  const line = new THREE.Mesh(lineG, new THREE.MeshBasicMaterial({ color: 0xffd23a, fog: false }));
  const lineGlow = new THREE.Mesh(new THREE.TubeGeometry(arc, 80, 1.2, 6, false), glow(0xff9a20, .45));
  s.add(line, lineGlow);
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), glow(0xffffff, 1)); s.add(head);
  const cityGlow = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), glow(0xfff0b0, 1)); cityGlow.position.copy(ASH); s.add(cityGlow);
  const fireDot = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), glow(0xff5a10, 1)); fireDot.position.copy(DAR); s.add(fireDot);
  // tanques y aviones (se alejan)
  const army = new THREE.Group(); s.add(army);
  const olive = std(0x5f6b3a), dark = std(0x3d4526), grey = std(0x8a949e);
  const mkTank = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 1.8), olive); b.position.y = .7; const tr = new THREE.Mesh(new THREE.BoxGeometry(1.4, .7, 1.2), dark); tr.position.set(-.2, 1.5, 0); const gun = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 2.2, 5), dark); gun.rotation.z = Math.PI / 2; gun.position.set(1.4, 1.55, 0); for (const zz of [-.85, .85]) { const t = new THREE.Mesh(new THREE.BoxGeometry(3.2, .6, .4), dark); t.position.set(0, .3, zz); g.add(t); } g.add(b, tr, gun); g.traverse(o => o.castShadow = true); return g; };
  const mkPlane = () => { const g = new THREE.Group(); const f = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 5, 6), grey); f.rotation.z = Math.PI / 2; const nose = new THREE.Mesh(new THREE.ConeGeometry(.35, 1.4, 6), grey); nose.rotation.z = -Math.PI / 2; nose.position.x = 3.2; const wing = new THREE.Mesh(new THREE.BoxGeometry(1.6, .12, 6), grey); const tail = new THREE.Mesh(new THREE.BoxGeometry(.8, 1.2, .12), grey); tail.position.set(-2.2, .6, 0); const tw = new THREE.Mesh(new THREE.BoxGeometry(.7, .1, 2.2), grey); tw.position.set(-2.2, .1, 0); g.add(f, nose, wing, tail, tw); g.traverse(o => o.castShadow = true); return g; };
  const units = [];
  const cen = geoXZ(59.3, 39.2);
  for (const [lon, lat, kind] of [[54.5, 41.2, 't'], [61.5, 41.5, 't'], [64.5, 38.2, 't'], [56.5, 37.6, 't'], [53.4, 39.5, 'p'], [60.5, 42.3, 'p'], [62.8, 36.0, 'p'], [57.5, 41.5, 'p']]) {
    const [x, z] = geoXZ(lon, lat); const o = kind === 't' ? mkTank() : mkPlane(); const dir = V(x - cen[0], 0, z - cen[1]).normalize();
    o.scale.setScalar(kind === 't' ? 3.2 : 3); army.add(o); units.push({ o, x, z, dir, kind });
  }
  // satélite
  const satG = new THREE.Group(); s.add(satG);
  { const body = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 4), std(0xd9b44a, { metalness: .3, roughness: .4 })); satG.add(body);
    const panelM = std(0x2a4fb0, { roughness: .3, emissive: 0x0a1540 });
    for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 3, 4), grey); arm.rotation.z = Math.PI / 2; arm.position.x = sx * 3; satG.add(arm); const p = new THREE.Mesh(new THREE.BoxGeometry(8, .15, 3.6), panelM); p.position.x = sx * 8.3; satG.add(p); }
    const dish = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1, 8, 1, true), std(0xeeeeee, { side: THREE.DoubleSide })); dish.position.y = -2.2; dish.rotation.x = Math.PI; satG.add(dish);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.6, .8, 1.4, 8), std(0x222222)); lens.position.set(0, -1.8, 1.4); satG.add(lens); }
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true), glow(0x5dff9a, .22)); beam.geometry.translate(0, -.5, 0); s.add(beam);
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 40), glow(0x9dffb0, .9)); scanRing.rotation.x = -Math.PI / 2; s.add(scanRing);
  // signo de pregunta 3D (texto en plano) -> se dibuja en 2D
  const mood = m => {
    const night = m === 'night', dusk = m === 'dusk';
    mat.color.set(night ? 0x34406e : dusk ? 0xffc8a8 : 0xffffff);
    hemi.color.set(night ? 0x6070c0 : dusk ? 0xffb090 : 0xdfefff); hemi.intensity = night ? .7 : 1.1;
    sun.color.set(night ? 0x8090ff : dusk ? 0xff9a60 : 0xfff2dd); sun.intensity = night ? .8 : dusk ? 2.4 : 2.6;
    sun.position.set(dusk ? -200 : -120, dusk ? 70 : 140, dusk ? -40 : 90);
    st.visible = night;
    s.fog = new THREE.FogExp2(night ? 0x050a1c : dusk ? 0x2a1830 : 0x0c1a3d, .0022);
  };
  const hideAll = () => { for (const o of [ring, line, lineGlow, head, cityGlow, fireDot, army, satG, beam, scanRing, wall]) o.visible = false; };
  mapWorld = { scene: s, mood, hideAll, ring, line, lineG, lineGlow, head, arc, cityGlow, fireDot, army, units, satG, beam, scanRing, wall, wallG: wg, outline, outlineGlow, ASH, DAR, hW };
  return mapWorld;
}
const geoV = (lon, lat, up = 0) => { const [x, z] = geoXZ(lon, lat); return V(x, Math.max(mapH(x, z), 0) + up, z); };

// ---------- mundo de la ciudad blanca ----------
let flagTexture;
function turkmenFlag() {
  if (flagTexture) return flagTexture;
  const c = document.createElement('canvas'); c.width = 768; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#00843D'; x.fillRect(0, 0, 768, 512);
  x.fillStyle = '#c8102e'; x.fillRect(96, 0, 150, 512);
  for (let i = 0; i < 5; i++) { // cinco "güls" estilizados
    const cy = 52 + i * 102, cx = 171;
    x.fillStyle = '#f2e6c8'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; x.lineTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 44); } x.fill();
    x.fillStyle = '#c8102e'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; x.lineTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 31); } x.fill();
    x.fillStyle = '#e89a2a'; x.fillRect(cx - 22, cy - 12, 44, 24); x.fillStyle = '#00843D'; x.fillRect(cx - 9, cy - 5, 18, 10);
  }
  x.fillStyle = '#fff'; x.beginPath(); x.arc(330, 105, 62, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#00843D'; x.beginPath(); x.arc(352, 92, 58, 0, Math.PI * 2); x.fill();
  const star = (sx, sy, r) => { x.fillStyle = '#fff'; x.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .42 : r; x.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } x.fill(); };
  [[392, 62], [425, 98], [420, 145], [380, 172], [336, 182]].forEach(([a, b]) => star(a, b, 17));
  flagTexture = new THREE.CanvasTexture(c); flagTexture.colorSpace = THREE.SRGBColorSpace; return flagTexture;
}
function makeFlag(w, h, tex, seg = [14, 8]) {
  const g = new THREE.PlaneGeometry(w, h, seg[0], seg[1]); g.translate(w / 2, 0, 0);
  const base = g.attributes.position.array.slice();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, flatShading: true, roughness: .8 }));
  m.castShadow = true;
  m.userData.wave = (t, ph = 0, amp = .12) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], u = x / w; p.setZ(i, Math.sin(u * 5 - t * 6 + ph + y * .08) * u * w * amp + Math.sin(u * 9 - t * 9 + ph) * u * w * .03); p.setY(i, y - u * u * h * .06); } p.needsUpdate = true; };
  return m;
}
let cityWorld;
function getCity() {
  if (cityWorld) return cityWorld;
  const s = new THREE.Scene(), r = rng(77), B = 64, N = 3;
  const cityGround = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)); return d < 260 ? 0 : dunes(x, z, 3.2) * smooth(260, 420, d); };
  const ground = terrain({ w: 3000, d: 3000, sx: 200, sz: 200, height: cityGround, jitter: .3, seed: 5, color: (x, y, z, c, rr) => {
    const d = Math.max(Math.abs(x), Math.abs(z));
    if (d < 252) { const ax = Math.abs(((x + B / 2) % B + B) % B - B / 2), az = Math.abs(((z + B / 2) % B + B) % B - B / 2); if (ax > 22 || az > 22) jitterColor(c, 0x8c9098, rr, .03); else jitterColor(c, (Math.floor((x + 1000) / B) + Math.floor((z + 1000) / B)) % 3 ? 0xe9e4d8 : 0x7fb04a, rr, .05); }
    else jitterColor(c, 0xd3ad72, rr, .1);
  } });
  s.add(ground);
  const white = [], gold = [], green = [], glass = [];
  const add = (arr, g, x, y, z) => { g.translate(x, y, z); arr.push(g); };
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const cx = i * B, cz = j * B, type = r();
    if (i === 0 && j === 0) { // monumento central
      add(white, new THREE.CylinderGeometry(12, 16, 8, 8), cx, 4, cz);
      add(white, new THREE.CylinderGeometry(3, 5, 95, 6), cx, 55, cz);
      add(gold, new THREE.ConeGeometry(5, 14, 6), cx, 109, cz); add(gold, new THREE.CylinderGeometry(6, 6, 2, 8), cx, 99, cz); continue;
    }
    if (j === 0) continue; // avenida central abierta
    if (type < .18) { for (let k = 0; k < 7; k++) add(green, new THREE.ConeGeometry(2.6, 8, 5), cx + (r() - .5) * 34, 4, cz + (r() - .5) * 34); add(white, new THREE.CylinderGeometry(6, 7, 2, 8), cx, 1, cz); continue; }
    if (type < .5) { // edificio grande con cúpula
      const w = 26 + r() * 10, h = 22 + r() * 40, d = 26 + r() * 10;
      add(white, new THREE.BoxGeometry(w, h, d), cx, h / 2, cz);
      add(gold, new THREE.BoxGeometry(w + 1.5, 1.6, d + 1.5), cx, h + .8, cz);
      for (let k = 1; k < h / 7; k++) add(glass, new THREE.BoxGeometry(w + .3, 1.2, d + .3), cx, k * 7, cz);
      if (r() < .7) { add(white, new THREE.CylinderGeometry(w * .3, w * .3, 4, 10), cx, h + 3.6, cz); const dm = new THREE.SphereGeometry(w * .3, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); add(gold, dm, cx, h + 5.5, cz); }
      for (let k = -2; k <= 2; k++) add(white, new THREE.CylinderGeometry(.9, .9, Math.min(h, 16), 6), cx + k * w / 5, Math.min(h, 16) / 2, cz + d / 2 + 2);
      add(white, new THREE.BoxGeometry(w, 1.2, 5), cx, Math.min(h, 16) + .6, cz + d / 2 + 1.5);
    } else if (type < .8) { // cuatro bloques
      for (const [ox, oz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { const h = 14 + r() * 30; add(white, new THREE.BoxGeometry(16, h, 16), cx + ox, h / 2, cz + oz); add(gold, new THREE.ConeGeometry(11.5, 5, 4).rotateY(Math.PI / 4), cx + ox, h + 2.5, cz + oz); for (let k = 1; k < h / 6; k++) add(glass, new THREE.BoxGeometry(16.3, 1, 16.3), cx + ox, k * 6, cz + oz); }
    } else { // torre
      const h = 60 + r() * 60; add(white, new THREE.CylinderGeometry(9, 11, h, 8), cx, h / 2, cz); add(gold, new THREE.CylinderGeometry(10, 9, 3, 8), cx, h + 1.5, cz); add(gold, new THREE.ConeGeometry(6, 16, 8), cx, h + 11, cz);
      for (let k = 1; k < h / 8; k++) add(glass, new THREE.CylinderGeometry(11.1 - k * 2 / (h / 8), 11.1 - k * 2 / (h / 8), 1, 8), cx, k * 8, cz);
    }
  }
  // árboles a lo largo de la avenida central
  for (let x = -230; x <= 230; x += 18) for (const z of [-17, 17]) add(green, new THREE.ConeGeometry(2.4, 7, 5), x, 3.5, z);
  const mk = (arr, m) => { const me = new THREE.Mesh(mergeGeometries(arr.map(g => g.toNonIndexed())), m); me.castShadow = me.receiveShadow = true; s.add(me); return me; };
  mk(white, std(0xf7f6f2, { roughness: .35 })); mk(gold, std(0xffc53a, { roughness: .35, metalness: .25, emissive: 0x3a2400 })); mk(green, std(0x3f8f3a)); mk(glass, std(0xcfd8e0, { roughness: .2 }));
  // banderas en la avenida
  const flags = [];
  for (let x = -210; x <= 210; x += 42) for (const z of [-11, 11]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 22, 5), std(0xdddddd)); pole.position.set(x, 11, z); pole.castShadow = true; s.add(pole);
    const f = makeFlag(9, 6, turkmenFlag()); f.position.set(x, 18.5, z); f.rotation.y = -.4; s.add(f); flags.push(f);
  }
  // bandera grande (atardecer)
  const bigPole = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.2, 130, 6), std(0xeeeeee)); bigPole.position.set(0, 65, 300); s.add(bigPole);
  const bigFlag = makeFlag(66, 44, turkmenFlag(), [30, 16]); bigFlag.position.set(0, 106, 300); s.add(bigFlag);
  // nubes
  const clouds = new THREE.Group(); const cm = std(0xffffff, { roughness: 1, emissive: 0x404448 });
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(); for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10 + r() * 14, 0), cm); m.position.set((k - 2) * 14 + r() * 6, r() * 6, r() * 12); m.scale.y = .6; g.add(m); } g.position.set((r() - .5) * 1400, 170 + r() * 70, (r() - .5) * 1400); clouds.add(g); }
  s.add(clouds);
  // palomas
  const doves = []; const dm = std(0xffffff, { roughness: .6, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), dm); body.scale.set(2.2, .8, .8); g.add(body);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.4, 0, 0, .3, 0, 4], 3)); wg.computeVertexNormals();
    const wl = new THREE.Mesh(wg, dm), wr = new THREE.Mesh(wg, dm); wr.scale.z = -1; g.add(wl, wr);
    s.add(g); doves.push({ g, wl, wr, ph: r() * 10, o: V((r() - .5) * 90, (r() - .5) * 30, (r() - .5) * 60) });
  }
  const hemi = new THREE.HemisphereLight(0xdcefff, 0xb09a70, 1.15); s.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3e0, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 1500 }); sun.shadow.bias = -.0012; s.add(sun, sun.target);
  const skies = { day: skyDome([[-.2, 0xe8d4a8], [.02, 0xd8ecf8], [.3, 0x7ab8ea], [1, 0x2a6fc4]]), sunset: skyDome([[-.2, 0x5a3048], [0, 0xffa04a], [.1, 0xff7a6a], [.35, 0x7a5ab0], [1, 0x1a2050]]) };
  Object.values(skies).forEach(k => s.add(k));
  const mood = m => {
    for (const k in skies) skies[k].visible = k === m;
    const sunset = m === 'sunset';
    sun.color.set(sunset ? 0xff9450 : 0xfff3e0); sun.intensity = sunset ? 2.6 : 3;
    sun.position.set(sunset ? -600 : -350, sunset ? 120 : 420, sunset ? 500 : 250);
    hemi.color.set(sunset ? 0xffb8a0 : 0xdcefff); hemi.groundColor.set(sunset ? 0x503050 : 0xb09a70); hemi.intensity = sunset ? .9 : 1.15;
    s.fog = new THREE.FogExp2(sunset ? 0xe08870 : 0xd9e6ee, sunset ? .0009 : .00075);
  };
  cityWorld = { scene: s, mood, flags, bigFlag, clouds, doves };
  return cityWorld;
}

// ---------- sala de asamblea ----------
let hallWorld;
function getHall() {
  if (hallWorld) return hallWorld;
  const s = new THREE.Scene(), r = rng(31);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 24), std(0x23407a)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
  const wallM = std(0xe8dcc4, { side: THREE.BackSide });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(110, 110, 70, 28, 1, true), wallM); wall.position.y = 35; s.add(wall);
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(110, 28), std(0xcfc2a8, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 70; s.add(ceil);
  for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; const p = new THREE.Mesh(new THREE.BoxGeometry(3, 70, 3), std(0xd4c090)); p.position.set(Math.cos(a) * 106, 35, Math.sin(a) * 106); s.add(p); }
  const desks = [], seats = [];
  for (let i = 0; i < 7; i++) { const rad = 34 + i * 8, n = 12 + i * 3; for (let k = 0; k < n; k++) { const a = -Math.PI * .42 + k / (n - 1) * Math.PI * .84; const g = new THREE.BoxGeometry(5.5, 2.4, 2.2); g.rotateY(-a); g.translate(Math.sin(a) * rad, 1.2 + i * 1.6, Math.cos(a) * rad); desks.push(g); const sg = new THREE.BoxGeometry(2.4, 3, 2); sg.rotateY(-a); sg.translate(Math.sin(a) * (rad + 2.5), 1.5 + i * 1.6, Math.cos(a) * (rad + 2.5)); seats.push(sg); }
    const step = new THREE.CylinderGeometry(rad + 4.5, rad + 4.5, 1.6, 40, 1, false, -Math.PI * .45, Math.PI * .9); step.rotateY(Math.PI / 2 - Math.PI / 2); step.translate(0, .8 + i * 1.6 - 1.6, 0); }
  const dm = new THREE.Mesh(mergeGeometries(desks), std(0x8a5a32)); dm.castShadow = dm.receiveShadow = true; s.add(dm);
  s.add(new THREE.Mesh(mergeGeometries(seats), std(0x9a2a2a)));
  for (let i = 0; i < 7; i++) { const rad = 34 + i * 8; const st = new THREE.Mesh(new THREE.CylinderGeometry(rad + 5, rad + 5, 1.6, 40, 1, false, -Math.PI * .45, Math.PI * .9), std(0x3a5590)); st.position.y = i * 1.6 - .8; st.receiveShadow = true; s.add(st); }
  // estrado y mesa
  const pod = new THREE.Mesh(new THREE.BoxGeometry(46, 4, 16), std(0x6a4426)); pod.position.set(0, 2, -18); pod.castShadow = pod.receiveShadow = true; s.add(pod);
  const table = new THREE.Mesh(new THREE.BoxGeometry(22, 1.2, 10), std(0x4a2e18)); table.position.set(0, 8, -18); table.castShadow = true; s.add(table);
  for (const x of [-10, 10]) for (const z of [-22, -14]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.8, 4, .8), std(0x4a2e18)); l.position.set(x, 6, z); s.add(l); }
  const docTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 360; const x = c.getContext('2d'); x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, 512, 360); x.fillStyle = '#9a9488'; for (let i = 0; i < 9; i++) x.fillRect(40, 40 + i * 32, i % 3 === 2 ? 260 : 430, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const doc = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshStandardMaterial({ map: docTex })); doc.rotation.x = -Math.PI / 2; doc.position.set(0, 8.62, -18); s.add(doc);
  const markTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.strokeStyle = '#c4162a'; x.lineWidth = 14; x.beginPath(); x.arc(128, 128, 110, 0, 7); x.stroke(); x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 88, 0, 7); x.stroke(); x.fillStyle = '#c4162a'; x.font = '900 46px Montserrat'; x.textAlign = 'center'; x.fillText('NEUTRAL', 128, 145); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshBasicMaterial({ map: markTex, transparent: true })); mark.rotation.x = -Math.PI / 2; mark.position.set(0, 8.66, -18); s.add(mark);
  const stamp = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.6, 10), std(0x8a1a1a)); const n = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.4, 5, 8), std(0x3a2a20)); n.position.y = 3.2; const k = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), std(0x3a2a20)); k.position.y = 6.6; stamp.add(b, n, k); stamp.traverse(o => o.castShadow = true); }
  s.add(stamp);
  // banderas de muchos países (genéricas, sin copiar ninguna)
  const flags = [], pal = ['#d62828', '#f7f7f7', '#1d4ed8', '#16a34a', '#facc15', '#111827', '#f97316', '#0ea5e9', '#7c3aed', '#be123c'];
  for (let k = 0; k < 16; k++) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 128; const x = c.getContext('2d'); const cs = [0, 1, 2].map(() => pal[Math.floor(r() * pal.length)]); const vert = r() < .5;
    cs.forEach((col, i) => { x.fillStyle = col; vert ? x.fillRect(i * 64, 0, 64, 128) : x.fillRect(0, i * 43, 192, 43); });
    if (r() < .4) { x.fillStyle = pal[Math.floor(r() * pal.length)]; x.beginPath(); x.arc(96, 64, 22, 0, 7); x.fill(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const a = -1.1 + k / 15 * 2.2, R = 62; const px = Math.sin(a) * R, pz = -Math.cos(a) * R + 10;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, 26, 5), std(0xc9b070)); pole.position.set(px, 13, pz); s.add(pole);
    const f = makeFlag(8, 5.3, tex, [10, 6]); f.position.set(px, 22.5, pz); f.rotation.y = -a + Math.PI / 2 * 0; s.add(f); flags.push(f);
  }
  s.add(new THREE.HemisphereLight(0xfff4e0, 0x403020, 1.1));
  const key = new THREE.SpotLight(0xfff0d0, 6000, 0, .6, .5, 1.6); key.position.set(10, 60, 30); key.target.position.set(0, 8, -18); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); s.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xbcd0ff, 1); fill.position.set(-40, 50, 60); s.add(fill);
  s.background = new THREE.Color(0x101828);
  hallWorld = { scene: s, stamp, mark, flags };
  return hallWorld;
}

// ---------- cámaras ----------
const cam = new THREE.PerspectiveCamera(50, W / H, .5, 8000);
function look(c, p, t, fov = 50, roll = 0) { c.fov = fov; c.updateProjectionMatrix(); c.position.copy(p); c.up.set(Math.sin(roll), Math.cos(roll), 0); c.lookAt(t); }
function project(v, c = cam) { const p = v.clone().project(c); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, z: p.z }; }
const pathLerp = (a, b, k) => a.clone().lerp(b, k);

// ---------- textos / 2D ----------
const FONT = 'Montserrat';
function strokeText(txt, x, y, size, fill = '#fff', strokeW = null, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.lineWidth = strokeW ?? size * .18; ctx.strokeStyle = '#000'; ctx.strokeText(txt, x, y); ctx.fillStyle = fill; ctx.fillText(txt, x, y);
}
function fitSize(txt, size, maxW, weight = 900) { ctx.font = `${weight} ${size}px ${FONT}`; const w = ctx.measureText(txt).width; return w > maxW ? size * maxW / w : size; }
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// Etiqueta chica con flecha al punto (px,py) de pantalla.
function chip(text, px, py, lt, opts = {}) {
  const a = easeOut(lt / .25); if (a <= 0) return;
  const size = opts.size || 38; ctx.font = `800 ${size}px ${FONT}`; const tw = ctx.measureText(text).width;
  const bw = tw + 40, bh = size + 26;
  let bx = opts.x ?? clamp(px - bw / 2, 30, W - bw - 30), by = opts.y ?? py - (opts.dy ?? 190);
  ctx.save(); ctx.globalAlpha = a;
  if (opts.arrow !== false) { // flecha
    const sx = clamp(px, bx + 20, bx + bw - 20), sy = by < py ? by + bh : by;
    const ex = px, ey = py + (by < py ? -14 : 14), ang = Math.atan2(ey - sy, ex - sx), len = Math.hypot(ex - sx, ey - sy) * a;
    const tx = sx + Math.cos(ang) * len, ty = sy + Math.sin(ang) * len;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#ffe500'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
    const hd = (col, lw) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(tx + Math.cos(ang) * 6, ty + Math.sin(ang) * 6); ctx.lineTo(tx - Math.cos(ang - .5) * (24 + lw), ty - Math.sin(ang - .5) * (24 + lw)); ctx.lineTo(tx - Math.cos(ang + .5) * (24 + lw), ty - Math.sin(ang + .5) * (24 + lw)); ctx.closePath(); ctx.fill(); };
    hd('#000', 6); hd('#ffe500', 0);
    ctx.fillStyle = '#ffe500'; ctx.beginPath(); ctx.arc(px, py, 7 + 3 * Math.sin(lt * 8), 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.stroke();
  }
  const sc = .7 + .3 * a; ctx.translate(bx + bw / 2, by + bh / 2); ctx.scale(sc, sc);
  roundRect(-bw / 2, -bh / 2, bw, bh, 14); ctx.fillStyle = 'rgba(12,14,20,.82)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe500'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 3);
  ctx.restore();
}
function banner(text, lt, y = 1330, col = '#e3262f') {
  const a = easeOut(lt / .3); if (a <= 0) return;
  ctx.save(); const size = 46; ctx.font = `900 ${size}px ${FONT}`; const tw = ctx.measureText(text).width; const bw = (tw + 60) * a, bh = 80;
  ctx.translate(W / 2, y); ctx.beginPath(); ctx.rect(-bw / 2, -bh / 2, bw, bh); ctx.clip();
  ctx.fillStyle = col; ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.fillStyle = '#ffe500'; ctx.fillRect(-bw / 2, bh / 2 - 8, bw, 8);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2); ctx.restore();
}
function bigNumber(text, lt, dur = 1, opts = {}) {
  if (lt < 0 || lt > dur) return;
  const punch = 1 + .55 * Math.exp(-lt * 14) - .04 * Math.sin(lt * 3);
  const fade = lt > dur - .1 ? (dur - lt) / .1 : 1;
  const size = fitSize(text, opts.size || 330, 980);
  ctx.save(); ctx.globalAlpha = fade; ctx.translate(W / 2, opts.y || 900); ctx.scale(punch, punch); ctx.rotate(-.035);
  ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 40;
  strokeText(text, 0, size * .35, size, opts.fill || '#ffe500', size * .16);
  ctx.shadowBlur = 0; strokeText(text, 0, size * .35, size, opts.fill || '#ffe500', 0);
  if (opts.cross != null && lt > opts.cross) { // X roja
    const k = clamp((lt - opts.cross) / .25); ctx.font = `900 ${size}px ${FONT}`; const w = ctx.measureText(text).width * .55;
    ctx.lineCap = 'round'; for (const [lw, col] of [[56, '#000'], [38, '#ff1d25']]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-w, -size * .45); ctx.lineTo(-w + 2 * w * Math.min(1, k * 2), -size * .45 + size * .95 * Math.min(1, k * 2)); if (k > .5) { const k2 = (k - .5) * 2; ctx.moveTo(w, -size * .45); ctx.lineTo(w - 2 * w * k2, -size * .45 + size * .95 * k2); } ctx.stroke(); }
  }
  ctx.restore();
}
function topTitle(lines, lt, size = 112, y0 = 250) {
  const a = easeOut(lt / .2);
  ctx.save(); ctx.globalAlpha = clamp(a * 1.5); const sc = lt < 0 ? 1 : 1 + .25 * Math.exp(-lt * 10);
  lines.forEach((l, i) => { const sz = fitSize(l, size, 1000); ctx.save(); ctx.translate(W / 2, y0 + i * size * 1.08); ctx.scale(sc, sc); strokeText(l, 0, 0, sz, i === lines.length - 1 && lines.color ? lines.color : '#fff', sz * .2); ctx.restore(); });
  ctx.restore();
}
function vignette(strength = .55) { const g = ctx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${strength})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function fireGlow(p, rad, a) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad); g.addColorStop(0, `rgba(255,150,40,${.55 * a})`); g.addColorStop(.4, `rgba(255,80,10,${.25 * a})`); g.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }

// ---------- subtítulos ----------
let words = [], lines = [];
function buildLines() {
  let cur = [];
  const push = () => { if (cur.length) lines.push(cur); cur = []; };
  for (const w of words) {
    const len = cur.map(x => x.text).join(' ').length;
    if (cur.length && (len + w.text.length + 1 > 20)) push();
    cur.push(w);
    if (/[.,:?…!]$/.test(w.text) && cur.map(x => x.text).join(' ').length > 6) push();
  }
  push();
  lines.forEach((l, i) => { l.start = l[0].start; l.end = i + 1 < lines.length ? Math.min(lines[i + 1][0].start, l[l.length - 1].end + .8) : l[l.length - 1].end + .6; });
}
function subtitles(t) {
  const l = lines.find(l => t >= l.start && t < l.end); if (!l) return;
  const size = 74, y = 1590; ctx.font = `900 ${size}px ${FONT}`;
  const parts = l.map(w => w.text.toUpperCase()); const sp = ctx.measureText(' ').width * 1.6;
  const ws = parts.map(p => ctx.measureText(p).width); let total = ws.reduce((a, b) => a + b, 0) + sp * (parts.length - 1);
  const k = total > 1000 ? 1000 / total : 1; const pop = 1 + .08 * Math.exp(-(t - l.start) * 12);
  ctx.save(); ctx.translate(W / 2, y); ctx.scale(k * pop, k * pop);
  let x = -total / 2;
  l.forEach((w, i) => {
    const active = t >= w.start && (t < (l[i + 1]?.start ?? l.end));
    const s = active ? 1.08 : 1;
    ctx.save(); ctx.translate(x + ws[i] / 2, 0); ctx.scale(s, s);
    strokeText(parts[i], 0, 0, size, active ? '#ffe500' : '#fff', 16);
    ctx.restore(); x += ws[i] + sp;
  });
  ctx.restore();
}

// ---------- mini‑mapa (3/4 del país es desierto) ----------
function miniMap(lt, fillK) {
  const tk = TKM(); const bx = 640, by = 170, bw = 380, bh = 250;
  const a = easeOut(lt / .3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  roundRect(bx - 16, by - 16, bw + 32, bh + 32, 18); ctx.fillStyle = 'rgba(10,14,22,.78)'; ctx.fill(); ctx.strokeStyle = '#ffe500'; ctx.lineWidth = 3; ctx.stroke();
  const P = ([lon, lat]) => [bx + (lon - 52.4) / 14.3 * bw, by + (42.85 - lat) / 7.75 * bh];
  ctx.beginPath(); tk.forEach((p, i) => { const [x, y] = P(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
  ctx.fillStyle = '#3f9a48'; ctx.fill(); ctx.save(); ctx.clip();
  // la arena entra desde el norte y cubre ~3/4
  ctx.fillStyle = '#d9a95a'; ctx.beginPath(); ctx.moveTo(bx - 10, by - 10); ctx.lineTo(bx + bw + 10, by - 10);
  const yb = by + bh * .86 * fillK; for (let i = 10; i >= 0; i--) { const xx = bx + bw * i / 10; ctx.lineTo(xx, yb - 26 * Math.sin(i * .9) * fillK - (i > 5 ? 30 : 0) * fillK); } ctx.closePath(); ctx.fill();
  ctx.restore(); ctx.strokeStyle = '#5bff7e'; ctx.lineWidth = 4; ctx.stroke();
  if (fillK > .3) { ctx.globalAlpha = a * clamp((fillK - .3) * 2); strokeText('3/4 DESIERTO', bx + bw / 2, by + bh + 64, 40, '#ffe500', 9); }
  ctx.restore();
}

// ---------- plano / escenas ----------
const T = { // tiempos de la voz
  s2: 2.32, s3: 3.68, s4: 7.28, s5: 9.52, s5b: 12.08, s6: 15.04, s7: 17.36, s7b: 21.04, s8: 24.80, s9: 28.08, s10: 29.92, s11: 34.48, s12: 36.80, s13: 39.44, s14: 40.64, s15: 42.80, s16: 46.56, s17: 49.60, s18: 53.44, s19: 54.80, s20: 57.62, end: 62.0,
};
const NUMS = [['543', 19.68, 1], ['4.500.000 m²', 22.72, 1.05], ['1995', 30.08, 1], ['260 km', 40.88, 1], ['70 m', 43.36, 1], ['1971', 48.24, 1.36, { cross: .9 }], ['1988', 52.16, 1.05], ['1/3', 56.40, 1]];

let fireOverride = null;
function crater(mood, level, t) { const w = getCrater(); w.mood(mood, level); w.fire.update(t, level); w.wells.visible = false; w.cal.visible = false; return w; }

const SCENES = [
  { a: 0, b: T.s2, draw(lt, t) { // PORTADA: cráter de noche, cámara en picada
      const w = crater('night', 1.15, t); const k = easeIn(lt / 2.32);
      look(cam, V(lerp(10, 4, k), lerp(78, 64, k), lerp(160, 78, k)), V(0, lerp(-4, -14, k), 0), 52, .05 * Math.sin(t));
      render(w.scene);
      fireGlow(project(V(0, -8, 0)), 620, 1);
      vignette(.5);
      topTitle(['¿LA PUERTA', 'DEL INFIERNO?'], lt + 1, 128, 250);
    } },
  { a: T.s2, b: T.s3, draw(lt, t) { // se está apagando (las llamas bajan y vuelven)
      const dip = 1.1 - .85 * Math.sin(clamp(lt / 1.25) * Math.PI);
      const w = crater('night', dip, t); const k = lt / 1.36;
      look(cam, V(lerp(6, -14, k), lerp(78, 58, k), lerp(46, 40, k)), V(0, -14, 0), 54, -.04);
      render(w.scene); fireGlow(project(V(0, -8, 0)), 560, dip); vignette(.5);
      chip('DARVAZA', ...xy(project(V(-20, -6, 6))), lt - .15, { dy: 260 });
    } },
  { a: T.s3, b: T.s4, draw(lt, t) { // mapa: zoom desde Asia Central
      const m = getMap(); m.mood('day'); m.hideAll(); const k = easeInOut(lt / 3.6);
      const tgt = geoV(59, 39.2); const p = V(lerp(-20, 5, k), lerp(420, 120, k), lerp(380, 120, k));
      look(cam, p, tgt.clone().add(V(0, 0, lerp(-30, 0, k))), 50);
      m.outline.material.color.setHSL(.36, 1, .55 + .15 * Math.sin(t * 6)); m.outlineGlow.material.opacity = .25 + .25 * smooth(.2, .6, k);
      render(m.scene);
      if (lt < .9) chip('ASIA CENTRAL', ...xy(project(geoV(66, 44))), lt - .1, { arrow: false, dy: 0 });
      chip('TURKMENISTÁN', ...xy(project(geoV(59.4, 39.4))), lt - 1.1, { dy: 330, size: 44 });
      vignette(.45);
    } },
  { a: T.s4, b: T.s5, draw(lt, t) { // el mapa gira, "?" sobre el norte
      const m = getMap(); m.mood('day'); m.hideAll(); const ang = -.35 + lt * .22;
      const c = geoV(58.6, 39.6);
      look(cam, c.clone().add(V(Math.sin(ang) * 130, 95 - lt * 6, Math.cos(ang) * 130)), c, 48, .03);
      render(m.scene);
      const q = project(geoV(58.44, 40.25, 6)); const pul = 1 + .18 * Math.sin(lt * 9);
      ctx.save(); ctx.translate(q.x, q.y - 120); ctx.scale(pul, pul); ctx.shadowColor = '#ff6a00'; ctx.shadowBlur = 50; strokeText('?', 0, 80, 300, '#ffe500', 40); ctx.restore();
      chip('EL FINAL DA VUELTA TODO', 0, 0, lt - .3, { arrow: false, x: 210, y: 1250 });
      vignette(.45);
    } },
  { a: T.s5, b: T.s5b, draw(lt, t) { // desierto de Karakum: vuelo bajo
      const w = getDesert(); w.update(t); const z = -lt * 55;
      look(cam, V(10 + Math.sin(lt * .8) * 8, 14 + desertH(10, z) * .5, z + 60), V(0, 2, z - 60), 58, Math.sin(lt * .9) * .06);
      render(w.scene); vignette(.4);
      miniMap(lt - .2, easeOut(clamp((t - 9.76) / 1.6)));
    } },
  { a: T.s5b, b: T.s6, draw(lt, t) { // arena negra hasta donde alcanza la vista
      const w = getDesert(); w.update(t); const x = lt * 40;
      look(cam, V(x - 60, 26 + lt * 4, 160), V(x + 30, 4, -120), 52, -.03);
      render(w.scene); vignette(.4);
      chip('DESIERTO DE KARAKUM', ...xy(project(V(x + 40, desertH(x + 40, -30), -30))), lt - .35, { dy: 330 });
    } },
  { a: T.s6, b: T.s7, draw(lt, t) { // ciudad blanca, cámara orbitando
      const w = getCity(); w.mood('day'); cityAnim(w, t); const a = .9 + lt * .25;
      look(cam, V(Math.sin(a) * 520, 260 - lt * 20, Math.cos(a) * 520), V(0, 20, 0), 46);
      render(w.scene); vignette(.35);
      chip('ASJABAD', ...xy(project(V(0, 110, 0))), lt - .4, { dy: 300, size: 46 });
    } },
  { a: T.s7, b: T.s7b, draw(lt, t) { // recorrido por la avenida de mármol
      const w = getCity(); w.mood('day'); cityAnim(w, t); const x = 200 - lt * 38;
      look(cam, V(x, 9 + lt * 1.5, 4), V(x - 120, 30, -10), 60, .04 * Math.sin(lt));
      render(w.scene); vignette(.3);
      banner('RÉCORD GUINNESS 2013', t - 18.4, 1360);
    } },
  { a: T.s7b, b: T.s8, draw(lt, t) { // entre edificios, banderas
      const w = getCity(); w.mood('day'); cityAnim(w, t); const z = -120 + lt * 26;
      look(cam, V(-34 - lt * 4, 5 + lt * 7, z), V(30, 45, z + 70), 62, -.05);
      render(w.scene); vignette(.3);
      banner('RÉCORD GUINNESS 2013', 1, 1360);
    } },
  { a: T.s8, b: T.s9, draw(lt, t) { // vista aérea alejándose: ciudad rodeada de desierto
      const w = getCity(); w.mood('day'); cityAnim(w, t); const k = easeOut(lt / 3.3);
      look(cam, V(lerp(60, 140, k), lerp(330, 1050, k), lerp(240, 700, k)), V(0, 0, -40), 50);
      render(w.scene); vignette(.35);
    } },
  { a: T.s9, b: T.s10, draw(lt, t) { // de vuelta al mapa, pulso de luz
      const m = getMap(); m.mood('dusk'); m.hideAll(); const k = easeInOut(lt / 1.84);
      const c = geoV(59.3, 39.2); look(cam, c.clone().add(V(lerp(-150, -60, k), lerp(150, 80, k), lerp(40, 70, k))), c, 50, -.04);
      m.ring.visible = true; const rp = (lt * 1.2) % 1; m.ring.position.copy(c).add(V(0, 1, 0)); m.ring.scale.setScalar(2 + rp * 45); m.ring.material.opacity = 1 - rp;
      render(m.scene); fireGlow(project(c), 300, .5 + .3 * Math.sin(lt * 8)); vignette(.55);
    } },
  { a: T.s10, b: T.s11, draw(lt, t) { // ONU: sala, banderas, sello
      const w = getHall(); w.flags.forEach((f, i) => f.userData.wave(t, i)); const k = easeInOut(lt / 4.5);
      look(cam, V(lerp(-40, 14, k), lerp(55, 24, k), lerp(95, 16, k)), V(0, lerp(14, 8, k), -18), 50);
      const sk = 1.45, drop = lt < sk ? 1 - easeIn(lt / sk) : lt < sk + .35 ? 0 : easeOut((lt - sk - .35) / .7);
      w.stamp.position.set(0, 8.7 + drop * 22, -18); w.mark.visible = lt > sk;
      render(w.scene);
      if (lt > sk && lt < sk + .25) { ctx.fillStyle = `rgba(255,255,255,${.35 * (1 - (lt - sk) / .25)})`; ctx.fillRect(0, 0, W, H); }
      vignette(.4); banner('NEUTRALIDAD PERMANENTE', lt - 2.2, 1360, '#1f5fd1');
    } },
  { a: T.s11, b: T.s12, draw(lt, t) { // tanques y aviones se alejan; escudo
      const m = getMap(); m.mood('day'); m.hideAll(); m.army.visible = true; m.wall.visible = true;
      for (const u of m.units) { const d = 6 + lt * (u.kind === 'p' ? 26 : 11); const x = u.x + u.dir.x * d, z = u.z + u.dir.z * d; u.o.position.set(x, (u.kind === 'p' ? 16 : Math.max(mapH(x, z), 0)), z); u.o.rotation.y = Math.atan2(-u.dir.z, u.dir.x); }
      m.wall.scale.y = easeOut(lt / .8); m.wall.material.opacity = .45 + .25 * Math.sin(lt * 7);
      const c = geoV(59.2, 39.0); look(cam, c.clone().add(V(-10 + lt * 8, 105 - lt * 8, 115 - lt * 10)), c, 50);
      m.outline.material.color.set(0x8dffaa); render(m.scene); vignette(.45);
    } },
  { a: T.s12, b: T.s13, draw(lt, t) { // bandera grande al atardecer, palomas
      const w = getCity(); w.mood('sunset'); cityAnim(w, t);
      look(cam, V(-60 + lt * 6, 80 + lt * 3, 420 - lt * 8), V(18, 96, 300), 50, .03);
      for (const d of w.doves) { const k = (lt + d.ph * .1); d.g.position.set(-70 + k * 40 + d.o.x * .4, 110 + d.o.y + Math.sin(k * 2 + d.ph) * 3, 330 + d.o.z * .3); d.g.rotation.y = -.25; const fl = Math.sin(t * 14 + d.ph) * .9; d.wl.rotation.x = fl; d.wr.rotation.x = -fl; }
      render(w.scene); vignette(.4);
      chip('NUNCA PELEAR', ...xy(project(V(30, 110, 300))), lt - .5, { dy: -330 });
    } },
  { a: T.s13, b: T.s14, draw(lt, t) { // corte a negro, luz de fuego desde abajo
      const w = crater('night', 1.1, t); const k = easeOut(lt / 1.2);
      look(cam, V(-260, lerp(300, 190, k), 260), V(-40, lerp(140, 30, k), 40), 50);
      render(w.scene);
      ctx.fillStyle = `rgba(0,0,0,${lerp(1, .35, k)})`; ctx.fillRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, H, 0, H * .35); g.addColorStop(0, `rgba(255,110,20,${.75 * k})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    } },
  { a: T.s14, b: T.s15, draw(lt, t) { // mapa nocturno: línea Asjabad → cráter, 260 km
      const m = getMap(); m.mood('night'); m.hideAll(); [m.line, m.lineGlow, m.head, m.cityGlow, m.fireDot].forEach(o => o.visible = true);
      const k = easeInOut(clamp(lt / 1.4)); const n = m.lineG.index.count; m.line.geometry.setDrawRange(0, Math.floor(n * k / 6) * 6); m.lineGlow.geometry.setDrawRange(0, Math.floor(m.lineGlow.geometry.index.count * k / 6) * 6);
      m.head.position.copy(m.arc.getPoint(k)); m.head.scale.setScalar(1 + .3 * Math.sin(t * 20)); m.fireDot.scale.setScalar(1 + .4 * Math.sin(t * 13));
      const mid = m.ASH.clone().lerp(m.DAR, .5); look(cam, mid.clone().add(V(40 - lt * 8, 95, 60 - lt * 4)), mid, 50, .02);
      render(m.scene); fireGlow(project(m.DAR), 200, 1); fireGlow(project(m.ASH), 120, .5); vignette(.5);
      chip('ASJABAD', ...xy(project(m.ASH)), lt - .1, { dy: -170 }); chip('DARVAZA', ...xy(project(m.DAR)), lt - 1.2, { dy: 170 });
    } },
  { a: T.s15, b: T.s16, draw(lt, t) { // cráter de cerca, ángulo bajo, 70 m
      const w = crater('night', 1.2, t); const a = 2.6 + lt * .09;
      look(cam, V(Math.sin(a) * 68, 16 + lt * 1.5, Math.cos(a) * 68), V(0, -10, 0), 62);
      render(w.scene, true); fireGlow(project(V(0, -10, 0)), 700, 1); vignette(.5);
      if (t >= 43.36) { const L = project(V(-CR * Math.cos(a), 3, CR * Math.sin(a))), R = project(V(CR * Math.cos(a), 3, -CR * Math.sin(a))); measure(L, R, t - 43.36); }
      banner('LA PUERTA DEL INFIERNO', t - 45.3, 1360);
    } },
  { a: T.s16, b: T.s17, draw(lt, t) { // foto vieja sepia: calendario
      const w = getCrater(); w.mood('sepia', .9); w.fire.update(t, .9); w.wells.visible = false; w.cal.visible = true;
      const flips = w.pages.length - 1, kk = clamp((t - 46.7) / (48.24 - 46.7));
      w.pages.forEach((p, i) => { const pk = clamp(kk * flips - i); p.rotation.x = i < flips ? -easeInOut(pk) * Math.PI * .97 : 0; p.visible = pk < 1 || i === flips; });
      look(cam, V(30 - lt * 4, 46 + lt, 118 - lt * 6), V(0, 26, -10), 50, -.02);
      render(w.scene, false, 'sepia(.85) contrast(1.15) brightness(.95)');
      oldPhoto(t);
    } },
  { a: T.s17, b: T.s18, draw(lt, t) { // satélite escanea; línea de tiempo sin fuego → con fuego
      const m = getMap(); m.mood('dusk'); m.hideAll(); m.satG.visible = m.beam.visible = m.scanRing.visible = true;
      const D = m.DAR; const sp = D.clone().add(V(-14 + lt * 7, 34, 10 - lt * 2));
      m.satG.position.copy(sp); m.satG.rotation.set(.25, lt * .3, .15 + Math.sin(lt) * .05);
      m.beam.position.copy(sp); const h = sp.y - D.y; m.beam.scale.set(4.5, h, 4.5); m.beam.lookAt(D); m.beam.rotateX(Math.PI / 2); m.beam.rotateX(Math.PI);
      m.beam.quaternion.setFromUnitVectors(V(0, -1, 0), D.clone().sub(sp).normalize()); m.beam.scale.set(5, D.distanceTo(sp), 5);
      const rp = (lt * 1.5) % 1; m.scanRing.position.copy(D).add(V(0, .5, 0)); m.scanRing.scale.setScalar(1 + rp * 9); m.scanRing.material.opacity = 1 - rp;
      look(cam, sp.clone().add(V(26 - lt * 3, 4, 44)), D.clone().lerp(sp, .4), 50, .04);
      render(m.scene); fireGlow(project(D), 90, .6); vignette(.45);
      timeline(lt, t);
    } },
  { a: T.s18, b: T.s19, draw(lt, t) { // y ahora se está apagando: llamas bajan
      const lvl = lerp(1.1, .3, easeInOut(lt / 1.3)); const w = crater('night', lvl, t); const a = -1.0 - lt * .12;
      look(cam, V(Math.sin(a) * 95, 45 - lt * 4, Math.cos(a) * 95), V(0, -12, 0), 52);
      render(w.scene); fireGlow(project(V(0, -10, 0)), 600, lvl); vignette(.55);
    } },
  { a: T.s19, b: T.s20, draw(lt, t) { // hoy: llamas chicas, pozos y tuberías
      const w = crater('day', .42, t); w.wells.visible = true; const a = .5 + lt * .1;
      look(cam, V(Math.sin(a) * 120, 70 - lt * 4, Math.cos(a) * 120), V(10, -8, 0), 52);
      render(w.scene); vignette(.3);
      chip('CAPTURAN EL GAS', ...xy(project(w.wellPts[3])), lt - .5, { dy: 260 });
    } },
  { a: T.s20, b: T.end, draw(lt, t) { // amanecer desde lejos, cámara alejándose
      const w = crater('dawn', .45, t); const k = lt / 4.38;
      look(cam, V(-80 - k * 70, 30 + k * 18, 105 + k * 95), V(0, -2, 0), 48);
      render(w.scene); fireGlow(project(V(0, -6, 0)), 260, .5); vignette(.45);
      topTitle(['¿IRÍAS ANTES DE', 'QUE SE APAGUE?'], lt, 104, 260);
      if (lt > 1.6) { const a = clamp((lt - 1.6) / .3); ctx.save(); ctx.globalAlpha = a; const y = 520 + 12 * Math.sin(lt * 5); strokeText('COMENTA ↓', W / 2, y, 64, '#ffe500', 12); ctx.restore(); }
    } },
];
const xy = p => [p.x, p.y];

function measure(L, R, lt) {
  const k = easeOut(lt / .35); const mx = lerp(L.x, R.x, .5), my = lerp(L.y, R.y, .5);
  const ax = lerp(mx, L.x, k), ay = lerp(my, L.y, k), bx = lerp(mx, R.x, k), by = lerp(my, R.y, k);
  ctx.save(); ctx.lineCap = 'round';
  for (const [lw, col] of [[14, '#000'], [6, '#ffe500']]) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    const ang = Math.atan2(by - ay, bx - ax);
    for (const [px, py, s] of [[ax, ay, -1], [bx, by, 1]]) { ctx.beginPath(); ctx.moveTo(px + Math.cos(ang) * s * 8, py + Math.sin(ang) * s * 8); ctx.lineTo(px - Math.cos(ang - .5 * s) * s * (30 + lw), py - Math.sin(ang - .5 * s) * s * (30 + lw)); ctx.lineTo(px - Math.cos(ang + .5 * s) * s * (30 + lw), py - Math.sin(ang + .5 * s) * s * (30 + lw)); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
}
function oldPhoto(t) {
  const r = rng(Math.floor(t * 30));
  ctx.save(); ctx.globalAlpha = .1; for (let i = 0; i < 1400; i++) { ctx.fillStyle = r() < .5 ? '#000' : '#fff'; ctx.fillRect(r() * W, r() * H, 2, 2); } ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(40,25,10,.35)'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const x = r() * W; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (r() - .5) * 30, H); ctx.stroke(); } ctx.restore();
  vignette(.75);
  ctx.save(); ctx.strokeStyle = '#efe2c4'; ctx.lineWidth = 34; ctx.strokeRect(17, 17, W - 34, H - 34); ctx.restore();
}
// miniaturas satelitales (render con scissor del mundo del cráter visto desde arriba)
const thumbs = { tw: 360, th: 360 };
function timeline(lt, t) {
  const w = getCrater(); const top = new THREE.PerspectiveCamera(40, 1, 1, 3000); top.position.set(0, 210, 30); top.lookAt(0, -10, 0);
  const items = [{ x: 90, lvl: 0, lab: 'ANTES', at: .45 }, { x: W - 90 - thumbs.tw, lvl: 1.1, lab: 'FUEGO', at: 1.65 }];
  ctx.save(); const a = easeOut((lt - .3) / .3);
  if (a > 0) { ctx.globalAlpha = a; ctx.strokeStyle = '#ffe500'; ctx.lineWidth = 6; const y = 240 + thumbs.th / 2; ctx.beginPath(); ctx.moveTo(90 + thumbs.tw + 10, y); ctx.lineTo(90 + thumbs.tw + 10 + (W - 2 * 90 - 2 * thumbs.tw - 20) * clamp((lt - 1.2) / .4), y); ctx.stroke(); }
  ctx.restore();
  for (const it of items) {
    if (lt < it.at) continue; const k = easeOut((lt - it.at) / .25);
    w.mood('day', it.lvl); w.fire.update(t, it.lvl); w.wells.visible = false; w.cal.visible = false;
    renderer.setScissorTest(true); renderer.setScissor(0, 0, thumbs.tw, thumbs.th); renderer.setViewport(0, 0, thumbs.tw, thumbs.th);
    top.aspect = 1; top.updateProjectionMatrix(); renderer.render(w.scene, top);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = k; const x = it.x, y = 240 + (1 - k) * 40;
    ctx.fillStyle = '#000'; ctx.fillRect(x - 8, y - 8, thumbs.tw + 16, thumbs.th + 16);
    ctx.filter = 'saturate(.8) contrast(1.1)'; ctx.drawImage(glc, 0, H - thumbs.th, thumbs.tw, thumbs.th, x, y, thumbs.tw, thumbs.th); ctx.filter = 'none';
    ctx.strokeStyle = '#5bff7e'; ctx.lineWidth = 2; for (let g = 1; g < 4; g++) { ctx.beginPath(); ctx.moveTo(x + g * thumbs.tw / 4, y); ctx.lineTo(x + g * thumbs.tw / 4, y + thumbs.th); ctx.moveTo(x, y + g * thumbs.th / 4); ctx.lineTo(x + thumbs.tw, y + g * thumbs.th / 4); ctx.globalAlpha = k * .35; ctx.stroke(); }
    ctx.globalAlpha = k; ctx.strokeStyle = '#ffe500'; ctx.lineWidth = 6; ctx.strokeRect(x, y, thumbs.tw, thumbs.th);
    strokeText(it.lab, x + thumbs.tw / 2, y + thumbs.th + 70, 48, it.lvl ? '#ff8a2a' : '#fff', 10);
    ctx.restore();
  }
}

// ---------- desierto ----------
let desertWorld;
const desertH = (x, z) => 9 * fbm(x * .006, z * .006) + 10 * Math.abs(Math.sin(x * .018 + z * .006 + 3 * fbm(x * .004, z * .004))) + 2 * fbm(x * .03, z * .03);
function getDesert() {
  if (desertWorld) return desertWorld;
  const s = new THREE.Scene(), r = rng(13);
  const g = terrain({ w: 2400, d: 2400, sx: 230, sz: 230, cz: -500, height: desertH, jitter: .35, seed: 3, color: (x, y, z, c, rr) => { jitterColor(c, y > 12 ? 0x9a7650 : y > 6 ? 0x6e5238 : 0x4a3828, rr, .12); } });
  s.add(g);
  const shrubs = [], dry = std(0x6b5a2e);
  for (let i = 0; i < 520; i++) { const x = (r() - .5) * 700, z = 200 - r() * 1300; const gg = new THREE.IcosahedronGeometry(2 + r() * 3, 0); gg.scale(1, .6, 1); gg.translate(x, desertH(x, z) + .6, z); shrubs.push(gg); }
  const sh = new THREE.Mesh(mergeGeometries(shrubs), dry); sh.castShadow = true; s.add(sh);
  // arena al viento
  const N = 500, sand = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.25), new THREE.MeshBasicMaterial({ color: 0xd8b888, transparent: true, opacity: .8 }), N); sand.frustumCulled = false; s.add(sand);
  const sp = []; for (let i = 0; i < N; i++) sp.push([r() * 300 - 150, r() * 10, r() * 300, r()]);
  s.add(new THREE.HemisphereLight(0xffe2b8, 0x3a2a1a, .9));
  const sun = new THREE.DirectionalLight(0xffd29a, 3.4); sun.position.set(-300, 90, -200); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -250, right: 250, top: 250, bottom: -250, near: 10, far: 1200 }); s.add(sun, sun.target);
  s.add(skyDome([[-.2, 0xb08860], [.0, 0xf0c890], [.12, 0xe8b07a], [.4, 0x7aa0cc], [1, 0x3a6aa8]]));
  s.fog = new THREE.FogExp2(0xe0b888, .0011);
  const dm = new THREE.Object3D();
  desertWorld = { scene: s, sun, update(t) {
    const camP = cam.position; sun.target.position.set(camP.x, 0, camP.z - 80); sun.position.set(camP.x - 300, 90, camP.z - 280);
    for (let i = 0; i < N; i++) { const [x0, y0, z0, ph] = sp[i]; const x = camP.x + ((x0 + t * 60 + ph * 40) % 300 + 300) % 300 - 150; const z = camP.z - z0; dm.position.set(x, desertH(x, z) + y0 * .4 + Math.sin(t * 3 + i) * .5, z); dm.rotation.set(t * 4 + i, t * 3, 0); dm.scale.setScalar(1); dm.updateMatrix(); sand.setMatrixAt(i, dm.matrix); }
    sand.instanceMatrix.needsUpdate = true;
  } };
  return desertWorld;
}
function cityAnim(w, t) { w.flags.forEach((f, i) => f.userData.wave(t, i * .7)); w.bigFlag.userData.wave(t * .8, 0, .1); w.clouds.children.forEach((c, i) => { c.position.x += 0; c.userData.x0 ??= c.position.x; c.position.x = c.userData.x0 + t * 9; }); }

// ---------- render ----------
let shimmer = false, cssFilter = 'none';
function render(scene, heat = false, filter = 'none') {
  renderer.setViewport(0, 0, W, H); renderer.render(scene, cam); shimmer = heat; cssFilter = filter;
  blit();
}
let curScene = null, curLt = 0, curT = 0;
function blit() {
  ctx.save(); ctx.filter = cssFilter;
  const punch = 1 + .07 * Math.exp(-curLt * 16); // golpe de zoom en cada corte
  ctx.translate(W / 2, H / 2); ctx.scale(punch, punch); ctx.translate(-W / 2, -H / 2);
  if (shimmer) { for (let y = 0; y < H; y += 8) { const off = Math.sin(y * .045 + curT * 14) * 3.2 * smooth(300, 1100, y); ctx.drawImage(glc, 0, y, W, 8, off, y, W, 8); } }
  else ctx.drawImage(glc, 0, 0);
  ctx.restore(); ctx.filter = 'none';
}

window.renderAt = function (t) {
  t = Math.min(t, T.end - 1e-4);
  const sc = SCENES.find(s => t >= s.a && t < s.b) || SCENES[SCENES.length - 1];
  const lt = t - sc.a; curLt = lt; curT = t;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  sc.draw(lt, t);
  for (const [txt, at, dur, o] of NUMS) bigNumber(txt, t - at, dur, o || {});
  subtitles(t);
  return true;
};

window.ready = (async () => {
  const f = new FontFace(FONT, 'url(/node_modules/@fontsource/montserrat/files/montserrat-latin-900-normal.woff2)', { weight: '900' });
  const f8 = new FontFace(FONT, 'url(/node_modules/@fontsource/montserrat/files/montserrat-latin-800-normal.woff2)', { weight: '800' });
  await Promise.all([f.load(), f8.load()]); document.fonts.add(f); document.fonts.add(f8);
  const [ti, si, pj, pw] = await Promise.all([loadImage('assets/earth-topology.png'), loadImage('assets/earth-blue-marble.jpg'), fetch('assets/paises.json').then(r => r.json()), fetch('../palabras.json').then(r => r.json())]);
  topo = imageData(ti); sat = imageData(si); paises = pj; words = pw; buildLines();
  getCrater(); getMap(); getCity(); getHall(); getDesert();
  return true;
})();
