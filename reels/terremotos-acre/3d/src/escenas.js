// Escenas 3D low-poly del reel "Terremotos en Acre".
import { THREE, W, H, toon, add, V, clamp, lerp, sstep, ease, easeOut, rng, sky, lights, canvasTex } from './base.js';
import { person, mkPose, applyPose, basic } from './modelos.js';
import { palm, building, PAL } from './mundo.js';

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

export function escenas(ctx) {
  const { camera, labelAt, label, g, bigText, fitSize, project } = ctx;
  const S = [];

  // ======================= 1) Calle de Tarauacá (inicio y final)
  {
    const scene = new THREE.Scene(); const R = rng(5);
    sky(scene, 0x3d95e6, 0xd8eefa); scene.fog = new THREE.Fog(0xd8eefa, 60, 220);
    lights(scene, { pos: [18, 30, 12], ext: 40, far: 120, int: 2.4 });
    ground(scene, 300, 300, 10, 0x7fb24e);
    add(scene, new THREE.PlaneGeometry(10, 200), toon(0xb8734a, { noLine: true }), [0, 0.02, -40], [-Math.PI / 2, 0, 0]).castShadow = false;
    for (const x of [-6.2, 6.2]) add(scene, new THREE.BoxGeometry(2.4, 0.15, 200), toon(0xd6d0c2), [x, 0.075, -40]).castShadow = false;
    const HC = [0xf6d77e, 0x9fd8c4, 0xf2a48a, 0x9cc6ea, 0xc9b3e0, 0xf3e6cf, 0xb8dc8f, 0xf0bfc8];
    const houses = [];
    for (const sg of [-1, 1]) for (let i = 0; i < 10; i++) {
      const z = 20 - i * 9, x = sg * 11;
      const b = building(scene, x, z, 7.4, 6.4, 1, HC[(i * 3 + (sg > 0 ? 1 : 0)) % HC.length], sg > 0 ? -Math.PI / 2 : Math.PI / 2, 'tile');
      houses.push(b);
    }
    for (let i = 0; i < 8; i++) for (const sg of [-1, 1]) palm(scene, sg * 7.8, 16 - i * 11 + sg * 2, 0.85);
    for (let i = 0; i < 40; i++) jtree(scene, (R() < 0.5 ? -1 : 1) * (20 + R() * 30), 20 - R() * 140, 1.4, R);
    // postes de luz con cables
    const poles = [];
    for (let i = 0; i < 7; i++) { const z = 18 - i * 13; const p = new THREE.Group(); p.position.set(5.6, 0, z); scene.add(p); add(p, new THREE.CylinderGeometry(0.1, 0.13, 7, 8), toon(0x8a8178), [0, 3.5, 0]); add(p, new THREE.BoxGeometry(0.12, 0.12, 1.6), toon(0x8a8178), [0, 6.6, 0]); poles.push(p); }
    const cableM = toon(0x1e1e1e, { noLine: true });
    const cables = [];
    for (let i = 0; i < 6; i++) for (const dz of [-0.7, 0.7]) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), cableM); scene.add(m); cables.push({ m, i, dz, key: null });
    }
    // cables que se balancean (sw = amplitud del balanceo; 0 = quietos como antes)
    const setCables = (t, sw) => cables.forEach((cb, j) => {
      const key = sw === 0 ? 'q' : t; if (cb.key === key) return; cb.key = key;
      const { i, dz } = cb; const a = V(5.6 + dz * 0.6, 6.7, 18 - i * 13), b = V(5.6 + dz * 0.6, 6.7, 18 - (i + 1) * 13);
      const pa = poles[i] ? poles[i].rotation.x : 0, pb = poles[i + 1] ? poles[i + 1].rotation.x : 0;
      if (sw) { a.z += pa * 6.7; a.y -= Math.abs(pa) * 0.5; b.z += pb * 6.7; b.y -= Math.abs(pb) * 0.5; }
      const mid = a.clone().lerp(b, 0.5).add(V(Math.sin(t * 5.3 + j * 0.9) * 0.9 * sw, -0.8 - Math.abs(Math.sin(t * 4.1 + j)) * 0.5 * sw, 0));
      const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.6).setY(lerp(a.y, mid.y, 0.8)), mid, b.clone().lerp(mid, 0.6).setY(lerp(b.y, mid.y, 0.8)), b]);
      cb.m.geometry.dispose(); cb.m.geometry = new THREE.TubeGeometry(c, 24, 0.025, 4);
    });
    setCables(0, 0);
    // gente que se detiene y mira alrededor
    const ppl = [
      { o: { shirt: 0xe74c3c, pants: 0x2c3e50, skin: 0x8a5a3a }, p: [-2.2, 6], ry: -1.2 },
      { o: { shirt: 0x2e86de, pants: 0x34495e, skin: 0xc08a5c, hairStyle: 'long', hair: 0x1a1a1a }, p: [1.6, 3], ry: -2.0 },
      { o: { shirt: 0xf1c40f, pants: 0x1d2b3a, skin: 0x6b4430, mustache: true }, p: [-5.8, -2], ry: 0.2 },
      { o: { shirt: 0x27ae60, pants: 0x3b3b3b, skin: 0xd8a47f, hairStyle: 'bun', hair: 0x4a2a14 }, p: [6.0, -6], ry: -2.8 },
    ].map(({ o, p, ry }, i) => { const f = figure(o); f.root.position.set(p[0], 0.76, p[1]); f.root.rotation.y = ry; f.root.scale.setScalar(1.6); scene.add(f.root); return { f, ry, i, p }; });
    // ---- temblor fuerte del primer plano: grieta en la calle, cascotes, polvo al sol
    const fx = new THREE.Group(); scene.add(fx);
    const CW = 512, CH = 2048, CX = (x) => (x / CW - 0.5) * 6, CZ = (y) => -18 + (y / CH) * 32;
    const cc = document.createElement('canvas'); cc.width = CW; cc.height = CH; const cg = cc.getContext('2d');
    const crTex = new THREE.CanvasTexture(cc); crTex.colorSpace = THREE.SRGBColorSpace; crTex.anisotropy = 8;
    const Rc = rng(21); const cMain = crackPath(Rc, 230, 120, Math.PI / 2, 1900, 46).map(([x, y], i, a) => [x + (256 - a[a.length - 1][0]) * (i / (a.length - 1)) * 0.85, y]);
    const cBr = [crackPath(Rc, ...cMain[14], 2.4, 420, 12), crackPath(Rc, ...cMain[24], 0.5, 380, 11), crackPath(Rc, ...cMain[33], 2.6, 360, 10), crackPath(Rc, ...cMain[40], 0.7, 300, 9)];
    let crLast = -1;
    const paintRoadCrack = (k) => {
      k = Math.round(k * 90) / 90; if (k === crLast) return; crLast = k;
      cg.clearRect(0, 0, CW, CH);
      const wide = 22 + 40 * sstep(0.2, 1, k);
      drawCrack(cg, cMain, k, wide + 12, 'rgba(120,70,40,0.85)');
      drawCrack(cg, cMain, k, wide, '#160d08');
      cBr.forEach((b, i) => { const kb = (k - 0.25 - i * 0.12) * 2.4; drawCrack(cg, b, kb, wide * 0.55 + 6, 'rgba(120,70,40,0.8)'); drawCrack(cg, b, kb, wide * 0.5, '#160d08'); });
      crTex.needsUpdate = true;
    };
    paintRoadCrack(0);
    add(fx, new THREE.PlaneGeometry(6, 32), toon(0xffffff, { map: crTex, transparent: true, noLine: true }), [0, 0.04, -2], [-Math.PI / 2, 0, 0]).castShadow = false;
    const crackAt = (u) => { const f = u * (cMain.length - 1), i = Math.min(cMain.length - 2, Math.floor(f)), w = f - i; return V(CX(lerp(cMain[i][0], cMain[i + 1][0], w)), 0, CZ(lerp(cMain[i][1], cMain[i + 1][1], w))); };
    const CR0 = -1.1, CR1 = 1.6; // la grieta avanza hacia la cámara
    const crackK = (t) => ease((t - CR0) / (CR1 - CR0));
    const rockM = [toon(0x7a5a44), toon(0x5e4636), toon(0x9a7a5c)];
    const rocks = Array.from({ length: 34 }, (_, i) => { const u = 0.06 + 0.9 * (i / 34) + (R() - 0.5) * 0.02; const b = crackAt(u); b.x += (R() < 0.5 ? -1 : 1) * (0.25 + R() * 0.4);
      const m = add(fx, new THREE.DodecahedronGeometry(0.05 + R() * 0.08, 0), rockM[i % 3], [b.x, 0.1, b.z], [R() * 3, R() * 3, R() * 3]); return { m, b, u, ph: R() * 6, sp: 9 + R() * 6 }; });
    const dustTex = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,236,200,0.95)'); gr.addColorStop(0.45, 'rgba(236,200,150,0.55)'); gr.addColorStop(1, 'rgba(220,180,130,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const dust = Array.from({ length: 46 }, (_, i) => {
      const fromCrack = i < 30; const u = fromCrack ? 0.05 + 0.9 * R() : 0;
      const b = fromCrack ? crackAt(u) : V((R() < 0.5 ? -1 : 1) * (7.5 + R() * 1.5), 0, 14 - R() * 60);
      const mat = new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false, opacity: 0, color: new THREE.Color().setHSL(0.09, 0.45, 0.72 + R() * 0.15) });
      mat.userData.outlineParameters = { visible: false };
      const sp = new THREE.Sprite(mat); fx.add(sp);
      return { sp, b, t0: fromCrack ? CR0 + u * (CR1 - CR0) + R() * 0.3 : 0.1 + R() * 1.2, sz: (fromCrack ? 1.6 : 2.6) + R() * 1.6, dx: (R() - 0.5) * 1.2, rise: 0.8 + R() * 1.2 };
    });
    // sol bajo al fondo de la calle: el polvo brilla a contraluz
    const sunTex = canvasTex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.18, 'rgba(255,226,150,0.9)'); gr.addColorStop(0.5, 'rgba(255,190,110,0.25)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const sunM = new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); sunM.userData.outlineParameters = { visible: false };
    const sunS = new THREE.Sprite(sunM); sunS.position.set(-14, 30, -170); sunS.scale.setScalar(70); fx.add(sunS);
    const quake = (t) => {
      paintRoadCrack(crackK(t));
      const kc = crackK(t);
      rocks.forEach((r) => { const on = sstep(r.u - 0.04, r.u + 0.02, kc); r.m.visible = on > 0; r.m.scale.setScalar(Math.max(0.01, on));
        r.m.position.set(r.b.x + Math.sin(t * 7 + r.ph) * 0.05, 0.08 + Math.abs(Math.sin(t * r.sp + r.ph)) * 0.35 * on, r.b.z); r.m.rotation.x += 0; r.m.rotation.set(t * 3 + r.ph, t * 2 + r.ph, 0); });
      dust.forEach((d) => { const a = t - d.t0; const v = a > 0 ? clamp(a / 0.35, 0, 1) * (1 - clamp((a - 1.6) / 1.2, 0, 1)) : 0;
        d.sp.material.opacity = v * 0.5; d.sp.visible = v > 0.01;
        const g = clamp(a, 0, 3), sc = d.sz * (0.5 + Math.min(g, 1.6) * 0.4); d.sp.position.set(d.b.x + d.dx * g, sc * 0.42 + d.rise * g, d.b.z); d.sp.scale.setScalar(sc); });
    };
    const street = (t, amp) => {
      houses.forEach((b, i) => { b.rotation.z = Math.sin(t * 23 + i) * 0.012 * amp; b.position.y = Math.abs(Math.sin(t * 31 + i)) * 0.04 * amp; });
      poles.forEach((p, i) => { p.rotation.x = Math.sin(t * 9 + i) * 0.03 * amp; });
      ppl.forEach(({ f, ry, i, p }) => {
        f.root.position.set(p[0], 0.76, p[1]);
        applyPose(f, mkPose({ lsz: 0.7 + 0.12 * Math.sin(t * 9 + i), rsz: 0.7 + 0.12 * Math.sin(t * 8 + i), lsx: 0.25, rsx: -0.25, lez: 0.9, rez: 0.9, hy: 0.6 * Math.sin(t * 2.2 + i * 2) * amp, browUp: 1, mouth: 0.3 * amp }));
        legs(f, 0, -0.1); f.root.rotation.y = ry + Math.sin(t * 1.5 + i) * 0.2 * amp;
      });
    };
    S.push({
      t0: 0, noPunch: true,
      render(t, lt) {
        fx.visible = true;
        street(t, 2.2);
        poles.forEach((p, i) => { p.rotation.x = Math.sin(t * 5.5 + i * 1.3) * 0.07; p.rotation.z = Math.sin(t * 4.3 + i) * 0.03; });
        setCables(t, 1);
        quake(t);
        // gente agarrándose entre sí, medio agachada, mirando el suelo con miedo
        const kc = crackK(t);
        const crouch = (f, x, z, ry, q, kn) => { f.root.position.set(x, 0.76 - 0.14 * kn, z); f.root.rotation.y = ry; applyPose(f, mkPose(q)); legs(f, 0.35 * kn, -0.75 * kn); f.torso.rotation.z = -0.25 * kn; };
        const wob = (i) => 0.06 * Math.sin(t * 11 + i);
        const look = (i) => -0.55 - 0.1 * Math.sin(t * 3 + i);
        const [A, B, C, D] = ppl.map((o) => o.f);
        crouch(A, -2.05, 4.6, -Math.PI / 2 + 0.25, { lsz: 0.35, lsx: 1.25 + wob(1), lez: 1.2, rsz: 0.9 + wob(2), rsx: 0.2, rez: 1.4, hp: look(1), hy: -0.25, browUp: 1, mouth: 0.45 }, 1);
        crouch(B, -1.15, 4.6, -Math.PI / 2 - 0.25, { rsz: 0.35, rsx: -1.25 + wob(3), rez: 1.2, lsz: 0.9 + wob(4), lsx: -0.2, lez: 1.4, hp: look(2), hy: 0.25, browUp: 1, mouth: 0.5 }, 1);
        crouch(C, 2.0, 2.6, -Math.PI / 2 - 0.35, { lsz: 0.35, lsx: 1.2 + wob(5), lez: 1.2, rsz: 0.6, rsx: -1.0 + wob(6), rez: 0.4, hp: look(3), hy: 0.35, browUp: 1, mouth: 0.5 }, 1);
        crouch(D, 2.95, 2.4, -Math.PI / 2 - 0.1, { rsz: 0.35, rsx: -1.25 + wob(7), rez: 1.2, lsz: 1.0 + wob(8), lsx: -0.25, lez: 1.0, hp: look(4), hy: -0.1, browUp: 1, mouth: 0.4 }, 1);
        const k = ease(lt / 2.4); cameraLook(camera, V(lerp(0.3, 0.5, k), lerp(4.6, 3.9, k), lerp(17.5, 15, k)), V(0.45, lerp(1.4, 1.3, k), -2));
        shakeCam(camera, t, 0.11);
        return scene;
      },
      overlay(t) { labelAt('TARAUACÁ (ACRE)', V(0, 3.4, -18), 160, 360, fadeIn(t, 0.4), { color: '#ffb15c' }); },
    });
    S.push({
      t0: 61.75,
      render(t, lt) {
        fx.visible = false; setCables(0, 0); poles.forEach((p) => { p.rotation.z = 0; });
        street(t, 0.6);
        const k = ease(lt / 1.85); cameraLook(camera, V(lerp(0.4, -0.6, k), lerp(4.5, 3.4, k), lerp(16, 19, k)), V(0, 2.4, -10));
        shakeCam(camera, t, 0.05);
        return scene;
      },
    });
  }

  // ======================= 2) El vaso que tiembla y no se cae + grieta en la pared
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe8dcc6);
    lights(scene, { pos: [3, 6, 5], ext: 3, far: 20, int: 2.0, hemi: 1.35, skyC: 0xfff3e0 });
    // mesa de madera
    add(scene, new THREE.BoxGeometry(3, 0.08, 1.6), toon(0x9a6a3c), [0, 0.71, 0]);
    // pared con grieta (canvas que se dibuja de a poco)
    const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 768; const wg = wc.getContext('2d');
    const wallTex = new THREE.CanvasTexture(wc); wallTex.colorSpace = THREE.SRGBColorSpace;
    const Rk = rng(11); const main = crackPath(Rk, 360, 0, 1.25, 640, 26);
    const br = [crackPath(Rk, ...main[9], 0.3, 230, 10), crackPath(Rk, ...main[16], 2.4, 200, 9), crackPath(Rk, ...main[21], 0.6, 160, 8)];
    let lastK = -1;
    const paintWall = (k) => {
      k = Math.round(k * 60) / 60; if (k === lastK) return; lastK = k;
      wg.fillStyle = '#efe4cf'; wg.fillRect(0, 0, 1024, 768);
      const R2 = rng(4); for (let i = 0; i < 900; i++) { wg.fillStyle = `rgba(150,120,80,${R2() * 0.06})`; wg.fillRect(R2() * 1024, R2() * 768, 3 + R2() * 6, 3 + R2() * 6); }
      wg.fillStyle = '#d9c7a6'; wg.fillRect(0, 700, 1024, 68); // zócalo
      drawCrack(wg, main, k, 9); br.forEach((b, i) => drawCrack(wg, b, (k - 0.35 - i * 0.12) * 2.2, 5));
      wallTex.needsUpdate = true;
    };
    paintWall(0);
    const oldWall = add(scene, new THREE.PlaneGeometry(4.6, 3.45), toon(0xffffff, { map: wallTex, noLine: true }), [0, 1.9, -0.9]);
    // cuadro en la pared
    const pic = new THREE.Group(); pic.position.set(0.95, 1.95, -0.86); scene.add(pic);
    add(pic, new THREE.BoxGeometry(0.62, 0.46, 0.03), toon(0x5b3a1e), [0, -0.23, 0]);
    add(pic, new THREE.PlaneGeometry(0.52, 0.36), toon(0xffffff, { map: canvasTex(256, 180, (c, w, h) => { c.fillStyle = '#8fc7ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#4f9a3e'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.35); c.lineTo(w * 0.6, h * 0.7); c.lineTo(w * 0.8, h * 0.45); c.lineTo(w, h); c.fill(); c.fillStyle = '#ffd45a'; c.beginPath(); c.arc(w * 0.8, h * 0.22, 18, 0, 7); c.fill(); }), noLine: true }), [0, -0.23, 0.02]);
    // vaso de vidrio con agua
    const glass = new THREE.Group(); glass.position.set(0, 0.75, 0.1); scene.add(glass);
    const gm = toon(0xcfe9f7, { transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    add(glass, new THREE.CylinderGeometry(0.075, 0.062, 0.22, 40, 1, true), gm, [0, 0.11, 0]);
    add(glass, new THREE.CylinderGeometry(0.062, 0.062, 0.015, 40), gm, [0, 0.008, 0]);
    add(glass, new THREE.CylinderGeometry(0.07, 0.062, 0.15, 40, 1, true), toon(0x5fb2e6, { transparent: true, opacity: 0.55, depthWrite: false, noLine: true }), [0, 0.09, 0]);
    const surf = new THREE.RingGeometry(0.0005, 0.0705, 48, 10); surf.rotateX(-Math.PI / 2);
    const water = add(glass, surf, toon(0x7cc4ef, { noLine: true, side: THREE.DoubleSide }), [0, 0.165, 0]);
    const sp = surf.attributes.position, base0 = sp.array.slice();
    // plato y cuchara
    add(scene, new THREE.CylinderGeometry(0.2, 0.13, 0.025, 32), toon(0xf7f7f2), [-0.38, 0.76, 0.05]);
    add(scene, new THREE.CylinderGeometry(0.06, 0.05, 0.12, 20), toon(0xc0533a), [0.55, 0.81, -0.45]);
    // ---- casa de verdad (solo en el primer plano del vaso): cocina al fondo, ventana con sol, cuadro que se tuerce
    const kit = new THREE.Group(); scene.add(kit);
    const Rk2 = rng(31);
    const KZ = -2.0;
    // pared del fondo (con la misma grieta), techo, piso y pared lateral
    add(kit, new THREE.PlaneGeometry(7, 3.4), toon(0xffffff, { map: wallTex, noLine: true }), [0.69, 1.7, KZ]);
    add(kit, new THREE.PlaneGeometry(9, 9), toon(0xf4ecdd, { noLine: true }), [0, 3.1, 1], [Math.PI / 2, 0, 0]);
    const floorTex = canvasTex(512, 512, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#c9a77c' : '#e6d2b0'; c.fillRect(x * 64, y * 64, 64, 64); } c.strokeStyle = 'rgba(90,60,30,0.25)'; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); } });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 3);
    add(kit, new THREE.PlaneGeometry(9, 9), toon(0xffffff, { map: floorTex, noLine: true }), [0, 0, 1], [-Math.PI / 2, 0, 0]);
    add(kit, new THREE.PlaneGeometry(6, 3.4), toon(0xe6d6b8, { noLine: true }), [-2.6, 1.7, 1], [0, Math.PI / 2, 0]);
    // patas de la mesa y una silla
    const legM = toon(0x7a5230);
    for (const [x, z] of [[-1.38, 0.68], [1.38, 0.68], [-1.38, -0.68], [1.38, -0.68]]) add(kit, new THREE.BoxGeometry(0.08, 0.67, 0.08), legM, [x, 0.335, z]);
    const chair = new THREE.Group(); chair.position.set(-1.85, 0, -0.95); kit.add(chair);
    add(chair, new THREE.BoxGeometry(0.5, 0.05, 0.46), toon(0xb07a46), [0, 0.47, 0]);
    add(chair, new THREE.BoxGeometry(0.5, 0.55, 0.05), toon(0xb07a46), [0, 0.76, -0.21]);
    for (const [x, z] of [[-0.22, 0.2], [0.22, 0.2], [-0.22, -0.2], [0.22, -0.2]]) add(chair, new THREE.BoxGeometry(0.05, 0.47, 0.05), legM, [x, 0.235, z]);
    // mesada con puertas, cocina, pileta, heladera y alacenas
    const cab = toon(0x6f9fb8), cabD = toon(0x5b8aa3), top = toon(0xeae6de), metal = toon(0xb9bec4);
    add(kit, new THREE.BoxGeometry(5.0, 0.86, 0.62), cab, [-0.1, 0.43, KZ + 0.32]);
    add(kit, new THREE.BoxGeometry(5.1, 0.05, 0.66), top, [-0.1, 0.885, KZ + 0.33]);
    for (let i = 0; i < 8; i++) { const x = -2.4 + i * 0.6; add(kit, new THREE.BoxGeometry(0.54, 0.7, 0.02), cabD, [x, 0.45, KZ + 0.64]); add(kit, new THREE.BoxGeometry(0.12, 0.025, 0.03), metal, [x, 0.72, KZ + 0.66]); }
    // anafe con ollas
    add(kit, new THREE.BoxGeometry(0.7, 0.04, 0.5), toon(0x2b2b2b), [1.05, 0.93, KZ + 0.32]);
    const pot = new THREE.Group(); pot.position.set(0.9, 0.95, KZ + 0.3); kit.add(pot);
    add(pot, new THREE.CylinderGeometry(0.16, 0.15, 0.2, 24), toon(0xd94f3d), [0, 0.1, 0]); add(pot, new THREE.CylinderGeometry(0.165, 0.165, 0.02, 24), toon(0xb8402f), [0, 0.21, 0]);
    const kettle = new THREE.Group(); kettle.position.set(1.25, 0.95, KZ + 0.35); kit.add(kettle);
    add(kettle, new THREE.SphereGeometry(0.12, 18, 12), toon(0xf2c14e), [0, 0.1, 0], [0, 0, 0], [1, 0.85, 1]); add(kettle, new THREE.CylinderGeometry(0.015, 0.02, 0.12, 8), toon(0xf2c14e), [0.13, 0.15, 0], [0, 0, -0.8]);
    // pileta bajo la ventana
    add(kit, new THREE.BoxGeometry(0.6, 0.02, 0.4), metal, [-1.25, 0.915, KZ + 0.3]);
    add(kit, new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), metal, [-1.25, 1.05, KZ + 0.08]);
    // frascos y frutero (tiemblan)
    const jars = [];
    for (let i = 0; i < 4; i++) { const j = add(kit, new THREE.CylinderGeometry(0.06, 0.06, 0.16 + i * 0.03, 16), toon([0xe8b04a, 0x9c5b2e, 0x6aa84f, 0xd8d0c0][i]), [-0.55 + i * 0.15, 0.99 + i * 0.015, KZ + 0.2]); jars.push(j); }
    const bowl = add(kit, new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(0x8fbcd4, { side: THREE.DoubleSide }), [0.25, 1.06, KZ + 0.35]);
    const fruits = [[0x3f9a3e, 0.2, 0.32], [0xf2c14e, 0.3, 0.38], [0xe2543a, 0.24, 0.42]].map(([c, x, z]) => add(kit, new THREE.SphereGeometry(0.065, 14, 10), toon(c), [x, 1.0, KZ + z]));
    // heladera
    add(kit, new THREE.BoxGeometry(0.85, 1.9, 0.7), toon(0xf4f4f2), [2.65, 0.95, KZ + 0.36]);
    add(kit, new THREE.BoxGeometry(0.03, 0.5, 0.04), metal, [2.3, 1.2, KZ + 0.73]); add(kit, new THREE.BoxGeometry(0.03, 0.3, 0.04), metal, [2.3, 0.5, KZ + 0.73]);
    // alacenas
    for (const x of [-2.2, -1.65, 1.6, 2.15]) { add(kit, new THREE.BoxGeometry(0.54, 0.7, 0.36), cab, [x, 2.4, KZ + 0.18]); add(kit, new THREE.BoxGeometry(0.025, 0.12, 0.03), metal, [x + 0.2, 2.2, KZ + 0.37]); }
    // estante con platos que tiemblan
    add(kit, new THREE.BoxGeometry(1.0, 0.04, 0.22), toon(0x8a5a32), [1.3, 1.62, KZ + 0.11]);
    const plates = []; for (let i = 0; i < 5; i++) plates.push(add(kit, new THREE.CylinderGeometry(0.1, 0.1, 0.015, 20), toon([0xffffff, 0xf0d7a0, 0x9cc6ea][i % 3]), [0.92 + i * 0.19, 1.74, KZ + 0.12], [Math.PI / 2, 0, 0]));
    // ventana con luz del sol
    const winTex = canvasTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc0f0'); gr.addColorStop(1, '#e8f6ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#4f9a3e'; c.beginPath(); c.arc(60, 230, 90, 0, 7); c.arc(200, 250, 80, 0, 7); c.fill(); c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(190, 60, 34, 0, 7); c.fill(); });
    add(kit, new THREE.PlaneGeometry(1.0, 0.9), basic(0xffffff, {}), [-1.25, 1.6, KZ + 0.01]).material.map = winTex;
    const frameM = toon(0xffffff);
    for (const [x, y, w, h] of [[-1.25, 2.08, 1.1, 0.07], [-1.25, 1.12, 1.1, 0.07], [-1.78, 1.6, 0.07, 1.0], [-0.72, 1.6, 0.07, 1.0], [-1.25, 1.6, 0.04, 0.9], [-1.25, 1.6, 1.0, 0.04]]) add(kit, new THREE.BoxGeometry(w, h, 0.05), frameM, [x, y, KZ + 0.03]);
    const curtains = [-1.88, -0.62].map((x) => { const c = new THREE.Group(); c.position.set(x, 2.15, KZ + 0.08); kit.add(c); add(c, new THREE.BoxGeometry(0.16, 1.15, 0.03), toon(0xf6c48a), [0, -0.575, 0]); return c; });
    const potPlant = new THREE.Group(); potPlant.position.set(-1.0, 1.15, KZ + 0.1); kit.add(potPlant);
    add(potPlant, new THREE.CylinderGeometry(0.07, 0.05, 0.12, 12), toon(0xc0533a), [0, 0.06, 0]); for (let i = 0; i < 4; i++) add(potPlant, new THREE.IcosahedronGeometry(0.07, 0), LEAF[i], [Math.cos(i * 1.6) * 0.05, 0.16 + i * 0.02, Math.sin(i * 1.6) * 0.05]);
    const winLight = new THREE.PointLight(0xffd59a, 2.2, 6, 1.2); winLight.position.set(-1.25, 1.7, KZ + 0.5); kit.add(winLight);
    // cuadro que se tuerce, reloj y lámpara colgante
    const pic2 = new THREE.Group(); pic2.position.set(0.85, 2.3, KZ + 0.03); kit.add(pic2);
    add(pic2, new THREE.BoxGeometry(0.6, 0.44, 0.03), toon(0x5b3a1e), [0, -0.24, 0]);
    add(pic2, new THREE.PlaneGeometry(0.5, 0.34), toon(0xffffff, { map: canvasTex(256, 180, (c, w, h) => { c.fillStyle = '#f3c77a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2603a'; c.beginPath(); c.arc(w * 0.7, h * 0.35, 26, 0, 7); c.fill(); c.fillStyle = '#3d7d4a'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.3, h * 0.45); c.lineTo(w * 0.55, h * 0.8); c.lineTo(w, h * 0.5); c.lineTo(w, h); c.fill(); }), noLine: true }), [0, -0.24, 0.02]);
    const lampK = new THREE.Group(); lampK.position.set(0.1, 3.1, 0); kit.add(lampK);
    add(lampK, new THREE.CylinderGeometry(0.01, 0.01, 0.9, 6), toon(0x222222), [0, -0.45, 0]);
    add(lampK, new THREE.ConeGeometry(0.28, 0.25, 20, 1, true), toon(0x3f8f8a, { side: THREE.DoubleSide }), [0, -1.0, 0]);
    add(lampK, new THREE.SphereGeometry(0.07, 12, 8), basic(0xfff7d0), [0, -1.1, 0]);
    const kitchen = (t, amp) => {
      kit.position.copy(shk(t, 0.012 * amp));
      pic2.rotation.z = -0.32 * ease((t - 2.5) / 2.6) + Math.sin(t * 7) * 0.06 * amp;
      lampK.rotation.z = Math.sin(t * 4.2) * 0.22 * amp; lampK.rotation.x = Math.sin(t * 3.3) * 0.1 * amp;
      curtains.forEach((c, i) => { c.rotation.z = Math.sin(t * 5 + i * 2) * 0.08 * amp; });
      jars.forEach((j, i) => { j.rotation.z = Math.sin(t * 31 + i) * 0.08 * amp; j.rotation.x = Math.sin(t * 27 + i * 2) * 0.06 * amp; });
      plates.forEach((pl, i) => { pl.rotation.z = Math.sin(t * 29 + i) * 0.12 * amp; pl.position.y = 1.74 + Math.abs(Math.sin(t * 23 + i)) * 0.015 * amp; });
      fruits.forEach((f, i) => { f.position.y = 1.0 + Math.abs(Math.sin(t * 19 + i * 2)) * 0.03 * amp; });
      pot.rotation.z = Math.sin(t * 21) * 0.05 * amp; kettle.rotation.z = Math.sin(t * 25 + 1) * 0.06 * amp; chair.rotation.y = Math.sin(t * 13) * 0.04 * amp;
    };
    S.push({
      t0: 2.4,
      render(t, lt) {
        const amp = t < 3.84 ? 1 : 0.8;
        kit.visible = true; oldWall.visible = false; pic.visible = false;
        kitchen(t, amp);
        paintWall(ease((t - 2.55) / 1.3));
        for (let i = 0; i < sp.count; i++) { const x = base0[i * 3], z = base0[i * 3 + 2], r = Math.hypot(x, z); sp.setY(i, amp * 0.011 * Math.sin(r * 150 - t * 30) * (0.4 + r * 10) + amp * 0.004 * Math.sin(x * 90 + t * 19)); }
        sp.needsUpdate = true;
        water.rotation.x = Math.sin(t * 9) * 0.1 * amp; water.rotation.z = Math.sin(t * 7.3 + 1) * 0.09 * amp;
        glass.position.x = Math.sin(t * 43) * 0.004 * amp; glass.rotation.z = Math.sin(t * 37) * 0.025 * amp; glass.rotation.x = Math.sin(t * 29) * 0.02 * amp;
        const k = ease(lt / 4.08);
        cameraLook(camera, V(lerp(0.75, 0.22, k), lerp(1.55, 1.12, k), lerp(3.1, 0.95, k)), V(lerp(-0.05, 0.0, k), lerp(1.2, 0.9, k), lerp(-0.6, -0.05, k)));
        shakeCam(camera, t, 0.008 * amp);
        return scene;
      },
      overlay(t) { labelAt('NO SE CAYÓ NI UN VASO', V(0, 0.98, 0.1), -120, -330, fadeIn(t, 2.7) * (1 - fadeIn(t, 3.75, 0.1)), { color: '#7dff9a' }); },
    });
    S.push({
      t0: 33.2,
      render(t, lt) {
        kit.visible = false; oldWall.visible = true; pic.visible = true; water.rotation.set(0, 0, 0);
        paintWall(0.25);
        for (let i = 0; i < sp.count; i++) { const x = base0[i * 3], z = base0[i * 3 + 2], r = Math.hypot(x, z); sp.setY(i, 0.0025 * Math.sin(r * 160 - t * 22) * (0.4 + r * 9)); }
        sp.needsUpdate = true; glass.position.x = 0; glass.rotation.set(0, 0, 0); pic.rotation.z = Math.sin(t * 3) * 0.03;
        const k = ease(lt / 2); cameraLook(camera, V(lerp(-0.2, -0.45, k), lerp(0.95, 0.9, k), lerp(0.75, 0.6, k)), V(0, 0.82, 0.1));
        return scene;
      },
      overlay(t) { if (t > 33.7) { const [x, y] = project(V(0, 0.98, 0.1)); ctx.icon(x + 170, y - 150, true, 70, fadeIn(t, 33.7, 0.15), 1 + 0.3 * (1 - fadeIn(t, 33.7, 0.25))); } },
    });
  }

  // ======================= 3) Sala: agacharse, cubrirse bajo una mesa firme, agarrarse (y ventanas)
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe7ddcc);
    lights(scene, { pos: [4, 9, 7], ext: 8, far: 40, int: 2.0, hemi: 1.3, skyC: 0xfff6e8 });
    add(scene, new THREE.BoxGeometry(14, 0.2, 12), toon(0xb48a5a), [0, -0.1, 0]);
    for (let i = 0; i < 14; i++) add(scene, new THREE.BoxGeometry(0.02, 0.005, 12), toon(0x8f6a42, { noLine: true }), [-6.5 + i, 0.003, 0]);
    add(scene, new THREE.BoxGeometry(14, 4.4, 0.25), toon(0xe9dcc3), [0, 2.2, -3]);
    add(scene, new THREE.BoxGeometry(0.25, 4.4, 12), toon(0xe2d3b6), [-4.2, 2.2, 3]);
    // ventana en la pared del fondo (con vidrios que se rajan)
    const win = new THREE.Group(); win.position.set(2.4, 1.85, -2.85); scene.add(win);
    const frM = toon(0xffffff);
    add(win, new THREE.BoxGeometry(2.2, 0.12, 0.15), frM, [0, 0.95, 0]); add(win, new THREE.BoxGeometry(2.2, 0.12, 0.15), frM, [0, -0.95, 0]);
    for (const x of [-1.04, 0, 1.04]) add(win, new THREE.BoxGeometry(0.12, 2.0, 0.15), frM, [x, 0, 0]);
    add(win, new THREE.BoxGeometry(2.0, 0.08, 0.12), frM, [0, 0, 0]);
    const gc = document.createElement('canvas'); gc.width = 512; gc.height = 512; const gg = gc.getContext('2d');
    const glassTex = new THREE.CanvasTexture(gc); glassTex.colorSpace = THREE.SRGBColorSpace;
    const Rg = rng(21); const gcr = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + Rg() * 0.4; gcr.push(crackPath(Rg, 250, 260, a, 260 + Rg() * 80, 9)); }
    let lastG = -1;
    const paintGlass = (k) => {
      k = Math.round(k * 40) / 40; if (k === lastG) return; lastG = k;
      const gr = gg.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#8fd0f2'); gr.addColorStop(1, '#d7f0fb'); gg.fillStyle = gr; gg.fillRect(0, 0, 512, 512);
      gg.fillStyle = 'rgba(255,255,255,0.35)'; gg.beginPath(); gg.moveTo(60, 0); gg.lineTo(140, 0); gg.lineTo(40, 512); gg.lineTo(-40, 512); gg.fill();
      gcr.forEach((c, i) => { drawCrack(gg, c, k * 1.3 - i * 0.03, 6, '#ffffff'); drawCrack(gg, c, k * 1.3 - i * 0.03, 2, '#3b6a85'); });
      glassTex.needsUpdate = true;
    };
    paintGlass(0);
    for (const [x, y] of [[-0.52, 0.47], [0.52, 0.47], [-0.52, -0.47], [0.52, -0.47]]) add(win, new THREE.PlaneGeometry(0.95, 0.85), toon(0xffffff, { map: glassTex, noLine: true }), [x, y, -0.02]);
    // repisa con libros y cuadro
    const shelf = new THREE.Group(); shelf.position.set(-2.4, 0, -2.6); scene.add(shelf);
    add(shelf, new THREE.BoxGeometry(1.6, 2.2, 0.45), toon(0x7a5230), [0, 1.1, 0]);
    const books = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) books.push(add(shelf, new THREE.BoxGeometry(0.16, 0.42, 0.3), toon(PAL[(r * 6 + i) % PAL.length]), [-0.6 + i * 0.22, 0.45 + r * 0.66, 0.1]));
    // lámpara de techo que se balancea
    const lamp = new THREE.Group(); lamp.position.set(0.4, 4.3, 0); scene.add(lamp);
    add(lamp, new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6), toon(0x222222), [0, -0.8, 0]);
    add(lamp, new THREE.ConeGeometry(0.4, 0.35, 20, 1, true), toon(0xf4c542, { side: THREE.DoubleSide }), [0, -1.72, 0]);
    add(lamp, new THREE.SphereGeometry(0.1, 12, 8), basic(0xfff7d0), [0, -1.85, 0]);
    // mesa firme de madera maciza
    const table = new THREE.Group(); scene.add(table);
    const tM = toon(0x8b5a2b);
    add(table, new THREE.BoxGeometry(1.9, 0.12, 1.15), tM, [0, 1.2, 0]);
    const LEGS = [[0.85, 0.48], [0.85, -0.48], [-0.85, 0.48], [-0.85, -0.48]];
    for (const [x, z] of LEGS) add(table, new THREE.BoxGeometry(0.12, 1.14, 0.12), toon(0x6b4423), [x, 0.57, z]);
    add(table, new THREE.CylinderGeometry(0.25, 0.25, 0.04, 20), toon(0xffffff), [0.3, 1.28, -0.1]);
    // persona
    const man = figure({ shirt: 0x2e86de, pants: 0x2b3440, skin: 0xb57850, hairStyle: 'short', hair: 0x2a1a10 });
    scene.add(man.root);
    const X0 = -2.0, XU = -0.35;
    const P_STAND = { y: 0.76, hip: 0, knee: 0, lean: 0 }, P_DROP = { y: 0.36, hip: 0.25, knee: -1.8, lean: 0.55 }, P_CRAWL = { y: 0.37, hip: 0.05, knee: -1.62, lean: 1.0 };
    const mixP = (a, b, w) => ({ y: lerp(a.y, b.y, w), hip: lerp(a.hip, b.hip, w), knee: lerp(a.knee, b.knee, w), lean: lerp(a.lean, b.lean, w) });
    const HOLD = { rsz: 1.05, rsx: 0.55, rez: 0.15, lsz: 2.3, lsx: -0.3, lez: 2.0 };
    function pose(t, T) {
      const kd = ease((t - T.d) / 0.45), kc = ease((t - T.c) / 1.1), kh = ease((t - T.h) / 0.35);
      const lp = kc > 0 ? mixP(P_DROP, P_CRAWL, kc) : mixP(P_STAND, P_DROP, kd);
      const crawling = kc > 0 && kc < 1; const ph = (t - T.c) * 9;
      const sw = crawling ? Math.sin(ph) * 0.18 : 0;
      const armA = { lsz: lerp(lerp(0.3, 0.75, kd), 1.0, kc) + (crawling ? -Math.sin(ph) * 0.25 : 0), rsz: lerp(lerp(0.3, 0.75, kd), 1.0, kc) + (crawling ? Math.sin(ph) * 0.25 : 0), lsx: lerp(-0.4, -0.15, kd), rsx: lerp(0.4, 0.15, kd), lez: 0.3, rez: 0.3 };
      const q = mkPose({
        lsz: lerp(armA.lsz, HOLD.lsz, kh), rsz: lerp(armA.rsz, HOLD.rsz, kh), lsx: lerp(armA.lsx, HOLD.lsx, kh), rsx: lerp(armA.rsx, HOLD.rsx, kh), lez: lerp(armA.lez, HOLD.lez, kh), rez: lerp(armA.rez, HOLD.rez, kh),
        hp: lerp(0, 0.75, Math.max(kd * 0.4, kc)), hy: kd < 0.5 ? 0.5 * Math.sin(t * 3) : 0, browUp: 1, mouth: 0.2, fingR: 0,
      });
      applyPose(man, q); man.torso.rotation.z = -lp.lean;
      legs(man, lp.hip, lp.knee, sw);
      man.root.position.set(lerp(X0, XU, ease((t - T.c - 0.35) / 0.85)), lp.y + (crawling ? Math.abs(Math.sin(ph)) * 0.02 : 0), 0.05);
      man.root.rotation.y = 0;
    }
    // ubicar la mesa para que la mano derecha agarre la pata de adelante
    pose(100, { d: 0, c: 1, h: 2 }); man.root.updateMatrixWorld(true);
    { const hp = man.armR.hand.localToWorld(V(0, -0.06, 0)); table.position.set(hp.x - 0.85, 0, hp.z - 0.48); }
    const rattle = (t, amp) => {
      lamp.rotation.z = Math.sin(t * 4.2) * 0.3 * amp; lamp.rotation.x = Math.sin(t * 3.1) * 0.12 * amp;
      books.forEach((b, i) => { b.rotation.z = Math.sin(t * 25 + i) * 0.06 * amp; });
      table.position.y = 0;
    };
    const roomCam = (t, a, b) => {
      const k = ease((t - a) / (b - a)); const mp = man.root.position;
      const tg = V(lerp(mp.x + 0.7, mp.x + 0.15, sstep(0.3, 0.8, k)), lerp(1.05, 0.7, k), lerp(0, -0.15, k));
      cameraLook(camera, tg.clone().add(V(lerp(1.4, 0.9, k), lerp(0.7, 0.55, k), lerp(4.6, 3.7, k))), tg);
    };
    const T1 = { d: 6.85, c: 7.4, h: 8.6 }, T2 = { d: 52.16, c: 52.96, h: 54.72 };
    S.push({
      t0: 6.48,
      render(t, lt) {
        pose(t, T1); rattle(t, 1); paintGlass(0);
        roomCam(t, 6.48, 11.84);
        shakeCam(camera, t, 0.025);
        return scene;
      },
      overlay(t) { if (t > 9.0) labelAt('MESA FIRME', V(table.position.x, 1.28, table.position.z + 0.5), 230, 230, fadeIn(t, 9.0) * (1 - fadeIn(t, 10.1, 0.1)), { color: '#7dff9a' }); },
    });
    S.push({
      t0: 50.24,
      render(t, lt) {
        pose(t, T2); rattle(t, 1); paintGlass(0);
        roomCam(t, 50.24, 55.76);
        shakeCam(camera, t, 0.025);
        return scene;
      },
      overlay(t) {
        if (t > 54.85) { const hp = man.armR.hand.localToWorld(V(0, -0.06, 0)); const [x, y] = project(hp); ctx.icon(x + 120, y - 160, true, 52, fadeIn(t, 54.85, 0.15)); }
      },
    });
    S.push({
      t0: 55.76,
      render(t, lt) {
        pose(57, T2); rattle(t, 1); paintGlass(ease((t - 55.9) / 0.8));
        const k = ease(lt / 1.8); cameraLook(camera, V(lerp(1.6, 1.9, k), lerp(1.7, 1.8, k), lerp(2.6, 1.6, k)), V(2.4, 1.75, -2.85));
        shakeCam(camera, t, 0.02);
        return scene;
      },
      overlay(t) { const [x, y] = project(V(2.4, 1.85, -2.8)); ctx.icon(x, y + 40, false, 95, fadeIn(t, 56.4, 0.15), 1 + 0.3 * (1 - fadeIn(t, 56.4, 0.25))); },
    });
  }

  // ======================= 4) Sismógrafo: "fue el más grande de la historia de Brasil"
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1f2a38);
    lights(scene, { pos: [2, 6, 5], ext: 3, far: 20, int: 2.2, hemi: 1.2 });
    add(scene, new THREE.BoxGeometry(6, 0.1, 4), toon(0x5a4632), [0, -0.05, 0]);
    add(scene, new THREE.BoxGeometry(2.4, 0.22, 0.9), toon(0x34495e), [0, 0.11, 0]);
    const pc = document.createElement('canvas'); pc.width = 2048; pc.height = 512; const pg = pc.getContext('2d');
    const paperTex = new THREE.CanvasTexture(pc); paperTex.colorSpace = THREE.SRGBColorSpace; paperTex.anisotropy = 8;
    const PEN = 0.8; // posición del lápiz en el papel (fracción)
    const ampAt = (tt) => tt < 16.9 ? 0.05 : tt < 17.8 ? lerp(0.05, 0.95, ease((tt - 16.9) / 0.9)) : lerp(0.95, 0.5, clamp((tt - 17.8) / 1.0, 0, 1));
    const sig = (tt) => ampAt(tt) * (Math.sin(tt * 47) * 0.6 + Math.sin(tt * 83 + 1) * 0.4);
    const paint = (t) => {
      pg.fillStyle = '#fbf7ec'; pg.fillRect(0, 0, 2048, 512);
      pg.strokeStyle = '#cfd8e3'; pg.lineWidth = 2; for (let i = 0; i < 9; i++) { pg.beginPath(); pg.moveTo(0, 32 + i * 56); pg.lineTo(2048, 32 + i * 56); pg.stroke(); }
      for (let x = (t * 300) % 80; x < 2048; x += 80) { pg.beginPath(); pg.moveTo(2048 - x, 0); pg.lineTo(2048 - x, 512); pg.stroke(); }
      pg.strokeStyle = '#c0392b'; pg.lineWidth = 5; pg.beginPath();
      for (let x = 0; x <= PEN * 2048; x += 2) { const tt = t - (PEN * 2048 - x) / 1100; const y = 256 - sig(tt) * 230; x ? pg.lineTo(x, y) : pg.moveTo(x, y); }
      pg.stroke(); paperTex.needsUpdate = true;
    };
    const paper = add(scene, new THREE.PlaneGeometry(2.2, 0.55), toon(0xffffff, { map: paperTex, noLine: true }), [0, 0.6, 0.05]);
    for (const x of [-1.15, 1.15]) add(scene, new THREE.CylinderGeometry(0.08, 0.08, 0.7, 20), toon(0x95a5a6), [x, 0.6, 0.0]);
    add(scene, new THREE.BoxGeometry(2.4, 0.08, 0.3), toon(0x34495e), [0, 0.95, -0.05]);
    const arm = new THREE.Group(); arm.position.set(1.65, 0.6, 0.12); scene.add(arm);
    add(arm, new THREE.BoxGeometry(0.2, 0.2, 0.2), toon(0x2c3e50), [0, 0, -0.05]);
    add(arm, new THREE.BoxGeometry(1.0, 0.03, 0.03), toon(0xbdc3c7), [-0.5, 0, 0]);
    add(arm, new THREE.ConeGeometry(0.03, 0.09, 10), toon(0xc0392b), [-1.02, 0, 0], [0, 0, Math.PI / 2]);
    // banderita de Brasil
    const bf = canvasTex(300, 210, (c, w, h) => { c.fillStyle = '#009C3B'; c.fillRect(0, 0, w, h); c.fillStyle = '#FFDF00'; c.beginPath(); c.moveTo(w * 0.08, h / 2); c.lineTo(w / 2, h * 0.1); c.lineTo(w * 0.92, h / 2); c.lineTo(w / 2, h * 0.9); c.fill(); c.fillStyle = '#002776'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.23, 0, 7); c.fill(); });
    add(scene, new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), toon(0xdddddd), [-1.0, 1.25, -0.1]);
    add(scene, new THREE.PlaneGeometry(0.36, 0.25), toon(0xffffff, { map: bf, noLine: true, side: THREE.DoubleSide }), [-0.81, 1.42, -0.1]);
    S.push({
      t0: 16.56,
      render(t, lt) {
        paint(t);
        arm.position.y = 0.6 + sig(t) * 0.23; arm.rotation.z = 0;
        const k = ease(lt / 2.1); cameraLook(camera, V(lerp(0.9, 0.4, k), lerp(1.1, 0.95, k), lerp(2.2, 2.6, k)), V(lerp(0.4, 0.1, k), 0.7, 0));
        shakeCam(camera, t, 0.004 + 0.02 * ampAt(t));
        return scene;
      },
      overlay(t) { labelAt('RÉCORD EN BRASIL', V(0.6, 0.85, 0.05), -260, -330, fadeIn(t, 17.2), { size: 46, color: '#FFD60A' }); },
    });
  }

  // ======================= 5) Ciudad que se derrumba: "...muchos que destruyen ciudades en otros países"
  {
    const scene = new THREE.Scene(); const R = rng(9);
    sky(scene, 0x8fa8bf, 0xd9d2c4); scene.fog = new THREE.Fog(0xd9d2c4, 50, 170);
    lights(scene, { pos: [20, 30, 15], ext: 40, far: 120, int: 2.0 });
    ground(scene, 300, 300, 10, 0x9b9488);
    for (const x of [-6, 6]) add(scene, new THREE.PlaneGeometry(4, 200), toon(0x55585e, { noLine: true }), [x, 0.02, -30], [-Math.PI / 2, 0, 0]);
    const blds = [];
    for (let i = 0; i < 5; i++) for (const x of [-12, 0, 12]) {
      const z = 10 - i * 12, fl = 3 + Math.floor(R() * 4);
      const b = building(scene, x, z, 7, 7, fl, PAL[(i * 3 + x) % PAL.length >= 0 ? (i * 3 + Math.abs(x)) % PAL.length : 0], 0, 'flat');
      blds.push({ b, fall: 19.3 + R() * 1.6, dir: R() < 0.5 ? -1 : 1, fl, x, z, ok: R() < 0.35 });
    }
    const dustM = toon(0xc8bba5, { transparent: true, opacity: 0.85, noLine: true });
    const dust = []; blds.forEach(d => { for (let k = 0; k < 6; k++) { const m = add(scene, new THREE.IcosahedronGeometry(1, 1), dustM, [d.x + (R() - 0.5) * 7, 0, d.z + (R() - 0.5) * 7]); m.castShadow = false; m.visible = false; dust.push({ m, d, sp: 1 + R() * 2, h: R() * 4 }); } });
    S.push({
      t0: 18.64,
      render(t, lt) {
        blds.forEach(d => {
          const u = d.ok ? 0 : clamp((t - d.fall) / 1.1, 0, 1);
          d.b.rotation.z = d.dir * ease(u) * 0.5 + Math.sin(t * 27 + d.x) * 0.01; d.b.position.y = -ease(u) * d.fl * 2.4; d.b.position.x = d.x + d.dir * ease(u) * 2;
        });
        dust.forEach(({ m, d, sp, h }) => { const u = clamp((t - d.fall - 0.2) / 1.5, 0, 1); m.visible = !d.ok && u > 0; m.scale.setScalar(1 + u * 4 * sp); m.position.y = h * u + u * 2; });
        const k = ease(lt / 2.9); cameraLook(camera, V(lerp(24, 20, k), lerp(26, 32, k), lerp(48, 56, k)), V(0, 3, -16));
        shakeCam(camera, t, 0.18);
        return scene;
      },
      overlay(t) { label('OTROS PAÍSES', W / 2, 640, undefined, undefined, fadeIn(t, 19.6), { size: 48 }); },
    });
  }

  // ======================= 6) Corte de la Tierra: 614 km de profundidad y la energía que llega gastada
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd3f2); const R = rng(14);
    lights(scene, { pos: [6, 20, 14], ext: 20, far: 80, int: 2.0, hemi: 1.4 });
    const PX = 48, BW = 16, BH = 24; // 1 unidad ≈ 51 km (614 km ≈ 12)
    const fc = document.createElement('canvas'); fc.width = BW * PX; fc.height = BH * PX; const fg = fc.getContext('2d');
    const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8;
    const HYPO = [BW / 2 * PX, 12 * PX];
    const paintFace = (waveT) => {
      const gr = fg.createLinearGradient(0, 0, 0, BH * PX);
      gr.addColorStop(0, '#8a5a32'); gr.addColorStop(0.03, '#a0683a'); gr.addColorStop(0.05, '#d9772e'); gr.addColorStop(0.35, '#e4572e'); gr.addColorStop(0.7, '#a8241c'); gr.addColorStop(1, '#7a1a14');
      fg.fillStyle = gr; fg.fillRect(0, 0, BW * PX, BH * PX);
      const R2 = rng(2); for (let i = 0; i < 260; i++) { fg.fillStyle = `rgba(255,${180 + R2() * 60},80,${R2() * 0.12})`; fg.beginPath(); fg.arc(R2() * BW * PX, 60 + R2() * BH * PX, 6 + R2() * 30, 0, 7); fg.fill(); }
      fg.fillStyle = 'rgba(0,0,0,0.25)'; fg.fillRect(0, 0.7 * PX - 3, BW * PX, 6);
      if (waveT !== null) {
        for (let i = 0; i < 6; i++) {
          const u = waveT * 0.55 - i * 0.18; if (u <= 0 || u > 1.05) continue;
          const r = u * 12.6 * PX, s = 1 - u * 0.85;
          fg.strokeStyle = `rgba(255,${Math.round(lerp(40, 240, u))},${Math.round(lerp(30, 160, u))},${0.95 * s + 0.05})`; fg.lineWidth = lerp(26, 3, u);
          fg.beginPath(); fg.arc(HYPO[0], HYPO[1], r, Math.PI, 2 * Math.PI); fg.stroke();
        }
      }
      faceTex.needsUpdate = true;
    };
    paintFace(null);
    const side = toon(0x9a6a40), topM = toon(0x6fae45);
    add(scene, new THREE.BoxGeometry(BW, BH, 6), [side, side, topM, side, toon(0xffffff, { map: faceTex }), side], [0, -BH / 2, 0]);
    // pueblito arriba
    const town = new THREE.Group(); scene.add(town);
    for (let i = 0; i < 7; i++) { const x = -2.2 + i * 0.7 + (R() - 0.5) * 0.2, z = 1.8 - (i % 3) * 0.9; add(town, new THREE.BoxGeometry(0.45, 0.35, 0.4), toon(PAL[i % PAL.length]), [x, 0.18, z]); add(town, new THREE.ConeGeometry(0.36, 0.25, 4), toon(0xb8553a), [x, 0.48, z], [0, Math.PI / 4, 0]); }
    for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 15, z = (R() - 0.5) * 5.4; if (Math.abs(x) < 2.8 && z > 0) continue; jtree(scene, x, z, 0.13, R); }
    // hipocentro
    const hypo = add(scene, new THREE.OctahedronGeometry(0.35, 0), basic(0xfff1a8), [0, -12, 3.05]);
    const glow = add(scene, new THREE.SphereGeometry(0.7, 20, 14), basic(0xff3b30, { transparent: true, opacity: 0.5, depthWrite: false }), [0, -12, 3.0]);
    // barra São Paulo–Río (≈360 km ≈ 7 unidades) que gira hacia abajo
    const bar = new THREE.Group(); bar.position.set(0.7, 0.25, 3.25); scene.add(bar);
    add(bar, new THREE.BoxGeometry(7.0, 0.32, 0.2), toon(0xffd60a), [3.5, 0, 0]);
    const S0 = { pos: V(3.5, 0.9, 13.5), tgt: V(0.2, 0.0, 0) }, S1 = { pos: V(0.4, -8.4, 22.5), tgt: V(0, -8.4, 0) };
    S.push({
      t0: 21.52,
      render(t, lt) {
        paintFace(null); bar.visible = false;
        hypo.rotation.y = t * 2; glow.scale.setScalar(1 + 0.2 * Math.sin(t * 8)); hypo.visible = glow.visible = t > 22.4;
        const k = ease((t - 21.7) / 1.9);
        cameraLook(camera, S0.pos.clone().lerp(S1.pos, k), S0.tgt.clone().lerp(S1.tgt, k));
        return scene;
      },
      overlay(t) {
        if (t > 21.8) {
          const a = project(V(0, 0.05, 3.06)), b = project(V(0, -12, 3.06)); const k = ease((t - 21.8) / 0.75);
          g.save(); g.setLineDash([22, 16]); for (const [c, w] of [['#000', 14], ['#fff', 7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k)); g.stroke(); } g.restore();
        }
        labelAt('SUPERFICIE', V(-2.5, 0.4, 3), -120, -120, fadeIn(t, 21.6) * (1 - fadeIn(t, 22.3, 0.15)));
        labelAt('HIPOCENTRO', V(0, -12, 3.06), 230, -200, fadeIn(t, 23.6), { color: '#ffd0c8' });
      },
    });
    S.push({
      t0: 29.2,
      render(t, lt) {
        hypo.visible = glow.visible = true; hypo.rotation.y = t * 2; glow.scale.setScalar(1 + 0.2 * Math.sin(t * 8));
        const rk = ease((t - 29.3) / 0.7); bar.visible = t < 30.9; bar.rotation.z = -rk * Math.PI / 2; bar.scale.setScalar(1 - sstep(30.6, 30.9, t));
        paintFace(t > 30.16 ? (t - 30.16) : null);
        town.position.y = t > 32.0 ? Math.sin(t * 40) * 0.015 : 0; town.position.x = t > 32.0 ? Math.sin(t * 33) * 0.015 : 0;
        const k = ease((t - 31.5) / 1.6);
        cameraLook(camera, S1.pos.clone().lerp(V(1.2, -1.2, 15), k), S1.tgt.clone().lerp(V(0, -1.9, 0), k));
        return scene;
      },
      overlay(t) {
        // línea de 614 km a la izquierda de la barra
        const a = project(V(0, 0.05, 3.06)), b = project(V(0, -12, 3.06));
        g.save(); g.setLineDash([22, 16]); for (const [c, w] of [['#000', 14], ['#fff', 7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.restore();
        if (t < 30.7) {
          const tip = project(V(0.7 + 7 * Math.cos(-ease((t - 29.3) / 0.7) * Math.PI / 2), 0.25 + 7 * Math.sin(-ease((t - 29.3) / 0.7) * Math.PI / 2), 3.3));
          const f = fadeIn(t, 29.25, 0.15) * (1 - fadeIn(t, 30.5, 0.2));
          label('SÃO PAULO–RÍO ≈ 360 km', Math.min(tip[0], W - 260), tip[1] + 70, undefined, undefined, f, { size: 30, color: '#FFD60A' });
          label('614 km', b[0] - 130, b[1] - 30, undefined, undefined, f * fadeIn(t, 29.9, 0.2), { size: 40 });
        }
        if (t > 31.6) { const [x, y] = project(V(0, 0.3, 3)); label('LLEGA DÉBIL', x + 170, y - 170, x, y - 30, fadeIn(t, 31.7), { size: 40, color: '#7dff9a' }); }
        labelAt('ENERGÍA', V(1.6, -9.5, 3.06), 230, 60, fadeIn(t, 30.4) * (1 - fadeIn(t, 31.5, 0.2)), { color: '#ffd0c8' });
      },
    });
  }

  // ======================= 7) Placas: Nazca se hunde bajo Sudamérica, levanta los Andes y pasa bajo la Amazonía
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd3f2); const R = rng(23);
    lights(scene, { pos: [-10, 30, 25], ext: 40, far: 120, int: 1.8, hemi: 1.5 });
    const SEA = 0.8, XT = -6, DEP = 6;
    const yc = x => x < XT ? -0.6 : x < 4 ? -0.6 - (x - XT) * 0.65 : -7.1 - (x - 4) * 0.2;
    const andes = x => 3.0 * Math.exp(-Math.pow((x + 2.8) / 1.5, 2)) + 1.2 * Math.exp(-Math.pow((x + 0.5) / 1.2, 2));
    // manto de fondo
    const mt = canvasTex(1024, 1024, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e8742e'); gr.addColorStop(1, '#9e2418'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const R2 = rng(6); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,${190 + R2() * 60},90,${R2() * 0.15})`; c.beginPath(); c.arc(R2() * w, R2() * h, 8 + R2() * 40, 0, 7); c.fill(); } });
    add(scene, new THREE.PlaneGeometry(80, 32), toon(0xffffff, { map: mt, noLine: true }), [0, SEA - 16, -DEP / 2 - 0.05]);
    add(scene, new THREE.BoxGeometry(80, 32, 0.1), toon(0xc65a2a, { noLine: true }), [0, SEA - 16, -DEP / 2 - 0.2]);
    // continente (corte) con los Andes que suben
    const contMat = [toon(0xb5835a), toon(0x6aa84f)];
    let cont = null;
    const buildCont = (kA) => {
      if (cont) { scene.remove(cont); cont.geometry.dispose(); }
      const sh = new THREE.Shape(); const xs = []; for (let x = XT; x <= 24; x += 0.2) xs.push(x);
      sh.moveTo(XT, SEA); xs.forEach(x => sh.lineTo(x, SEA + andes(x) * kA));
      for (let i = xs.length - 1; i >= 0; i--) { const x = xs[i]; sh.lineTo(x, Math.min(SEA - 0.05, Math.max(-3.6, yc(x) + 0.62))); }
      cont = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: DEP, bevelEnabled: false, curveSegments: 1 }), contMat); cont.position.z = -DEP / 2; cont.castShadow = cont.receiveShadow = true; scene.add(cont);
    };
    // placa de Nazca: se dibuja hasta xEnd
    const slabMat = [toon(0x4a5c74), toon(0x3a4a5e)];
    let slab = null, lastEnd = null;
    const buildSlab = (xEnd) => {
      xEnd = Math.round(xEnd * 10) / 10; if (xEnd === lastEnd) return; lastEnd = xEnd;
      if (slab) { scene.remove(slab); slab.geometry.dispose(); }
      const sh = new THREE.Shape(); const xs = []; for (let x = -40; x <= xEnd; x += 0.2) xs.push(x);
      sh.moveTo(xs[0], yc(xs[0]) + 0.6); xs.forEach(x => sh.lineTo(x, yc(x) + 0.6)); for (let i = xs.length - 1; i >= 0; i--) sh.lineTo(xs[i], yc(xs[i]) - 0.6);
      slab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: DEP, bevelEnabled: false, curveSegments: 1 }), slabMat); slab.position.z = -DEP / 2; slab.castShadow = slab.receiveShadow = true; scene.add(slab);
    };
    // océano Pacífico
    add(scene, new THREE.BoxGeometry(34, SEA, DEP), toon(0x3d8fe0), [XT - 17, SEA / 2, 0]);
    // selva amazónica arriba (derecha)
    for (let i = 0; i < 60; i++) jtree(scene, 5 + R() * 19, (R() - 0.5) * DEP * 0.9, 0.22, R, SEA);
    // estrella roja: Acre, 614 km abajo
    const star = add(scene, new THREE.OctahedronGeometry(0.4, 0), basic(0xfff1a8), [10, yc(10), DEP / 2 + 0.1]);
    const starG = add(scene, new THREE.SphereGeometry(0.8, 16, 12), basic(0xff3b30, { transparent: true, opacity: 0.5, depthWrite: false }), [10, yc(10), DEP / 2]);
    const C1 = { p: V(-6.5, -3.3, 33), t: V(-6.5, -4.0, 0) }, C2 = { p: V(6.5, -4.6, 35), t: V(6.5, -5.6, 0) };
    S.push({
      t0: 36.56,
      render(t, lt) {
        const kS = t < 40.8 ? lerp(-6, 4, ease((t - 37.2) / 1.6)) : lerp(4, 18, ease((t - 40.8) / 1.6));
        buildSlab(Math.max(-6, kS));
        const kA = ease((t - 38.9) / 0.9); if (cont === null || Math.abs((cont.userData.kA ?? -1) - kA) > 0.01) { buildCont(kA); cont.userData.kA = kA; }
        star.visible = starG.visible = t > 42.3; star.rotation.y = t * 2; starG.scale.setScalar(1 + 0.25 * Math.sin(t * 8));
        const k = ease((t - 40.6) / 1.8);
        cameraLook(camera, C1.p.clone().lerp(C2.p, k), C1.t.clone().lerp(C2.t, k));
        if (t > 38.9 && t < 39.9) shakeCam(camera, t, 0.08);
        return scene;
      },
      overlay(t) {
        labelAt('OCÉANO PACÍFICO', V(-9.5, SEA + 0.2, DEP / 2), 60, -170, fadeIn(t, 36.7) * (1 - fadeIn(t, 40.6, 0.2)), { color: '#bfe3ff' });
        labelAt('PLACA DE NAZCA', V(-11, -0.4, DEP / 2), -20, 190, fadeIn(t, 36.9) * (1 - fadeIn(t, 40.6, 0.2)), { color: '#bcd0ea' });
        labelAt('SUDAMÉRICA', V(4, -1.5, DEP / 2), 40, 230, fadeIn(t, 38.1) * (1 - fadeIn(t, 40.4, 0.2)));
        labelAt('CORDILLERA DE LOS ANDES', V(-2.8, SEA + 3.0, DEP / 2), -60, -230, fadeIn(t, 39.3) * (1 - fadeIn(t, 40.9, 0.2)), { color: '#ffe9a8' });
        labelAt('AMAZONÍA', V(10, SEA + 1.5, 0), 0, -230, fadeIn(t, 42.3), { color: '#7dff9a' });
        labelAt('ACRE (614 km)', V(10, yc(10), DEP / 2), -60, 200, fadeIn(t, 42.6), { color: '#ffb15c' });
        // flechas moviéndose a lo largo de la placa
        const x1 = t < 40.8 ? lerp(-6, 4, ease((t - 37.2) / 1.6)) : lerp(4, 18, ease((t - 40.8) / 1.6));
        for (let i = 0; i < 6; i++) {
          const xa = -16 + ((t * 3 + i * 5) % 30); if (xa > x1 - 1.2) continue; const xb = Math.min(xa + 1.8, x1 - 0.3);
          if (xb <= xa) continue;
          const a = project(V(xa, yc(xa), DEP / 2 + 0.05)), b = project(V(xb, yc(xb), DEP / 2 + 0.05));
          ctx.arrow(a[0], a[1], b[0], b[1], '#ffffff', fadeIn(t, 37.0) * 0.95, 10);
        }
      },
    });
  }

  // ======================= 8) Ahí abajo: lava y roca derretida, la placa se rompe
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x5a120c); const R = rng(41);
    scene.add(new THREE.AmbientLight(0xffc8a0, 1.2)); const dl = new THREE.DirectionalLight(0xffd0a0, 2.0); dl.position.set(3, 6, 5); scene.add(dl);
    const mt = canvasTex(1024, 1024, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#ffb347'); gr.addColorStop(0.5, '#e4572e'); gr.addColorStop(1, '#6b140c'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const R2 = rng(8); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(255,${200 + R2() * 55},${80 + R2() * 80},${R2() * 0.25})`; c.beginPath(); c.arc(R2() * w, R2() * h, 5 + R2() * 35, 0, 7); c.fill(); } });
    const bg = add(scene, new THREE.SphereGeometry(60, 32, 20), toon(0xffffff, { map: mt, side: THREE.BackSide, noLine: true }), [0, 0, 0]); bg.material.userData.outlineParameters = { visible: false };
    const blobs = []; for (let i = 0; i < 40; i++) { const m = add(scene, new THREE.IcosahedronGeometry(0.3 + R() * 0.7, 1), basic(R() < 0.5 ? 0xffa53a : 0xffd27a, { transparent: true, opacity: 0.8 }), [(R() - 0.5) * 24, (R() - 0.5) * 16, -4 - R() * 10]); m.userData = { sp: 0.4 + R() * 0.8, y0: m.position.y, ph: R() * 6 }; blobs.push(m); }
    // placa en dos pedazos con grieta brillante
    const slab = new THREE.Group(); slab.rotation.z = -0.45; scene.add(slab);
    const sM = toon(0x3d4a5c);
    const A = add(slab, new THREE.BoxGeometry(3.6, 1.4, 3), sM, [-1.85, 0, 0]), B = add(slab, new THREE.BoxGeometry(3.6, 1.4, 3), sM, [1.85, 0, 0]);
    const crack = add(slab, new THREE.BoxGeometry(0.12, 1.45, 3.05), basic(0xffe680), [0, 0, 0]);
    const flash = add(scene, new THREE.SphereGeometry(1, 24, 16), basic(0xffffff, { transparent: true, opacity: 0, depthWrite: false }), [0, 0, 0]);
    const ring = add(scene, new THREE.TorusGeometry(1, 0.08, 6, 64), basic(0xfff1a8, { transparent: true, opacity: 0, depthWrite: false }), [0, 0, 0]);
    const TB = 46.4;
    S.push({
      t0: 43.36,
      render(t, lt) {
        blobs.forEach(m => { m.position.y = m.userData.y0 + ((t - 43.36) * m.userData.sp) % 8; m.position.x += Math.sin(t + m.userData.ph) * 0.002; });
        const c = clamp((t - 45.6) / 0.8, 0, 1); crack.scale.set(1, c, 1); crack.visible = c > 0;
        const u = clamp((t - TB) / 0.8, 0, 1);
        A.position.set(-1.85 - easeOut(u) * 0.6, -easeOut(u) * 0.35, 0); A.rotation.z = easeOut(u) * 0.12;
        B.position.set(1.85 + easeOut(u) * 0.6, easeOut(u) * 0.25, 0); B.rotation.z = -easeOut(u) * 0.1;
        flash.material.opacity = t > TB ? 0.85 * Math.exp(-(t - TB) * 5) : 0; flash.scale.setScalar(1 + (t - TB) * 6);
        ring.material.opacity = t > TB ? Math.max(0, 1 - (t - TB) / 0.8) : 0; ring.scale.setScalar(0.5 + Math.max(0, t - TB) * 12);
        const k = ease(lt / 3.84); cameraLook(camera, V(lerp(-3, 2.5, k), lerp(2.2, 1.2, k), lerp(13, 10.5, k)), V(0, 0, 0));
        if (t > TB) shakeCam(camera, t, 0.25 * Math.exp(-(t - TB) * 2.5));
        return scene;
      },
      overlay(t) {
        labelAt('LAVA Y ROCA DERRETIDA', V(0, 2.5, -2), 0, -300, fadeIn(t, 44.1) * (1 - fadeIn(t, 45.8, 0.2)), { color: '#ffe9a8' });
        labelAt('¡SE ROMPE!', V(0, 0.8, 1.5), 0, -300, fadeIn(t, 46.45, 0.15), { size: 52, color: '#FFD60A' });
      },
    });
  }

  // ======================= 9) Globo: solo una docena de lugares en el mundo
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x060b1c);
    const st = []; const R = rng(31); for (let i = 0; i < 400; i++) { const v = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(300); st.push(v.x, v.y, v.z); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false })));
    scene.add(new THREE.AmbientLight(0xffffff, 0.9)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(-5, 3, 8); scene.add(dl);
    const globe = new THREE.Group(); scene.add(globe);
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(10, 720, 360), globeMat()));
    const SPOTS = [[-71.3, -7.4], [-63.5, -27], [-3.7, 37.1], [-175.5, -21], [-178, -30], [178, -17.5], [145.5, 18], [139.5, 28], [131, 43], [147, 46], [125.5, 6.5], [123, -7]];
    const dots = SPOTS.map(([lo, la], i) => {
      const gp = new THREE.Group(); gp.position.copy(GLL(lo, la, 10.2)); gp.lookAt(GLL(lo, la, 20)); globe.add(gp);
      add(gp, new THREE.SphereGeometry(0.28, 16, 12), toon(0xe0262b), [0, 0, 0]);
      const r = add(gp, new THREE.TorusGeometry(0.5, 0.06, 6, 40), basic(0xff3b30, { transparent: true, opacity: 0.8, depthWrite: false }), [0, 0, 0.05]);
      return { gp, r, i };
    });
    S.push({
      t0: 47.2,
      render(t, lt) {
        const lon = lerp(-62, -205, ease(lt / 3.04)); const v = GLL(lon, -5);
        globe.rotation.y = 0; globe.rotation.y = -Math.atan2(v.x, v.z); globe.rotation.x = 0.12;
        dots.forEach(({ gp, r, i }) => { const k = easeOut((t - 47.35 - i * 0.12) / 0.25); gp.scale.setScalar(k); const u = ((t * 1.1) + i * 0.3) % 1; r.scale.setScalar(1 + u * 1.6); r.material.opacity = 0.85 * (1 - u); });
        cameraLook(camera, V(0, 3, lerp(36, 32, ease(lt / 3))), V(0, 0, 0));
        return scene;
      },
      overlay(t) { if (t < 48.0) labelAt('ACRE', globe.localToWorld(GLL(-71.3, -7.4, 10.3)), -160, 120, fadeIn(t, 47.3) * (1 - fadeIn(t, 47.8, 0.15)), { color: '#ffb15c' }); },
    });
  }

  // ======================= 10) En la calle: lugar abierto, lejos de edificios y cables
  {
    const scene = new THREE.Scene(); const R = rng(51);
    sky(scene, 0x3d95e6, 0xd8eefa); scene.fog = new THREE.Fog(0xd8eefa, 60, 200);
    lights(scene, { pos: [18, 30, 12], ext: 40, far: 120, int: 2.3 });
    ground(scene, 300, 300, 10, 0x8fbf5a);
    add(scene, new THREE.PlaneGeometry(200, 8), toon(0x55585e, { noLine: true }), [0, 0.02, 0], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 30; i++) add(scene, new THREE.PlaneGeometry(2.2, 0.25), toon(0xf2f2ee, { noLine: true }), [-60 + i * 5, 0.03, 0], [-Math.PI / 2, 0, 0]);
    add(scene, new THREE.BoxGeometry(200, 0.15, 3), toon(0xd6d0c2), [0, 0.075, -5.5]);
    for (let i = 0; i < 9; i++) building(scene, -32 + i * 8, -11, 7.4, 7, 3 + (i % 3), PAL[i % PAL.length], 0, 'flat');
    // postes con cables sobre la vereda
    const ppos = [-24, -12, 0, 12, 24];
    for (const x of ppos) { add(scene, new THREE.CylinderGeometry(0.1, 0.13, 7, 8), toon(0x8a8178), [x, 3.5, -4.4]); add(scene, new THREE.BoxGeometry(1.6, 0.12, 0.12), toon(0x8a8178), [x, 6.6, -4.4]); }
    const cableM = toon(0x1e1e1e, { noLine: true });
    for (let i = 0; i < ppos.length - 1; i++) for (const dx of [-0.6, 0.6]) {
      const a = V(ppos[i] + dx, 6.7, -4.4), b = V(ppos[i + 1] + dx, 6.7, -4.4);
      const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(V(0, -0.9, 0)), b]); scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.025, 4), cableM));
    }
    // plaza abierta del otro lado
    add(scene, new THREE.BoxGeometry(200, 0.15, 2.5), toon(0xd6d0c2), [0, 0.075, 5.25]);
    for (let i = 0; i < 12; i++) jtree(scene, -40 + R() * 80, 28 + R() * 20, 1, R);
    // zonas: peligro (rojo) y segura (verde)
    const red = add(scene, new THREE.PlaneGeometry(60, 6.5), basic(0xff2a2a, { transparent: true, opacity: 0, depthWrite: false }), [0, 0.18, -7.2], [-Math.PI / 2, 0, 0]);
    const green = add(scene, new THREE.CircleGeometry(4.5, 40), basic(0x2ecc71, { transparent: true, opacity: 0, depthWrite: false }), [3, 0.06, 15], [-Math.PI / 2, 0, 0]);
    const man = figure({ shirt: 0x2e86de, pants: 0x2b3440, skin: 0xb57850 }); man.root.scale.setScalar(1.6); scene.add(man.root);
    const path = new THREE.CatmullRomCurve3([V(-1.5, 0, -5.4), V(0, 0, -1), V(1.5, 0, 6), V(3, 0, 14.5)]);
    S.push({
      t0: 57.6,
      render(t, lt) {
        const u = ease((t - 58.0) / 2.6); const p = path.getPoint(u), tg = path.getTangent(Math.min(u, 0.99));
        man.root.position.set(p.x, 1.2, p.z); man.root.rotation.y = Math.atan2(-tg.z, tg.x);
        if (u < 1 && t > 58.0) walk(man, (t - 58) * 11, 1, { browUp: 1 }); else { applyPose(man, mkPose({ lsz: 0.2, rsz: 0.2 })); legs(man, 0, 0); }
        red.material.opacity = 0.45 * fadeIn(t, 59.9, 0.3); green.material.opacity = 0.55 * fadeIn(t, 59.2, 0.3);
        const k = ease(lt / 4.1); cameraLook(camera, V(lerp(5, 8, k), lerp(7, 10, k), lerp(23, 26, k)), V(1, 1.5, lerp(3, 6, k)));
        shakeCam(camera, t, 0.03);
        return scene;
      },
      overlay(t) {
        if (t > 59.2) { const [x, y] = project(V(3, 0.2, 15)); ctx.icon(x + 170, y - 260, true, 60, fadeIn(t, 59.2, 0.15)); }
        if (t > 59.9) { const [x, y] = project(V(-4, 1.2, -6)); ctx.icon(x, y, false, 55, fadeIn(t, 59.9, 0.15)); label('LEJOS DE EDIFICIOS Y CABLES', W / 2, y + 95, undefined, undefined, fadeIn(t, 59.95), { size: 34, color: '#ffb0a8' }); }
      },
    });
  }
  return S;
}
