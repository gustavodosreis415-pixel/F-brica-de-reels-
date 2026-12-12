// Tomas de mapa 3D (estilo "globo de Alaska"): Acre y el terremoto de 2024, São Paulo–Río, y "¿por qué ahí?".
import { THREE, W, H, clamp, lerp, sstep, ease, easeOut, toon, add } from './base.js';
import { basic } from './modelos.js';
import { lerpCam } from './mapa.js';

export const EPI = [-71.3, -7.4]; // epicentro aproximado (cerca de Tarauacá)

export function mapShots(ctx, map) {
  const { camera, g, project, labelAt, bigText, fitSize } = ctx;
  const U = map.U, M = map;
  const camAt = (a, b, w) => M.setCam(camera, lerpCam(a, b, w));
  const P = (lon, lat, up = 0.03) => M.world(lon, lat, up);
  const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);
  const eback = x => { x = clamp(x, 0, 1); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  function polyline(pts, k, color, width, dash, h = null) {
    const sp = pts.map(([lo, la]) => { if (h === null) return project(P(lo, la, 0.05)); const w = P(lo, la, 0); w.y = h; return project(w); });
    const n = Math.max(2, Math.floor(sp.length * clamp(k, 0, 1)));
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
    for (const [c, w] of [['#000', width + 8], [color, width]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); sp.slice(0, n).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    g.restore(); return sp[n - 1];
  }
  // línea recta interpolada (muchos puntos para que siga el relieve)
  const seg = (a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);

  // epicentro: pin rojo + ondas que se expanden
  const epi = new THREE.Group(); M.scene.add(epi);
  const pin = add(epi, new THREE.SphereGeometry(0.28, 20, 14), toon(0xe0262b), [0, 0.5, 0]);
  add(epi, new THREE.CylinderGeometry(0.05, 0.02, 0.5, 8), toon(0x7a1414), [0, 0.22, 0]);
  const waves = []; for (let i = 0; i < 3; i++) { const m = basic(0xff3b30, { transparent: true, opacity: 0.8, depthWrite: false }); const r = add(epi, new THREE.TorusGeometry(1, 0.07, 6, 64), m, [0, 0.08, 0], [Math.PI / 2, 0, 0]); r.castShadow = false; waves.push(r); }
  function showEpi(t, t0, lift = 0, s = 1) {
    epi.visible = t >= t0; if (!epi.visible) return;
    epi.position.copy(P(EPI[0], EPI[1], 0.02)); epi.position.y += 0; epi.scale.setScalar(s);
    const k = easeOut((t - t0) / 0.35); pin.scale.setScalar(k);
    waves.forEach((r, i) => { const u = ((t - t0) * 0.8 + i / 3) % 1; r.scale.setScalar(0.3 + u * 3.2); r.material.opacity = 0.85 * (1 - u) * k; });
  }
  // pines de ciudades
  const pins = [0, 1].map(() => { const gp = new THREE.Group(); M.scene.add(gp); add(gp, new THREE.SphereGeometry(0.12, 16, 12), toon(0xffd60a), [0, 0.32, 0]); add(gp, new THREE.CylinderGeometry(0.025, 0.01, 0.3, 8), toon(0x333333), [0, 0.15, 0]); return gp; });

  M.scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 1.6)); { const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(-5, 10, 6); M.scene.add(d); }
  function base(t) { M.reset(); U.uTime.value = t; epi.visible = false; pins.forEach(p => p.visible = false); }
  const S = [];

  // ---- "En enero de 2024, ahí en el Acre, hubo un terremoto de magnitud 6,6."
  S.push({
    t0: 11.84,
    render(t, lt) {
      base(t);
      camAt({ lon: -60, lat: -14, dist: 62, pitch: 1.15, yaw: 0.0 }, { lon: -70.0, lat: -8.6, dist: 15, pitch: 0.95, yaw: 0.3 }, ease(lt / 3.4));
      U.uBol.value = 0.5; U.uDim.value = 0.25; U.uBorder.value = 0.6;
      U.uLit.value = 1; U.uLitMix.value = 1; U.uLG.value = 1.1 * eback((t - 13.4) / 0.8) + (t > 15.5 ? 0.12 * Math.sin((t - 15.5) * 30) * Math.exp(-(t - 15.5) * 3) : 0);
      showEpi(t, 14.3, 0, 0.8);
      if (epi.visible) epi.position.y += U.uLG.value * 0.98;
      return M.scene;
    },
    overlay(t) {
      labelAt('BRASIL', P(-52, -11), 0, -90, fadeIn(t, 12.0) * (1 - fadeIn(t, 13.3)));
      labelAt('ACRE', P(-70.2, -9.6, U.uLG.value), 150, 190, fadeIn(t, 13.5), { color: '#ffb15c' });
      labelAt('PERÚ', P(-75.5, -10.5), -90, 120, fadeIn(t, 13.8) * 0.9);
      if (epi.visible) labelAt('EPICENTRO', P(EPI[0], EPI[1], U.uLG.value + 0.5), -150, 230, fadeIn(t, 14.6), { color: '#ff6b5e' });
    },
  });

  // ---- "Para que te des una idea, es más hondo que la distancia entre São Paulo y Río de Janeiro..."
  const SP = [-46.63, -23.55], RJ = [-43.2, -22.9];
  S.push({
    t0: 24.72,
    render(t, lt) {
      base(t);
      camAt({ lon: -45.5, lat: -21.0, dist: 30, pitch: 1.2, yaw: 0.0 }, { lon: -44.9, lat: -23.0, dist: 12.5, pitch: 1.0, yaw: 0.15 }, ease(lt / 2.6));
      U.uBol.value = 0.5; U.uBorder.value = 0.6;
      pins.forEach((p, i) => { const c = i ? RJ : SP; p.visible = t > 24.9 + i * 0.25; p.position.copy(P(c[0], c[1], 0.02)); p.scale.setScalar(easeOut((t - 24.9 - i * 0.25) / 0.3) * 2.2); });
      return M.scene;
    },
    overlay(t) {
      labelAt('SÃO PAULO', P(SP[0], SP[1], 0.6), -60, 160, fadeIn(t, 25.2));
      labelAt('RÍO DE JANEIRO', P(RJ[0], RJ[1], 0.6), 40, -190, fadeIn(t, 25.5));
      if (t > 26.0) {
        const e = polyline(seg(SP, RJ), ease((t - 26.0) / 0.9), '#FFD60A', 12, null, 0.75);
        if (t > 26.9) { const [x, y] = project(P(-44.9, -23.2, 0.45)); ctx.label('≈ 360 km', x, y + 120, x, y + 10, fadeIn(t, 26.9), { size: 56, color: '#FFD60A' }); }
      }
    },
  });

  // ---- "¿Y por qué tiembla ahí?" — la fosa del Pacífico donde la placa de Nazca se hunde
  const FOSA = [[-79.8, 3], [-81.6, -4], [-79.2, -10], [-76.6, -15], [-72.6, -19.5], [-71.6, -25], [-72.4, -33], [-74.4, -40], [-75.8, -46]];
  S.push({
    t0: 35.2,
    render(t, lt) {
      base(t);
      camAt({ lon: -71, lat: -12, dist: 44, pitch: 1.05, yaw: 0 }, { lon: -72, lat: -14, dist: 38, pitch: 0.95, yaw: -0.1 }, ease(lt / 1.4));
      U.uBol.value = 0.5; U.uDim.value = 0.2; U.uLit.value = 1; U.uLitMix.value = 1; U.uLG.value = 1.1 + 0.05 * Math.sin(t * 5);
      showEpi(t, 35.2, 0, 1.3); if (epi.visible) epi.position.y += U.uLG.value * 0.98;
      return M.scene;
    },
    overlay(t) {
      if (t > 35.4) polyline(FOSA, ease((t - 35.4) / 0.7), '#ff3b30', 10, [26, 18]);
      labelAt('¿POR QUÉ AHÍ?', P(EPI[0], EPI[1], 1.6), 170, -200, fadeIn(t, 35.5), { size: 44, color: '#FFD60A' });
      labelAt('PLACA DE NAZCA', P(-80, -18), 90, 200, fadeIn(t, 35.9), { color: '#9cc6ea' });
      // flechitas: Nazca empuja hacia el continente
      if (t > 35.9) for (const [lo, la] of [[-82.5, -11], [-77, -20], [-78, -29]]) {
        const a = project(P(lo, la, 0.05)), b = project(P(lo + 3.6, la + 0.3, 0.05));
        const k = ((t - 35.9) * 1.2) % 1, x0 = lerp(a[0], b[0], k * 0.6), y0 = lerp(a[1], b[1], k * 0.6), x1 = lerp(a[0], b[0], 0.4 + k * 0.6), y1 = lerp(a[1], b[1], 0.4 + k * 0.6);
        ctx.arrow(x0, y0, x1, y1, '#ffffff', fadeIn(t, 35.9));
      }
    },
  });
  return S;
}
