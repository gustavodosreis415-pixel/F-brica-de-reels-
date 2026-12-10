// Rally na curva do bosque: geometria Sculta (models/*.glb), estilo ilustração (toon + contorno).
// window.setT(t) desenha o quadro do tempo t (s). Planos copiados do storyboard de 16 imagens.
import * as THREE from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const Q = new URLSearchParams(location.search);
const W = 1080, H = 1920;
const cv = document.getElementById('cv');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setSize(W, H, false);
const INK = [0.09, 0.07, 0.06];
const fx = new OutlineEffect(R, { defaultThickness: 0.0035, defaultColor: INK });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2c4322);
scene.fog = new THREE.Fog(0x4f6b3a, 60, 230);
scene.add(new THREE.HemisphereLight(0xfff6e0, 0x55603a, 2.0));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-40, 80, 30); scene.add(sun);
const lineMat = new LineMaterial({ color: 0x17120f, linewidth: 1.6, worldUnits: false });
lineMat.resolution.set(W, H);

// ---------- materiais ----------
const grad = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...extra });
const flat = (color, extra = {}) => toon(color, { side: THREE.DoubleSide, ...extra });
const noOutline = m => { m.userData.outlineParameters = { visible: false }; return m; };

// ---------- Sculta GLB -> geometrias em coords Sculta (Z para cima) ----------
const loadGLB = url => new Promise((res, rej) => new GLTFLoader().load(url, g => {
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
const [CAR, ENV] = await Promise.all([loadGLB('http://local/rally_curva/models/rally.glb'), loadGLB('http://local/rally_curva/models/cenario.glb')]);
const zUp = () => { const g = new THREE.Group(); g.rotation.x = -Math.PI / 2; return g; };

// ---------- pista ----------
const PTS = [[-60, -330], [-35, -270], [0, -215], [28, -160], [30, -110], [8, -66], [-16, -30], [-14, 4], [6, 32], [30, 60],
  [44, 100], [40, 150], [18, 196], [-6, 240], [-12, 290], [0, 340]];
const curve = new THREE.CatmullRomCurve3(PTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const LEN = curve.getLength();
const NS = 1400, HW = 4.6, KW = 1.0;
const samp = [];
for (let i = 0; i <= NS; i++) {
  const u = i / NS, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
  samp.push({ p, tg, n: new THREE.Vector3(-tg.z, 0, tg.x) });   // n = esquerda do sentido de marcha? (verificado no preview)
}
function ribbon(off0, off1, y, colorFn) {
  const pos = [], col = [], idx = [];
  samp.forEach((s, i) => {
    for (const o of [off0(i), off1(i)]) { pos.push(s.p.x + s.n.x * o, y, s.p.z + s.n.z * o); }
    const c = colorFn ? colorFn(i) : [1, 1, 1]; col.push(...c, ...c);
    if (i) { const a = 2 * i - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const road = new THREE.Mesh(ribbon(() => -HW, () => HW, 0.02), noOutline(flat(0x7a7d84)));
scene.add(road);
const ds = LEN / NS, KL = 2.2;   // zebra: blocos de 2,2 m
const zebra = i => (Math.floor(i * ds / KL) % 2) ? [0.96, 0.95, 0.93] : [0.83, 0.13, 0.11];
for (const sg of [1, -1]) {
  const k = new THREE.Mesh(ribbon(() => sg * HW, () => sg * (HW + KW), 0.045, zebra), noOutline(flat(0xffffff, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })));
  scene.add(k);
  // faixa de grama clara na beira
  scene.add(new THREE.Mesh(ribbon(() => sg * (HW + KW), () => sg * (HW + KW + 2.5), 0.03), noOutline(flat(0x86b947, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }))));
}
// marcas de pneu no asfalto
const skid = flat(0x63666d, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
for (const [o, a, f] of [[1.0, 0.8, 0.021], [-1.1, 0.9, 0.017], [0.2, 1.4, 0.013], [-2.2, 0.6, 0.025], [2.4, 0.7, 0.019]])
  scene.add(new THREE.Mesh(ribbon(i => o + a * Math.sin(i * f) - 0.06, i => o + a * Math.sin(i * f) + 0.06, 0.035), noOutline(skid)));
// fundo: parede de bosque pintada (troncos + copas), fora do alcance da neblina
{
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#24391e'); g.addColorStop(0.6, '#3f5a30'); g.addColorStop(1, '#5d7646');
  x.fillStyle = g; x.fillRect(0, 0, 2048, 512);
  let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 520; i++) { const px = r() * 2048, w = 2 + r() * 4; x.fillStyle = `rgba(${70 + r() * 30},${60 + r() * 20},${40},${0.35 + r() * 0.3})`; x.fillRect(px, 260 + r() * 100, w, 512); }
  for (let i = 0; i < 2600; i++) { const px = r() * 2048, py = r() * 330, rr = 10 + r() * 26; x.fillStyle = r() < 0.45 ? `rgba(120,140,50,${0.5 + r() * 0.3})` : `rgba(36,70,32,${0.6 + r() * 0.3})`; x.beginPath(); x.arc(px, py, rr, 0, 7); x.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 4; tex.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(330, 330, 150, 64, 1, true), noOutline(new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })));
  wall.position.y = 62; scene.add(wall);
}
// chão
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 1200), noOutline(toon(0x5f9a34)));
ground.rotation.x = -Math.PI / 2; scene.add(ground);

// distância de um ponto à linha central
const distRoad = (x, z) => { let m = 1e9; for (let i = 0; i <= NS; i += 4) { const p = samp[i].p, d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
// ---------- bosque ----------
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mkPart = (geo, color, outline = true) => { const m = new THREE.Mesh(geo, toon(color)); if (!outline) noOutline(m.material); return m; };
const treeMats = { pt: toon(0x6b4428), pc: toon(0x2b5626), ct: toon(0x86603a), cc: toon(0x8ea832), ab: toon(0x4d8a2c) };
function tree(kind, x, z, s, rot) {
  const g = zUp(); const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = rot; o.scale.setScalar(s); o.add(g);
  if (kind === 'p') { g.add(new THREE.Mesh(ENV.pinho_tronco, treeMats.pt)); g.add(new THREE.Mesh(ENV.pinho_copa, treeMats.pc)); }
  else if (kind === 'c') { g.add(new THREE.Mesh(ENV.clara_tronco, treeMats.ct)); g.add(new THREE.Mesh(ENV.clara_copa, treeMats.cc)); }
  else g.add(new THREE.Mesh(ENV.arbusto, treeMats.ab));
  scene.add(o); return o;
}
let nT = 0;
for (let k = 0; k < 60000 && nT < 2600; k++) {
  const x = -260 + 520 * rnd(), z = -420 + 840 * rnd(), d = distRoad(x, z);
  if (d < 10.5 || d > 210 || rnd() < d / 260) continue;
  tree(rnd() < 0.62 ? 'p' : 'c', x, z, 0.85 + 0.35 * rnd(), rnd() * 6.28); nT++;
}
for (let i = 0; i < NS; i += 9) for (const sg of [1, -1]) {
  if (rnd() < 0.45) continue;
  const s = samp[i], o = sg * (HW + KW + 3.2 + 3 * rnd());
  tree('a', s.p.x + s.n.x * o, s.p.z + s.n.z * o, 0.7 + 0.6 * rnd(), rnd() * 6.28);
}
// pilhas de pneus na saída da curva perto da câmera A
function pneus(u, off, rot) {
  const s = samp[Math.round(u * NS)], g = zUp(), o = new THREE.Group();
  o.position.set(s.p.x + s.n.x * off, 0, s.p.z + s.n.z * off); o.rotation.y = rot; o.add(g);
  g.add(new THREE.Mesh(ENV.pneus, toon(0x26262b))); scene.add(o);
}
// ---------- carro ----------
const AX = 1.30, TY = 0.75, WR = 0.31;
const ec = {};
const edges = (k, geo, a) => new LineSegments2(ec[k] ??= new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, a)), lineMat);
const car = new THREE.Group(); scene.add(car);
const body = new THREE.Group(); car.add(body);   // inclinação (rolagem/arfagem)
const croot = zUp(); body.add(croot);
const COR = { body: 0xd42a1e, asa: 0xd42a1e, glass: 0x2c3446, livery_0: 0xf2f2f0, livery_1: 0xf2f2f0, livery_2: 0xb8bcc4, livery_3: 0xf2f2f0, lights: 0xf6f2dc, lights_0: 0xf1f3f7, taillights: 0x9e1510, trim: 0x22252b };
const mkc = (n, c, a, parent = croot) => {
  const mt = toon(c); if (/_\d|_l|_pb|_tr|light|livery/.test(n)) Object.assign(mt, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const m = new THREE.Mesh(CAR[n], mt); if (a) m.add(edges(n, CAR[n], a)); parent.add(m); return m;
};
for (const k of Object.keys(CAR)) {
  if (k.startsWith('_') || k === 'tire' || k === 'rim') continue;
  const c = COR[k] ?? (k.startsWith('glass') ? COR.glass : k.startsWith('trim') ? COR.trim : k.startsWith('livery') ? 0xf2f2f0 : 0x888888);
  mkc(k, c, k === 'body' ? 28 : 35);
}
const wheels = [];
for (const [x, y] of [[AX, -TY], [AX, TY], [-AX, -TY], [-AX, TY]]) {
  const g = new THREE.Group(); g.position.set(x, y, WR); croot.add(g);
  mkc('tire', 0x24262c, 40, g); const r = mkc('rim', 0xe9eaec, 40, g); if (y > 0) r.rotation.z = Math.PI;
  wheels.push(g);
}
// sombra de contato
{
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'), gr = x.createRadialGradient(128, 64, 10, 128, 64, 128);
  gr.addColorStop(0, 'rgba(10,10,10,0.55)'); gr.addColorStop(1, 'rgba(10,10,10,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 2.6), noOutline(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.06; car.add(m);
}
// estouro no escapamento (labareda)
const flame = new THREE.Group(); croot.add(flame); flame.position.set(-2.2, -0.45, 0.33);
for (const [r, c, x] of [[0.22, 0xffd23a, -0.2], [0.14, 0xff7a1a, -0.42]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), noOutline(new THREE.MeshBasicMaterial({ color: c }))); m.position.x = x; flame.add(m); }
flame.visible = false;
// poeira/fumaça dos pneus
const puffs = [];
const puffMat = noOutline(new THREE.MeshBasicMaterial({ color: 0xd9d2c3, transparent: true, opacity: 0.5, depthWrite: false }));
for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 9, 7), puffMat.clone()); m.visible = false; scene.add(m); puffs.push(m); }

// ---------- movimento do carro ----------
const curvAt = s => { const u = THREE.MathUtils.clamp(s / LEN, 0.001, 0.999), a = curve.getTangentAt(u - 0.001), b = curve.getTangentAt(u + 0.001); return (Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z)) / (0.002 * LEN); };
function pose(s) {
  const u = THREE.MathUtils.clamp(s / LEN, 0, 1), p = curve.getPointAt(u), tg = curve.getTangentAt(u);
  let k = 0; for (let j = -3; j <= 3; j++) k += curvAt(s + j * 3) / 7;
  return { p, head: Math.atan2(-tg.z, tg.x), k };
}
export const S = window.__S = { LEN, pose, samp };

// tabela tempo -> distância (s em metros) de cada plano; ver planos abaixo
let KEYS = [[0, 0], [1, 1]];
const sAt = t => { for (let i = 1; i < KEYS.length; i++) if (t <= KEYS[i][0]) { const [t0, s0] = KEYS[i - 1], [t1, s1] = KEYS[i]; return s0 + (s1 - s0) * (t - t0) / (t1 - t0); } return KEYS.at(-1)[1]; };
function placeCar(s, t) {
  const { p, head, k } = pose(s);
  const drift = THREE.MathUtils.clamp(k * 9, -0.45, 0.45);     // traseira escorrega para fora da curva
  const off = THREE.MathUtils.clamp(-k * 60, -1.6, 1.6);        // trajetória: tangencia por dentro
  const n = new THREE.Vector3(Math.sin(head), 0, Math.cos(head));
  car.position.set(p.x + n.x * off, 0, p.z + n.z * off);
  car.rotation.y = head + drift;
  body.rotation.x = THREE.MathUtils.clamp(-k * 2.2, -0.05, 0.05) + 0.004 * Math.sin(t * 31);
  body.position.y = 0.012 * Math.sin(t * 23);
  wheels.forEach((w, i) => { w.rotation.y = s / WR; if (i < 2) w.rotation.z = THREE.MathUtils.clamp(-drift * 0.9, -0.4, 0.4); });
  return { drift, head, pos: car.position.clone() };
}
function dust(t, s0fn) {
  // puffs soltos atrás das rodas traseiras nos últimos 1,2 s; posição de cada um fixa no mundo
  puffs.forEach((m, i) => {
    const born = t - (i / puffs.length) * 1.2;
    if (born < 0) { m.visible = false; return; }
    const s = s0fn(born), { p, head, k } = pose(s), age = t - born;
    const dr = THREE.MathUtils.clamp(k * 9, -0.45, 0.45), a = head + dr, side = (i % 2 ? 1 : -1) * TY;
    const bx = -AX - 0.2, f = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), l = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const amt = Math.max(0, Math.abs(dr) - 0.12) / 0.3;
    m.visible = true;
    m.position.set(p.x + f.x * bx + l.x * side * 1.1, 0.25 + age * 0.9, p.z + f.z * bx + l.z * side * 1.1);
    m.scale.setScalar(0.35 + age * 1.6);
    m.material.opacity = Math.min(0.5, amt * 0.5) * Math.max(0, 1 - age / 1.2); m.visible = m.material.opacity > 0.01;
  });
}

// ---------- câmeras ----------
const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 900); scene.add(cam);
export const SHOTS = window.__SHOTS = []; window.__car = car; window.__cam = cam;
let blurN = 1;
window.setT = async t => {
  const sh = SHOTS.find(s => t < s.t1) ?? SHOTS.at(-1);
  KEYS = sh.keys;
  const st = placeCar(sAt(t), t);
  sh.cam(t, cam, st);
  dust(t, sAt);
  flame.visible = sh.flame ? sh.flame(t) : false;
  if (flame.visible) flame.scale.setScalar(0.8 + 0.5 * Math.sin(t * 90) ** 2);
  scene.updateMatrixWorld(true);
  if (!sh.blur) { fx.render(scene, cam); return; }
  // desfoque de movimento: média de sub-quadros
  await accum(sh, t);
};
const rt = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, depthTest: false,
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: 'uniform sampler2D a, b; uniform float k; varying vec2 v; void main(){ gl_FragColor = mix(texture2D(a, v), texture2D(b, v), k); }',
}));
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const sumRT = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }));
async function accum(sh, t) {
  const N = sh.blur, dt = 1 / 30 * 0.6;
  let acc = 0;
  for (let i = 0; i < N; i++) {
    const tt = t - dt / 2 + dt * i / (N - 1);
    const st = placeCar(sAt(tt), tt); sh.cam(tt, cam, st); scene.updateMatrixWorld(true);
    R.setRenderTarget(rt[0]); fx.render(scene, cam);
    // sum_{i} = mix(sum_{i-1}, frame, 1/(i+1))
    quad.material.uniforms.a.value = sumRT[acc].texture; quad.material.uniforms.b.value = rt[0].texture; quad.material.uniforms.k.value = 1 / (i + 1);
    R.setRenderTarget(sumRT[1 - acc]); R.render(qs, qc); acc = 1 - acc;
  }
  quad.material.uniforms.a.value = sumRT[acc].texture; quad.material.uniforms.b.value = sumRT[acc].texture; quad.material.uniforms.k.value = 0;
  R.setRenderTarget(null); R.render(qs, qc);
}
export { pneus };
const shots = await import('./planos.js?' + Date.now());
shots.setup({ SHOTS, pose, LEN, samp, pneus, NS, HW, THREE, scene });
window.__ready = true;
