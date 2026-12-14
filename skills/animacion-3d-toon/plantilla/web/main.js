// =====================================================================
// PLANTILLA DE VIDEO 3D TOON (vertical 1080x1920, 30 fps)
// La parte MOTOR no se toca. La parte CONTENIDO se reescribe para cada video.
// Regla de oro: setFrame(f) calcula TODO a partir de f. Nada depende del cuadro anterior.
// =====================================================================
import * as THREE from 'three';
import { OutlineEffect } from './outline.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawFlag } from './flags.js';

// ---------------------------------------------------------------- MOTOR: utilidades
const W = 1080, H = 1920, FPS = 30;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };   // acelera y frena
const eout = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };                                   // frena al final
const eback = t => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }; // se pasa y vuelve (rebote)
const ramp = (x, a, b) => clamp((x - a) / (b - a));                                                   // 0 antes de a, 1 después de b
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- MOTOR: renderer + look toon
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
const SS = +(new URLSearchParams(location.search).get('ss') || 1); // SS=2: dibuja a 2160x3840 (más nítido)
renderer.setPixelRatio(SS); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0036, defaultColor: [0.04, 0.05, 0.09] });
effect.autoClear = true; // OBLIGATORIO: si no, quedan restos del cuadro anterior
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1830);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 3000);
camera.setViewOffset(W, H, 0, 120, W, H); // sube el sujeto 120 px: abajo van los subtítulos

const gm = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true; // 3 escalones de luz
const mats = {};
function M(color, o = {}) { // material con caché. o: basic, vc, emissive, opacity, side, noOutline, thick, flat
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
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; }

const hemi = new THREE.HemisphereLight(0xdfefff, 0x34465f, 1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dc, 1.75); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);

// ---------------------------------------------------------------- MOTOR: bandera que flamea
const flagURL = {};
function makeFlag(code) {
  const cv = drawFlag(code); flagURL[code] = cv.toDataURL();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.8, 8), M(0xe8e8e8), 0, 0.4, 0, inner);
  mesh(new THREE.SphereGeometry(0.03, 10, 8), M(0xF4B63F), 0, 0.81, 0, inner);
  const cg = new THREE.PlaneGeometry(0.48, 0.32, 12, 6); cg.translate(0.24, 0, 0);
  const cloth = mesh(cg, new THREE.MeshToonMaterial({ map: tex, gradientMap: gm, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.4 }), 0.012, 0.62, 0, inner);
  cloth.userData.base = cg.attributes.position.array.slice();
  g.userData = { inner, cloth }; scene.add(g); return g;
}
function waveFlag(f, t) { // llamar en cada cuadro
  f.visible = true;
  const lc = f.worldToLocal(camera.position.clone()); f.userData.inner.rotation.y = Math.atan2(lc.x, lc.z) - 0.7; // 3/4 hacia cámara
  const c = f.userData.cloth, b = c.userData.base, p = c.geometry.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) { const x = b[i]; p[i + 2] = Math.sin(x * 14 - t * 7) * 0.035 * (x / 0.48); p[i + 1] = b[i + 1] - x * x * 0.08; }
  c.geometry.attributes.position.needsUpdate = true; c.geometry.computeVertexNormals();
}

// ---------------------------------------------------------------- MOTOR: muchos objetos iguales que "brotan"
function instSet(geo, mat, pts, seed = 1) { // pts: [[x,z],...] sobre el piso y=0
  const A = new THREE.InstancedMesh(geo, mat, pts.length); A.castShadow = true; A.frustumCulled = false; scene.add(A);
  const r = rng(seed); return { A, pts, rnd: pts.map(() => [r(), r(), r()]) };
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V3(), _p = V3();
function showInst(I, scale, appear, yOff = 0) { // appear 0..1: aparecen de a uno con rebote
  I.A.visible = true;
  I.pts.forEach((pt, i) => {
    const rr = I.rnd[i], k = eback(clamp(appear * 1.6 - rr[0] * 0.6)), s = scale * (0.7 + rr[1] * 0.6) * k;
    _q.setFromAxisAngle(V3(0, 1, 0), rr[2] * 6); _p.set(pt[0], yOff * s, pt[1]); _s.set(s, s, s);
    _m.compose(_p, _q, _s); I.A.setMatrixAt(i, _m);
  });
  I.A.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- MOTOR: capa HTML (gancho, subtítulos, tarjeta, etiquetas)
const capEl = document.getElementById('cap'), hookEl = document.getElementById('hook'), cardEl = document.getElementById('card'), labsEl = document.getElementById('labs');
const WORDS = window.WORDS || [], DUR = window.DUR || 7;
const NUM_FRAMES = window.NFRAMES || Math.ceil(DUR * FPS);
// bloques de subtítulos: hasta 4 palabras / 18 letras; corta en . ? ! , o pausa > 0,3 s
const cards = [];
{
  let cur = []; const flush = () => { if (cur.length) cards.push(cur); cur = []; };
  WORDS.forEach((w, i) => {
    cur.push(i); const next = WORDS[i + 1], len = cur.map(k => WORDS[k][0]).join(' ').length;
    if (/[.?!]$/.test(w[0]) || (/,$/.test(w[0]) && cur.length >= 2)) flush();
    else if (cur.length >= 4 || len > 18) flush();
    else if (next && next[1] - w[2] > 0.3) flush();
  });
  flush();
}
const cardTimes = cards.map((c, i) => [WORDS[c[0]][1] - 2 / 30, i + 1 < cards.length ? WORDS[cards[i + 1][0]][1] - 2 / 30 : DUR + 1]);
let lastCap = -2;
function captions(t, hideBefore, PRIO) { // PRIO(palabra) -> número: se resalta la de mayor prioridad del bloque
  let ci = -1; for (let i = 0; i < cards.length; i++) if (t >= cardTimes[i][0] && t < cardTimes[i][1]) ci = i;
  if (t < hideBefore) ci = -1;
  if (ci !== lastCap) {
    lastCap = ci;
    let best = -1, bp = 0; if (ci >= 0) cards[ci].forEach(k => { const p = PRIO(WORDS[k][0]); if (p > bp) { bp = p; best = k; } });
    capEl.innerHTML = ci < 0 ? '' : cards[ci].map(k => `<span class="w${k === best ? ' hl' : ''}">${WORDS[k][0].replace(/,$/, '')}</span>`).join(' ');
  }
  if (ci >= 0) { const k = (t - cardTimes[ci][0]) * 30; capEl.style.transform = `scale(${k < 3 ? lerp(0.88, 1.04, k / 3) : k < 6 ? lerp(1.04, 1, (k - 3) / 3) : 1})`; }
}
function hook(t, html, until) { // título gigante del primer segundo
  if (t >= until) { hookEl.innerHTML = ''; return; }
  const k = t * 30; hookEl.innerHTML = `<div class="l1 stroke">${html}</div>`;
  hookEl.style.transform = `scale(${k < 4 ? lerp(0.6, 1.06, k / 4) : k < 8 ? lerp(1.06, 1, (k - 4) / 4) : 1})`;
  hookEl.style.opacity = clamp((until - t) / 0.15);
}
const fmt = n => Math.round(n).toLocaleString('de-DE'); // 1.234.567
function card(spec, t) { // {rk, name, sub, flag, num, unit, t0, kt, rows:[{flag,n,v,t}]}
  if (!spec || t < spec.t0 - 0.01) { cardEl.style.display = 'none'; return; }
  cardEl.style.display = 'flex';
  const k = (t - spec.t0) * 30; cardEl.style.transform = `translateX(${k < 6 ? lerp(-40, 0, eout(k / 6)) : 0}px)`; cardEl.style.opacity = clamp(k / 4);
  let num = ''; const kt = spec.kt ?? spec.t0;
  if (spec.num && t >= kt - 0.05) num = `<div class="km">${fmt(spec.num * eout(ramp(t, kt, kt + 1.2)))} ${spec.unit || ''}</div>`; // el número cuenta en 1,2 s
  const rows = (spec.rows || []).filter(r => t >= (r.t ?? 0)).map(r => `<div class="row">${r.flag ? `<img src="${flagURL[r.flag]}">` : ''}${r.n} <b>${r.v}</b></div>`).join('');
  cardEl.innerHTML = (spec.rk ? `<div class="rk">${spec.rk}</div>` : '') +
    `<div><div class="nm">${spec.flag ? `<img src="${flagURL[spec.flag]}">` : ''}${spec.name}</div>${spec.sub ? `<div class="sub">${spec.sub}</div>` : ''}${num}${rows}</div>`;
}
const _v = V3();
function labels(list, t) { // [{text, pos:Vector3, cls, t}] -> etiquetas pegadas a puntos 3D
  let html = '';
  list.forEach(L => {
    if (t < (L.t ?? -1) || t > (L.t1 ?? 999) || !L.pos) return;
    _v.copy(L.pos).project(camera); if (_v.z > 1) return;
    const x = (_v.x * 0.5 + 0.5) * W, y = (-_v.y * 0.5 + 0.5) * H;
    if (x < -50 || x > W + 50 || y < 0 || y > H) return;
    const k = (t - (L.t ?? 0)) * 30, s = k < 4 ? lerp(0.4, 1.08, k / 4) : k < 7 ? lerp(1.08, 1, (k - 4) / 3) : 1;
    html += `<div class="lab ${L.cls || ''}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;scale:${s}">${L.text}</div>`;
  });
  labsEl.innerHTML = html;
}

// ---------------------------------------------------------------- MOTOR: cámara y tomas
// orbit: cámara que gira alrededor de un punto. yaw = vuelta horizontal, pitch = altura (grados)
function orbit(target, dist, yaw, pitch) {
  const y = yaw * D2R, p = pitch * D2R;
  return { pos: V3(target.x + dist * Math.cos(p) * Math.sin(y), target.y + dist * Math.sin(p), target.z + dist * Math.cos(p) * Math.cos(y)), look: target.clone(), up: V3(0, 1, 0) };
}
// ov(a, b): interpola dos órbitas [x,y,z,dist,yaw,pitch] con ease
const ov = (a, b) => p => { const k = ease(p); return orbit(V3(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)), lerp(a[3], b[3], k), lerp(a[4], b[4], k), lerp(a[5], b[5], k)); };
const SH = []; function shot(t0, o) { SH.push({ t0, ...o }); }

// =====================================================================
// CONTENIDO (ejemplo: una isla con una casa). Reemplazar todo esto en cada video.
// =====================================================================
const GOLD = 0xF4B63F;
const PRIO = w => /\d/.test(w) ? 3 : ['grande', 'casa', 'isla'].includes(w.toLowerCase().replace(/[.,?¿!¡]/g, '')) ? 2 : 0;

// escenario
mesh(new THREE.CylinderGeometry(40, 40, 0.2, 64), M(0x2f6fb8), 0, -0.15, 0).castShadow = false;           // mar
const island = mesh(new THREE.CylinderGeometry(5, 5.6, 0.6, 9), M(0x9ccf6a, { flat: true }), 0, 0, 0);      // isla low-poly
mesh(new THREE.CylinderGeometry(5.7, 6.2, 0.3, 9), M(0xe9d7a0, { flat: true }), 0, -0.2, 0);                  // arena
const house = new THREE.Group(); scene.add(house); house.position.set(0.6, 0.3, 0.4);
mesh(new RoundedBoxGeometry(1.4, 1, 1.2, 2, 0.06), M(0xf1e4cf), 0, 0.5, 0, house);
const roof = mesh(new THREE.ConeGeometry(1.15, 0.8, 4), M(0xcf3b30, { flat: true }), 0, 1.4, 0, house); roof.rotation.y = Math.PI / 4;
mesh(new THREE.BoxGeometry(0.3, 0.5, 0.05), M(0x6b4022), 0, 0.25, 0.61, house);
const flag = makeFlag('ARG'); flag.position.set(-1.6, 0.3, 1.2); flag.scale.setScalar(2);
const treePts = []; { const r = rng(3); while (treePts.length < 40) { const a = r() * 6.28, d = 1.6 + r() * 3; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.hypot(x - 0.6, z - 0.4) > 1.4 && Math.hypot(x + 1.6, z - 1.2) > 0.6) treePts.push([x, z]); } }
const trees = instSet(new THREE.ConeGeometry(0.35, 1.1, 6), M(0x2a6b45, { flat: true }), treePts, 7);

function reset() { // apaga lo dinámico al empezar cada cuadro
  flag.visible = false; trees.A.visible = false; house.scale.setScalar(1); house.position.y = 0.3;
}

// tomas: cada una empieza en el segundo en que la voz arranca esa idea (ver palabras.json)
shot(0, { // 1. gancho: plano general girando
  cam: ov([0, 0.5, 0, 16, -30, 32], [0, 0.5, 0, 13, 10, 28]),
  up(p, t) { showInst(trees, 1, 1, 0.55); waveFlag(flag, t); },
});
shot(2.5, { // 2. golpe: la casa se levanta (rebote) y la tarjeta cuenta el número
  cam: ov([0.6, 1.3, 0.4, 10, 20, 22], [0.6, 1.3, 0.4, 8.5, 35, 26]),
  up(p, t) { showInst(trees, 1, 1, 0.55); const k = eback(ramp(t, 2.6, 3.1)); house.scale.setScalar(1 + 0.25 * k); house.position.y = 0.3 + 0.5 * k; },
  card: { rk: '#1', name: 'La casa', sub: 'ejemplo', num: 1234, unit: 'm²', t0: 2.6, kt: 3.0 },
  labels: t => [{ text: 'Casa', pos: V3(0.6, 3.2, 0.4), cls: 'gold', t: 2.8 }],
});
shot(5, { // 3. revelar: se aleja, los árboles brotan, etiquetas
  cam: ov([0, 0.5, 0, 9, 60, 35], [0, 0.5, 0, 17, 100, 40]),
  up(p, t) { showInst(trees, 1, ramp(t, 5, 6.2), 0.55); waveFlag(flag, t); },
  labels: t => [{ text: 'Isla', pos: V3(-3, 1, -3), cls: 'country', t: 5.3 }],
});

// =====================================================================
// MOTOR: un cuadro de punta a punta
// =====================================================================
SH.forEach((s, i) => s.t1 = i + 1 < SH.length ? SH[i + 1].t0 : DUR + 0.1);
window.NUM_FRAMES = NUM_FRAMES;
window.setFrame = function (f) {
  const t = f / FPS;
  let si = 0; for (let i = 0; i < SH.length; i++) if (t >= SH[i].t0) si = i;
  const S = SH[si], p = clamp((t - S.t0) / (S.t1 - S.t0));
  reset();
  const c = S.cam(p);
  const kf = (t - S.t0) * FPS, punch = si > 0 && kf < 6 ? 1 - kf / 6 : 0; // golpe de zoom en cada corte
  camera.position.copy(c.pos); camera.up.copy(c.up); camera.lookAt(c.look);
  camera.fov = 40 * (1 - 0.08 * punch * punch); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  S.up && S.up(p, t, f);
  // el sol sigue a la cámara: siempre luz de arriba a la izquierda
  const dist = c.pos.distanceTo(c.look);
  const right = V3().setFromMatrixColumn(camera.matrixWorld, 0), upv = V3().setFromMatrixColumn(camera.matrixWorld, 1), back = V3().setFromMatrixColumn(camera.matrixWorld, 2);
  sun.target.position.copy(c.look); sun.position.copy(c.look).add(right.multiplyScalar(-0.55 * dist)).add(upv.multiplyScalar(0.75 * dist)).add(back.multiplyScalar(0.6 * dist));
  const sc = sun.shadow.camera, sz = Math.max(4, dist * 0.75); sc.left = -sz; sc.right = sz; sc.top = sz; sc.bottom = -sz; sc.near = 0.1; sc.far = dist * 4; sc.updateProjectionMatrix();
  // textos
  hook(t, '¿CUÁNTO MIDE<br><b>ESTA CASA?</b>', 2.5);
  captions(t, 2.5, PRIO);
  card(S.card, t);
  labels(S.labels ? S.labels(t) : [], t);
  effect.render(scene, camera);
  const img = document.getElementById('shot');
  img.src = canvas.toDataURL('image/jpeg', SS > 1 ? 0.97 : 0.96); // copiar a <img> evita capturas negras
  return img.decode().then(() => si);
};
window.ready = true;
