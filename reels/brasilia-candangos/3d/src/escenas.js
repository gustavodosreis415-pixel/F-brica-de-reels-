// Escenas 3D del reel "Brasília e os candangos".
import { THREE, W, H, toon, add, V, clamp, lerp, sstep, ease, easeOut, rng, sky, lights, canvasTex } from './base.js';
import { person, mkPose, applyPose, basic } from './modelos.js';
import { palm, building, PAL, flag } from './mundo.js';

// ---------- utilidades ----------
const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);
function cameraLook(cam, p, t) { cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(t); }
function ground(scene, w, d, seg, color, fn = () => 0, pos = [0, 0, 0]) {
  const g = new THREE.PlaneGeometry(w, d, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, fn(p.getX(i) + pos[0], p.getZ(i) + pos[2]));
  g.computeVertexNormals(); const m = add(scene, g, toon(color, { noLine: true }), pos); m.castShadow = false; return m;
}
const LEAF = [0x2f7d32, 0x3f9a3e, 0x4caf50, 0x2a6b2e, 0x5cb85c, 0x1f5f2a].map(c => toon(c));
const TRUNK = toon(0x6b4a2f);
function jtree(parent, x, z, s, R, y = 0) {
  const h = (3 + R() * 4) * s;
  add(parent, new THREE.CylinderGeometry(0.15 * s, 0.25 * s, h, 6), TRUNK, [x, y + h / 2, z]);
  const lm = LEAF[Math.floor(R() * LEAF.length)];
  for (let k = 0; k < 3; k++) add(parent, new THREE.IcosahedronGeometry((1.4 + R() * 1.2) * s, 0), lm, [x + (R() - 0.5) * 1.8 * s, y + h + (R() - 0.3) * 1.2 * s, z + (R() - 0.5) * 1.8 * s], [R(), R(), R()], [1.2, 0.8, 1.2]);
}
function figure(o) {
  return person({ stand: true, legs: o.pants, sleeve: o.sleeve ?? 'short', hairStyle: o.hairStyle ?? 'short', hair: o.hair ?? 0x2a1a10, skin: o.skin ?? 0xb57850, shirt: o.shirt, collar: o.collar, shoe: o.shoe ?? 0x1e1e1e, mustache: o.mustache, glasses: o.glasses });
}
function legs(p, hip, knee, sw = 0) {
  const [a, b] = p.root.userData.hips, [ka, kb] = p.root.userData.knees;
  a.rotation.z = hip + sw; b.rotation.z = hip - sw; ka.rotation.z = knee - Math.max(0, -sw) * 0.6; kb.rotation.z = knee - Math.max(0, sw) * 0.6;
}
function walk(p, ph, amt = 1, extra = {}) {
  const s = Math.sin(ph) * amt;
  applyPose(p, mkPose({ lsz: -s * 0.5 + 0.05, rsz: s * 0.5 + 0.05, lez: 0.25, rez: 0.25, ...extra }));
  legs(p, 0, -0.15 * amt, s * 0.55);
}
// temblor: desplazamiento pseudoaleatorio
const shk = (t, a, f = 1) => V(Math.sin(t * 37 * f) + 0.6 * Math.sin(t * 53 * f + 1), 0.7 * Math.sin(t * 41 * f + 2) + 0.5 * Math.sin(t * 29 * f), 0.8 * Math.sin(t * 47 * f + 3)).multiplyScalar(a);
const shakeCam = (cam, t, a) => { if (a > 0) { cam.position.add(shk(t, a)); cam.rotateZ(Math.sin(t * 31) * a * 0.15); } };
// grieta: polilínea con ramas, dibujada en un canvas
function crackPath(R, x0, y0, ang, len, n) {
  const pts = [[x0, y0]]; let x = x0, y = y0, a = ang;
  for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; pts.push([x, y]); }
  return pts;
}
function drawCrack(c, pts, k, w, col = '#2a1d14') {
  const n = Math.floor((pts.length - 1) * clamp(k, 0, 1)); if (n < 1) return;
  c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let i = 0; i < n; i++) { c.lineWidth = Math.max(1, w * (1 - i / pts.length)); c.beginPath(); c.moveTo(...pts[i]); c.lineTo(...pts[i + 1]); c.stroke(); }
}
// globo estilo "Alaska"
let GLOBE_MAT = null;
function globeMat() {
  if (GLOBE_MAT) return GLOBE_MAT;
  const L = new THREE.TextureLoader(); const map = L.load('/datos/estilo_mundo.png'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const disp = L.load('/datos/tierra_mundo.png');
  GLOBE_MAT = new THREE.MeshToonMaterial({ map, displacementMap: disp, displacementScale: 0.16, gradientMap: toon(0xffffff).gradientMap });
  GLOBE_MAT.userData.outlineParameters = { thickness: 0.004, color: [0, 0, 0], alpha: 1 };
  return GLOBE_MAT;
}
const GLL = (lon, lat, r = 10) => { const phi = (lon + 180) / 360 * Math.PI * 2, th = (90 - lat) / 180 * Math.PI; return V(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r); };

// ======================= piezas de este reel
import { truck50, pickup50, jeep50 } from './vehiculos.js';
const tex = (w, h, f) => canvasTex(w, h, f);
// árbol del cerrado: tronco torcido y copa rala
const CER_LEAF = [0x6f8f3a, 0x88a04a, 0x5d7d34, 0x9aa95a].map(c => toon(c));
const CER_TRUNK = toon(0x5a3d2a);
function cerTree(parent, x, z, s, R) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = R() * 6; parent.add(g);
  let p = V(0, 0, 0), a = (R() - 0.5) * 0.5; const n = 3 + Math.floor(R() * 2);
  for (let i = 0; i < n; i++) {
    const len = (0.9 + R() * 0.6) * s; a += (R() - 0.5) * 0.9;
    const q = p.clone().add(V(Math.sin(a) * len, Math.cos(a) * len * 0.9, (R() - 0.5) * 0.3 * s));
    const c = new THREE.CatmullRomCurve3([p, p.clone().lerp(q, 0.5).add(V((R() - 0.5) * 0.25 * s, 0, 0)), q]);
    add(g, new THREE.TubeGeometry(c, 6, (0.16 - i * 0.025) * s, 6), CER_TRUNK); p = q;
  }
  const lm = CER_LEAF[Math.floor(R() * CER_LEAF.length)];
  for (let k = 0; k < 4; k++) add(g, new THREE.IcosahedronGeometry((0.7 + R() * 0.6) * s, 0), lm, [p.x + (R() - 0.5) * 1.6 * s, p.y + (R() - 0.2) * 0.6 * s, p.z + (R() - 0.5) * 1.6 * s], [R(), R(), R()], [1.3, 0.55, 1.3]);
  return g;
}
// cupinzeiro (termitero rojo típico del cerrado)
function mound(parent, x, z, s) { add(parent, new THREE.ConeGeometry(0.6 * s, 1.4 * s, 7), toon(0xa0532e), [x, 0.6 * s, z], [0, x, 0.08]); add(parent, new THREE.SphereGeometry(0.45 * s, 8, 6), toon(0xa85a32), [x + 0.25 * s, 0.35 * s, z + 0.1 * s]); }
function tuft(parent, x, z, s, col = 0xc9b45a) { for (let i = 0; i < 4; i++) add(parent, new THREE.ConeGeometry(0.05 * s, 0.6 * s, 4), toon(col, { noLine: true }), [x + Math.cos(i * 1.7) * 0.08 * s, 0.28 * s, z + Math.sin(i * 1.7) * 0.08 * s], [Math.cos(i * 2.1) * 0.35, 0, Math.sin(i * 2.1) * 0.35]).castShadow = false; }
// suelo rojo ondulado
const redGround = (scene, size, col = 0xb5532f, amp = 0.4) => ground(scene, size, size, 120, col, (x, z) => amp * (Math.sin(x * 0.07) * Math.cos(z * 0.05) + 0.4 * Math.sin(x * 0.21 + z * 0.13)));
// partículas de polvo al sol (sprites)
const DUST_TEX = tex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,236,200,0.95)'); gr.addColorStop(0.45, 'rgba(236,190,140,0.5)'); gr.addColorStop(1, 'rgba(220,170,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
const MOTE_TEX = tex(32, 32, (c, w, h) => { const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,245,210,1)'); gr.addColorStop(1, 'rgba(255,230,170,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
function spriteM(map, o = {}) { const m = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: o.opacity ?? 1, color: new THREE.Color(o.color ?? 0xffffff), blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: o.fog ?? true }); m.userData.outlineParameters = { visible: false }; return m; }
// nube de polvo: n sprites que suben y se expanden desde puntos base
function dustCloud(parent, n, R, spawn, o = {}) {
  const parts = Array.from({ length: n }, (_, i) => { const sp = new THREE.Sprite(spriteM(DUST_TEX, { color: o.color ?? 0xe8c39a })); parent.add(sp); return { sp, b: spawn(i), ph: R(), dx: (R() - 0.5) * (o.drift ?? 2), sz: (o.size ?? 3) * (0.6 + R() * 0.8) }; });
  return (t, amp = 1) => parts.forEach((d) => {
    const u = (t * (o.speed ?? 0.25) + d.ph) % 1; const a = Math.sin(Math.PI * u) * (o.opacity ?? 0.55) * amp;
    d.sp.material.opacity = a; d.sp.visible = a > 0.01; const sc = d.sz * (0.5 + u);
    d.sp.position.set(d.b.x + d.dx * u * 3, d.b.y + sc * 0.4 + u * (o.rise ?? 3), d.b.z); d.sp.scale.setScalar(sc);
  });
}
// motas de polvo flotando en la luz
function motes(parent, n, R, box) {
  const parts = Array.from({ length: n }, () => { const sp = new THREE.Sprite(spriteM(MOTE_TEX, { add: true, opacity: 0.8 })); parent.add(sp); return { sp, p: V(box[0] + R() * (box[1] - box[0]), box[2] + R() * (box[3] - box[2]), box[4] + R() * (box[5] - box[4])), ph: R() * 6, s: 0.04 + R() * 0.08 }; });
  return (t, sc = 1) => parts.forEach((m) => { m.sp.position.set(m.p.x + Math.sin(t * 0.4 + m.ph) * 0.4, m.p.y + Math.sin(t * 0.3 + m.ph * 2) * 0.3, m.p.z + Math.cos(t * 0.35 + m.ph) * 0.4); m.sp.scale.setScalar(m.s * sc * (0.7 + 0.3 * Math.sin(t * 2 + m.ph))); });
}
// sol grande con halo
const SUN_TEX = tex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.16, 'rgba(255,236,170,0.95)'); gr.addColorStop(0.45, 'rgba(255,196,110,0.3)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
function sunSprite(parent, s) { const sp = new THREE.Sprite(spriteM(SUN_TEX, { add: true, fog: false })); sp.scale.setScalar(s); parent.add(sp); return sp; }
// cielo con colores a elección
function skyC(scene, top, hor) { return sky(scene, top, hor); }

// ---- arquitectura de Brasília (formas simplificadas; k = cuánto está construido 0..1)
const WHITE = toon(0xf4f1ea), WHITE2 = toon(0xe8e3d8), GLASSG = toon(0x5f8f8a), CONC = toon(0xb9b2a4);
const winTex = (cols, rows, glass = '#4f7f86', frame = '#e9e5dc') => tex(256, 512, (c, w, h) => { c.fillStyle = frame; c.fillRect(0, 0, w, h); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { c.fillStyle = (x * 7 + y * 3) % 11 === 0 ? '#9cc3c4' : glass; c.fillRect(x * w / cols + 2, y * h / rows + 3, w / cols - 4, h / rows - 5); } });
const TOWER_TEX = winTex(6, 28), MIN_TEX = winTex(14, 10);
function congress(parent, o = {}) {
  const g = new THREE.Group(); parent.add(g);
  const plat = add(g, new THREE.BoxGeometry(150, 7, 55), WHITE, [0, 3.5, 0]);
  add(g, new THREE.BoxGeometry(150, 0.8, 55.6), WHITE2, [0, 7.2, 0]);
  // rampa
  add(g, new THREE.BoxGeometry(14, 1, 40), WHITE2, [-20, 3.5, 45], [-0.17, 0, 0]);
  // torres gemelas con puente
  const towerM = toon(0xffffff, { map: TOWER_TEX });
  const towers = [-9.5, 9.5].map((x) => { const t = new THREE.Group(); t.position.set(x, 7.5, -12); g.add(t); add(t, new THREE.BoxGeometry(16, 100, 9), [WHITE, WHITE, WHITE, WHITE, towerM, towerM].map(m => m), [0, 50, 0]); return t; });
  const bridge = add(g, new THREE.BoxGeometry(3, 8, 9), WHITE2, [0, 7.5 + 64, -12]);
  // cúpulas: Cámara (cuenco hacia arriba) y Senado (cúpula)
  const bowl = new THREE.Group(); bowl.position.set(-42, 7.6, 5); g.add(bowl);
  add(bowl, new THREE.SphereGeometry(30, 40, 16, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38), toon(0xf6f3ec, { side: THREE.DoubleSide }), [0, 29.5, 0]);
  const dome = new THREE.Group(); dome.position.set(42, 7.6, 5); g.add(dome);
  add(dome, new THREE.SphereGeometry(16, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), toon(0xf6f3ec), [0, 0, 0], [0, 0, 0], [1, 0.75, 1]);
  // andamios (solo durante la obra)
  const scaff = new THREE.Group(); g.add(scaff); const sM = toon(0x6b5a44);
  for (const x of [-9.5, 9.5]) for (let i = 0; i < 6; i++) for (let j = 0; j < 14; j++) {
    if ((i + j) % 2) continue; add(scaff, new THREE.BoxGeometry(0.25, 7, 0.25), sM, [x - 9 + i * 3.6, 11 + j * 7, -12 + 5.2]);
  }
  for (const x of [-9.5, 9.5]) for (let j = 0; j < 14; j++) add(scaff, new THREE.BoxGeometry(18.5, 0.3, 1.4), toon(0x8a6a44), [x, 7.6 + j * 7, -12 + 5.4]);
  return {
    g, towers, bridge, bowl, dome, scaff, set(k, opts = {}) {
      // k: 0 nada .. 1 completo. Torres suben primero, después las cúpulas.
      const kt = clamp(k / 0.7, 0, 1), kb = clamp((k - 0.45) / 0.4, 0, 1);
      towers.forEach(t => { t.scale.y = Math.max(0.001, kt); });
      bridge.visible = kt > 0.66; bowl.scale.setScalar(Math.max(0.001, easeOut(kb))); dome.scale.setScalar(Math.max(0.001, easeOut(clamp((k - 0.55) / 0.4, 0, 1))));
      plat.scale.y = Math.max(0.05, clamp(k * 4, 0, 1));
      scaff.visible = !!opts.scaff; if (opts.scaff) scaff.children.forEach((c) => { c.visible = c.position.y < 7.5 + kt * 100 + 4; });
    },
  };
}
// Congreso Nacional más fiel (Niemeyer): plataforma horizontal larga con rampa al techo,
// cuenco de la Cámara (izq., boca arriba) y cúpula del Senado (der.), y detrás dos torres
// gemelas de 28 pisos, angostas, separadas, unidas por un bloque-puente a media altura ("H"),
// que salen del espejo de agua. Fachadas anchas de vidrio en franjas; laterales ciegos blancos.
const TOWER_TEX2 = tex(128, 512, (c, w, h) => { c.fillStyle = '#eeebe3'; c.fillRect(0, 0, w, h); const n = 28; for (let i = 0; i < n; i++) { const y = i * h / n; c.fillStyle = '#4c7a80'; c.fillRect(3, y + 4, w - 6, h / n - 7); c.fillStyle = 'rgba(160,200,200,0.55)'; for (let k = 0; k < 8; k++) if ((i * 5 + k * 3) % 7 === 0) c.fillRect(3 + k * (w - 6) / 8, y + 4, (w - 6) / 8 - 1, h / n - 7); c.fillStyle = 'rgba(30,50,55,0.6)'; for (let k = 1; k < 8; k++) c.fillRect(3 + k * (w - 6) / 8, y + 4, 1, h / n - 7); } });
function congressReal(parent, o = {}) {
  const g = new THREE.Group(); parent.add(g);
  const PL = 200, PD = 60, PH = 8;
  const plat = add(g, new THREE.BoxGeometry(PL, PH, PD), WHITE, [0, PH / 2, 0]);
  add(g, new THREE.BoxGeometry(PL + 1, 1.0, PD + 1), WHITE2, [0, PH + 0.3, 0]);
  // franja de vidrio retranqueada bajo la losa (fachada de la plataforma)
  add(g, new THREE.BoxGeometry(PL - 6, PH * 0.55, 0.3), toon(0x3f6a70), [0, PH * 0.45, PD / 2 + 0.05]);
  // rampa frontal que sube al techo
  const rL = 46, ang = Math.atan2(PH, rL);
  add(g, new THREE.BoxGeometry(14, 1.0, Math.hypot(rL, PH)), WHITE2, [0, PH / 2, PD / 2 + rL / 2], [ang, 0, 0]);
  // torres gemelas con puente (H), detrás de la plataforma
  const TZ = -PD / 2 - 14, TW = 20, TD = 10, TH = 108, GAP = 7;
  const tg = new THREE.Group(); tg.position.set(0, 0, TZ); g.add(tg);
  const towerM = toon(0xffffff, { map: TOWER_TEX2 });
  const towers = [-(GAP + TW) / 2, (GAP + TW) / 2].map((x) => { const t = new THREE.Group(); t.position.set(x, 0, 0); tg.add(t); add(t, new THREE.BoxGeometry(TW, TH, TD), [WHITE, WHITE, WHITE2, WHITE, towerM, towerM], [0, TH / 2, 0]); add(t, new THREE.BoxGeometry(TW + 0.6, 1.2, TD + 0.6), WHITE2, [0, TH + 0.6, 0]); return t; });
  const bridge = add(tg, new THREE.BoxGeometry(GAP + 0.4, 11, TD - 1.5), [WHITE, WHITE, WHITE2, WHITE, towerM, towerM], [0, TH * 0.56, 0]);
  if (o.pool) add(g, new THREE.PlaneGeometry(PL * 0.7, 46), toon(0x6fa9c9, { noLine: true }), [0, 0.12, TZ - 2], [-Math.PI / 2, 0, 0]).castShadow = false;
  // Cámara: cuenco boca arriba sobre un pie corto (más grande); Senado: cúpula achatada
  const bowl = new THREE.Group(); bowl.position.set(-48, PH + 0.8, 4); g.add(bowl);
  add(bowl, new THREE.CylinderGeometry(9, 11, 3, 28), WHITE2, [0, 1.5, 0]);
  add(bowl, new THREE.SphereGeometry(34, 48, 16, 0, Math.PI * 2, Math.PI * 0.66, Math.PI * 0.34), toon(0xf6f3ec, { side: THREE.DoubleSide }), [0, 34 + 2.5, 0], [0, 0, 0], [1, 0.62, 1]);
  const dome = new THREE.Group(); dome.position.set(48, PH + 0.8, 4); g.add(dome);
  add(dome, new THREE.SphereGeometry(19, 40, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), toon(0xf6f3ec), [0, 0, 0], [0, 0, 0], [1, 0.62, 1]);
  // andamios en las caras anchas (solo en obra)
  const scaff = new THREE.Group(); tg.add(scaff); const sM = toon(0x6b5a44);
  for (const x of [-(GAP + TW) / 2, (GAP + TW) / 2]) {
    for (let i = 0; i < 7; i++) for (let j = 0; j < 15; j++) { if ((i + j) % 2) continue; add(scaff, new THREE.BoxGeometry(0.25, 7, 0.25), sM, [x - TW / 2 + 1 + i * (TW - 2) / 6, 3.5 + j * 7, TD / 2 + 1.2]); }
    for (let j = 1; j < 16; j++) add(scaff, new THREE.BoxGeometry(TW + 1, 0.3, 1.4), toon(0x8a6a44), [x, j * 7, TD / 2 + 1.4]);
  }
  return {
    g, towers, bridge, bowl, dome, scaff, top: TH, tz: TZ, set(k, opts = {}) {
      const kt = clamp(k / 0.7, 0, 1), kb = clamp((k - 0.45) / 0.4, 0, 1);
      towers.forEach(t => { t.scale.y = Math.max(0.001, kt); });
      bridge.visible = kt * TH > TH * 0.56 + 6; bowl.scale.setScalar(Math.max(0.001, easeOut(kb))); dome.scale.setScalar(Math.max(0.001, easeOut(clamp((k - 0.55) / 0.4, 0, 1))));
      plat.scale.y = Math.max(0.05, clamp(k * 4, 0, 1));
      scaff.visible = !!opts.scaff; if (opts.scaff) scaff.children.forEach((c) => { c.visible = c.position.y < kt * TH + 4; });
    },
  };
}
function ministry(parent, x, z, k = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  const m = toon(0xffffff, { map: MIN_TEX });
  add(g, new THREE.BoxGeometry(16, 40, 50), [m, m, WHITE2, WHITE, WHITE, WHITE], [0, 20, 0]);
  const skel = new THREE.Group(); g.add(skel); const cm = toon(0x9a9284);
  for (let f = 0; f < 10; f++) add(skel, new THREE.BoxGeometry(17, 0.6, 51), cm, [0, f * 4, 0]);
  for (const sx of [-8, 0, 8]) for (const sz of [-24, -12, 0, 12, 24]) add(skel, new THREE.BoxGeometry(0.8, 40, 0.8), cm, [sx, 20, sz]);
  g.userData.full = g.children[0]; g.userData.skel = skel;
  g.userData.set = (kk) => { g.children[0].visible = kk >= 1; skel.visible = kk < 1; skel.scale.y = Math.max(0.01, kk); };
  g.userData.set(k); return g;
}
function cathedral(parent, x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const c = new THREE.QuadraticBezierCurve3(V(ca * 30, 0, sa * 30), V(ca * 4, 18, sa * 4), V(ca * 9, 40, sa * 9));
    add(g, new THREE.TubeGeometry(c, 16, 1.4, 6), WHITE);
  }
  add(g, new THREE.CylinderGeometry(9, 22, 30, 24, 1, true), toon(0x86b7c9, { transparent: true, opacity: 0.55, side: THREE.DoubleSide, noLine: true }), [0, 15, 0]);
  add(g, new THREE.CylinderGeometry(34, 34, 0.8, 32), WHITE2, [0, 0.4, 0]);
  return g;
}
// grúa torre
function crane(parent, x, z, h = 45, col = 0xf2c230) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g); const m = toon(col);
  for (let i = 0; i < h / 3; i++) { add(g, new THREE.BoxGeometry(2, 0.25, 0.25), m, [0, i * 3, 1]); add(g, new THREE.BoxGeometry(2, 0.25, 0.25), m, [0, i * 3, -1]); add(g, new THREE.BoxGeometry(0.25, 0.25, 2), m, [1, i * 3, 0]); add(g, new THREE.BoxGeometry(0.25, 0.25, 2), m, [-1, i * 3, 0]); }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(g, new THREE.BoxGeometry(0.3, h, 0.3), m, [sx, h / 2, sz]);
  const top = new THREE.Group(); top.position.y = h; g.add(top);
  add(top, new THREE.BoxGeometry(34, 1.4, 1.4), m, [8, 0.8, 0]); add(top, new THREE.BoxGeometry(4, 3, 3), toon(0x555555), [-8, 0, 0]);
  add(top, new THREE.BoxGeometry(2.4, 2.4, 2.4), toon(0x3a4a5a), [1.5, -1, 0]);
  const cable = add(top, new THREE.CylinderGeometry(0.08, 0.08, 1, 4), toon(0x222222), [18, 0, 0]);
  const hook = add(top, new THREE.BoxGeometry(3, 1.2, 1.2), toon(0x8a6a44), [18, -10, 0]);
  return { g, top, set(t, sp = 1, ph = 0) { top.rotation.y = Math.sin(t * 0.35 * sp + ph) * 0.8; const L = 12 + Math.sin(t * 0.6 * sp + ph) * 6; cable.scale.y = L; cable.position.y = -L / 2; hook.position.y = -L - 0.6; } };
}
// barraco de madera (alojamiento precario)
const PLANK = tex(256, 256, (c, w, h) => { const cs = ['#8b6a47', '#7a5a3c', '#9a7a52', '#6e5236']; for (let i = 0; i < 8; i++) { c.fillStyle = cs[i % 4]; c.fillRect(i * 32, 0, 32, h); c.fillStyle = 'rgba(40,25,10,0.5)'; c.fillRect(i * 32, 0, 3, h); } c.fillStyle = 'rgba(60,40,20,0.35)'; for (let i = 0; i < 30; i++) c.fillRect((i * 53) % w, (i * 97) % h, 2, 18); });
const TIN = tex(256, 128, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#8e9499' : '#a9aeb2'; c.fillRect(i * 16, 0, 16, h); } c.fillStyle = 'rgba(140,70,30,0.35)'; c.fillRect(40, 30, 70, 50); c.fillRect(170, 60, 50, 40); });
function shack(parent, x, z, ry = 0, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
  const pm = toon(0xffffff, { map: PLANK });
  add(g, new THREE.BoxGeometry(4, 2.4, 3), pm, [0, 1.2, 0]);
  add(g, new THREE.BoxGeometry(4.6, 0.08, 3.8), toon(0xffffff, { map: TIN }), [0, 2.55, 0.1], [0.12, 0, 0]);
  add(g, new THREE.BoxGeometry(0.8, 1.7, 0.06), toon(0x4a3524), [-0.9, 0.85, 1.52]);
  add(g, new THREE.BoxGeometry(0.7, 0.6, 0.06), toon(0x1c1a18), [0.9, 1.5, 1.52]);
  return g;
}
// varal (ropa tendida)
function clothesline(parent, x, z, len = 5) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  for (const sx of [0, len]) add(g, new THREE.CylinderGeometry(0.04, 0.04, 2, 6), toon(0x6b4a2f), [sx, 1, 0]);
  add(g, new THREE.CylinderGeometry(0.01, 0.01, len, 4), toon(0x222222), [len / 2, 1.9, 0], [0, 0, Math.PI / 2]);
  const cl = []; [0xd94f3d, 0xf2f2f2, 0x3f7fc9, 0xf2c14e].forEach((c, i) => { const p = new THREE.Group(); p.position.set(0.8 + i * 1.1, 1.9, 0); g.add(p); add(p, new THREE.BoxGeometry(0.6, 0.7, 0.02), toon(c), [0, -0.36, 0]); cl.push(p); });
  return (t) => cl.forEach((p, i) => { p.rotation.x = Math.sin(t * 2.5 + i) * 0.25; });
}
// trabajador (candango) con casco o sombrero
function hardhat(p, col) { add(p.hd, new THREE.SphereGeometry(0.125, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(col), [-0.005, 0.03, 0], [0, 0, 0.12], [1.05, 1.0, 1.0]); add(p.hd, new THREE.CylinderGeometry(0.15, 0.15, 0.015, 24), toon(col), [0.0, 0.035, 0], [0, 0, 0.12]); }
function strawhat(parent, s = 1) { const g = new THREE.Group(); parent.add(g); g.scale.setScalar(s); add(g, new THREE.CylinderGeometry(0.21, 0.23, 0.02, 24), toon(0xd9b86a), [0, 0, 0]); add(g, new THREE.CylinderGeometry(0.09, 0.11, 0.1, 18), toon(0xd9b86a), [0, 0.05, 0]); add(g, new THREE.CylinderGeometry(0.112, 0.112, 0.025, 18), toon(0x7a3b22), [0, 0.02, 0]); return g; }
const SHIRTS = [0xe8dcc6, 0xbfd3e6, 0xd9c09a, 0xf0ece0, 0xc96f4a, 0x9fb59a, 0xe2b45a];
const SKINS = [0x8a5a3a, 0xb57850, 0x6b4430, 0xc08a5c, 0x9a6a46];
function worker(i, o = {}) {
  const p = figure({ shirt: o.shirt ?? SHIRTS[i % SHIRTS.length], pants: o.pants ?? [0x3d4552, 0x5a4a3a, 0x2f3a46][i % 3], skin: o.skin ?? SKINS[i % SKINS.length], hairStyle: 'short', hair: o.hair ?? 0x1e140c, mustache: o.mustache ?? i % 3 === 1, sleeve: 'short' });
  const hat = o.hat ?? (i % 3 === 2 ? 'straw' : 'hard');
  if (hat === 'hard') hardhat(p, [0xf2c230, 0xf4f4f2, 0xe8752a][i % 3]);
  else if (hat === 'straw') { const h = strawhat(p.hd); h.position.set(0, 0.08, 0); h.rotation.z = 0.1; }
  return p;
}
function shovel(p) { const g = new THREE.Group(); p.armR.hand.add(g); g.position.set(0, -0.06, 0); add(g, new THREE.CylinderGeometry(0.018, 0.018, 1.1, 6), toon(0x8a6a44), [0, -0.25, 0]); add(g, new THREE.BoxGeometry(0.2, 0.26, 0.03), toon(0x6c7076), [0, -0.85, 0]); g.rotation.x = 0; return g; }
function sack(p) { add(p.torso, new THREE.CapsuleGeometry(0.16, 0.35, 4, 10), toon(0xd8c8a0), [-0.05, 0.62, 0.12], [Math.PI / 2, 0, 0.2]); }
// carretilla
function wheelbarrow(parent) { const g = new THREE.Group(); parent.add(g); add(g, new THREE.BoxGeometry(0.8, 0.35, 0.6), toon(0x3f7f5a), [0, 0.45, 0]); add(g, new THREE.BoxGeometry(0.7, 0.1, 0.5), toon(0x8a8a8a), [0, 0.6, 0]); add(g, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 14), toon(0x222222), [0.55, 0.18, 0], [Math.PI / 2, 0, 0]); for (const sz of [-0.22, 0.22]) add(g, new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), toon(0x6b4a2f), [-0.35, 0.5, sz], [0, 0, 1.35]); return g; }
// bandera de Brasil (sin el lema)
const flagBR = (w, h) => flag(['#009c3b'], w, h, { draw(c, W, H) { c.fillStyle = '#ffdf00'; c.beginPath(); c.moveTo(W * 0.08, H / 2); c.lineTo(W / 2, H * 0.1); c.lineTo(W * 0.92, H / 2); c.lineTo(W / 2, H * 0.9); c.closePath(); c.fill(); c.fillStyle = '#002776'; c.beginPath(); c.arc(W / 2, H / 2, H * 0.24, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(W / 2 + H * 0.1, H * 0.85, H * 0.45, 3.6, 4.55); c.stroke(); c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) c.fillRect(W / 2 - 25 + (i * 37) % 50, H / 2 + 5 + (i * 23) % 30, 4, 4); } });
// fuegos artificiales: partículas aditivas
function fireworks(parent, R, n, area) {
  const COLS = [0xffd60a, 0xff5e5e, 0x6ad1ff, 0x7dff9a, 0xffffff, 0xff9cf0];
  const bursts = Array.from({ length: n }, (_, i) => {
    const cnt = 70; const pos = new Float32Array(cnt * 3); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: COLS[i % COLS.length], size: 2.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: MOTE_TEX, fog: false }); m.userData.outlineParameters = { visible: false };
    const pts = new THREE.Points(geo, m); parent.add(pts);
    const dirs = Array.from({ length: cnt }, () => { const u = R() * 2 - 1, a = R() * 6.283; return V(Math.sqrt(1 - u * u) * Math.cos(a), u, Math.sqrt(1 - u * u) * Math.sin(a)); });
    return { pts, pos, dirs, c: V(area[0] + R() * (area[1] - area[0]), area[2] + R() * (area[3] - area[2]), area[4] + R() * (area[5] - area[4])), t0: R() * 1.6, sp: 14 + R() * 10 };
  });
  return (t, on = 1) => bursts.forEach((b) => {
    const a = ((t + b.t0) % 1.6) / 1.6; const age = a * 1.6; b.pts.visible = on > 0 && a < 0.85;
    b.pts.material.opacity = (1 - a) * on; b.pts.material.size = 2.4 * (1 - a * 0.5);
    b.dirs.forEach((d, i) => { const r = easeOut(age / 0.8) * b.sp; b.pos[i * 3] = b.c.x + d.x * r; b.pos[i * 3 + 1] = b.c.y + d.y * r - age * age * 3; b.pos[i * 3 + 2] = b.c.z + d.z * r; });
    b.pts.geometry.attributes.position.needsUpdate = true;
  });
}
// multitud lejana: figuras simples pero con cabeza, cuerpo, brazos y piernas
function crowd(parent, R, n, area, o = {}) {
  const ppl = [];
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); g.position.set(area[0] + R() * (area[1] - area[0]), 0, area[2] + R() * (area[3] - area[2])); g.rotation.y = (o.face ?? 0) + (R() - 0.5) * 0.8; parent.add(g);
    const sh = toon(SHIRTS[i % SHIRTS.length]), sk = toon(SKINS[i % SKINS.length]), pa = toon([0x2f3a46, 0x5a4a3a, 0x3d4552][i % 3]);
    for (const sz of [-0.1, 0.1]) add(g, new THREE.CapsuleGeometry(0.07, 0.55, 3, 6), pa, [0, 0.38, sz]);
    add(g, new THREE.CapsuleGeometry(0.15, 0.35, 3, 8), sh, [0, 0.98, 0]);
    add(g, new THREE.SphereGeometry(0.12, 10, 8), sk, [0, 1.42, 0]);
    const arms = [-1, 1].map((sg) => { const a = new THREE.Group(); a.position.set(0, 1.22, sg * 0.2); g.add(a); add(a, new THREE.CapsuleGeometry(0.045, 0.42, 3, 6), sh, [0, -0.25, 0]); add(a, new THREE.SphereGeometry(0.05, 8, 6), sk, [0, -0.5, 0]); return a; });
    if (i % 4 === 0) { const h = strawhat(g, 1.1); h.position.y = 1.52; }
    ppl.push({ g, arms, ph: R() * 6, sc: 0.95 + R() * 0.15 });
  }
  return (t, cheer = 0) => ppl.forEach((p, i) => {
    p.g.scale.setScalar(p.sc); p.g.position.y = cheer * Math.abs(Math.sin(t * 6 + p.ph)) * 0.12;
    p.arms.forEach((a, j) => { a.rotation.x = (j ? -1 : 1) * lerp(0.08, 2.6 + 0.3 * Math.sin(t * 8 + p.ph + j), cheer * ((i + j) % 3 ? 1 : 0.4)); });
  });
}

export function escenas(ctx) {
  const { camera, labelAt, project } = ctx;
  const S = [];
  const look = (p, t) => cameraLook(camera, p, t);
  const L3 = (a, b, k) => V(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  const camPath = (a, b, ta, tb, k) => look(L3(a, b, k), L3(ta, tb, k));

  // ======================= A) Cerrado al amanecer (inicio, plan piloto, estaca, llegada de los candangos)
  {
    const scene = new THREE.Scene(); const R = rng(3);
    const skyDawn = sky(scene, 0x5b9bd8, 0xffcf8f, 2500); scene.fog = new THREE.Fog(0xf3c99a, 90, 520);
    const L = lights(scene, { pos: [0, 30, -120], target: [0, 0, 0], ext: 60, far: 260, int: 2.2, sun: 0xffd29a, hemi: 1.35, skyC: 0xffe2b8, ground: 0x9a5a3a });
    redGround(scene, 900);
    for (let i = 0; i < 200; i++) { const a = R() * 6.283, r = 14 + Math.pow(R(), 0.7) * 260; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x - 60) < 10 && z > -60) continue; if (Math.abs(x) < 9 && z > -90 && z < 30) continue; cerTree(scene, x, z, 1.4 + R() * 1.2, R); }
    for (let i = 0; i < 40; i++) { const a = R() * 6.283, r = 16 + R() * 120; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x - 60) < 8) continue; mound(scene, x, z, 0.8 + R() * 1.2); }
    for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * 140, z = 30 - R() * 150; if (Math.abs(x - 60) < 7) continue; tuft(scene, x, z, 0.8 + R() * 1.4, [0xc9b45a, 0xb3a04a, 0xd8c070][i % 3]); }
    // sol bajo al amanecer
    const sun = sunSprite(scene, 150); sun.position.set(4, 34, -420);
    const updMotes = motes(scene, 140, R, [-12, 12, 0.2, 7, -10, 22]);
    const updDust = dustCloud(scene, 26, R, (i) => V((R() - 0.5) * 70, 0, 10 - R() * 90), { size: 6, opacity: 0.32, speed: 0.08, rise: 2, drift: 3 });
    // ciudad que aparece en cámara rápida (lejos)
    const city = new THREE.Group(); city.position.set(0, 0, -240); scene.add(city);
    const cg = congress(city); const mins = []; for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) mins.push(ministry(city, sx * 55, 70 + i * 45, 0.01));
    const planLines = new THREE.Group(); city.add(planLines);
    const lineM = basic(0xffffff); const plan = [];
    { // trazado en el suelo: eje monumental + eje rodoviario curvo (el "avión" del plan piloto)
      const ax = new THREE.CatmullRomCurve3([V(0, 0.4, -20), V(0, 0.4, 420)]);
      const wing = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => { const x = (i / 20 - 0.5) * 760; return V(x, 0.4, 260 - 180 * Math.pow(x / 380, 2)); }));
      for (const c of [ax, wing]) { const m = new THREE.Mesh(new THREE.TubeGeometry(c, 120, 5, 6), lineM); planLines.add(m); plan.push(m); }
    }
    // estaca con cinta roja + trabajador con maza (plano corto)
    const stakeG = new THREE.Group(); stakeG.position.set(3, 0, 6); scene.add(stakeG);
    const stake = new THREE.Group(); stakeG.add(stake);
    add(stake, new THREE.BoxGeometry(0.09, 0.9, 0.09), toon(0xc89a60), [0, 0.45, 0]); add(stake, new THREE.ConeGeometry(0.065, 0.15, 4), toon(0xc89a60), [0, -0.05, 0], [Math.PI, Math.PI / 4, 0]);
    const ribbon = add(stake, new THREE.PlaneGeometry(0.22, 0.05, 6, 1), toon(0xe0262b, { side: THREE.DoubleSide }), [0.12, 0.8, 0]);
    const ham = worker(0, { hat: 'straw', shirt: 0xe8dcc6, skin: 0x8a5a3a }); ham.root.position.set(2.45, 0.76, 6.0); ham.root.rotation.y = 0; scene.add(ham.root);
    const mallet = new THREE.Group(); ham.armR.hand.add(mallet); mallet.position.set(0, -0.06, 0);
    add(mallet, new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), toon(0x8a6a44), [0, -0.2, 0]); add(mallet, new THREE.BoxGeometry(0.22, 0.13, 0.13), toon(0x5a3d2a), [0, -0.48, 0], [0, 0, Math.PI / 2]);
    const updHit = dustCloud(stakeG, 6, R, () => V((R() - 0.5) * 0.5, 0, (R() - 0.5) * 0.5), { size: 0.7, opacity: 0.6, speed: 1.4, rise: 0.4, drift: 0.6 });
    // camino de tierra con camiones y caminantes (llegada)
    const road = new THREE.Group(); scene.add(road);
    add(road, new THREE.PlaneGeometry(9, 500), toon(0xc8693a, { noLine: true }), [60, 0.05, -150], [-Math.PI / 2, 0, 0]).castShadow = false;
    // vehículos de época (1956–60): camión con carrocería de madera lleno de obreros, pickup y jeep
    const riderPose = (w, k) => { const wave = k % 4 === 1; applyPose(w, mkPose({ lsz: wave ? 2.7 : 0.55, rsz: k % 3 === 0 ? 1.0 : 0.5, lsx: wave ? -0.3 : 0, lez: wave ? 0.3 : 0.8, rez: 0.9, hp: k % 2 ? 0.05 : -0.05, mouth: wave ? 0.3 : 0 })); legs(w, 0, -0.1); };
    const mkTruck = (v, z0, nr, seat) => { v.root.rotation.y = -Math.PI / 2; road.add(v.root); const riders = [];
      for (let k = 0; k < nr; k++) { const w = worker(Math.abs(z0) + k + 3, { hat: ['hard', 'straw', 'hard', 'none'][k % 4] }); v.root.add(w.root);
        if (seat === 'stand') { const [bx0, bx1] = v.bed; w.root.position.set(bx0 + 0.45 + (k % 4) * (bx1 - bx0 - 0.8) / 3, v.floor + 0.82, k < 4 ? 0.55 : -0.5); w.root.rotation.y = k < 4 ? -Math.PI / 2 + (k % 2 ? 0.5 : 0) : 0.2; riderPose(w, k); w.base = v.floor + 0.82; }
        else if (seat === 'bed') { const [bx0] = v.bed; w.root.position.set(bx0 + 0.55 + k * 0.75, v.floor + 0.55, k % 2 ? 0.5 : -0.5); w.root.rotation.y = k % 2 ? -Math.PI / 2 : Math.PI / 2; applyPose(w, mkPose({ lsz: 0.4, rsz: 0.4, lez: 0.9, rez: 0.9, hp: -0.1 })); legs(w, 1.4, -1.4); w.base = v.floor + 0.55; }
        else { w.root.position.set(0.0, 1.32, k ? 0.3 : -0.3); applyPose(w, mkPose({ lsz: 1.0, rsz: 1.0, lez: 0.6, rez: 0.6, hp: 0 })); legs(w, 1.45, -1.45); w.base = 1.32; }
        riders.push(w); }
      return { p: v, riders, z0 }; };
    const trucks = [mkTruck(truck50(0xe9e2cc), -14, 8, 'stand'), mkTruck(jeep50(0x6b7a45), -27, 2, 'seat'), mkTruck(pickup50(0x5d7f9a), -38, 3, 'bed')];
    trucks[0].p.root.scale.setScalar(1.05);
    const truckDust = trucks.map((tr, i) => dustCloud(tr.p.root, 8, R, () => V(-tr.p.L / 2 - 0.3, 0, 0), { size: 3.5, opacity: 0.55, speed: 0.6, rise: 1.2, drift: -3 }));
    const walkers = Array.from({ length: 14 }, (_, i) => { const w = worker(i + 3, { hat: ['hard', 'straw', 'hard', null][i % 4] }); w.root.position.set(64.5 + (i % 3) * 1.1 + (R() - 0.5) * 0.5, 0.76, 10 - i * 2.6); w.root.rotation.y = -Math.PI / 2; road.add(w.root); if (i % 3 === 0) sack(w); return { w, ph: R() * 6, z0: w.root.position.z }; });
    const updRoadDust = dustCloud(road, 18, R, () => V(60 + (R() - 0.5) * 16, 0, 20 - R() * 80), { size: 7, opacity: 0.35, speed: 0.15, rise: 3, drift: 5 });
    const show = (o) => { scene.fog.far = o.far ?? 520; city.visible = !!o.city; planLines.visible = !!o.plan; stakeG.visible = ham.root.visible = !!o.stake; road.visible = !!o.road; };
    const dawnLight = (k = 0) => { L.sun.color.setHex(0xffd29a); L.sun.intensity = 2.2; L.sun.position.set(0, 30, -120); };
    // 1) 0–1.92 cerrado vacío al amanecer
    S.push({ t0: 0, noPunch: true, render(t, lt) {
      show({}); dawnLight(); updMotes(t); updDust(t);
      const k = ease(lt / 1.92); camPath([0.6, 1.7, 22], [0.2, 1.9, 18.5], [0, 3.2, -60], [0, 3.4, -60], k);
      return scene; } });
    // 2) 1.92–3.68 pausa: al ras del suelo, polvo en la luz
    S.push({ t0: 1.92, noPunch: true, render(t, lt) {
      show({}); dawnLight(); updMotes(t, 1.3); updDust(t);
      const k = ease(lt / 1.76); camPath([-3.2, 0.55, 9.5], [-2.0, 0.75, 8.6], [2, 1.6, -30], [1, 1.9, -30], k);
      return scene; } });
    // 3) 3.68–5.84 "menos de quatro anos depois": cámara rápida, el sol cruza y la ciudad empieza a subir
    S.push({ t0: 3.68, render(t, lt) {
      show({ city: true, plan: true, far: 900 }); camera.far = 6000; cg.g.visible = true; mins.forEach(m => m.visible = true); updMotes(t); updDust(t * 3);
      const k = clamp(lt / 2.16, 0, 1);
      const sa = lerp(-0.2, 1.9, k); sun.position.set(Math.sin(sa) * 380, 30 + Math.sin(Math.min(sa, Math.PI - sa)) * 160, -420 + (1 - Math.cos(sa)) * 200);
      L.sun.position.set(sun.position.x * 0.3, Math.max(40, sun.position.y * 0.3), sun.position.z * 0.3); L.sun.color.setHSL(0.1, 0.8, lerp(0.75, 0.95, Math.sin(Math.PI * k)));
      plan.forEach((m) => { m.geometry.setDrawRange(0, Math.floor(m.geometry.index.count * clamp(k * 3, 0, 1) / 3) * 3); });
      const kb = clamp((k - 0.25) / 0.75, 0, 1); cg.set(kb * 0.75, { scaff: true }); mins.forEach((m, i) => m.userData.set(Math.max(0.01, clamp(kb * 1.4 - i * 0.04, 0, 0.99))));
      camPath([20, 40, 60], [30, 70, 90], [0, 10, -200], [0, 25, -230], ease(k));
      return scene; } });
    // 9) 22.0–24.96 "construir Brasília no meio do cerrado": se dibuja el plano piloto
    S.push({ t0: 22.0, render(t, lt) {
      show({ city: true, plan: true, far: 2200 }); camera.far = 6000; dawnLight(); updMotes(t); updDust(t);
      cg.set(0); cg.g.visible = false; mins.forEach(m => m.visible = false);
      const k = ease((t - 22.3) / 2.2);
      plan.forEach((m, i) => { m.geometry.setDrawRange(0, Math.floor(m.geometry.index.count * clamp(k * 1.6 - i * 0.5, 0, 1) / 3) * 3); });
      camPath([-90, 300, 330], [-50, 250, 260], [0, 0, -140], [0, 0, -160], ease(lt / 2.96));
      return scene; },
      overlay(t) { if (t > 23.3) labelAt('PLANO PILOTO', V(0, 2, -240 + 260), 0, -200, sstep(23.3, 23.6, t), { color: '#FFD60A', size: 44 }); },
    });
    // 10) 24.96–26.32 "praticamente do zero": la primera estaca
    S.push({ t0: 24.96, render(t, lt) {
      show({ stake: true }); dawnLight(); updMotes(t, 0.6); updDust(t);
      cg.g.visible = true; mins.forEach(m => m.visible = true);
      const hit = (t - 25.05) % 0.45, n = Math.floor((t - 25.05) / 0.45);
      const sw = t < 25.05 ? 0 : hit < 0.25 ? -1 + hit / 0.25 * 1 : (hit - 0.25) / 0.2 * -1; // maza arriba (-1) y golpe (0)
      applyPose(ham, mkPose({ rsz: lerp(1.1, 2.6, -sw), rez: lerp(0.15, 1.2, -sw), lsz: 0.9, lez: 0.6, hp: -0.6, lean: 0, browUp: 0.4 }));
      ham.torso.rotation.z = -0.5; legs(ham, 0.9, -1.7); ham.root.position.y = 0.42;
      stake.position.y = -Math.min(0.45, Math.max(0, n + (hit < 0.25 ? 0 : 1)) * 0.11);
      ribbon.rotation.y = Math.sin(t * 5) * 0.4;
      updHit(t * 1.0, hit < 0.3 && t > 25.3 ? 1 - hit / 0.3 : 0.2);
      camPath([5.0, 0.95, 8.4], [4.6, 0.8, 7.7], [2.8, 0.55, 6], [2.85, 0.5, 6], ease(lt / 1.36));
      return scene; } });
    // 11) 26.32–29.52 "milhares de trabalhadores chegaram": camiones y gente por la tierra roja
    S.push({ t0: 26.32, render(t, lt) {
      show({ road: true }); dawnLight(); updMotes(t); updRoadDust(t);
      trucks.forEach((tr, i) => { const z = tr.z0 + lt * 9; tr.p.root.position.set(59 + (i % 2) * 0.4, Math.abs(Math.sin(t * 11 + i)) * 0.025, z); tr.p.body.rotation.x = Math.sin(t * 7 + i) * 0.012; tr.p.wheels.forEach(w => { w.rotation.z = -lt * 9 / 0.45; }); tr.riders.forEach((w, k) => { w.root.position.y = w.base + Math.abs(Math.sin(t * 9 + k)) * 0.03; }); truckDust[i](t); });
      walkers.forEach(({ w, ph, z0 }) => { w.root.position.z = z0 + lt * 1.2; walk(w, t * 6 + ph, 0.9, { hp: -0.1 }); });
      camPath([51, 3.5, 36], [52, 4.5, 31], [60, 1.5, -10], [61, 1.8, -12], ease(lt / 3.2));
      return scene; } });
    // 12) 29.52–31.44 "eram os chamados candangos": fila de trabajadores a contraluz
    S.push({ t0: 29.52, render(t, lt) {
      show({ road: true }); dawnLight(); updMotes(t); updRoadDust(t);
      trucks.forEach((tr) => { tr.p.root.position.set(59, 0, -300); });
      walkers.forEach(({ w, ph, z0 }, i) => { w.root.position.z = z0 + lt * 1.2; walk(w, t * 6 + ph, 0.9, { hp: 0.05 }); });
      camPath([65.6, 1.0, 22], [65.4, 1.1, 20.8], [65.3, 1.6, -8], [65.2, 1.8, -8], ease(lt / 1.92));
      return scene; } });
    S.sceneA = { scene, show };
  }

  // ======================= B) Brasília moderna (rascacielos que suben, vista aérea, atardecer con el viejo candango)
  {
    const scene = new THREE.Scene(); const R = rng(9);
    const skyDay = sky(scene, 0x3d95e6, 0xd8eefa, 6000), skyGold = sky(scene, 0x5f8fd0, 0xffc27a, 6000);
    scene.fog = new THREE.Fog(0xd8eefa, 300, 2600);
    const L = lights(scene, { pos: [200, 300, 260], target: [0, 0, 120], ext: 260, far: 900, int: 2.3, hemi: 1.3 });
    ground(scene, 6000, 6000, 40, 0x8fae5a);
    // lago Paranoá detrás del Congreso
    add(scene, new THREE.PlaneGeometry(6000, 2600), toon(0x3d8fd0, { noLine: true }), [0, 0.15, -1450], [-Math.PI / 2, 0, 0]).castShadow = false;
    // eje monumental: césped central, avenidas
    add(scene, new THREE.PlaneGeometry(90, 1500), toon(0x6fae4a, { noLine: true }), [0, 0.2, 780], [-Math.PI / 2, 0, 0]).castShadow = false;
    for (const sx of [-1, 1]) add(scene, new THREE.PlaneGeometry(24, 1500), toon(0x4d5055, { noLine: true }), [sx * 57, 0.22, 780], [-Math.PI / 2, 0, 0]).castShadow = false;
    const cg = congress(scene); cg.g.position.set(0, 0, 0);
    const mins = []; for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) mins.push(ministry(scene, sx * 92, 110 + i * 62));
    const cat = cathedral(scene, 150, 640, 0.9);
    // eje rodoviario curvo con superquadras
    const wingPts = (x) => V(x, 0.25, 1100 - 420 * Math.pow(x / 1500, 2));
    const wing = new THREE.CatmullRomCurve3(Array.from({ length: 31 }, (_, i) => wingPts((i / 30 - 0.5) * 3000)));
    add(scene, new THREE.TubeGeometry(wing, 200, 14, 4), toon(0x4d5055, { noLine: true }), [0, 0, 0], [0, 0, 0], [1, 0.02, 1]).castShadow = false;
    // bloques residenciales (instanciados)
    const BL = new THREE.BoxGeometry(14, 1, 60); const blM = toon(0xf1ead8); blM.userData.outlineParameters = { visible: false };
    const blocks = new THREE.InstancedMesh(BL, blM, 1400); scene.add(blocks); let nb = 0; const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V();
    const trM = toon(0x4f8f3a); trM.userData.outlineParameters = { visible: false };
    const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(5, 0), trM, 2200); scene.add(trees); let nt = 0;
    for (let i = 0; i < 70; i++) { const x = (i / 69 - 0.5) * 2900; if (Math.abs(x) < 120) continue; const p = wingPts(x); const tng = wing.getTangentAt(clamp((x + 1500) / 3000, 0, 1));
      const nrm = V(-tng.z, 0, tng.x).normalize(); const ang = Math.atan2(tng.x, tng.z);
      for (const side of [-1, 1]) for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { if (nb >= 1400) break;
        const off = side * (50 + r * 45); const pp = p.clone().add(nrm.clone().multiplyScalar(off)).add(tng.clone().multiplyScalar((c - 0.5) * 70));
        const h = 18 + (r % 2) * 4 + R() * 3; mtx.compose(V(pp.x, h / 2, pp.z), q.setFromAxisAngle(V(0, 1, 0), ang + (r % 2) * Math.PI / 2), sc.set(1, h, 1)); blocks.setMatrixAt(nb++, mtx);
        for (let k = 0; k < 3; k++) { if (nt >= 2200) break; mtx.compose(V(pp.x + (R() - 0.5) * 50, 6, pp.z + (R() - 0.5) * 50), q.identity(), sc.set(1, 0.9 + R() * 0.4, 1)); trees.setMatrixAt(nt++, mtx); } } }
    blocks.count = nb; trees.count = nt;
    for (let i = 0; i < 260; i++) { if (nt >= 2200) break; const x = (R() - 0.5) * 3000, z = 200 + R() * 1400; mtx.compose(V(x, 6, z), q.identity(), sc.set(1, 1, 1)); trees.setMatrixAt(nt++, mtx); }
    trees.count = nt;
    // autos (instanciados) sobre el eje rodoviario y el monumental
    const carM = toon(0xffffff); carM.userData.outlineParameters = { visible: false };
    const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 1.6, 2), carM, 240); scene.add(cars);
    const CARC = [0xd94f3d, 0x3f7fc9, 0xf2f2f2, 0xe8b04a, 0x333333, 0x7dbb5a];
    const carData = Array.from({ length: 240 }, (_, i) => ({ u: R(), sp: (0.008 + R() * 0.006) * (i % 2 ? 1 : -1), lane: (i % 2 ? 1 : -1) * (3 + R() * 4), wing: i < 160 }));
    carData.forEach((c, i) => cars.setColorAt(i, new THREE.Color(CARC[i % CARC.length])));
    const updCars = (t) => carData.forEach((c, i) => { const u = ((c.u + c.sp * t) % 1 + 1) % 1; let p, ang;
      if (c.wing) { const tg = wing.getTangentAt(u); p = wing.getPointAt(u).add(V(-tg.z, 0, tg.x).normalize().multiplyScalar(c.lane)); ang = Math.atan2(tg.x, tg.z); } else { p = V(c.lane > 0 ? 55 + c.lane : -55 + c.lane, 0, 60 + u * 1450); ang = 0; }
      mtx.compose(V(p.x, 1, p.z), q.setFromAxisAngle(V(0, 1, 0), ang + Math.PI / 2), sc.set(1, 1, 1)); cars.setMatrixAt(i, mtx); });
    updCars(0); cars.instanceMatrix.needsUpdate = true;
    const sun = sunSprite(scene, 260);
    const updMotes = motes(scene, 160, R, [-14, 14, 0.5, 9, 60, 100]);
    // el viejo candango
    const old = figure({ shirt: 0xf0ece0, pants: 0x5a4a3a, skin: 0x8a5a3a, hairStyle: 'short', hair: 0xb4b2aa, mustache: true, collar: 0xe6e0d0, shoe: 0x3a2a1e });
    old.root.position.set(0, 0.76, 80); old.root.rotation.y = Math.PI / 2; scene.add(old.root);
    const oldHat = strawhat(old.hd, 1.0); oldHat.position.set(-0.01, 0.085, 0); oldHat.rotation.z = 0.08;
    const gold = (on, far = 2600) => { scene.fog.far = far; camera.far = 13000; skyDay.visible = !on; skyGold.visible = on; scene.fog.color.setHex(on ? 0xffd6a0 : 0xd8eefa);
      if (on) { L.sun.color.setHex(0xffb870); L.sun.intensity = 2.0; L.sun.position.set(-40, 60, -320); L.sun.target.position.set(0, 0, 60); L.hemi.color.setHex(0xffe0b8); sun.visible = true; sun.position.set(0, 52, -900); }
      else { L.sun.color.setHex(0xfff1d6); L.sun.intensity = 2.3; L.sun.position.set(200, 300, 260); L.sun.target.position.set(0, 0, 120); L.hemi.color.setHex(0xcfe8ff); sun.visible = false; } };
    const oldPose = (t, q = {}) => { applyPose(old, mkPose({ lsz: 0.12, lez: 0.25, lsx: -0.05, rsz: 0.12, rez: 0.25, hp: 0.32, browUp: 0.6, mouth: 0.05, eyeL: 0.8, eyeR: 0.8, ...q })); old.torso.rotation.z = -0.12; legs(old, 0, -0.05); };
    // 4) 5.84–9.28 "se tornou a capital de um país inteiro": la ciudad sube en cámara rápida; impacto en "capital"
    S.push({ t0: 5.84, render(t, lt) {
      gold(false); old.root.visible = false; updCars(t * 6); cars.instanceMatrix.needsUpdate = true;
      const k = clamp((t - 5.84) / 1.04, 0, 1);
      cg.set(easeOut(k), {}); mins.forEach((m, i) => { const kk = clamp(k * 1.6 - (i % 8) * 0.08, 0, 1); m.scale.y = Math.max(0.001, easeOut(kk)); m.userData.set(1); });
      cat.scale.setScalar(0.9 * Math.max(0.001, easeOut(clamp(k * 1.3 - 0.3, 0, 1))));
      const kc = ease(lt / 3.44); camPath([60, 6, 330], [28, 22, 250], [0, 50, 0], [0, 45, 0], kc);
      if (t > 6.88) shakeCam(camera, t, 1.4 * Math.max(0, 1 - (t - 6.88) / 0.5));
      return scene; },
      overlay(t) { if (t > 6.88 && t < 7.2) { ctx.g.fillStyle = `rgba(255,255,255,${0.75 * (1 - (t - 6.88) / 0.32)})`; ctx.g.fillRect(0, 0, W, H); } },
    });
    // 21) 50.0–51.68 "Hoje o Distrito Federal": vista aérea del plan piloto
    S.push({ t0: 50.0, render(t, lt) {
      gold(false, 9000); old.root.visible = false; cg.set(1); mins.forEach(m => { m.scale.y = 1; }); cat.scale.setScalar(0.9);
      updCars(t * 4); cars.instanceMatrix.needsUpdate = true;
      camera.near = 4; camPath([-900, 2400, 2900], [-600, 1700, 2300], [0, 0, 700], [0, 0, 650], ease(lt / 1.68));
      return scene; } });
    // 22) 51.68–54.16 "mais de 3 milhões de habitantes": rasante sobre las superquadras y el tránsito
    S.push({ t0: 51.68, render(t, lt) {
      gold(false, 6000); old.root.visible = false; updCars(t * 4); cars.instanceMatrix.needsUpdate = true;
      camera.near = 2; const k = ease(lt / 2.48); const p = wingPts(lerp(-700, -420, k)); camPath([p.x - 160, 260, p.z + 340], [p.x - 60, 190, p.z + 260], [p.x + 100, 0, p.z - 60], [p.x + 160, 0, p.z - 80], k);
      return scene; } });
    // 23) 54.16–57.44 "por trás dessa cidade gigantesca": el sol dorado entre las torres
    S.push({ t0: 54.16, render(t, lt) {
      gold(true); old.root.visible = false; updCars(t * 3); cars.instanceMatrix.needsUpdate = true;
      sun.position.set(90, 230, -900);
      camPath([-30, 8, 260], [10, 14, 200], [0, 60, 0], [0, 62, 0], ease(lt / 3.28));
      return scene; } });
    // 24) 57.44–59.92 "existe uma pergunta": el viejo candango de espaldas, mirando lo que construyó
    S.push({ t0: 57.44, render(t, lt) {
      gold(true); old.root.visible = true; updMotes(t); oldPose(t);
      old.root.position.set(0, 0.76, 80); old.root.rotation.y = Math.PI / 2;
      camPath([0.45, 1.15, 84.6], [0.35, 1.3, 83.6], [0.2, 8, 40], [0.1, 10, 40], ease(lt / 2.48));
      return scene; } });
    // 25) 59.92–62.16 "conhece a história de quem construiu tudo isso?": primer plano del rostro
    S.push({ t0: 59.92, render(t, lt) {
      gold(true); old.root.visible = true; updMotes(t, 0.5); oldPose(t, { eyeL: 0.7 + 0.1 * Math.sin(t * 1.3), eyeR: 0.7 + 0.1 * Math.sin(t * 1.3) });
      old.root.position.set(0, 0.76, 80); old.root.rotation.y = Math.PI / 2;
      const hp = old.head.getWorldPosition(V()); hp.y += 0.12;
      camPath([hp.x + 0.75, hp.y - 0.08, hp.z - 0.8], [hp.x + 0.95, hp.y - 0.05, hp.z - 1.05], [hp.x - 0.05, hp.y + 0.06, hp.z - 0.12], [hp.x - 0.05, hp.y + 0.09, hp.z - 0.15], ease(lt / 2.24));
      return scene; } });
    // 26) 62.16–64.0 plano final: el hombre chiquito frente al Congreso dorado
    S.push({ t0: 62.16, render(t, lt) {
      gold(true); old.root.visible = true; updMotes(t); oldPose(t);
      old.root.position.set(0, 0.76, 80); old.root.rotation.y = Math.PI / 2;
      camPath([0.9, 1.0, 85.5], [1.3, 1.5, 91], [0.35, 9, 40], [0.3, 12, 30], ease(lt / 1.84));
      return scene; } });
    S.sceneB = { scene };
  }

  // ======================= C) La postal (9.28–13.68)
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3a2a1e);
    lights(scene, { pos: [2, 6, 3], ext: 3, far: 20, int: 2.1, hemi: 1.3, skyC: 0xfff0d8 });
    const wood = tex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = ['#7a4f2c', '#6e4526', '#835832', '#74492a'][i % 4]; c.fillRect(0, i * 64, w, 64); c.fillStyle = 'rgba(40,20,5,0.4)'; c.fillRect(0, i * 64, w, 3); for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(50,25,8,0.18)'; c.fillRect((k * 97 + i * 41) % w, i * 64 + 10 + k * 7, 120, 2); } } });
    add(scene, new THREE.PlaneGeometry(6, 6), toon(0xffffff, { map: wood, noLine: true }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
    // foto sepia de la obra (debajo de la postal)
    const photo = tex(1024, 683, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e9cf9a'); gr.addColorStop(0.55, '#caa06a'); gr.addColorStop(1, '#8a5a32'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // torres en obra con andamios
      c.fillStyle = '#7a5a3a'; for (const x of [560, 640]) { c.fillRect(x, 120, 60, 320); c.strokeStyle = '#5a3e26'; c.lineWidth = 3; for (let y = 120; y < 440; y += 22) { c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x + 74, y); c.stroke(); } for (let xx = x - 14; xx < x + 76; xx += 22) { c.beginPath(); c.moveTo(xx, 110); c.lineTo(xx, 440); c.stroke(); } }
      c.strokeStyle = '#4a321e'; c.lineWidth = 6; c.beginPath(); c.moveTo(300, 440); c.lineTo(300, 90); c.lineTo(470, 90); c.stroke(); c.beginPath(); c.moveTo(440, 90); c.lineTo(440, 200); c.stroke();
      c.fillStyle = '#9a6a3e'; c.fillRect(0, 440, w, h - 440);
      // polvo
      for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(240,210,160,0.12)'; c.beginPath(); c.arc((i * 131) % w, 380 + (i * 37) % 200, 40 + (i % 5) * 20, 0, 7); c.fill(); }
      // siluetas de trabajadores con casco, sombrero y bolsas
      for (let i = 0; i < 14; i++) { const x = 60 + i * 68 + (i % 3) * 9, y = 470 + (i % 4) * 26, s = 1 + (i % 4) * 0.18; c.fillStyle = '#3a2614';
        c.beginPath(); c.arc(x, y - 92 * s, 13 * s, 0, 7); c.fill(); c.fillRect(x - 15 * s, y - 78 * s, 30 * s, 52 * s); c.fillRect(x - 13 * s, y - 28 * s, 11 * s, 40 * s); c.fillRect(x + 2 * s, y - 28 * s, 11 * s, 40 * s);
        c.fillRect(x - 22 * s, y - 74 * s, 8 * s, 40 * s); c.fillRect(x + 14 * s, y - 74 * s, 8 * s, 40 * s);
        if (i % 2) { c.beginPath(); c.ellipse(x, y - 102 * s, 24 * s, 5 * s, 0, 0, 7); c.fill(); } else { c.beginPath(); c.arc(x, y - 98 * s, 15 * s, Math.PI, 0); c.fill(); }
        if (i % 3 === 0) { c.fillStyle = '#5a3e26'; c.beginPath(); c.ellipse(x + 5 * s, y - 108 * s, 26 * s, 12 * s, 0.2, 0, 7); c.fill(); } }
      c.fillStyle = 'rgba(60,35,15,0.25)'; for (let i = 0; i < 1600; i++) c.fillRect((i * 7919) % w, (i * 104729) % h, 2, 2);
      c.strokeStyle = '#f4ead6'; c.lineWidth = 26; c.strokeRect(0, 0, w, h);
    });
    add(scene, new THREE.PlaneGeometry(1.5, 1.0), toon(0xffffff, { map: photo, noLine: true }), [0.02, 0.004, 0.02], [-Math.PI / 2, 0, 0.05]);
    // postal de Brasília en dos mitades (se rompe)
    const drawCard = (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f8fe0'); gr.addColorStop(0.6, '#bfe4ff'); gr.addColorStop(1, '#bfe4ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#5fb04a'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#4a92d8'; c.fillRect(0, h * 0.66, w, h * 0.06);
      c.fillStyle = '#ffffff'; c.fillRect(w * 0.47, h * 0.2, w * 0.035, h * 0.52); c.fillRect(w * 0.515, h * 0.2, w * 0.035, h * 0.52); c.fillRect(w * 0.2, h * 0.66, w * 0.62, h * 0.05);
      c.beginPath(); c.arc(w * 0.32, h * 0.56, w * 0.09, 0, Math.PI); c.fill(); c.beginPath(); c.ellipse(w * 0.7, h * 0.66, w * 0.07, h * 0.06, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#ffd60a'; c.beginPath(); c.arc(w * 0.82, h * 0.18, w * 0.05, 0, 7); c.fill();
      c.font = `bold ${h * 0.13}px "Anton"`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = '#1b3f6b'; c.lineWidth = 8; c.strokeText('BRASÍLIA', w / 2, h * 0.93); c.fillText('BRASÍLIA', w / 2, h * 0.93);
      c.strokeStyle = '#fffaf0'; c.lineWidth = 24; c.strokeRect(0, 0, w, h);
    };
    const tear = Array.from({ length: 13 }, (_, i) => [512 + (i % 2 ? 26 : -22) + Math.sin(i * 2.3) * 14, i * 683 / 12]);
    const half = (left) => tex(1024, 683, (c, w, h) => { drawCard(c, w, h); c.globalCompositeOperation = 'destination-out'; c.beginPath(); if (left) { c.moveTo(w, 0); tear.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(w, h); } else { c.moveTo(0, 0); tear.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(0, h); } c.closePath(); c.fill(); });
    const halves = [true, false].map((left) => { const piv = new THREE.Group(); piv.position.set(left ? -0.75 : 0.75, 0.012, 0); scene.add(piv);
      const m = toon(0xffffff, { map: half(left), transparent: true, noLine: true }); m.depthWrite = true; m.alphaTest = 0.5; m.side = THREE.DoubleSide;
      add(piv, new THREE.PlaneGeometry(1.5, 1.0), m, [left ? 0.75 : -0.75, 0, 0], [-Math.PI / 2, 0, 0]); return piv; });
    const updM = motes(scene, 40, rng(4), [-1, 1, 0.05, 0.8, -0.6, 0.8]);
    // 5) 9.28–11.44 "só que existe um lado dessa história"
    S.push({ t0: 9.28, render(t, lt) {
      halves.forEach((p) => p.rotation.set(0, 0, 0)); updM(t, 0.25);
      camPath([0.35, 1.25, 1.35], [0.1, 1.05, 1.0], [0, 0, 0.05], [0, 0, 0], ease(lt / 2.16));
      return scene; } });
    // 6) 11.44–13.68 "que raramente aparece nos cartões postais": la postal se rompe y aparece la obra
    S.push({ t0: 11.44, render(t, lt) {
      const k = ease((t - 11.6) / 0.9); updM(t, 0.25);
      halves[0].rotation.set(0, 0.25 * k, 1.9 * k); halves[0].position.set(-0.75 - 0.4 * k, 0.012 + 0.2 * k, 0);
      halves[1].rotation.set(0, -0.25 * k, -1.9 * k); halves[1].position.set(0.75 + 0.4 * k, 0.012 + 0.2 * k, 0);
      camPath([0, 1.25, 0.9], [0, 1.0, 0.6], [0, 0, 0.05], [0, 0, 0.05], ease(lt / 2.24));
      return scene; } });
  }

  // ======================= D) La obra: sol fuerte, polvo, barracos, palacios subiendo
  {
    const scene = new THREE.Scene(); const R = rng(17);
    sky(scene, 0x8fc4ee, 0xfff3d6); scene.fog = new THREE.Fog(0xf3dcb4, 120, 700);
    const L = lights(scene, { pos: [60, 140, 80], target: [0, 0, 60], ext: 120, far: 400, int: 2.6, sun: 0xfff4dc, hemi: 1.3, skyC: 0xfff6e0, ground: 0xa0603a });
    redGround(scene, 1200, 0xb8582f, 0.25);
    const cg = congressReal(scene); cg.set(0.55, { scaff: true });
    const cranes = [crane(scene, -58, -66, 80), crane(scene, 52, -58, 70, 0xe8752a), crane(scene, 22, 40, 60)];
    for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) ministry(scene, sx * 92, 120 + i * 62, 0.3 + R() * 0.5);
    for (let i = 0; i < 120; i++) { const a = R() * 6.283, r = 220 + R() * 300; cerTree(scene, Math.cos(a) * r, Math.sin(a) * r, 2 + R(), R); }
    const sun = sunSprite(scene, 160); sun.position.set(30, 260, -500);
    // obreros trabajando cerca de la cámara (zona z 60..80)
    const W0 = 70;
    const diggers = Array.from({ length: 5 }, (_, i) => { const w = worker(i); w.root.position.set(-6 + i * 3.2, 0.76, W0 + (i % 2) * 2.4); w.root.rotation.y = i % 2 ? 0.3 : Math.PI - 0.3; scene.add(w.root); shovel(w); return { w, ph: R() * 6 }; });
    const carriers = Array.from({ length: 4 }, (_, i) => { const w = worker(i + 5); w.root.position.set(-10 + i * 6, 0.76, W0 + 6); scene.add(w.root); sack(w); return { w, ph: R() * 6, x0: -14 + i * 6 }; });
    const pushers = Array.from({ length: 2 }, (_, i) => { const w = worker(i + 9, { hat: 'hard' }); w.root.position.set(4 + i * 5, 0.76, W0 - 4); scene.add(w.root); const wb = wheelbarrow(scene); return { w, wb, ph: R() * 6, x0: -8 + i * 6 }; });
    const piles = [[-14, W0 + 1], [8, W0 - 2], [16, W0 + 4]].map(([x, z]) => add(scene, new THREE.ConeGeometry(2.4, 1.6, 9), toon(0xa85a32), [x, 0.8, z]));
    // mezcladora de concreto
    const mixer = new THREE.Group(); mixer.position.set(-18, 0, W0 - 6); scene.add(mixer); add(mixer, new THREE.BoxGeometry(2.5, 0.6, 1.4), toon(0x4a6a8a), [0, 0.6, 0]);
    const drum = add(mixer, new THREE.CylinderGeometry(0.5, 0.85, 1.6, 12), toon(0xe8752a), [0, 1.6, 0], [0, 0, 1.1]);
    // barracos (alojamientos precarios) en primer plano
    const SH = [];
    for (let i = 0; i < 7; i++) SH.push(shack(scene, -24 + i * 6.5 + (R() - 0.5), 112 + (i % 2) * 2, (R() - 0.5) * 0.15, 1));
    for (let i = 0; i < 6; i++) SH.push(shack(scene, -20 + i * 7, 102, (R() - 0.5) * 0.15, 1));
    const lines = [clothesline(scene, -10, 117), clothesline(scene, 10, 117.5, 4)];
    const tired = worker(2, { hat: 'none', shirt: 0xe8dcc6, skin: 0x8a5a3a, mustache: true }); tired.root.position.set(-2.2, 0.55, 115.6); tired.root.rotation.y = -Math.PI / 2 - 0.4; scene.add(tired.root);
    add(scene, new THREE.BoxGeometry(0.6, 0.42, 0.5), toon(0x7a5a3c), [-2.2, 0.21, 115.6]);
    const tiredHat = strawhat(scene, 1); tiredHat.position.set(-1.6, 0.45, 115.9);
    const sitter2 = worker(6, { hat: 'straw' }); sitter2.root.position.set(4.2, 0.55, 115.2); sitter2.root.rotation.y = -Math.PI / 2 + 0.3; scene.add(sitter2.root); add(scene, new THREE.BoxGeometry(0.6, 0.42, 0.5), toon(0x6e5236), [4.2, 0.21, 115.2]);
    const updDust = dustCloud(scene, 30, R, () => V((R() - 0.5) * 60, 0, W0 - 10 + R() * 30), { size: 6, opacity: 0.4, speed: 0.12, rise: 2.5, drift: 6 });
    const updHeat = motes(scene, 120, R, [-20, 20, 0.5, 10, W0 - 5, W0 + 20]);
    // andamio con tablón que se cae (accidente)
    const sc2 = new THREE.Group(); sc2.position.set(36, 0, 50); scene.add(sc2); const sm = toon(0x6b5a44);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) add(sc2, new THREE.BoxGeometry(0.22, 4, 0.22), sm, [i * 3 - 6, 2 + j * 4, 0]);
    for (let j = 1; j < 5; j++) add(sc2, new THREE.BoxGeometry(13, 0.25, 1.4), toon(0x8a6a44), [0, j * 4, 0.4]);
    for (let j = 1; j < 5; j++) add(sc2, new THREE.BoxGeometry(14, 0.5, 6), toon(0x9a9284), [0, j * 4 - 0.2, -4]); for (const x of [-6.5, -2, 2, 6.5]) for (const z of [-6.5, -1.5]) add(sc2, new THREE.BoxGeometry(0.6, 16, 0.6), toon(0x8a8274), [x, 8, z]);
    const plank = new THREE.Group(); sc2.add(plank); add(plank, new THREE.BoxGeometry(3.2, 0.22, 0.6), toon(0x9a7a52), [0, 0, 0]);
    const bricks = Array.from({ length: 10 }, (_, i) => add(sc2, new THREE.BoxGeometry(0.4, 0.2, 0.2), toon(0xc0533a), [0, 0, 0]));
    const scW = [0, 1, 2].map((i) => { const w = worker(i + 2, { hat: 'hard' }); w.root.position.set(-3 + i * 2.6, 0.76, 4.5); w.root.rotation.y = -Math.PI / 2 + (i - 1) * 0.3; sc2.add(w.root); return w; });
    const top1 = worker(4, { hat: 'hard' }); top1.root.position.set(-2, 16.9, 0.4); top1.root.rotation.y = Math.PI / 2; sc2.add(top1.root);
    const fallDust = dustCloud(sc2, 14, R, () => V((R() - 0.5) * 5, 0, 3 + (R() - 0.5) * 3), { size: 3, opacity: 0.7, speed: 0.9, rise: 1.5, drift: 4 });
    const work = (t) => {
      diggers.forEach(({ w, ph }) => { const c = (Math.sin(t * 4 + ph) + 1) / 2; applyPose(w, mkPose({ rsz: lerp(0.4, 1.2, c), rez: lerp(1.1, 0.3, c), lsz: lerp(0.5, 1.1, c), lez: 0.6, hp: -0.4, browUp: 0.2, mouth: 0.15 })); w.torso.rotation.z = -lerp(0.2, 0.7, c); legs(w, lerp(0.1, 0.5, c), lerp(-0.2, -0.8, c)); w.root.position.y = 0.76 - c * 0.1; });
      carriers.forEach(({ w, ph, x0 }) => { w.root.position.x = x0 + ((t * 1.3 + ph * 3) % 26); w.root.rotation.y = 0; walk(w, t * 5 + ph, 0.7, { lsz: 2.6, lez: 1.6, hp: -0.2 }); w.root.position.y = 0.76 + Math.abs(Math.sin(t * 5 + ph)) * 0.03; });
      pushers.forEach(({ w, wb, ph, x0 }) => { const x = x0 + ((t * 1.1 + ph * 3) % 22); w.root.position.x = x; w.root.rotation.y = 0; walk(w, t * 5 + ph, 0.7, { lsz: 0.75, rsz: 0.75, lez: 0.2, rez: 0.2, hp: -0.25 }); w.torso.rotation.z = -0.3; wb.position.set(x + 1.05, 0, w.root.position.z); });
      drum.rotation.y = t * 3; cranes.forEach((c, i) => c.set(t, 1, i * 2)); lines.forEach(f => f(t));
      applyPose(tired, mkPose({ lsz: 0.6, rsz: 0.5, lez: 1.6, rez: 1.3, hp: -0.18, eyeL: 0.35, eyeR: 0.35, brow: -0.4, mouth: 0.1 })); tired.torso.rotation.z = -0.45; legs(tired, 1.45, -1.5);
      applyPose(sitter2, mkPose({ lsz: 0.4, rsz: 0.4, lez: 1.2, rez: 1.2, hp: -0.3, eyeL: 0.5, eyeR: 0.5 })); sitter2.torso.rotation.z = -0.35; legs(sitter2, 1.45, -1.5);
      applyPose(top1, mkPose({ lsz: 0.4, rsz: 1.3, rez: 0.6 })); legs(top1, 0, -0.1);
      scW.forEach((w) => { applyPose(w, mkPose({ lsz: 0.3, rsz: 0.3, hp: 0.1 })); legs(w, 0, -0.1); });
    };
    const plankAt = (t) => { // el tablón se cae del 4º piso a las 36.9
      const k = clamp((t - 36.9) / 0.75, 0, 1); const y = 16.15 - 15.9 * k * k;
      plank.position.set(2 + k * 1.2, y, 0.6 + k * 3.2); plank.rotation.set(k * 2.2, 0, k * 1.4);
      bricks.forEach((b, i) => { const kk = clamp((t - 36.9 - i * 0.03) / 0.7, 0, 1); b.position.set(2 + (i % 5 - 2) * 0.35 + kk * (i - 5) * 0.4, 16.4 + (i > 4 ? 0.2 : 0) - 16.2 * kk * kk, 0.5 + kk * (2.5 + (i % 3))); b.rotation.set(kk * i, kk * 2, 0); });
      return k;
    };
    plankAt(0);
    // 13) 31.44–34.32 "em meio à poeira e a jornadas exaustivas"
    S.push({ t0: 31.44, render(t, lt) {
      work(t); updDust(t); updHeat(t); plankAt(0);
      camPath([-10, 1.6, W0 + 9], [-3, 2.0, W0 + 7.5], [0, 1.6, W0], [3, 2.2, W0 - 2], ease(lt / 2.88));
      return scene; } });
    // 14) 34.32–36.56 "muitos enfrentaram alojamentos precários": barracos y rostro cansado
    S.push({ t0: 34.32, render(t, lt) {
      work(t); updDust(t); updHeat(t);
      const hp = tired.head.getWorldPosition(V()); hp.y += 0.1;
      const k = ease(lt / 2.24);
      camPath([12, 2.6, 132], [hp.x - 0.3, hp.y - 0.12, hp.z + 1.15], [-2, 1.4, 116], [hp.x, hp.y - 0.02, hp.z], k);
      return scene; },
      overlay(t) { if (t > 34.7 && t < 35.9) labelAt('ALOJAMENTOS PRECÁRIOS', V(8, 3.0, 113), 60, -260, sstep(34.7, 35.0, t) * (1 - sstep(35.7, 35.9, t)), { color: '#ffb15c' }); },
    });
    // 15) 36.56–38.08 "e acidentes nas obras": el tablón se cae
    S.push({ t0: 36.56, render(t, lt) {
      work(t); updHeat(t); const k = plankAt(t);
      scW.forEach((w, i) => { const r = sstep(36.95, 37.2, t); applyPose(w, mkPose({ lsz: lerp(0.3, 2.4, r), rsz: lerp(0.3, 2.2, r), lez: lerp(0.3, 1.6, r), rez: lerp(0.3, 1.6, r), hp: lerp(0.1, 0.7, r), browUp: r, mouth: 0.5 * r })); legs(w, r * 0.3, -r * 0.8); w.root.position.x = -3 + i * 2.6 + (i - 1) * 1.6 * r; w.root.position.z = 4.5 + r * 1.2; });
      applyPose(top1, mkPose({ lsz: 1.4, rsz: 1.6, lez: 0.3, rez: 0.3, hp: -0.5, browUp: 1, mouth: 0.5 })); top1.torso.rotation.z = -0.4;
      fallDust(t, t > 37.62 ? clamp(1 - (t - 37.62) / 0.6, 0, 1) : 0);
      camPath([47, 1.5, 68], [45, 1.7, 65], [37, 10, 50], [36, 5, 52], ease(lt / 1.52));
      if (t > 37.62) shakeCam(camera, t, 0.25 * Math.max(0, 1 - (t - 37.62) / 0.4));
      return scene; },
      overlay(t) { if (t > 37.62 && t < 37.95) { ctx.g.fillStyle = `rgba(220,40,30,${0.35 * (1 - (t - 37.62) / 0.33)})`; ctx.g.fillRect(0, 0, W, H); } },
    });
    // 16) 38.08–39.6 "enquanto os palácios surgiam": las torres suben con andamios
    S.push({ t0: 38.08, render(t, lt) {
      work(t); updDust(t); plankAt(0);
      cg.set(lerp(0.5, 0.75, ease(lt / 1.52)), { scaff: true });
      camPath([14, 2, 120], [9, 3, 105], [0, 60, -44], [0, 66, -44], ease(lt / 1.52));
      return scene; } });
    // 17) 39.6–42.4 "seus construtores viviam uma realidade muito diferente": palacio vs barraco
    S.push({ t0: 39.6, render(t, lt) {
      work(t); updDust(t); cg.set(0.8, { scaff: false });
      const k = ease(lt / 2.8);
      camPath([-6, 1.6, 129], [-4.5, 2.0, 127], [6, 22, 0], [4, 26, 0], k);
      return scene; },
      overlay(t) {
        labelAt('O PALÁCIO', V(0, 92, -44), 220, 140, sstep(40.0, 40.3, t), { color: '#FFD60A', size: 44 });
        labelAt('A CASA DE QUEM CONSTRUIU', V(-2, 2.6, 116), -230, -330, sstep(40.6, 40.9, t), { color: '#ffb15c', size: 40 });
      },
    });
  }

  // ======================= E) 21 de abril de 1960: inauguración (ciudad sin terminar)
  {
    const scene = new THREE.Scene(); const R = rng(23);
    sky(scene, 0x4a78c8, 0xffc48a); scene.fog = new THREE.Fog(0xffd2a4, 200, 1400);
    lights(scene, { pos: [-160, 120, 260], target: [0, 0, 100], ext: 220, far: 700, int: 2.2, sun: 0xffd8a8, hemi: 1.35, skyC: 0xffe6c8 });
    redGround(scene, 3000, 0xb8582f, 0.2);
    add(scene, new THREE.PlaneGeometry(90, 700), toon(0x7fae4a, { noLine: true }), [0, 0.25, 380], [-Math.PI / 2, 0, 0]).castShadow = false;
    for (const sx of [-1, 1]) add(scene, new THREE.PlaneGeometry(24, 700), toon(0x55575c, { noLine: true }), [sx * 57, 0.27, 380], [-Math.PI / 2, 0, 0]).castShadow = false;
    add(scene, new THREE.PlaneGeometry(3000, 1400), toon(0x3d8fd0, { noLine: true }), [0, 0.15, -900], [-Math.PI / 2, 0, 0]).castShadow = false;
    const cg = congressReal(scene, { pool: true }); cg.set(1);
    for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) ministry(scene, sx * 92, 110 + i * 62, (i + (sx > 0 ? 1 : 0)) % 3 === 0 ? 0.55 : 1);
    const cranes = [crane(scene, 140, 260, 70), crane(scene, -150, 380, 60, 0xe8752a), crane(scene, 150, 500, 65)];
    // calle sin terminar al costado: tierra, charcos, esqueletos
    for (let i = 0; i < 5; i++) ministry(scene, 220 + (i % 2) * 40, 120 + i * 70, 0.25 + 0.15 * i);
    const puddles = Array.from({ length: 8 }, (_, i) => add(scene, new THREE.CircleGeometry(2 + R() * 3, 16), toon(0x6f8fa8, { noLine: true }), [175 + R() * 20, 0.08, 150 + i * 40], [-Math.PI / 2, 0, 0]));
    const truck = truck50(0x8a9a7a, { sideH: 0.82 }); truck.root.scale.setScalar(2.0); truck.root.rotation.y = Math.PI / 2; scene.add(truck.root);
    { const [bx0, bx1] = truck.bed; for (let i = 0; i < 10; i++) add(truck.root, new THREE.CapsuleGeometry(0.2, 0.42, 4, 8), toon(0xd8c8a0), [bx0 + 0.5 + (i % 5) * 0.42, truck.floor + 0.28 + Math.floor(i / 5) * 0.3, -0.6 + (i % 2) * 0.35], [Math.PI / 2, 0, 0.1 * i]);
      for (let k = 0; k < 3; k++) { const w = worker(k + 30, { hat: k === 1 ? 'straw' : 'hard' }); w.root.position.set(bx0 + 0.5 + k * 0.9, truck.floor + 0.82, 0.55); w.root.rotation.y = Math.PI; truck.root.add(w.root); applyPose(w, mkPose({ lsz: 0.5, rsz: 0.6, lez: 0.8, rez: 0.8 })); legs(w, 0, -0.1); } }
    // gente y banderas
    const updCrowd = crowd(scene, R, 260, [-44, 44, 180, 300], { face: -Math.PI / 2 });
    const nearP = Array.from({ length: 22 }, (_, i) => { const w = worker(i, { hat: i % 4 === 0 ? 'straw' : null, shirt: [0xe74c3c, 0x2e86de, 0xf1c40f, 0x27ae60, 0xf0ece0, 0xe67e22][i % 6], hair: [0x1e140c, 0x3a2a1a, 0x111111][i % 3] }); w.root.position.set(-28 + (i % 11) * 5.4 + R() * 1.5, 0.76, 328 + Math.floor(i / 11) * 7 + R() * 2); w.root.rotation.y = Math.PI / 2 + (R() - 0.5) * 0.6; scene.add(w.root); return { w, ph: R() * 6 }; });
    const updCrowdNear = (t, cheer) => nearP.forEach(({ w, ph }, i) => { const u = Math.sin(t * 7 + ph); applyPose(w, mkPose({ lsz: lerp(0.15, 2.7 + 0.2 * u, cheer * (i % 3 ? 1 : 0.5)), rsz: lerp(0.15, 2.6 - 0.2 * u, cheer), lsx: -0.25, rsx: 0.25, lez: 0.3, rez: 0.3, hp: 0.35 * cheer, mouth: 0.4 * cheer, browUp: cheer })); legs(w, 0, -0.1); w.root.position.y = 0.76 + cheer * Math.abs(Math.sin(t * 6 + ph)) * 0.1; });
    const flags = []; for (let i = 0; i < 9; i++) { const f = flagBR(6, 4); const pole = new THREE.Group(); pole.position.set(-40 + i * 10, 0, 170); scene.add(pole); add(pole, new THREE.CylinderGeometry(0.15, 0.2, 14, 8), toon(0xdddddd), [0, 7, 0]); f.group.position.y = 12; pole.add(f.group); flags.push(f); }
    const handFlags = []; for (let i = 0; i < 10; i++) { const f = flagBR(1.4, 0.95); const p = new THREE.Group(); p.position.set(-26 + i * 5.8, 0, 335 + (i % 3)); scene.add(p); add(p, new THREE.CylinderGeometry(0.03, 0.03, 3, 6), toon(0x6b4a2f), [0, 1.5, 0]); f.group.position.y = 2.6; p.add(f.group); handFlags.push({ f, p, ph: R() * 6 }); }
    const fw = fireworks(scene, R, 14, [-120, 120, 120, 220, -60, 60]);
    const confM = [0xffd60a, 0x009c3b, 0x2f6fd0, 0xffffff, 0xe0262b].map(c => toon(c, { side: THREE.DoubleSide, noLine: true }));
    const conf = Array.from({ length: 160 }, (_, i) => { const m = add(scene, new THREE.PlaneGeometry(0.35, 0.2), confM[i % 5], [0, 0, 0]); m.castShadow = false; return { m, x: (R() - 0.5) * 60, z: 300 + R() * 50, ph: R() * 6, sp: 1.5 + R() }; });
    const updConf = (t, on) => conf.forEach((c) => { c.m.visible = on; const y = 18 - ((t * c.sp + c.ph * 3) % 18); c.m.position.set(c.x + Math.sin(t * 2 + c.ph) * 1.5, y, c.z); c.m.rotation.set(t * 3 + c.ph, t * 2, 0); });
    const common = (t, cheer) => { flags.forEach((f, i) => f.update(t + i)); handFlags.forEach(({ f, p, ph }) => { f.update(t + ph); p.rotation.z = Math.sin(t * 3 + ph) * 0.25; }); cranes.forEach((c, i) => c.set(t, 1.6, i)); updCrowd(t, cheer); updCrowdNear(t, cheer); };
    // 18) 42.4–45.52 "até que em 21 de abril de 1960"
    S.push({ t0: 42.4, render(t, lt) {
      common(t, sstep(43.0, 43.6, t)); fw(t, sstep(43.2, 43.5, t)); updConf(t, false); truck.root.visible = false;
      camPath([-20, 14, 380], [-8, 22, 360], [0, 40, 0], [0, 50, 0], ease(lt / 3.12));
      return scene; } });
    // 19) 45.52–47.12 "Brasília foi inaugurada": festa
    S.push({ t0: 45.52, render(t, lt) {
      common(t, 1); fw(t, 1); updConf(t, true); truck.root.visible = false;
      camPath([6, 2.2, 356], [2, 3.0, 352], [0, 14, 250], [0, 22, 240], ease(lt / 1.6));
      return scene; } });
    // 20) 47.12–50.0 "mas a cidade ainda não estava completamente pronta"
    S.push({ t0: 47.12, render(t, lt) {
      common(t, 0.6); fw(t, 0.6); updConf(t, false);
      truck.root.visible = true; truck.root.position.set(184, 0, 360 - lt * 8); truck.wheels.forEach(w => { w.rotation.z = -lt * 8 / 1.0; });
      camPath([150, 4, 420], [160, 8, 400], [200, 14, 250], [210, 22, 230], ease(lt / 2.88));
      return scene; },
      overlay(t) { labelAt('AINDA EM OBRAS', V(220, 30, 190), -150, 260, sstep(47.6, 47.9, t), { color: '#ffb15c', size: 42 }); },
    });
  }
  return S;
}
