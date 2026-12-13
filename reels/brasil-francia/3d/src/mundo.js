// Piezas de mundo low-poly reutilizables: árboles, edificios, barcos, banderas, sombrillas, mar.
import { THREE, toon, add, V, rng, canvasTex, clamp } from './base.js';
import { basic, rbox, bar } from './modelos.js';

export function tree(parent, x, z, s = 1, R = Math.random) {
  const trunkM = toon(0x7a5536), leafM = [toon(0x4f9a3e), toon(0x5fae48), toon(0x3f8a3a)][Math.floor(R() * 3)];
  add(parent, new THREE.CylinderGeometry(0.13 * s, 0.18 * s, 2.6 * s, 8), trunkM, [x, 1.3 * s, z]);
  add(parent, new THREE.IcosahedronGeometry(1.5 * s, 1), leafM, [x, 3.4 * s, z]);
  add(parent, new THREE.IcosahedronGeometry(1.05 * s, 1), leafM, [x + 0.9 * s, 3.0 * s, z + 0.4 * s]);
  add(parent, new THREE.IcosahedronGeometry(1.0 * s, 1), leafM, [x - 0.7 * s, 3.9 * s, z - 0.3 * s]);
}
export function palm(parent, x, z, s = 1) {
  const tr = toon(0x8a6a44), lf = toon(0x3f9a45);
  for (let i = 0; i < 6; i++) add(parent, new THREE.CylinderGeometry(0.12 * s, 0.15 * s, 0.7 * s, 7), tr, [x + i * 0.04 * s, 0.35 * s + i * 0.68 * s, z], [0, 0, -0.05]);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2; const p = new THREE.Group(); p.position.set(x + 0.25 * s, 4.2 * s, z); p.rotation.y = a; parent.add(p);
    add(p, new THREE.BoxGeometry(2.0 * s, 0.05 * s, 0.45 * s), lf, [1.0 * s, -0.35 * s, 0], [0, 0, -0.4]);
  }
}
const facadeCache = {};
function facade(fl) {
  if (facadeCache[fl]) return facadeCache[fl];
  return facadeCache[fl] = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f7f3ec'; g.fillRect(0, 0, w, h); const fh = h / fl;
    for (let f = 0; f < fl; f++) {
      const y0 = h - (f + 1) * fh; g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y0 + fh - 6, w, 6);
      for (let i = 0; i < 3; i++) {
        const x = w * (0.1 + i * 0.3);
        g.fillStyle = f === 0 && i === 0 ? '#5a3d2a' : '#3d5872'; g.fillRect(x, y0 + fh * 0.25, w * 0.2, fh * (f === 0 && i === 0 ? 0.75 : 0.45));
        g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(x, y0 + fh * 0.25, w * 0.2, fh * 0.45);
        g.strokeStyle = '#1a1a1a'; g.lineWidth = 2; g.strokeRect(x - 2, y0 + fh * 0.25 - 2, w * 0.2 + 4, fh * 0.45 + 4);
      }
    }
  });
}
export const PAL = [0xf2a48a, 0x9fd8c4, 0xf6d77e, 0x9cc6ea, 0xf3e6cf, 0xd98e62, 0xc9b3e0, 0xb8dc8f, 0xf0bfc8];
// edificio con fachada en +z (rotar con ry)
export function building(parent, x, z, wx, wz, fl, col, ry = 0, roof = 'flat') {
  const h = fl * 3.2 + 0.4; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const wall = toon(col), fac = toon(col, { map: facade(fl) }), rf = toon(0x9a958c);
  const m = new THREE.Mesh(new THREE.BoxGeometry(wx, h, wz), [wall, wall, rf, wall, fac, fac]);
  m.position.y = h / 2; m.castShadow = m.receiveShadow = true; g.add(m);
  if (roof === 'tile') {
    const s = new THREE.Shape(); s.moveTo(-wz / 2 - 0.3, 0); s.lineTo(wz / 2 + 0.3, 0); s.lineTo(0, 1.6); s.lineTo(-wz / 2 - 0.3, 0);
    const ge = new THREE.ExtrudeGeometry(s, { depth: wx + 0.4, bevelEnabled: false }); ge.translate(0, 0, -(wx + 0.4) / 2);
    add(g, ge, toon(0xb8553a), [0, h, 0], [0, Math.PI / 2, 0]);
  } else add(g, new THREE.BoxGeometry(wx + 0.2, 0.4, wz + 0.2), toon(0xe9e4da), [0, h + 0.2, 0]);
  return g;
}
// bandera rectangular animada: franjas horizontales [colores] (de arriba a abajo); devuelve {group, cloth, update(t)}
export function flag(stripes, w = 1.5, h = 1.0, o = {}) {
  const tex = canvasTex(300, 200, (g, W, H) => {
    stripes.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * H / stripes.length, W, H / stripes.length + 1); });
    if (o.draw) o.draw(g, W, H);
  });
  const geo = new THREE.PlaneGeometry(w, h, 16, 6);
  const m = toon(0xffffff, { map: tex, side: THREE.DoubleSide }); m.userData.outlineParameters = { thickness: 0.002, color: [0, 0, 0], alpha: 1 };
  const cloth = new THREE.Mesh(geo, m); cloth.castShadow = true;
  const grp = new THREE.Group(); cloth.position.x = w / 2; grp.add(cloth);
  const base = geo.attributes.position.array.slice();
  return {
    group: grp, cloth, update(t, amp = 1) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3] + w / 2; p.setZ(i, Math.sin(x * 4 - t * 7) * 0.09 * x * amp + Math.sin(x * 2.3 - t * 3.1) * 0.04 * x * amp); }
      p.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}
// Bolivia: rojo, amarillo, verde. Chile: blanco/rojo con cantón azul y estrella.
export const flagBolivia = (w, h) => flag(['#d52b1e', '#f9e300', '#007934'], w, h);
export const flagChile = (w, h) => flag(['#ffffff', '#d52b1e'], w, h, {
  draw(g, W, H) {
    g.fillStyle = '#0039a6'; g.fillRect(0, 0, H / 2, H / 2); g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? H * 0.045 : H * 0.11; g.lineTo(H / 4 + Math.cos(a) * r, H / 4 + Math.sin(a) * r); } g.fill();
  },
});
export function pole(parent, x, z, h = 7) {
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  add(g, new THREE.CylinderGeometry(0.06, 0.08, h, 8), toon(0xdedede), [0, h / 2, 0]);
  add(g, new THREE.SphereGeometry(0.12, 10, 8), toon(0xd9b13a), [0, h + 0.1, 0]);
  return g;
}
export function umbrella(parent, x, z, cols, R) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = (R() - 0.5) * 0.25; parent.add(g);
  add(g, new THREE.CylinderGeometry(0.035, 0.035, 2.3, 6), toon(0xf2f2f2), [0, 1.15, 0]);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const m = toon(cols[i % cols.length], { side: THREE.DoubleSide });
    add(g, new THREE.ConeGeometry(1.3, 0.55, 3, 1, true, i / n * Math.PI * 2, Math.PI * 2 / n), m, [0, 2.4, 0]);
  }
  return g;
}
// velero de tres palos (s.XIX)
export function sailship(scale = 1, hullC = 0x3a2a1e) {
  const g = new THREE.Group(); const hull = toon(hullC), wood = toon(0x8b5a2b), sail = toon(0xf4ecd8, { side: THREE.DoubleSide });
  const s = new THREE.Shape(); s.moveTo(-5, 1.6); s.lineTo(-4.4, 0); s.quadraticCurveTo(0, -0.8, 4.2, 0); s.lineTo(6, 1.9); s.lineTo(-5, 1.6);
  const ge = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 }); ge.translate(0, 0, -1.2);
  add(g, ge, hull); add(g, new THREE.BoxGeometry(10, 0.12, 2.5), wood, [0.3, 1.75, 0]);
  add(g, new THREE.BoxGeometry(10.6, 0.25, 2.7), toon(0xe9dcc0), [0.4, 1.2, 0]);
  for (const [x, h] of [[-2.6, 9], [0.6, 11], [3.6, 8.5]]) {
    add(g, new THREE.CylinderGeometry(0.11, 0.15, h, 8), wood, [x, 1.7 + h / 2, 0]);
    for (let k = 0; k < 3; k++) {
      const y = 3.5 + k * (h - 3) / 3, w = 4.0 - k * 0.9;
      add(g, new THREE.CylinderGeometry(0.05, 0.05, w + 0.4, 6), wood, [x, y + (h - 3) / 3 - 0.2, 0], [Math.PI / 2, 0, 0]);
      const sg = new THREE.PlaneGeometry(w, (h - 3) / 3 * 0.92, 4, 2); const pp = sg.attributes.position;
      for (let i = 0; i < pp.count; i++) pp.setZ(i, 0.35 * (1 - (2 * pp.getX(i) / w) ** 2));
      sg.computeVertexNormals();
      add(g, sg, sail, [x + 0.12, y + (h - 3) / 6, 0], [0, Math.PI / 2, 0]);
    }
  }
  add(g, new THREE.CylinderGeometry(0.06, 0.06, 4, 6), wood, [7.2, 2.6, 0], [0, 0, -1.1]);
  g.scale.setScalar(scale); return g;
}
// barco a vapor de guerra (acorazado s.XIX): casco gris, chimeneas, cañones
export function ironclad(scale = 1, col = 0x5d6670) {
  const g = new THREE.Group(); const hull = toon(col), dark = toon(0x2b2f35), deck = toon(0x9b7b52);
  const s = new THREE.Shape(); s.moveTo(-6, 1.8); s.lineTo(-5.6, 0); s.quadraticCurveTo(0, -0.7, 5.8, 0); s.lineTo(7, 1.8); s.lineTo(-6, 1.8);
  const ge = new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 }); ge.translate(0, 0, -1.3);
  add(g, ge, hull); add(g, new THREE.BoxGeometry(12, 0.12, 2.8), deck, [0.5, 1.95, 0]);
  add(g, rbox(4, 1.3, 2.2, 0.2), hull, [0, 2.6, 0]);
  add(g, rbox(1.6, 0.9, 1.6, 0.15), dark, [0.8, 3.6, 0]);
  for (const x of [-1.1, 0.4]) { add(g, new THREE.CylinderGeometry(0.42, 0.45, 2.8, 12), toon(0x1f2226), [x, 4.4, 0]); add(g, new THREE.CylinderGeometry(0.46, 0.46, 0.25, 12), toon(0xd8c48a), [x, 5.5, 0]); }
  for (const x of [-3.5, 3.5]) { add(g, new THREE.CylinderGeometry(0.7, 0.8, 0.7, 12), dark, [x, 2.35, 0]); add(g, new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), dark, [x + Math.sign(x) * 1.2, 2.45, 0], [0, 0, Math.PI / 2]); }
  add(g, new THREE.CylinderGeometry(0.08, 0.1, 7, 8), toon(0x6b4a2a), [2.6, 5, 0]);
  g.scale.setScalar(scale); return g;
}
// humo: grupo de esferas que suben
export function smoke(parent, x, y, z, n = 8, col = 0x3b3b3b) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); const m = toon(col, { transparent: true, opacity: 0.85, noLine: true });
  const parts = []; for (let i = 0; i < n; i++) { const s = add(g, new THREE.IcosahedronGeometry(0.5, 1), m, [0, 0, 0]); s.castShadow = false; parts.push(s); }
  return { g, update(t, sp = 1) { parts.forEach((p, i) => { const k = ((t * 0.35 * sp + i / n) % 1); p.position.set(-k * 3.5, k * 4.5, Math.sin(i * 3) * k); p.scale.setScalar(0.5 + k * 1.6); }); } };
}
// mar animado (malla con olas, color por profundidad)
export function sea(parent, w, d, seg, o = {}) {
  const geo = new THREE.PlaneGeometry(w, d, seg, seg); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, cols = []; const deep = new THREE.Color(o.deep ?? 0x0f6fb0), shallow = new THREE.Color(o.shallow ?? 0x29d3c8);
  for (let i = 0; i < p.count; i++) { const k = clamp((o.shoreDist ? o.shoreDist(p.getX(i), p.getZ(i)) : 0) / (o.grad ?? 40), 0, 1); const c = shallow.clone().lerp(deep, k); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = toon(0xffffff, { noLine: true }); m.vertexColors = true;
  const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; parent.add(mesh);
  const base = p.array.slice();
  return {
    mesh, update(t, amp = 1) {
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; p.setY(i, (Math.sin(x * 0.35 + t * 1.6) * 0.12 + Math.sin(z * 0.5 - t * 1.1 + x * 0.2) * 0.1) * amp); }
      p.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}
