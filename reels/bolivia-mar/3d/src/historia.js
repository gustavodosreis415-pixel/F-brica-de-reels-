// Escenas 3D de la historia (sin el personaje): desierto, salitre, tren y barco, Antofagasta 1879,
// la costa boliviana sin ejército, el tratado de 1904, la mina de cobre y la Armada en el Titicaca.
import { THREE, W, H, toon, add, V, clamp, lerp, sstep, ease, easeOut, rng, sky, lights, canvasTex } from './base.js';
import { person, mkPose, applyPose, rbox, basic } from './modelos.js';
import { building, sailship, ironclad, sea, smoke, PAL, flagBolivia, flagChile, pole } from './mundo.js';

// ---------- utilidades ----------
function ground(scene, w, d, seg, color, fn, pos = [0, 0, 0]) {
  const g = new THREE.PlaneGeometry(w, d, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, fn(p.getX(i) + pos[0], p.getZ(i) + pos[2]));
  g.computeVertexNormals();
  const m = add(scene, g, toon(color, { noLine: true }), pos); m.castShadow = false; return m;
}
function mountains(scene, n, R, o) {
  const mats = o.cols.map(c => toon(c));
  const snow = o.snow ? toon(0xf4f8fc) : null;
  for (let i = 0; i < n; i++) {
    const a = o.a0 + (o.a1 - o.a0) * (i / (n - 1)) + (R() - 0.5) * 0.08, r = o.r + R() * o.dr, s = o.s + R() * o.ds;
    const x = o.cx + Math.cos(a) * r, z = o.cz + Math.sin(a) * r;
    add(scene, new THREE.ConeGeometry(s, s * o.h * (0.8 + R() * 0.5), 7, 1), mats[i % mats.length], [x, s * o.h * 0.38, z], [0, R() * 3, 0]);
    if (snow) add(scene, new THREE.ConeGeometry(s * 0.36, s * o.h * 0.34, 7, 1), snow, [x, s * o.h * 0.38 + s * o.h * 0.29 * (0.8 + 0.25), z], [0, R() * 3, 0]);
  }
}
// figura de pie con gorro
function figure(o) {
  const p = person({ stand: true, legs: o.pants, sleeve: o.sleeve ?? 'long', hairStyle: o.hairStyle ?? 'short', hair: o.hair ?? 0x2a1a10, skin: o.skin ?? 0xc98d63, shirt: o.jacket, collar: o.collar, mustache: o.mustache, shoe: o.shoe ?? 0x1e1e1e });
  if (o.kepi) { add(p.hd, new THREE.CylinderGeometry(0.095, 0.11, 0.12, 14), toon(o.kepi), [-0.01, 0.12, 0], [0, 0, 0.12]); add(p.hd, new THREE.CylinderGeometry(0.07, 0.07, 0.012, 12, 1, false, -Math.PI / 2, Math.PI), toon(0x111111), [0.06, 0.07, 0], [0, 0, -0.1]); if (o.band) add(p.hd, new THREE.CylinderGeometry(0.112, 0.112, 0.03, 14), toon(o.band), [-0.008, 0.08, 0], [0, 0, 0.12]); }
  if (o.sailor) { add(p.hd, new THREE.CylinderGeometry(0.13, 0.11, 0.05, 16), toon(0xffffff), [-0.01, 0.12, 0], [0, 0, 0.05]); add(p.hd, new THREE.CylinderGeometry(0.112, 0.112, 0.03, 16), toon(0x14203a), [-0.01, 0.09, 0], [0, 0, 0.05]); }
  if (o.rifle) { const r = new THREE.Group(); add(r, new THREE.BoxGeometry(0.05, 1.05, 0.04), toon(0x6b4423), [0, 0, 0]); add(r, new THREE.CylinderGeometry(0.012, 0.012, 0.35, 6), toon(0x2a2a2a), [0, 0.68, 0]); p.armL.hand.add(r); r.position.set(0.02, 0.35, 0); r.rotation.set(0, 0, -0.1); }
  return p;
}
function walk(p, ph, amt = 1, extra = {}) {
  const s = Math.sin(ph) * amt;
  applyPose(p, mkPose({ lsz: -s * 0.5 + 0.05, rsz: s * 0.5 + 0.05, lez: 0.2, rez: 0.2, ...extra }));
  const [a, b] = p.root.userData.hips; a.rotation.z = s * 0.55; b.rotation.z = -s * 0.55;
}
function stand(p, extra = {}) { applyPose(p, mkPose({ lsz: 0.08, rsz: 0.08, ...extra })); for (const h of p.root.userData.hips) h.rotation.set(0, 0, 0); }
function rowboat(col = 0x7a4a26) {
  const g = new THREE.Group(); const s = new THREE.Shape(); s.moveTo(-1.8, 0.5); s.lineTo(-1.5, 0); s.quadraticCurveTo(0, -0.25, 1.5, 0); s.lineTo(2.0, 0.55); s.lineTo(-1.8, 0.5);
  const ge = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 }); ge.translate(0, 0, -0.55);
  add(g, ge, toon(col)); add(g, new THREE.BoxGeometry(3.4, 0.05, 1.0), toon(0x5a3a1e), [0.1, 0.35, 0]); return g;
}
function cameraLook(cam, p, t) { cam.position.copy(p); cam.lookAt(t); }

export function escenasHistoria(ctx) {
  const { camera, labelAt, label, g, project } = ctx;
  const S = [];
  const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);

  // ======================= 1) Desierto de Atacama: "Segunda: perdió todo en una guerra por un tesoro escondido"
  {
    const scene = new THREE.Scene(); const R = rng(21);
    sky(scene, 0x2b7fd8, 0xf3e2c4); scene.fog = new THREE.Fog(0xf0dcc0, 80, 380);
    lights(scene, { pos: [40, 60, 30], ext: 60, far: 200, int: 2.6, hemi: 1.2, ground: 0xd9a066 });
    const dune = (x, z) => Math.sin(x * 0.05 + z * 0.02) * 2.2 + Math.sin(x * 0.13 - z * 0.07) * 0.9 + Math.sin(z * 0.03) * 1.5;
    ground(scene, 600, 600, 150, 0xd9a463, dune);
    mountains(scene, 18, R, { cols: [0xb7713f, 0xa0603a, 0xc98250], cx: 0, cz: 0, a0: -2.6, a1: -0.5, r: 170, dr: 60, s: 30, ds: 25, h: 1.1 });
    mountains(scene, 6, R, { cols: [0x8f6a56, 0x7b5a4c], cx: 0, cz: 0, a0: -2.1, a1: -1.0, r: 300, dr: 30, s: 50, ds: 20, h: 1.3, snow: true });
    for (let i = 0; i < 40; i++) { const x = (R() - 0.5) * 200, z = -R() * 200; add(scene, new THREE.DodecahedronGeometry(0.6 + R() * 1.6, 0), toon([0x9a5a32, 0xb06a3c][i % 2]), [x, dune(x, z), z], [R(), R(), R()]); }
    // brillos del tesoro bajo la arena
    const glints = []; const gm = basic(0xffd84a, { line: 0.003 });
    for (let i = 0; i < 14; i++) { const x = (R() - 0.5) * 30, z = -40 - R() * 30; const m = add(scene, new THREE.OctahedronGeometry(0.5, 0), gm, [x, dune(x, z) + 0.2, z]); m.castShadow = false; m.userData.ph = R() * 6; glints.push(m); }
    const cam = new THREE.PerspectiveCamera();
    S.push({
      t0: 21.0, scene,
      render(t, lt) {
        glints.forEach(m => { const k = sstep(22.9, 23.4, t); const s = k * (0.6 + 0.6 * Math.abs(Math.sin(t * 6 + m.userData.ph))); m.scale.set(s * 0.6, s * 1.6, s * 0.6); m.rotation.y = t * 2; });
        const k = ease(lt / 3.1);
        cameraLook(camera, V(lerp(-30, 4, k), lerp(14, 6, k) + dune(0, 0), lerp(30, -18, k)), V(lerp(-10, 0, k), lerp(4, 0, k), lerp(-60, -55, k)));
        return scene;
      },
      overlay(t) { labelAt('DESIERTO DE ATACAMA', V(-2, 2, -90), 0, 330, fadeIn(t, 21.95) * (1 - fadeIn(t, 22.8))); },
    });
  }

  // ======================= 2) Bajo la arena: "Debajo de ese desierto estaba el salitre"
  {
    const scene = new THREE.Scene(); const R = rng(33);
    sky(scene, 0x2b7fd8, 0xf3e2c4); scene.background = null;
    lights(scene, { pos: [20, 40, 40], ext: 30, far: 120, int: 2.4, hemi: 1.3 });
    // bloque de tierra cortado: capas en la cara frontal (z = 0)
    const layers = canvasTex(512, 512, (g, w, h) => {
      const bands = [['#d9a463', 0.12], ['#c48a52', 0.16], ['#a86f42', 0.14], ['#e8dcc8', 0.2], ['#9c6a45', 0.2], ['#7d5238', 0.18]];
      let y = 0; for (const [c, f] of bands) { g.fillStyle = c; g.fillRect(0, y, w, f * h + 1); y += f * h; }
      const r2 = rng(4); for (let i = 0; i < 2500; i++) { g.fillStyle = r2() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'; g.fillRect(r2() * w, r2() * h, 4, 3); }
    });
    const side = toon(0xffffff, { map: layers }), top = toon(0xd9a463);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(60, 24, 40), [side, side, top, side, side, side]); blk.position.set(0, -12, -20); blk.receiveShadow = true; scene.add(blk);
    for (let i = 0; i < 12; i++) add(scene, new THREE.DodecahedronGeometry(0.4 + R(), 0), toon(0xb06a3c), [(R() - 0.5) * 50, 0.2, -R() * 30]);
    // cristales de salitre en la capa clara (y ≈ -7..-11)
    const cm = [toon(0xf4fbff, { emissive: 0x9fd8ff }), toon(0xe6f2ff, { emissive: 0x7cc4ff })]; cm.forEach(m => m.emissiveIntensity = 0.5);
    const crystals = [];
    for (let i = 0; i < 70; i++) {
      const x = (R() - 0.5) * 44, y = -10.4 - R() * 4.2, s = 0.18 + R() * 0.4;
      const c = add(scene, new THREE.OctahedronGeometry(s, 0), cm[i % 2], [x, y, 0.05 + R() * 0.12], [R() * 3, R() * 3, R() * 3], [0.7, 1.5, 0.4]); c.userData.ph = R() * 6; crystals.push(c);
    }
    const spark = []; const sm = basic(0xffffff, { additive: true, transparent: true, opacity: 1 });
    for (let i = 0; i < 18; i++) { const m = add(scene, new THREE.OctahedronGeometry(0.18, 0), sm, [(R() - 0.5) * 30, -10.6 - R() * 4, 0.9]); m.userData.ph = R() * 6; spark.push(m); }
    S.push({
      t0: 24.1,
      render(t, lt) {
        const glow = sstep(25.5, 26.0, t);
        cm.forEach(m => m.emissiveIntensity = 0.35 + 0.6 * glow + 0.15 * Math.sin(t * 5));
        spark.forEach(m => { const k = Math.max(0, Math.sin(t * 4 + m.userData.ph)); m.scale.setScalar(k * 1.5 * (0.4 + glow)); });
        const k = ease(lt / 2.3);
        cameraLook(camera, V(lerp(-4, 2, k), lerp(14, -6, k), lerp(34, 24, k)), V(lerp(-2, 1, k), lerp(-1, -11, k), 0));
        return scene;
      },
      overlay(t) { labelAt('SALITRE', V(1, -12.4, 0.6), 230, -330, fadeIn(t, 25.6)); },
    });
  }

  // ======================= 3) Tren y barco: "el fertilizante que el mundo entero quería comprar"
  {
    const scene = new THREE.Scene(); const R = rng(41);
    sky(scene, 0x3a8fe0, 0xdcefff); scene.fog = new THREE.Fog(0xdcefff, 90, 400);
    lights(scene, { pos: [30, 50, 40], ext: 50, far: 180, int: 2.4 });
    ground(scene, 400, 400, 60, 0xd6a46a, (x, z) => (z > -20 ? 0 : -0.5) + Math.sin(x * 0.04) * 0.5 * clamp((z + 30) / 30, 0, 1), [100, 0, 80]);
    const mar = sea(scene, 600, 300, 60, { shoreDist: (x, z) => -z - 34, grad: 40 }); mar.mesh.position.set(0, -0.3, -185);
    // vías
    const rail = toon(0x5b5f66), sleeper = toon(0x6b4a2a);
    for (const zz of [-0.7, 0.7]) add(scene, new THREE.BoxGeometry(300, 0.12, 0.12), rail, [60, 0.25, zz]);
    for (let i = 0; i < 150; i++) add(scene, new THREE.BoxGeometry(0.3, 0.12, 2.2), sleeper, [-90 + i * 2, 0.1, 0]);
    // locomotora + vagones con sacos
    const train = new THREE.Group(); scene.add(train);
    const black = toon(0x26282c), red = toon(0xa8322a), brass = toon(0xd2a64a);
    add(train, new THREE.CylinderGeometry(0.9, 0.9, 4.2, 18), black, [1.2, 1.9, 0], [0, 0, Math.PI / 2]);
    add(train, new THREE.CylinderGeometry(0.35, 0.6, 1.6, 12), black, [2.6, 3.3, 0]);
    add(train, new THREE.SphereGeometry(0.45, 12, 8), brass, [1.0, 2.8, 0]);
    add(train, rbox(2.0, 2.4, 2.2, 0.1), red, [-1.6, 2.4, 0]); add(train, rbox(2.3, 0.2, 2.5, 0.08), black, [-1.6, 3.7, 0]);
    add(train, new THREE.BoxGeometry(6.2, 0.4, 2.2), black, [0, 0.8, 0]);
    add(train, new THREE.ConeGeometry(0.9, 1.0, 4), red, [3.6, 0.8, 0], [0, 0, -Math.PI / 2]);
    const wheels = [];
    for (const x of [-2, -0.6, 0.8, 2.2]) for (const z of [-1.0, 1.0]) wheels.push(add(train, new THREE.CylinderGeometry(0.55, 0.55, 0.18, 14), red, [x, 0.6, z], [Math.PI / 2, 0, 0]));
    const sackM = [toon(0xe6d3a8), toon(0xd8c290)];
    for (let k = 0; k < 4; k++) {
      const wg = new THREE.Group(); wg.position.x = -6 - k * 6.2; train.add(wg);
      add(wg, new THREE.BoxGeometry(5.6, 0.5, 2.3), toon(0x7a5232), [0, 1.0, 0]);
      for (const x of [-1.8, 1.8]) for (const z of [-0.9, 0.9]) wheels.push(add(wg, new THREE.CylinderGeometry(0.45, 0.45, 0.16, 12), black, [x, 0.5, z], [Math.PI / 2, 0, 0]));
      for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2 + (a + b) % 2; c++) add(wg, rbox(1.2, 0.5, 0.9, 0.2), sackM[(a + b + c) % 2], [-1.9 + a * 1.27, 1.5 + c * 0.5, -0.5 + b * 1.0], [0, (R() - 0.5) * 0.3, 0]);
    }
    const humoT = smoke(train, 2.6, 4.2, 0, 10, 0x4a4a4a);
    // puerto y barco cargando
    add(scene, new THREE.BoxGeometry(6, 0.5, 40), toon(0x8b6238), [70, 1.0, -38]);
    const ship = sailship(1.3); ship.position.set(78, 0, -50); ship.rotation.y = Math.PI / 2; scene.add(ship);
    const ship2 = ironclad(1.0, 0x4a4f57); ship2.position.set(30, 0, -110); scene.add(ship2); const h2 = smoke(scene, 30, 5.5, -110, 8, 0x555555);
    for (let i = 0; i < 6; i++) building(scene, 90 + (i % 2) * 8, 10 - i * 7, 6, 6, 1 + (i % 2), PAL[i % PAL.length], -Math.PI / 2);
    S.push({
      t0: 26.4,
      render(t, lt) {
        const x = lerp(10, 40, lt / 2.45); train.position.x = x; wheels.forEach(w => w.rotation.y = 0);
        wheels.forEach(w => { w.rotation.x = Math.PI / 2; w.rotation.y = -x * 1.6; });
        humoT.update(t, 2); h2.update(t); mar.update(t);
        ship2.position.x = 30 - lt * 6; ship.position.y = Math.sin(t) * 0.2 - 0.2;
        const k = ease(lt / 2.45);
        cameraLook(camera, V(x + lerp(-16, -2, k), lerp(5, 7, k), lerp(17, 21, k)), V(x + lerp(-8, 6, k), 2.5, lerp(-6, -14, k)));
        return scene;
      },
      overlay(t) { labelAt('SACOS DE SALITRE', V(lerp(10, 40, (t - 26.4) / 2.45) - 12, 2.2, 0), -60, -300, fadeIn(t, 26.6) * (1 - fadeIn(t, 27.8))); labelAt('AL MUNDO', V(30 - (t - 26.4) * 6, 4, -110), 120, -220, fadeIn(t, 27.5)); },
    });
  }

  // ======================= 4) Antofagasta 1879: "En 1879, Chile ocupó Antofagasta"
  {
    const scene = new THREE.Scene(); const R = rng(51);
    sky(scene, 0x4b8fd0, 0xe6eef2); scene.fog = new THREE.Fog(0xe6eef2, 100, 420);
    lights(scene, { pos: [-30, 50, 40], ext: 45, far: 200, int: 2.3 });
    ground(scene, 300, 200, 50, 0xd2a36a, (x, z) => Math.max(0, (z + 10) * 0.05) + (z > 30 ? (z - 30) * 0.4 : 0), [0, 0, 60]);
    const mar = sea(scene, 600, 300, 70, { shoreDist: (x, z) => -z - 160, grad: 60 }); mar.mesh.position.set(0, -0.2, -150);
    for (let i = 0; i < 16; i++) building(scene, -50 + i * 7, 10 + (i % 3) * 7, 6, 6, 1 + (i % 2), PAL[(i * 3) % PAL.length], 0, i % 2 ? 'tile' : 'flat');
    const hillM = [toon(0xb07a4a), toon(0x9a6a3e)];
    for (let i = 0; i < 12; i++) add(scene, new THREE.IcosahedronGeometry(25 + R() * 15, 1), hillM[i % 2], [-120 + i * 22, -8, 95 + R() * 20], [R(), R(), R()], [1.4, 1, 1]);
    // muelle
    add(scene, new THREE.BoxGeometry(4, 0.4, 36), toon(0x8b6238), [0, 1.0, -16]);
    for (let i = 0; i < 10; i++) for (const s of [-1.6, 1.6]) add(scene, new THREE.CylinderGeometry(0.16, 0.16, 3, 7), toon(0x6d4b2a), [s, -0.3, -32 + i * 3.6]);
    // mástil con banderas (Bolivia baja, Chile sube)
    const pl = pole(scene, 4, 0, 10);
    const fB = flagBolivia(2.4, 1.6), fC = flagChile(2.4, 1.6); pl.add(fB.group, fC.group);
    // acorazados chilenos llegando
    const ships = [ironclad(1.2), ironclad(1.0), ironclad(1.1)]; const sp = [[-40, -90], [10, -110], [55, -95]];
    const smokes = ships.map((s, i) => { s.position.set(sp[i][0], 0, sp[i][1]); s.rotation.y = 0.15 * (i - 1); scene.add(s); return smoke(s, -0.3, 5.5, 0, 7, 0x3a3a3a); });
    // botes con soldados chilenos
    const chile = { jacket: 0x1d2b4f, pants: 0xb3262c, kepi: 0xb3262c, band: 0x1d2b4f, rifle: true };
    const boats = []; for (let i = 0; i < 3; i++) { const b = rowboat(); b.rotation.y = Math.PI / 2; scene.add(b); const crew = []; for (let k = 0; k < 3; k++) { const s = figure(chile); s.root.position.set(-1.0 + k * 1.0, 0.25, 0); s.root.scale.setScalar(1); stand(s, { lsz: 0.3 }); for (const h of s.root.userData.hips) h.rotation.z = 1.4; b.add(s.root); crew.push(s); } boats.push(b); }
    const troops = []; for (let i = 0; i < 8; i++) { const s = figure(chile); scene.add(s.root); troops.push(s); }
    S.push({
      t0: 28.85,
      render(t, lt) {
        mar.update(t); fB.update(t); fC.update(t); smokes.forEach(s => s.update(t));
        ships.forEach((s, i) => { s.position.z = sp[i][1] + lt * 6; s.position.y = Math.sin(t + i) * 0.2 - 0.2; });
        boats.forEach((b, i) => { b.position.set(-12 + i * 9, Math.sin(t * 2 + i) * 0.1 - 0.1, -60 + lt * 10 + i * 4); });
        troops.forEach((s, i) => { const z = -30 + lt * 4.2 + (i >> 1) * 1.6; s.root.position.set(-0.7 + (i % 2) * 1.4, 0.76 + 1.2, z); s.root.rotation.y = -Math.PI / 2; walk(s, t * 7 + (i % 2) * Math.PI, 1); });
        // banderas: Bolivia baja en 30,9 s, Chile sube después
        fB.group.position.y = lerp(8.9, 1.2, ease((t - 30.85) / 0.7)); fB.group.visible = t < 31.6;
        fC.group.position.y = lerp(1.2, 8.9, ease((t - 31.0) / 0.6)); fC.group.visible = t > 31.0;
        const k = ease(lt / 2.83);
        cameraLook(camera, V(lerp(16, 12, k), lerp(26, 20, k), lerp(40, 30, k)), V(lerp(0, 3, k), lerp(0, 3, k), lerp(-50, -24, k)));
        return scene;
      },
      overlay(t) {
        labelAt('ANTOFAGASTA', V(-20, 8, 14), -60, -200, fadeIn(t, 29.0) * (1 - fadeIn(t, 30.6)));
        labelAt('BARCOS CHILENOS', V(10, 6, -110 + (t - 28.85) * 6), 120, -260, fadeIn(t, 29.9) * (1 - fadeIn(t, 31.0)));
      },
    });
  }

  // ======================= 5) "Bolivia casi no tenía barcos ni ejército en la costa, y perdió"
  {
    const scene = new THREE.Scene(); const R = rng(61);
    sky(scene, 0x6a8fb8, 0xe9e0d0); scene.fog = new THREE.Fog(0xe9e0d0, 80, 360);
    lights(scene, { pos: [-40, 40, -30], ext: 30, far: 150, int: 2.0, hemi: 1.2 });
    ground(scene, 200, 120, 60, 0xc9925a, (x, z) => (z > -8 ? 3 + Math.sin(x * 0.2) * 0.4 : -2 + (z + 8) * 0.8), [0, 0, 40]);
    const mar = sea(scene, 600, 300, 60, { shoreDist: (x, z) => -z - 150, grad: 70, deep: 0x1a5a90, shallow: 0x3fa6b8 }); mar.mesh.position.set(0, -0.5, -150);
    for (let i = 0; i < 10; i++) add(scene, new THREE.DodecahedronGeometry(1 + R() * 2, 0), toon(0x8a5a36), [(R() - 0.5) * 60, 0, -10 - R() * 6]);
    // soldados bolivianos (casaca roja, pantalón blanco): solo tres
    const bol = { jacket: 0xb3262c, pants: 0xeeeeee, kepi: 0xeeeeee, band: 0xb3262c, rifle: true, skin: 0xb57850 };
    const sold = [0, 1, 2].map(i => { const s = figure({ ...bol, mustache: i === 1 }); s.root.position.set(-2 + i * 2, 3 + 0.76, 0); s.root.rotation.y = Math.PI / 2; scene.add(s.root); return s; });
    // cañoncito
    const can = new THREE.Group(); can.position.set(4.5, 3, -0.5); scene.add(can);
    add(can, new THREE.CylinderGeometry(0.18, 0.25, 1.8, 10), toon(0x2b2b2b), [0.3, 0.7, 0], [Math.PI / 2 - 0.15, 0, 0]);
    for (const x of [-0.3, 0.9]) add(can, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 10), toon(0x6b4423), [0, 0.5, x - 0.3], [Math.PI / 2, 0, Math.PI / 2]);
    const bote = rowboat(0x6a4a2a); bote.position.set(-10, -0.6, -12); bote.rotation.y = 0.6; scene.add(bote);
    const pl = pole(scene, -7, -2, 7); pl.position.y = 3; const fB = flagBolivia(2.0, 1.3); fB.group.position.y = 6.2; pl.add(fB.group);
    // flota en el horizonte
    const fleet = []; for (let i = 0; i < 6; i++) { const s = ironclad(1.2 + R() * 0.3); s.position.set(-70 + i * 28, 0, -90 - R() * 40); s.rotation.y = R() - 0.5; scene.add(s); fleet.push([s, smoke(s, -0.3, 5.5, 0, 6, 0x333333)]); }
    S.push({
      t0: 34.4,
      render(t, lt) {
        mar.update(t); fB.update(t, 0.6); fleet.forEach(([s, h], i) => { h.update(t); s.position.y = Math.sin(t + i) * 0.2 - 0.3; });
        const lose = sstep(37.15, 37.6, t);
        sold.forEach((s, i) => stand(s, { hr: 0.35 * lose, lsz: 0.15, lean: 0.15 * lose, brow: lose * 0.8, mouth: 0 }));
        pl.rotation.z = -1.35 * ease((t - 37.15) / 0.5);
        const k = ease(lt / 3.3);
        cameraLook(camera, V(lerp(-1.5, 1, k), lerp(7, 10, k), lerp(11, 15, k)), V(lerp(-1, 0, k), lerp(0.5, -2, k), lerp(-40, -60, k)));
        return scene;
      },
      overlay(t) {
        labelAt('EJÉRCITO BOLIVIANO', V(0, 5.6, 0), -120, -170, fadeIn(t, 34.7) * (1 - fadeIn(t, 36.8)));
        labelAt('UN SOLO BOTE', V(-10, 0.2, -12), 40, 200, fadeIn(t, 35.5) * (1 - fadeIn(t, 36.9)), { size: 30 });
      },
    });
  }

  // ======================= 6) Tratado de 1904
  {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a1a12);
    lights(scene, { pos: [3, 8, 4], ext: 4, far: 20, int: 2.4, hemi: 0.9, skyC: 0xffe6c0, ground: 0x3a2414 });
    add(scene, new THREE.BoxGeometry(6, 0.3, 4), toon(0x6b3d1f), [0, -0.15, 0]);
    const pc = document.createElement('canvas'); pc.width = 768; pc.height = 1024; const pg = pc.getContext('2d');
    const paperT = new THREE.CanvasTexture(pc); paperT.colorSpace = THREE.SRGBColorSpace;
    const r3 = rng(9); const lines = []; for (let i = 0; i < 13; i++) lines.push([60 + r3() * 20, 300 + i * 40, 560 + r3() * 120]);
    function drawPaper(k) {
      pg.fillStyle = '#efe3c6'; pg.fillRect(0, 0, 768, 1024);
      pg.fillStyle = 'rgba(120,80,30,0.12)'; for (let i = 0; i < 30; i++) pg.fillRect(r3() * 768, r3() * 1024, 30, 20);
      pg.fillStyle = '#3a2412'; pg.textAlign = 'center'; pg.font = '52px "Anton"'; pg.fillText('TRATADO DE PAZ', 384, 120); pg.fillText('Y AMISTAD', 384, 185);
      pg.font = '30px "Archivo Black"'; pg.fillText('Santiago, 20 de octubre de 1904', 384, 245);
      pg.strokeStyle = 'rgba(58,36,18,0.55)'; pg.lineWidth = 5; for (const [x0, y, x1] of lines) { pg.beginPath(); for (let x = x0; x < x1; x += 6) pg.lineTo(x, y + Math.sin(x * 0.3 + y) * 2.5); pg.stroke(); }
      pg.strokeStyle = '#555'; pg.lineWidth = 2; pg.beginPath(); pg.moveTo(80, 900); pg.lineTo(330, 900); pg.moveTo(440, 900); pg.lineTo(690, 900); pg.stroke();
      // firma ya hecha (izquierda) y la que se escribe (derecha)
      const sig = (x0, kk) => { pg.strokeStyle = '#13235a'; pg.lineWidth = 6; pg.lineCap = 'round'; pg.beginPath(); const n = Math.floor(80 * kk); for (let i = 0; i <= n; i++) { const u = i / 80; pg.lineTo(x0 + u * 230, 880 - Math.sin(u * 18) * 22 * (1 - u * 0.5) - Math.sin(u * 5) * 10); } pg.stroke(); };
      sig(90, 1); sig(450, k);
      if (k >= 1) { pg.fillStyle = '#a3171c'; pg.beginPath(); pg.arc(640, 990 - 60, 40, 0, Math.PI * 2); pg.fill(); }
      paperT.needsUpdate = true;
    }
    add(scene, new THREE.BoxGeometry(2.1, 0.01, 2.8), toon(0xffffff, { map: paperT }), [0, 0.005, 0]);
    add(scene, new THREE.CylinderGeometry(0.22, 0.25, 0.35, 16), toon(0x1c1c22), [1.55, 0.17, -0.9]);
    add(scene, new THREE.SphereGeometry(0.12, 12, 8), toon(0x0b0b12), [1.55, 0.36, -0.9]);
    // mano con pluma (manga de levita oscura)
    const hand = new THREE.Group(); scene.add(hand); const skin = toon(0xe0b08a);
    add(hand, new THREE.CapsuleGeometry(0.2, 1.4, 6, 12), toon(0x1e1e26), [0.75, 0.25, 0.45], [0, 0.5, Math.PI / 2 - 0.15]);
    add(hand, new THREE.CylinderGeometry(0.23, 0.23, 0.12, 14), toon(0xf4f4f4), [0.12, 0.25, 0.12], [0, 0.5, Math.PI / 2 - 0.15]);
    add(hand, new THREE.SphereGeometry(0.2, 14, 10), skin, [-0.05, 0.22, 0.02], [0, 0, 0], [1.2, 0.8, 1.0]);
    for (let i = 0; i < 4; i++) add(hand, new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), skin, [-0.22 + i * 0.03, 0.15 - i * 0.01, -0.12 + i * 0.09], [0.3, 0, 1.2 + i * 0.1]);
    add(hand, new THREE.CapsuleGeometry(0.05, 0.14, 4, 8), skin, [-0.12, 0.28, -0.17], [1.0, 0, 0.6]);
    const quill = new THREE.Group(); quill.position.set(-0.28, 0.08, -0.08); quill.rotation.set(0.25, 0, -0.6); hand.add(quill);
    add(quill, new THREE.CylinderGeometry(0.012, 0.02, 0.9, 6), toon(0xf2ead6), [0, 0.45, 0]);
    const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.quadraticCurveTo(0.12, 0.35, 0.02, 0.85); fs.quadraticCurveTo(-0.05, 0.4, 0, 0);
    add(quill, new THREE.ShapeGeometry(fs), toon(0xfafafa, { side: THREE.DoubleSide }), [0, 0.3, 0]);
    S.push({
      t0: 37.7,
      render(t, lt) {
        const k = clamp((t - 38.6) / 1.3, 0, 1); drawPaper(k);
        // la punta de la pluma sigue la firma (coords del papel → mundo)
        const u = k, px = 450 + u * 230, py = 880 - Math.sin(u * 18) * 22 * (1 - u * 0.5) - Math.sin(u * 5) * 10;
        const wx = (px / 768 - 0.5) * 2.1, wz = (py / 1024 - 0.5) * 2.8;
        const lift = t < 38.6 ? 0.25 * (1 - ease((t - 37.9) / 0.7)) : (k >= 1 ? sstep(39.9, 40.2, t) * 0.4 : 0);
        hand.position.set(wx + 0.28, 0.0 + lift, wz + 0.08);
        const kk = ease(lt / 2.5);
        cameraLook(camera, V(lerp(-0.6, 0.2, kk), lerp(3.4, 2.6, kk), lerp(1.8, 1.6, kk)), V(lerp(0, 0.3, kk), 0, lerp(-0.1, 0.4, kk)));
        return scene;
      },
    });
  }

  // ======================= 7) Mina de cobre: "que hoy son el norte minero de Chile"
  {
    const scene = new THREE.Scene(); const R = rng(71);
    sky(scene, 0x2f86da, 0xf0dcc0); scene.fog = new THREE.Fog(0xf0dcc0, 120, 500);
    lights(scene, { pos: [50, 80, 30], ext: 70, far: 250, int: 2.5 });
    add(scene, new THREE.RingGeometry(60, 260, 48, 1), toon(0xc98a56, { noLine: true }), [0, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false;
    // tajo abierto en terrazas
    const terr = [toon(0xa8673e), toon(0x9a5d38), toon(0xb87548)];
    for (let i = 0; i < 9; i++) { const r = 60 - i * 6; add(scene, new THREE.CylinderGeometry(r, r, 2.5, 40, 1, true), terr[i % 3], [0, -i * 2.5 - 1.25, 0]).material.side = THREE.DoubleSide; add(scene, new THREE.RingGeometry(r - 6, r, 40), terr[(i + 1) % 3], [0, -i * 2.5 - 2.49, 0], [-Math.PI / 2, 0, 0]); }
    add(scene, new THREE.CircleGeometry(8, 30), toon(0x3a7a78), [0, -22.4, 0], [-Math.PI / 2, 0, 0]);
    // vetas de cobre brillantes
    const cu = toon(0xe0782a, { emissive: 0x8a3a0a }); const veins = [];
    for (let i = 0; i < 40; i++) { const a = R() * 6.28, lvl = Math.floor(R() * 8), r = 60 - lvl * 6 - 0.3; veins.push(add(scene, new THREE.OctahedronGeometry(0.6 + R() * 0.8, 0), cu, [Math.cos(a) * r, -lvl * 2.5 - 1.2, Math.sin(a) * r])); }
    // camiones mineros
    const trucks = []; for (let i = 0; i < 4; i++) { const tr = new THREE.Group(); scene.add(tr); add(tr, rbox(5, 1.6, 3, 0.2), toon(0xf2b51d), [0, 2.0, 0]); add(tr, new THREE.BoxGeometry(3.4, 1.3, 3.2), toon(0xd99a12), [-0.8, 3.3, 0], [0, 0, -0.1]); add(tr, rbox(1.4, 1.3, 1.6, 0.15), toon(0xf2b51d), [2.0, 3.2, 0.6]); for (const x of [-1.6, 1.6]) for (const z of [-1.5, 1.5]) add(tr, new THREE.CylinderGeometry(0.9, 0.9, 0.7, 14), toon(0x1e1e1e), [x, 0.9, z], [Math.PI / 2, 0, 0]); add(tr, new THREE.SphereGeometry(1.1, 10, 8), toon(0xc8682a), [-0.8, 4.0, 0], [0, 0, 0], [1.4, 0.6, 1.2]); trucks.push(tr); }
    const pl = pole(scene, 48, 40, 10); const fC = flagChile(3, 2); fC.group.position.y = 8.6; pl.add(fC.group);
    S.push({
      t0: 44.6,
      render(t, lt) {
        fC.update(t); veins.forEach((v, i) => v.scale.setScalar(1 + 0.15 * Math.sin(t * 5 + i)));
        trucks.forEach((tr, i) => { const lvl = 1 + i * 2, r = 60 - lvl * 6 - 3, a = t * 0.12 + i * 1.6; tr.position.set(Math.cos(a) * r, -lvl * 2.5 - 2.5, Math.sin(a) * r); tr.rotation.y = -a - Math.PI / 2; tr.scale.setScalar(1.2); });
        const k = ease(lt / 1.85), a = lerp(0.6, 1.1, k);
        cameraLook(camera, V(Math.cos(a) * lerp(95, 80, k), lerp(55, 40, k), Math.sin(a) * lerp(95, 80, k)), V(0, -10, 0));
        return scene;
      },
      overlay(t) { labelAt('NORTE MINERO DE CHILE', V(0, -8, 0), 0, -420, fadeIn(t, 45.0)); labelAt('COBRE', V(Math.cos(2.2) * 40, -12, Math.sin(2.2) * 40), -150, 220, fadeIn(t, 45.3), { color: '#ffb36b', size: 32 }); },
    });
  }

  // ======================= 8) Armada en el lago Titicaca: "pero mantiene una Armada, esperando volver al océano"
  {
    const scene = new THREE.Scene(); const R = rng(81);
    sky(scene, 0x2a7ad8, 0xdbeefa); scene.fog = new THREE.Fog(0xdbeefa, 150, 600);
    lights(scene, { pos: [-30, 50, 30], ext: 30, far: 160, int: 2.4 });
    ground(scene, 300, 120, 40, 0x9a8a5a, (x, z) => (z > -6 ? 0 : -1.5), [0, 0, 40]);
    add(scene, new THREE.PlaneGeometry(300, 80), toon(0xb8a888, { noLine: true }), [0, 0.02, 20], [-Math.PI / 2, 0, 0]).castShadow = false;
    const lago = sea(scene, 800, 400, 60, { shoreDist: (x, z) => -z, grad: 120, deep: 0x1f4f9a, shallow: 0x3c7fc0 }); lago.mesh.position.set(0, -0.3, -205);
    mountains(scene, 9, R, { cols: [0x7a6a5c, 0x6a5c50, 0x857262], cx: 0, cz: 0, a0: -2.5, a1: -0.65, r: 330, dr: 40, s: 55, ds: 30, h: 1.2, snow: true });
    // muelle y lancha patrullera
    add(scene, new THREE.BoxGeometry(3, 0.4, 24), toon(0x8b6238), [14, 0.5, -14]);
    const boat = ironclad(0.75, 0xd8dde2); boat.position.set(22, 0, -26); boat.rotation.y = 0.2; scene.add(boat);
    const pl = pole(scene, -8, 2, 8); const fB = flagBolivia(2.6, 1.7); fB.group.position.y = 6.8; pl.add(fB.group);
    const nav = { jacket: 0xffffff, pants: 0x14203a, sailor: true, collar: 0x14203a, skin: 0xb57850, shoe: 0x111111 };
    const sailors = []; for (let i = 0; i < 8; i++) { const s = figure(nav); scene.add(s.root); sailors.push(s); }
    S.push({
      t0: 53.2,
      render(t, lt) {
        lago.update(t, 0.5); fB.update(t); boat.position.y = Math.sin(t) * 0.12 - 0.15;
        const stop = sstep(54.6, 55.1, t);
        sailors.forEach((s, i) => {
          const row = i % 4, col = i >> 2; const x = lerp(-14, -4, clamp((t - 53.2) / 1.6, 0, 1)) + row * 1.4 + (t < 54.8 ? 0 : 0);
          s.root.position.set(x, 0.76, -2 - col * 1.4); s.root.rotation.y = lerp(0, Math.PI / 2, stop);
          if (stop < 1) walk(s, t * 8 + (col ? Math.PI : 0), 1 - stop); else stand(s, { rsz: 0.3, rez: 2.2, rsx: 0.5, hr: -0.1 }); // saludo
        });
        let pos, tgt;
        if (t < 54.9) { const k = ease((t - 53.2) / 1.7); pos = V(lerp(4, 2, k), 1.8, lerp(7, 5, k)); tgt = V(lerp(-6, -2, k), 1.4, -3); }
        else { const k = ease((t - 54.9) / 1.2); pos = V(lerp(-1, 0, k), lerp(2.0, 2.4, k), lerp(4.5, 5.5, k)); tgt = V(lerp(-1, 0, k), 2.5, -60); }
        cameraLook(camera, pos, tgt);
        return scene;
      },
      overlay(t) {
        labelAt('ARMADA BOLIVIANA', V(-2, 2.3, -2.7), 0, -330, fadeIn(t, 53.6) * (1 - fadeIn(t, 54.8)));
        labelAt('LAGO TITICACA', V(0, 1, -80), 0, -260, fadeIn(t, 55.0), { size: 32 });
      },
    });
  }
  return S;
}
