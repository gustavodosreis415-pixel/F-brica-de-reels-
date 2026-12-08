// Jugadores: cuerpo atlético articulado + cabeza-personaje inspirada en cada IA, con rostro.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { jerseyTextures, sleeveTexture, shortsTexture, sockTexture, skinTextures, clayBump } from './tex.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function fabric(map, bump, extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    map, bumpMap: bump, bumpScale: 1.2, roughness: 0.78, sheen: 1, sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffffff), ...extra,
  });
}

function mesh(geo, mat, cubeColor) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  if (cubeColor) m.userData.cubeColor = new THREE.Color(cubeColor);
  return m;
}

function capsuleY(r, len, mat, color) {
  // cápsula que cuelga hacia -y desde el origen
  const g = new THREE.CapsuleGeometry(r, len, 6, 14);
  g.translate(0, -len / 2, 0);
  return mesh(g, mat, color);
}

function taperedLimb(r0, r1, len, mat, color, bulge = 0.12) {
  // extremidad con músculo: perfil torneado (más ancha arriba, panza del músculo)
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const pk = Math.sin(Math.pow(t, 0.75) * Math.PI);
    let r = r0 + (r1 - r0) * t + pk * bulge * r0;
    if (i === 0) r *= 0.92; if (i === N) r *= 0.9;
    pts.push(new THREE.Vector2(r, -t * len));
  }
  pts.unshift(new THREE.Vector2(0.001, 0.02)); pts.push(new THREE.Vector2(0.001, -len - 0.02));
  const g = new THREE.LatheGeometry(pts, 36);
  const m = mesh(g, mat, color);
  const j = mesh(new THREE.SphereGeometry(r0 * 0.93, 28, 18), mat, color); j.scale.set(1, 0.8, 0.95); j.position.y = -0.008; m.add(j);
  return m;
}

// ---------------- rostro ----------------
function buildFace(head, o) {
  const face = new THREE.Group();
  face.position.set(0, o.y, o.z);
  head.add(face);
  const white = new THREE.MeshPhysicalMaterial({ color: 0xfbfbf8, roughness: 0.15, clearcoat: 1 });
  const irisM = new THREE.MeshStandardMaterial({ color: o.iris, roughness: 0.3 });
  const pupM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.2 });
  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lidM = new THREE.MeshStandardMaterial({ color: o.lid, roughness: 0.55 });
  const eyes = [], lids = [], brows = [];
  for (const s of [1, -1]) {
    const e = new THREE.Group();
    e.position.set(s * o.sep, 0, 0);
    e.rotation.y = s * 0.12;
    face.add(e);
    const ball = mesh(new THREE.SphereGeometry(o.r, 28, 20), white); ball.scale.set(1, 1.08, 0.6); e.add(ball);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(o.r * 0.58, 32), irisM); iris.position.z = o.r * 0.6; e.add(iris);
    // anillo del iris más oscuro
    const ring = new THREE.Mesh(new THREE.RingGeometry(o.r * 0.5, o.r * 0.58, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }));
    ring.position.z = o.r * 0.601; e.add(ring);
    const pup = new THREE.Mesh(new THREE.CircleGeometry(o.r * 0.27, 24), pupM); pup.position.z = o.r * 0.602; e.add(pup);
    const g1 = new THREE.Mesh(new THREE.CircleGeometry(o.r * 0.12, 16), glint); g1.position.set(o.r * 0.18, o.r * 0.2, o.r * 0.605); e.add(g1);
    const g2 = new THREE.Mesh(new THREE.CircleGeometry(o.r * 0.05, 12), glint); g2.position.set(-o.r * 0.15, -o.r * 0.14, o.r * 0.605); e.add(g2);
    // párpado superior (casquete) que baja según la expresión
    const lid = mesh(new THREE.SphereGeometry(o.r * 1.06, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), lidM);
    lid.scale.set(1, 1.08, 0.66);
    const lidPivot = new THREE.Group(); lidPivot.add(lid); e.add(lidPivot);
    lidPivot.rotation.x = -0.55; // abierto
    lids.push(lidPivot);
    // ceja
    const curve = new THREE.QuadraticBezierCurve3(V3(-o.r * 1.0, 0, 0), V3(0, o.r * 0.35, 0), V3(o.r * 1.0, 0, 0));
    const brow = mesh(new THREE.TubeGeometry(curve, 16, o.r * 0.16, 8), new THREE.MeshStandardMaterial({ color: o.brow, roughness: 0.9 }));
    brow.scale.set(1, 1, 0.6);
    const bp = new THREE.Group(); bp.position.set(s * o.sep, o.r * 1.45, o.r * 0.25); bp.add(brow); face.add(bp);
    bp.userData.side = s;
    brows.push(bp);
    eyes.push(e);
  }
  // nariz pequeña
  const nose = mesh(new THREE.SphereGeometry(o.r * 0.42, 16, 12), lidM); nose.scale.set(1, 0.8, 0.9);
  nose.position.set(0, -o.r * 1.0, o.r * 0.15); face.add(nose);
  // bocas
  const mouths = {};
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a0b10, roughness: 0.6, side: THREE.DoubleSide });
  const teeth = new THREE.MeshStandardMaterial({ color: 0xfaf8f0, roughness: 0.3, side: THREE.DoubleSide });
  const tongue = new THREE.MeshStandardMaterial({ color: 0xc8505a, roughness: 0.5, side: THREE.DoubleSide });
  const W = o.mouthW, my = -o.r * 2.0;
  {
    const s = new THREE.Shape();
    s.moveTo(-W, 0); s.quadraticCurveTo(0, -W * 0.25, W, 0); s.quadraticCurveTo(0, -W * 1.25, -W, 0);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 24), dark));
    const t = new THREE.Shape(); t.moveTo(-W * 0.82, -W * 0.06); t.quadraticCurveTo(0, -W * 0.3, W * 0.82, -W * 0.06); t.lineTo(W * 0.7, -W * 0.22); t.quadraticCurveTo(0, -W * 0.45, -W * 0.7, -W * 0.22);
    const tm = new THREE.Mesh(new THREE.ShapeGeometry(t, 16), teeth); tm.position.z = 0.002; g.add(tm);
    const tg = new THREE.Mesh(new THREE.CircleGeometry(W * 0.32, 16), tongue); tg.scale.y = 0.5; tg.position.set(0, -W * 0.68, 0.001); g.add(tg);
    mouths.smile = g;
  }
  {
    const g = new THREE.Group();
    const s = new THREE.Shape(); s.moveTo(-W * 0.9, 0); s.quadraticCurveTo(0, W * 0.1, W * 0.9, 0); s.quadraticCurveTo(W, -W * 0.35, W * 0.8, -W * 0.38); s.quadraticCurveTo(0, -W * 0.5, -W * 0.8, -W * 0.38); s.quadraticCurveTo(-W, -W * 0.35, -W * 0.9, 0);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 20), dark));
    for (const yy of [-0.04, -0.27]) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, W * 0.14), teeth); t.position.set(0, W * yy - W * 0.02, 0.002); g.add(t);
    }
    // separación de dientes
    for (let i = -3; i <= 3; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.02, W * 0.4), dark); l.position.set(i * W * 0.2, -W * 0.15, 0.003); g.add(l); }
    mouths.grit = g;
  }
  {
    const g = new THREE.Group();
    const o2 = new THREE.Mesh(new THREE.CircleGeometry(W * 0.62, 28), dark); o2.scale.set(1.1, 1.05, 1); o2.position.y = -W * 0.45; g.add(o2);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, W * 0.16), teeth); t.position.set(0, W * 0.05, 0.002); g.add(t);
    const tg = new THREE.Mesh(new THREE.CircleGeometry(W * 0.4, 20), tongue); tg.scale.y = 0.55; tg.position.set(0, -W * 0.82, 0.002); g.add(tg);
    mouths.shout = g;
  }
  for (const [k, g] of Object.entries(mouths)) {
    g.position.set(0, my, o.mouthZ ?? 0.01);
    g.rotation.x = -0.15;
    g.visible = false; face.add(g);
  }
  return { face, eyes, lids, brows, mouths };
}

// --------------- cabezas-logo ---------------
function gradientColors(geo, stops, axisFn) {
  const p = geo.attributes.position, cols = [];
  const tmp = new THREE.Color();
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < p.count; i++) { const v = axisFn(p.getX(i), p.getY(i), p.getZ(i), i); mn = Math.min(mn, v); mx = Math.max(mx, v); }
  for (let i = 0; i < p.count; i++) {
    const t = (axisFn(p.getX(i), p.getY(i), p.getZ(i), i) - mn) / (mx - mn || 1);
    const f = t * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f));
    tmp.set(stops[k]).lerp(new THREE.Color(stops[k + 1]), f - k);
    cols.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
}

function headClaude(h) {
  const col = 0xd97757;
  const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5, bumpMap: clayBump(3), bumpScale: 1.5, sheen: 0.3 });
  const core = mesh(new THREE.SphereGeometry(0.19, 48, 32), mat, col); core.scale.set(1, 1.02, 0.85); h.add(core);
  const rays = [0.2, 0.15, 0.21, 0.13, 0.19, 0.17, 0.22, 0.14, 0.2, 0.16, 0.18];
  rays.forEach((L, i) => {
    const a = (i / rays.length) * Math.PI * 2 + 0.15;
    const g = new THREE.CapsuleGeometry(0.048 - L * 0.06, L, 6, 16);
    g.translate(0, L / 2 + 0.13, 0);
    const m = mesh(g, mat, col);
    m.scale.set(1, 1, 0.72);
    m.rotation.z = a; m.rotation.x = -0.12 * Math.cos(i * 1.7);
    m.position.z = -0.03;
    h.add(m);
  });
  return buildFace(h, { y: 0.0, z: 0.152, sep: 0.062, r: 0.036, iris: 0x5a3018, lid: col, brow: 0x5a2a18, mouthW: 0.055, mouthZ: 0.008 });
}

function headGPT(h) {
  const whiteM = new THREE.MeshPhysicalMaterial({ color: 0xf2f2ef, roughness: 0.25, clearcoat: 1, bumpMap: clayBump(4, 0.5), bumpScale: 0.6 });
  const blackM = new THREE.MeshPhysicalMaterial({ color: 0x141414, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15, metalness: 0.1 });
  const core = mesh(new THREE.SphereGeometry(0.19, 48, 32), whiteM, 0xf2f2ef); core.scale.set(1, 1, 0.88); h.add(core);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const t = mesh(new THREE.TorusGeometry(0.085, 0.03, 18, 48), blackM, 0x141414);
    const piv = new THREE.Group(); piv.rotation.z = a; h.add(piv);
    t.position.set(0, 0.17, -0.02);
    t.rotation.y = 0.5 * (k % 2 ? 1 : -1); t.rotation.x = 0.35;
    piv.add(t);
  }
  return buildFace(h, { y: 0.0, z: 0.165, sep: 0.055, r: 0.034, iris: 0x2b2b2b, lid: 0xe6e6e2, brow: 0x111111, mouthW: 0.05 });
}

function headGemini(h) {
  const s = new THREE.Shape();
  const c = 0.14;
  s.moveTo(0, 1); s.quadraticCurveTo(c, c, 1, 0); s.quadraticCurveTo(c, -c, 0, -1); s.quadraticCurveTo(-c, -c, -1, 0); s.quadraticCurveTo(-c, c, 0, 1);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelThickness: 0.32, bevelSize: 0.22, bevelSegments: 10, curveSegments: 40 });
  g.translate(0, 0, -0.275);
  g.scale(0.27, 0.3, 0.27);
  gradientColors(g, ['#3f7df4', '#6f6ee0', '#9b72cb', '#d96570'], (x, y) => -y * 0.8 + x * 0.6);
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, bumpMap: clayBump(5, 0.4), bumpScale: 0.4 });
  h.add(mesh(g, mat, 0x6f6ee0));
  return buildFace(h, { y: 0.03, z: 0.165, sep: 0.05, r: 0.03, iris: 0x2a2f6a, lid: 0x6a74e0, brow: 0x1c1f4a, mouthW: 0.04 });
}

function headGrok(h) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x101012, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.2, metalness: 0.25, bumpMap: clayBump(6, 0.4), bumpScale: 0.4 });
  const b = mesh(new RoundedBoxGeometry(0.36, 0.4, 0.3, 6, 0.07), mat, 0x101012); h.add(b);
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xd8dde3, metalness: 1, roughness: 0.18 });
  const slash = mesh(new RoundedBoxGeometry(0.035, 0.52, 0.32, 3, 0.012), silver, 0xd8dde3);
  slash.rotation.z = -0.78; slash.position.set(0.0, 0.0, 0.0); slash.scale.set(1.3, 1.05, 0.9);
  h.add(slash);
  return buildFace(h, { y: -0.01, z: 0.152, sep: 0.06, r: 0.033, iris: 0x4b6b86, lid: 0x2a2a2e, brow: 0x9aa3ad, mouthW: 0.055 });
}

function headCopilot(h) {
  const coreM = new THREE.MeshPhysicalMaterial({ color: 0xece6ff, roughness: 0.35, clearcoat: 0.8, bumpMap: clayBump(7, 0.5), bumpScale: 0.5 });
  const core = mesh(new THREE.SphereGeometry(0.18, 48, 32), coreM, 0xece6ff); core.scale.set(1, 1.05, 0.88); h.add(core);
  const ribbon = (tilt, ph, stops) => {
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(V3(Math.cos(a) * 0.2, Math.sin(a) * 0.23 + Math.sin(a * 2 + ph) * 0.03, Math.sin(a * 2) * 0.05 - 0.06));
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.045, 16, true);
    g.scale(1, 1, 0.6);
    gradientColors(g, stops, (x, y, z, i) => Math.floor(i / 17));
    const m = mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1 }), 0x2a7fff);
    m.rotation.z = tilt; h.add(m);
  };
  ribbon(0.6, 0, ['#1e6fff', '#19c3b0', '#ffd23f', '#ff5fa2', '#1e6fff']);
  ribbon(-0.6, 1.5, ['#ff5fa2', '#a55cff', '#1e6fff', '#19c3b0', '#ff5fa2']);
  return buildFace(h, { y: 0.0, z: 0.152, sep: 0.058, r: 0.034, iris: 0x5a3a20, lid: 0xd9d0f5, brow: 0x3a2a55, mouthW: 0.05 });
}

const HEADS = { claude: headClaude, gpt: headGPT, gemini: headGemini, grok: headGrok, copilot: headCopilot };

// --------------- mano ---------------
function buildHand(side, skinMat, glove) {
  const hand = new THREE.Group();
  const mat = glove ? new THREE.MeshPhysicalMaterial({ color: 0xf4f4f4, roughness: 0.6, sheen: 0.6 }) : skinMat;
  const s = glove ? 1.6 : 1.25;
  const palm = mesh(new RoundedBoxGeometry(0.075 * s, 0.085 * s, 0.03 * s, 3, 0.012), mat, glove ? 0xf4f4f4 : null);
  palm.position.y = -0.045 * s; hand.add(palm);
  if (glove) {
    const strap = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 18), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 }));
    strap.scale.z = 0.6; hand.add(strap);
  }
  const fingers = [];
  const fl = [0.05, 0.058, 0.055, 0.045];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group();
    f.position.set((-0.027 + i * 0.018) * s, -0.088 * s, 0);
    const seg1 = capsuleY(0.0085 * s, fl[i] * 0.5 * s, mat); f.add(seg1);
    const j = new THREE.Group(); j.position.y = -fl[i] * 0.55 * s; f.add(j);
    j.add(capsuleY(0.008 * s, fl[i] * 0.42 * s, mat));
    hand.add(f); fingers.push([f, j]);
  }
  const th = new THREE.Group(); th.position.set(-side * 0.04 * s, -0.035 * s, 0.012);
  th.rotation.z = -side * 0.7; th.rotation.y = side * 0.5;
  th.add(capsuleY(0.0095 * s, 0.045 * s, mat));
  hand.add(th);
  hand.userData.fingers = fingers;
  return hand;
}

function buildBoot(color, accent) {
  const boot = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6 });
  const upper = mesh(new THREE.SphereGeometry(1, 28, 18), mat, color);
  upper.scale.set(0.05, 0.045, 0.135); upper.position.set(0, -0.035, 0.045); boot.add(upper);
  const sole = mesh(new RoundedBoxGeometry(0.095, 0.016, 0.27, 2, 0.006), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 }));
  sole.position.set(0, -0.075, 0.045); boot.add(sole);
  const acc = mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 24, Math.PI), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.4 }));
  acc.rotation.y = Math.PI / 2; acc.position.set(0.048, -0.04, 0.03); acc.scale.set(1, 0.6, 1.6); boot.add(acc);
  const acc2 = acc.clone(); acc2.position.x = -0.048; boot.add(acc2);
  const studM = new THREE.MeshStandardMaterial({ color: 0xd0d0d0, metalness: 0.8, roughness: 0.3 });
  for (const [x, z] of [[-0.03, 0.14], [0.03, 0.14], [-0.035, 0.07], [0.035, 0.07], [-0.025, -0.05], [0.025, -0.05]]) {
    const st = mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.016, 10), studM); st.position.set(x, -0.09, z + 0.02); boot.add(st);
    const gr = mesh(new THREE.BoxGeometry(0.01, 0.004, 0.006), new THREE.MeshStandardMaterial({ color: 0x3f8a2a })); gr.position.set(x + 0.006, -0.085, z + 0.03); gr.rotation.y = x * 30; boot.add(gr);
  }
  const laceM = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.7 });
  for (let i = 0; i < 5; i++) { const l = mesh(new THREE.BoxGeometry(0.04, 0.005, 0.006), laceM); l.position.set(0, 0.004 - i * 0.004, 0.03 + i * 0.022); l.rotation.x = -0.35; boot.add(l); }
  return boot;
}

// --------------- jugador ---------------
export function makePlayer(cfg) {
  const s = cfg.scale ?? 1;
  const root = new THREE.Group();
  const body = new THREE.Group(); body.scale.setScalar(s); root.add(body);
  const skin = skinTextures(cfg.skin, cfg.number * 13 + 1);
  const skinMat = new THREE.MeshPhysicalMaterial({ map: skin.map, bumpMap: skin.bump, bumpScale: 0.6, roughness: 0.48, sheen: 0.4, sheenColor: new THREE.Color(0xffd0c0) });
  const jt = jerseyTextures(cfg);
  const jerseyMat = fabric(jt.map, jt.bump);
  const sleeveMat = fabric(sleeveTexture(cfg), jt.bump);
  const shortsMat = fabric(shortsTexture(cfg.shorts, cfg.shortsStripe, cfg.number), null);
  const sockMat = fabric(sockTexture(cfg.socks, cfg.sockBand), null);
  const jerseyCol = cfg.kit === 'arg' ? 0x74b9e8 : cfg.kit === 'gk' ? 0xffd400 : 0xd01c2c;

  const pelvis = new THREE.Group(); pelvis.position.y = 1.0; body.add(pelvis);
  {
    const pts = [[0.001, -0.13], [0.185, -0.13], [0.205, -0.08], [0.21, 0.0], [0.198, 0.07], [0.001, 0.07]].map(([r, y]) => new THREE.Vector2(r, y));
    const sh = mesh(new THREE.LatheGeometry(pts, 32), shortsMat, cfg.shorts); sh.scale.z = 0.78; pelvis.add(sh);
  }
  const spine = new THREE.Group(); spine.position.y = 0.04; pelvis.add(spine);
  {
    const prof = [[0.001, -0.02], [0.192, -0.02], [0.19, 0.08], [0.2, 0.18], [0.235, 0.29], [0.268, 0.39], [0.272, 0.45], [0.24, 0.51], [0.15, 0.555], [0.085, 0.57], [0.07, 0.575]];
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64);
    const t = mesh(g, jerseyMat, jerseyCol); t.scale.z = 0.66; spine.add(t);
    // trapecios bajo la tela
    const trap = mesh(new THREE.SphereGeometry(0.14, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), jerseyMat, jerseyCol); trap.scale.set(1.5, 0.55, 0.8); trap.position.y = 0.5; spine.add(trap);
  }
  const neck = new THREE.Group(); neck.position.y = 0.55; spine.add(neck);
  neck.add(capsuleY(0.082, 0.05, skinMat, cfg.skin).translateY(0.09));
  const head = new THREE.Group(); head.position.y = 0.24; neck.add(head);
  const face = HEADS[cfg.head](head);

  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.275, 0.455, -0.01); spine.add(sh);
    const sl = mesh(new THREE.CylinderGeometry(0.106, 0.096, 0.17, 30, 1, true), sleeveMat, jerseyCol);
    sl.position.y = -0.06; sh.add(sl);
    const cap = mesh(new THREE.SphereGeometry(0.108, 28, 18), sleeveMat, jerseyCol); cap.scale.set(1.08, 1, 1); sh.add(cap);
    if (cfg.kit === 'gk') { const ls = mesh(new THREE.CylinderGeometry(0.094, 0.076, 0.5, 26, 1, true), sleeveMat, jerseyCol); ls.position.y = -0.28; sh.add(ls); }
    sh.add(taperedLimb(0.078, 0.058, 0.28, skinMat, cfg.skin, 0.32));
    const el = new THREE.Group(); el.position.y = -0.285; sh.add(el);
    el.add(taperedLimb(0.064, 0.042, 0.25, skinMat, cfg.skin, 0.26));
    if (cfg.kit === 'gk') { const ls = mesh(new THREE.CylinderGeometry(0.074, 0.054, 0.24, 22, 1, true), sleeveMat, jerseyCol); ls.position.y = -0.12; el.add(ls); }
    const hand = buildHand(side, skinMat, cfg.kit === 'gk'); hand.position.y = -0.255; el.add(hand);
    return { sh, el, hand };
  };
  const leg = (side) => {
    const hip = new THREE.Group(); hip.position.set(side * 0.1, -0.06, 0); pelvis.add(hip);
    const tube = mesh(new THREE.CylinderGeometry(0.136, 0.142, 0.22, 30, 1, true), shortsMat, cfg.shorts); tube.position.y = -0.07; hip.add(tube);
    hip.add(taperedLimb(0.118, 0.078, 0.44, skinMat, cfg.skin, 0.2));
    const kn = new THREE.Group(); kn.position.y = -0.44; hip.add(kn);
    kn.add(taperedLimb(0.084, 0.052, 0.41, skinMat, cfg.skin, 0.38));
    const sock = mesh(new THREE.CylinderGeometry(0.098, 0.062, 0.32, 28, 1, true), sockMat, cfg.socks); sock.position.y = -0.24; kn.add(sock);
    const an = new THREE.Group(); an.position.y = -0.41; kn.add(an);
    an.add(buildBoot(cfg.boot ?? 0x111111, cfg.bootAccent ?? 0x74b9e8));
    return { hip, kn, an };
  };
  const L = { arm: arm(1), leg: leg(1) }, R = { arm: arm(-1), leg: leg(-1) };
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const P = { root, body, pelvis, spine, neck, head, face, L, R, cfg, expression: null };
  P.setExpression = (ex) => {
    if (P.expression === ex.mouth + ex.brow + ex.lid) return;
    for (const [k, m] of Object.entries(face.mouths)) m.visible = k === ex.mouth;
    for (const b of face.brows) {
      const sd = b.userData.side;
      b.rotation.z = sd * (ex.brow === 'angry' ? -0.38 : ex.brow === 'up' ? 0.22 : 0.05);
      b.position.y = face.eyes[0].children[0].geometry.parameters.radius * (ex.brow === 'angry' ? 1.25 : ex.brow === 'up' ? 1.75 : 1.5);
    }
    P.lidOpen = ex.lid ?? -0.55;
    P.expression = ex.mouth + ex.brow + ex.lid;
  };
  P.setExpression({ mouth: 'smile', brow: 'neutral', lid: -0.55 });
  return P;
}

// ---------------- poses ----------------
export const ZERO = {
  py: 0, px: 0, pz: 0, prx: 0, pry: 0, prz: 0, sx: 0, sy: 0, sz: 0, nx: 0, ny: 0, nz: 0,
  lh: [0, 0.04], lk: 0.05, la: 0, rh: [0, 0.04], rk: 0.05, ra: 0,
  ls: [0, 0.12], le: -0.15, rs: [0, 0.12], re: -0.15, fist: 0.3,
};

export function mix(a, b, t) {
  const o = {};
  for (const k in ZERO) {
    const A = a[k] ?? ZERO[k], B = b[k] ?? ZERO[k];
    o[k] = Array.isArray(A) ? [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t] : A + (B - A) * t;
  }
  return o;
}

export function applyPose(P, q, blink = 0) {
  q = mix(ZERO, q, 1);
  P.pelvis.position.set(q.px, 1.0 + q.py, q.pz);
  P.pelvis.rotation.set(q.prx, q.pry, q.prz);
  P.spine.rotation.set(q.sx, q.sy, q.sz);
  P.neck.rotation.set(q.nx, q.ny, q.nz);
  const legs = [[P.L.leg, q.lh, q.lk, q.la, 1], [P.R.leg, q.rh, q.rk, q.ra, -1]];
  for (const [l, h, k, a, sd] of legs) { l.hip.rotation.set(h[0], 0, sd * h[1]); l.kn.rotation.x = k; l.an.rotation.x = a; }
  const arms = [[P.L.arm, q.ls, q.le, 1], [P.R.arm, q.rs, q.re, -1]];
  for (const [ar, s, e, sd] of arms) {
    ar.sh.rotation.set(s[0], 0, sd * s[1]); ar.el.rotation.x = e;
    for (const [f, j] of ar.hand.userData.fingers) { f.rotation.x = -q.fist * 1.4; j.rotation.x = -q.fist * 1.6; }
  }
  const lid = P.lidOpen + (blink) * 1.2;
  for (const l of P.face.lids) l.rotation.x = Math.min(0.75, lid);
}

export function runPose(ph, I = 1, lean = 0.2) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return {
    py: -0.03 - 0.035 * Math.abs(c) * I + 0.02,
    prx: 0.05 * I, pry: 0.12 * s * I,
    sx: lean * I, sy: -0.2 * s * I, nx: -lean * 0.6 * I,
    lh: [-0.8 * s * I, 0.04], rh: [0.8 * s * I, 0.04],
    lk: 0.25 + 1.25 * Math.max(0, c) * I, rk: 0.25 + 1.25 * Math.max(0, -c) * I,
    la: -0.15 + 0.3 * s * I, ra: -0.15 - 0.3 * s * I,
    ls: [0.7 * s * I, 0.2], rs: [-0.7 * s * I, 0.2],
    le: -1.35, re: -1.35, fist: 0.75,
  };
}
