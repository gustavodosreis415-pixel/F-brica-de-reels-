// Vehículos de época (Brasil 1956–1960), genéricos y sin marcas:
// camión de los años 50 con carrocería de madera, pickup "stepside" y jeep militar.
// Todos miran hacia +x, ruedas con eje en z, suelo en y = 0.
import * as THREE from 'three';
import { add, toon, rbox } from './modelos.js';

const BLACK = toon(0x16161a), CHROME = toon(0xd9dde0), DARKG = toon(0x2c3640), FRAME = toon(0x2a2a2e);
const HEAD = toon(0xfff6d8, { emissive: 0x403a28 }), TAIL = toon(0xb3121b);
const WOOD = [0x9a7a52, 0x8b6a47, 0xa8875c].map(c => toon(c)), STAKE = toon(0x6e5236);

function wheel(parent, x, r, z, w = 0.28, dual = false) {
  const g = new THREE.Group(); g.position.set(x, r, z); parent.add(g);
  const zs = dual ? [-0.16, 0.16] : [0];
  for (const dz of zs) add(g, new THREE.CylinderGeometry(r, r, w, 22), BLACK, [0, 0, dz], [Math.PI / 2, 0, 0]);
  const s = Math.sign(z) || 1, out = s * (w / 2 + (dual ? 0.16 : 0) + 0.005);
  add(g, new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.02, 18), toon(0xd8d4c8), [0, 0, out], [Math.PI / 2, 0, 0]);
  add(g, new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.05, 10), CHROME, [0, 0, out], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(g, new THREE.BoxGeometry(0.05, 0.05, 0.03), FRAME, [Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, out]); }
  return g;
}
// guardabarros redondo y separado (perfil en x-y, extruido en z)
function fender(parent, mat, cx, r, z0, w, len = 1.6, top = 1.45) {
  const s = new THREE.Shape(), a = Math.asin(Math.min(0.95, (0.85 - r) / (r + 0.12)));
  const R = r + 0.12, back = cx - len * 0.48, front = cx + len * 0.52;
  s.moveTo(back, 0.8); s.lineTo(back, top - 0.2); s.quadraticCurveTo(back + 0.25, top, cx + 0.1, top);
  s.quadraticCurveTo(front, top - 0.02, front, 0.95); s.lineTo(front, 0.82); s.lineTo(cx + R * Math.cos(a), 0.82);
  s.absarc(cx, r, R, a, Math.PI - a, false); s.lineTo(back, 0.8);
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 14 });
  g.translate(0, 0, z0); return add(parent, g, mat);
}
// frente + cabina redondeada de los años 50 (sirve para camión y pickup)
function front50(b, paint, o) {
  const { wr, fx, cabX, cabW } = o; // radio de rueda, eje delantero, inicio de cabina (atrás), ancho cabina
  const hoodTop = wr + 1.05, cab0 = cabX, cab1 = cabX + 1.35;
  // capó
  add(b, rbox(fx + 0.95 - cab1, 0.55, 1.15, 0.2), paint, [(cab1 + fx + 0.95) / 2, hoodTop - 0.25, 0]);
  add(b, new THREE.BoxGeometry(fx + 0.9 - cab1, 0.03, 0.05), CHROME, [(cab1 + fx + 0.9) / 2, hoodTop + 0.03, 0]);
  // parrilla cromada con barras horizontales
  const gx = fx + 0.97;
  add(b, rbox(0.1, 0.6, 1.25, 0.05), CHROME, [gx, hoodTop - 0.45, 0]);
  for (let i = 0; i < 4; i++) add(b, new THREE.BoxGeometry(0.04, 0.05, 1.05), DARKG, [gx + 0.05, hoodTop - 0.66 + i * 0.13, 0]);
  // guardabarros delanteros con faros redondos
  for (const sz of [-1, 1]) {
    const z0 = sz > 0 ? cabW / 2 - 0.42 : -cabW / 2 - 0.02;
    fender(b, paint, fx, wr, z0, 0.44, 1.7, hoodTop - 0.12);
    const hz = sz * (cabW / 2 - 0.2);
    add(b, new THREE.CylinderGeometry(0.15, 0.15, 0.08, 18), CHROME, [fx + 0.86, hoodTop - 0.34, hz], [0, 0, Math.PI / 2]);
    add(b, new THREE.CylinderGeometry(0.12, 0.12, 0.04, 18), HEAD, [fx + 0.91, hoodTop - 0.34, hz], [0, 0, Math.PI / 2]);
  }
  // paragolpes cromado
  add(b, rbox(0.18, 0.2, cabW + 0.2, 0.06), CHROME, [fx + 1.05, 0.72, 0]);
  // cabina: perfil lateral extruido (techo redondo, parabrisas inclinado)
  const s = new THREE.Shape(), y0 = 0.85, y1 = hoodTop + 0.85;
  s.moveTo(cab0, y0); s.lineTo(cab0, y1 - 0.18); s.quadraticCurveTo(cab0 + 0.02, y1, cab0 + 0.3, y1);
  s.lineTo(cab1 - 0.45, y1); s.quadraticCurveTo(cab1 - 0.28, y1, cab1 - 0.12, y1 - 0.25);
  s.lineTo(cab1 + 0.08, hoodTop - 0.05); s.lineTo(cab1 + 0.08, y0); s.lineTo(cab0, y0);
  const d = cabW - 0.12, g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -d / 2); add(b, g, paint);
  const glass = DARKG, wy0 = hoodTop + 0.02, wy1 = y1 - 0.12;
  // parabrisas (dos placas inclinadas) y ventanillas laterales
  const wsA = Math.atan2(cab1 + 0.08 - (cab1 - 0.12), (y1 - 0.25) - (hoodTop - 0.05));
  add(b, new THREE.BoxGeometry(0.03, wy1 - wy0 - 0.05, d - 0.15), glass, [cab1 + 0.075, (wy0 + wy1) / 2 - 0.05, 0], [0, 0, wsA]);
  add(b, new THREE.BoxGeometry(0.05, wy1 - wy0, 0.05), paint, [cab1 + 0.08, (wy0 + wy1) / 2 - 0.05, 0], [0, 0, wsA]);
  for (const sz of [-1, 1]) {
    const z = sz * (cabW / 2 + 0.005);
    add(b, new THREE.BoxGeometry(0.72, wy1 - wy0 - 0.06, 0.02), glass, [cab0 + 0.62, (wy0 + wy1) / 2 - 0.02, z]);
    add(b, new THREE.BoxGeometry(0.2, wy1 - wy0 - 0.1, 0.02), glass, [cab0 + 0.17, (wy0 + wy1) / 2 - 0.02, z]);
    // puerta: contorno, manija
    add(b, new THREE.BoxGeometry(0.025, hoodTop - y0 - 0.05, 0.02), FRAME, [cab1 - 0.05, (y0 + hoodTop) / 2, z + sz * 0.005]);
    add(b, new THREE.BoxGeometry(0.025, hoodTop - y0 - 0.05, 0.02), FRAME, [cab0 + 0.32, (y0 + hoodTop) / 2, z + sz * 0.005]);
    add(b, new THREE.BoxGeometry(0.14, 0.035, 0.04), CHROME, [cab0 + 0.45, hoodTop - 0.12, z + sz * 0.02]);
    // estribo
    add(b, new THREE.BoxGeometry(cab1 - cab0 + 0.1, 0.05, 0.26), FRAME, [(cab0 + cab1) / 2, 0.62, sz * (cabW / 2 + 0.1)]);
    // espejo
    add(b, new THREE.BoxGeometry(0.03, 0.03, 0.22), FRAME, [cab1 - 0.1, hoodTop + 0.15, sz * (cabW / 2 + 0.1)]);
    add(b, new THREE.BoxGeometry(0.04, 0.16, 0.12), CHROME, [cab1 - 0.1, hoodTop + 0.2, sz * (cabW / 2 + 0.22)]);
  }
  // luneta trasera
  add(b, new THREE.BoxGeometry(0.02, 0.3, 1.0), glass, [cab0 - 0.065, y1 - 0.35, 0]);
  return { y1, hoodTop, cab0, cab1 };
}

// Camión de los 50 con carrocería de madera (transporte de obreros / carga)
export function truck50(color = 0xe9e2cc, o = {}) {
  const root = new THREE.Group(), b = new THREE.Group(); root.add(b);
  const paint = toon(color), wr = 0.5, fx = 2.2, rx = -1.75, cabW = 2.05;
  add(b, new THREE.BoxGeometry(6.6, 0.22, 0.95), FRAME, [-0.3, 0.75, 0]);
  const f = front50(b, paint, { wr, fx, cabX: 0.0, cabW });
  const wheels = [wheel(b, fx, wr, -0.88), wheel(b, fx, wr, 0.88), wheel(b, rx, wr, -0.8, 0.26, true), wheel(b, rx, wr, 0.8, 0.26, true)];
  // carrocería de madera: piso, tablas horizontales y estacas verticales
  const bx0 = -3.75, bx1 = -0.12, bw = 2.35, fl = 1.28, hh = o.sideH ?? 1.05, L = bx1 - bx0;
  add(b, new THREE.BoxGeometry(L, 0.12, bw), WOOD[1], [(bx0 + bx1) / 2, fl, 0]);
  add(b, new THREE.BoxGeometry(L, 0.18, 0.35), FRAME, [(bx0 + bx1) / 2, fl - 0.15, -0.5]);
  add(b, new THREE.BoxGeometry(L, 0.18, 0.35), FRAME, [(bx0 + bx1) / 2, fl - 0.15, 0.5]);
  const boards = [0.18, 0.5, 0.82].filter(y => y < hh);
  for (const sz of [-1, 1]) {
    boards.forEach((y, i) => add(b, new THREE.BoxGeometry(L, 0.2, 0.06), WOOD[i % 3], [(bx0 + bx1) / 2, fl + y, sz * bw / 2]));
    add(b, new THREE.BoxGeometry(L + 0.1, 0.09, 0.1), WOOD[2], [(bx0 + bx1) / 2, fl + hh, sz * bw / 2]);
    for (let i = 0; i <= 5; i++) add(b, new THREE.BoxGeometry(0.1, hh + 0.12, 0.1), STAKE, [bx0 + 0.05 + i * (L - 0.1) / 5, fl + hh / 2, sz * (bw / 2 + 0.06)]);
  }
  // frente de la caja (más alto) y puerta trasera
  for (let i = 0; i < 4; i++) add(b, new THREE.BoxGeometry(0.06, 0.2, bw), WOOD[i % 3], [bx1, fl + 0.18 + i * 0.32, 0]);
  for (const sz of [-1, 1]) add(b, new THREE.BoxGeometry(0.1, hh + 0.4, 0.1), STAKE, [bx1, fl + (hh + 0.4) / 2, sz * (bw / 2 - 0.05)]);
  boards.forEach((y, i) => add(b, new THREE.BoxGeometry(0.06, 0.2, bw), WOOD[(i + 1) % 3], [bx0, fl + y, 0]));
  for (const sz of [-1, 1]) add(b, new THREE.BoxGeometry(0.12, 0.1, 0.18), TAIL, [bx0 - 0.04, fl - 0.18, sz * (bw / 2 - 0.15)]);
  // guardabarros traseros simples
  for (const sz of [-1, 1]) add(b, new THREE.BoxGeometry(1.3, 0.05, 0.55), FRAME, [rx, wr * 2 + 0.12, sz * 0.95]);
  return { root, body: b, wheels, floor: fl, bed: [bx0, bx1, bw], cab: f, L: 7.2 };
}

// Pickup de los 50 tipo "stepside": caja de acero angosta y guardabarros traseros salientes
export function pickup50(color = 0x5d7f9a) {
  const root = new THREE.Group(), b = new THREE.Group(); root.add(b);
  const paint = toon(color), wr = 0.4, fx = 1.75, rx = -1.35, cabW = 1.85;
  add(b, new THREE.BoxGeometry(4.8, 0.18, 0.9), FRAME, [-0.25, 0.6, 0]);
  const f = front50(b, paint, { wr, fx, cabX: -0.05, cabW });
  const wheels = [wheel(b, fx, wr, -0.8, 0.24), wheel(b, fx, wr, 0.8, 0.24), wheel(b, rx, wr, -0.8, 0.24), wheel(b, rx, wr, 0.8, 0.24)];
  const bx0 = -2.55, bx1 = -0.18, bw = 1.4, fl = 0.95, L = bx1 - bx0;
  add(b, new THREE.BoxGeometry(L, 0.08, bw), WOOD[1], [(bx0 + bx1) / 2, fl, 0]);
  for (const sz of [-1, 1]) {
    add(b, rbox(L, 0.5, 0.06, 0.02), paint, [(bx0 + bx1) / 2, fl + 0.25, sz * bw / 2]);
    add(b, new THREE.BoxGeometry(L + 0.04, 0.05, 0.1), paint, [(bx0 + bx1) / 2, fl + 0.52, sz * bw / 2]);
    fender(b, paint, rx, wr, sz > 0 ? bw / 2 : -bw / 2 - 0.36, 0.36, 1.25, 1.12);
  }
  add(b, rbox(0.06, 0.5, bw, 0.02), paint, [bx0, fl + 0.25, 0]);
  add(b, rbox(0.06, 0.5, bw, 0.02), paint, [bx1, fl + 0.25, 0]);
  for (const sz of [-1, 1]) add(b, new THREE.BoxGeometry(0.08, 0.14, 0.1), TAIL, [bx0 - 0.05, fl + 0.3, sz * (bw / 2 + 0.06)]);
  add(b, new THREE.BoxGeometry(0.12, 0.12, bw + 0.3), CHROME, [bx0 - 0.08, 0.6, 0]);
  return { root, body: b, wheels, floor: fl, bed: [bx0, bx1, bw], cab: f, L: 4.9 };
}

// Jeep militar de época: carrocería recta, parrilla de ranuras verticales, faros redondos,
// guardabarros planos, parabrisas rebatible y rueda de auxilio atrás. Sin techo.
export function jeep50(color = 0x6b7a45) {
  const root = new THREE.Group(), b = new THREE.Group(); root.add(b);
  const paint = toon(color), wr = 0.38, fx = 1.0, rx = -1.0;
  const wheels = [wheel(b, fx, wr, -0.68, 0.24), wheel(b, fx, wr, 0.68, 0.24), wheel(b, rx, wr, -0.68, 0.24), wheel(b, rx, wr, 0.68, 0.24)];
  add(b, new THREE.BoxGeometry(3.1, 0.15, 0.8), FRAME, [0, 0.48, 0]);
  // tina
  add(b, rbox(2.05, 0.6, 1.28, 0.05), paint, [-0.55, 0.85, 0]);
  add(b, new THREE.BoxGeometry(1.85, 0.03, 1.1), toon(0x3d4430, { noLine: true }), [-0.55, 1.16, 0]);
  // capó y parrilla
  add(b, rbox(1.1, 0.42, 1.18, 0.04), paint, [0.98, 1.0, 0]);
  add(b, new THREE.BoxGeometry(0.08, 0.6, 1.12), paint, [1.55, 0.92, 0]);
  for (let i = 0; i < 9; i++) add(b, new THREE.BoxGeometry(0.04, 0.38, 0.045), DARKG, [1.6, 0.92, -0.32 + i * 0.08]);
  for (const sz of [-1, 1]) {
    add(b, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16), CHROME, [1.6, 1.05, sz * 0.45], [0, 0, Math.PI / 2]);
    add(b, new THREE.CylinderGeometry(0.085, 0.085, 0.03, 16), HEAD, [1.64, 1.05, sz * 0.45], [0, 0, Math.PI / 2]);
    // guardabarros planos delanteros y traseros
    add(b, new THREE.BoxGeometry(0.95, 0.05, 0.3), paint, [1.15, 0.86, sz * 0.72]);
    add(b, new THREE.BoxGeometry(0.75, 0.05, 0.25), paint, [-1.0, 0.86, sz * 0.72]);
    // asientos
    add(b, rbox(0.4, 0.12, 0.42, 0.04), toon(0x4a3a2a), [0.0, 1.17, sz * 0.3]);
    add(b, rbox(0.1, 0.45, 0.42, 0.04), toon(0x4a3a2a), [-0.22, 1.4, sz * 0.3]);
  }
  add(b, new THREE.BoxGeometry(0.14, 0.14, 1.5), FRAME, [1.65, 0.55, 0]);
  // parabrisas con marco
  const ws = new THREE.Group(); ws.position.set(0.42, 1.22, 0); b.add(ws); ws.rotation.z = 0.12;
  add(ws, new THREE.BoxGeometry(0.06, 0.06, 1.25), paint, [0, 0, 0]); add(ws, new THREE.BoxGeometry(0.06, 0.06, 1.25), paint, [0, 0.55, 0]);
  for (const sz of [-1, 1]) add(ws, new THREE.BoxGeometry(0.06, 0.6, 0.06), paint, [0, 0.28, sz * 0.6]);
  add(ws, new THREE.BoxGeometry(0.02, 0.48, 1.12), toon(0x9fc4d4, { transparent: true, opacity: 0.35, noLine: true }), [0, 0.28, 0]);
  // volante
  add(b, new THREE.TorusGeometry(0.15, 0.02, 6, 16), FRAME, [0.25, 1.38, -0.3], [0, Math.PI / 2, 0.5]);
  // rueda de auxilio
  add(b, new THREE.CylinderGeometry(wr, wr, 0.22, 20), BLACK, [-1.68, 0.92, 0.2], [0, 0, Math.PI / 2]);
  add(b, new THREE.CylinderGeometry(wr * 0.5, wr * 0.5, 0.24, 14), paint, [-1.68, 0.92, 0.2], [0, 0, Math.PI / 2]);
  for (const sz of [-1, 1]) add(b, new THREE.BoxGeometry(0.06, 0.1, 0.12), TAIL, [-1.6, 0.9, sz * 0.52]);
  return { root, body: b, wheels, floor: 1.2, L: 3.4 };
}
