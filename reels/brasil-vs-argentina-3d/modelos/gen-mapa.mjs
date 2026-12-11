import fs from 'fs';
import * as topojson from 'topojson-client';
const world = JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-110m.json'));
const fc = topojson.feature(world, world.objects.countries);
const C = Math.cos(15 * Math.PI / 180);
const P = ([lon, lat]) => [+((lon + 58) * C).toFixed(3), +(lat + 18).toFixed(3)];
const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
// simplificar: distancia mínima entre vértices (low poly)
const simp = (r, d) => { const o = [r[0]]; for (const p of r) { const q = o[o.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= d) o.push(p); } return o; };
const inside = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) != (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
let out = [], polys = {}, n = 0;
const ids = { '076': 'brasil', '032': 'argentina' };
for (const f of fc.features) {
  const g = f.geometry; if (!g) continue;
  const mp = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  for (const poly of mp) {
    const ring = poly[0];
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cy = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    if (cx < -82 || cx > -33 || cy > 12.6 || cy < -56) continue;
    if (f.id === '591' && cx < -79) {} // Panamá: se queda, se ve en el borde
    let r = simp(ring.slice(0, -1).map(P), 0.05);
    if (r.length < 4) continue;
    if (Math.abs(area(r)) < 0.6) continue;
    if (area(r) < 0) r.reverse();
    const name = ids[f.id] || 'resto';
    (polys[name] ||= []).push(r);
  }
}
let s = '';
for (const [name, list] of Object.entries(polys)) {
  list.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  list.forEach((r, i) => {
    const nm = name === 'resto' ? `resto_${i}` : (i ? `${name}_${i}` : name);
    const col = name === 'brasil' ? '(0.20, 0.72, 0.33)' : name === 'argentina' ? '(0.42, 0.72, 0.98)' : '(0.86, 0.80, 0.66)';
    s += `${nm} = extrude2d([${r.map(p => `(${p[0]}, ${p[1]})`).join(', ')}], 0, 1) | mat("${name}", color=${col}, roughness=0.9)\n`;
  });
}
// árboles en la Amazonía y montañas en los Andes argentinos (posiciones calculadas sobre el polígono)
const br = polys.brasil[0], ar = polys.argentina[0];
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
let arb = [], mon = [];
for (let i = 0; arb.length < 70 && i < 5000; i++) { const p = [(-74 + 30 * rnd(i, 1) + 58) * C, -10 + 14 * rnd(i, 2) + 18]; if (inside(p, br)) arb.push(p); }
for (let i = 0; mon.length < 26 && i < 5000; i++) { const lat = -24 - 26 * rnd(i, 3); const p = [(-71.5 + 2.2 * rnd(i, 4) + 58) * C, lat + 18]; if (inside(p, ar)) mon.push(p); }
s += `_arbol = cone(0.42, 0.0, 1.3, segs=5) | move(0, 0, 0.75) | add(cyl(0.1, 0.3, segs=4) | move(0, 0, 0.15))\n`;
s += `_arbolm = _arbol | mat("selva", color=(0.08, 0.45, 0.2), roughness=0.9)\narboles = inst(_arbolm, at=[${arb.map(p => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)}, 1)`).join(', ')}], group="arboles")\n`;
s += `_monte = cone(0.9, 0.0, 1.6, segs=4)\n`;
s += `_montem = _monte | mat("roca", color=(0.55, 0.52, 0.5), roughness=0.9)\nandes = inst(_montem, at=[${mon.map(p => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)}, 0.95)`).join(', ')}], group="andes")\n`;
fs.writeFileSync('glb/mapa.sculta', s);
console.log(Object.fromEntries(Object.entries(polys).map(([k, v]) => [k, v.length + ' polys, ' + v.reduce((a, r) => a + r.length, 0) + ' pts'])), arb.length, mon.length);
// centroides útiles para la animación
const cen = r => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];
console.log('cen brasil', cen(br), 'argentina', cen(ar));
