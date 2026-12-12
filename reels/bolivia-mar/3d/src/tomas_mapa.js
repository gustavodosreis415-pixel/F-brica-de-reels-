// Tomas de mapa satelital 3D.
import { THREE, W, H, clamp, lerp, sstep, ease, easeOut } from './base.js';
import { lerpCam } from './mapa.js';

export function mapShots(ctx, map) {
  const { camera, g, project, label, labelAt, bigText, fitSize } = ctx;
  const U = map.U, M = map;
  // costa del litoral (río Loa → 25,4°S), de norte a sur
  const big = M.geo.countries.CHL.reduce((a, r) => r.length > a.length ? r : a);
  const coast = big.filter(([lon, lat]) => lat <= -21.45 && lat >= -25.4 && lon < -69.8).sort((a, b) => b[1] - a[1]);
  const camAt = (a, b, w) => M.setCam(camera, lerpCam(a, b, w));
  const bolUv = M.uvOf(-64.7, -17.0);
  const P = (lon, lat, up = 0.04) => M.world(lon, lat, up);
  const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);
  // polilínea proyectada (dibujada hasta la fracción k)
  function polyline(pts, k, color, width) {
    const sp = pts.map(([lo, la]) => project(P(lo, la, 0.06)));
    const n = Math.max(2, Math.floor(sp.length * k));
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [c, w] of [['#000', width + 8], [color, width]]) {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath(); sp.slice(0, n).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
    g.restore(); return sp;
  }
  function arrow2d(x0, y0, x1, y1, k, color = '#ff3b3b', w = 16, bend = 0.25) {
    // flecha curva gruesa, dibujada hasta k
    const mx = (x0 + x1) / 2 - (y1 - y0) * bend, my = (y0 + y1) / 2 + (x1 - x0) * bend;
    const pts = []; for (let i = 0; i <= 30 * k; i++) { const u = i / 30; pts.push([(1 - u) ** 2 * x0 + 2 * (1 - u) * u * mx + u * u * x1, (1 - u) ** 2 * y0 + 2 * (1 - u) * u * my + u * u * y1]); }
    if (pts.length < 2) return;
    g.save(); g.lineCap = 'round';
    for (const [c, lw] of [['#000', w + 8], [color, w]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    const [ex, ey] = pts[pts.length - 1], [px, py] = pts[pts.length - 2]; const a = Math.atan2(ey - py, ex - px), L = w * 2.6;
    g.fillStyle = color; g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath();
    g.moveTo(ex + Math.cos(a) * L * 0.6, ey + Math.sin(a) * L * 0.6); g.lineTo(ex + Math.cos(a + 2.4) * L, ey + Math.sin(a + 2.4) * L); g.lineTo(ex + Math.cos(a - 2.4) * L, ey + Math.sin(a - 2.4) * L); g.closePath(); g.stroke(); g.fill();
    g.restore();
  }
  function burst(x, y, r, a, seed = 0) {
    if (a <= 0) return; g.save(); g.globalAlpha = clamp(a, 0, 1); g.translate(x, y);
    for (const [c, k] of [['#000', 1.12], ['#ff8a1a', 1], ['#ffe14a', 0.6], ['#fff8d0', 0.28]]) {
      g.fillStyle = c; g.beginPath(); for (let i = 0; i < 20; i++) { const ang = i / 20 * Math.PI * 2 + seed; const rr = r * k * (i % 2 ? 0.55 : 1) * (0.85 + 0.15 * Math.sin(i * 7 + seed)); i ? g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : g.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); } g.closePath(); g.fill();
    }
    g.restore();
  }
  const S = [];
  // ---- 1) "Primera: tuvo 400 km de costa en el Pacífico, con puertos como Antofagasta"
  S.push({
    t0: 10.6,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      const k1 = ease(clamp(lt / 3.2, 0, 1)), k2 = ease(clamp((lt - 3.2) / 1.8, 0, 1));
      const A = { lon: -63, lat: -20, dist: 62, pitch: 1.35, yaw: 0.0 }, B = { lon: -67.5, lat: -21.5, dist: 22, pitch: 1.05, yaw: -0.35 }, C = { lon: -69.6, lat: -23.2, dist: 11, pitch: 0.85, yaw: -0.6 };
      lt < 3.2 ? camAt(A, B, k1) : camAt(B, C, k2);
      U.uBol.value = fadeIn(t, 11.3, 0.5); U.uLit.value = fadeIn(t, 11.5, 0.5); U.uDim.value = 0.6 * fadeIn(t, 11.3, 0.6);
      return M.scene;
    },
    overlay(t, lt) {
      labelAt('BOLIVIA', P(-64.5, -17), 0, -130, fadeIn(t, 11.5) * (1 - fadeIn(t, 14.0)));
      if (t > 11.9) { const k = ease(clamp((t - 11.9) / 0.8, 0, 1)); polyline(coast, k, '#FFD60A', 9); }
      labelAt('OCÉANO PACÍFICO', P(-74, -22.5), -40, 0, fadeIn(t, 13.3) * (1 - fadeIn(t, 14.5)), { size: 32 });
      labelAt('ANTOFAGASTA', P(-70.4, -23.65), -150, -260, fadeIn(t, 14.5));
    },
  });
  // ---- 2) "Cuando Bolivia nació, en 1825, su mapa llegaba hasta el océano por el desierto de Atacama"
  S.push({
    t0: 15.6,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      const A = { lon: -64, lat: -19, dist: 40, pitch: 1.5, yaw: 0.25 }, B = { lon: -66, lat: -20.5, dist: 30, pitch: 1.3, yaw: 0.0 }, C = { lon: -69.8, lat: -22.8, dist: 9, pitch: 0.55, yaw: -1.15 };
      lt < 2.3 ? camAt(A, B, ease(lt / 2.3)) : camAt(B, C, ease((lt - 2.3) / 3.1));
      U.uParch.value = 1 - sstep(17.9, 19.0, t);
      U.uRevC.value.copy(bolUv); U.uRev.value = lerp(0.0, 0.25, easeOut((t - 16.3) / 0.9)); if (t < 16.3) U.uRev.value = 0;
      U.uBol.value = 1; U.uLit.value = 1; U.uBorder.value = 0.35;
      return M.scene;
    },
    overlay(t, lt) {
      labelAt('DESIERTO DE ATACAMA', P(-69.3, -23.8), 60, -300, fadeIn(t, 19.6));
      labelAt('OCÉANO', P(-71.6, -22.0), -60, 190, fadeIn(t, 19.0) , { size: 32 });
    },
  });
  // ---- 3) "y estalló la Guerra del Pacífico contra Bolivia y Perú"
  S.push({
    t0: 31.68,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -69.5, lat: -21.0, dist: 26, pitch: 1.0, yaw: -0.5 }, { lon: -69.0, lat: -20.0, dist: 21, pitch: 0.95, yaw: -0.3 }, ease(lt / 2.7));
      U.uBol.value = 1; U.uLit.value = 1; U.uChi.value = 1; U.uPer.value = fadeIn(t, 33.7, 0.3); U.uDim.value = 0.45;
      return M.scene;
    },
    overlay(t, lt) {
      const ch = project(P(-70.5, -28.5)), lit = project(P(-69.6, -23.0)), pe = project(P(-70.6, -18.0));
      arrow2d(ch[0], ch[1], lit[0], lit[1], ease((t - 31.8) / 0.7), '#ff3b3b', 18, -0.3);
      arrow2d(lit[0] - 30, lit[1] - 20, pe[0], pe[1], ease((t - 33.5) / 0.7), '#ff3b3b', 15, -0.35);
      burst(lit[0], lit[1], 70 + 10 * Math.sin(t * 20), fadeIn(t, 32.3, 0.1) * (1 - fadeIn(t, 33.0, 0.3)), 1);
      burst(pe[0], pe[1] - 10, 60 + 10 * Math.sin(t * 22), fadeIn(t, 34.0, 0.1), 2);
      labelAt('CHILE', P(-70.2, -28.5), 160, 40, fadeIn(t, 31.8));
      labelAt('BOLIVIA', P(-65.5, -18.5), 30, -60, fadeIn(t, 33.3));
      labelAt('PERÚ', P(-72.5, -15.5), -40, -80, fadeIn(t, 33.8));
    },
  });
  // ---- 4) "su litoral para siempre: 120.000 km² con cobre y salitre"
  S.push({
    t0: 40.2,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -69.2, lat: -22.6, dist: 14, pitch: 1.25, yaw: 0.35 }, { lon: -69.3, lat: -23.2, dist: 10, pitch: 0.9, yaw: 0.65 }, ease(lt / 4.4));
      U.uBol.value = 1; U.uLit.value = 1; U.uChi.value = 0.8; U.uDim.value = 0.3;
      U.uWipe.value = lerp(0.485, 0.56, ease((t - 40.4) / 1.2)); // de norte (Loa) a sur (25,4°S)
      return M.scene;
    },
    overlay(t, lt) {
      labelAt('LITORAL', P(-69.9, -22.2), -170, -140, fadeIn(t, 40.4) * (1 - fadeIn(t, 43.3)));
      labelAt('COBRE', P(-68.9, -22.3), 170, -170, fadeIn(t, 43.55), { color: '#ffb36b' });
      labelAt('SALITRE', P(-69.7, -23.4), 180, 150, fadeIn(t, 43.95), { color: '#e8f6ff' });
    },
  });
  // ---- 5) "Y tercera, la más rara: Bolivia quedó encerrada entre montañas"
  S.push({
    t0: 46.45,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -67.6, lat: -18.5, dist: 9, pitch: 0.42, yaw: -1.9 }, { lon: -66.5, lat: -17.5, dist: 13, pitch: 0.6, yaw: -1.35 }, ease(lt / 3.7));
      U.uBol.value = fadeIn(t, 47.9, 0.5); U.uLit.value = 1; U.uLitMix.value = 1; U.uSnow.value = 1; U.uDim.value = 0.25 * fadeIn(t, 48, 0.5);
      return M.scene;
    },
    overlay(t) {
      labelAt('BOLIVIA', P(-65.8, -17.2), 0, -150, fadeIn(t, 48.1));
      labelAt('ANDES', P(-68.8, -18.3), -120, -200, fadeIn(t, 49.4), { size: 32 });
    },
  });
  // ---- 6) "uno de los dos únicos países de América sin salida al mar"
  S.push({
    t0: 50.1,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -60, lat: -21, dist: 55, pitch: 1.4, yaw: 0.15 }, { lon: -61, lat: -21.5, dist: 44, pitch: 1.3, yaw: 0.05 }, ease(lt / 3.1));
      U.uBol.value = 1; U.uPar.value = fadeIn(t, 50.6, 0.4); U.uDim.value = 0.55; U.uBorder.value = 0.6;
      return M.scene;
    },
    overlay(t) {
      labelAt('BOLIVIA', P(-64.7, -17), -60, -170, fadeIn(t, 50.3));
      labelAt('PARAGUAY', P(-58.3, -23.3), 90, 170, fadeIn(t, 50.7));
      if (t > 52.1) { const a = fadeIn(t, 52.1); g.save(); g.globalAlpha = a; bigText('SIN SALIDA AL MAR', W / 2, 330, fitSize('SIN SALIDA AL MAR', 110, 960), '#ffffff', 1, 1, 'Anton', 14); g.restore(); }
    },
  });
  // ---- 7) Final: Bolivia hoy, sin costa
  S.push({
    t0: 56.1,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -66, lat: -19, dist: 20, pitch: 1.05, yaw: -0.9 }, { lon: -64.5, lat: -18, dist: 32, pitch: 1.3, yaw: -0.3 }, ease(lt / 6.9));
      U.uBol.value = 1; U.uDim.value = 0.6; U.uLit.value = 1; U.uLitMix.value = 1; U.uChi.value = 0.0; U.uSnow.value = 0.6;
      return M.scene;
    },
    overlay(t) {
      labelAt('BOLIVIA HOY', P(-64.7, -17), 0, -120, fadeIn(t, 56.4));
      labelAt('SIN MAR', P(-71.2, -21.5), -40, 160, fadeIn(t, 57.3) * (1 - fadeIn(t, 58.6)), { size: 32 });
      if (t > 58.4) {
        const a = fadeIn(t, 58.4, 0.25), s = lerp(0.85, 1, easeOut((t - 58.4) / 0.3));
        const l1 = '¿SABÍAS QUE', l2 = 'ANTES TUVO MAR?';
        bigText(l1, W / 2, 300, fitSize(l1, 130, 960), '#ffffff', a, s, 'Anton', 16);
        bigText(l2, W / 2, 445, fitSize(l2, 150, 980), '#FFD60A', a, s, 'Anton', 18);
      }
    },
  });
  return S;
}
