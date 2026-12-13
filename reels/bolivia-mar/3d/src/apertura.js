// Apertura: reel de playa (Antofagasta, 1878) en un celular → la cámara se aleja → el personaje habla.
import { THREE, W, H, toon, add, V, clamp, lerp, sstep, ease, easeOut, rng, renderer, effect, sky, lights, canvasTex } from './base.js';
import { person, mkPose, applyPose, rbox, basic } from './modelos.js';
import { tree, palm, building, umbrella, sailship, ironclad, sea, smoke, PAL, flagBolivia, pole } from './mundo.js';

// ================= Playa (lo que se ve en el celular) =================
function crearPlaya() {
  const scene = new THREE.Scene(); const R = rng(11);
  sky(scene, 0x2f8fe6, 0xcdeefa); scene.fog = new THREE.Fog(0xcdeefa, 120, 420);
  lights(scene, { pos: [-30, 45, 25], ext: 40, far: 160, int: 2.5, hemi: 1.35, ground: 0xc9b48a });
  // arena (x > 0) con borde ondulado; mar (x < 0)
  const shore = z => Math.sin(z * 0.05) * 3 + Math.sin(z * 0.13) * 0.8;
  const sandG = new THREE.PlaneGeometry(160, 400, 80, 120); sandG.rotateX(-Math.PI / 2);
  { const p = sandG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 70, z = p.getZ(i); p.setX(i, x); const d = x - shore(z); p.setY(i, d < 0 ? d * 0.15 : Math.min(d * 0.05, 1.2) + Math.sin(x * 0.3 + z * 0.2) * 0.08 * clamp(d / 10, 0, 1)); } sandG.computeVertexNormals(); }
  add(scene, sandG, toon(0xf1d9a6, { noLine: true }), [0, 0, 0]).castShadow = false;
  const mar = sea(scene, 300, 400, 120, { shoreDist: (x, z) => shore(z) - x, grad: 45, deep: 0x0d63b0, shallow: 0x2fe0cf });
  mar.mesh.position.set(-140, -0.15, 0);
  // espuma en la orilla
  const foamM = basic(0xffffff, { transparent: true, opacity: 0.85 });
  const foam = []; for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(1.2, 400, 1, 200); g.rotateX(-Math.PI / 2); const pp = g.attributes.position; for (let k = 0; k < pp.count; k++) pp.setX(k, pp.getX(k) + shore(pp.getZ(k))); const m = new THREE.Mesh(g, foamM); m.position.y = 0.06; scene.add(m); foam.push(m); }
  // cerros de la costa (marrones)
  const hillM = [toon(0xb07a4a), toon(0x9a6a3e), toon(0xc48c58)];
  for (let i = 0; i < 26; i++) { const z = -200 + i * 16 + R() * 6, x = 75 + R() * 30, s = 14 + R() * 16; add(scene, new THREE.IcosahedronGeometry(s, 1), hillM[i % 3], [x, -s * 0.35, z], [R(), R(), R()], [1.6, 0.9, 1.2]); }
  // pueblo al fondo
  for (let i = 0; i < 14; i++) building(scene, 28 + (i % 3) * 7, -110 + i * 6.5, 5, 5, 1 + (i % 2), PAL[i % PAL.length], -Math.PI / 2, i % 2 ? 'tile' : 'flat');
  // muelle de madera
  const wood = toon(0x8b6238);
  add(scene, new THREE.BoxGeometry(34, 0.35, 3.2), wood, [-14, 1.4, -48]);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) add(scene, new THREE.CylinderGeometry(0.18, 0.18, 4, 7), toon(0x6d4b2a), [-28 + i * 3.6, -0.4, -48 + s * 1.4]);
  // sombrillas y toallas
  const UC = [[0xe63946, 0xffffff], [0x1d7fd6, 0xffffff], [0xffc300, 0xff7a00], [0x2bb673, 0xffffff], [0xff6fa8, 0xfff2a8]];
  for (let i = 0; i < 16; i++) {
    const z = 20 - i * 5.5 - R() * 2, x = shore(z) + 6 + R() * 9; umbrella(scene, x, z, UC[i % UC.length], R);
    add(scene, new THREE.BoxGeometry(1.0, 0.04, 2.0), toon(PAL[(i * 3) % PAL.length], { noLine: true }), [x + 0.9, 0.22 + Math.min((x - shore(z)) * 0.05, 1.2) - 0.05, z + 0.6], [0, R() - 0.5, 0]);
  }
  for (let i = 0; i < 5; i++) palm(scene, 24 + R() * 6, 18 - i * 14, 1.2);
  // gente de época (trajes de baño a rayas)
  const stripes = (a, b) => { const t = canvasTex(64, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(0, i * h / 8, w, h / 8); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); return toon(0xffffff, { map: t }); };
  const suits = [['#1b3f8f', '#ffffff'], ['#c0262d', '#ffffff'], ['#222222', '#f0e6d0'], ['#2a7a4a', '#ffffff']];
  const skins = [0xe0ac84, 0xc98d63, 0xf0c39c, 0xa86d47];
  const people = [];
  for (let i = 0; i < 12; i++) {
    const sm = stripes(...suits[i % suits.length]);
    const p = person({ skin: skins[i % 4], shirtMat: sm, legsMat: sm, hair: [0x3a2516, 0x1a1a1a, 0x7a4a26][i % 3], hairStyle: i % 3 === 0 ? 'bun' : 'short', legs: 1, sleeve: 'short', bareLegs: true, shoe: skins[i % 4] });
    const inWater = i < 7; const z = 10 - i * 7 - R() * 3; const x = inWater ? shore(z) - 3 - R() * 7 : shore(z) + 4 + R() * 6;
    p.root.position.set(x, inWater ? 0.2 : 0.9 + Math.min((x - shore(z)) * 0.05, 1.2) - 0.05, z); p.root.rotation.y = R() * 6.28;
    scene.add(p.root); people.push({ p, inWater, ph: R() * 6.28, x, z });
  }
  // barcos antiguos en la bahía
  const ships = [sailship(1.2), sailship(0.9, 0x5a2a1a), ironclad(0.9, 0x4a4f57)];
  const shipPos = [[-60, -70], [-90, -20], [-48, -120]];
  ships.forEach((s, i) => { s.position.set(shipPos[i][0], 0, shipPos[i][1]); s.rotation.y = [0.4, -0.3, 1.2][i]; scene.add(s); });
  const humo = smoke(scene, -48, 5.5, -120, 8, 0x555555);
  // bandera boliviana en el muelle
  const fp = pole(scene, 2, -48, 8); const fb = flagBolivia(2.4, 1.6); fb.group.position.y = 7.1; fp.add(fb.group);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 1200);
  return {
    scene, cam, update(t) {
      mar.update(t); fb.update(t);
      foam.forEach((m, i) => { const k = ((t * 0.35 + i / 3) % 1); m.position.x = -1.5 + k * 2.2; m.material.opacity = 0.9 * Math.sin(k * Math.PI); });
      ships.forEach((s, i) => { s.position.y = Math.sin(t * 1.1 + i) * 0.25 - 0.2; s.rotation.z = Math.sin(t * 0.9 + i) * 0.03; });
      humo.update(t);
      for (const { p, inWater, ph } of people) {
        const q = mkPose({ lsz: 0.2 + (inWater ? 1.2 + Math.sin(t * 2 + ph) * 0.5 : 0.1), rsz: 0.2 + (inWater ? 1.0 + Math.sin(t * 2.3 + ph) * 0.5 : 0.1), lsx: -0.3, rsx: 0.3, mouth: 0.3 * (Math.sin(t * 5 + ph) > 0.6 ? 1 : 0), hy: Math.sin(t * 0.7 + ph) * 0.3 });
        applyPose(p, q); p.root.position.y += inWater ? Math.sin(t * 1.6 + ph) * 0.004 : 0;
      }
      // cámara del reel: travelling suave a lo largo de la playa
      if (t < 5.2) { cam.position.set(lerp(9, 4.5, t / 5.2), lerp(2.2, 2.0, t / 5.2), lerp(16, 6, t / 5.2)); cam.lookAt(-14, 1.0, -40); }
      else { const k = (t - 5.2) / 5.4; cam.position.set(lerp(-2, -12, k), lerp(3.0, 3.5, k), lerp(-30, -42, k)); cam.lookAt(-62, 4, -78 + k * 8); }
    },
  };
}

// ================= interfaz tipo reel (genérica) =================
function drawHeart(g, x, y, s, fill) { g.beginPath(); g.moveTo(x, y + s * 0.3); g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3); g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s); g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3); g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); g.fillStyle = fill; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); }
function drawUI(g, t) {
  g.clearRect(0, 0, W, H);
  const grd = g.createLinearGradient(0, H - 600, 0, H); grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = grd; g.fillRect(0, H - 600, W, 600);
  g.fillStyle = '#fff'; g.font = '52px "Archivo Black"'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 10; g.fillText('Reels', 48, 110);
  // columna derecha
  const liked = t > 1.2; drawHeart(g, 990, 1180, 70, liked ? '#ff2d55' : 'rgba(0,0,0,0)');
  g.font = '34px "Archivo Black"'; g.textAlign = 'center'; g.fillText(t > 1.2 ? '48,3 mil' : '48,2 mil', 990, 1290);
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(990, 1390, 36, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(960, 1415); g.lineTo(950, 1440); g.lineTo(975, 1425); g.stroke();
  g.fillText('1.204', 990, 1465);
  g.beginPath(); g.moveTo(955, 1545); g.lineTo(1030, 1515); g.lineTo(995, 1590); g.lineTo(985, 1555); g.closePath(); g.stroke();
  g.fillText('···', 990, 1660);
  // usuario y texto
  g.textAlign = 'left'; g.fillStyle = '#29a3ff'; g.beginPath(); g.arc(85, 1640, 40, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.font = '40px "Anton"'; g.textAlign = 'center'; g.fillText('PB', 85, 1642);
  g.textAlign = 'left'; g.font = '36px "Archivo Black"'; g.fillText('playas.bolivianas', 145, 1640);
  g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeRect(520, 1615, 130, 50); g.font = '28px "Archivo Black"'; g.fillText('Seguir', 538, 1641);
  g.font = '34px "Archivo Black"'; g.fillText(t < 5 ? 'Verano en Antofagasta, Bolivia' : 'Verano de 1878 · Antofagasta, Bolivia', 48, 1720);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, H - 12, W, 12); g.fillStyle = '#fff'; g.fillRect(0, H - 12, W * ((t / 10.6) % 1), 12);
  g.shadowColor = 'transparent';
  // título de portada
  if (t < 4.6) {
    const big = (txt, y, size, fill, s = 1) => { g.save(); g.translate(W / 2, y); g.scale(s, s); g.font = `${size}px "Anton"`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#000'; g.strokeText(txt, 0, 0); g.fillStyle = fill; g.fillText(txt, 0, 0); g.restore(); };
    big('ANTES DE IR', 330, 150, '#ffffff'); big('A LA PLAYA', 490, 150, '#ffffff'); big('EN BOLIVIA…', 650, 150, '#FFD60A');
    const lt = t - 2.72; // "3 COSAS" gigante cuando lo dice
    if (lt > 0) { const s = lt < 0.18 ? lerp(0.3, 1.15, easeOut(lt / 0.18)) : lt < 0.3 ? lerp(1.15, 1, (lt - 0.18) / 0.12) : 1; big('3 COSAS', 900, 230, '#ffffff', s); }
  }
}

// ================= Plaza con el personaje =================
function crearPlaza(playa) {
  const scene = new THREE.Scene(); const R = rng(5);
  sky(scene, 0x4a9de2, 0xd8eef8); scene.fog = new THREE.Fog(0xd8eef8, 60, 260);
  lights(scene, { pos: [12, 22, 14], ext: 14, far: 80, int: 2.2 });
  const tiles = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#cfc6b6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3a996'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(60, 60);
  add(scene, new THREE.PlaneGeometry(240, 240), toon(0xffffff, { map: tiles, noLine: true }), [0, 0, 0], [-Math.PI / 2, 0, 0]).castShadow = false;
  const grass = toon(0x6fb24e, { noLine: true });
  for (const [x, z, w, d] of [[-9, -6, 8, 6], [9, -9, 7, 7], [-12, 8, 6, 9], [14, 10, 8, 6]]) { add(scene, new THREE.BoxGeometry(w, 0.25, d), grass, [x, 0.12, z]); add(scene, new THREE.BoxGeometry(w + 0.3, 0.3, d + 0.3), toon(0xb9b2a4), [x, 0.1, z]); }
  for (const [x, z] of [[-9, -6], [9, -9], [-12, 8], [14, 10], [-6, -14], [5, -18], [-16, -2]]) tree(scene, x, z, 1.1, R);
  for (let i = 0; i < 10; i++) building(scene, -36 + i * 8, -34, 7.5, 7, 2 + (i % 3), PAL[(i * 2) % PAL.length], 0, i % 3 ? 'flat' : 'tile');
  for (let i = 0; i < 6; i++) building(scene, 30, -20 + i * 8.5, 8, 7, 2 + (i % 2), PAL[(i * 5) % PAL.length], -Math.PI / 2, i % 2 ? 'tile' : 'flat');
  for (let i = 0; i < 6; i++) building(scene, -32, -20 + i * 8.5, 8, 7, 2 + ((i + 1) % 3), PAL[(i * 7 + 1) % PAL.length], Math.PI / 2);
  // bancos y faroles
  const benchM = toon(0x8b5a2b), iron = toon(0x2f3236);
  for (const [x, z, r] of [[-4, -3.5, 0], [4.5, -5, 0.3], [-5, 5, Math.PI]]) {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = r; scene.add(b);
    for (let k = 0; k < 3; k++) add(b, new THREE.BoxGeometry(1.8, 0.06, 0.14), benchM, [0, 0.48, -0.2 + k * 0.16]);
    for (let k = 0; k < 2; k++) add(b, new THREE.BoxGeometry(1.8, 0.14, 0.05), benchM, [0, 0.7 + k * 0.18, -0.3], [0.15, 0, 0]);
    for (const s of [-0.8, 0.8]) add(b, new THREE.BoxGeometry(0.06, 0.48, 0.5), iron, [s, 0.24, -0.1]);
  }
  for (const [x, z] of [[-2.5, -8], [6, 3], [-7, 2]]) { add(scene, new THREE.CylinderGeometry(0.07, 0.1, 4, 8), iron, [x, 2, z]); add(scene, new THREE.SphereGeometry(0.28, 12, 8), toon(0xfff3c8), [x, 4.15, z]); }
  // palomas
  const doves = []; for (let i = 0; i < 6; i++) { const d = new THREE.Group(); d.position.set(1.5 + R() * 3, 0, 2 + R() * 3); d.rotation.y = R() * 6; scene.add(d); add(d, new THREE.SphereGeometry(0.09, 10, 8), toon(0x8a8f99), [0, 0.1, 0], [0, 0, 0], [1.4, 0.9, 0.9]); add(d, new THREE.SphereGeometry(0.05, 8, 6), toon(0x7a7f8a), [0.11, 0.18, 0]); add(d, new THREE.ConeGeometry(0.015, 0.04, 5), toon(0xd9a040), [0.17, 0.18, 0], [0, 0, -Math.PI / 2]); doves.push(d); }

  // ---- el personaje: hombre común, ~30 años, remera gris y jeans
  const man = person({ skin: 0xd9a27a, shirt: 0x8d939b, hair: 0x2e1d12, brow: 0x24160d, hairStyle: 'short', legs: 0x3b5b8c, sleeve: 'short', collar: 0x7d838b, shoe: 0x30302f, stand: true });
  man.root.position.set(0, 0.76, 0); scene.add(man.root);
  // celular (hijo del torso; la mano lo sigue con IK)
  const phone = new THREE.Group(); man.torso.add(phone);
  add(phone, rbox(0.076, 0.158, 0.0095, 0.006), toon(0x18191c));
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const scrM = new THREE.MeshBasicMaterial({ map: rt.texture }); scrM.userData.outlineParameters = { visible: false };
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068 * 16 / 9), scrM); screen.position.z = 0.0052; phone.add(screen);
  const uiC = document.createElement('canvas'); uiC.width = W; uiC.height = H; const uiG = uiC.getContext('2d');
  const uiT = new THREE.CanvasTexture(uiC); uiT.colorSpace = THREE.SRGBColorSpace;
  const uiM = new THREE.MeshBasicMaterial({ map: uiT, transparent: true, depthWrite: false }); uiM.userData.outlineParameters = { visible: false };
  const ui = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068 * 16 / 9), uiM); ui.position.z = 0.0056; phone.add(ui);
  return { scene, man, phone, screen, rt, uiG, uiT, doves };
}

export function escenasApertura(ctx) {
  const { camera } = ctx;
  const playa = crearPlaya(), P = crearPlaza(playa); const { man, phone, screen } = P;
  const SH = 0.068 * 16 / 9, D0 = (SH / 2) / Math.tan(25 * Math.PI / 180);
  const tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  // IK de dos huesos para el brazo derecho: lleva la mano a un punto (mundo) y la orienta (cuaternión mundo)
  const L1 = 0.27, L2 = 0.285;
  function armIK(arm, targetW, handQW, pole) {
    const sh = arm.sh; sh.parent.updateMatrixWorld(true);
    const parentQ = sh.parent.getWorldQuaternion(new THREE.Quaternion());
    const shW = sh.getWorldPosition(new THREE.Vector3());
    const tl = targetW.clone().sub(shW).applyQuaternion(parentQ.clone().invert()); // en espacio del torso
    let d = clamp(tl.length(), 0.05, L1 + L2 - 0.002); const dir = tl.clone().normalize();
    const alpha = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const u = dir.clone().multiplyScalar(Math.cos(alpha)).add(perp.multiplyScalar(Math.sin(alpha)));
    sh.quaternion.setFromUnitVectors(V(0, -1, 0), u);
    const elbow = u.clone().multiplyScalar(L1), f = dir.clone().multiplyScalar(d).sub(elbow).normalize();
    arm.el.quaternion.setFromUnitVectors(V(0, -1, 0), f.applyQuaternion(sh.quaternion.clone().invert()));
    sh.updateMatrixWorld(true);
    const elQ = arm.el.getWorldQuaternion(new THREE.Quaternion());
    arm.hand.quaternion.copy(elQ.invert().multiply(handQW));
  }
  const side5 = V(0.5, 1.55, 5.0), mid = V(1.4, 1.48, 2.0); const lastCam = new THREE.Vector3();
  const gripOff = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, Math.PI / 2 + 0.25, 'XYZ'));
  // pose del personaje en el tiempo t
  function poseMan(t) {
    const look = sstep(5.05, 5.6, t);           // levanta la vista a la cámara
    const show = sstep(7.4, 8.0, t) * (1 - sstep(9.9, 10.5, t)); // muestra la pantalla a cámara
    const talk = t > 5.15 ? ctx.amp(t) : 0;
    lastCam.copy(side5).lerp(mid, ease((t - 5.5) / 4.8));
    const blink = [1.4, 4.1, 6.6, 9.3].some(b => Math.abs(t - b) < 0.06) ? 0.1 : 1;
    const q = mkPose({
      lsz: 0.12 + 0.35 * talk * look, lsx: -0.15, lez: 0.2 + 0.9 * talk * look,
      hy: lerp(0, -0.95, look), hr: lerp(0.3, 0.02, look) - 0.03 * talk, hp: 0,
      twist: lerp(0, -0.35, look) - 0.15 * show, lean: 0,
      mouth: talk * 0.9, brow: 0, browUp: look * (0.4 + 0.6 * (t > 7.7 && t < 8.6 ? 1 : 0)), eyeL: blink, eyeR: blink, look: 0,
    });
    applyPose(man, q);
    for (const h of man.root.userData.hips) h.rotation.set(0, 0, 0);
    // celular: frente a la cara (pantalla hacia los ojos) → girado hacia la cámara
    man.root.updateMatrixWorld(true);
    const eye = man.hd.localToWorld(V(0.09, 0.03, 0));
    const pA = man.torso.localToWorld(V(0.34, 0.6, 0.04));
    const pB = man.torso.localToWorld(V(0.44, 0.58, 0.22));
    const pos = pA.lerp(pB, show);
    const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    qa.setFromRotationMatrix(m4.lookAt(eye, pos, V(0, 1, 0))); // +z del celular hacia los ojos
    qb.setFromRotationMatrix(m4.lookAt(lastCam, pos, V(0, 1, 0)));
    qa.slerp(qb, show);
    // a mundo → local del torso
    const tq = man.torso.getWorldQuaternion(new THREE.Quaternion());
    phone.position.copy(man.torso.worldToLocal(pos.clone()));
    phone.quaternion.copy(tq.clone().invert().multiply(qa));
    phone.updateMatrixWorld(true);
    // la mano agarra la parte de abajo, por detrás
    const grip = phone.localToWorld(V(0.0, -0.045, -0.035));
    armIK(man.armR, grip, qa.clone().multiply(gripOff), V(0.1, -1, 0.9).normalize());
  }
  function screenFrame() {
    const c = screen.getWorldPosition(new THREE.Vector3()); screen.getWorldQuaternion(q);
    const n = V(0, 0, 1).applyQuaternion(q), u = V(0, 1, 0).applyQuaternion(q);
    return { c, n, u };
  }
  function renderPhoneContent(t) {
    playa.update(t);
    renderer.setRenderTarget(P.rt); effect.render(playa.scene, playa.cam); renderer.setRenderTarget(null);
    drawUI(P.uiG, t); P.uiT.needsUpdate = true;
  }
  const head = () => man.head.getWorldPosition(new THREE.Vector3());
  return [{
    t0: 0, noPunch: true,
    render(t, lt) {
      poseMan(t); P.doves.forEach((d, i) => { d.position.y = Math.abs(Math.sin(t * 3 + i)) * 0.03; d.rotation.y += 0; });
      renderPhoneContent(t);
      const { c, n, u } = screenFrame(); const hd = head();
      // puntos de cámara: POV (pantalla llena) → sobre el hombro → costado a ~5 m → plano medio
      const pov = c.clone().addScaledVector(n, D0 * 0.985);
      const shoulder = hd.clone().add(V(-0.32, 0.14, 0.42));
            let pos, tgt, up = V(0, 1, 0);
      if (t < 3.36) { pos = pov; tgt = c; up = u; }
      else if (t < 4.2) {
        const k = ease((t - 3.36) / 0.84); pos = pov.clone().lerp(shoulder, k); tgt = c.clone(); up = u.clone().lerp(V(0, 1, 0), k).normalize();
      } else if (t < 5.5) {
        const k = ease((t - 4.2) / 1.3);
        const a = shoulder, b = side5, m = V(-0.6, 1.75, 2.6);
        pos = a.clone().multiplyScalar((1 - k) ** 2).add(m.clone().multiplyScalar(2 * (1 - k) * k)).add(b.clone().multiplyScalar(k * k));
        tgt = c.clone().lerp(V(0.15, 1.2, 0), k);
      } else {
        const k = ease((t - 5.5) / 4.8); pos = side5.clone().lerp(mid, k); tgt = V(0.15, 1.2, 0).lerp(V(0.25, 1.3, 0.05), k);
      }
      camera.position.copy(pos); camera.up.copy(up); camera.lookAt(tgt);
      camera.near = 0.01;
      return P.scene;
    },
    overlay(t) {
      if (t > 7.5 && t < 10.5) { // etiqueta en la pantalla del celular
        const { c } = screenFrame(); const a = sstep(8.0, 8.3, t) * (1 - sstep(10.2, 10.5, t));
        ctx.labelAt('VERANO DE 1878', c, 300, -90, a);
      }
    },
  }];
}
