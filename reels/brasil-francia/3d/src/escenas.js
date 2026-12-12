// Escenas 3D low-poly del reel "¿Brasil limita con Francia?".
import { THREE, W, H, toon, add, V, clamp, lerp, sstep, ease, easeOut, rng, sky, lights, canvasTex } from './base.js';
import { person, mkPose, applyPose, rbox, basic, hatch, roundCar } from './modelos.js';
import { palm, building, sea, smoke, PAL, flag, pole } from './mundo.js';
const FRA = await fetch('/datos/fra.json').then(r => r.json());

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
function jungle(parent, R, n, area, avoid = () => false, s0 = 1) {
  for (let i = 0; i < n; i++) { const x = area[0] + R() * (area[1] - area[0]), z = area[2] + R() * (area[3] - area[2]); if (avoid(x, z)) continue; jtree(parent, x, z, s0 * (0.8 + R() * 0.7), R); }
}
// cinta (río/camino) a lo largo de una curva
function ribbon(parent, pts, width, y, mat) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, y, z))); const N = 160; const pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = curve.getPoint(i / N), t = curve.getTangent(i / N); const nx = -t.z, nz = t.x; const l = Math.hypot(nx, nz) || 1; pos.push(p.x + nx / l * width / 2, y, p.z + nz / l * width / 2, p.x - nx / l * width / 2, y, p.z - nz / l * width / 2); if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; parent.add(m); return { mesh: m, curve };
}
function figure(o) {
  const p = person({ stand: true, legs: o.pants, sleeve: o.sleeve ?? 'short', hairStyle: o.hairStyle ?? 'short', hair: o.hair ?? 0x2a1a10, skin: o.skin ?? 0xb57850, shirt: o.shirt, collar: o.collar, shoe: o.shoe ?? 0x1e1e1e });
  return p;
}
function walk(p, ph, amt = 1, extra = {}) {
  const s = Math.sin(ph) * amt;
  applyPose(p, mkPose({ lsz: -s * 0.5 + 0.05, rsz: s * 0.5 + 0.05, lez: 0.2, rez: 0.2, ...extra }));
  const [a, b] = p.root.userData.hips; a.rotation.z = s * 0.55; b.rotation.z = -s * 0.55;
}
// banderas
export const flagFrancia = (w, h) => flag(['#ffffff'], w, h, { draw(g, W, H) { g.fillStyle = '#0055A4'; g.fillRect(0, 0, W / 3, H); g.fillStyle = '#EF4135'; g.fillRect(W * 2 / 3, 0, W / 3, H); } });
const flagUE = (w, h) => flag(['#003399'], w, h, { draw(g, W, H) { g.fillStyle = '#FFCC00'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, cx = W / 2 + Math.cos(a) * H * 0.33, cy = H / 2 + Math.sin(a) * H * 0.33; g.beginPath(); for (let k = 0; k < 10; k++) { const b = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? H * 0.022 : H * 0.055; g.lineTo(cx + Math.cos(b) * r, cy + Math.sin(b) * r); } g.fill(); } } });
const flagBrasil = (w, h) => flag(['#009C3B'], w, h, { draw(g, W, H) { g.fillStyle = '#FFDF00'; g.beginPath(); g.moveTo(W * 0.08, H / 2); g.lineTo(W / 2, H * 0.1); g.lineTo(W * 0.92, H / 2); g.lineTo(W / 2, H * 0.9); g.fill(); g.fillStyle = '#002776'; g.beginPath(); g.arc(W / 2, H / 2, H * 0.23, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(W / 2 + 30, H / 2 + 60, H * 0.38, 3.5, 4.6); g.stroke(); } });


// ---------- globo estilo "Alaska": países en colores con bordes y la tierra levantada ----------
let GLOBE_MAT = null;
function globeMat() {
  if (GLOBE_MAT) return GLOBE_MAT;
  const L = new THREE.TextureLoader(); const map = L.load('/datos/estilo_mundo.png'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const disp = L.load('/datos/tierra_mundo.png');
  GLOBE_MAT = new THREE.MeshToonMaterial({ map, displacementMap: disp, displacementScale: 0.16, gradientMap: toon(0xffffff).gradientMap });
  GLOBE_MAT.userData.outlineParameters = { thickness: 0.004, color: [0, 0, 0], alpha: 1 };
  return GLOBE_MAT;
}
// ---------- globo con regiones que se levantan (estilo bloque) ----------
const GLL = (lon, lat, r = 10) => { const phi = (lon + 180) / 360 * Math.PI * 2, th = (90 - lat) / 180 * Math.PI; return V(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r); };
function globeScene() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x060b1c);
  const st = []; const R = rng(31); for (let i = 0; i < 400; i++) { const v = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(300); st.push(v.x, v.y, v.z); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false })));
  scene.add(new THREE.AmbientLight(0xffffff, 0.9)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(-5, 3, 8); scene.add(dl);
  const globe = new THREE.Group(); scene.add(globe);
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(10, 720, 360), globeMat()));
  return { scene, globe };
}
function sphereSlab(parent, rings, topMat, wallMat) {
  const T = [], Wl = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  rings.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  const cen = GLL((x0 + x1) / 2, (y0 + y1) / 2).normalize();
  for (const ring of rings) {
    const pts = ring.slice(); const f = pts[0], l = pts[pts.length - 1]; if (f[0] === l[0] && f[1] === l[1]) pts.pop();
    const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), []);
    tris.forEach(([a, b, c]) => {
      const A = GLL(...pts[a]), B = GLL(...pts[b]), C = GLL(...pts[c]);
      const n = B.clone().sub(A).cross(C.clone().sub(A)); T.push(...(n.dot(A) >= 0 ? [pts[a], pts[b], pts[c]] : [pts[a], pts[c], pts[b]]));
    });
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]; const A = GLL(...a), B = GLL(...b);
      const out = A.clone().add(B).multiplyScalar(0.5).normalize().sub(cen); const n = B.clone().sub(A).cross(A.clone().multiplyScalar(-0.02));
      const q = [[a, 1], [a, 0], [b, 0], [a, 1], [b, 0], [b, 1]];
      Wl.push(...(n.dot(out) >= 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]));
    }
  }
  const mk = (list, top, mat) => {
    const g = new THREE.BufferGeometry(); const n = list.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    if (top) g.setAttribute('uv', new THREE.Float32BufferAttribute(list.flatMap(([x, y]) => [(x - x0) / (x1 - x0), (y - y0) / (y1 - y0)]), 2));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; parent.add(m); return { m, g, list };
  };
  const top = mk(T, true, topMat), wall = mk(Wl.map(q => q[0]), false, wallMat); const kinds = Wl.map(q => q[1]);
  let cur = -1;
  return {
    top: top.m, wall: wall.m,
    setLift(h) {
      if (h === cur) return; cur = h; const r1 = 10.18 + h, r0 = 9.97;
      const pa = top.g.attributes.position.array; top.list.forEach((p, i) => { const v = GLL(p[0], p[1], r1); pa.set([v.x, v.y, v.z], i * 3); });
      top.g.attributes.position.needsUpdate = true; top.g.computeVertexNormals();
      const pw = wall.g.attributes.position.array; wall.list.forEach((p, i) => { const v = GLL(p[0], p[1], kinds[i] ? r1 : r0); pw.set([v.x, v.y, v.z], i * 3); });
      wall.g.attributes.position.needsUpdate = true; wall.g.computeVertexNormals();
    },
  };
}
const FLAG_TEX = canvasTex(300, 200, (g, w, h) => { g.fillStyle = '#0055A4'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#ffffff'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#EF4135'; g.fillRect(2 * w / 3, 0, w / 3, h); });

export function escenas(ctx) {
  const { camera, labelAt, label, g, bigText, fitSize } = ctx;
  const S = [];

  // ======================= 1) Cayena: "la Guayana Francesa no es un país. Es Francia misma..."
  {
    const scene = new THREE.Scene(); const R = rng(3);
    sky(scene, 0x3d95e6, 0xd8eefa); scene.fog = new THREE.Fog(0xd8eefa, 70, 260);
    lights(scene, { pos: [18, 30, 12], ext: 40, far: 120, int: 2.4 });
    ground(scene, 300, 300, 10, 0x8fbf5a);
    add(scene, new THREE.PlaneGeometry(9, 200), toon(0x55585e, { noLine: true }), [0, 0.02, -40], [-Math.PI / 2, 0, 0]).castShadow = false;
    for (const x of [-6.2, 6.2]) add(scene, new THREE.BoxGeometry(3.4, 0.18, 200), toon(0xd6d0c2), [x, 0.09, -40]).castShadow = false;
    for (let i = 0; i < 40; i++) add(scene, new THREE.PlaneGeometry(0.25, 2.2), toon(0xf2f2ee, { noLine: true }), [0, 0.03, 30 - i * 5], [-Math.PI / 2, 0, 0]);
    // casas criollas con balcones
    const HC = [0xf6d77e, 0x9fd8c4, 0xf2a48a, 0x9cc6ea, 0xc9b3e0, 0xf3e6cf, 0xb8dc8f, 0xf0bfc8];
    for (const sg of [-1, 1]) for (let i = 0; i < 11; i++) {
      const z = 26 - i * 8.2, x = sg * 12; const b = building(scene, x, z, 7.6, 7, 2, HC[(i * 3 + (sg > 0 ? 1 : 0)) % HC.length], sg > 0 ? -Math.PI / 2 : Math.PI / 2, i % 3 ? 'tile' : 'flat');
      const bal = new THREE.Group(); bal.position.set(x - sg * 3.9, 3.3, z); scene.add(bal);
      add(bal, new THREE.BoxGeometry(1.4, 0.15, 6.6), toon(0xf4f4f4), [0, 0, 0]);
      for (let k = 0; k < 9; k++) add(bal, new THREE.BoxGeometry(0.06, 1.0, 0.06), toon(0xffffff), [-sg * 0.65, 0.5, -3.2 + k * 0.8]);
      add(bal, new THREE.BoxGeometry(0.08, 0.08, 6.6), toon(0xffffff), [-sg * 0.65, 1.0, 0]);
    }
    for (let i = 0; i < 9; i++) for (const sg of [-1, 1]) palm(scene, sg * 6.6, 22 - i * 9.5, 0.9);
    // alcaldía con banderas
    const hall = new THREE.Group(); hall.position.set(0, 0, -62); scene.add(hall);
    add(hall, new THREE.BoxGeometry(24, 9, 8), toon(0xf7f3ea), [0, 4.5, 0]); add(hall, new THREE.BoxGeometry(25, 0.8, 9), toon(0x9aa3ad), [0, 9.4, 0]);
    for (let i = 0; i < 6; i++) add(hall, new THREE.CylinderGeometry(0.35, 0.4, 7.5, 10), toon(0xffffff), [-8.5 + i * 3.4, 3.75, 4.6]);
    // portón grande (arco) por donde pasa la calle
    add(hall, new THREE.BoxGeometry(10, 6.2, 0.3), toon(0x2a2320), [0, 3.1, 4.06]);
    add(hall, new THREE.TorusGeometry(5, 0.35, 10, 32, Math.PI), toon(0xe9e1cf), [0, 6.1, 4.25]);
    const fF = flagFrancia(4, 2.7), fE = flagUE(4, 2.7);
    const p1 = pole(hall, -3, 5.5, 9); p1.position.y = 9.8; fF.group.position.y = 7.8; p1.add(fF.group);
    const p2 = pole(hall, 3, 5.5, 9); p2.position.y = 9.8; fE.group.position.y = 7.8; p2.add(fE.group);
    // autos y gente
    // tránsito de ida (carril derecho, se aleja) y de vuelta (carril izquierdo, viene)
    const cars = [[0xd23b3b, 1, -4], [0x2f7fbf, 1, -21], [0xf2f2f2, -1, -52], [0x2bb673, -1, -30], [0xffc300, -1, -74]].map(([col, dir, z0]) => {
      const c = roundCar(col); c.dir = dir; c.z0 = z0; c.root.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(c.root); return c; });
    const shirts = [0xe63946, 0x1d7fd6, 0xffc300, 0x2bb673, 0xff6fa8, 0xffffff, 0x8e44ad];
    const people = []; for (let i = 0; i < 10; i++) { const p = figure({ shirt: shirts[i % shirts.length], pants: [0x3b5b8c, 0x2b2b2b, 0xd9c7a0][i % 3], skin: [0xb57850, 0x8a5a3a, 0xe0ac84, 0x6e4630][i % 4], hairStyle: i % 3 === 0 ? 'long' : 'short' }); scene.add(p.root); people.push({ p, sg: i % 2 ? 1 : -1, z0: 24 - i * 6.5, sp: 1 + R() * 0.4 }); }
    S.push({
      t0: 11.4,
      render(t, lt) {
        fF.update(t); fE.update(t);
        cars.forEach(c => { const z = c.z0 - c.dir * lt * 5.5; c.root.position.set(c.dir > 0 ? 2.2 : -2.2, 0, z); c.root.visible = z > -55; c.wheels.forEach(w => w.spin.rotation.z = -lt * 5.5 / 0.33); });
        people.forEach(({ p, sg, z0, sp }, i) => { p.root.position.set(sg * 6.2 + (i % 3) * 0.3 * sg, 0.76 + 0.18, z0 - sg * lt * sp * 1.3); p.root.rotation.y = sg > 0 ? Math.PI / 2 : -Math.PI / 2; walk(p, t * 6 * sp + i, 1); });
        const k = ease(lt / 7.3);
        const pos = lt < 3.3 ? V(lerp(0.5, 0, ease(lt / 3.3)), lerp(2.4, 2.8, ease(lt / 3.3)), lerp(24, 6, ease(lt / 3.3))) : V(0, lerp(2.6, 5.5, ease((lt - 3.3) / 4)), lerp(6, -24, ease((lt - 3.3) / 4)));
        cameraLook(camera, pos, V(0, lerp(3, 8, k), -62));
        return scene;
      },
      overlay(t) {
        labelAt('CAYENA · GUAYANA FRANCESA', V(-12, 8, 2), 80, -300, fadeIn(t, 11.6) * (1 - fadeIn(t, 14.3)), { size: 32 });
        if (t > 14.7 && t < 16.6) {
          const lt = t - 14.7, s = lt < 0.18 ? lerp(0.3, 1.12, easeOut(lt / 0.18)) : lt < 0.3 ? lerp(1.12, 1, (lt - 0.18) / 0.12) : 1, a = 1 - fadeIn(t, 16.3);
          bigText('ES', W / 2, 520, 200, '#ffffff', a, s, 'Anton', 22);
          bigText('FRANCIA', W / 2, 720, fitSize('FRANCIA', 280, 980), '#ffffff', a, s, 'Anton', 26);
          // subrayado tricolor
          g.save(); g.globalAlpha = a; const w = 600 * s; [['#0055A4', 0], ['#ffffff', 1], ['#EF4135', 2]].forEach(([c, i]) => { g.fillStyle = c; g.fillRect(W / 2 - w / 2 + i * w / 3, 860, w / 3, 26); }); g.strokeStyle = '#000'; g.lineWidth = 5; g.strokeRect(W / 2 - w / 2, 860, w, 26); g.restore();
        }
      },
    });
  }


  // ======================= 1b) Globo: "Es Francia misma, un departamento de ultramar en plena Sudamérica"
  {
    const { scene, globe } = globeScene();
    const topM = toon(0xffffff, { map: FLAG_TEX }), wallM = toon(0x1d3f8f);
    const fr = sphereSlab(globe, FRA.FRA_MET, topM, wallM), gu = sphereSlab(globe, FRA.GUF, topM, wallM);
    const paris = [2.35, 48.85], cay = [-52.33, 4.93];
    const arcPts = []; for (let i = 0; i <= 60; i++) { const u = i / 60; arcPts.push(GLL(lerp(paris[0], cay[0], u), lerp(paris[1], cay[1], u), 10.6 + Math.sin(u * Math.PI) * 3.2)); }
    const arcC = new THREE.CatmullRomCurve3(arcPts); let arcM = null; const arcMat = basic(0xffd60a, { line: 0.004 });
    const c = GLL(-22, 25); const yaw = -Math.atan2(c.x, c.z);
    S.push({
      t0: 15.9,
      render(t, lt) {
        globe.rotation.set(24 * Math.PI / 180, yaw + 0.25 - lt * 0.09, 0, 'XYZ');
        const lf = 0.25 + 0.5 * easeOut((lt - 0.1) / 0.6) - 0.25 * easeOut((lt - 0.7) / 0.6) + 0.03 * Math.sin(t * 4);
        fr.setLift(Math.max(0.05, lf)); gu.setLift(Math.max(0.05, 0.25 + 0.6 * easeOut((lt - 0.4) / 0.6) - 0.3 * easeOut((lt - 1.1) / 0.6) + 0.03 * Math.sin(t * 4 + 1)));
        const k = clamp((t - 16.3) / 1.2, 0.02, 1);
        if (arcM) { globe.remove(arcM); arcM.geometry.dispose(); }
        arcM = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcC.getPoints(80).slice(0, Math.max(2, Math.floor(81 * k)))), 50, 0.13, 8), arcMat); globe.add(arcM);
        cameraLook(camera, V(0, 0, lerp(37, 33, ease(lt / 2.8))), V(0, 0.8, 0));
        return scene;
      },
      overlay(t) {
        globe.updateMatrixWorld(true);
        labelAt('FRANCIA (EUROPA)', globe.localToWorld(GLL(2.5, 47, 10.8)), -190, -220, fadeIn(t, 16.0));
        labelAt('GUAYANA FRANCESA', globe.localToWorld(GLL(-53, 4, 10.8)), 230, 90, fadeIn(t, 16.4));
        labelAt('DEPARTAMENTO DE ULTRAMAR', globe.localToWorld(arcC.getPoint(0.5)), 0, -260, fadeIn(t, 16.9), { size: 32, color: '#FFD60A' });
      },
    });
  }

  // ======================= 2) Euros
  {
    const scene = new THREE.Scene(); const R = rng(5);
    scene.background = new THREE.Color(0x3b2a1e);
    lights(scene, { pos: [4, 10, 6], ext: 8, far: 30, int: 2.4, hemi: 1.0 });
    add(scene, new THREE.BoxGeometry(30, 0.4, 30), toon(0x7a4a28), [0, -0.2, 0]);
    // billetes de euro genéricos (diseño propio, no reproducen los reales)
    const note = (v, c1, c2) => canvasTex(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(380, 128, 20 + i * 9, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(14, 14, w - 28, 6); g.fillRect(14, h - 20, w - 28, 6);
      g.fillStyle = '#ffd94a'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.arc(380 + Math.cos(a) * 48, 128 + Math.sin(a) * 48, 6, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 6; g.font = 'bold 120px Arial'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.strokeText(v, 40, 120); g.fillText(v, 40, 120); g.font = 'bold 76px Arial'; g.strokeText('€', 380 - 22, 132); g.fillText('€', 380 - 22, 132);
      g.font = 'bold 30px Arial'; g.fillText('EURO', 44, 205);
    });
    const kinds = [note('20', '#3b6fc7', '#7fb0f0'), note('50', '#e07a1f', '#f5b569'), note('10', '#d1434a', '#f08a8e')].map(tx => toon(0xffffff, { map: tx, side: THREE.DoubleSide }));
    const coins = [];
    for (let i = 0; i < 28; i++) {
      const geo = new THREE.PlaneGeometry(1.5, 0.75, 10, 2); geo.rotateX(-Math.PI / 2); const base = geo.attributes.position.array.slice();
      const c = new THREE.Mesh(geo, kinds[i % 3]); c.castShadow = true; scene.add(c);
      coins.push({ c, geo, base, x: (R() - 0.5) * 3.6, z: (R() - 0.5) * 2.6, t0: 18.6 + R() * 1.3, ry: R() * 6, sp: R() * 6, h: 0.02 + i * 0.012, ph: R() * 6 });
    }
    S.push({
      t0: 18.7,
      render(t, lt) {
        coins.forEach(o => {
          const k = clamp((t - o.t0) / 0.9, 0, 1); o.c.visible = t > o.t0 - 0.05;
          const fall = easeOut(k); o.c.position.set(o.x + Math.sin(t * 3 + o.ph) * 0.4 * (1 - k), lerp(6, o.h, fall), o.z + Math.cos(t * 2.5 + o.ph) * 0.3 * (1 - k));
          o.c.rotation.set(Math.sin(t * 4 + o.ph) * 0.6 * (1 - k), o.ry + (1 - k) * 2, Math.cos(t * 3.5 + o.sp) * 0.5 * (1 - k));
          const p = o.geo.attributes.position.array, b = o.base, cr = 0.18 * (1 - k) + 0.03;
          for (let j = 0; j < p.length; j += 3) p[j + 1] = b[j + 1] + Math.sin(b[j] * 2.2 + t * 6 + o.ph) * cr;
          o.geo.attributes.position.needsUpdate = true; o.geo.computeVertexNormals();
        });
        const k = ease(lt / 1.5); cameraLook(camera, V(lerp(1.5, -0.8, k), lerp(5.2, 4.2, k), lerp(5.5, 4.6, k)), V(0, 0.3, 0));
        return scene;
      },
      overlay(t) { labelAt('EURO €', V(0, 1.0, 0), 220, -380, fadeIn(t, 19.0)); },
    });
  }

  // ======================= 3) Leyes europeas: bandera de la UE
  {
    const scene = new THREE.Scene(); const R = rng(9);
    sky(scene, 0x2f86da, 0xdcefff); lights(scene, { pos: [10, 25, 20], ext: 25, far: 80, int: 2.3 });
    ground(scene, 200, 200, 4, 0x7fb24e);
    const bld = building(scene, 0, -14, 26, 10, 3, 0xf3e6cf, 0, 'flat');
    const fE = flagUE(6, 4), fF = flagFrancia(6, 4);
    const pA = pole(scene, -3.2, -2, 12); fE.group.position.y = 10; pA.add(fE.group);
    const pB = pole(scene, 3.2, -2, 12); fF.group.position.y = 10; pB.add(fF.group);
    for (let i = 0; i < 4; i++) palm(scene, -14 + i * 9.3, 2, 1.0);
    S.push({
      t0: 20.2,
      render(t, lt) { fE.update(t, 1.3); fF.update(t + 1, 1.3); const k = ease(lt / 1.6); cameraLook(camera, V(lerp(-6, 4, k), lerp(4, 6, k), lerp(14, 12, k)), V(0, 9.2, -2)); return scene; },
      overlay(t) { labelAt('UNIÓN EUROPEA', V(-0.2, 12, -2), -80, -280, fadeIn(t, 20.4)); },
    });
  }

  // ======================= 4) Votación para presidente de Francia
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9e2d4);
    lights(scene, { pos: [4, 10, 8], ext: 10, far: 40, int: 2.0, hemi: 1.3, skyC: 0xfff6e8 });
    add(scene, new THREE.BoxGeometry(30, 0.2, 30), toon(0xb08a5a), [0, -0.1, 0]);
    add(scene, new THREE.BoxGeometry(30, 10, 0.3), toon(0xf1ebde), [0, 5, -6]);
    const flatF = canvasTex(300, 200, (g, w, h) => { g.fillStyle = '#0055A4'; g.fillRect(0, 0, w / 3, h); g.fillStyle = '#fff'; g.fillRect(w / 3, 0, w / 3, h); g.fillStyle = '#EF4135'; g.fillRect(w * 2 / 3, 0, w / 3, h); });
    add(scene, new THREE.PlaneGeometry(2.4, 1.6), toon(0xffffff, { map: flatF }), [-3.5, 4.3, -5.8]);
    // cabinas con cortina
    for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.position.set(1.5 + i * 2.1, 0, -4.2); scene.add(b); for (const x of [-0.9, 0.9]) add(b, new THREE.BoxGeometry(0.08, 2.4, 1.6), toon(0x8a8f99), [x, 1.2, 0]); add(b, new THREE.BoxGeometry(1.9, 0.08, 1.6), toon(0x8a8f99), [0, 2.4, 0]); const cur = add(b, new THREE.BoxGeometry(1.7, 1.7, 0.04), toon(0x2f4f9a), [0, 1.45, 0.78]); cur.userData.ph = i; b.userData.cur = cur; }
    add(scene, new THREE.BoxGeometry(3.2, 0.1, 1.1), toon(0x8b5a2b), [-1.2, 0.7, -0.75]);
    for (const [x, z] of [[-2.6, -1.2], [0.2, -1.2], [-2.6, -0.32], [0.2, -0.32]]) add(scene, new THREE.BoxGeometry(0.1, 0.7, 0.1), toon(0x6b4423), [x, 0.35, z]);
    // urna transparente
    const urn = new THREE.Group(); urn.position.set(-1.2, 0.75, -0.5); urn.scale.set(1, 0.7, 0.75); scene.add(urn);
    add(urn, new THREE.BoxGeometry(1.0, 0.9, 0.8), toon(0xbfe3ff, { transparent: true, opacity: 0.35, depthWrite: false }), [0, 0.45, 0]);
    add(urn, new THREE.BoxGeometry(1.06, 0.08, 0.86), toon(0x2b2b2b), [0, 0.92, 0]); add(urn, new THREE.BoxGeometry(1.06, 0.06, 0.86), toon(0x2b2b2b), [0, 0.0, 0]);
    for (let i = 0; i < 9; i++) add(urn, new THREE.BoxGeometry(0.28, 0.02, 0.2), toon(0x7aa7e0), [(i % 3 - 1) * 0.25, 0.05 + Math.floor(i / 3) * 0.03, (i % 2 - 0.5) * 0.2], [0, i, 0.1]);
    const env = add(scene, new THREE.BoxGeometry(0.32, 0.02, 0.22), toon(0x7aa7e0), [0, 0, 0]);
    add(urn, new THREE.BoxGeometry(0.42, 0.03, 0.07), toon(0x0a0a0a, { noLine: true }), [0, 0.965, 0]); // ranura
    const voter = figure({ shirt: 0xe67e22, pants: 0x2b2b2b, skin: 0x8a5a3a, hairStyle: 'long', hair: 0x1a1a1a }); voter.root.position.set(-1.2, 0.76, 1.0); voter.root.rotation.y = Math.PI / 2; scene.add(voter.root);
    const SLOT = V(-1.2, 0.75 + 0.965 * 0.7, -0.5);
    // buscar el gesto del brazo que deja la mano justo arriba de la ranura
    let RS = 1.4; { let best = 1e9; for (let a = 0.6; a <= 2.6; a += 0.02) { applyPose(voter, mkPose({ rsz: a, rez: 0.25, lsz: 0.1 })); voter.root.updateMatrixWorld(true); const y = voter.armR.hand.localToWorld(V(0, -0.09, 0)).y; const d = Math.abs(y - (SLOT.y + 0.2)); if (d < best) { best = d; RS = a; } } }
    const POSE_UP = (k, drop) => mkPose({ rsz: lerp(0.1, RS, k) - (RS - 0.2) * drop, rez: lerp(0.2, 0.25, k), lsz: 0.1, hr: 0.35, mouth: 0 });
    // acercar a la votante para que la mano llegue justo arriba de la ranura
    applyPose(voter, POSE_UP(1, 0)); voter.root.updateMatrixWorld(true);
    { const hp = voter.armR.hand.localToWorld(V(0, -0.09, 0)); voter.root.position.x += SLOT.x - hp.x; voter.root.position.z += SLOT.z - hp.z; }
    S.push({
      t0: 21.8,
      render(t, lt) {
        const k = ease((t - 22.0) / 0.75), drop = ease((t - 23.05) / 0.4);
        applyPose(voter, POSE_UP(k, drop));
        voter.root.updateMatrixWorld(true);
        const hp = voter.armR.hand.localToWorld(V(0, -0.09, 0));
        const top = SLOT.clone().add(V(0, 0.12, 0));
        if (t < 22.75) { env.position.copy(hp); env.rotation.set(lerp(0, Math.PI / 2, k), 0, 0); }
        else if (t < 22.95) { const u = ease((t - 22.75) / 0.2); env.position.copy(hp.clone().lerp(top, u)); env.rotation.set(Math.PI / 2, 0, 0); }
        else { const u = clamp((t - 22.95) / 0.45, 0, 1); env.position.set(SLOT.x, lerp(top.y, 0.83, u * u), SLOT.z); env.rotation.set(Math.PI / 2 * (1 - sstep(0.8, 1, u)), 0, 0); }
        const kk = ease(lt / 2.3); cameraLook(camera, V(lerp(2.4, 1.5, kk), lerp(2.3, 2.0, kk), lerp(3.4, 2.8, kk)), V(-1.2, 1.15, -0.5));
        return scene;
      },
      overlay(t) { labelAt('ELECCIÓN DEL PRESIDENTE DE FRANCIA', V(-1.2, 1.5, -0.5), 30, -380, fadeIn(t, 22.2), { size: 28 }); },
    });
  }

  // ======================= 5) Selva: "Pero espera, porque hay algo todavía más raro en esa selva"
  const tower = () => { const g = new THREE.Group(); const m = toon(0xd0d4da), r = toon(0xc0392b); for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) add(g, new THREE.BoxGeometry(0.35, 30, 0.35), m, [x, 15, z]); for (let i = 0; i < 10; i++) { add(g, new THREE.BoxGeometry(3.4, 0.25, 0.25), i % 2 ? r : m, [0, 3 + i * 2.9, -1.5]); add(g, new THREE.BoxGeometry(3.4, 0.25, 0.25), i % 2 ? r : m, [0, 3 + i * 2.9, 1.5]); add(g, new THREE.BoxGeometry(0.25, 0.25, 3.4), m, [-1.5, 3 + i * 2.9, 0]); } add(g, new THREE.BoxGeometry(4, 1, 4), r, [0, 30.5, 0]); return g; };
  {
    const scene = new THREE.Scene(); const R = rng(17);
    sky(scene, 0x4a9de0, 0xe6f3e6); scene.fog = new THREE.Fog(0xcfe6d4, 40, 260);
    lights(scene, { pos: [30, 40, 20], ext: 60, far: 200, int: 2.2, ground: 0x3f6a2a });
    ground(scene, 600, 600, 30, 0x2e6b2c, (x, z) => Math.sin(x * 0.05) * 1.2 + Math.sin(z * 0.04) * 1.2);
    const rio = ribbon(scene, [[-40, 60], [-10, 20], [12, -10], [-6, -50], [10, -100], [0, -160]], 12, 0.4, toon(0x6b8f6a, { noLine: true }));
    const onRiver = (x, z) => { for (let i = 0; i <= 60; i++) { const p = rio.curve.getPoint(i / 60); if (Math.hypot(p.x - x, p.z - z) < 9) return true; } return false; };
    jungle(scene, R, 650, [-90, 90, -200, 70], onRiver, 1.3);
    const mist = []; const mm = toon(0xffffff, { transparent: true, opacity: 0.35, noLine: true });
    for (let i = 0; i < 0; i++) { const m = add(scene, new THREE.SphereGeometry(6 + R() * 6, 10, 6), mm, [(R() - 0.5) * 120, 9 + R() * 4, -R() * 180], [0, 0, 0], [2, 0.35, 1]); m.castShadow = false; mist.push(m); }
    const birds = []; for (let i = 0; i < 5; i++) { const b = new THREE.Group(); scene.add(b); const col = [0xe74c3c, 0x2e86de, 0xf1c40f][i % 3]; add(b, new THREE.CapsuleGeometry(0.25, 0.7, 4, 8), toon(col), [0, 0, 0], [0, 0, Math.PI / 2]); const w1 = add(b, new THREE.BoxGeometry(0.5, 0.05, 1.3), toon(col), [0, 0, 0.7]); const w2 = add(b, new THREE.BoxGeometry(0.5, 0.05, 1.3), toon(col), [0, 0, -0.7]); add(b, new THREE.BoxGeometry(0.9, 0.04, 0.25), toon(0x2e86de), [-0.75, 0, 0]); birds.push({ b, w1, w2, i }); }
    const tw = tower(); tw.position.set(4, 0, -175); scene.add(tw);
    S.push({
      t0: 24.1,
      render(t, lt) {
        const z = lerp(50, -70, ease(lt / 4.0) * 0.6 + lt / 4.0 * 0.4);
        birds.forEach(({ b, w1, w2, i }) => { b.position.set(-6 + i * 3, 22 + Math.sin(t * 2 + i) * 0.6, z - 20 - i * 3 - lt * 8); b.rotation.y = Math.PI / 2; const f = Math.sin(t * 14 + i) * 0.7; w1.rotation.x = f; w2.rotation.x = -f; });
        mist.forEach((m, i) => m.position.x += 0);
        cameraLook(camera, V(lerp(-4, 2, lt / 4), lerp(25, 28, lt / 4), z), V(lerp(-2, 4, lt / 4), lerp(14, 19, lt / 4), z - 60));
        return scene;
      },
      overlay(t) { labelAt('SELVA AMAZÓNICA', V(0, 20, -60), 0, -300, fadeIn(t, 24.3) * (1 - fadeIn(t, 25.7)), { size: 32 }); labelAt('¿Y ESO?', V(4, 31, -175), -60, -220, fadeIn(t, 27.0), { size: 30 }); },
    });
  }

  // ======================= 6) Kourou: cohete despegando
  {
    const scene = new THREE.Scene(); const R = rng(23);
    sky(scene, 0x2f86da, 0xe3f0f6); scene.fog = new THREE.Fog(0xdfeee4, 80, 380);
    lights(scene, { pos: [40, 60, 40], ext: 50, far: 200, int: 2.4 });
    ground(scene, 600, 600, 20, 0x2e6b2c);
    add(scene, new THREE.CylinderGeometry(26, 26, 0.3, 40), toon(0xb9b3a6), [0, 0.15, 0]);
    add(scene, new THREE.BoxGeometry(10, 2.2, 10), toon(0x8f8a80), [0, 1.1, 0]);
    jungle(scene, R, 500, [-150, 150, -200, 120], (x, z) => { if (Math.hypot(x, z) < 30) return true; const u = clamp((x * -60 + z * 70) / (60 * 60 + 70 * 70), 0, 1.3); return Math.hypot(x + 60 * u, z - 70 * u) < 14; }, 1.4);
    const tw = tower(); tw.position.set(-6, 2.2, 0); tw.scale.setScalar(0.9); scene.add(tw);
    const rocket = new THREE.Group(); rocket.position.set(0, 2.2, 0); scene.add(rocket);
    const white = toon(0xf4f6f8), grey = toon(0x2d3238), black = toon(0x1a1a1a);
    add(rocket, new THREE.CylinderGeometry(1.3, 1.3, 20, 24), white, [0, 10, 0]);
    add(rocket, new THREE.ConeGeometry(1.3, 4.2, 24), white, [0, 22.1, 0]);
    add(rocket, new THREE.CylinderGeometry(1.32, 1.32, 1.2, 24), grey, [0, 17, 0]);
    for (const x of [-2.1, 2.1]) { add(rocket, new THREE.CylinderGeometry(0.7, 0.7, 13, 18), white, [x, 6.8, 0]); add(rocket, new THREE.ConeGeometry(0.7, 2.2, 18), white, [x, 14.4, 0]); add(rocket, new THREE.CylinderGeometry(0.5, 0.75, 1, 14), black, [x, -0.2, 0]); }
    add(rocket, new THREE.CylinderGeometry(0.8, 1.1, 1.2, 16), black, [0, -0.4, 0]);
    const flameM = basic(0xffb02e, { line: 0.004 }), coreM = basic(0xfff6c0);
    const flames = [[-2.1, 0.9], [2.1, 0.9], [0, 1.3]].map(([x, r]) => { const f = new THREE.Group(); f.position.set(x, -0.9, 0); rocket.add(f); add(f, new THREE.ConeGeometry(r, 6, 12), flameM, [0, -3, 0], [Math.PI, 0, 0]); add(f, new THREE.ConeGeometry(r * 0.55, 3.5, 10), coreM, [0, -1.8, 0], [Math.PI, 0, 0]); f.traverse(m => m.castShadow = false); return f; });
    const smokeM = toon(0xf2f2f2, { noLine: true }); const puffs = [];
    for (let i = 0; i < 40; i++) { const a = R() * 6.28; const m = add(scene, new THREE.IcosahedronGeometry(2.5, 1), smokeM, [0, 2, 0]); m.userData = { a, sp: 6 + R() * 10, t0: 28.75 + R() * 0.8, up: R() * 4 }; m.castShadow = false; puffs.push(m); }
    S.push({
      t0: 28.1,
      render(t, lt) {
        const ign = t > 28.7, rise = Math.max(0, t - 29.0);
        rocket.position.y = 2.2 + 3 * rise * rise + Math.sin(t * 60) * 0.03 * (ign ? 1 : 0);
        flames.forEach((f, i) => { f.visible = ign; const s = 0.8 + 0.3 * Math.sin(t * 40 + i) + Math.min(1, rise) * 0.8; f.scale.set(1, s, 1); });
        puffs.forEach(m => { const k = clamp((t - m.userData.t0) / 2.5, 0, 1); m.visible = k > 0; const r = 3 + easeOut(k) * m.userData.sp * 2.5; m.position.set(Math.cos(m.userData.a) * r, 2 + m.userData.up * k, Math.sin(m.userData.a) * r); m.scale.setScalar(0.6 + k * 2.2); });
        let pos, tgt;
        if (t < 28.7) { const k = ease((t - 28.1) / 0.6); pos = V(lerp(-56, -40, k), lerp(12, 9, k), lerp(65, 50, k)); tgt = V(0, lerp(14, 11, k), 0); }
        else { const k = ease((t - 28.7) / 1.2); pos = V(-40, lerp(9, 7, k), 50); tgt = V(0, Math.max(11, rocket.position.y + 10), 0); }
        cameraLook(camera, pos, tgt);
        return scene;
      },
      overlay(t) { labelAt('PUERTO ESPACIAL DE KOUROU', V(0, 3, 0), 60, 360, fadeIn(t, 32.5), { size: 32 }); labelAt('GUAYANA FRANCESA', V(-60, 6, -60), 0, -250, fadeIn(t, 28.4) * (1 - fadeIn(t, 30.4)), { size: 30 }); },
    });
  }

  // ======================= 7) Globo: "cerca del Ecuador el cohete gasta menos combustible"
  {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x060b1c);
    const st = []; const R = rng(31); for (let i = 0; i < 400; i++) { const v = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(300); st.push(v.x, v.y, v.z); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false })));
    scene.add(new THREE.AmbientLight(0xffffff, 0.9)); const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(-5, 3, 8); scene.add(dl);
    const globe = new THREE.Group(); scene.add(globe);
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(10, 720, 360), globeMat()));
    const ll = (lon, lat, r = 10) => { const phi = (lon + 180) / 360 * Math.PI * 2, th = (90 - lat) / 180 * Math.PI; return V(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r); };
    const eq = add(globe, new THREE.TorusGeometry(10.2, 0.09, 8, 120), basic(0xffd60a), [0, 0, 0], [Math.PI / 2, 0, 0]);
    const kou = ll(-52.65, 5.2, 10.25); add(globe, new THREE.SphereGeometry(0.28, 12, 8), basic(0xff3b3b, { line: 0.004 }), kou.toArray());
    // flechas de giro de la Tierra: larga en el Ecuador, corta lejos de él
    const spin = [[0, 44, 0xffd60a], [52, 14, 0x9cc3ff]].map(([lat, span, col]) => {
      const m = basic(col, { line: 0.004 }); const g = new THREE.Group(); globe.add(g); const lon0 = -82;
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => ll(lon0 + span * i / 29, lat, 10.45)));
      return { g, m, curve, span, lat };
    });
    let spinMeshes = [];
    // trayectoria del cohete hacia el este
    const arcPts = []; for (let i = 0; i <= 40; i++) { const u = i / 40; arcPts.push(ll(-52.65 + u * 70, 5.2 - u * 3, 10.1 + Math.sin(u * Math.PI * 0.8) * 3.2 + u * 1.2)); }
    const arcCurve = new THREE.CatmullRomCurve3(arcPts); let trail = null; const trM = basic(0xffffff);
    const yaw0 = -Math.atan2(kou.x, kou.z);
    S.push({
      t0: 34.2,
      render(t, lt) {
        globe.rotation.set(0.12, yaw0 + 0.5 - lt * 0.12, 0);
        const k = clamp((t - 35.6) / 1.8, 0.02, 1);
        if (trail) { globe.remove(trail); trail.geometry.dispose(); }
        const pts = arcCurve.getPoints(60).slice(0, Math.max(2, Math.floor(61 * k)));
        trail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.12, 6), trM); globe.add(trail);
        eq.scale.setScalar(1 + 0.004 * Math.sin(t * 8));
        spinMeshes.forEach(m => { m.parent.remove(m); m.geometry.dispose(); }); spinMeshes = [];
        spin.forEach(({ g, m, curve }, i) => {
          const k = clamp((t - 34.5 - i * 0.25) / 0.7, 0, 1); if (k < 0.03) return;
          const pts = curve.getPoints(40).slice(0, Math.max(2, Math.floor(41 * k)));
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, i ? 0.13 : 0.2, 8), m); g.add(tube); spinMeshes.push(tube);
          const a = pts[pts.length - 1], b = pts[pts.length - 2]; const cone = new THREE.Mesh(new THREE.ConeGeometry(i ? 0.32 : 0.48, i ? 0.8 : 1.1, 14), m);
          cone.position.copy(a); cone.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize()); g.add(cone); spinMeshes.push(cone);
        });
        cameraLook(camera, V(0, 3, lerp(34, 29, ease(lt / 3.7))), V(0, 1.2, 0));
        return scene;
      },
      overlay(t) {
        globe.updateMatrixWorld(true);
        labelAt('KOUROU', globe.localToWorld(kou.clone()), -200, -240, fadeIn(t, 34.4));
        labelAt('ECUADOR', globe.localToWorld(ll(-25, 0, 10.1)), 60, -330, fadeIn(t, 34.6) * (1 - fadeIn(t, 35.3)), { color: '#ffd60a' });
        labelAt('GIRA MÁS RÁPIDO', globe.localToWorld(spin[0].curve.getPoint(0.5)), -40, -170, fadeIn(t, 35.0) * (1 - fadeIn(t, 36.6)), { size: 32, color: '#ffd60a' });
        labelAt('MÁS LENTO', globe.localToWorld(spin[1].curve.getPoint(0.5)), -60, -200, fadeIn(t, 35.3) * (1 - fadeIn(t, 36.6)), { size: 30, color: '#9cc3ff' });
        labelAt('MENOS COMBUSTIBLE', globe.localToWorld(arcCurve.getPoint(clamp((t - 35.6) / 1.8, 0, 1))), 60, -300, fadeIn(t, 36.5), { size: 32 });
      },
    });
  }

  // ======================= 8) Camino: "cruzar de Brasil a Francia no pide avión ni barco"
  {
    const scene = new THREE.Scene(); const R = rng(41);
    sky(scene, 0x3d95e6, 0xe3f2e6); scene.fog = new THREE.Fog(0xcfe6d4, 40, 220);
    lights(scene, { pos: [20, 40, 10], ext: 40, far: 140, int: 2.3 });
    ground(scene, 400, 400, 10, 0x3f7f35);
    add(scene, new THREE.PlaneGeometry(8, 400), toon(0x4a4d52, { noLine: true }), [0, 0.03, -100], [-Math.PI / 2, 0, 0]).castShadow = false;
    for (let i = 0; i < 60; i++) add(scene, new THREE.PlaneGeometry(0.22, 2.4), toon(0xf5c542, { noLine: true }), [0, 0.05, 60 - i * 6], [-Math.PI / 2, 0, 0]);
    jungle(scene, R, 420, [-80, 80, -260, 70], (x) => Math.abs(x) < 7, 1.3);
    const sign = new THREE.Group(); sign.position.set(5.5, 0, -40); scene.add(sign);
    add(sign, new THREE.BoxGeometry(0.15, 3, 0.15), toon(0x777777), [0, 1.5, 0]);
    const st = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#1a7a3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#fff'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.fillText('OIAPOQUE', w / 2, 110); g.font = 'bold 44px Arial'; g.fillText('GUIANA FRANCESA →', w / 2, 190); });
    add(sign, new THREE.BoxGeometry(3.6, 1.8, 0.1), [toon(0x1a7a3a), toon(0x1a7a3a), toon(0x1a7a3a), toon(0x1a7a3a), toon(0xffffff, { map: st }), toon(0x1a7a3a)], [0, 3.6, 0]);
    const car = roundCar(0xf2b51d); car.root.rotation.y = Math.PI / 2; scene.add(car.root);
    S.push({
      t0: 37.9,
      render(t, lt) {
        const z = 20 - lt * 14; car.root.position.set(1.8, 0, z); car.wheels.forEach(w => w.spin.rotation.z = -lt * 14 / 0.33);
        const k = ease(lt / 3.6); cameraLook(camera, V(lerp(-3, 4, k), lerp(2.4, 3.2, k), z + lerp(8, 9, k)), V(1.8, 1.2, z - 12));
        return scene;
      },
      overlay(t) {
        // ícono de avión y de barco tachados
        const icon = (x, y, a, draw) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.fillStyle = 'rgba(12,16,24,0.8)'; g.beginPath(); g.arc(0, 0, 95, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; draw(); g.strokeStyle = '#ff3b3b'; g.lineWidth = 16; g.lineCap = 'round'; const k = clamp(a * 1.5 - 0.3, 0, 1); g.beginPath(); g.moveTo(-60, -60); g.lineTo(-60 + 120 * k, -60 + 120 * k); g.stroke(); g.restore(); };
        icon(330, 520, fadeIn(t, 40.2, 0.25), () => { g.beginPath(); g.moveTo(-60, 5); g.lineTo(55, -8); g.quadraticCurveTo(70, 0, 55, 8); g.lineTo(-60, 5); g.fill(); g.beginPath(); g.moveTo(5, 0); g.lineTo(-20, -50); g.lineTo(-5, -50); g.lineTo(25, 0); g.lineTo(-5, 50); g.lineTo(-20, 50); g.fill(); g.beginPath(); g.moveTo(-55, 3); g.lineTo(-65, -25); g.lineTo(-52, -25); g.lineTo(-40, 3); g.fill(); });
        icon(750, 520, fadeIn(t, 40.85, 0.25), () => { g.beginPath(); g.moveTo(-60, 10); g.lineTo(60, 10); g.lineTo(40, 40); g.lineTo(-45, 40); g.closePath(); g.fill(); g.fillRect(-25, -20, 45, 30); g.fillRect(-5, -50, 12, 30); });
      },
    });
  }

  // ======================= 9) Puente del río Oyapoque
  {
    const scene = new THREE.Scene(); const R = rng(53);
    sky(scene, 0x3d95e6, 0xe6f3ea); scene.fog = new THREE.Fog(0xd8ece0, 80, 360);
    lights(scene, { pos: [40, 60, 30], ext: 70, far: 220, int: 2.4 });
    ground(scene, 600, 600, 40, 0x3f7f35, (x, z) => Math.abs(z) < 34 ? -3 : -3 + Math.min(4.5, (Math.abs(z) - 34) * 0.6));
    const rio = sea(scene, 600, 70, 60, { shoreDist: (x, z) => 35 - Math.abs(z), grad: 10, deep: 0x1f6e9e, shallow: 0x4aa3c4 }); rio.mesh.position.set(0, -1.2, 0);
    jungle(scene, R, 600, [-160, 160, -180, 180], (x, z) => Math.abs(z) < 40 || (Math.abs(x) < 8), 1.4);
    const deckM = toon(0xe6e2da), pyl = toon(0xf2f0ea), cab = toon(0xffffff);
    add(scene, new THREE.BoxGeometry(5, 0.8, 92), deckM, [0, 6, 0]);
    for (const zp of [-30, 0, 30]) add(scene, new THREE.BoxGeometry(2.2, 9, 2.2), deckM, [0, 1.2, zp]);
    for (const s of [-1, 1]) add(scene, new THREE.BoxGeometry(0.2, 0.6, 92), toon(0xd0392b), [s * 2.45, 6.6, 0]);
    add(scene, new THREE.PlaneGeometry(4.4, 92), toon(0x4a4d52, { noLine: true }), [0, 6.42, 0], [-Math.PI / 2, 0, 0]);
    for (const zp of [-14, 14]) {
      for (const s of [-1, 1]) add(scene, new THREE.BoxGeometry(0.9, 26, 1.2), pyl, [s * 3.0, 10, zp]);
      add(scene, new THREE.BoxGeometry(7, 1, 1.2), pyl, [0, 22.5, zp]);
      for (let i = 1; i <= 7; i++) for (const d of [-1, 1]) for (const s of [-1, 1]) {
        const a = V(s * 3.0, 21.5 - i * 0.6, zp), b = V(s * 2.4, 6.6, zp + d * i * 2.0); const mid = a.clone().add(b).multiplyScalar(0.5), len = a.distanceTo(b);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 4), cab); m.position.copy(mid); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); scene.add(m);
      }
    }
    for (const [zz, f] of [[52, flagBrasil(4, 2.8)], [-52, flagFrancia(4, 2.8)]]) { const p = pole(scene, 7, zz, 10); p.position.y = 1.5; f.group.position.y = 8.6; p.add(f.group); scene.userData[zz] = f; }
    for (const sg of [-1, 1]) {
      add(scene, new THREE.PlaneGeometry(4.4, 40), toon(0x4a4d52, { noLine: true }), [0, 1.62, sg * 82], [-Math.PI / 2, 0, 0]);
      const L = Math.hypot(16, 4.82), ang = Math.atan2(4.82, 16) * sg;
      add(scene, new THREE.BoxGeometry(5, 0.8, L), deckM, [0, 4.01 - 0.4 + 0.02, sg * 54], [ang, 0, 0]);
      add(scene, new THREE.PlaneGeometry(4.4, L), toon(0x4a4d52, { noLine: true }), [0, 4.03, sg * 54], [-Math.PI / 2 + ang, 0, 0]);
      for (const sx of [-1, 1]) add(scene, new THREE.BoxGeometry(0.2, 0.6, L), toon(0xd0392b), [sx * 2.45, 4.31, sg * 54], [ang, 0, 0]);
    }
    const bcars = [[0xf2b51d, 1, 72], [0xd23b3b, 1, 104], [0x2f7fbf, 1, 136], [0xffffff, -1, -60], [0x2bb673, -1, -92], [0x8e44ad, -1, -30]].map(([col, dir, z0]) => { const c = roundCar(col); c.dir = dir; c.z0 = z0; scene.add(c.root); return c; });
    S.push({
      t0: 41.5,
      render(t, lt) {
        scene.userData[52].update(t); scene.userData[-52].update(t + 1); rio.update(t, 0.3);
        bcars.forEach(c => {
          const z = c.z0 - c.dir * lt * 20; const az = Math.abs(z); const y = az > 62 ? 1.62 : az > 46 ? lerp(6.42, 1.62, (az - 46) / 16) : 6.42;
          c.root.visible = az < 100; c.root.position.set(c.dir * 1.1, y, z); c.root.rotation.set(0, c.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
          if (az > 46 && az < 62) c.root.rotation.z = (Math.sign(z) * c.dir) * Math.atan2(4.82, 16);
          c.wheels.forEach(w => w.spin.rotation.z = -lt * 20 / 0.33);
        });
        const a = lerp(-0.95, -0.35, ease(lt / 7.1));
        cameraLook(camera, V(Math.cos(a) * 75, lerp(30, 20, ease(lt / 7.1)), Math.sin(a) * 75 * -1 + 0), V(0, 6, lerp(10, -6, ease(lt / 7.1))));
        return scene;
      },
      overlay(t) {
        labelAt('BRASIL', V(7, 11, 52), 60, -150, fadeIn(t, 41.8));
        labelAt('FRANCIA', V(7, 11, -52), -40, -170, fadeIn(t, 42.2));
        labelAt('RÍO OYAPOQUE', V(-30, -1, 0), 0, 200, fadeIn(t, 44.9));
      },
    });
  }

  // ======================= 10) Bandera francesa clavada en la selva
  {
    const scene = new THREE.Scene(); const R = rng(61);
    sky(scene, 0x3d95e6, 0xe6f3ea); scene.fog = new THREE.Fog(0xd8ece0, 60, 300);
    lights(scene, { pos: [20, 40, 20], ext: 40, far: 140, int: 2.4 });
    ground(scene, 500, 500, 30, 0x3a7a32, (x, z) => Math.sin(x * 0.1) * 0.4 + Math.sin(z * 0.08) * 0.4);
    jungle(scene, R, 700, [-140, 140, -200, 140], (x, z) => Math.hypot(x, z) < 12 || (x > 0 && z > 0 && Math.abs(x * 0.94 - z * 0.34) < 8 && Math.hypot(x, z) < 60), 1.4);
    const fp = new THREE.Group(); scene.add(fp);
    add(fp, new THREE.CylinderGeometry(0.12, 0.12, 9, 8), toon(0xdedede), [0, 4.5, 0]); add(fp, new THREE.SphereGeometry(0.25, 10, 8), toon(0xd9b13a), [0, 9.1, 0]);
    const fF = flagFrancia(4.2, 2.8); fF.group.position.y = 6.0; fp.add(fF.group);
    const dust = []; const dm = toon(0x9a7a4a, { noLine: true }); for (let i = 0; i < 14; i++) { const m = add(scene, new THREE.IcosahedronGeometry(0.6, 0), dm, [0, 0, 0]); m.userData.a = i / 14 * 6.28; dust.push(m); }
    S.push({
      t0: 56.0,
      render(t, lt) {
        const k = clamp((t - 56.05) / 0.3, 0, 1); fp.position.y = lerp(30, 0, k * k);
        fF.update(t, k >= 1 ? 1.2 : 0.2);
        dust.forEach(m => { const d = clamp((t - 56.35) / 0.8, 0, 1); m.visible = d > 0 && d < 1; m.position.set(Math.cos(m.userData.a) * (1 + d * 5), 0.3 + Math.sin(d * 3) * 0.8, Math.sin(m.userData.a) * (1 + d * 5)); m.scale.setScalar(1 - d * 0.7); });
        const kk = ease(lt / 2.4); cameraLook(camera, V(lerp(6, 10, kk), lerp(4, 26, kk), lerp(11, 32, kk)), V(0, lerp(5.5, 3, kk), 0));
        return scene;
      },
    });
  }
  return S;
}
