// Tomas de mapa satelital 3D: portada, frontera de 730 km, disputa y arbitraje de 1900, final en la Amazonia.
import { THREE, W, H, clamp, lerp, sstep, ease, easeOut } from './base.js';
import { lerpCam } from './mapa.js';

export function mapShots(ctx, map) {
  const { camera, g, project, labelAt, bigText, fitSize } = ctx;
  const U = map.U, M = map;
  const camAt = (a, b, w) => M.setCam(camera, lerpCam(a, b, w));
  const P = (lon, lat, up = 0.03) => M.world(lon, lat, up);
  const fadeIn = (t, t0, d = 0.3) => sstep(t0, t0 + d, t);
  // frontera compartida Brasil–Guayana: puntos del contorno de la Guayana pegados a Brasil
  const guf = M.geo.countries.FRA[0], bra = M.geo.countries.BRA.flat();
  const near = ([x, y]) => bra.some(([a, b]) => Math.abs(a - x) < 0.04 && Math.abs(b - y) < 0.04);
  const flags = guf.map(near); let st = flags.findIndex(f => !f);
  const ring = [...guf.slice(st), ...guf.slice(0, st)], rf = [...flags.slice(st), ...flags.slice(0, st)];
  const i0 = rf.indexOf(true), i1 = rf.lastIndexOf(true);
  let border = ring.slice(i0, i1 + 1);
  if (border[0][0] < border[border.length - 1][0]) border.reverse(); // empieza en la desembocadura del Oyapock (este)
  const DISP_S = [[-49.85, 1.25], [-51.0, 1.15], [-52.6, 1.3], [-54.3, 1.6]]; // reclamo francés (río Araguari)

  function polyline(pts, k, color, width, dash) {
    const sp = pts.map(([lo, la]) => project(P(lo, la, 0.05)));
    const n = Math.max(2, Math.floor(sp.length * clamp(k, 0, 1)));
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
    for (const [c, w] of [['#000', width + 8], [color, width]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); sp.slice(0, n).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    g.restore(); return sp[n - 1];
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const S = [];
  // ---- PORTADA: "¿Brasil limita con Francia? Sí, y es la frontera más larga de Francia."
  S.push({
    t0: 0, noPunch: true,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -57, lat: -14, dist: 66, pitch: 1.33, yaw: 0.0 }, { lon: -52.6, lat: 2.6, dist: 13, pitch: 1.05, yaw: 0.25 }, ease(lt / 4.6));
      U.uBol.value = 1; U.uLit.value = 1; U.uFlag.value = 1; U.uDim.value = 0.35; U.uBorder.value = 0.6;
      return M.scene;
    },
    overlay(t) {
      labelAt('BRASIL', P(-50, -9), 0, -120, fadeIn(t, 1.8));
      labelAt('FRANCIA', P(-53.1, 4.0), 180, -200, fadeIn(t, 2.0));
      const s = t < 0.2 ? 1 : 1 + 0.03 * Math.sin(t * 3);
      bigText('¿BRASIL LIMITA', W / 2, 300, fitSize('¿BRASIL LIMITA', 150, 980), '#ffffff', 1, s, 'Anton', 20);
      bigText('CON FRANCIA?', W / 2, 470, fitSize('CON FRANCIA?', 170, 980), '#FFD60A', 1, s, 'Anton', 22);
    },
  });
  // ---- "Son 730 km de selva entre Amapá y la Guayana Francesa, más que su frontera con España."
  S.push({
    t0: 4.6,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -52.4, lat: 2.9, dist: 9.5, pitch: 1.0, yaw: 0.35 }, { lon: -52.6, lat: 2.6, dist: 8.0, pitch: 0.85, yaw: -0.3 }, ease(lt / 6.8));
      U.uBol.value = 0.7; U.uLit.value = 1; U.uFlag.value = 1; U.uDim.value = 0.2; U.uBorder.value = 0.3;
      return M.scene;
    },
    overlay(t) {
      const end = polyline(border, (t - 4.9) / 2.2, '#FFD60A', 10);
      if (t > 4.9 && t < 7.1) { g.save(); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 4; g.beginPath(); g.arc(end[0], end[1], 13, 0, 7); g.fill(); g.stroke(); g.restore(); }
      labelAt('AMAPÁ (BRASIL)', P(-51.9, 1.3), -40, 190, fadeIn(t, 7.4) * (1 - fadeIn(t, 9.5)));
      labelAt('GUAYANA FRANCESA', P(-53.2, 4.2), 60, -230, fadeIn(t, 8.3) * (1 - fadeIn(t, 9.5)));
      // comparación con la frontera con España
      if (t > 9.5) {
        const a = fadeIn(t, 9.5, 0.25), k = ease((t - 9.6) / 0.7);
        g.save(); g.globalAlpha = a;
        rr(70, 1040, 940, 330, 34); g.fillStyle = 'rgba(10,14,22,0.82)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke();
        g.font = '38px "Archivo Black"'; g.textAlign = 'left'; g.textBaseline = 'middle';
        const bar = (y, txt, km, cols) => {
          g.fillStyle = '#fff'; g.fillText(txt, 110, y);
          const w = 820 * km / 730 * k; const gr = g.createLinearGradient(110, 0, 110 + w, 0); cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c));
          rr(110, y + 32, Math.max(w, 1), 52, 26); g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = '#000'; g.stroke();
          g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = '40px "Anton"'; g.fillText(`${Math.round(km * k)} km`, 110 + Math.max(w, 120) - 14, y + 60); g.textAlign = 'left'; g.font = '38px "Archivo Black"';
        };
        bar(1090, 'FRANCIA – BRASIL', 730, ['#1fb24a', '#ffd60a', '#0055a4']);
        bar(1225, 'FRANCIA – ESPAÑA', 623, ['#c60b1e', '#ffc400', '#c60b1e']);
        g.restore();
      }
    },
  });
  // ---- "Antes, esa frontera se peleó durante siglos, hasta que un arbitraje en Suiza en 1900 le dio la razón a Brasil."
  S.push({
    t0: 48.6,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -52.0, lat: 2.4, dist: 11.5, pitch: 1.35, yaw: 0.2 }, { lon: -51.8, lat: 2.5, dist: 9.0, pitch: 1.15, yaw: -0.15 }, ease(lt / 7.4));
      const win = sstep(54.3, 54.9, t);
      U.uParch.value = 1 - win; U.uBorder.value = 0.7;
      U.uLit.value = 1; U.uFlag.value = win; U.uBol.value = win * 0.8;
      U.uChi.value = (0.55 + 0.35 * Math.sin(t * 6)) * (1 - win);
      return M.scene;
    },
    overlay(t) {
      const fight = t < 54.3;
      const blink = Math.sin(t * 7) > 0;
      polyline(border, 1, fight ? (blink ? '#2bd65a' : '#1a8a3a') : '#FFD60A', fight ? 8 : 11, fight ? [18, 14] : null);
      if (fight) polyline([[-51.6, 4.25], [-51.1, 3.6], [-50.6, 2.6], [-50.0, 1.75], ...DISP_S], 1, blink ? '#1f6cff' : '#ff3b3b', 8, [18, 14]);
      labelAt('RECLAMO DE BRASIL', P(-52.6, 2.4), -110, -330, fadeIn(t, 49.2) * (1 - fadeIn(t, 52.0)), { color: '#7dffa0', size: 32 });
      labelAt('RECLAMO DE FRANCIA', P(-51.0, 1.15), 40, 260, fadeIn(t, 49.8) * (1 - fadeIn(t, 52.0)), { color: '#9cc3ff', size: 32 });
      labelAt('ZONA EN DISPUTA', P(-51.0, 2.2), 120, -120, fadeIn(t, 50.4) * (1 - fadeIn(t, 52.0)), { color: '#ffc27a', size: 32 });
      // sello del arbitraje suizo
      if (t > 52.5) {
        const lt = t - 52.5, s = lt < 0.18 ? lerp(3.2, 1, easeOut(lt / 0.18)) : 1, a = Math.min(1, lt / 0.1) * (1 - sstep(54.4, 54.8, t));
        g.save(); g.globalAlpha = a; g.translate(W / 2, 1180); g.rotate(-0.14); g.scale(s, s);
        g.strokeStyle = '#d0141b'; g.lineWidth = 14; rr(-300, -120, 600, 240, 30); g.stroke();
        g.fillStyle = '#d0141b'; g.fillRect(-270, -85, 170, 170); g.fillStyle = '#fff'; g.fillRect(-205, -60, 40, 120); g.fillRect(-245, -20, 120, 40);
        g.fillStyle = '#d0141b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '62px "Anton"'; g.fillText('ARBITRAJE', 90, -40); g.fillText('SUIZA · 1900', 90, 45);
        g.restore();
      }
      if (t > 54.4) labelAt('FRONTERA: RÍO OYAPOQUE', P(-51.75, 3.6), 150, -260, fadeIn(t, 54.5));
      if (t > 54.9) labelAt('BRASIL', P(-51.3, 1.9), -60, 150, fadeIn(t, 55.0));
    },
  });
  // ---- final: "...está en la Amazonia. ¿Lo sabías o te acabas de enterar?"
  S.push({
    t0: 58.4,
    render(t, lt) {
      M.reset(); U.uTime.value = t;
      camAt({ lon: -53.0, lat: 3.4, dist: 9, pitch: 1.1, yaw: 0.3 }, { lon: -58.5, lat: -4.5, dist: 48, pitch: 1.3, yaw: 0.0 }, ease(lt / 4.1));
      U.uLit.value = 1; U.uFlag.value = 1; U.uBol.value = 0.25; U.uDim.value = 0.25;
      return M.scene;
    },
    overlay(t) {
      labelAt('AMAZONIA', P(-62, -4), 0, 160, fadeIn(t, 59.6), { color: '#9dff9d' });
      labelAt('FRANCIA', P(-53.1, 4.0), 140, -160, fadeIn(t, 58.6));
      if (t > 60.45) {
        const lt = t - 60.45, s = lt < 0.18 ? lerp(0.3, 1.12, easeOut(lt / 0.18)) : lt < 0.3 ? lerp(1.12, 1, (lt - 0.18) / 0.12) : 1;
        bigText('¿LO SABÍAS?', W / 2, 640, fitSize('¿LO SABÍAS?', 260, 980), '#FFD60A', 1, s, 'Anton', 24);
      }
    },
  });
  return S;
}
