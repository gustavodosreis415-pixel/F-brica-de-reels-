// Escenas 3D del reel "Australia: 10 datos" (three.js toon con contorno).
import { THREE, W, H, toon, add, V, clamp, lerp, sstep, ease, easeOut, rng, sky, lights, canvasTex } from './base.js';
import { person, mkPose, applyPose, basic, rbox, roundCar } from './modelos.js';
import { palm, building, PAL } from './mundo.js';
import { lerpCam } from './mapa.js';

const GEO = await fetch('/datos/geo.json').then(r => r.json());
const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);
const eback = x => { x = clamp(x, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function look(cam, p, t) { cam.position.copy(p); cam.up.set(0, 1, 0); cam.lookAt(t); }
function ground(scene, w, d, seg, color, fn = () => 0, pos = [0, 0, 0], colorFn = null) {
  const g = new THREE.PlaneGeometry(w, d, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; const cols = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + pos[0], z = p.getZ(i) + pos[2]; p.setY(i, fn(x, z)); if (colorFn) { const c = colorFn(x, z); cols.push(c.r, c.g, c.b); } }
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals(); const m = toon(colorFn ? 0xffffff : color, { noLine: true }); if (colorFn) m.vertexColors = true;
  const mesh = new THREE.Mesh(g, m); mesh.position.set(...pos); mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
const tex = (w, h, f) => canvasTex(w, h, f);
function spriteM(map, o = {}) { const m = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: o.opacity ?? 1, color: new THREE.Color(o.color ?? 0xffffff), blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: o.fog ?? true }); m.userData.outlineParameters = { visible: false }; return m; }
const SOFT = tex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
const SUN_TEX = tex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,252,235,1)'); gr.addColorStop(0.16, 'rgba(255,236,170,0.95)'); gr.addColorStop(0.45, 'rgba(255,196,110,0.3)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
function sunSprite(parent, s, pos) { const sp = new THREE.Sprite(spriteM(SUN_TEX, { add: true, fog: false })); sp.scale.setScalar(s); sp.position.set(...pos); parent.add(sp); return sp; }
function dust(parent, n, R, box, color = 0xe0a070, size = 4) {
  const parts = Array.from({ length: n }, () => { const sp = new THREE.Sprite(spriteM(SOFT, { color, opacity: 0.3 })); parent.add(sp); return { sp, p: V(box[0] + R() * (box[1] - box[0]), box[2] + R() * (box[3] - box[2]), box[4] + R() * (box[5] - box[4])), ph: R() * 6, s: size * (0.5 + R()) }; });
  return (t, a = 1) => parts.forEach(m => { m.sp.position.set(m.p.x + Math.sin(t * 0.3 + m.ph) * 3 + t * 1.5, m.p.y + Math.sin(t * 0.4 + m.ph) * 0.5, m.p.z + Math.cos(t * 0.25 + m.ph) * 2); m.sp.scale.setScalar(m.s); m.sp.material.opacity = 0.22 * a * (0.6 + 0.4 * Math.sin(t + m.ph)); });
}
function stars(scene, n, R, r = 1500) {
  const p = []; for (let i = 0; i < n; i++) { const v = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(r); p.push(v.x, v.y, v.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false }); m.userData.outlineParameters = { visible: false };
  scene.add(new THREE.Points(g, m));
}

// ---------------- piezas ----------------
const SPIN_C = [0xb8a24a, 0xa89440, 0xc9b45a, 0x8f8a3a].map(c => toon(c, { noLine: true }));
function spinifex(parent, x, z, s, R) { const m = SPIN_C[Math.floor(R() * SPIN_C.length)]; const g = add(parent, new THREE.IcosahedronGeometry(0.7 * s, 0), m, [x, 0.25 * s, z], [R(), R(), R()], [1.4, 0.6, 1.4]); g.castShadow = false; return g; }
const DOAK = toon(0x55603a), DTRUNK = toon(0x4a3426);
function desertOak(parent, x, z, s, R) {
  const h = (3 + R() * 2) * s; add(parent, new THREE.CylinderGeometry(0.12 * s, 0.2 * s, h, 6), DTRUNK, [x, h / 2, z]);
  for (let k = 0; k < 3; k++) add(parent, new THREE.IcosahedronGeometry((0.9 + R() * 0.6) * s, 0), DOAK, [x + (R() - 0.5) * 1.2 * s, h + (R() - 0.2) * 0.8 * s, z + (R() - 0.5) * 1.2 * s], [R(), R(), R()], [0.9, 1.4, 0.9]);
}
function kangaroo() {
  const g = new THREE.Group(), fur = toon(0xb8774a), light = toon(0xe1b58a), dark = toon(0x2a1a12);
  const body = new THREE.Group(); g.add(body);
  add(body, new THREE.SphereGeometry(0.5, 18, 14), fur, [0, 1.0, 0], [0, 0, 0.5], [1.25, 0.8, 0.7]);
  add(body, new THREE.SphereGeometry(0.33, 14, 10), light, [0.22, 1.05, 0], [0, 0, 0.6], [1.0, 0.75, 0.62]);
  add(body, new THREE.SphereGeometry(0.3, 14, 10), fur, [0.45, 1.45, 0], [0, 0, 0.9], [1.0, 0.75, 0.75]);
  const head = new THREE.Group(); head.position.set(0.62, 1.78, 0); body.add(head);
  add(head, new THREE.SphereGeometry(0.2, 14, 10), fur, [0, 0, 0], [0, 0, 0], [1.25, 0.9, 0.85]);
  add(head, new THREE.SphereGeometry(0.11, 12, 8), fur, [0.22, -0.05, 0], [0, 0, 0], [1.2, 0.8, 0.8]);
  add(head, new THREE.SphereGeometry(0.04, 8, 6), dark, [0.34, -0.03, 0]);
  for (const sg of [-1, 1]) { add(head, new THREE.ConeGeometry(0.07, 0.3, 8), fur, [-0.08, 0.25, sg * 0.09], [sg * 0.25, 0, 0.25]); add(head, new THREE.SphereGeometry(0.035, 8, 6), dark, [0.12, 0.05, sg * 0.12]); }
  for (const sg of [-1, 1]) add(body, new THREE.CapsuleGeometry(0.05, 0.25, 4, 8), fur, [0.62, 1.2, sg * 0.13], [0, 0, 0.6]);
  const legs = [];
  for (const sg of [-1, 1]) { const l = new THREE.Group(); l.position.set(-0.15, 0.85, sg * 0.22); body.add(l); add(l, new THREE.CapsuleGeometry(0.19, 0.35, 4, 10), fur, [0.05, -0.2, 0], [0, 0, -0.9]); add(l, new THREE.CapsuleGeometry(0.07, 0.4, 4, 8), fur, [0.1, -0.55, 0], [0, 0, 0.5]); add(l, new THREE.CapsuleGeometry(0.06, 0.45, 4, 8), dark, [0.25, -0.78, 0], [0, 0, Math.PI / 2]); legs.push(l); }
  const tail = new THREE.Group(); tail.position.set(-0.5, 0.85, 0); body.add(tail);
  add(tail, new THREE.ConeGeometry(0.16, 1.4, 10), fur, [-0.6, -0.3, 0], [0, 0, 1.15]);
  return { g, body, legs, tail, hop(t, f = 2.2) { const ph = (t * f) % 1, up = Math.sin(Math.PI * ph); body.position.y = up * 0.9; body.rotation.z = -0.15 + Math.cos(ph * Math.PI * 2) * 0.12; legs.forEach(l => l.rotation.z = up > 0.2 ? 0.7 * up : -0.2); tail.rotation.z = 0.15 * Math.sin(ph * Math.PI * 2); } };
}
function figure(o) { return person({ stand: true, legs: o.pants, sleeve: o.sleeve ?? 'short', hairStyle: o.hairStyle ?? 'short', hair: o.hair ?? 0x2a1a10, skin: o.skin ?? 0xd8a07a, shirt: o.shirt, shoe: o.shoe ?? 0x1e1e1e, cap: o.cap, glasses: o.glasses, bareLegs: o.bareLegs }); }
function legsP(p, hip, knee, sw = 0) { const [a, b] = p.root.userData.hips, [ka, kb] = p.root.userData.knees; a.rotation.z = hip + sw; b.rotation.z = hip - sw; ka.rotation.z = knee - Math.max(0, -sw) * 0.6; kb.rotation.z = knee - Math.max(0, sw) * 0.6; }
function walk(p, ph, amt = 1) { const s = Math.sin(ph) * amt; applyPose(p, mkPose({ lsz: -s * 0.5 + 0.05, rsz: s * 0.5 + 0.05, lez: 0.25, rez: 0.25 })); legsP(p, 0, -0.15 * amt, s * 0.55); }

// Uluru: 3,6 km x 1,9 km x 348 m (1 unidad = 10 m), paredes empinadas y surcos verticales
function uluru(col = 0xc1532a) {
  const g = new THREE.SphereGeometry(1, 160, 60); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x);
    const groove = 1 + 0.025 * Math.sin(a * 46) + 0.018 * Math.sin(a * 17 + 1) + 0.03 * Math.sin(a * 5 + 2);
    const yy = y > 0 ? Math.pow(y, 0.32) * (1 - 0.06 * Math.pow(Math.abs(x), 3)) : y * 0.1;
    const r = Math.pow(Math.max(0, 1 - y * y), 0.5);
    const top = 1 + 0.04 * Math.sin(x * 9) * Math.cos(z * 7);
    p.setXYZ(i, x * 180 * groove * (0.75 + 0.25 * r), Math.max(-1, yy * 34.8 * top), z * 92 * groove * (0.75 + 0.25 * r) + x * x * 10);
  }
  g.computeVertexNormals();
  const stripes = tex(512, 512, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(120,40,10,${0.05 + Math.random() * 0.12})`; c.fillRect(Math.random() * w, 0, 2 + Math.random() * 6, h); } for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(90,30,10,0.12)'; c.fillRect(0, Math.random() * h, w, 2); } });
  const m = toon(col, { map: stripes }); m.userData.outlineParameters = { thickness: 0.003, color: [0, 0, 0], alpha: 1 };
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
// Torre Eiffel (330 m; 1 unidad = 10 m): cuerpo de sección cuadrada con celosía, 3 plataformas y aguja
function eiffel() {
  const g = new THREE.Group();
  const lat = tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#5b4632'; c.lineWidth = 9; c.strokeRect(0, 0, w, h); c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  lat.wrapS = lat.wrapT = THREE.RepeatWrapping; lat.repeat.set(4, 22);
  const lm = new THREE.MeshToonMaterial({ color: 0x8a6a4a, map: lat, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }); lm.userData.outlineParameters = { visible: false };
  const prof = [[8.8, 0], [7.0, 2.5], [5.6, 4.6], [4.3, 5.7], [3.6, 7.5], [2.9, 10.2], [2.2, 11.5], [1.5, 15], [0.95, 20], [0.6, 25], [0.42, 27.6], [0.25, 30], [0.05, 33]].map(([r, y]) => new THREE.Vector2(r, y));
  const lathe = new THREE.LatheGeometry(prof, 4); const body = new THREE.Mesh(lathe, lm); body.rotation.y = Math.PI / 4; g.add(body);
  const dm = toon(0x6e543a);
  // 4 patas macizas en la base y arco
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, 1.4), dm); leg.position.set(sx * 4.6, 2.8, sz * 4.6); leg.rotation.set(-sz * 0.32, 0, sx * 0.32); g.add(leg); }
  for (const [y, s] of [[5.7, 9.6], [11.5, 5.4], [27.6, 1.4]]) add(g, new THREE.BoxGeometry(s, 0.45, s), dm, [0, y, 0]);
  add(g, new THREE.CylinderGeometry(0.06, 0.12, 3, 6), dm, [0, 32, 0]);
  return g;
}
// Opera House: conchas blancas sobre plataforma; Harbour Bridge: arco de acero
function opera() {
  const g = new THREE.Group(); const wm = toon(0xf6f2e8, { side: THREE.DoubleSide }), base = toon(0xc9a88a);
  add(g, new THREE.BoxGeometry(18, 1.6, 10), base, [0, 0.8, 0]); add(g, new THREE.BoxGeometry(12, 1.2, 8), base, [-12, 0.6, 0]);
  // vela: casquete de esfera recortado en triángulo curvo, apoyado y apuntando hacia arriba
  const sail = (x, z, s, ry) => { const geo = new THREE.SphereGeometry(s, 24, 16, -0.5, 1.0, 0, Math.PI / 2); const m = new THREE.Mesh(geo, wm); m.position.set(x, 1.6, z); m.rotation.set(0, ry, 0); m.scale.set(1, 1.35, 0.9); m.castShadow = true; g.add(m); return m; };
  for (const z of [-2.2, 2.2]) { [[-5.5, 4.2], [-2.0, 5.0], [1.6, 4.4], [4.8, 3.3]].forEach(([x, s]) => { sail(x, z, s, Math.PI / 2); sail(x - s * 0.25, z, s * 0.82, -Math.PI / 2); }); }
  sail(7.4, 0, 2.2, Math.PI / 2);
  return g;
}
function harbourBridge() {
  const g = new THREE.Group(); const st = toon(0x7d868e), dk = toon(0x5f676e), py = toon(0xcdb595);
  const L = 50, Hh = 7.5; const arch = (k) => V(-L / 2 + k * L, Math.sin(Math.PI * k) * Hh + 6, 0);
  for (const zz of [-1.8, 1.8]) { for (const off of [0, 2.2]) { const pts = []; for (let i = 0; i <= 40; i++) { const p = arch(i / 40); p.y -= off * Math.sin(Math.PI * i / 40) ** 0.6; p.z = zz; pts.push(p); } add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.32, 6), st); }
    for (let i = 1; i < 20; i++) { const k = i / 20, p = arch(k); add(g, new THREE.BoxGeometry(0.2, Math.max(0.2, p.y - 6), 0.2), dk, [p.x, 6 + (p.y - 6) / 2, zz]); } }
  add(g, new THREE.BoxGeometry(L + 30, 0.8, 4.6), dk, [0, 6, 0]);
  for (const x of [-L / 2 - 2, L / 2 + 2]) for (const zz of [-2.4, 2.4]) add(g, new THREE.BoxGeometry(3.5, 16, 2.6), py, [x, 8, zz]);
  return g;
}
// sombrero de coral, ramas y abanicos
const CORAL = [0xff6f61, 0xffb347, 0xb565d8, 0xff8fb1, 0x3ec7c0, 0xf2e35a, 0xe04f7a].map(c => toon(c));
function coral(parent, x, z, R) {
  const k = Math.floor(R() * 4), m = CORAL[Math.floor(R() * CORAL.length)], s = 0.7 + R() * 0.9;
  if (k === 0) { add(parent, new THREE.SphereGeometry(1.1 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, [x, 0, z], [0, 0, 0], [1, 0.7, 1]); }
  else if (k === 1) { for (let i = 0; i < 6; i++) { const a = R() * 6, l = (1.2 + R() * 1.4) * s; add(parent, new THREE.CylinderGeometry(0.1 * s, 0.16 * s, l, 6), m, [x + Math.cos(a) * 0.3 * s, l / 2, z + Math.sin(a) * 0.3 * s], [Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5]); add(parent, new THREE.SphereGeometry(0.17 * s, 8, 6), m, [x + Math.cos(a) * (0.3 + l * 0.48) * s, l * 0.88, z + Math.sin(a) * (0.3 + l * 0.48) * s]); } }
  else if (k === 2) { add(parent, new THREE.CircleGeometry(1.3 * s, 18), toon(CORAL[Math.floor(R() * CORAL.length)].color.getHex(), { side: THREE.DoubleSide }), [x, 1.3 * s, z], [0, R() * 3, 0]); add(parent, new THREE.CylinderGeometry(0.06, 0.08, 0.6, 6), m, [x, 0.3, z]); }
  else { add(parent, new THREE.CylinderGeometry(1.4 * s, 0.4 * s, 0.4 * s, 18), m, [x, 0.6 * s, z]); add(parent, new THREE.CylinderGeometry(0.35 * s, 0.45 * s, 0.6 * s, 10), m, [x, 0.2 * s, z]); }
}
function fish(col) { const g = new THREE.Group(); const m = toon(col); add(g, new THREE.SphereGeometry(0.35, 12, 8), m, [0, 0, 0], [0, 0, 0], [1.4, 0.8, 0.45]); add(g, new THREE.ConeGeometry(0.25, 0.4, 4), m, [-0.6, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.3]); add(g, new THREE.SphereGeometry(0.06, 8, 6), toon(0x111111), [0.32, 0.08, 0.12]); return g; }

// ---------------- globo ----------------
const LOADER = new THREE.TextureLoader();
const ldt = (f, color) => { const t = LOADER.load('/datos/' + f); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
function makeGlobe() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050b18); stars(scene, 1400, rng(7));
  const U = { uMap: { value: ldt('estilo_mundo.png', false) }, uLand: { value: ldt('tierra_mundo.png') }, uAus: { value: ldt('aus_mundo.png') }, uReef: { value: ldt('reef_mundo.png') },
    uLift: { value: 0 }, uGlow: { value: 0 }, uReefOn: { value: 0 }, uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `uniform sampler2D uLand, uAus; uniform float uLift; varying vec2 vUv; varying vec3 vN, vW;
      void main(){ vUv = uv; float l = texture2D(uLand, uv).r, a = texture2D(uAus, uv).r; vec3 p = position + normal * (l * 0.12 + a * uLift);
        vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uMap, uAus, uReef; uniform float uGlow, uReefOn, uTime; varying vec2 vUv; varying vec3 vN, vW;
      void main(){ vec3 c = texture2D(uMap, vUv).rgb; float a = texture2D(uAus, vUv).r; float r = texture2D(uReef, vUv).r;
        vec3 nn = normalize(cross(dFdx(vW), dFdy(vW))); float d = dot(nn, normalize(vec3(-0.4, 0.5, 0.8)));
        float lam = d > 0.45 ? 1.0 : (d > 0.0 ? 0.8 : 0.55);
        c = mix(c, vec3(1.0, 0.62, 0.25), a * uGlow * 0.55) * lam; c += vec3(1.0, 0.7, 0.3) * a * uGlow * 0.18 * (0.5 + 0.5 * sin(uTime * 5.0));
        c = mix(c, vec3(0.3, 1.0, 0.9), r * uReefOn); c += vec3(0.2, 0.8, 0.7) * r * uReefOn * 0.5 * (0.5 + 0.5 * sin(uTime * 6.0));
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 3.0); c += vec3(0.35, 0.6, 1.0) * rim * 0.5;
        gl_FragColor = vec4(c, 1.0); }` });
  mat.extensions = { derivatives: true }; mat.userData.outlineParameters = { visible: false };
  const globe = new THREE.Mesh(new THREE.SphereGeometry(10, 640, 320), mat); scene.add(globe);
  const sil = new THREE.Mesh(new THREE.SphereGeometry(10.08, 96, 48), basic(0x000000)); sil.material.side = THREE.BackSide; scene.add(sil);
  const atm = new THREE.Sprite(spriteM(SOFT, { color: 0x5aa0ff, add: true, opacity: 0.35, fog: false })); atm.scale.setScalar(29); scene.add(atm);
  // satélite
  const sat = new THREE.Group(); scene.add(sat); add(sat, rbox(0.5, 0.5, 0.7, 0.06), toon(0xd8c070), [0, 0, 0]);
  for (const sg of [-1, 1]) { add(sat, new THREE.BoxGeometry(0.05, 0.05, 0.6), toon(0x999999), [0, 0, sg * 0.6]); add(sat, new THREE.BoxGeometry(0.9, 0.04, 1.2), toon(0x2a4f9a), [0, 0, sg * 1.45]); }
  add(sat, new THREE.ConeGeometry(0.25, 0.3, 16), toon(0xeeeeee), [0.4, 0, 0], [0, 0, -Math.PI / 2]);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.3)); { const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(-10, 10, 20); scene.add(d); }
  // posición (lon, lat) -> vector en la esfera
  const LL = (lon, lat, r = 10) => { const phi = (lon + 180) / 360 * Math.PI * 2, th = (90 - lat) / 180 * Math.PI; return V(-Math.cos(phi) * Math.sin(th) * r, Math.cos(th) * r, Math.sin(phi) * Math.sin(th) * r); };
  // cámara mirando (lon, lat) a distancia d del centro, con desvío
  function cam(c, lon, lat, d, o = {}) { const p = LL(lon, lat, d); const tg = LL(o.tlon ?? lon, o.tlat ?? lat, o.tr ?? 0); c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(tg); }
  return { scene, U, globe, sat, LL, cam };
}

// ======================================================================
export function escenas(ctx, map) {
  const { camera, g, project, labelAt } = ctx;
  const M = map, MU = map.U; const P = (lon, lat, up = 0.03) => M.world(lon, lat, up);
  const camAt = (a, b, w) => M.setCam(camera, lerpCam(a, b, w));
  const S = [];
  const GL = makeGlobe();
  function polyline(sp, color, width, dash) {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
    for (const [c, w] of [['#000', width + 8], [color, width]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); sp.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    g.restore();
  }

  // ---- columnas de población (ciudades reales, millones de hab. aprox.)
  const CITIES = [['SÍDNEY', 151.21, -33.87, 5.3], ['MELBOURNE', 144.96, -37.81, 5.2], ['BRISBANE', 153.03, -27.47, 2.6], ['PERTH', 115.86, -31.95, 2.2], ['ADELAIDA', 138.6, -34.93, 1.4],
    ['', 153.43, -28.0, 0.7], ['', 151.78, -32.93, 0.5], ['CANBERRA', 149.13, -35.28, 0.46], ['', 153.07, -26.65, 0.35], ['', 150.89, -34.42, 0.3], ['', 144.36, -38.15, 0.3], ['', 147.33, -42.88, 0.25],
    ['', 146.82, -19.26, 0.18], ['', 145.77, -16.92, 0.15], ['DARWIN', 130.84, -12.46, 0.15], ['', 151.95, -27.56, 0.14], ['', 143.85, -37.56, 0.11], ['', 144.28, -36.76, 0.1], ['', 146.92, -36.08, 0.1],
    ['', 147.14, -41.43, 0.09], ['', 149.19, -21.14, 0.08], ['', 150.51, -23.38, 0.08], ['', 115.64, -33.33, 0.08], ['', 152.35, -24.87, 0.07], ['', 153.11, -30.3, 0.07], ['', 152.91, -31.43, 0.05],
    ['', 147.37, -35.12, 0.06], ['', 148.6, -32.25, 0.04], ['', 150.93, -31.09, 0.04], ['', 149.1, -33.28, 0.04], ['', 151.25, -23.85, 0.03], ['', 152.84, -25.29, 0.05], ['', 115.72, -32.53, 0.1],
    ['', 117.88, -35.02, 0.035], ['', 114.61, -28.77, 0.04], ['', 142.16, -34.2, 0.035], ['', 121.47, -30.75, 0.03], ['', 133.88, -23.7, 0.026], ['', 139.49, -20.73, 0.018], ['', 122.24, -17.96, 0.014],
    ['', 118.6, -20.31, 0.015], ['', 116.85, -20.74, 0.016], ['', 121.89, -33.86, 0.014], ['', 137.77, -32.49, 0.014], ['', 132.26, -14.46, 0.006], ['', 134.19, -19.65, 0.003]];
  const colG = new THREE.Group(); M.scene.add(colG);
  const colMat = toon(0xffd60a, { emissive: 0x6a4a00 });
  const cols = CITIES.map(([n, lo, la, p]) => { const h = 0.25 + Math.sqrt(p) * 1.6; const m = add(colG, new THREE.CylinderGeometry(0.16, 0.16, 1, 14), colMat); m.userData = { lo, la, h, n }; return m; });
  const glowS = CITIES.map(() => { const s = new THREE.Sprite(spriteM(SOFT, { color: 0xffd060, add: true, opacity: 0.8, fog: false })); M.scene.add(s); return s; });
  function setCols(t, t0, on = 1) {
    colG.visible = on > 0; cols.forEach((m, i) => { const { lo, la, h } = m.userData; const k = eback((t - t0 - (i % 12) * 0.05) / 0.5) * on; const hh = Math.max(0.001, h * k); m.scale.set(1, hh, 1); m.position.copy(P(lo, la, 0)); m.position.y += hh / 2; m.visible = k > 0.01;
      const s = glowS[i]; s.visible = k > 0.01; s.position.copy(P(lo, la, 0.1)); s.scale.setScalar((0.8 + Math.sqrt(CITIES[i][3])) * 1.4 * clamp(k, 0, 1)); });
  }
  const mapBase = (t) => { M.reset(t); setCols(t, 0, 0); starG.visible = false; };
  // estrella de la capital
  const starG = new THREE.Group(); M.scene.add(starG);
  { const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.17 : 0.42; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ExtrudeGeometry(st, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); sg.translate(0, 0, -0.06); starG.userData.star = add(starG, sg, toon(0xffd60a), [0, 0.9, 0]); add(starG, new THREE.CylinderGeometry(0.04, 0.015, 0.8, 8), toon(0x7a1414), [0, 0.4, 0]); }

  // ================= 1. Globo: un país, un continente (0 – 4.2)
  const G0 = { lon: 105, lat: -5, d: 34 }, G1 = { lon: 134, lat: -26, d: 27 };
  S.push({ t0: 0, noPunch: true,
    render(t, lt) {
      const k = ease(lt / 3.6); GL.U.uTime.value = t; GL.U.uReefOn.value = 0;
      GL.cam(camera, lerp(G0.lon, G1.lon, k), lerp(G0.lat, G1.lat, k), lerp(G0.d, G1.d, k), { tlon: lerp(G0.lon, G1.lon, k), tlat: lerp(G0.lat, G1.lat, k) - 4, tr: 4 });
      GL.U.uLift.value = 0.12 + 0.28 * eback((t - 1.6) / 0.7); GL.U.uGlow.value = 0.6 + 0.4 * sstep(1.6, 2.2, t); GL.sat.visible = false; return GL.scene;
    },
    overlay(t) { labelAt('AUSTRALIA', GL.LL(134, -25, 11.2), 0, -170, fadeIn(t, 2.2), { size: 46, color: '#FFD60A' }); },
  });
  // ================= 2. Mapa: 7.688.000 km² (4.2 – 8.2)
  S.push({ t0: 4.2,
    render(t, lt) { mapBase(t); camAt({ lon: 134, lat: -21, dist: 84, pitch: 1.4, yaw: 0 }, { lon: 134, lat: -21, dist: 74, pitch: 1.25, yaw: 0.12 }, ease(lt / 2)); MU.uAusLift.value = 0.8 * eback((t - 4.4) / 0.6); MU.uDim.value = 1; return M.scene; },
    overlay(t) { labelAt('AUSTRALIA', P(134, -24, 1), 0, -40, fadeIn(t, 4.6) * 0.9, { size: 44 }); },
  });
  S.push({ t0: 6.16,
    render(t, lt) { mapBase(t); camAt({ lon: 136, lat: -24, dist: 74, pitch: 0.95, yaw: -0.35 }, { lon: 134, lat: -23, dist: 66, pitch: 0.8, yaw: 0.1 }, ease(lt / 2)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; return M.scene; },
  });
  // ================= 3. Ranking: el 6.º país más grande (8.2 – 10.72)
  const RK = new THREE.Scene(); RK.background = new THREE.Color(0x0e2440);
  { ground(RK, 300, 300, 2, 0x163a63); lights(RK, { ext: 30, pos: [10, 30, 20] }); }
  const RANK = [['RUSIA', 17.1, 0x7aa7d9], ['CANADÁ', 9.98, 0x7aa7d9], ['EE. UU.', 9.83, 0x7aa7d9], ['CHINA', 9.6, 0x7aa7d9], ['BRASIL', 8.52, 0x7aa7d9], ['AUSTRALIA', 7.69, 0xf2a03d]];
  const bars = RANK.map(([n, a, c], i) => { const b = add(RK, rbox(2.4, 1, 2.4, 0.2), toon(c), [i * 3.4 - 8.5, 0.5, 0]); return b; });
  S.push({ t0: 8.2,
    render(t, lt) {
      bars.forEach((b, i) => { const h = RANK[i][1] * 0.6 * eback((lt - i * 0.12) / 0.5); b.scale.y = Math.max(0.01, h); b.position.y = Math.max(0.01, h) / 2; });
      bars[5].material.emissive = new THREE.Color(0x553300).multiplyScalar(0.5 + 0.5 * Math.sin(t * 8));
      look(camera, V(lerp(0, 3, ease(lt / 2.5)), lerp(4, 4, ease(lt / 2.5)), lerp(46, 34, ease(lt / 2.5))), V(lerp(0, 3, ease(lt / 2.5)), lerp(10, 8, ease(lt / 2.5)), 0)); return RK;
    },
    overlay(t, lt) { bars.forEach((b, i) => { const [x, y] = project(V(b.position.x, b.scale.y + 0.4, 0)); ctx.label(RANK[i][0], x, y - 34, undefined, undefined, fadeIn(lt, 0.2 + i * 0.12), { size: i === 5 ? 34 : 26, color: i === 5 ? '#FFD60A' : '#fff' }); const [x2, y2] = project(V(b.position.x, 0.3, 1.3)); ctx.label(`${i + 1}.º`, x2, y2 + 10, undefined, undefined, fadeIn(lt, 0.2 + i * 0.12), { size: 30 }); }); },
  });
  // ================= 4. Casi como EE. UU. continental (10.72 – 13.58)
  const CMP = new THREE.Scene(); CMP.background = new THREE.Color(0x0b1d33);
  { const gr = tex(512, 512, (c, w, h) => { c.fillStyle = '#2f6fb8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 3; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * w / 8, 0); c.lineTo(i * w / 8, h); c.moveTo(0, i * h / 8); c.lineTo(w, i * h / 8); c.stroke(); } }); gr.wrapS = gr.wrapT = THREE.RepeatWrapping; gr.repeat.set(12, 12);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), toon(0xffffff, { map: gr, noLine: true })); fl.rotation.x = -Math.PI / 2; CMP.add(fl); lights(CMP, { ext: 40, pos: [-10, 40, 20] }); }
  function shapeOf(rings, lonc, latc, k = 0.5) {
    const cl = Math.cos(latc * Math.PI / 180); return rings.map(r => { const s = new THREE.Shape(); r.forEach(([lo, la], i) => { const x = (lo - lonc) * cl * k, y = (la - latc) * k; i ? s.lineTo(x, y) : s.moveTo(x, y); }); return s; });
  }
  const usa = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(GEO.USA, -98.5, 39), { depth: 0.6, bevelEnabled: false }), toon(0x8fd18a)); usa.rotation.x = -Math.PI / 2; CMP.add(usa);
  const ausM = toon(0xf2a03d, { transparent: true, opacity: 0.82 }); ausM.depthWrite = true;
  const aus = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(GEO.AUS, 134, -25.5), { depth: 0.6, bevelEnabled: false }), ausM); aus.rotation.x = -Math.PI / 2; CMP.add(aus);
  usa.castShadow = aus.castShadow = true;
  S.push({ t0: 10.72,
    render(t, lt) { const k = ease((lt - 0.2) / 1.3); aus.position.set(lerp(34, 0, k), 0.65 + Math.sin(Math.PI * k) * 4, lerp(-6, 0, k)); aus.rotation.z = lerp(0.4, 0, k);
      look(camera, V(lerp(4, 0, ease(lt / 2.8)), lerp(52, 46, ease(lt / 2.8)), lerp(26, 20, ease(lt / 2.8))), V(lerp(4, 0, ease(lt / 2)), 0, 2)); return CMP; },
    overlay(t, lt) { labelAt('EE. UU. CONTINENTAL', V(-2, 0.7, -6), 0, -330, fadeIn(lt, 0.1), { size: 34, color: '#b8f5a8' }); labelAt('AUSTRALIA', aus.position.clone().add(V(0, 0.8, 4)), 0, 330, fadeIn(lt, 0.3), { size: 40, color: '#FFD60A' }); },
  });
  // ================= 5. Pero en todo ese territorio (13.58 – 16.38)
  S.push({ t0: 13.58,
    render(t, lt) { mapBase(t); camAt({ lon: 128, lat: -24, dist: 24, pitch: 0.62, yaw: 0.6 }, { lon: 134, lat: -25, dist: 20, pitch: 0.55, yaw: 0.15 }, ease(lt / 2.8)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; return M.scene; },
  });
  // ================= 6. 27 millones (16.38 – 18.9)
  S.push({ t0: 16.38,
    render(t, lt) { mapBase(t); camAt({ lon: 136, lat: -30, dist: 50, pitch: 1.0, yaw: -0.2 }, { lon: 138, lat: -30, dist: 44, pitch: 0.9, yaw: 0.05 }, ease(lt / 2.5)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; setCols(t, 16.6); return M.scene; },
  });
  // ================= 7. ¿Dónde están? (18.9 – 19.98): el interior vacío
  S.push({ t0: 18.9,
    render(t, lt) { mapBase(t); camAt({ lon: 132, lat: -24, dist: 9, pitch: 0.42, yaw: -0.4 }, { lon: 133, lat: -24.5, dist: 9, pitch: 0.42, yaw: 0.5 }, ease(lt / 1.08)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; setCols(t, 0); return M.scene; },
  });
  // ================= 8. Pegadas a la costa (19.98 – 21.58)
  S.push({ t0: 19.98,
    render(t, lt) { mapBase(t); camAt({ lon: 141, lat: -29, dist: 52, pitch: 1.0, yaw: 0.25 }, { lon: 142, lat: -30, dist: 46, pitch: 0.9, yaw: 0.4 }, ease(lt / 1.6)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; MU.uEmpty.value = fadeIn(t, 20.2, 0.6); setCols(t, 0);
      cols.forEach((m, i) => { const s = 1 + 0.25 * Math.max(0, Math.sin((t - 20) * 6 - i * 0.4)); m.scale.x = m.scale.z = s; }); return M.scene; },
    overlay(t) { for (const [n, lo, la, p] of CITIES.slice(0, 5)) labelAt(n, P(lo, la, 0.4 + Math.sqrt(p) * 1.6), n === 'PERTH' ? -40 : 60, -90, fadeIn(t, 20.1 + CITIES.findIndex(c => c[0] === n) * 0.12), { size: 28 }); },
  });
  // ================= 9. Casi todos viven cerca del mar (21.58 – 23.5): playa y ciudad
  const BE = new THREE.Scene(); BE.background = new THREE.Color(0x8fd0f5); sky(BE, 0x2f8fe0, 0xcdeefb); BE.fog = new THREE.Fog(0xcdeefb, 90, 300);
  const beP = []; { const R = rng(11);
    ground(BE, 400, 400, 160, 0xffffff, (x, z) => (z < 6 ? 0.1 + Math.max(0, -z) * 0.02 : -0.3 - (z - 6) * 0.03) + 0.08 * Math.sin(x * 0.3), [0, 0, 0], (x, z) => new THREE.Color(z < -14 ? 0x9a9a92 : z < -10 ? 0xc8c2b4 : 0xf0dcae));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300, 120, 40), toon(0x1ea0c8, { noLine: true })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.05, 158); BE.add(sea); BE.userData.sea = sea;
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(600, 0.6), basic(0xffffff, { transparent: true, opacity: 0.85 })); f.rotation.x = -Math.PI / 2; f.position.set(0, 0.02, 9 + i * 3); BE.add(f); (BE.userData.foam ??= []).push(f); }
    for (let i = 0; i < 16; i++) building(BE, -70 + i * 9.5 + R() * 2, -28 - R() * 8, 7 + R() * 2, 7, 4 + Math.floor(R() * 12), PAL[i % PAL.length], 0);
    for (let i = 0; i < 12; i++) building(BE, -60 + i * 11 + R() * 3, -46 - R() * 8, 8, 8, 10 + Math.floor(R() * 16), PAL[(i + 3) % PAL.length], 0);
    for (let i = 0; i < 14; i++) palm(BE, -64 + i * 9.5 + R() * 2, -12 + R() * 1.5, 1.1);
    add(BE, new THREE.BoxGeometry(400, 0.3, 4), toon(0xb9b2a4), [0, 0.15, -16]);
    const SH = [0xf2c38e, 0xd8a07a, 0x8d5a3b, 0xe8b896, 0x6b4430];
    const TS = [0xe74c3c, 0x2e86de, 0xf6d77e, 0x27ae60, 0xffffff, 0x9b59b6, 0xff8a1a];
    for (let i = 0; i < 9; i++) { const p = figure({ shirt: TS[i % TS.length], pants: [0x2c3e50, 0x34495e, 0xd9c7a5, 0x1f3a5f][i % 4], skin: SH[i % SH.length], hairStyle: ['short', 'long', 'bun', 'cap'][i % 4], cap: 0xffffff, hair: [0x2a1a10, 0xc9a25a, 0x5a3a20][i % 3] }); p.root.scale.setScalar(1.7); BE.add(p.root); beP.push({ p, x0: -20 + i * 5 + R() * 3, z: -2 + R() * 9, dir: R() < 0.5 ? 1 : -1, ph: R() * 6 }); }
    for (let i = 0; i < 6; i++) { const c = [0xe74c3c, 0x2e86de, 0xf6d77e][i % 3]; add(BE, new THREE.ConeGeometry(2.2, 0.9, 12), toon(c), [-24 + i * 9, 3.4, 2 + (i % 2) * 3]); add(BE, new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), toon(0xdddddd), [-24 + i * 9, 1.6, 2 + (i % 2) * 3]); }
    lights(BE, { ext: 60, pos: [30, 50, 40], far: 200 }); }
  S.push({ t0: 21.58,
    render(t, lt) { const sea = BE.userData.sea.geometry.attributes.position; for (let i = 0; i < sea.count; i++) sea.setZ(i, 0.25 * Math.sin(sea.getX(i) * 0.15 + t * 2) + 0.2 * Math.sin(sea.getY(i) * 0.3 - t * 1.5)); sea.needsUpdate = true;
      BE.userData.foam.forEach((f, i) => { const u = ((t * 0.35 + i / 4) % 1); f.position.z = lerp(18, 7, u); f.material.opacity = 0.9 * Math.sin(Math.PI * u); });
      beP.forEach(o => { o.p.root.position.set(o.x0 + o.dir * lt * 2.4, 0.95, o.z); o.p.root.rotation.y = o.dir > 0 ? 0 : Math.PI; walk(o.p, t * 7 + o.ph); });
      look(camera, V(lerp(-12, 4, ease(lt / 1.92)), lerp(9, 11, ease(lt / 1.92)), 46), V(lerp(-8, 4, ease(lt / 1.92)), 6, -14)); return BE; },
  });
  // ================= 10. El centro es otra historia (23.5 – 26.16): vuelo de la costa al desierto
  const FL = new THREE.Scene(); FL.background = new THREE.Color(0xf0c89a); sky(FL, 0x4f9ee0, 0xf3d6b0, 1500); FL.fog = new THREE.Fog(0xf0c89a, 120, 420);
  { const R = rng(21); const c1 = new THREE.Color(0x5f9a45), c2 = new THREE.Color(0xc9a24a), c3 = new THREE.Color(0xb84a22);
    ground(FL, 300, 900, 220, 0xffffff, (x, z) => 1.2 * Math.sin(x * 0.05) * Math.cos(z * 0.03) + 0.5 * Math.sin(x * 0.13 + z * 0.07), [0, 0, -400], (x, z) => { const k = clamp((-z - 80) / 280, 0, 1); return k < 0.5 ? c1.clone().lerp(c2, k * 2) : c2.clone().lerp(c3, (k - 0.5) * 2); });
    for (let i = 0; i < 260; i++) { const z = -R() * 200, x = (R() - 0.5) * 200; if (Math.abs(x) < 8) continue; const tr = new THREE.Group(); FL.add(tr); add(tr, new THREE.CylinderGeometry(0.25, 0.4, 5, 6), DTRUNK, [x, 2.5, z]); add(tr, new THREE.IcosahedronGeometry(2.4 + R(), 0), toon(0x4f8a3a), [x, 6, z]); }
    for (let i = 0; i < 400; i++) { const z = -200 - R() * 500, x = (R() - 0.5) * 260; spinifex(FL, x, z, 1.6 + R() * 1.5, R); }
    // carretera de tierra roja
    const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 900), toon(0x9a4a2a, { noLine: true })); road.rotation.x = -Math.PI / 2; road.position.set(0, 1.25, -400); FL.add(road);
    lights(FL, { ext: 120, pos: [60, 80, 40], far: 400, target: [0, 0, -120] }); sunSprite(FL, 120, [0, 90, -800]); }
  S.push({ t0: 23.5,
    render(t, lt) { const k = ease(lt / 2.66); look(camera, V(Math.sin(lt * 0.6) * 3, lerp(14, 34, k), lerp(20, -300, k)), V(0, lerp(10, 6, k), lerp(-60, -420, k))); return FL; },
  });
  // ================= 11. 70 % árido o semiárido (26.16 – 30.28)
  S.push({ t0: 26.16,
    render(t, lt) { mapBase(t); camAt({ lon: 133, lat: -27, dist: 50, pitch: 1.25, yaw: 0 }, { lon: 133, lat: -27, dist: 44, pitch: 1.0, yaw: -0.25 }, ease(lt / 4.1)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; MU.uArid.value = sstep(26.35, 27.3, t); MU.uSemi.value = sstep(28.3, 29.0, t); return M.scene; },
    overlay(t) { labelAt('ÁRIDO', P(128, -26, 1), -80, 260, fadeIn(t, 27.4), { size: 36, color: '#ffd2b0' }); labelAt('SEMIÁRIDO', P(146, -30, 1), 30, 300, fadeIn(t, 28.9), { size: 36, color: '#FFE08a' }); },
  });
  // ================= 12. Tierra roja, desierto y casi nadie (30.28 – 33.68)
  const DS = new THREE.Scene(); DS.background = new THREE.Color(0xf2c99a); sky(DS, 0x3f8fe0, 0xf6d9b6); DS.fog = new THREE.Fog(0xf2c99a, 80, 380);
  const roo = kangaroo(); const car = roundCar(0xf4f1ea); const dsDust = (() => { const R = rng(31);
    ground(DS, 900, 900, 220, 0xffffff, (x, z) => 0.9 * Math.sin(x * 0.04) * Math.cos(z * 0.05) + 2.2 * Math.max(0, Math.sin(x * 0.02 + z * 0.012)) ** 3, [0, 0, -150], (x, z) => new THREE.Color(0xb8471f).lerp(new THREE.Color(0xcf6a32), 0.5 + 0.5 * Math.sin(x * 0.11) * Math.cos(z * 0.09)));
    for (let i = 0; i < 700; i++) { const x = (R() - 0.5) * 300, z = -R() * 380 + 30; if (Math.abs(x) < 6) continue; spinifex(DS, x, z, 0.8 + R() * 1.2, R); }
    for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 260, z = -20 - R() * 300; if (Math.abs(x) < 10) continue; desertOak(DS, x, z, 1 + R() * 0.6, R); }
    const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 900), toon(0x8f3c1c, { noLine: true })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.45, -150); DS.add(road);
    DS.add(roo.g); roo.g.position.set(6, 0.4, -6); roo.g.rotation.y = Math.PI / 2 + 0.3;
    DS.add(car.root); car.root.position.set(-1.8, 0.45, -140); car.root.rotation.y = -Math.PI / 2;
    lights(DS, { ext: 60, pos: [40, 60, 30], far: 300 }); sunSprite(DS, 90, [-200, 160, -700]);
    return dust(DS, 40, R, [-60, 60, 0.5, 6, -200, 10], 0xe0a070, 8); })();
  S.push({ t0: 30.28,
    render(t, lt) { roo.g.position.set(6 - lt * 3.2, 0.4, -6 - lt * 1.2); roo.hop(lt); car.root.position.z = -140 + lt * 9; car.wheels.forEach(w => w.spin.rotation.z = -lt * 8); dsDust(t);
      const up = sstep(1.9, 3.3, lt);
      look(camera, V(lerp(6, 0, up) - lt * 0.6, lerp(2.4, 40, up), lerp(10, 30, up)), V(lerp(2, 0, up), lerp(1.8, 0, up), lerp(-14, -110, up))); return DS; },
    overlay(t, lt) { if (lt > 2.2) { const [x, y, ok] = project(car.root.position.clone().add(V(0, 2, 0))); if (ok) ctx.label('CASI NADIE', x, y - 150, x, y - 10, fadeIn(lt, 2.3), { size: 34 }); } },
  });
  // ================= 13-17. Uluru (33.68 – 43.16)
  const UL = new THREE.Scene(); const ulSky = sky(UL, 0x2f86da, 0xf1d2ad, 1800); UL.background = new THREE.Color(0xf1d2ad); UL.fog = new THREE.Fog(0xf1d2ad, 1400, 4500);
  const rock = uluru(); UL.add(rock); const tower = eiffel(); UL.add(tower);
  const ulL = (() => { const R = rng(41);
    ground(UL, 3000, 3000, 160, 0xffffff, (x, z) => 0.6 * Math.sin(x * 0.02) * Math.cos(z * 0.025), [0, 0, 0], (x, z) => new THREE.Color(0xb9542a).lerp(new THREE.Color(0xa8662f), 0.5 + 0.5 * Math.sin(x * 0.013 + z * 0.02)));
    for (let i = 0; i < 2600; i++) { const a = R() * 6.28, r = 210 + R() * 900; spinifex(UL, Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.5 + R() * 0.6, R); }
    for (let i = 0; i < 160; i++) { const a = R() * 6.28, r = 230 + R() * 700; desertOak(UL, Math.cos(a) * r, Math.sin(a) * r, 0.3 + R() * 0.15, R); }
    const L = lights(UL, { ext: 300, pos: [-200, 300, 300], far: 1200 }); return L; })();
  const ulSun = sunSprite(UL, 400, [-700, 120, -1100]);
  function ulMood(k) { // k: 0 mediodía, 1 atardecer
    const top = new THREE.Color(0x2f86da).lerp(new THREE.Color(0x3a2a6a), k), hor = new THREE.Color(0xf1d2ad).lerp(new THREE.Color(0xff8a3d), k);
    const c = ulSky.geometry.attributes.color, pz = ulSky.geometry.attributes.position; for (let i = 0; i < c.count; i++) { const kk = clamp(pz.getY(i) / 810, 0, 1); const col = hor.clone().lerp(top, Math.pow(kk, 0.6)); c.setXYZ(i, col.r, col.g, col.b); } c.needsUpdate = true;
    UL.background.copy(hor); UL.fog.color.copy(hor); ulL.sun.color.set(0xfff1d6).lerp(new THREE.Color(0xff7a3a), k); ulL.sun.position.set(lerp(-200, -600, k), lerp(300, 90, k), lerp(300, -200, k)); ulL.hemi.intensity = lerp(1.25, 0.8, k);
    rock.material.color.set(0xc1532a).lerp(new THREE.Color(0xe0461e), k); ulSun.position.set(-700, lerp(400, 60, k), -1100);
  }
  const ulBase = (t) => { ulMood(0); rock.scale.y = 1; tower.visible = false; };
  S.push({ t0: 33.68,
    render(t, lt) { ulBase(t); rock.scale.y = Math.max(0.01, eback((lt - 0.35) / 1.0)); camera.fov = 34; look(camera, V(lerp(-120, -40, ease(lt / 2.2)), lerp(3, 5, ease(lt / 2.2)), lerp(560, 480, ease(lt / 2.2))), V(0, 30, 0)); return UL; },
    overlay(t) { labelAt('ULURU', V(0, 38, 0), 0, -150, fadeIn(t, 35.0), { size: 48, color: '#FFD60A' }); },
  });
  S.push({ t0: 35.9,
    render(t, lt) { ulBase(t); camera.fov = 40; look(camera, V(lerp(230, 200, ease(lt / 1.16)), 3, lerp(170, 150, ease(lt / 1.16))), V(-60, 26, 20)); return UL; },
  });
  S.push({ t0: 37.06,
    render(t, lt) { ulBase(t); camera.fov = 34; look(camera, V(lerp(-130, -100, ease(lt / 2.5)), 4, 380), V(-60, 26, 0)); return UL; },
    overlay(t, lt) { const [x0, y0] = project(V(-60, 0, 75)), [x1, y1] = project(V(-60, 34.8, 75)); const k = easeOut(lt / 0.8); const ye = lerp(y0, y1, k); ctx.arrow(x0 + 160, y0, x0 + 160, ye, '#FFD60A', fadeIn(lt, 0.05), 12); ctx.arrow(x0 + 160, ye, x0 + 160, y0, '#FFD60A', fadeIn(lt, 0.7), 12); },
  });
  S.push({ t0: 39.56,
    render(t, lt) { ulBase(t); tower.visible = true; tower.position.set(-205, 0, 10); tower.scale.setScalar(Math.max(0.01, eback(lt / 0.5))); tower.rotation.y = 0.3;
      camera.fov = 18; look(camera, V(lerp(-196, -186, ease(lt / 1.62)), 14, 300), V(lerp(-190, -182, ease(lt / 1.62)), 19, 0)); return UL; },
    overlay(t, lt) { for (const [hh, c] of [[33, '#ffffff'], [34.8, '#FFD60A']]) { const [x0, y0] = project(V(-230, hh, 10)), [x1] = project(V(-120, hh, 10)); g.save(); g.globalAlpha = fadeIn(lt, 0.5); g.setLineDash([18, 12]); g.strokeStyle = '#000'; g.lineWidth = 8; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.stroke(); g.strokeStyle = c; g.lineWidth = 4; g.stroke(); g.restore(); }
      labelAt('TORRE EIFFEL 330 M', V(-205, 33.5, 10), 110, -200, fadeIn(lt, 0.4), { size: 30 }); labelAt('ULURU 348 M', V(-165, 35, 0), -40, -330, fadeIn(lt, 0.6), { size: 30, color: '#FFD60A' }); },
  });
  S.push({ t0: 41.18,
    render(t, lt) { ulBase(t); ulMood(0.9); camera.fov = 34; look(camera, V(lerp(260, 200, ease(lt / 1.98)), lerp(3, 5, ease(lt / 1.98)), lerp(-520, -470, ease(lt / 1.98))), V(0, 30, 0)); return UL; },
    overlay(t, lt) { labelAt('SAGRADA PARA EL PUEBLO ANANGU', V(0, 40, 0), 0, -230, fadeIn(lt, 0.3), { size: 30, color: '#FFE3B0' }); },
  });
  // ================= 18. Costa noreste (43.16 – 45.72)
  S.push({ t0: 43.16,
    render(t, lt) { mapBase(t); camAt({ lon: 134, lat: -26, dist: 40, pitch: 1.05, yaw: 0 }, { lon: 148, lat: -18, dist: 26, pitch: 0.85, yaw: 0.5 }, ease(lt / 2.56)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; MU.uReef.value = sstep(44.6, 45.4, t); return M.scene; },
    overlay(t) { labelAt('COSTA NORESTE', P(146, -20, 1), -120, 140, fadeIn(t, 44.3), { size: 34 }); },
  });
  // ================= 19. Gran Barrera de Coral bajo el agua (45.72 – 47.84)
  const RF = new THREE.Scene(); RF.background = new THREE.Color(0x0a6f9a); RF.fog = new THREE.Fog(0x0a6f9a, 10, 70);
  const fishes = []; { const R = rng(51);
    ground(RF, 300, 300, 120, 0xffffff, (x, z) => 0.5 * Math.sin(x * 0.2) * Math.cos(z * 0.17), [0, 0, 0], (x, z) => new THREE.Color(0xe8d9a8).lerp(new THREE.Color(0xc9b78a), 0.5 + 0.5 * Math.sin(x * 0.4 + z * 0.3)));
    for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * 50, z = -R() * 70 + 10; if (Math.abs(x) < 1.3 && z > -24) continue; coral(RF, x, z, R); }
    const FC = [0xffa62b, 0xffe14d, 0x3fa9f5, 0xff5d8f, 0xffffff];
    for (let i = 0; i < 46; i++) { const f = fish(FC[i % FC.length]); RF.add(f); fishes.push({ f, c: V((R() - 0.5) * 16, 2 + R() * 5, -R() * 30), r: 2 + R() * 4, sp: 0.4 + R() * 0.6, ph: R() * 6, s: 0.6 + R() * 0.7 }); }
    for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(3, 60), basic(0xbff6ff, { transparent: true, opacity: 0.12, additive: true })); b.position.set(-20 + i * 6, 20, -10 - i * 3); b.rotation.set(0, 0, 0.35); RF.add(b); }
    RF.add(new THREE.HemisphereLight(0xbff0ff, 0x2a6f7a, 1.5)); { const d = new THREE.DirectionalLight(0xe8fbff, 1.6); d.position.set(5, 30, 10); RF.add(d); } }
  S.push({ t0: 45.72,
    render(t, lt) { fishes.forEach(o => { const a = t * o.sp + o.ph; o.f.position.set(o.c.x + Math.cos(a) * o.r, o.c.y + Math.sin(a * 2) * 0.4, o.c.z + Math.sin(a) * o.r * 0.6); o.f.rotation.y = -a - Math.PI / 2; o.f.scale.setScalar(o.s); });
      look(camera, V(lerp(-2, 2, ease(lt / 2.12)), lerp(4, 3, ease(lt / 2.12)), lerp(14, 4, ease(lt / 2.12))), V(0, 1.5, -20)); return RF; },
  });
  // ================= 20. 2.300 km de arrecife vivo (47.84 – 51.36)
  S.push({ t0: 47.84,
    render(t, lt) { mapBase(t); camAt({ lon: 149, lat: -15, dist: 26, pitch: 0.8, yaw: 0.9 }, { lon: 148.5, lat: -19, dist: 24, pitch: 0.7, yaw: 0.75 }, ease(lt / 3.5)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; MU.uReef.value = 1; return M.scene; },
    overlay(t, lt) { const R = GEO.REEF; const k = clamp(lt / 1.8, 0, 1); const pts = []; const n = (R.length - 1) * k; for (let i = 0; i <= Math.floor(n); i++) pts.push(project(P(R[i][0] + 0.45, R[i][1], 0.1))); if (n % 1 > 0 && Math.floor(n) < R.length - 1) { const i = Math.floor(n), f = n % 1; pts.push(project(P(lerp(R[i][0], R[i + 1][0], f) + 0.45, lerp(R[i][1], R[i + 1][1], f), 0.1))); }
      if (pts.length > 1) polyline(pts, '#3df2d6', 10); labelAt('GRAN BARRERA DE CORAL', P(150.5, -19, 0.3), 120, 200, fadeIn(lt, 1.8), { size: 30, color: '#3df2d6' }); },
  });
  // ================= 21. Visible desde el espacio (51.36 – 53.18)
  S.push({ t0: 51.36,
    render(t, lt) { GL.U.uTime.value = t; GL.U.uLift.value = 0.1; GL.U.uGlow.value = 0.25; GL.U.uReefOn.value = 1; const k = ease(lt / 1.82);
      GL.cam(camera, lerp(162, 156, k), lerp(-14, -17, k), lerp(24, 22, k), { tlon: 146, tlat: -18, tr: 9 });
      GL.sat.visible = true; GL.sat.position.copy(GL.LL(lerp(156, 150, k), lerp(-3, -5, k), 13.5)); GL.sat.scale.setScalar(0.9); GL.sat.lookAt(0, 0, 0); GL.sat.rotateY(Math.PI / 2); return GL.scene; },
    overlay(t, lt) { labelAt('GRAN BARRERA DE CORAL', GL.LL(147.5, -17, 10.3), -60, 230, fadeIn(lt, 0.3), { size: 30, color: '#3df2d6' }); },
  });
  // ================= 22. Su capital no es Sídney (53.18 – 55.08)
  const SY = new THREE.Scene(); sky(SY, 0x2f86da, 0xcfe9f7); SY.background = new THREE.Color(0xcfe9f7); SY.fog = new THREE.Fog(0xcfe9f7, 160, 520);
  { const R = rng(61); const water = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200, 60, 60), toon(0x2a7fb8, { noLine: true })); water.rotation.x = -Math.PI / 2; SY.add(water); SY.userData.water = water;
    ground(SY, 140, 60, 20, 0x6f8f4a, () => 1.2, [-40, 0, -60]); ground(SY, 200, 80, 20, 0x8a8a7a, () => 1.2, [40, 0, -110]);
    const op = opera(); op.position.set(-12, 1.2, -6); op.rotation.y = 0.35; SY.add(op); add(SY, new THREE.BoxGeometry(14, 1.3, 30), toon(0xb8a888), [-13, 0.6, -24]);
    const br = harbourBridge(); br.position.set(40, 0, -32); br.rotation.y = 0.25; SY.add(br);
    const city = new THREE.Group(); city.position.set(10, 1.2, -60); city.scale.setScalar(0.32); SY.add(city);
    for (let i = 0; i < 40; i++) building(city, -110 + (i % 10) * 26 + R() * 8, -Math.floor(i / 10) * 30 - R() * 10, 20, 20, 6 + Math.floor(R() * 20), [0xb9c8d6, 0x9fb3c6, 0xd8dee4, 0x7f98b0, 0xc9b8a0][i % 5], 0);
    lights(SY, { ext: 120, pos: [60, 90, 70], far: 400 }); }
  S.push({ t0: 53.18,
    render(t, lt) { const wa = SY.userData.water.geometry.attributes.position; for (let i = 0; i < wa.count; i++) wa.setZ(i, 0.15 * Math.sin(wa.getX(i) * 0.1 + t * 1.5)); wa.needsUpdate = true;
      look(camera, V(lerp(14, 6, ease(lt / 1.9)), lerp(9, 10, ease(lt / 1.9)), lerp(58, 50, ease(lt / 1.9))), V(-4, 6, -14)); return SY; },
    overlay(t, lt) { labelAt('SÍDNEY', V(-12, 9, -6), 60, -300, fadeIn(lt, 0.15), { size: 44 }); ctx.icon(W / 2, 760, false, 120, fadeIn(lt, 0.9, 0.15), lt < 1.05 ? lerp(0.4, 1.1, easeOut((lt - 0.9) / 0.15)) : 1); },
  });
  // ================= 23. Es Canberra, tierra adentro (55.08 – 57.32)
  const SYD = [151.21, -33.87], CBR = [149.13, -35.28];
  S.push({ t0: 55.08,
    render(t, lt) { mapBase(t); MU.uAusLift.value = 0.8; MU.uDim.value = 1; camAt({ lon: 150.4, lat: -34.4, dist: 15, pitch: 1.15, yaw: 0.5 }, { lon: 150.0, lat: -34.7, dist: 13, pitch: 1.05, yaw: 0.3 }, ease(lt / 2.24));
      const k = ease((lt - 0.25) / 0.9); starG.visible = true; const a = P(SYD[0], SYD[1], 0), b = P(CBR[0], CBR[1], 0); starG.position.copy(a.clone().lerp(b, k)); starG.position.y += Math.sin(Math.PI * k) * 1.2; starG.scale.setScalar(0.9); starG.userData.star.rotation.y = t * 2; return M.scene; },
    overlay(t, lt) { labelAt('SÍDNEY', P(SYD[0], SYD[1], 0.1), 90, 120, fadeIn(lt, 0.05) * 0.9, { size: 30 }); labelAt('CANBERRA (CAPITAL)', P(CBR[0], CBR[1], 1.3), -60, -170, fadeIn(lt, 1.15), { size: 34, color: '#FFD60A' });
      if (lt > 1.2) { const [x0, y0] = project(P(SYD[0] + 0.3, SYD[1], 0.1)), [x1, y1] = project(P(CBR[0], CBR[1], 0.1)); ctx.label('TIERRA ADENTRO', (x0 + x1) / 2, (y0 + y1) / 2 + 140, undefined, undefined, fadeIn(lt, 1.3), { size: 28 }); } },
  });
  // ================= 24. El más seco y más plano (57.32 – 61.36)
  const DRY = new THREE.Scene(); sky(DRY, 0x5a9ee0, 0xf7dcb6); DRY.background = new THREE.Color(0xf7dcb6); DRY.fog = new THREE.Fog(0xf7dcb6, 80, 900);
  { const R = rng(71); const crack = tex(1024, 1024, (c, w, h) => { c.fillStyle = '#d9a26a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a4a26'; c.lineCap = 'round';
      for (let i = 0; i < 140; i++) { let x = R() * w, y = R() * h, a = R() * 6.28; c.lineWidth = 2 + R() * 4; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 8; k++) { a += (R() - 0.5) * 1.4; x += Math.cos(a) * 30; y += Math.sin(a) * 30; c.lineTo(x, y); } c.stroke(); } });
    crack.wrapS = crack.wrapT = THREE.RepeatWrapping; crack.repeat.set(60, 60);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), toon(0xffffff, { map: crack, noLine: true })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; DRY.add(fl);
    const tr = new THREE.Group(); tr.position.set(4, 0, -16); DRY.add(tr); const wd = toon(0x6a5440);
    add(tr, new THREE.CylinderGeometry(0.25, 0.45, 5, 7), wd, [0, 2.5, 0]); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, l = 2 + i * 0.5, y = 3.2 + i * 0.6; add(tr, new THREE.CylinderGeometry(0.05, 0.14, l, 5), wd, [Math.cos(a) * l * 0.4, y + l * 0.3, Math.sin(a) * l * 0.4], [Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0]); }
    for (let i = 0; i < 8; i++) add(DRY, new THREE.DodecahedronGeometry(0.3 + R() * 0.4, 0), toon(0x9a7a5a), [(R() - 0.5) * 30, 0.15, -R() * 40]);
    lights(DRY, { ext: 60, pos: [20, 50, -40], far: 200 }); sunSprite(DRY, 160, [0, 70, -700]);
    DRY.userData.heat = dust(DRY, 30, R, [-60, 60, 0.3, 2, -100, 0], 0xfff0d0, 10); }
  S.push({ t0: 57.32,
    render(t, lt) { DRY.userData.heat(t, 1.4); look(camera, V(lerp(-2, 1, ease(lt / 2)), lerp(1.4, 1.6, ease(lt / 2)), lerp(8, 2, ease(lt / 2))), V(3, 2.2, -16)); return DRY; },
  });
  S.push({ t0: 59.34,
    render(t, lt) { DRY.userData.heat(t, 0.8); look(camera, V(0, lerp(22, 30, ease(lt / 2)), lerp(30, 20, ease(lt / 2))), V(0, 0, -200)); return DRY; },
    overlay(t, lt) { const [, y] = project(V(0, 0, -2000)); const k = easeOut((lt - 0.2) / 0.8); g.save(); g.globalAlpha = fadeIn(lt, 0.2); g.strokeStyle = '#000'; g.lineWidth = 14; g.beginPath(); g.moveTo(W / 2 - 520 * k, y); g.lineTo(W / 2 + 520 * k, y); g.stroke(); g.strokeStyle = '#FFD60A'; g.lineWidth = 7; g.stroke(); g.restore(); },
  });
  // ================= 25. ¿Irías a vivir…? (61.36 – 63.64): el centro vacío, la costa encendida
  S.push({ t0: 61.36,
    render(t, lt) { mapBase(t); camAt({ lon: 134, lat: -31, dist: 78, pitch: 1.05, yaw: -0.25 }, { lon: 134, lat: -31, dist: 86, pitch: 1.2, yaw: 0 }, ease(lt / 2.28)); MU.uAusLift.value = 0.8; MU.uDim.value = 1; MU.uEmpty.value = 1; setCols(t, 0); return M.scene; },
  });
  // ================= 26. vuelta al globo (63.64 – fin) = mismo encuadre que el primer cuadro (bucle)
  S.push({ t0: 63.64,
    render(t, lt, dur) { const k = 1 - ease(lt / dur); GL.U.uTime.value = t; GL.U.uReefOn.value = 0; GL.sat.visible = false;
      GL.cam(camera, lerp(G0.lon, G1.lon, k), lerp(G0.lat, G1.lat, k), lerp(G0.d, G1.d, k), { tlon: lerp(G0.lon, G1.lon, k), tlat: lerp(G0.lat, G1.lat, k) - 4, tr: 4 });
      GL.U.uLift.value = lerp(0.12, 0.4, k); GL.U.uGlow.value = lerp(0.6, 1, k); return GL.scene; },
  });
  return S;
}
