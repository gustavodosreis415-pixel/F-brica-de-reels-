// Modelos: materiales toon, autos, personajes, armas, utilería.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const FLAT = new Set(['BoxGeometry', 'ExtrudeGeometry', 'CylinderGeometry', 'IcosahedronGeometry', 'ConeGeometry', 'OctahedronGeometry']);
const flatCache = new WeakMap();
function flatMat(m) {
  if (m.flatShading || !m.isMeshToonMaterial) return m;
  if (!flatCache.has(m)) { const c = m.clone(); c.flatShading = true; c.userData = m.userData; flatCache.set(m, c); }
  return flatCache.get(m);
}
// normales suaves (para que el contorno sea continuo) + sombreado plano en el material
export function prep(geo, mat) {
  if (!FLAT.has(geo.type) || Array.isArray(mat)) return [geo, mat];
  let g = geo.clone(); g.deleteAttribute('normal'); if (g.attributes.uv) g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4); g.computeVertexNormals();
  return [g, flatMat(mat)];
}

export const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([85, 165, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();

export function toon(color, o = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: grad });
  if (o.emissive !== undefined) m.emissive = new THREE.Color(o.emissive);
  if (o.map) m.map = o.map;
  if (o.transparent) { m.transparent = true; m.opacity = o.opacity ?? 1; m.depthWrite = o.depthWrite ?? false; }
  if (o.side) m.side = o.side;
  if (o.noLine) m.userData.outlineParameters = { visible: false };
  if (o.line) m.userData.outlineParameters = { thickness: o.line, color: [0, 0, 0], alpha: 1 };
  return m;
}
export function basic(color, o = {}) {
  const m = new THREE.MeshBasicMaterial({ color });
  if (o.transparent) { m.transparent = true; m.opacity = o.opacity ?? 1; m.depthWrite = false; }
  if (o.additive) m.blending = THREE.AdditiveBlending;
  m.userData.outlineParameters = o.line ? { thickness: o.line, color: [0, 0, 0], alpha: 1 } : { visible: false };
  return m;
}
const glassMat = () => toon(0x9fd0ef, { transparent: true, opacity: 0.22, noLine: true, side: THREE.DoubleSide });

export function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = null) {
  if (!(mat.map)) [geo, mat] = prep(geo, mat);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r); if (s) m.scale.set(...s);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function bar(parent, a, b, th, mat, depth = null, round = false) {
  const d = b.clone().sub(a); const len = d.length();
  const m = round ? new THREE.Mesh(new THREE.CapsuleGeometry(th / 2, Math.max(0.01, len - th * 0.6), 4, 10), mat)
    : new THREE.Mesh(...prep(new THREE.BoxGeometry(th, len, depth ?? th), mat));
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.castShadow = true; parent.add(m); return m;
}
function quad(parent, a, b, c, d, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); parent.add(m); return m;
}
function extrudeSide(pts, depth, mat, parent, z) {
  const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  const m = add(parent, g, mat, [0, 0, z]); return m;
}
function sidePane(parent, pts, z, mat) {
  const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p));
  const grp = new THREE.Group(); grp.position.z = z; parent.add(grp);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat); grp.add(m); return grp;
}

// caja con bordes redondeados (w: x, h: y, d: z)
export function rbox(w, h, d, r = 0.03) {
  r = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r, c = Math.min(r, x, y) * 0.9;
  s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.quadraticCurveTo(x, -y, x, -y + c); s.lineTo(x, y - c); s.quadraticCurveTo(x, y, x - c, y);
  s.lineTo(-x + c, y); s.quadraticCurveTo(-x, y, -x, y - c); s.lineTo(-x, -y + c); s.quadraticCurveTo(-x, -y, -x + c, -y);
  const dd = Math.max(0.001, d - 2 * r);
  const g = new THREE.ExtrudeGeometry(s, { depth: dd, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -dd / 2); return g;
}

// ---------- Rueda ----------
function wheel(parent, x, y, z, r, w, outward) {
  const pivot = new THREE.Group(); pivot.position.set(x, y, z); parent.add(pivot);
  const spin = new THREE.Group(); pivot.add(spin);
  const tire = toon(0x1d1d1f), rim = toon(0xc9d0d6), hub = toon(0x55595e);
  add(spin, new THREE.CylinderGeometry(r, r, w, 32), tire, [0, 0, 0], [Math.PI / 2, 0, 0]);
  add(spin, new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.012, 28), rim, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const zo = outward * (w / 2 + 0.008);
  add(spin, new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.03, 16), hub, [0, 0, zo], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    add(spin, new THREE.BoxGeometry(0.045, r * 0.5, 0.02), hub,
      [Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, zo], [0, 0, -a]);
  }
  return { pivot, spin, r };
}

// ---------- Hatch 4 puertas (estilo compacto años 90) ----------
export function hatch(color) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const Wd = 1.70, paint = toon(color), dark = toon(0x2b2c30), black = toon(0x111114);
  const s = new THREE.Shape();
  s.moveTo(-1.92, 0.34); s.lineTo(-1.72, 0.32); s.absarc(-1.27, 0.32, 0.45, Math.PI, 0, true);
  s.lineTo(0.82, 0.32); s.absarc(1.27, 0.32, 0.45, Math.PI, 0, true); s.lineTo(1.9, 0.34);
  s.quadraticCurveTo(2.03, 0.36, 2.03, 0.52); s.lineTo(2.01, 0.7); s.quadraticCurveTo(1.99, 0.86, 1.78, 0.88);
  s.quadraticCurveTo(1.3, 0.93, 0.85, 0.99); s.lineTo(-1.78, 0.99); s.quadraticCurveTo(-1.97, 0.98, -1.99, 0.82);
  s.lineTo(-2.0, 0.52); s.quadraticCurveTo(-1.99, 0.34, -1.92, 0.34);
  const depth = Wd - 0.16;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.055, bevelSegments: 5, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  add(body, g, paint);
  // interior oscuro, tablero, asientos, volante
  add(body, new THREE.BoxGeometry(2.6, 0.02, Wd - 0.12), toon(0x34353a, { noLine: true }), [-0.5, 1.065, 0]);
  add(body, rbox(0.4, 0.08, Wd - 0.22, 0.03), dark, [0.62, 1.1, 0]);
  for (const z of [-0.37, 0.37]) add(body, new THREE.BoxGeometry(0.14, 0.5, 0.44), toon(0x3b2f2a), [-0.7, 1.1, z], [0, 0, 0.12]);
  add(body, new THREE.BoxGeometry(0.14, 0.5, 1.3), toon(0x4a4038), [-1.45, 0.98, 0], [0, 0, 0.12]);
  const wheelG = new THREE.Group(); wheelG.position.set(0.32, 1.05, -0.37); body.add(wheelG);
  add(wheelG, new THREE.TorusGeometry(0.17, 0.022, 8, 28), black, [0, 0, 0], [0, Math.PI / 2, 0]).rotation.order = 'YXZ';
  wheelG.rotation.z = 0.45;
  add(wheelG, new THREE.CylinderGeometry(0.03, 0.03, 0.25, 8), black, [0.12, -0.03, 0], [0, 0, Math.PI / 2 - 0.3]);
  // greenhouse
  const zb = Wd / 2 - 0.09, zr = Wd / 2 - 0.16;
  const A = [0.86, 0.98], B = [-0.02, 1.40], C = [-1.42, 1.42], D = [-1.86, 1.0];
  add(body, rbox(1.52, 0.08, 2 * zr + 0.14, 0.04), paint, [-0.72, 1.43, 0]);
  add(body, new THREE.CylinderGeometry(0.042, 0.042, 2 * zr + 0.08, 16), paint, [B[0] + 0.02, B[1] + 0.01, 0], [Math.PI / 2, 0, 0]);
  for (const sg of [-1, 1]) {
    bar(body, V(A[0], A[1], sg * zb), V(B[0], B[1] + 0.02, sg * zr), 0.08, paint, null, true);
    bar(body, V(-0.47, 0.98, sg * zb), V(-0.5, 1.42, sg * zr), 0.09, paint, null, true);
    extrudeSide([[-1.28, 0.99], [-1.88, 1.0], [-1.45, 1.43], [-1.16, 1.43]], 0.06, paint, body, sg * (zb - 0.01));
  }
  const gl = glassMat();
  const ws = quad(body, [A[0], A[1], -zb], [A[0], A[1], zb], [B[0], B[1], zr], [B[0], B[1], -zr], gl);
  quad(body, [D[0], D[1], zb], [D[0], D[1], -zb], [C[0], C[1], -zr], [C[0], C[1], zr], gl);
  const fw = [[0.80, 0.99], [-0.02, 1.37], [-0.44, 1.37], [-0.44, 0.99]];
  const rw = [[-0.51, 0.99], [-0.51, 1.37], [-1.18, 1.37], [-1.29, 0.99]];
  const windows = {
    FL: sidePane(body, fw, -(Wd / 2 - 0.13), gl), FR: sidePane(body, fw, Wd / 2 - 0.13, gl),
    RL: sidePane(body, rw, -(Wd / 2 - 0.13), gl), RR: sidePane(body, rw, Wd / 2 - 0.13, gl),
  };
  // frente / cola
  const headM = toon(0xf4f1df, { emissive: 0x000000 }), tailM = toon(0xb3121b, { emissive: 0x000000 });
  const blinkM = [toon(0xff9d1a, { emissive: 0 }), toon(0xff9d1a, { emissive: 0 })];
  add(body, rbox(0.24, 0.25, Wd + 0.06, 0.09), dark, [2.03, 0.45, 0]);
  add(body, rbox(0.24, 0.27, Wd + 0.06, 0.09), dark, [-2.02, 0.47, 0]);
  add(body, rbox(0.05, 0.13, 0.5, 0.02), black, [2.07, 0.70, 0]);
  for (let i = 0; i < 3; i++) add(body, new THREE.BoxGeometry(0.02, 0.012, 0.46), toon(0x6b6f75), [2.1, 0.66 + i * 0.035, 0]);
  const heads = [], tails = [];
  for (const sg of [-1, 1]) {
    heads.push(add(body, rbox(0.08, 0.2, 0.40, 0.04), headM, [2.07, 0.71, sg * 0.5], [0, sg * 0.12, 0]));
    tails.push(add(body, rbox(0.07, 0.23, 0.40, 0.035), tailM, [-2.07, 0.76, sg * 0.56]));
    add(body, rbox(0.06, 0.07, 0.14, 0.025), blinkM[sg < 0 ? 0 : 1], [2.15, 0.46, sg * 0.66]);
    add(body, rbox(0.06, 0.07, 0.1, 0.025), blinkM[sg < 0 ? 0 : 1], [-2.13, 0.62, sg * 0.70]);
    // espejos
    add(body, rbox(0.12, 0.11, 0.17, 0.045), paint, [0.72, 1.12, sg * (Wd / 2 + 0.1)]);
    add(body, new THREE.BoxGeometry(0.05, 0.04, 0.1), paint, [0.74, 1.06, sg * (Wd / 2 + 0.02)]);
    // costuras de puertas, manijas, moldura
    for (const x of [0.86, -0.48, -1.31]) add(body, new THREE.BoxGeometry(0.012, x === 0.86 ? 0.5 : 0.6, 0.01), black, [x, x === 0.86 ? 0.72 : 0.66, sg * (Wd / 2 + 0.003)]);
    add(body, new THREE.BoxGeometry(0.13, 0.03, 0.02), black, [0.33, 0.9, sg * (Wd / 2 + 0.01)]);
    add(body, new THREE.BoxGeometry(0.13, 0.03, 0.02), black, [-0.86, 0.9, sg * (Wd / 2 + 0.01)]);
    add(body, new THREE.BoxGeometry(1.7, 0.06, 0.025), black, [0, 0.56, sg * (Wd / 2 + 0.01)]);
  }
  add(body, new THREE.BoxGeometry(0.02, 0.11, 0.42), toon(0xf2f2f2), [2.16, 0.44, 0]);
  add(body, new THREE.BoxGeometry(0.02, 0.11, 0.42), toon(0xf2f2f2), [-2.15, 0.6, 0]);
  const wheels = [];
  for (const [x, f] of [[1.27, true], [-1.27, false]]) for (const sg of [-1, 1])
    wheels.push({ ...wheel(root, x, 0.31, sg * (Wd / 2 - 0.15), 0.31, 0.21, sg), front: f });
  return {
    root, body, wheels, windows, windshield: ws, Wd, L: 4.05,
    mats: { headM, tailM, blinkM, paint }, heads,
    seat: { driver: V(-0.32, 0.6, -0.37), pass: V(-0.32, 0.6, 0.37), rear: V(-1.2, 0.6, 0) },
  };
}

// ---------- Camioneta doble cabina ----------
export function pickup(color) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const Wd = 1.86, paint = toon(color), dark = toon(0x2b2c30), black = toon(0x111114);
  const s = new THREE.Shape();
  s.moveTo(-2.55, 0.45); s.lineTo(-1.98, 0.45); s.absarc(-1.45, 0.42, 0.53, Math.PI, 0, true);
  s.lineTo(1.07, 0.42); s.absarc(1.6, 0.42, 0.53, Math.PI, 0, true); s.lineTo(2.5, 0.42);
  s.quadraticCurveTo(2.68, 0.44, 2.68, 0.62); s.lineTo(2.66, 0.84); s.quadraticCurveTo(2.64, 1.08, 2.32, 1.12);
  s.quadraticCurveTo(1.85, 1.17, 1.25, 1.19); s.lineTo(-2.5, 1.19); s.quadraticCurveTo(-2.64, 1.18, -2.64, 1.05);
  s.lineTo(-2.64, 0.62); s.quadraticCurveTo(-2.64, 0.45, -2.55, 0.45);
  const depth = Wd - 0.18;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.06, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  add(body, g, paint);
  // caja (hueca de mentira)
  add(body, new THREE.BoxGeometry(1.55, 0.02, Wd - 0.22), toon(0x2e2f33, { noLine: true }), [-1.8, 1.255, 0]);
  add(body, rbox(0.08, 0.08, Wd - 0.1, 0.03), paint, [-1.02, 1.27, 0]);
  for (const sg of [-1, 1]) add(body, rbox(1.62, 0.05, 0.07, 0.022), toon(0x888c92), [-1.82, 1.29, sg * (Wd / 2 - 0.05)]);
  // interior
  add(body, new THREE.BoxGeometry(2.2, 0.02, Wd - 0.12), toon(0x34353a, { noLine: true }), [0.15, 1.265, 0]);
  add(body, rbox(0.4, 0.08, Wd - 0.22, 0.03), dark, [1.0, 1.3, 0]);
  for (const z of [-0.4, 0.4]) add(body, new THREE.BoxGeometry(0.14, 0.62, 0.48), toon(0x5a5048), [0.05, 1.2, z], [0, 0, 0.12]);
  add(body, new THREE.BoxGeometry(0.14, 0.55, 1.4), toon(0x5a5048), [-0.82, 1.18, 0], [0, 0, 0.1]);
  const wheelG = new THREE.Group(); wheelG.position.set(0.74, 1.3, -0.4); body.add(wheelG);
  add(wheelG, new THREE.TorusGeometry(0.18, 0.024, 8, 28), black, [0, 0, 0], [0, Math.PI / 2, 0]);
  wheelG.rotation.z = 0.5;
  // cabina
  const zb = Wd / 2 - 0.09, zr = Wd / 2 - 0.15;
  const A = [1.3, 1.22], B = [0.42, 1.78], C = [-0.84, 1.80], D = [-0.96, 1.22];
  const RY = 1.82;
  // techo con hueco para el techo solar: x [-0.55,0.15], z [-0.45,0.45]
  const rw = 2 * zr + 0.1;
  add(body, rbox(0.38, 0.08, rw, 0.035), paint, [0.32, RY, 0]);
  add(body, rbox(0.4, 0.08, rw, 0.035), paint, [-0.74, RY, 0]);
  for (const sg of [-1, 1]) add(body, rbox(0.76, 0.08, (rw / 2 - 0.45), 0.035), paint, [-0.2, RY, sg * (0.45 + (rw / 2 - 0.45) / 2)]);
  const sun = add(body, rbox(0.72, 0.03, 0.92, 0.012), toon(0x1f2a35), [-0.2, RY + 0.045, 0]);
  add(body, new THREE.CylinderGeometry(0.06, 0.06, rw, 18), paint, [B[0] + 0.03, RY - 0.01, 0], [Math.PI / 2, 0, 0]);
  add(body, new THREE.CylinderGeometry(0.05, 0.05, rw, 18), paint, [C[0] - 0.05, RY - 0.01, 0], [Math.PI / 2, 0, 0]);
  for (const sg of [-1, 1]) {
    bar(body, V(A[0], A[1], sg * zb), V(B[0], B[1] + 0.03, sg * zr), 0.09, paint, null, true);
    bar(body, V(-0.19, 1.17, sg * zb), V(-0.2, RY, sg * zr), 0.1, paint, null, true);
    bar(body, V(D[0], D[1], sg * zb), V(C[0], RY, sg * zr), 0.12, paint, null, true);
    add(body, new THREE.CylinderGeometry(0.04, 0.04, 1.32, 12), paint, [-0.2, RY - 0.01, sg * (rw / 2 - 0.02)], [0, 0, Math.PI / 2]);
  }
  const gl = glassMat();
  const ws = quad(body, [A[0], A[1], -zb], [A[0], A[1], zb], [B[0], B[1], zr], [B[0], B[1], -zr], gl);
  quad(body, [D[0], D[1], zb], [D[0], D[1], -zb], [C[0], C[1], -zr], [C[0], C[1], zr], gl);
  const fw = [[1.16, 1.18], [0.46, 1.75], [-0.14, 1.75], [-0.14, 1.18]];
  const rwp = [[-0.25, 1.18], [-0.25, 1.75], [-0.82, 1.75], [-0.9, 1.18]];
  const windows = {
    FL: sidePane(body, fw, -(Wd / 2 - 0.13), gl), FR: sidePane(body, fw, Wd / 2 - 0.13, gl),
    RL: sidePane(body, rwp, -(Wd / 2 - 0.13), gl), RR: sidePane(body, rwp, Wd / 2 - 0.13, gl),
  };
  const headM = toon(0xf4f1df, { emissive: 0 }), tailM = toon(0xb3121b, { emissive: 0 });
  const blinkM = [toon(0xff9d1a, { emissive: 0 }), toon(0xff9d1a, { emissive: 0 })];
  add(body, rbox(0.26, 0.3, Wd + 0.06, 0.09), toon(0x9aa0a6), [2.66, 0.52, 0]);
  add(body, rbox(0.22, 0.22, Wd + 0.04, 0.07), dark, [-2.66, 0.52, 0]);
  add(body, rbox(0.08, 0.28, 0.82, 0.04), black, [2.7, 0.84, 0]);
  for (let i = 0; i < 3; i++) add(body, rbox(0.03, 0.03, 0.76, 0.012), toon(0xb8bec4), [2.74, 0.76 + i * 0.08, 0]);
  // guardabarros redondeados
  for (const x of [1.6, -1.45]) for (const sg of [-1, 1]) add(body, new THREE.TorusGeometry(0.535, 0.055, 8, 28, Math.PI), toon(0x3a3c40), [x, 0.42, sg * (Wd / 2 + 0.005)], [0, 0, 0], [1, 1, 0.7]);
  const tails = [], pheads = [];
  for (const sg of [-1, 1]) {
    pheads.push(add(body, rbox(0.1, 0.17, 0.44, 0.05), headM, [2.6, 0.9, sg * 0.64], [0, sg * 0.28, 0]));
    tails.push(add(body, rbox(0.08, 0.42, 0.16, 0.04), tailM, [-2.68, 0.86, sg * 0.8]));
    add(body, rbox(0.07, 0.07, 0.16, 0.03), blinkM[sg < 0 ? 0 : 1], [2.74, 0.62, sg * 0.74]);
    add(body, rbox(0.12, 0.14, 0.2, 0.05), paint, [1.18, 1.34, sg * (Wd / 2 + 0.1)]);
    for (const x of [1.24, -0.2, -0.96]) add(body, new THREE.BoxGeometry(0.012, 0.5, 0.01), black, [x, 0.92, sg * (Wd / 2 + 0.003)]);
    add(body, new THREE.BoxGeometry(0.13, 0.035, 0.02), black, [0.7, 1.08, sg * (Wd / 2 + 0.01)]);
    add(body, new THREE.BoxGeometry(0.13, 0.035, 0.02), black, [-0.5, 1.08, sg * (Wd / 2 + 0.01)]);
    add(body, rbox(2.1, 0.06, 0.16, 0.025), toon(0x9aa0a6), [0.08, 0.36, sg * (Wd / 2 + 0.02)]); // estribo
  }
  add(body, new THREE.BoxGeometry(0.02, 0.12, 0.44), toon(0xf2f2f2), [2.8, 0.5, 0]);
  add(body, new THREE.BoxGeometry(0.02, 0.12, 0.44), toon(0xf2f2f2), [-2.78, 0.66, 0]);
  const wheels = [];
  for (const [x, f] of [[1.6, true], [-1.45, false]]) for (const sg of [-1, 1])
    wheels.push({ ...wheel(root, x, 0.38, sg * (Wd / 2 - 0.17), 0.38, 0.26, sg), front: f });
  return {
    root, body, wheels, windows, windshield: ws, Wd, L: 5.3, sun, tails, heads: pheads,
    mats: { headM, tailM, blinkM, paint },
    seat: { driver: V(0.30, 0.86, -0.40), pass: V(0.30, 0.86, 0.40), rear: V(-0.5, 0.86, 0) },
  };
}

// ---------- Personaje (sentado; pivote en la cadera) ----------
export function person(o) {
  const root = new THREE.Group();
  const skin = toon(o.skin), shirt = o.shirtMat ?? toon(o.shirt), hairM = toon(o.hair);
  const torso = new THREE.Group(); root.add(torso);
  add(torso, new THREE.CapsuleGeometry(0.16, 0.24, 6, 16), shirt, [0, 0.28, 0], [0, 0, 0], [0.72, 1, 1.18]);
  if (o.collar) add(torso, new THREE.TorusGeometry(0.075, 0.018, 6, 16), toon(o.collar), [0, 0.52, 0], [Math.PI / 2, 0, 0]);
  add(torso, new THREE.CylinderGeometry(0.048, 0.052, 0.12, 12), skin, [0, 0.55, 0]);
  const head = new THREE.Group(); head.position.set(0, 0.59, 0); torso.add(head);
  const hd = new THREE.Group(); hd.position.y = 0.11; head.add(hd);
  add(hd, new THREE.SphereGeometry(0.105, 28, 20), skin, [0, 0, 0], [0, 0, 0], [1.0, 1.15, 0.9]);
  add(hd, new THREE.SphereGeometry(0.06, 16, 12), skin, [0.035, -0.075, 0], [0, 0, 0], [1.0, 0.75, 1.15]); // mandíbula
  add(hd, new THREE.ConeGeometry(0.019, 0.05, 10), skin, [0.112, 0.0, 0], [0, 0, -Math.PI / 2 - 0.25]);
  for (const sg of [-1, 1]) add(hd, new THREE.SphereGeometry(0.025, 10, 8), skin, [-0.005, 0.0, sg * 0.093], [0, 0, 0], [0.6, 1.1, 0.45]);
  const eyes = [], brows = [];
  for (const sg of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(0.084, 0.03, sg * 0.04); hd.add(e);
    add(e, new THREE.SphereGeometry(0.021, 14, 10), toon(0xffffff), [0, 0, 0], [0, 0, 0], [0.55, 1.1, 1]);
    const pu = add(e, new THREE.SphereGeometry(0.011, 10, 8), toon(0x2a1a12, { noLine: true }), [0.011, 0, 0], [0, 0, 0], [0.5, 1.1, 1]);
    e.userData.pupil = pu;
    eyes.push(e);
    const b = add(hd, new THREE.BoxGeometry(0.014, 0.012, 0.045), toon(o.brow ?? o.hair), [0.096, 0.068, sg * 0.042]);
    b.userData.sg = sg; brows.push(b);
  }
  const mouth = add(hd, new THREE.CapsuleGeometry(0.006, 0.035, 4, 8), toon(0x6b1d1d), [0.098, -0.052, 0], [Math.PI / 2, 0, 0]);
  if (o.glasses) {
    const fr = toon(0x222222);
    for (const sg of [-1, 1]) add(hd, new THREE.TorusGeometry(0.026, 0.004, 6, 18), fr, [0.105, 0.03, sg * 0.04], [0, Math.PI / 2, 0]);
    add(hd, new THREE.BoxGeometry(0.004, 0.004, 0.03), fr, [0.108, 0.035, 0]);
  }
  if (o.mustache) for (const sg of [-1, 1]) add(hd, new THREE.CapsuleGeometry(0.014, 0.04, 4, 8), hairM, [0.105, -0.032, sg * 0.024], [Math.PI / 2 + sg * 0.5, 0, 0]);
  if (o.beard) add(hd, new THREE.SphereGeometry(0.1, 20, 12, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), toon(o.beard), [0.012, -0.01, 0], [0, 0, 0], [1.02, 1.05, 0.93]);
  // pelo
  const hair = new THREE.Group(); hd.add(hair);
  if (o.hairStyle === 'short') {
    add(hair, new THREE.SphereGeometry(0.112, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM, [-0.008, 0.0, 0], [0, 0, 0.3], [1.04, 1.17, 0.97]);
  } else if (o.hairStyle === 'long') {
    add(hair, new THREE.SphereGeometry(0.116, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM, [-0.01, 0.0, 0], [0, 0, 0.55], [1.03, 1.16, 0.98]);
    add(hair, new THREE.CapsuleGeometry(0.09, 0.2, 6, 14), hairM, [-0.06, -0.12, 0], [0, 0, 0.12], [0.7, 1, 1.15]);
    for (const sg of [-1, 1]) add(hair, new THREE.CapsuleGeometry(0.03, 0.16, 4, 8), hairM, [0.02, -0.07, sg * 0.098], [0, 0, 0.1]);
    for (const sg of [-1, 1]) add(hair, new THREE.SphereGeometry(0.05, 12, 8), hairM, [0.075, 0.085, sg * 0.04], [0, 0, 0], [0.6, 0.55, 1.1]);
  } else if (o.hairStyle === 'bun') {
    add(hair, new THREE.SphereGeometry(0.113, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hairM, [-0.012, 0.0, 0], [0, 0, 0.8], [1.02, 1.15, 0.97]);
    add(hair, new THREE.SphereGeometry(0.055, 14, 10), hairM, [-0.08, 0.1, 0]);
    for (const sg of [-1, 1]) add(hair, new THREE.SphereGeometry(0.04, 10, 8), hairM, [0.0, 0.0, sg * 0.09], [0, 0, 0], [1, 1.3, 0.6]);
  } else if (o.hairStyle === 'cap') {
    for (const sg of [-1, 1]) add(hair, new THREE.SphereGeometry(0.035, 10, 8), hairM, [-0.03, -0.0, sg * 0.09], [0, 0, 0], [1.3, 1, 0.5]);
    const capM = toon(o.cap);
    add(hair, new THREE.SphereGeometry(0.115, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), capM, [-0.005, 0.02, 0], [0, 0, 0.15], [1.05, 1.05, 0.96]);
    add(hair, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), capM, [0.06, 0.06, 0], [0, 0, -0.2], [0.9, 1, 1]);
  }
  // brazos
  const arms = [];
  for (const sg of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0, 0.45, sg * 0.2); torso.add(sh);
    add(sh, new THREE.SphereGeometry(0.068, 12, 10), shirt, [0, -0.01, -sg * 0.025]);
    add(sh, new THREE.CapsuleGeometry(0.048, 0.18, 4, 10), o.sleeve === 'short' ? shirt : shirt, [0, -0.13, 0]);
    const el = new THREE.Group(); el.position.y = -0.27; sh.add(el);
    add(el, new THREE.CapsuleGeometry(0.04, 0.18, 4, 10), o.sleeve === 'short' ? skin : shirt, [0, -0.12, 0]);
    const hand = new THREE.Group(); hand.position.y = -0.24; el.add(hand);
    add(hand, new THREE.CapsuleGeometry(0.028, 0.012, 4, 12), skin, [0, -0.012, 0], [0, 0, 0], [0.75, 1, 0.5]); // muñeca
    add(hand, new THREE.SphereGeometry(0.04, 16, 12), skin, [0, -0.045, 0], [0, 0, 0], [1.05, 1.1, 0.55]);  // palma
    // dedos: índice (adelante), mayor, anular, meñique; cada uno con 2 falanges
    const fingers = [];
    [[0.027, 0.034, 0.0095], [0.009, 0.038, 0.0098], [-0.009, 0.035, 0.0093], [-0.026, 0.028, 0.0085]].forEach(([x, len, r]) => {
      const k = new THREE.Group(); k.position.set(x, -0.083, 0); hand.add(k);
      add(k, new THREE.CapsuleGeometry(r, len * 0.55, 3, 8), skin, [0, -len * 0.4, 0]);
      const j = new THREE.Group(); j.position.y = -len * 0.82; k.add(j);
      add(j, new THREE.CapsuleGeometry(r * 0.92, len * 0.45, 3, 8), skin, [0, -len * 0.36, 0]);
      fingers.push({ k, j });
    });
    // pulgar
    const th = new THREE.Group(); th.position.set(0.034, -0.03, -sg * 0.012); hand.add(th);
    add(th, new THREE.CapsuleGeometry(0.0105, 0.03, 3, 8), skin, [0, -0.022, 0]);
    th.rotation.set(-sg * 0.5, 0, 0.75);
    arms.push({ sh, el, hand, fingers, thumb: th, sg });
  }
  root.traverse(m => { if (m.isMesh) m.receiveShadow = false; });
  if (o.legs) {
    const pants = o.legsMat ?? toon(o.legs), shoe = toon(o.shoe ?? 0x2a2420), legSkin = o.bareLegs ? skin : pants;
    for (const sg of [-1, 1]) {
      const hip = new THREE.Group(); hip.position.set(0, 0.04, sg * 0.09); root.add(hip); (root.userData.hips ??= []).push(hip);
      if (o.stand) {
        add(hip, new THREE.CapsuleGeometry(0.085, 0.26, 4, 12), pants, [0, -0.17, 0]);
        const knee = new THREE.Group(); knee.position.y = -0.32; hip.add(knee); (root.userData.knees ??= []).push(knee);
        add(knee, new THREE.SphereGeometry(0.075, 12, 8), legSkin, [0, 0, 0]);
        add(knee, new THREE.CapsuleGeometry(0.068, 0.26, 4, 12), legSkin, [0, -0.15, 0]);
        add(knee, new THREE.SphereGeometry(0.07, 12, 8), shoe, [0.06, -0.34, 0], [0, 0, 0], [1.75, 0.75, 1.05]);
      } else {
        add(hip, new THREE.CapsuleGeometry(0.07, 0.3, 4, 12), pants, [0, -0.2, 0]);
        add(hip, new THREE.CapsuleGeometry(0.056, 0.34, 4, 12), legSkin, [0, -0.6, 0]);
        add(hip, new THREE.SphereGeometry(0.06, 12, 8), shoe, [0.05, -0.83, 0], [0, 0, 0], [1.7, 0.7, 1]);
      }
    }
    add(root, new THREE.CapsuleGeometry(0.15, 0.06, 4, 12), pants, [0, 0.05, 0], [Math.PI / 2, 0, 0], o.stand ? [0.68, 1.0, 0.95] : [0.75, 1.15, 1]);
  }
  return { root, torso, head, hd, eyes, brows, mouth, hair, skin, hairM, armL: arms[0], armR: arms[1] };
}

// Pose: valores numéricos (todo se mezcla con lerp)
export const POSE0 = {
  lsx: 0, lsy: 0, lsz: 0.15, lex: 0, lez: 0.3, rsx: 0, rsy: 0, rsz: 0.15, rex: 0, rez: 0.3,
  hy: 0, hp: 0, hr: 0, tx: 0, ty: 0, tz: 0, lean: 0, twist: 0,
  brow: 0, browUp: 0, mouth: 0, mouthW: 1, eyeL: 1, eyeR: 1, look: 0, fingL: 0, fingR: 0,
};
export const POSES = {
  drive: { lsz: 0.95, lsx: 0.25, lez: 0.75, lex: -0.2, rsz: 0.95, rsx: -0.25, rez: 0.75, rex: 0.2 },
  sit: { lsz: 0.4, lez: 0.9, rsz: 0.4, rez: 0.9, lsx: 0.05, rsx: -0.05 },
};
export function mkPose(...parts) { return Object.assign({}, POSE0, ...parts); }
export function lerpPose(a, b, w) { const o = {}; for (const k in POSE0) o[k] = a[k] + (b[k] - a[k]) * w; return o; }
export function applyPose(p, q) {
  p.armL.sh.rotation.set(q.lsx, q.lsy, q.lsz); p.armL.el.rotation.set(q.lex, 0, q.lez);
  p.armR.sh.rotation.set(q.rsx, q.rsy, q.rsz); p.armR.el.rotation.set(q.rex, 0, q.rez);
  p.head.rotation.set(q.hr, q.hy, q.hp, 'YXZ');
  p.torso.position.set(q.tx, q.ty, q.tz); p.torso.rotation.set(q.lean, q.twist, 0);
  for (const b of p.brows) { b.rotation.x = -b.userData.sg * q.brow * 0.5; b.position.y = 0.068 + q.browUp * 0.014 - Math.abs(q.brow) * 0.004; }
  p.mouth.scale.set(1 + q.mouth * 5, q.mouthW, 1 + q.mouth * 0.6);
  p.eyes[0].scale.y = Math.max(0.08, q.eyeL); p.eyes[1].scale.y = Math.max(0.08, q.eyeR);
  for (const e of p.eyes) e.userData.pupil.position.z = q.look * 0.008;
  for (const [a, fing] of [[p.armL, q.fingL], [p.armR, q.fingR]]) {
    // mano cerrada (agarre) con el dedo del medio arriba cuando fing = 1
    a.fingers.forEach((f, i) => {
      const curl = (i === 1 ? 1 - fing : 1) * 1.45;
      f.k.rotation.set(a.sg * curl, 0, 0); f.j.rotation.set(a.sg * curl * 1.1, 0, 0);
    });
    a.thumb.rotation.set(a.sg * 0.9, 0, 0.45);
  }
}

// ---------- Armas ----------
export function rifle() {
  const g = new THREE.Group();
  const metal = toon(0x2d2f33), wood = toon(0x9a5a2c);
  add(g, new THREE.BoxGeometry(0.34, 0.075, 0.05), metal, [0.02, 0, 0]);
  add(g, new THREE.BoxGeometry(0.2, 0.06, 0.056), wood, [0.27, -0.005, 0]);
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), metal, [0.5, 0.012, 0], [0, 0, Math.PI / 2]);
  add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), metal, [0.4, 0.045, 0], [0, 0, Math.PI / 2]);
  add(g, new THREE.BoxGeometry(0.012, 0.05, 0.012), metal, [0.6, 0.04, 0]);
  add(g, new THREE.BoxGeometry(0.26, 0.07, 0.04), wood, [-0.27, -0.035, 0], [0, 0, 0.12]);
  add(g, new THREE.BoxGeometry(0.04, 0.1, 0.04), wood, [-0.07, -0.08, 0], [0, 0, 0.35]);
  add(g, new THREE.TorusGeometry(0.15, 0.022, 6, 12, 0.85), toon(0x3b3326), [0.22, -0.18, 0], [0, 0, 1.2]);
  g.userData.muzzle = V(0.66, 0.012, 0);
  return g;
}
export function smg() {
  const g = new THREE.Group(); const metal = toon(0x26282b);
  add(g, new THREE.BoxGeometry(0.28, 0.08, 0.05), metal, [0, 0, 0]);
  add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8), metal, [0.2, 0.01, 0], [0, 0, Math.PI / 2]);
  add(g, new THREE.BoxGeometry(0.035, 0.2, 0.03), metal, [0.04, -0.13, 0]);
  add(g, new THREE.BoxGeometry(0.04, 0.09, 0.04), metal, [-0.1, -0.07, 0], [0, 0, 0.3]);
  add(g, new THREE.BoxGeometry(0.2, 0.025, 0.02), metal, [-0.22, 0.0, 0]);
  g.userData.muzzle = V(0.28, 0.01, 0);
  return g;
}
export function flash() {
  const g = new THREE.Group();
  const y = basic(0xffd23a, { line: 0.004 }), w = basic(0xfffbe0);
  add(g, new THREE.ConeGeometry(0.07, 0.32, 6), y, [0.16, 0, 0], [0, 0, -Math.PI / 2]);
  for (let i = 0; i < 4; i++) add(g, new THREE.ConeGeometry(0.03, 0.18, 4), y, [0.04, 0, 0], [i * Math.PI / 2, 0, 0]).position.set(0.05, Math.cos(i * Math.PI / 2) * 0.07, Math.sin(i * Math.PI / 2) * 0.07);
  add(g, new THREE.SphereGeometry(0.05, 8, 6), w, [0.02, 0, 0]);
  g.traverse(m => { m.castShadow = false; });
  return g;
}
export function banana() {
  const g = new THREE.Group(); const y = toon(0xf5d63d), b = toon(0x5a3d1c), in_ = toon(0xfff3c4);
  add(g, new THREE.SphereGeometry(0.05, 12, 10), y, [0, 0, 0], [0, 0, 0], [1, 0.7, 1]);
  add(g, new THREE.CylinderGeometry(0.012, 0.015, 0.06, 6), b, [0, 0.05, 0]);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.3; const p = new THREE.Group(); p.rotation.y = a; g.add(p);
    add(p, new THREE.CapsuleGeometry(0.028, 0.14, 4, 8), y, [0.1, -0.02, 0], [0, 0, Math.PI / 2 + 0.35], [1, 1, 0.45]);
    add(p, new THREE.CapsuleGeometry(0.02, 0.12, 4, 8), in_, [0.1, -0.005, 0], [0, 0, Math.PI / 2 + 0.35], [1, 1, 0.3]);
  }
  return g;
}

// ---------- Auto redondeado (caricatura) ----------
export function roundCar(color) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = toon(color), glass = toon(0x2a4560), dark = toon(0x2b2c30);
  const s = new THREE.Shape();
  s.moveTo(-1.95, 0.36); s.lineTo(-1.75, 0.34); s.absarc(-1.27, 0.34, 0.46, Math.PI, 0, true);
  s.lineTo(0.81, 0.34); s.absarc(1.27, 0.34, 0.46, Math.PI, 0, true); s.lineTo(1.9, 0.36);
  s.quadraticCurveTo(2.1, 0.42, 2.08, 0.64); s.quadraticCurveTo(2.04, 0.92, 1.55, 0.96);
  s.lineTo(-1.55, 0.98); s.quadraticCurveTo(-2.04, 0.96, -2.05, 0.64); s.quadraticCurveTo(-2.06, 0.4, -1.95, 0.36);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.16, bevelSegments: 8, curveSegments: 24 });
  g.translate(0, 0, -0.65); add(body, g, paint);
  const c = new THREE.Shape();
  c.moveTo(0.95, 0.9); c.quadraticCurveTo(0.45, 1.56, -0.25, 1.58); c.lineTo(-0.85, 1.58);
  c.quadraticCurveTo(-1.55, 1.56, -1.72, 0.9); c.lineTo(0.95, 0.9);
  const cg = new THREE.ExtrudeGeometry(c, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.17, bevelSize: 0.12, bevelSegments: 8, curveSegments: 20 });
  cg.translate(0, 0, -0.5); add(body, cg, glass);
  // techo pintado y parantes
  const r = new THREE.Shape();
  r.moveTo(0.35, 1.5); r.quadraticCurveTo(0.1, 1.66, -0.3, 1.67); r.lineTo(-0.85, 1.67); r.quadraticCurveTo(-1.25, 1.66, -1.4, 1.5); r.lineTo(0.35, 1.5);
  const rg = new THREE.ExtrudeGeometry(r, { depth: 1.12, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 6, curveSegments: 16 });
  rg.translate(0, 0, -0.56); add(body, rg, paint);
  for (const sg of [-1, 1]) add(body, rbox(0.16, 0.62, 0.08, 0.035), paint, [-0.5, 1.22, sg * 0.66], [0, 0, 0.08]);
  // luces y paragolpes
  const headM = toon(0xfff6d0), tailM = toon(0xd0141b);
  for (const sg of [-1, 1]) {
    add(body, new THREE.SphereGeometry(0.15, 16, 12), headM, [2.08, 0.68, sg * 0.55], [0, 0, 0], [0.5, 1, 1]);
    add(body, new THREE.SphereGeometry(0.13, 16, 12), tailM, [-2.12, 0.7, sg * 0.58], [0, 0, 0], [0.5, 1, 1]);
  }
  add(body, rbox(0.22, 0.2, 1.82, 0.09), dark, [2.12, 0.42, 0]);
  add(body, rbox(0.22, 0.2, 1.82, 0.09), dark, [-2.14, 0.44, 0]);
  const wheels = [];
  for (const x of [1.27, -1.27]) for (const sg of [-1, 1]) wheels.push(wheel(root, x, 0.33, sg * 0.72, 0.33, 0.24, sg));
  return { root, body, wheels, L: 4.2 };
}
